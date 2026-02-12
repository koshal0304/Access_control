import { AuthService } from '../../../src/services/auth.service';
import prisma from '../../../src/config/database.config';
import bcrypt from 'bcrypt';
import { AuthenticationError } from '../../../src/utils/errors';
import { CONSTANTS } from '../../../src/utils/constants';

// ── Mocks ──────────────────────────────────────────────────────────────────

jest.mock('../../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        user: {
            findUnique: jest.fn(),
            update: jest.fn(),
        },
        session: {
            create: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        permission: {
            findMany: jest.fn(),
        },
    },
}));

jest.mock('../../../src/services/audit.service', () => ({
    AuditService: jest.fn().mockImplementation(() => ({
        logAction: jest.fn().mockResolvedValue(undefined),
    })),
}));

// ── Helpers ────────────────────────────────────────────────────────────────

const makeUser = (overrides: Record<string, any> = {}) => ({
    id: 'user-1',
    email: 'maker@test.com',
    passwordHash: '', // set per-test
    firstName: 'Test',
    lastName: 'User',
    role: 'MAKER' as const,
    isActive: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    ...overrides,
});

const makeSession = (overrides: Record<string, any> = {}) => ({
    id: 'session-1',
    userId: 'user-1',
    refreshToken: 'valid-refresh-token',
    token: 'old-access-token',
    isActive: true,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7d from now
    lastAccessedAt: new Date(),
    user: {
        id: 'user-1',
        email: 'maker@test.com',
        role: 'MAKER' as const,
        isActive: true,
    },
    ...overrides,
});

// ── Test Suite ─────────────────────────────────────────────────────────────

describe('AuthService', () => {
    let authService: AuthService;

    beforeEach(() => {
        jest.clearAllMocks();
        authService = new AuthService();
    });

    // ═══════════════════════════════════════════════════════════════════════
    // LOGIN
    // ═══════════════════════════════════════════════════════════════════════

    describe('login()', () => {
        const IP = '127.0.0.1';
        const UA = 'test-agent';

        it('should succeed with correct credentials and return tokens + user', async () => {
            const hash = await bcrypt.hash('ValidP@ss1', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(makeUser({ passwordHash: hash }));
            (prisma.user.update as jest.Mock).mockResolvedValue({});
            (prisma.session.create as jest.Mock).mockResolvedValue({ id: 'session-1' });
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            const result = await authService.login('maker@test.com', 'ValidP@ss1', IP, UA);

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result).toHaveProperty('expiresIn', 900);
            expect(result.user).toMatchObject({
                id: 'user-1',
                email: 'maker@test.com',
                role: 'MAKER',
            });
        });

        it('should throw for non-existent user', async () => {
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

            await expect(authService.login('ghost@test.com', 'pass', IP, UA))
                .rejects.toThrow(AuthenticationError);
        });

        it('should throw for wrong password and increment failedLoginAttempts', async () => {
            const hash = await bcrypt.hash('CorrectPass1!', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(makeUser({ passwordHash: hash }));
            (prisma.user.update as jest.Mock).mockResolvedValue({ failedLoginAttempts: 1 });

            await expect(authService.login('maker@test.com', 'WrongPass!1', IP, UA))
                .rejects.toThrow(AuthenticationError);

            // Should have called atomic increment
            expect(prisma.user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: { failedLoginAttempts: { increment: 1 } },
                })
            );
        });

        it('should lock account after MAX_FAILED_LOGIN_ATTEMPTS consecutive failures', async () => {
            const hash = await bcrypt.hash('CorrectPass1!', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(makeUser({ passwordHash: hash }));
            // Simulate reaching the max on this attempt
            (prisma.user.update as jest.Mock)
                .mockResolvedValueOnce({ failedLoginAttempts: CONSTANTS.MAX_FAILED_LOGIN_ATTEMPTS })
                .mockResolvedValueOnce({}); // lock update

            await expect(authService.login('maker@test.com', 'WrongPass!1', IP, UA))
                .rejects.toThrow(/locked/i);

            // Verify lockedUntil was set
            expect(prisma.user.update).toHaveBeenCalledTimes(2);
            const lockCall = (prisma.user.update as jest.Mock).mock.calls[1];
            expect(lockCall[0].data).toHaveProperty('lockedUntil');
        });

        it('should reject login when account is currently locked', async () => {
            const futureDate = new Date(Date.now() + 30 * 60 * 1000);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(
                makeUser({ lockedUntil: futureDate, passwordHash: 'anything' })
            );

            await expect(authService.login('maker@test.com', 'pass', IP, UA))
                .rejects.toThrow(/locked until/i);
        });

        it('should allow login after lockout period expires', async () => {
            const pastDate = new Date(Date.now() - 1000); // 1s ago
            const hash = await bcrypt.hash('ValidP@ss1', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(
                makeUser({ lockedUntil: pastDate, passwordHash: hash })
            );
            (prisma.user.update as jest.Mock).mockResolvedValue({});
            (prisma.session.create as jest.Mock).mockResolvedValue({ id: 'session-1' });
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            const result = await authService.login('maker@test.com', 'ValidP@ss1', IP, UA);
            expect(result).toHaveProperty('accessToken');
        });

        it('should reject login for inactive user even with correct password', async () => {
            const hash = await bcrypt.hash('ValidP@ss1', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(
                makeUser({ passwordHash: hash, isActive: false })
            );

            await expect(authService.login('maker@test.com', 'ValidP@ss1', IP, UA))
                .rejects.toThrow(/inactive/i);
        });

        it('should reset failedLoginAttempts on successful login', async () => {
            const hash = await bcrypt.hash('ValidP@ss1', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(
                makeUser({ passwordHash: hash, failedLoginAttempts: 3 })
            );
            (prisma.user.update as jest.Mock).mockResolvedValue({});
            (prisma.session.create as jest.Mock).mockResolvedValue({ id: 'session-1' });
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            await authService.login('maker@test.com', 'ValidP@ss1', IP, UA);

            expect(prisma.user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({ failedLoginAttempts: 0, lockedUntil: null }),
                })
            );
        });

        it('should create a new session record on successful login', async () => {
            const hash = await bcrypt.hash('ValidP@ss1', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(makeUser({ passwordHash: hash }));
            (prisma.user.update as jest.Mock).mockResolvedValue({});
            (prisma.session.create as jest.Mock).mockResolvedValue({ id: 'session-new' });
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            await authService.login('maker@test.com', 'ValidP@ss1', IP, UA);

            expect(prisma.session.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        userId: 'user-1',
                        ipAddress: IP,
                        userAgent: UA,
                        isActive: true,
                    }),
                })
            );
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // REFRESH TOKEN — including replay-attack detection (Fix 1c)
    // ═══════════════════════════════════════════════════════════════════════

    describe('refreshToken()', () => {
        it('should issue new access & refresh tokens on valid refresh', async () => {
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(makeSession());
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            const result = await authService.refreshToken('valid-refresh-token', '127.0.0.1', 'ua');

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result.refreshToken).not.toBe('valid-refresh-token'); // must rotate
            expect(result.expiresIn).toBe(900);
        });

        it('should throw for completely unknown refresh token', async () => {
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(null);

            await expect(authService.refreshToken('no-such-token', '', ''))
                .rejects.toThrow(AuthenticationError);
            await expect(authService.refreshToken('no-such-token', '', ''))
                .rejects.toThrow(/invalid refresh token/i);
        });

        // ── Replay-attack detection (Fix 1c core tests) ──
        it('should revoke ALL user sessions when a previously-rotated token is reused', async () => {
            // Session is already inactive → this is a reuse of an old token
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(
                makeSession({ isActive: false })
            );
            (prisma.session.updateMany as jest.Mock).mockResolvedValue({ count: 3 });

            await expect(authService.refreshToken('valid-refresh-token', '', ''))
                .rejects.toThrow(/revoked/i);

            // Must have called revokeAllUserSessions
            expect(prisma.session.updateMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ userId: 'user-1', isActive: true }),
                    data: { isActive: false },
                })
            );
        });

        it('should revoke ALL sessions even if there are many active sessions', async () => {
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(
                makeSession({ isActive: false, userId: 'user-victim' })
            );
            (prisma.session.updateMany as jest.Mock).mockResolvedValue({ count: 10 });

            await expect(authService.refreshToken('old-token', '', ''))
                .rejects.toThrow(AuthenticationError);

            expect(prisma.session.updateMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { userId: 'user-victim', isActive: true },
                })
            );
        });

        it('should throw when refresh token is expired and mark session inactive', async () => {
            const pastDate = new Date(Date.now() - 1000);
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(
                makeSession({ expiresAt: pastDate })
            );
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            await expect(authService.refreshToken('valid-refresh-token', '', ''))
                .rejects.toThrow(/expired/i);

            expect(prisma.session.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: { isActive: false },
                })
            );
        });

        it('should reject refresh when user account is inactive', async () => {
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(
                makeSession({
                    user: { id: 'user-1', email: 'x@y.com', role: 'MAKER', isActive: false },
                })
            );

            await expect(authService.refreshToken('valid-refresh-token', '', ''))
                .rejects.toThrow(/inactive/i);
        });

        it('should invalidate old session BEFORE issuing new tokens', async () => {
            const callOrder: string[] = [];
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(makeSession());
            (prisma.session.update as jest.Mock).mockImplementation(async (args: any) => {
                if (args.data.isActive === false) callOrder.push('deactivate');
                if (args.data.isActive === true) callOrder.push('reactivate');
                return {};
            });

            await authService.refreshToken('valid-refresh-token', '', '');

            expect(callOrder).toEqual(['deactivate', 'reactivate']);
        });

        it('should re-activate session with brand new refresh token', async () => {
            (prisma.session.findUnique as jest.Mock).mockResolvedValue(makeSession());
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            await authService.refreshToken('valid-refresh-token', '', '');

            // Find the re-activation call (second update)
            const updateCalls = (prisma.session.update as jest.Mock).mock.calls;
            const reactivateCall = updateCalls.find(
                (c: any) => c[0].data.isActive === true
            );
            expect(reactivateCall).toBeDefined();
            expect(reactivateCall[0].data.refreshToken).toBeDefined();
            expect(reactivateCall[0].data.refreshToken).not.toBe('valid-refresh-token');
        });

        // ── Double-rotation race condition ──
        it('should handle concurrent refresh requests — second one triggers revocation', async () => {
            // First call: normal session
            (prisma.session.findUnique as jest.Mock)
                .mockResolvedValueOnce(makeSession())
                .mockResolvedValueOnce(makeSession({ isActive: false })); // second call sees deactivated session

            (prisma.session.update as jest.Mock).mockResolvedValue({});
            (prisma.session.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

            // First refresh succeeds
            const result1 = await authService.refreshToken('valid-refresh-token', '', '');
            expect(result1).toHaveProperty('accessToken');

            // Second refresh with SAME token triggers reuse detection
            await expect(authService.refreshToken('valid-refresh-token', '', ''))
                .rejects.toThrow(/revoked/i);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // LOGOUT
    // ═══════════════════════════════════════════════════════════════════════

    describe('logout()', () => {
        it('should mark session as inactive', async () => {
            (prisma.session.update as jest.Mock).mockResolvedValue({});

            await authService.logout('session-1');

            expect(prisma.session.update).toHaveBeenCalledWith({
                where: { id: 'session-1' },
                data: { isActive: false },
            });
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // REVOKE ALL USER SESSIONS
    // ═══════════════════════════════════════════════════════════════════════

    describe('revokeAllUserSessions()', () => {
        it('should revoke all active sessions and return count', async () => {
            (prisma.session.updateMany as jest.Mock).mockResolvedValue({ count: 5 });

            const count = await authService.revokeAllUserSessions('user-1');

            expect(count).toBe(5);
            expect(prisma.session.updateMany).toHaveBeenCalledWith({
                where: { userId: 'user-1', isActive: true },
                data: { isActive: false },
            });
        });

        it('should return 0 when user has no active sessions', async () => {
            (prisma.session.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

            const count = await authService.revokeAllUserSessions('user-no-sessions');
            expect(count).toBe(0);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // GET CURRENT USER
    // ═══════════════════════════════════════════════════════════════════════

    describe('getCurrentUser()', () => {
        it('should return user with permissions', async () => {
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(
                makeUser({ passwordHash: undefined })
            );
            (prisma.permission.findMany as jest.Mock).mockResolvedValue([
                { module: 'FILING', action: 'READ' },
                { module: 'FILING', action: 'CREATE' },
            ]);

            const result = await authService.getCurrentUser('user-1');

            expect(result.permissions).toHaveLength(2);
            expect(result).toHaveProperty('email', 'maker@test.com');
        });

        it('should throw for non-existent user', async () => {
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

            await expect(authService.getCurrentUser('ghost'))
                .rejects.toThrow(/not found/i);
        });
    });
});
