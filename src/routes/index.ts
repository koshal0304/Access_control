import { Router } from 'express';
import authRoutes from './auth.routes';
import clientRoutes from './client.routes';
import filingRoutes from './filing.routes';
import analyticsRoutes from './analytics.routes';
import emailRoutes from './email.routes';
import documentRoutes from './document.routes';
import reconciliationRoutes from './reconciliation.routes';
import adminRoutes from './admin.routes';

const router = Router();

// API v1 routes
router.use('/auth', authRoutes);
router.use('/clients', clientRoutes);
router.use('/filings', filingRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/emails', emailRoutes);
router.use('/documents', documentRoutes);
router.use('/reconciliations', reconciliationRoutes);
router.use('/admin', adminRoutes);

export default router;
