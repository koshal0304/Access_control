import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { DocumentController } from '../controllers/document.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateFilingAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { uploadDocumentSchema, reviewDocumentSchema } from '../utils/validators';
import prisma from '../config/database.config';
import { NotFoundError } from '../utils/errors';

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

/**
 * Middleware to resolve a document's parent filing and validate access.
 * Loads the document by ID, then delegates to validateFilingAccess
 * by injecting the filingId into req.params.
 */
async function resolveDocumentFiling(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
        const doc = await prisma.document.findUnique({
            where: { id: req.params.documentId },
            select: { filingId: true },
        });
        if (!doc) throw new NotFoundError('Document');
        // Inject filingId so validateFilingAccess can pick it up
        req.params.filingId = doc.filingId;
        next();
    } catch (error) {
        next(error);
    }
}

// POST /documents/:documentId/review - Review document (CHECKER, TL)
router.post(
    '/:documentId/review',
    authorize('CHECKER', 'TEAM_LEAD', 'SUPER_TL'),
    checkPermission('APPROVAL', 'UPDATE'),
    resolveDocumentFiling,
    validateFilingAccess,
    validate(z.object({ body: reviewDocumentSchema })),
    auditLog('UPDATE', 'Document'),
    documentController.reviewDocument.bind(documentController)
);

// DELETE /documents/:documentId - Delete document
router.delete(
    '/:documentId',
    checkPermission('DOCUMENT', 'DELETE'),
    resolveDocumentFiling,
    validateFilingAccess,
    auditLog('DELETE', 'Document'),
    documentController.deleteDocument.bind(documentController)
);

export default router;
