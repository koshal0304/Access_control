import { AuthorizationService } from '../../src/services/authorization.service';
import prisma from '../../src/config/database.config';

// Mock Prisma
jest.mock('../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        filing: {
            findUnique: jest.fn(),
            update: jest.fn(),
        },
        clientAssignment: {
            findMany: jest.fn(),
        },
        teamAssignment: {
            findFirst: jest.fn(),
        },
        client: {
            findMany: jest.fn(),
        },
        workflowHistory: {
            create: jest.fn(),
        },
    },
}));

// Mock CacheService (used by getAccessibleClientIds)
jest.mock('../../src/config/redis.config', () => ({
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

describe('Workflow State Machine Tests', () => {
    let authorizationService: AuthorizationService;

    beforeEach(() => {
        authorizationService = new AuthorizationService();
        jest.clearAllMocks();
    });

    describe('Submit Workflow', () => {
        const testFilingId = 'test-filing-1';
        const testMakerId = 'maker-user-1';

        it('should allow MAKER to submit from DRAFT', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'DRAFT',
                makerId: testMakerId,
                clientId: 'client-1',
            });

            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([{ clientId: 'client-1' }]);

            const result = await authorizationService.canPerformWorkflowAction(
                testMakerId,
                testFilingId,
                'MAKER',
                'SUBMIT'
            );

            expect(result.allowed).toBe(true);
        });

        it('should deny MAKER to submit from MAKER_SUBMITTED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'MAKER_SUBMITTED',
                makerId: testMakerId,
                clientId: 'client-1',
            });

            const result = await authorizationService.canPerformWorkflowAction(
                testMakerId,
                testFilingId,
                'MAKER',
                'SUBMIT'
            );

            expect(result.allowed).toBe(false);
        });

        it('should allow MAKER to submit from CHECKER_REJECTED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'CHECKER_REJECTED',
                makerId: testMakerId,
                clientId: 'client-1',
            });

            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([{ clientId: 'client-1' }]);

            const result = await authorizationService.canPerformWorkflowAction(
                testMakerId,
                testFilingId,
                'MAKER',
                'SUBMIT'
            );

            expect(result.allowed).toBe(true);
        });
    });

    describe('Approve Workflow', () => {
        const testFilingId = 'test-filing-1';
        const testCheckerId = 'checker-user-1';
        const testTlId = 'tl-user-1';

        it('should allow CHECKER to approve from MAKER_SUBMITTED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'MAKER_SUBMITTED',
                makerId: 'maker-1',
                checkerId: testCheckerId,
                clientId: 'client-1',
            });

            // CHECKER path: teamAssignment.findFirst + clientAssignment.findMany
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue({
                team: { members: [{ user: { clientAssignments: [{ clientId: 'client-1' }] } }] },
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([
                { clientId: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                testCheckerId,
                testFilingId,
                'CHECKER',
                'APPROVE'
            );

            expect(result.allowed).toBe(true);
        });

        it('should deny CHECKER to approve from DRAFT', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'DRAFT',
                makerId: 'maker-1',
                clientId: 'client-1',
            });

            // CHECKER path mocks
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue(null);
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([
                { clientId: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                testCheckerId,
                testFilingId,
                'CHECKER',
                'APPROVE'
            );

            expect(result.allowed).toBe(false);
        });

        it('should allow TEAM_LEAD to approve from CHECKER_APPROVED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'CHECKER_APPROVED',
                makerId: 'maker-1',
                checkerId: 'checker-1',
                clientId: 'client-1',
            });

            // TEAM_LEAD path: teamAssignment.findFirst + clientAssignment.findMany
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue({
                team: { members: [{ user: { clientAssignments: [{ clientId: 'client-1' }] } }] },
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([]);

            const result = await authorizationService.canPerformWorkflowAction(
                testTlId,
                testFilingId,
                'TEAM_LEAD',
                'APPROVE'
            );

            expect(result.allowed).toBe(true);
        });

        it('should allow SUPER_TL to approve from CHECKER_APPROVED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'CHECKER_APPROVED',
                makerId: 'maker-1',
                checkerId: 'checker-1',
                clientId: 'client-1',
            });

            // SUPER_TL has global access — getAccessibleClientIds returns ['*'] sentinel
            // No extra mocks needed as it returns early

            const result = await authorizationService.canPerformWorkflowAction(
                'super-tl-1',
                testFilingId,
                'SUPER_TL',
                'APPROVE'
            );

            expect(result.allowed).toBe(true);
        });
    });

    describe('Reject Workflow', () => {
        const testFilingId = 'test-filing-1';
        const testCheckerId = 'checker-user-1';

        it('should allow CHECKER to reject from MAKER_SUBMITTED', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'MAKER_SUBMITTED',
                makerId: 'maker-1',
                checkerId: testCheckerId,
                clientId: 'client-1',
            });

            // CHECKER path: teamAssignment.findFirst + clientAssignment.findMany
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue({
                team: { members: [{ user: { clientAssignments: [{ clientId: 'client-1' }] } }] },
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([
                { clientId: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                testCheckerId,
                testFilingId,
                'CHECKER',
                'REJECT'
            );

            expect(result.allowed).toBe(true);
        });

        it('should deny MAKER from rejecting', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: testFilingId,
                status: 'MAKER_SUBMITTED',
                makerId: 'maker-1',
                clientId: 'client-1',
            });

            const result = await authorizationService.canPerformWorkflowAction(
                'maker-1',
                testFilingId,
                'MAKER',
                'REJECT'
            );

            expect(result.allowed).toBe(false);
            expect(result.reason).toBe('Makers cannot approve/reject');
        });
    });

    describe('Complete Workflow Cycle', () => {
        it('should validate complete workflow: DRAFT → MAKER_SUBMITTED → CHECKER_APPROVED → TL_APPROVED', async () => {
            const filingId = 'test-filing-complete';

            // Step 1: MAKER submits from DRAFT
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: filingId,
                status: 'DRAFT',
                makerId: 'maker-1',
                clientId: 'client-1',
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([{ clientId: 'client-1' }]);

            let result = await authorizationService.canPerformWorkflowAction(
                'maker-1',
                filingId,
                'MAKER',
                'SUBMIT'
            );
            expect(result.allowed).toBe(true);

            // Step 2: CHECKER approves from MAKER_SUBMITTED
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: filingId,
                status: 'MAKER_SUBMITTED',
                makerId: 'maker-1',
                checkerId: 'checker-1',
                clientId: 'client-1',
            });
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue({
                team: { members: [{ user: { clientAssignments: [{ clientId: 'client-1' }] } }] },
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([{ clientId: 'client-1' }]);

            result = await authorizationService.canPerformWorkflowAction(
                'checker-1',
                filingId,
                'CHECKER',
                'APPROVE'
            );
            expect(result.allowed).toBe(true);

            // Step 3: TEAM_LEAD approves from CHECKER_APPROVED
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                id: filingId,
                status: 'CHECKER_APPROVED',
                makerId: 'maker-1',
                checkerId: 'checker-1',
                clientId: 'client-1',
            });
            (prisma.teamAssignment.findFirst as jest.Mock).mockResolvedValue({
                team: { members: [{ user: { clientAssignments: [{ clientId: 'client-1' }] } }] },
            });
            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([]);

            result = await authorizationService.canPerformWorkflowAction(
                'tl-1',
                filingId,
                'TEAM_LEAD',
                'APPROVE'
            );
            expect(result.allowed).toBe(true);
        });
    });
});
