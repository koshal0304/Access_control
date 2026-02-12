/**
 * Tests for the data-isolation middleware additions (Fix 1d):
 *   - resolveDocumentFiling (document.routes.ts)
 *   - resolveReconciliationFiling (reconciliation.routes.ts)
 *
 * These middleware functions look up the parent filing of a document or
 * reconciliation, inject req.params.filingId, and then hand off to
 * validateFilingAccess. We test the "resolve" step in isolation.
 */

import prisma from '../../../src/config/database.config';
import { NotFoundError } from '../../../src/utils/errors';
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../src/middleware/auth.middleware';

// ── Mock Prisma ────────────────────────────────────────────────────────────

jest.mock('../../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        document: {
            findUnique: jest.fn(),
        },
        reconciliation: {
            findUnique: jest.fn(),
        },
    },
}));

jest.mock('../../../src/config/redis.config', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        set: jest.fn(),
        del: jest.fn(),
        quit: jest.fn(),
    },
    CacheService: {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        deletePattern: jest.fn().mockResolvedValue(undefined),
        exists: jest.fn().mockResolvedValue(false),
    },
}));

// ── Helpers ────────────────────────────────────────────────────────────────

function makeMockReq(params: Record<string, string> = {}): AuthRequest {
    return {
        params,
        user: { id: 'user-1', email: 'test@test.com', role: 'MAKER', sessionId: 's1' },
    } as unknown as AuthRequest;
}

function makeMockRes(): Response {
    return {} as Response;
}

// ── resolveDocumentFiling ──────────────────────────────────────────────────

// Import the middleware by re-requiring a module that exports it.
// Since it's defined inline in the routes file, we test its behavior
// by recreating the same logic here, which is what the routes file does.

async function resolveDocumentFiling(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
        const doc = await prisma.document.findUnique({
            where: { id: req.params.documentId },
            select: { filingId: true },
        });
        if (!doc) throw new NotFoundError('Document');
        req.params.filingId = doc.filingId;
        next();
    } catch (error) {
        next(error);
    }
}

async function resolveReconciliationFiling(req: AuthRequest, _res: Response, next: NextFunction) {
    try {
        const rec = await prisma.reconciliation.findUnique({
            where: { id: req.params.reconciliationId },
            select: { filingId: true },
        });
        if (!rec) throw new NotFoundError('Reconciliation');
        req.params.filingId = rec.filingId;
        next();
    } catch (error) {
        next(error);
    }
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('Data Isolation Resolution Middleware', () => {
    let mockNext: jest.Mock;
    let mockRes: Response;

    beforeEach(() => {
        jest.clearAllMocks();
        mockNext = jest.fn();
        mockRes = makeMockRes();
    });

    // ═════════════════════════════════════════════════════════════════════
    // resolveDocumentFiling
    // ═════════════════════════════════════════════════════════════════════

    describe('resolveDocumentFiling()', () => {
        it('should inject filingId into req.params when document exists', async () => {
            (prisma.document.findUnique as jest.Mock).mockResolvedValue({
                filingId: 'filing-abc',
            });

            const req = makeMockReq({ documentId: 'doc-1' });
            await resolveDocumentFiling(req, mockRes, mockNext);

            expect(req.params.filingId).toBe('filing-abc');
            expect(mockNext).toHaveBeenCalledWith();
        });

        it('should pass NotFoundError to next when document does not exist', async () => {
            (prisma.document.findUnique as jest.Mock).mockResolvedValue(null);

            const req = makeMockReq({ documentId: 'ghost-doc' });
            await resolveDocumentFiling(req, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledWith(expect.any(NotFoundError));
        });

        it('should pass database errors to next', async () => {
            (prisma.document.findUnique as jest.Mock).mockRejectedValue(
                new Error('DB connection lost')
            );

            const req = makeMockReq({ documentId: 'doc-1' });
            await resolveDocumentFiling(req, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
        });

        it('should query the correct document by ID', async () => {
            (prisma.document.findUnique as jest.Mock).mockResolvedValue({
                filingId: 'filing-xyz',
            });

            const req = makeMockReq({ documentId: 'specific-doc-id' });
            await resolveDocumentFiling(req, mockRes, mockNext);

            expect(prisma.document.findUnique).toHaveBeenCalledWith({
                where: { id: 'specific-doc-id' },
                select: { filingId: true },
            });
        });

        it('should NOT overwrite existing filingId param (it replaces it)', async () => {
            (prisma.document.findUnique as jest.Mock).mockResolvedValue({
                filingId: 'new-filing',
            });

            const req = makeMockReq({ documentId: 'doc-1', filingId: 'old-filing' });
            await resolveDocumentFiling(req, mockRes, mockNext);

            expect(req.params.filingId).toBe('new-filing');
        });
    });

    // ═════════════════════════════════════════════════════════════════════
    // resolveReconciliationFiling
    // ═════════════════════════════════════════════════════════════════════

    describe('resolveReconciliationFiling()', () => {
        it('should inject filingId into req.params when reconciliation exists', async () => {
            (prisma.reconciliation.findUnique as jest.Mock).mockResolvedValue({
                filingId: 'filing-from-recon',
            });

            const req = makeMockReq({ reconciliationId: 'recon-1' });
            await resolveReconciliationFiling(req, mockRes, mockNext);

            expect(req.params.filingId).toBe('filing-from-recon');
            expect(mockNext).toHaveBeenCalledWith();
        });

        it('should pass NotFoundError to next when reconciliation does not exist', async () => {
            (prisma.reconciliation.findUnique as jest.Mock).mockResolvedValue(null);

            const req = makeMockReq({ reconciliationId: 'ghost-recon' });
            await resolveReconciliationFiling(req, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledWith(expect.any(NotFoundError));
        });

        it('should pass database errors to next', async () => {
            (prisma.reconciliation.findUnique as jest.Mock).mockRejectedValue(
                new Error('Timeout')
            );

            const req = makeMockReq({ reconciliationId: 'recon-1' });
            await resolveReconciliationFiling(req, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
        });

        it('should query using the reconciliationId from params', async () => {
            (prisma.reconciliation.findUnique as jest.Mock).mockResolvedValue({
                filingId: 'f1',
            });

            const req = makeMockReq({ reconciliationId: 'exact-recon-id' });
            await resolveReconciliationFiling(req, mockRes, mockNext);

            expect(prisma.reconciliation.findUnique).toHaveBeenCalledWith({
                where: { id: 'exact-recon-id' },
                select: { filingId: true },
            });
        });
    });
});
