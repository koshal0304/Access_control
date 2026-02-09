import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { AnalyticsService } from '../services/analytics.service';
import { ResponseUtil } from '../utils/response';

const analyticsService = new AnalyticsService();

export class AnalyticsController {
    async getWorkAnalytics(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const assessmentYear = req.query.assessmentYear as string;
            const clientId = req.query.clientId as string;

            const result = await analyticsService.getWorkAnalytics(
                req.user!.id,
                req.user!.role,
                { assessmentYear, clientId }
            );

            return ResponseUtil.success(res, result);
        } catch (error) {
            return next(error);
        }
    }

    async getTrackerAnalytics(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const teamId = req.query.teamId as string;

            const result = await analyticsService.getTrackerAnalytics(
                req.user!.id,
                req.user!.role,
                { teamId }
            );

            return ResponseUtil.success(res, result);
        } catch (error) {
            return next(error);
        }
    }

    async getDashboard(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const result = await analyticsService.getDashboardSummary(
                req.user!.id,
                req.user!.role
            );

            return ResponseUtil.success(res, result);
        } catch (error) {
            return next(error);
        }
    }
}
