import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import prisma from '../config/database.config';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../config/logger.config';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: Role;
        sessionId: string;
    };
}

export const authenticate = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
) => {
    try {
        // Extract token from Authorization header
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new AuthenticationError('No token provided');
        }

        const token = authHeader.substring(7);

        // Verify JWT token (RS256 with public key)
        const publicKey = process.env.JWT_PUBLIC_KEY!.replace(/\\n/g, '\n');
        const decoded = jwt.verify(token, publicKey, {
            algorithms: ['RS256'],
            issuer: 'tax-automation-platform',
            audience: 'tax-automation-api',
        }) as {
            userId: string;
            email: string;
            role: Role;
            sessionId: string;
            typ?: string;
        };

        // Reject tokens that are not access tokens (e.g. refresh tokens)
        if (decoded.typ !== undefined && decoded.typ !== 'access') {
            throw new AuthenticationError('Invalid token type');
        }

        // Validate session exists and not expired
        const session = await prisma.session.findUnique({
            where: { id: decoded.sessionId },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        role: true,
                        isActive: true,
                        lockedUntil: true,
                    },
                },
            },
        });

        if (!session || !session.isActive) {
            throw new AuthenticationError('Session invalid or expired');
        }

        if (session.expiresAt < new Date()) {
            // Mark session as inactive
            await prisma.session.update({
                where: { id: session.id },
                data: { isActive: false },
            });
            throw new AuthenticationError('Session expired');
        }

        // Check if user is still active
        if (!session.user.isActive) {
            throw new AuthenticationError('User account is inactive');
        }

        // Check if user is locked
        if (session.user.lockedUntil && session.user.lockedUntil > new Date()) {
            throw new AuthenticationError('Account is temporarily locked');
        }

        // Update last accessed time
        await prisma.session.update({
            where: { id: session.id },
            data: { lastAccessedAt: new Date() },
        });

        // Attach user info to request
        req.user = {
            id: decoded.userId,
            email: decoded.email,
            role: decoded.role,
            sessionId: decoded.sessionId,
        };

        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            logger.warn(`Invalid JWT token: ${error.message}`);
            return next(new AuthenticationError('Invalid token'));
        }
        if (error instanceof jwt.TokenExpiredError) {
            logger.warn(`Expired JWT token`);
            return next(new AuthenticationError('Token expired'));
        }
        next(error);
    }
};

// Role-based authorization middleware
export const authorize = (...allowedRoles: Role[]) => {
    return (req: AuthRequest, _res: Response, next: NextFunction) => {
        if (!req.user) {
            return next(new AuthenticationError('Unauthorized'));
        }

        if (!allowedRoles.includes(req.user.role)) {
            logger.warn(
                `Authorization failed: User ${req.user.email} with role ${req.user.role} attempted to access resource requiring ${allowedRoles.join(', ')}`
            );
            return next(
                new AuthenticationError(
                    `Access denied. Required roles: ${allowedRoles.join(', ')}`
                )
            );
        }

        next();
    };
};
