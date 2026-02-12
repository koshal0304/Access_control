import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware';
import { AuditService } from '../services/audit.service';
import { logger } from '../config/logger.config';

const auditService = new AuditService();

/**
 * Audit log middleware — logs user actions on response finish.
 *
 * Captures: userId, action, resource, resourceId, method, body, IP, user-agent.
 * Logs only on successful operations (2xx status codes).
 *
 * The audit write is **awaited** so failures are captured and logged rather than
 * silently swallowed. However, audit failures do NOT fail the request — the
 * response has already been sent by the time this runs.
 */
export function auditLog(action: string, resource: string) {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        // Hook into the 'finish' event after the response is sent
        res.on('finish', () => {
            // Only audit successful operations
            if (res.statusCode >= 200 && res.statusCode < 300 && req.user) {
                const resourceId =
                    req.params.filingId ||
                    req.params.clientId ||
                    req.params.id ||
                    '';

                // Await the audit log write and capture errors
                auditService
                    .logAction({
                        userId: req.user.id,
                        action: action as any,
                        resource,
                        resourceId,
                        changes: {
                            method: req.method,
                            body: req.body,
                        },
                        ipAddress:
                            req.ip || req.socket.remoteAddress || 'unknown',
                        userAgent: req.get('user-agent') || 'unknown',
                        success: true,
                    })
                    .catch((error: Error) => {
                        // Log audit failure but do NOT crash the process
                        logger.error(
                            `Audit log write failed for ${action} on ${resource}: ${error.message}`
                        );
                    });
            }
        });

        next();
    };
}
