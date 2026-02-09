import { Response, NextFunction } from 'express';
import { ActionType } from '@prisma/client';
import { AuthRequest } from './auth.middleware';
import { AuditService } from '../services/audit.service';

const auditService = new AuditService();

export const auditLog = (action: ActionType, resource: string) => {
    return async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                return next();
            }

            const resourceId =
                req.params.id ||
                req.params.clientId ||
                req.params.filingId ||
                req.params.documentId ||
                req.params.reconciliationId ||
                req.body.id ||
                'N/A';

            const originalSend = res.json;
            res.json = function (body: any) {
                // Only log on successful operations
                if (res.statusCode < 400) {
                    auditService
                        .logAction({
                            userId: req.user!.id,
                            action,
                            resource,
                            resourceId,
                            changes: {
                                method: req.method,
                                path: req.path,
                                body: req.body,
                            },
                            ipAddress: req.ip,
                            userAgent: req.get('user-agent'),
                        })
                        .catch((err) => {
                            // Don't block the response if audit logging fails
                            console.error('Audit logging failed:', err);
                        });
                }

                return originalSend.call(this, body);
            };

            next();
        } catch (error) {
            // Don't block request if audit fails
            next();
        }
    };
};
