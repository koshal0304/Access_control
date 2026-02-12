/**
 * Application Constants
 *
 * Centralized configuration constants for the tax-automation-platform.
 * Using TypeScript enums and const objects for type safety.
 *
 * @module utils/constants
 */

// =============================================================================
// AUTHENTICATION & SECURITY
// =============================================================================

/**
 * Authentication-related constants.
 */
export const AUTH = {
    /** JWT access token expiry time */
    ACCESS_TOKEN_EXPIRY: '15m',
    /** Refresh token validity in days */
    REFRESH_TOKEN_EXPIRY_DAYS: 7,
    /** Bcrypt salt rounds for password hashing */
    BCRYPT_ROUNDS: 12,
    /** Maximum failed login attempts before lockout */
    MAX_FAILED_LOGIN_ATTEMPTS: 5,
    /** Account lockout duration in minutes */
    LOCKOUT_DURATION_MINUTES: 30,
} as const;

/**
 * Password policy requirements.
 */
export const PASSWORD_POLICY = {
    /** Minimum password length */
    MIN_LENGTH: 12,
    /** Password complexity regex (uppercase, lowercase, digit, special char) */
    REGEX: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
    /** Human-readable requirements */
    REQUIREMENTS: [
        'At least 12 characters',
        'At least one uppercase letter',
        'At least one lowercase letter',
        'At least one number',
        'At least one special character (!@#$%^&*(),.?":{}|<>)',
    ],
} as const;

// =============================================================================
// RATE LIMITING
// =============================================================================

/**
 * Rate limiting configuration.
 */
export const RATE_LIMITS = {
    /** Auth endpoints rate limit window (15 minutes) */
    AUTH_WINDOW_MS: 15 * 60 * 1000,
    /** Max auth requests per window */
    AUTH_MAX_REQUESTS: 5,
    /** API endpoints rate limit window (1 minute) */
    API_WINDOW_MS: 1 * 60 * 1000,
    /** Max API requests per window */
    API_MAX_REQUESTS: 100,
} as const;

// =============================================================================
// FILE UPLOAD
// =============================================================================

/**
 * File upload constraints.
 */
export const FILE_UPLOAD = {
    /** Maximum file size in bytes (10MB) */
    MAX_SIZE: 10 * 1024 * 1024,
    /** Maximum file size in MB (human readable) */
    MAX_SIZE_MB: 10,
    /** Allowed MIME types for uploads */
    ALLOWED_TYPES: ['application/pdf', 'application/json', 'text/csv'] as readonly string[],
} as const;

// =============================================================================
// PAGINATION
// =============================================================================

/**
 * Pagination defaults.
 */
export const PAGINATION = {
    /** Default number of items per page */
    DEFAULT_PAGE_SIZE: 20,
    /** Maximum allowed items per page */
    MAX_PAGE_SIZE: 100,
    /** Minimum page number */
    MIN_PAGE: 1,
} as const;

// =============================================================================
// CACHING
// =============================================================================

/**
 * Cache TTL values in seconds.
 */
export const CACHE_TTL = {
    /** Permission cache TTL (5 minutes) */
    PERMISSION: 5 * 60,
    /** Session cache TTL (15 minutes) */
    SESSION: 15 * 60,
    /** Client access cache TTL (15 minutes) */
    CLIENT_ACCESS: 15 * 60,
} as const;

// =============================================================================
// PERMISSION MODULES (Enum)
// =============================================================================

/**
 * Permission module identifiers.
 * Used in RBAC permission checks.
 */
export enum Module {
    // Analytics & Reporting
    ANALYTICS = 'ANALYTICS',
    GLOBAL_VIEW = 'GLOBAL_VIEW',

    // Email Modules
    COI_EMAIL = 'COI_EMAIL',
    ITR_EMAIL = 'ITR_EMAIL',
    ACKNOWLEDGEMENT_EMAIL = 'ACKNOWLEDGEMENT_EMAIL',
    EMAIL = 'EMAIL',

    // Document Handling
    DOCUMENT = 'DOCUMENT',
    DOCUMENT_REVIEW = 'DOCUMENT_REVIEW',

    // ITR Processing
    ITR_GENERATION = 'ITR_GENERATION',
    ITR_REVIEW = 'ITR_REVIEW',
    ITR_JSON = 'ITR_JSON',

    // Reconciliation
    RECONCILIATION = 'RECONCILIATION',
    RECONCILIATION_26AS = 'RECONCILIATION_26AS',
    RECONCILIATION_AIS = 'RECONCILIATION_AIS',

    // Core Workflow
    FILING = 'FILING',
    APPROVAL = 'APPROVAL',

    // Administration
    USER_MANAGEMENT = 'USER_MANAGEMENT',
    TEAM = 'TEAM',
    CLIENT = 'CLIENT',
}

/**
 * For backward compatibility, expose MODULES as object.
 * @deprecated Use Module enum instead.
 */
export const MODULES = {
    ANALYTICS: Module.ANALYTICS,
    COI_EMAIL: Module.COI_EMAIL,
    ITR_EMAIL: Module.ITR_EMAIL,
    ACKNOWLEDGEMENT_EMAIL: Module.ACKNOWLEDGEMENT_EMAIL,
    RECONCILIATION_26AS: Module.RECONCILIATION_26AS,
    RECONCILIATION_AIS: Module.RECONCILIATION_AIS,
    DOCUMENT_REVIEW: Module.DOCUMENT_REVIEW,
    ITR_GENERATION: Module.ITR_GENERATION,
    ITR_REVIEW: Module.ITR_REVIEW,
    ITR_JSON: Module.ITR_JSON,
    APPROVAL: Module.APPROVAL,
    EMAIL: Module.EMAIL,
    DOCUMENT: Module.DOCUMENT,
    RECONCILIATION: Module.RECONCILIATION,
    GLOBAL_VIEW: Module.GLOBAL_VIEW,
    USER_MANAGEMENT: Module.USER_MANAGEMENT,
    FILING: Module.FILING,
} as const;

// =============================================================================
// ROLES (Enum)
// =============================================================================

/**
 * User role identifiers.
 * Matches Prisma Role enum.
 */
export enum UserRole {
    MAKER = 'MAKER',
    CHECKER = 'CHECKER',
    TEAM_LEAD = 'TEAM_LEAD',
    SUPER_TL = 'SUPER_TL',
    PARTNER = 'PARTNER',
}

/**
 * Role hierarchy levels (higher = more access).
 */
export const ROLE_HIERARCHY: Record<UserRole, number> = {
    [UserRole.MAKER]: 1,
    [UserRole.CHECKER]: 2,
    [UserRole.TEAM_LEAD]: 3,
    [UserRole.SUPER_TL]: 4,
    [UserRole.PARTNER]: 5,
};

/**
 * Roles with global access (can see all clients).
 */
export const GLOBAL_ACCESS_ROLES: readonly UserRole[] = [
    UserRole.SUPER_TL,
    UserRole.PARTNER,
];

/**
 * For backward compatibility, expose ROLES as object.
 * @deprecated Use UserRole enum instead.
 */
export const ROLES = {
    MAKER: UserRole.MAKER,
    CHECKER: UserRole.CHECKER,
    TEAM_LEAD: UserRole.TEAM_LEAD,
    SUPER_TL: UserRole.SUPER_TL,
    PARTNER: UserRole.PARTNER,
} as const;

// =============================================================================
// LEGACY CONSTANTS OBJECT
// =============================================================================

/**
 * Legacy constants object for backward compatibility.
 * @deprecated Use specific constant objects (AUTH, RATE_LIMITS, etc.) instead.
 */
export const CONSTANTS = {
    // Token expiration
    ACCESS_TOKEN_EXPIRY: AUTH.ACCESS_TOKEN_EXPIRY,
    REFRESH_TOKEN_EXPIRY_DAYS: AUTH.REFRESH_TOKEN_EXPIRY_DAYS,

    // Bcrypt rounds
    BCRYPT_ROUNDS: AUTH.BCRYPT_ROUNDS,

    // Rate limiting
    AUTH_RATE_LIMIT_WINDOW_MS: RATE_LIMITS.AUTH_WINDOW_MS,
    AUTH_RATE_LIMIT_MAX_REQUESTS: RATE_LIMITS.AUTH_MAX_REQUESTS,
    API_RATE_LIMIT_WINDOW_MS: RATE_LIMITS.API_WINDOW_MS,
    API_RATE_LIMIT_MAX_REQUESTS: RATE_LIMITS.API_MAX_REQUESTS,

    // Password policy
    PASSWORD_MIN_LENGTH: PASSWORD_POLICY.MIN_LENGTH,
    PASSWORD_REGEX: PASSWORD_POLICY.REGEX,

    // File upload
    MAX_FILE_SIZE: FILE_UPLOAD.MAX_SIZE,
    ALLOWED_FILE_TYPES: FILE_UPLOAD.ALLOWED_TYPES,

    // Pagination
    DEFAULT_PAGE_SIZE: PAGINATION.DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE: PAGINATION.MAX_PAGE_SIZE,

    // Cache TTL
    PERMISSION_CACHE_TTL: CACHE_TTL.PERMISSION,
    SESSION_CACHE_TTL: CACHE_TTL.SESSION,

    // Account lockout
    MAX_FAILED_LOGIN_ATTEMPTS: AUTH.MAX_FAILED_LOGIN_ATTEMPTS,
    LOCKOUT_DURATION_MINUTES: AUTH.LOCKOUT_DURATION_MINUTES,
} as const;

