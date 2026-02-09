export const CONSTANTS = {
    // Token expiration
    ACCESS_TOKEN_EXPIRY: '15m',
    REFRESH_TOKEN_EXPIRY_DAYS: 7,

    // Bcrypt rounds
    BCRYPT_ROUNDS: 12,

    // Rate limiting
    AUTH_RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    AUTH_RATE_LIMIT_MAX_REQUESTS: 5,
    API_RATE_LIMIT_WINDOW_MS: 1 * 60 * 1000, // 1 minute
    API_RATE_LIMIT_MAX_REQUESTS: 100,

    // Password policy
    PASSWORD_MIN_LENGTH: 12,
    PASSWORD_REGEX: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,

    // File upload
    MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
    ALLOWED_FILE_TYPES: ['application/pdf', 'application/json', 'text/csv'],

    // Pagination
    DEFAULT_PAGE_SIZE: 20,
    MAX_PAGE_SIZE: 100,

    // Cache TTL
    PERMISSION_CACHE_TTL: 5 * 60, // 5 minutes
    SESSION_CACHE_TTL: 15 * 60, // 15 minutes

    // Account lockout
    MAX_FAILED_LOGIN_ATTEMPTS: 5,
    LOCKOUT_DURATION_MINUTES: 30,
} as const;

export const MODULES = {
    ANALYTICS: 'ANALYTICS',
    COI_EMAIL: 'COI_EMAIL',
    ITR_EMAIL: 'ITR_EMAIL',
    ACKNOWLEDGEMENT_EMAIL: 'ACKNOWLEDGEMENT_EMAIL',
    RECONCILIATION_26AS: 'RECONCILIATION_26AS',
    RECONCILIATION_AIS: 'RECONCILIATION_AIS',
    DOCUMENT_REVIEW: 'DOCUMENT_REVIEW',
    ITR_GENERATION: 'ITR_GENERATION',
    ITR_REVIEW: 'ITR_REVIEW',
    ITR_JSON: 'ITR_JSON',
    APPROVAL: 'APPROVAL',
    EMAIL: 'EMAIL',
    DOCUMENT: 'DOCUMENT',
    RECONCILIATION: 'RECONCILIATION',
    GLOBAL_VIEW: 'GLOBAL_VIEW',
    USER_MANAGEMENT: 'USER_MANAGEMENT',
    FILING: 'FILING',
} as const;

export const ROLES = {
    MAKER: 'MAKER',
    CHECKER: 'CHECKER',
    TEAM_LEAD: 'TEAM_LEAD',
    SUPER_TL: 'SUPER_TL',
    PARTNER: 'PARTNER',
} as const;
