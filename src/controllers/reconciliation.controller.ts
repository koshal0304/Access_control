import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { ReconciliationService } from '../services/reconciliation.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';

const reconciliationService = new ReconciliationService();

export class ReconciliationController {
    async createReconciliation(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const reconciliation = await reconciliationService.createReconciliation(
                req.user!.id,
                req.user!.role,
                filingId,
                req.body
            );

            return ResponseUtil.created(res, reconciliation, 'Reconciliation created');
        } catch (error) {
            return next(error);
        }
    }

    async approveReconciliation(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { reconciliationId } = req.params;
            const { comments } = req.body;

            if (!reconciliationId) {
                throw new ValidationError('Reconciliation ID is required');
            }

            const reconciliation = await reconciliationService.approveReconciliation(
                req.user!.id,
                req.user!.role,
                reconciliationId,
                comments
            );

            return ResponseUtil.success(res, reconciliation, 'Reconciliation approved');
        } catch (error) {
            return next(error);
        }
    }

    async rejectReconciliation(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { reconciliationId } = req.params;
            const { comments } = req.body;

            if (!reconciliationId) {
                throw new ValidationError('Reconciliation ID is required');
            }

            if (!comments) {
                throw new ValidationError('Comments are required when rejecting');
            }

            const reconciliation = await reconciliationService.rejectReconciliation(
                req.user!.id,
                req.user!.role,
                reconciliationId,
                comments
            );

            return ResponseUtil.success(res, reconciliation, 'Reconciliation rejected');
        } catch (error) {
            return next(error);
        }
    }

    async getReconciliationsByFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const reconciliations = await reconciliationService.getReconciliationsByFiling(filingId);

            return ResponseUtil.success(res, reconciliations);
        } catch (error) {
            return next(error);
        }
    }
}
