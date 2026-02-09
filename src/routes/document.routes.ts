import { Router } from 'express';
import { z } from 'zod';
import { DocumentController } from '../controllers/document.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateFilingAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { uploadDocumentSchema, reviewDocumentSchema } from '../utils/validators';

const router = Router();
const documentController = new DocumentController();

// All routes require authentication
router.use(authenticate);

// GET /documents/filing/:filingId - Get documents for a filing
router.get(
    '/filing/:filingId',
    validateFilingAccess,
    documentController.getDocumentsByFiling.bind(documentController)
);

// POST /documents/filing/:filingId - Upload document
router.post(
    '/filing/:filingId',
    checkPermission('DOCUMENT', 'CREATE'),
    validateFilingAccess,
    validate(z.object({ body: uploadDocumentSchema })),
    auditLog('CREATE', 'Document'),
    documentController.uploadDocument.bind(documentController)
);

// POST /documents/:documentId/review - Review document (CHECKER, TL)
router.post(
    '/:documentId/review',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('APPROVAL', 'UPDATE'),
    validate(z.object({ body: reviewDocumentSchema })),
    auditLog('UPDATE', 'Document'),
    documentController.reviewDocument.bind(documentController)
);

// DELETE /documents/:documentId - Delete document
router.delete(
    '/:documentId',
    checkPermission('DOCUMENT', 'DELETE'),
    auditLog('DELETE', 'Document'),
    documentController.deleteDocument.bind(documentController)
);

export default router;
