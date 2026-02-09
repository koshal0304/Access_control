import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { ResponseUtil } from '../utils/response';
import { logger } from '../config/logger.config';

export const errorHandler = (
    err: Error | AppError,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    if (err instanceof AppError) {
        logger.warn(
            `${err.statusCode} - ${err.message} - ${req.originalUrl} - ${req.method} - ${req.ip}`
        );

        return ResponseUtil.error(
            res,
            err.message,
            err.statusCode,
            err.constructor.name
        );
    }

    // Handle Prisma errors
    if (err.name === 'PrismaClientKnownRequestError') {
        logger.error(`Prisma Error: ${err.message}`);
        return ResponseUtil.error(res, 'Database operation failed', 500);
    }

    // Handle JWT errors
    if (err.name === 'JsonWebTokenError') {
        return ResponseUtil.error(res, 'Invalid token', 401);
    }

    if (err.name === 'TokenExpiredError') {
        return ResponseUtil.error(res, 'Token expired', 401);
    }

    // Log unhandled errors
    logger.error(`Unhandled Error: ${err.stack}`);

    // Don't leak error details in production
    const message =
        process.env.NODE_ENV === 'production'
            ? 'Internal server error'
            : err.message;

    return ResponseUtil.error(res, message, 500);
};

// 404 handler
export const notFoundHandler = (req: Request, res: Response) => {
    return ResponseUtil.error(
        res,
        `Route ${req.originalUrl} not found`,
        404,
        'NOT_FOUND'
    );
};
