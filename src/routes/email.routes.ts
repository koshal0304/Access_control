import { Router } from 'express';
import { z } from 'zod';
import { EmailController } from '../controllers/email.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateFilingAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { sendEmailSchema } from '../utils/validators';

const router = Router();
const emailController = new EmailController();

// All routes require authentication
router.use(authenticate);

// GET /emails/filing/:filingId - Get emails for a filing
router.get(
    '/filing/:filingId',
    validateFilingAccess,
    emailController.getEmailsByFiling.bind(emailController)
);

// POST /emails/filing/:filingId - Send email (TL only - final client communication)
router.post(
    '/filing/:filingId',
    authorize('TEAM_LEAD', 'SUPER_TL'),
    checkPermission('EMAIL', 'CREATE'),
    validateFilingAccess,
    validate(z.object({ body: sendEmailSchema })),
    auditLog('EMAIL_SEND', 'Email'),
    emailController.sendEmail.bind(emailController)
);

export default router;
