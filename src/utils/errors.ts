/**
 * Custom Error Classes
 *
 * Standardized error hierarchy for the tax-automation-platform.
 * All errors include codes for programmatic handling and proper HTTP status codes.
 *
 * @module utils/errors
 */

// =============================================================================
// ERROR CODES
// =============================================================================

/**
 * Standardized error codes for programmatic error handling.
 * Format: CATEGORY_SPECIFIC_ERROR
 */
export enum ErrorCode {
    // Authentication Errors (AUTH_XXX)
    AUTH_INVALID_CREDENTIALS = 'AUTH_001',
    AUTH_TOKEN_INVALID = 'AUTH_002',
    AUTH_TOKEN_EXPIRED = 'AUTH_003',
    AUTH_SESSION_INVALID = 'AUTH_004',
    AUTH_SESSION_EXPIRED = 'AUTH_005',
    AUTH_ACCOUNT_LOCKED = 'AUTH_006',
    AUTH_ACCOUNT_INACTIVE = 'AUTH_007',

    // Authorization Errors (AUTHZ_XXX)
    AUTHZ_ACCESS_DENIED = 'AUTHZ_001',
    AUTHZ_INSUFFICIENT_ROLE = 'AUTHZ_002',
    AUTHZ_PERMISSION_DENIED = 'AUTHZ_003',
    AUTHZ_CLIENT_ACCESS_DENIED = 'AUTHZ_004',
    AUTHZ_FILING_ACCESS_DENIED = 'AUTHZ_005',

    // Validation Errors (VAL_XXX)
    VAL_INVALID_INPUT = 'VAL_001',
    VAL_MISSING_REQUIRED = 'VAL_002',
    VAL_INVALID_FORMAT = 'VAL_003',

    // Resource Errors (RES_XXX)
    RES_NOT_FOUND = 'RES_001',
    RES_ALREADY_EXISTS = 'RES_002',
    RES_CONFLICT = 'RES_003',

    // Rate Limiting (RATE_XXX)
    RATE_LIMIT_EXCEEDED = 'RATE_001',

    // System Errors (SYS_XXX)
    SYS_INTERNAL_ERROR = 'SYS_001',
    SYS_DATABASE_ERROR = 'SYS_002',
    SYS_CACHE_ERROR = 'SYS_003',
}

// =============================================================================
// BASE ERROR CLASS
// =============================================================================

/**
 * Base application error class.
 * All custom errors should extend this class.
 *
 * @example
 * throw new AppError('Something went wrong', ErrorCode.SYS_INTERNAL_ERROR, 500);
 */
export class AppError extends Error {
    /** HTTP status code */
    public readonly statusCode: number;
    /** Error code for programmatic handling */
    public readonly code: ErrorCode | string;
    /** Whether this error is operational (expected) vs programmer error */
    public readonly isOperational: boolean;
    /** Additional error details */
    public readonly details?: Record<string, unknown>;

    constructor(
        message: string,
        code: ErrorCode | string = ErrorCode.SYS_INTERNAL_ERROR,
        statusCode: number = 500,
        isOperational: boolean = true,
        details?: Record<string, unknown>
    ) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.details = details;

        // Maintains proper stack trace
        Error.captureStackTrace(this, this.constructor);

        // Set the prototype explicitly for proper instanceof checks
        Object.setPrototypeOf(this, new.target.prototype);
    }

    /**
     * Convert error to JSON-serializable object.
     */
    toJSON() {
        return {
            code: this.code,
            message: this.message,
            statusCode: this.statusCode,
            details: this.details,
        };
    }
}

// =============================================================================
// AUTHENTICATION ERRORS
// =============================================================================

/**
 * Authentication error - invalid credentials, expired tokens, etc.
 * HTTP Status: 401 Unauthorized
 */
export class AuthenticationError extends AppError {
    constructor(
        message: string = 'Authentication failed',
        code: ErrorCode = ErrorCode.AUTH_INVALID_CREDENTIALS
    ) {
        super(message, code, 401);
    }
}

// =============================================================================
// AUTHORIZATION ERRORS
// =============================================================================

/**
 * Authorization error - insufficient permissions, access denied.
 * HTTP Status: 403 Forbidden
 */
export class AuthorizationError extends AppError {
    constructor(
        message: string = 'Access denied',
        code: ErrorCode = ErrorCode.AUTHZ_ACCESS_DENIED
    ) {
        super(message, code, 403);
    }
}

// =============================================================================
// VALIDATION ERRORS
// =============================================================================

/**
 * Validation error - invalid input data.
 * HTTP Status: 400 Bad Request
 */
export class ValidationError extends AppError {
    /** Validation field errors */
    public readonly fieldErrors?: Record<string, string[]>;

    constructor(
        message: string,
        fieldErrors?: Record<string, string[]>
    ) {
        super(message, ErrorCode.VAL_INVALID_INPUT, 400, true, { fieldErrors });
        this.fieldErrors = fieldErrors;
    }
}

// =============================================================================
// RESOURCE ERRORS
// =============================================================================

/**
 * Not found error - requested resource doesn't exist.
 * HTTP Status: 404 Not Found
 */
export class NotFoundError extends AppError {
    constructor(resource: string = 'Resource') {
        super(`${resource} not found`, ErrorCode.RES_NOT_FOUND, 404);
    }
}

/**
 * Conflict error - resource already exists or state conflict.
 * HTTP Status: 409 Conflict
 */
export class ConflictError extends AppError {
    constructor(message: string) {
        super(message, ErrorCode.RES_CONFLICT, 409);
    }
}

// =============================================================================
// RATE LIMITING ERRORS
// =============================================================================

/**
 * Too many requests error - rate limit exceeded.
 * HTTP Status: 429 Too Many Requests
 */
export class TooManyRequestsError extends AppError {
    /** Time in seconds until the rate limit resets */
    public readonly retryAfter?: number;

    constructor(message: string = 'Too many requests', retryAfter?: number) {
        super(message, ErrorCode.RATE_LIMIT_EXCEEDED, 429, true, { retryAfter });
        this.retryAfter = retryAfter;
    }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Check if an error is an operational (expected) error.
 */
export function isOperationalError(error: unknown): boolean {
    return error instanceof AppError && error.isOperational;
}

/**
 * Normalize any error to an AppError.
 * Useful for consistent error handling in catch blocks.
 */
export function normalizeError(error: unknown): AppError {
    if (error instanceof AppError) {
        return error;
    }

    if (error instanceof Error) {
        return new AppError(error.message, ErrorCode.SYS_INTERNAL_ERROR, 500, false);
    }

    return new AppError(
        typeof error === 'string' ? error : 'An unknown error occurred',
        ErrorCode.SYS_INTERNAL_ERROR,
        500,
        false
    );
}
