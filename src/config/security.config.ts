import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { Express } from 'express';
import { CONSTANTS } from '../utils/constants';

export function configureSecurityMiddleware(app: Express) {
    // Helmet for security headers
    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    scriptSrc: ["'self'"],
                    imgSrc: ["'self'", 'data:', 'https:'],
                    connectSrc: ["'self'"],
                    fontSrc: ["'self'"],
                    objectSrc: ["'none'"],
                    mediaSrc: ["'self'"],
                    frameSrc: ["'none'"],
                },
            },
            hsts: {
                maxAge: 31536000, // 1 year
                includeSubDomains: true,
                preload: true,
            },
            noSniff: true,
            referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
            xssFilter: true,
        })
    );

    // Rate limiting for authentication endpoints
    const authLimiter = rateLimit({
        windowMs: CONSTANTS.AUTH_RATE_LIMIT_WINDOW_MS,
        max: CONSTANTS.AUTH_RATE_LIMIT_MAX_REQUESTS,
        message: {
            success: false,
            error: {
                message: 'Too many login attempts, please try again later',
                code: 'RATE_LIMIT_EXCEEDED',
            },
        },
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: false,
    });

    app.use('/api/v1/auth/login', authLimiter);

    // General API rate limiting
    const apiLimiter = rateLimit({
        windowMs: CONSTANTS.API_RATE_LIMIT_WINDOW_MS,
        max: CONSTANTS.API_RATE_LIMIT_MAX_REQUESTS,
        message: {
            success: false,
            error: {
                message: 'Too many requests, please slow down',
                code: 'RATE_LIMIT_EXCEEDED',
            },
        },
        standardHeaders: true,
        legacyHeaders: false,
    });

    app.use('/api/v1/', apiLimiter);

    // Disable X-Powered-By header
    app.disable('x-powered-by');
}
