/**
 * Tests for the authenticate and authorize middleware (auth.middleware.ts).
 * Covers Fix 1a (DI consistency indirectly), plus all edge cases for
 * token validation, session lookup, locked accounts, and role-based access.
 */

import { authenticate, authorize, AuthRequest } from '../../../src/middleware/auth.middleware';
import { AuthenticationError } from '../../../src/utils/errors';
import { Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../../../src/config/database.config';
import crypto from 'crypto';

// ── Mock Prisma ────────────────────────────────────────────────────────────

jest.mock('../../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        session: {
            findUnique: jest.fn(),
            update: jest.fn(),
        },
    },
}));

// ── Key pair for signing test tokens ───────────────────────────────────────

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

// Set env vars so authenticate uses our keys
beforeAll(() => {
    process.env.JWT_PUBLIC_KEY = publicKey as string;
    process.env.JWT_PRIVATE_KEY = privateKey as string;
});

// ── Helpers ────────────────────────────────────────────────────────────────

function signToken(payload: Record<string, any>, opts: jwt.SignOptions = {}) {
    return jwt.sign(payload, privateKey as string, {
        algorithm: 'RS256',
        expiresIn: '15m',
        issuer: 'tax-automation-platform',
        audience: 'tax-automation-api',
        ...opts,
    });
}

const defaultPayload = {
    userId: 'user-1',
    email: 'test@test.com',
    role: 'MAKER',
    sessionId: 'session-1',
    typ: 'access',
};

const activeSession = {
    id: 'session-1',
    isActive: true,
    expiresAt: new Date(Date.now() + 86400000),
    user: {
        id: 'user-1',
        email: 'test@test.com',
        role: 'MAKER',
        isActive: true,
        lockedUntil: null,
    },
};

function makeMockReq(authHeader?: string): AuthRequest {
    return {
        headers: authHeader ? { authorization: authHeader } : {},
        user: undefined,
    } as unknown as AuthRequest;
}

function makeMockRes(): Response {
    return {} as unknown as Response;
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('authenticate middleware', () => {
    let next: jest.Mock;
    let res: Response;

    beforeEach(() => {
        jest.clearAllMocks();
        next = jest.fn();
        res = makeMockRes();
    });

    it('should succeed with a valid token and active session', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue(activeSession);
        (prisma.session.update as jest.Mock).mockResolvedValue({});

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.user).toMatchObject({
            id: 'user-1',
            email: 'test@test.com',
            role: 'MAKER',
            sessionId: 'session-1',
        });
    });

    it('should reject request with no Authorization header', async () => {
        const req = makeMockReq();
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject request with non-Bearer auth scheme', async () => {
        const req = makeMockReq('Basic dXNlcjpwYXNz');
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject request with empty Bearer token', async () => {
        const req = makeMockReq('Bearer ');
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should reject an expired JWT', async () => {
        const token = signToken(defaultPayload, { expiresIn: '0s' });
        const req = makeMockReq(`Bearer ${token}`);

        // Small delay to ensure token is expired
        await new Promise(resolve => setTimeout(resolve, 10));
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject a tampered JWT', async () => {
        const token = signToken(defaultPayload);
        const tampered = token.slice(0, -5) + 'xxxxx'; // corrupt signature

        const req = makeMockReq(`Bearer ${tampered}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject token with typ != "access"', async () => {
        const token = signToken({ ...defaultPayload, typ: 'refresh' });
        const req = makeMockReq(`Bearer ${token}`);

        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject when session is not found', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue(null);

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject when session is inactive (logged out)', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue({
            ...activeSession,
            isActive: false,
        });

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject when session has expired and mark it inactive', async () => {
        const token = signToken(defaultPayload);
        const expiredSession = {
            ...activeSession,
            expiresAt: new Date(Date.now() - 1000), // expired 1s ago
        };
        (prisma.session.findUnique as jest.Mock).mockResolvedValue(expiredSession);
        (prisma.session.update as jest.Mock).mockResolvedValue({});

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
        expect(prisma.session.update).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { isActive: false },
            })
        );
    });

    it('should reject when user account is inactive', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue({
            ...activeSession,
            user: { ...activeSession.user, isActive: false },
        });

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should reject when user account is currently locked', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue({
            ...activeSession,
            user: {
                ...activeSession.user,
                lockedUntil: new Date(Date.now() + 30 * 60 * 1000), // locked for 30 more min
            },
        });

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should allow user whose lockout period has expired', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue({
            ...activeSession,
            user: {
                ...activeSession.user,
                lockedUntil: new Date(Date.now() - 1000), // expired 1s ago
            },
        });
        (prisma.session.update as jest.Mock).mockResolvedValue({});

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.user).toBeDefined();
    });

    it('should update lastAccessedAt on successful auth', async () => {
        const token = signToken(defaultPayload);
        (prisma.session.findUnique as jest.Mock).mockResolvedValue(activeSession);
        (prisma.session.update as jest.Mock).mockResolvedValue({});

        const req = makeMockReq(`Bearer ${token}`);
        await authenticate(req, res, next);

        expect(prisma.session.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'session-1' },
                data: expect.objectContaining({ lastAccessedAt: expect.any(Date) }),
            })
        );
    });

    it('should reject token signed with a different RSA key pair', async () => {
        const { privateKey: otherKey } = crypto.generateKeyPairSync('rsa', {
            modulusLength: 2048,
            publicKeyEncoding: { type: 'spki', format: 'pem' },
            privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        const wrongKeyToken = jwt.sign(defaultPayload, otherKey as string, {
            algorithm: 'RS256',
            expiresIn: '15m',
            issuer: 'tax-automation-platform',
            audience: 'tax-automation-api',
        });

        const req = makeMockReq(`Bearer ${wrongKeyToken}`);
        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });
});

// ═══════════════════════════════════════════════════════════════════════════
// AUTHORIZE (RBAC) MIDDLEWARE — Fix 1b
// ═══════════════════════════════════════════════════════════════════════════

describe('authorize middleware', () => {
    let next: jest.Mock;
    let res: Response;

    beforeEach(() => {
        next = jest.fn();
        res = makeMockRes();
    });

    function makeAuthenticatedReq(role: string): AuthRequest {
        return {
            user: {
                id: 'user-1',
                email: 'test@test.com',
                role,
                sessionId: 'session-1',
            },
        } as unknown as AuthRequest;
    }

    // ── PARTNER role access (Fix 1b) ──

    describe('PARTNER role access', () => {
        it('should allow PARTNER when PARTNER is in allowedRoles', () => {
            const middleware = authorize('MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER');
            const req = makeAuthenticatedReq('PARTNER');
            middleware(req, res, next);
            expect(next).toHaveBeenCalledWith();
        });

        it('should deny PARTNER when PARTNER is NOT in allowedRoles', () => {
            const middleware = authorize('MAKER', 'CHECKER');
            const req = makeAuthenticatedReq('PARTNER');
            middleware(req, res, next);
            expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
        });
    });

    // ── Standard role checks ──

    describe('Standard role enforcement', () => {
        const allRoles = ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'] as const;

        test.each(allRoles)('should allow %s when it is in the allowed list', (role) => {
            const middleware = authorize(role);
            const req = makeAuthenticatedReq(role);
            middleware(req, res, next);
            expect(next).toHaveBeenCalledWith();
        });

        test.each(allRoles)('should deny %s when only other roles are allowed', (role) => {
            const otherRoles = allRoles.filter(r => r !== role);
            const middleware = authorize(...otherRoles);
            const req = makeAuthenticatedReq(role);
            middleware(req, res, next);
            expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
        });
    });

    it('should deny access when req.user is undefined', () => {
        const middleware = authorize('MAKER');
        const req = { user: undefined } as unknown as AuthRequest;
        middleware(req, res, next);
        expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
    });

    it('should allow when multiple roles are permitted and user matches one', () => {
        const middleware = authorize('CHECKER', 'TEAM_LEAD');
        const req = makeAuthenticatedReq('TEAM_LEAD');
        middleware(req, res, next);
        expect(next).toHaveBeenCalledWith();
    });
});
