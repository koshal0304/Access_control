import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ReconciliationController } from '../controllers/reconciliation.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateFilingAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { createReconciliationSchema } from '../utils/validators';
import prisma from '../config/database.config';
import { NotFoundError } from '../utils/errors';

const router = Router();
const reconciliationController = new ReconciliationController();

// All routes require authentication
router.use(authenticate);

// GET /reconciliations/filing/:filingId - Get reconciliations for a filing
router.get(
    '/filing/:filingId',
    validateFilingAccess,
    reconciliationController.getReconciliationsByFiling.bind(reconciliationController)
);

// POST /reconciliations/filing/:filingId - Create reconciliation (MAKER only)
router.post(
    '/filing/:filingId',
    authorize('MAKER'),
    checkPermission('RECONCILIATION', 'CREATE'),
    validateFilingAccess,
    validate(z.object({ body: createReconciliationSchema })),
    auditLog('CREATE', 'Reconciliation'),
    reconciliationController.createReconciliation.bind(reconciliationController)
);

/**
 * Middleware to resolve a reconciliation's parent filing and validate access.
 */
async function resolveReconciliationFiling(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
        const rec = await prisma.reconciliation.findUnique({
            where: { id: req.params.reconciliationId },
            select: { filingId: true },
        });
        if (!rec) throw new NotFoundError('Reconciliation');
        req.params.filingId = rec.filingId;
        next();
    } catch (error) {
        next(error);
    }
}

// POST /reconciliations/:reconciliationId/approve - Approve (CHECKER, TL)
router.post(
    '/:reconciliationId/approve',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('RECONCILIATION', 'UPDATE'),
    resolveReconciliationFiling,
    validateFilingAccess,
    auditLog('APPROVE', 'Reconciliation'),
    reconciliationController.approveReconciliation.bind(reconciliationController)
);

// POST /reconciliations/:reconciliationId/reject - Reject (CHECKER, TL)
router.post(
    '/:reconciliationId/reject',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('RECONCILIATION', 'UPDATE'),
    resolveReconciliationFiling,
    validateFilingAccess,
    auditLog('REJECT', 'Reconciliation'),
    reconciliationController.rejectReconciliation.bind(reconciliationController)
);

export default router;
