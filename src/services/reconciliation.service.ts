import { ReconciliationType, Role } from '@prisma/client';
import { z } from 'zod';
import prisma from '../config/database.config';
import { NotFoundError, AuthorizationError, ValidationError } from '../utils/errors';
import { AuditService } from './audit.service';
import { logger } from '../config/logger.config';
import { getAccessibleClientIds, hasGlobalAccess } from '../middleware/dataIsolation.middleware';

/**
 * Issue #5: Typed reconciliation data schema instead of `any`.
 * Validates reconciliation input data using Zod.
 */
const reconciliationDataSchema = z.object({
    sourceType: z.enum(['26AS', 'AIS', 'MANUAL']),
    entries: z.array(
        z.object({
            particulars: z.string().min(1),
            reportedAmount: z.number(),
            computedAmount: z.number(),
            difference: z.number(),
            remarks: z.string().optional(),
        })
    ).min(1, 'At least one reconciliation entry is required'),
    totalReported: z.number(),
    totalComputed: z.number(),
    totalDifference: z.number(),
    notes: z.string().optional(),
});

export type ReconciliationDataInput = z.infer<typeof reconciliationDataSchema>;

export class ReconciliationService {
    private auditService: AuditService;

    constructor() {
        this.auditService = new AuditService();
    }

    /**
     * Verify user has access to the filing's client.
     * Issue #11: Access control check for reconciliation operations.
     */
    private async verifyFilingAccess(
        userId: string,
        userRole: Role,
        filingId: string
    ): Promise<void> {
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            select: { clientId: true },
        });

        if (!filing) {
            throw new NotFoundError('Filing');
        }

        const accessibleClientIds = await getAccessibleClientIds(userId, userRole);
        if (!hasGlobalAccess(accessibleClientIds) && !accessibleClientIds.includes(filing.clientId)) {
            logger.warn(
                `Reconciliation access denied: User ${userId} (${userRole}) attempted to access filing ${filingId}`
            );
            throw new AuthorizationError(
                'Access denied: You do not have permission to perform reconciliation on this filing'
            );
        }
    }

    async createReconciliation(
        userId: string,
        userRole: Role,
        filingId: string,
        data: {
            type: ReconciliationType;
            reconciliationData: unknown;
        }
    ) {
        // Issue #11: Verify filing access
        await this.verifyFilingAccess(userId, userRole, filingId);

        // Issue #5: Validate reconciliation data with Zod
        const parseResult = reconciliationDataSchema.safeParse(data.reconciliationData);
        if (!parseResult.success) {
            throw new ValidationError(
                `Invalid reconciliation data: ${parseResult.error.errors.map(e => e.message).join(', ')}`
            );
        }

        const reconciliation = await prisma.reconciliation.create({
            data: {
                filingId,
                type: data.type,
                reconciliationData: parseResult.data as any,
                status: 'PENDING',
            },
        });

        await this.auditService.logAction({
            userId,
            action: 'CREATE',
            resource: 'Reconciliation',
            resourceId: reconciliation.id,
            changes: { type: data.type },
        }).catch((err: Error) => logger.error(`Audit log failed: ${err.message}`));

        logger.info(`Reconciliation created: ${reconciliation.id}`);

        return reconciliation;
    }

    async approveReconciliation(
        userId: string,
        userRole: Role,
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

        // Issue #11: Verify filing access
        await this.verifyFilingAccess(userId, userRole, reconciliation.filingId);

        const updatedReconciliation = await prisma.reconciliation.update({
            where: { id: reconciliationId },
            data: {
                status: 'APPROVED',
                reviewedBy: userId,
                reviewedAt: new Date(),
                approvalComments: comments,
            },
        });

        await this.auditService.logAction({
            userId,
            action: 'APPROVE',
            resource: 'Reconciliation',
            resourceId: reconciliationId,
        }).catch((err: Error) => logger.error(`Audit log failed: ${err.message}`));

        logger.info(`Reconciliation ${reconciliationId} approved`);

        return updatedReconciliation;
    }

    async rejectReconciliation(
        userId: string,
        userRole: Role,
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

        // Issue #11: Verify filing access
        await this.verifyFilingAccess(userId, userRole, reconciliation.filingId);

        const updatedReconciliation = await prisma.reconciliation.update({
            where: { id: reconciliationId },
            data: {
                status: 'REJECTED',
                reviewedBy: userId,
                reviewedAt: new Date(),
                rejectionComments: comments,
            },
        });

        await this.auditService.logAction({
            userId,
            action: 'REJECT',
            resource: 'Reconciliation',
            resourceId: reconciliationId,
            changes: { reason: comments },
        }).catch((err: Error) => logger.error(`Audit log failed: ${err.message}`));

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
