/**
 * Middleware Barrel Export
 *
 * Central export point for all middleware functions.
 * Provides clean imports and middleware composition utilities.
 *
 * @example
 * import { authenticate, authorize, checkPermission, composeMiddleware } from '@/middleware';
 *
 * @module middleware
 */

// Authentication & Authorization
export { authenticate, authorize, AuthRequest } from './auth.middleware';
export { checkPermission, clearPermissionCache } from './permission.middleware';

// Data Access Control
export {
    validateClientAccess,
    validateFilingAccess,
    getAccessibleClientIds,
    clearAccessCache,
} from './dataIsolation.middleware';

// Request Processing
export { validate } from './validation.middleware';
export { auditLog } from './audit.middleware';

// Error Handling
export { errorHandler, notFoundHandler } from './errorHandler.middleware';
