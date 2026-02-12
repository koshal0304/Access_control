import prisma from '../config/database.config';
import { TokenService } from './token.service';
import { PasswordService } from './password.service';
import { AuditService } from './audit.service';
import { AuthenticationError, ValidationError } from '../utils/errors';
import { CONSTANTS } from '../utils/constants';
import { logger } from '../config/logger.config';

export class AuthService {
    private tokenService: TokenService;
    private passwordService: PasswordService;
    private auditService: AuditService;

    constructor() {
        this.tokenService = new TokenService();
        this.passwordService = new PasswordService();
        this.auditService = new AuditService();
    }

    async login(
        email: string,
        password: string,
        ipAddress: string,
        userAgent: string
    ) {
        // Find user by email
        const user = await prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                email: true,
                passwordHash: true,
                firstName: true,
                lastName: true,
                role: true,
                isActive: true,
                failedLoginAttempts: true,
                lockedUntil: true,
            },
        });

        if (!user) {
            throw new AuthenticationError('Invalid email or password');
        }

        // Check if account is locked
        if (user.lockedUntil && user.lockedUntil > new Date()) {
            const unlockTime = user.lockedUntil.toISOString();
            throw new AuthenticationError(`Account is locked until ${unlockTime}`);
        }

        // Verify password
        const isPasswordValid = await this.passwordService.verifyPassword(
            password,
            user.passwordHash
        );

        if (!isPasswordValid) {
            // Issue #6: Atomic increment to prevent race condition on concurrent logins
            const updatedUser = await prisma.user.update({
                where: { id: user.id },
                data: {
                    failedLoginAttempts: { increment: 1 },
                },
                select: { failedLoginAttempts: true },
            });

            if (updatedUser.failedLoginAttempts >= CONSTANTS.MAX_FAILED_LOGIN_ATTEMPTS) {
                // Lock account
                const lockUntil = new Date();
                lockUntil.setMinutes(
                    lockUntil.getMinutes() + CONSTANTS.LOCKOUT_DURATION_MINUTES
                );

                await prisma.user.update({
                    where: { id: user.id },
                    data: { lockedUntil: lockUntil },
                });

                await this.auditService.logAction({
                    userId: user.id,
                    action: 'UPDATE',
                    resource: 'User',
                    resourceId: user.id,
                    changes: { event: 'account_locked', reason: 'max_failed_attempts' },
                    ipAddress,
                    userAgent,
                    success: false,
                }).catch((err: Error) => logger.error(`Audit log failed: ${err.message}`));

                throw new AuthenticationError(
                    `Account locked due to too many failed attempts. Try again after ${CONSTANTS.LOCKOUT_DURATION_MINUTES} minutes`
                );
            }

            throw new AuthenticationError('Invalid email or password');
        }

        // Check if user is active
        if (!user.isActive) {
            throw new AuthenticationError('Account is inactive');
        }

        // Reset failed login attempts and update last login
        await prisma.user.update({
            where: { id: user.id },
            data: {
                failedLoginAttempts: 0,
                lockedUntil: null,
                lastLoginAt: new Date(),
            },
        });

        // Generate tokens
        const refreshToken = this.tokenService.generateRefreshToken();
        const expiresAt = this.tokenService.getRefreshTokenExpiry();

        // Create session
        const session = await prisma.session.create({
            data: {
                userId: user.id,
                token: '', // Will be set after access token generation
                refreshToken,
                ipAddress,
                userAgent,
                expiresAt,
                isActive: true,
            },
        });

        // Generate access token with session ID
        const accessToken = this.tokenService.generateAccessToken({
            userId: user.id,
            email: user.email,
            role: user.role,
            sessionId: session.id,
        });

        // Update session with access token
        await prisma.session.update({
            where: { id: session.id },
            data: { token: accessToken },
        });

        logger.info(`User ${user.email} logged in successfully`);

        await this.auditService.logAction({
            userId: user.id,
            action: 'READ',
            resource: 'Session',
            resourceId: session.id,
            changes: { event: 'login' },
            ipAddress,
            userAgent,
        }).catch((err: Error) => logger.error(`Audit log failed: ${err.message}`));

        return {
            accessToken,
            refreshToken,
            expiresIn: 900, // 15 minutes in seconds
            user: {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
            },
        };
    }

    async refreshToken(refreshToken: string, _ipAddress: string, _userAgent: string) {
        // Find session by refresh token (look in both active and inactive sessions)
        const session = await prisma.session.findUnique({
            where: { refreshToken },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        role: true,
                        isActive: true,
                    },
                },
            },
        });

        if (!session) {
            throw new AuthenticationError('Invalid refresh token');
        }

        // Replay-attack detection: if the session is already inactive but the
        // refresh token matches, it means a previously-rotated token is being
        // reused. This indicates the token was stolen. Revoke ALL sessions for
        // this user (token-family revocation) as a security measure.
        if (!session.isActive) {
            logger.warn(
                `Refresh token reuse detected for user ${session.userId}. ` +
                `Revoking all sessions (potential token theft).`
            );
            await this.revokeAllUserSessions(session.userId);
            throw new AuthenticationError('Refresh token has been revoked — all sessions invalidated for security');
        }

        if (session.expiresAt < new Date()) {
            await prisma.session.update({
                where: { id: session.id },
                data: { isActive: false },
            });
            throw new AuthenticationError('Refresh token expired');
        }

        if (!session.user.isActive) {
            throw new AuthenticationError('User account is inactive');
        }

        // Invalidate the old session FIRST (mark inactive), then create new tokens.
        // This ensures the old refresh token can never be reused.
        await prisma.session.update({
            where: { id: session.id },
            data: { isActive: false },
        });

        // Generate new tokens
        const accessToken = this.tokenService.generateAccessToken({
            userId: session.user.id,
            email: session.user.email,
            role: session.user.role,
            sessionId: session.id,
        });

        const newRefreshToken = this.tokenService.generateRefreshToken();
        const newExpiresAt = this.tokenService.getRefreshTokenExpiry();

        // Re-activate session with new tokens
        await prisma.session.update({
            where: { id: session.id },
            data: {
                isActive: true,
                token: accessToken,
                refreshToken: newRefreshToken,
                expiresAt: newExpiresAt,
                lastAccessedAt: new Date(),
            },
        });

        return {
            accessToken,
            refreshToken: newRefreshToken,
            expiresIn: 900,
        };
    }

    async logout(sessionId: string) {
        await prisma.session.update({
            where: { id: sessionId },
            data: { isActive: false },
        });

        logger.info(`Session ${sessionId} logged out`);
    }

    /**
     * Issue #4: Revoke all active sessions for a user.
     * Called on password change, user deactivation, or security incidents.
     */
    async revokeAllUserSessions(userId: string): Promise<number> {
        const result = await prisma.session.updateMany({
            where: {
                userId,
                isActive: true,
            },
            data: {
                isActive: false,
            },
        });

        logger.info(`Revoked ${result.count} active sessions for user ${userId}`);
        return result.count;
    }

    async getCurrentUser(userId: string) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                isActive: true,
                lastLoginAt: true,
                createdAt: true,
            },
        });

        if (!user) {
            throw new ValidationError('User not found');
        }

        // Get permissions for user's role
        const permissions = await prisma.permission.findMany({
            where: {
                role: user.role,
                isAllowed: true,
            },
            select: {
                module: true,
                action: true,
            },
        });

        return {
            ...user,
            permissions: permissions.map((p) => ({
                module: p.module,
                action: p.action,
            })),
        };
    }
}
