import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

/**
 * Security Configuration
 *
 * Configures Helmet for HTTP security headers and rate-limiting
 * for different endpoint categories.
 *
 * @module config/security
 */

// =============================================================================
// HELMET CONFIGURATION
// =============================================================================

export const helmetConfig = helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
    },
});

// =============================================================================
// RATE LIMITING
// =============================================================================

/**
 * Auth-specific rate limiter — strict limits for login/refresh endpoints.
 * 5 requests per 15-minute window.
 */
export const authRateLimit = rateLimit({
    windowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '900000'),
    max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '5'),
    message: {
        success: false,
        error: {
            code: 'RATE_001',
            message: 'Too many authentication attempts, please try again later',
        },
        timestamp: new Date().toISOString(),
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * General API rate limiter — moderate limits for standard endpoints.
 * 100 requests per 1-minute window.
 */
export const apiRateLimit = rateLimit({
    windowMs: parseInt(process.env.API_RATE_LIMIT_WINDOW_MS || '60000'),
    max: parseInt(process.env.API_RATE_LIMIT_MAX || '100'),
    message: {
        success: false,
        error: {
            code: 'RATE_001',
            message: 'Too many requests, please try again later',
        },
        timestamp: new Date().toISOString(),
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * Issue #20 — Sensitive operations rate limiter.
 * Stricter limits for high-risk endpoints: password changes, permission updates.
 * 3 requests per 15-minute window.
 */
export const sensitiveRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 3,
    message: {
        success: false,
        error: {
            code: 'RATE_001',
            message: 'Too many sensitive operations, please try again later',
        },
        timestamp: new Date().toISOString(),
    },
    standardHeaders: true,
    legacyHeaders: false,
});
