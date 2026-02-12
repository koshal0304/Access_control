import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes';
import { helmetConfig, authRateLimit, apiRateLimit } from './config/security.config';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.middleware';
import { logger } from './config/logger.config';

// Load environment variables
dotenv.config();

const app = express();

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// Security headers (Helmet)
app.use(helmetConfig);

// CORS
app.use(
    cors({
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Issue #2 — CSRF Protection (opt-in via CSRF_ENABLED env var).
// For API-only servers consumed by non-browser clients (Streamlit, mobile),
// CSRF is not needed. Enable it for browser-facing deployments.
if (process.env.CSRF_ENABLED === 'true') {
    logger.info('CSRF protection enabled');
    // Double-submit cookie pattern:
    // The server validates that the X-CSRF-Token header matches a server-generated
    // cookie value. Works with CORS credentials mode.
    app.use((req, res, next) => {
        // Skip CSRF for safe methods and auth endpoints
        const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
        const exemptPaths = ['/api/v1/auth/login', '/api/v1/auth/refresh', '/health'];

        if (safeMethods.includes(req.method) || exemptPaths.some(p => req.path.startsWith(p))) {
            return next();
        }

        // Set CSRF cookie on every response if not present
        if (!req.cookies?.csrfToken) {
            const crypto = require('crypto');
            const token = crypto.randomBytes(32).toString('hex');
            res.cookie('csrfToken', token, {
                httpOnly: false, // JS must read it to send in header
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
            });
            // First request sets the cookie, skip validation
            return next();
        }

        // Validate: X-CSRF-Token header must match cookie
        const headerToken = req.get('X-CSRF-Token');
        const cookieToken = req.cookies?.csrfToken;

        if (!headerToken || headerToken !== cookieToken) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'CSRF_INVALID',
                    message: 'Invalid or missing CSRF token',
                },
                timestamp: new Date().toISOString(),
            });
        }

        next();
    });
}

// Rate limiting
app.use('/api/v1/auth', authRateLimit);
app.use('/api/v1', apiRateLimit);

// Request logging
app.use((req, _res, next) => {
    logger.http(`${req.method} ${req.url}`);
    next();
});

// Health check endpoint
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

// API routes
app.use('/api/v1', routes);

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

export default app;
