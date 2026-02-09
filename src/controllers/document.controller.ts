import { Response, NextFunction } from 'express';
import { DocumentType } from '@prisma/client';
import { AuthRequest } from '../middleware/auth.middleware';
import prisma from '../config/database.config';
import { ResponseUtil } from '../utils/response';
import { ValidationError, NotFoundError, AuthorizationError } from '../utils/errors';
import { AuditService } from '../services/audit.service';
import { logger } from '../config/logger.config';

const auditService = new AuditService();

export class DocumentController {
    async uploadDocument(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;
            const { type, fileName, fileUrl, fileSize, mimeType } = req.body;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            // Verify filing exists
            const filing = await prisma.filing.findUnique({
                where: { id: filingId },
            });

            if (!filing) {
                throw new NotFoundError('Filing');
            }

            const document = await prisma.document.create({
                data: {
                    filingId,
                    type: type as DocumentType,
                    fileName,
                    fileUrl,
                    fileSize,
                    mimeType,
                    uploadedBy: req.user!.id,
                },
            });

            // Update filing document flags
            const flagUpdate: any = {};
            if (type === 'FORM_26AS') flagUpdate.has26AS = true;
            if (type === 'COI') flagUpdate.hasCOI = true;
            if (type === 'ITR') flagUpdate.hasITR = true;
            if (type === 'AIS') flagUpdate.hasAIS = true;
            if (type === 'BOP') flagUpdate.hasBOP = true;
            if (type === 'NTR') flagUpdate.hasNTR = true;

            if (Object.keys(flagUpdate).length > 0) {
                await prisma.filing.update({
                    where: { id: filingId },
                    data: flagUpdate,
                });
            }

            auditService.logAction({
                userId: req.user!.id,
                action: 'CREATE',
                resource: 'Document',
                resourceId: document.id,
                changes: { type, fileName },
            });

            logger.info(`Document uploaded: ${document.id} (${type})`);

            return ResponseUtil.created(res, document, 'Document uploaded successfully');
        } catch (error) {
            return next(error);
        }
    }

    async getDocumentsByFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const documents = await prisma.document.findMany({
                where: { filingId },
                orderBy: { uploadedAt: 'desc' },
            });

            return ResponseUtil.success(res, documents);
        } catch (error) {
            return next(error);
        }
    }

    async reviewDocument(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { documentId } = req.params;
            const { isApproved, comments } = req.body;

            if (!documentId) {
                throw new ValidationError('Document ID is required');
            }

            // Makers cannot review documents
            if (req.user!.role === 'MAKER') {
                throw new AuthorizationError('Makers cannot review documents');
            }

            const document = await prisma.document.findUnique({
                where: { id: documentId },
            });

            if (!document) {
                throw new NotFoundError('Document');
            }

            const updatedDocument = await prisma.document.update({
                where: { id: documentId },
                data: {
                    isApproved,
                    reviewedBy: req.user!.id,
                    reviewedAt: new Date(),
                    reviewComments: isApproved ? comments : null,
                    rejectionComments: !isApproved ? comments : null,
                },
            });

            auditService.logAction({
                userId: req.user!.id,
                action: isApproved ? 'APPROVE' : 'REJECT',
                resource: 'Document',
                resourceId: documentId,
                changes: { isApproved, comments },
            });

            logger.info(`Document ${documentId} ${isApproved ? 'approved' : 'rejected'}`);

            return ResponseUtil.success(
                res,
                updatedDocument,
                `Document ${isApproved ? 'approved' : 'rejected'}`
            );
        } catch (error) {
            return next(error);
        }
    }

    async deleteDocument(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { documentId } = req.params;

            if (!documentId) {
                throw new ValidationError('Document ID is required');
            }

            const document = await prisma.document.findUnique({
                where: { id: documentId },
            });

            if (!document) {
                throw new NotFoundError('Document');
            }

            // Only uploader or TL+ can delete
            if (
                document.uploadedBy !== req.user!.id &&
                !['TEAM_LEAD', 'SUPER_TL'].includes(req.user!.role)
            ) {
                throw new AuthorizationError('Cannot delete this document');
            }

            await prisma.document.delete({
                where: { id: documentId },
            });

            auditService.logAction({
                userId: req.user!.id,
                action: 'DELETE',
                resource: 'Document',
                resourceId: documentId,
            });

            logger.info(`Document deleted: ${documentId}`);

            return ResponseUtil.success(res, null, 'Document deleted');
        } catch (error) {
            return next(error);
        }
    }
}
