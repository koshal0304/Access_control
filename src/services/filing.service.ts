import { Role, FilingStatus } from '@prisma/client';
import prisma from '../config/database.config';
import { NotFoundError, AuthorizationError, ConflictError } from '../utils/errors';
import { getAccessibleClientIds } from '../middleware/dataIsolation.middleware';
import { AuthorizationService } from './authorization.service';
import { AuditService } from './audit.service';
import { logger } from '../config/logger.config';

export class FilingService {
    private authorizationService: AuthorizationService;
    private auditService: AuditService;

    constructor() {
        this.authorizationService = new AuthorizationService();
        this.auditService = new AuditService();
    }

    async getFilings(
        userId: string,
        role: Role,
        options: {
            page: number;
            limit: number;
            status?: FilingStatus;
            clientId?: string;
            assessmentYear?: string;
        }
    ) {
        const { page, limit, status, clientId, assessmentYear } = options;
        const skip = (page - 1) * limit;

        // Get accessible client IDs
        const accessibleClientIds = await getAccessibleClientIds(userId, role);

        // Build where clause
        const where: any = {
            clientId: { in: accessibleClientIds },
        };

        if (status) {
            where.status = status;
        }

        if (clientId && accessibleClientIds.includes(clientId)) {
            where.clientId = clientId;
        }

        if (assessmentYear) {
            where.assessmentYear = assessmentYear;
        }

        const [total, filings] = await Promise.all([
            prisma.filing.count({ where }),
            prisma.filing.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    client: {
                        select: {
                            id: true,
                            name: true,
                            pan: true,
                            riskLevel: true,
                        },
                    },
                },
            }),
        ]);

        return {
            filings,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async createFiling(
        userId: string,
        role: Role,
        data: {
            clientId: string;
            financialYear: string;
            assessmentYear: string;
        }
    ) {
        // Verify user has access to create filings for this client
        if (role !== 'SUPER_TL') {
            const accessibleClientIds = await getAccessibleClientIds(userId, role);
            if (!accessibleClientIds.includes(data.clientId)) {
                throw new AuthorizationError('You cannot create filings for this client');
            }
        }

        // Check if filing already exists
        const existing = await prisma.filing.findFirst({
            where: {
                clientId: data.clientId,
                assessmentYear: data.assessmentYear,
            },
        });

        if (existing) {
            throw new ConflictError('Filing for this assessment year already exists');
        }

        const filing = await prisma.filing.create({
            data: {
                clientId: data.clientId,
                financialYear: data.financialYear,
                assessmentYear: data.assessmentYear,
                status: 'DRAFT',
                makerId: userId,
            },
        });

        // Create workflow history entry
        await prisma.workflowHistory.create({
            data: {
                filingId: filing.id,
                toStatus: 'DRAFT',
                actionBy: userId,
                actionByRole: role,
                comments: 'Filing created',
            },
        });

        logger.info(`Filing created: ${filing.id}`);

        return filing;
    }

    async submitFiling(
        userId: string,
        role: Role,
        filingId: string,
        comments?: string
    ) {
        // Check authorization
        const authResult = await this.authorizationService.canPerformWorkflowAction(
            userId,
            filingId,
            role,
            'SUBMIT'
        );

        if (!authResult.allowed) {
            throw new AuthorizationError(authResult.reason || 'Not authorized to submit');
        }

        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        // Update filing status
        const updatedFiling = await prisma.$transaction(async (tx) => {
            const updated = await tx.filing.update({
                where: { id: filingId },
                data: {
                    status: 'MAKER_SUBMITTED',
                    makerSubmittedAt: new Date(),
                },
            });

            await tx.workflowHistory.create({
                data: {
                    filingId,
                    fromStatus: filing.status,
                    toStatus: 'MAKER_SUBMITTED',
                    actionBy: userId,
                    actionByRole: role,
                    comments,
                },
            });

            return updated;
        });

        this.auditService.logAction({
            userId,
            action: 'SUBMIT',
            resource: 'Filing',
            resourceId: filingId,
            changes: { fromStatus: filing.status, toStatus: 'MAKER_SUBMITTED' },
        });

        logger.info(`Filing ${filingId} submitted by ${userId}`);

        return updatedFiling;
    }

    async approveFiling(
        userId: string,
        role: Role,
        filingId: string,
        comments?: string
    ) {
        // Check authorization
        const authResult = await this.authorizationService.canPerformWorkflowAction(
            userId,
            filingId,
            role,
            'APPROVE'
        );

        if (!authResult.allowed) {
            throw new AuthorizationError(authResult.reason || 'Not authorized to approve');
        }

        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        // Determine next status based on current status
        let nextStatus: FilingStatus;
        let updateData: any = {};

        if (filing.status === 'MAKER_SUBMITTED' && role === 'CHECKER') {
            nextStatus = 'CHECKER_APPROVED';
            updateData.checkerId = userId;
            updateData.checkerReviewedAt = new Date();
        } else if (filing.status === 'CHECKER_APPROVED' && (role === 'TEAM_LEAD' || role === 'SUPER_TL')) {
            nextStatus = 'TL_APPROVED';
            updateData.teamLeadId = userId;
            updateData.tlReviewedAt = new Date();
            updateData.completedAt = new Date();
        } else {
            throw new AuthorizationError('Invalid workflow state for approval');
        }

        const updatedFiling = await prisma.$transaction(async (tx) => {
            const updated = await tx.filing.update({
                where: { id: filingId },
                data: {
                    status: nextStatus,
                    ...updateData,
                },
            });

            await tx.workflowHistory.create({
                data: {
                    filingId,
                    fromStatus: filing.status,
                    toStatus: nextStatus,
                    actionBy: userId,
                    actionByRole: role,
                    comments,
                },
            });

            return updated;
        });

        this.auditService.logAction({
            userId,
            action: 'APPROVE',
            resource: 'Filing',
            resourceId: filingId,
            changes: { fromStatus: filing.status, toStatus: nextStatus },
        });

        logger.info(`Filing ${filingId} approved by ${userId} (${role})`);

        return updatedFiling;
    }

    async rejectFiling(
        userId: string,
        role: Role,
        filingId: string,
        comments: string
    ) {
        // Check authorization
        const authResult = await this.authorizationService.canPerformWorkflowAction(
            userId,
            filingId,
            role,
            'REJECT'
        );

        if (!authResult.allowed) {
            throw new AuthorizationError(authResult.reason || 'Not authorized to reject');
        }

        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        // Determine next status based on role
        let nextStatus: FilingStatus;
        let updateData: any = {};

        if (role === 'CHECKER') {
            nextStatus = 'CHECKER_REJECTED';
            updateData.checkerId = userId;
            updateData.checkerReviewedAt = new Date();
        } else if (role === 'TEAM_LEAD' || role === 'SUPER_TL') {
            nextStatus = 'TL_REJECTED';
            updateData.teamLeadId = userId;
            updateData.tlReviewedAt = new Date();
        } else {
            throw new AuthorizationError('Invalid role for rejection');
        }

        const updatedFiling = await prisma.$transaction(async (tx) => {
            const updated = await tx.filing.update({
                where: { id: filingId },
                data: {
                    status: nextStatus,
                    ...updateData,
                },
            });

            await tx.workflowHistory.create({
                data: {
                    filingId,
                    fromStatus: filing.status,
                    toStatus: nextStatus,
                    actionBy: userId,
                    actionByRole: role,
                    comments,
                },
            });

            return updated;
        });

        this.auditService.logAction({
            userId,
            action: 'REJECT',
            resource: 'Filing',
            resourceId: filingId,
            changes: { fromStatus: filing.status, toStatus: nextStatus, reason: comments },
        });

        logger.info(`Filing ${filingId} rejected by ${userId} (${role})`);

        return updatedFiling;
    }

    async uploadITRJson(
        userId: string,
        role: Role,
        filingId: string,
        fileUrl: string
    ) {
        // Only TL and SUPER_TL can upload ITR JSON
        const canUpload = await this.authorizationService.canUploadITRJson(userId, role);
        if (!canUpload) {
            throw new AuthorizationError('Only Team Leads can upload ITR JSON');
        }

        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        const updatedFiling = await prisma.filing.update({
            where: { id: filingId },
            data: {
                itrJsonFileUrl: fileUrl,
                itrJsonUploadedAt: new Date(),
                itrJsonUploadedBy: userId,
            },
        });

        this.auditService.logAction({
            userId,
            action: 'JSON_UPLOAD',
            resource: 'Filing',
            resourceId: filingId,
            changes: { fileUrl },
        });

        logger.info(`ITR JSON uploaded for filing ${filingId} by ${userId}`);

        return updatedFiling;
    }

    async getFilingById(filingId: string) {
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            include: {
                client: {
                    select: {
                        id: true,
                        name: true,
                        pan: true,
                        email: true,
                        riskLevel: true,
                    },
                },
                documents: {
                    orderBy: { uploadedAt: 'desc' },
                },
                reconciliations: {
                    orderBy: { createdAt: 'desc' },
                },
                emails: {
                    orderBy: { sentAt: 'desc' },
                },
                workflowHistory: {
                    orderBy: { timestamp: 'desc' },
                    include: {
                        filing: false,
                    },
                },
            },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        return filing;
    }
}
