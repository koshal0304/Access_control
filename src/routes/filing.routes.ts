import { Router } from 'express';
import { z } from 'zod';
import { FilingController } from '../controllers/filing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateFilingAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import {
    createFilingSchema,
    filingActionSchema,
    rejectFilingSchema,
    uploadITRJsonSchema,
} from '../utils/validators';

const router = Router();
const filingController = new FilingController();

// All routes require authentication
router.use(authenticate);

// GET /filings - List accessible filings
router.get(
    '/',
    checkPermission('FILING', 'READ'),
    filingController.getFilings.bind(filingController)
);

// GET /filings/:filingId - Get filing by ID
router.get(
    '/:filingId',
    validateFilingAccess,
    filingController.getFilingById.bind(filingController)
);

// POST /filings - Create new filing (MAKER, TL, SUPER_TL)
router.post(
    '/',
    authorize('MAKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('FILING', 'CREATE'),
    validate(z.object({ body: createFilingSchema })),
    auditLog('CREATE', 'Filing'),
    filingController.createFiling.bind(filingController)
);

// POST /filings/:filingId/submit - Submit filing for review (MAKER only)
router.post(
    '/:filingId/submit',
    authorize('MAKER'),
    checkPermission('FILING', 'SUBMIT'),
    validateFilingAccess,
    validate(z.object({ body: filingActionSchema })),
    auditLog('SUBMIT', 'Filing'),
    filingController.submitFiling.bind(filingController)
);

// POST /filings/:filingId/approve - Approve filing (CHECKER, TL, SUPER_TL)
router.post(
    '/:filingId/approve',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('FILING', 'APPROVE'),
    validateFilingAccess,
    validate(z.object({ body: filingActionSchema })),
    auditLog('APPROVE', 'Filing'),
    filingController.approveFiling.bind(filingController)
);

// POST /filings/:filingId/reject - Reject filing (CHECKER, TL, SUPER_TL)
router.post(
    '/:filingId/reject',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('FILING', 'REJECT'),
    validateFilingAccess,
    validate(z.object({ body: rejectFilingSchema })),
    auditLog('REJECT', 'Filing'),
    filingController.rejectFiling.bind(filingController)
);

// POST /filings/:filingId/upload-json - Upload ITR JSON (TL and SUPER_TL only)
router.post(
    '/:filingId/upload-json',
    authorize('TEAM_LEAD', 'SUPER_TL'),
    checkPermission('ITR_JSON', 'CREATE'),
    validateFilingAccess,
    validate(z.object({ body: uploadITRJsonSchema })),
    auditLog('JSON_UPLOAD', 'Filing'),
    filingController.uploadITRJson.bind(filingController)
);

// Issue #16: PATCH /filings/:filingId - Update filing data (editable statuses only)
router.patch(
    '/:filingId',
    authorize('MAKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('FILING', 'UPDATE'),
    validateFilingAccess,
    auditLog('UPDATE', 'Filing'),
    filingController.updateFiling.bind(filingController)
);

export default router;
