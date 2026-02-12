/**
 * Middleware Composition Utilities
 *
 * Provides utilities for composing middleware chains,
 * reducing boilerplate in route definitions.
 *
 * @module middleware/compose
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { Role, ActionType } from '@prisma/client';
import { authenticate, authorize, AuthRequest } from './auth.middleware';
import { checkPermission } from './permission.middleware';
import { validateClientAccess, validateFilingAccess } from './dataIsolation.middleware';
import { auditLog } from './audit.middleware';

/**
 * Compose multiple middleware functions into a single middleware array.
 * Useful for creating reusable middleware chains.
 *
 * @param middlewares - Array of middleware functions to compose
 * @returns Array of middleware functions
 *
 * @example
 * const authChain = composeMiddleware(authenticate, authorize('ADMIN'), rateLimit);
 * router.get('/admin', ...authChain, controller.method);
 */
export const composeMiddleware = (
    ...middlewares: RequestHandler[]
): RequestHandler[] => {
    return middlewares.filter(Boolean);
};

/**
 * Create a complete authentication and authorization middleware chain.
 * Combines authenticate, authorize, and checkPermission in one call.
 *
 * @param roles - Allowed roles for this route
 * @param module - Permission module to check
 * @param action - Permission action to check
 * @returns Array of middleware functions
 *
 * @example
 * // Instead of:
 * router.post('/filings', authenticate, authorize('MAKER'), checkPermission('FILING', 'CREATE'), ...)
 *
 * // Use:
 * router.post('/filings', ...withAuth(['MAKER'], 'FILING', 'CREATE'), ...)
 */
export const withAuth = (
    roles: Role[],
    module: string,
    action: ActionType
): RequestHandler[] => {
    return composeMiddleware(
        authenticate,
        authorize(...roles),
        checkPermission(module, action)
    );
};

/**
 * Create middleware chain for resource access with auditing.
 * Includes authentication, authorization, data isolation, and audit logging.
 *
 * @param config - Configuration for the middleware chain
 * @returns Array of middleware functions
 *
 * @example
 * router.post('/filings/:filingId/approve',
 *   ...withResourceAccess({
 *     roles: ['CHECKER', 'TEAM_LEAD', 'SUPER_TL'],
 *     module: 'FILING',
 *     action: 'APPROVE',
 *     resourceType: 'filing',
 *     auditAction: 'APPROVE',
 *   }),
 *   controller.approveFiling
 * );
 */
export const withResourceAccess = (config: {
    roles: Role[];
    module: string;
    action: ActionType;
    resourceType: 'client' | 'filing';
    auditAction?: ActionType;
    auditResource?: string;
}): RequestHandler[] => {
    const middlewares: RequestHandler[] = [
        authenticate,
        authorize(...config.roles),
        checkPermission(config.module, config.action),
    ];

    // Add appropriate data isolation middleware
    if (config.resourceType === 'client') {
        middlewares.push(validateClientAccess);
    } else if (config.resourceType === 'filing') {
        middlewares.push(validateFilingAccess);
    }

    // Add audit logging if specified
    if (config.auditAction && config.auditResource) {
        middlewares.push(auditLog(config.auditAction, config.auditResource));
    }

    return middlewares;
};

/**
 * Create a typed async handler wrapper that catches errors.
 * Eliminates the need for try-catch in every controller method.
 *
 * @param handler - Async route handler function
 * @returns Wrapped handler with error handling
 *
 * @example
 * router.get('/filings', asyncHandler(async (req, res) => {
 *   const filings = await filingService.getFilings();
 *   res.json(filings);
 * }));
 */
export const asyncHandler = (
    handler: (req: AuthRequest, res: Response, next: NextFunction) => Promise<any>
): RequestHandler => {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(handler(req as AuthRequest, res, next)).catch(next);
    };
};

/**
 * Create middleware that injects dependencies into the request.
 * Useful for controller-level dependency injection.
 *
 * @param deps - Dependencies to inject
 * @returns Middleware that attaches dependencies to request
 *
 * @example
 * router.use(injectDeps({ filingService, auditService }));
 */
export const injectDeps = <T extends Record<string, any>>(
    deps: T
): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction) => {
        (req as any).deps = deps;
        next();
    };
};
