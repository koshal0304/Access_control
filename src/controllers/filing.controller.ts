import { Response, NextFunction } from 'express';
import { FilingStatus } from '@prisma/client';
import { AuthRequest } from '../middleware/auth.middleware';
import { FilingService } from '../services/filing.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';
import Container from '../config/container';

const filingService = Container.get(FilingService);

export class FilingController {
    async getFilings(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
            const status = req.query.status as FilingStatus | undefined;
            const clientId = req.query.clientId as string;
            const assessmentYear = req.query.assessmentYear as string;

            const result = await filingService.getFilings(
                req.user!.id,
                req.user!.role,
                { page, limit, status, clientId, assessmentYear }
            );

            return ResponseUtil.success(res, result);
        } catch (error) {
            return next(error);
        }
    }

    async getFilingById(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const filing = await filingService.getFilingById(filingId);

            return ResponseUtil.success(res, filing);
        } catch (error) {
            return next(error);
        }
    }

    async createFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const filing = await filingService.createFiling(
                req.user!.id,
                req.user!.role,
                req.body
            );

            return ResponseUtil.created(res, filing, 'Filing created successfully');
        } catch (error) {
            return next(error);
        }
    }

    async submitFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;
            const { comments } = req.body;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const filing = await filingService.submitFiling(
                req.user!.id,
                req.user!.role,
                filingId,
                comments
            );

            return ResponseUtil.success(res, filing, 'Filing submitted for review');
        } catch (error) {
            return next(error);
        }
    }

    async approveFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;
            const { comments } = req.body;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const filing = await filingService.approveFiling(
                req.user!.id,
                req.user!.role,
                filingId,
                comments
            );

            return ResponseUtil.success(res, filing, 'Filing approved');
        } catch (error) {
            return next(error);
        }
    }

    async rejectFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;
            const { comments } = req.body;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            if (!comments) {
                throw new ValidationError('Comments are required when rejecting');
            }

            const filing = await filingService.rejectFiling(
                req.user!.id,
                req.user!.role,
                filingId,
                comments
            );

            return ResponseUtil.success(res, filing, 'Filing rejected');
        } catch (error) {
            return next(error);
        }
    }

    async uploadITRJson(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;
            const { fileUrl } = req.body;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            if (!fileUrl) {
                throw new ValidationError('File URL is required');
            }

            const filing = await filingService.uploadITRJson(
                req.user!.id,
                req.user!.role,
                filingId,
                fileUrl
            );

            return ResponseUtil.success(res, filing, 'ITR JSON uploaded');
        } catch (error) {
            return next(error);
        }
    }

    /**
     * Issue #16: PATCH /filings/:filingId — update filing data.
     */
    async updateFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const filing = await filingService.updateFiling(
                req.user!.id,
                req.user!.role,
                filingId,
                req.body
            );

            return ResponseUtil.success(res, filing, 'Filing updated');
        } catch (error) {
            return next(error);
        }
    }
}
