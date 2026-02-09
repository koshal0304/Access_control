import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';

const router = Router();
const analyticsController = new AnalyticsController();

// All routes require authentication
router.use(authenticate);

// GET /analytics/work - Work analytics (filing status breakdown)
router.get(
    '/work',
    checkPermission('ANALYTICS', 'READ'),
    analyticsController.getWorkAnalytics.bind(analyticsController)
);

// GET /analytics/tracker - Personnel tracker (TL and above)
router.get(
    '/tracker',
    authorize('TEAM_LEAD', 'SUPER_TL', 'PARTNER'),
    checkPermission('ANALYTICS', 'READ'),
    analyticsController.getTrackerAnalytics.bind(analyticsController)
);

// GET /analytics/dashboard - Dashboard summary
router.get(
    '/dashboard',
    checkPermission('ANALYTICS', 'READ'),
    analyticsController.getDashboard.bind(analyticsController)
);

export default router;
