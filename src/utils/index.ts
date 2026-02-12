/**
 * Utils Barrel Export
 *
 * Central export point for all utility modules.
 *
 * @example
 * import { CONSTANTS, ValidationError, ResponseUtil } from '@/utils';
 *
 * @module utils
 */

// Constants and Configuration
export {
    CONSTANTS,
    AUTH,
    PASSWORD_POLICY,
    RATE_LIMITS,
    FILE_UPLOAD,
    PAGINATION,
    CACHE_TTL,
    Module,
    MODULES,
    UserRole,
    ROLES,
    ROLE_HIERARCHY,
    GLOBAL_ACCESS_ROLES,
} from './constants';

// Error Classes and Helpers
export {
    ErrorCode,
    AppError,
    AuthenticationError,
    AuthorizationError,
    ValidationError,
    NotFoundError,
    ConflictError,
    TooManyRequestsError,
    isOperationalError,
    normalizeError,
} from './errors';

// Response Utilities
export {
    ResponseUtil,
    SuccessResponse,
    ErrorResponse,
} from './response';

// Validation Schemas
export {
    loginSchema,
    refreshTokenSchema,
    createUserSchema,
    createClientSchema,
    updateClientSchema,
    createFilingSchema,
    filingActionSchema,
    rejectFilingSchema,
    uploadDocumentSchema,
    reviewDocumentSchema,
    sendEmailSchema,
    createReconciliationSchema,
    reviewReconciliationSchema,
    assignClientSchema,
    assignTeamSchema,
    uploadITRJsonSchema,
    paginationSchema,
} from './validators';
