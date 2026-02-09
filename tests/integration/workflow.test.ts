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
        client: {
            findMany: jest.fn(),
        },
        workflowHistory: {
            create: jest.fn(),
        },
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

            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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

            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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

            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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

            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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
                clientId: 'client-1',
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
            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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
            (prisma.client.findMany as jest.Mock).mockResolvedValue([{ id: 'client-1' }]);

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
