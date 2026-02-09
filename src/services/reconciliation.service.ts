import { ReconciliationType } from '@prisma/client';
import prisma from '../config/database.config';
import { NotFoundError, AuthorizationError } from '../utils/errors';
import { AuditService } from './audit.service';
import { logger } from '../config/logger.config';

export class ReconciliationService {
    private auditService: AuditService;

    constructor() {
        this.auditService = new AuditService();
    }

    async createReconciliation(
        userId: string,
        filingId: string,
        data: {
            type: ReconciliationType;
            reconciliationData: any;
        }
    ) {
        // Verify filing exists
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        const reconciliation = await prisma.reconciliation.create({
            data: {
                filingId,
                type: data.type,
                reconciliationData: data.reconciliationData,
                status: 'PENDING',
            },
        });

        this.auditService.logAction({
            userId,
            action: 'CREATE',
            resource: 'Reconciliation',
            resourceId: reconciliation.id,
            changes: { type: data.type },
        });

        logger.info(`Reconciliation created: ${reconciliation.id}`);

        return reconciliation;
    }

    async approveReconciliation(
        userId: string,
        reconciliationId: string,
        comments?: string
    ) {
        const reconciliation = await prisma.reconciliation.findUnique({
            where: { id: reconciliationId },
        });

        if (!reconciliation) {
            throw new NotFoundError('Reconciliation');
        }

        if (reconciliation.status !== 'PENDING') {
            throw new AuthorizationError('Reconciliation is not pending');
        }

        const updatedReconciliation = await prisma.reconciliation.update({
            where: { id: reconciliationId },
            data: {
                status: 'APPROVED',
                reviewedBy: userId,
                reviewedAt: new Date(),
                approvalComments: comments,
            },
        });

        this.auditService.logAction({
            userId,
            action: 'APPROVE',
            resource: 'Reconciliation',
            resourceId: reconciliationId,
        });

        logger.info(`Reconciliation ${reconciliationId} approved`);

        return updatedReconciliation;
    }

    async rejectReconciliation(
        userId: string,
        reconciliationId: string,
        comments: string
    ) {
        const reconciliation = await prisma.reconciliation.findUnique({
            where: { id: reconciliationId },
        });

        if (!reconciliation) {
            throw new NotFoundError('Reconciliation');
        }

        if (reconciliation.status !== 'PENDING') {
            throw new AuthorizationError('Reconciliation is not pending');
        }

        const updatedReconciliation = await prisma.reconciliation.update({
            where: { id: reconciliationId },
            data: {
                status: 'REJECTED',
                reviewedBy: userId,
                reviewedAt: new Date(),
                rejectionComments: comments,
            },
        });

        this.auditService.logAction({
            userId,
            action: 'REJECT',
            resource: 'Reconciliation',
            resourceId: reconciliationId,
            changes: { reason: comments },
        });

        logger.info(`Reconciliation ${reconciliationId} rejected`);

        return updatedReconciliation;
    }

    async getReconciliationsByFiling(filingId: string) {
        return prisma.reconciliation.findMany({
            where: { filingId },
            orderBy: { createdAt: 'desc' },
        });
    }
}
