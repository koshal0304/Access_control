import { AuthorizationService } from '../../../src/services/authorization.service';
import prisma from '../../../src/config/database.config';

// Mock Prisma
jest.mock('../../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        filing: {
            findUnique: jest.fn(),
        },
        clientAssignment: {
            findMany: jest.fn(),
        },
        client: {
            findMany: jest.fn(),
        },
    },
}));

describe('AuthorizationService', () => {
    let authorizationService: AuthorizationService;

    beforeEach(() => {
        authorizationService = new AuthorizationService();
        jest.clearAllMocks();
    });

    describe('canPerformWorkflowAction', () => {
        it('should allow MAKER to submit from DRAFT status', async () => {
            // Mock filing lookup
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                status: 'DRAFT',
                makerId: 'user-maker-1',
                checkerId: null,
                teamLeadId: null,
                clientId: 'client-1',
            });

            // Mock client access for global role check
            (prisma.client.findMany as jest.Mock).mockResolvedValue([
                { id: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                'user-maker-1',
                'filing-1',
                'MAKER',
                'SUBMIT'
            );

            expect(result.allowed).toBe(true);
        });

        it('should deny MAKER from submitting if not assigned', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                status: 'DRAFT',
                makerId: 'user-maker-2', // Different maker
                checkerId: null,
                teamLeadId: null,
                clientId: 'client-1',
            });

            (prisma.client.findMany as jest.Mock).mockResolvedValue([
                { id: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                'user-maker-1',
                'filing-1',
                'MAKER',
                'SUBMIT'
            );

            expect(result.allowed).toBe(false);
            expect(result.reason).toBe('Not assigned as Maker');
        });

        it('should deny MAKER from approving', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                status: 'MAKER_SUBMITTED',
                makerId: 'user-maker-1',
                checkerId: null,
                teamLeadId: null,
                clientId: 'client-1',
            });

            (prisma.client.findMany as jest.Mock).mockResolvedValue([
                { id: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                'user-maker-1',
                'filing-1',
                'MAKER',
                'APPROVE'
            );

            expect(result.allowed).toBe(false);
            expect(result.reason).toBe('Makers cannot approve/reject');
        });

        it('should allow CHECKER to approve from MAKER_SUBMITTED status', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                status: 'MAKER_SUBMITTED',
                makerId: 'user-maker-1',
                checkerId: 'user-checker-1',
                teamLeadId: null,
                clientId: 'client-1',
            });

            (prisma.clientAssignment.findMany as jest.Mock).mockResolvedValue([
                { clientId: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                'user-checker-1',
                'filing-1',
                'CHECKER',
                'APPROVE'
            );

            expect(result.allowed).toBe(true);
        });

        it('should allow TEAM_LEAD to approve from CHECKER_APPROVED status', async () => {
            (prisma.filing.findUnique as jest.Mock).mockResolvedValue({
                status: 'CHECKER_APPROVED',
                makerId: 'user-maker-1',
                checkerId: 'user-checker-1',
                teamLeadId: null,
                clientId: 'client-1',
            });

            (prisma.client.findMany as jest.Mock).mockResolvedValue([
                { id: 'client-1' },
            ]);

            const result = await authorizationService.canPerformWorkflowAction(
                'user-tl-1',
                'filing-1',
                'TEAM_LEAD',
                'APPROVE'
            );

            expect(result.allowed).toBe(true);
        });
    });

    describe('canUploadITRJson', () => {
        it('should allow TEAM_LEAD to upload ITR JSON', async () => {
            const result = await authorizationService.canUploadITRJson('user-1', 'TEAM_LEAD');
            expect(result).toBe(true);
        });

        it('should allow SUPER_TL to upload ITR JSON', async () => {
            const result = await authorizationService.canUploadITRJson('user-1', 'SUPER_TL');
            expect(result).toBe(true);
        });

        it('should deny MAKER from uploading ITR JSON', async () => {
            const result = await authorizationService.canUploadITRJson('user-1', 'MAKER');
            expect(result).toBe(false);
        });

        it('should deny CHECKER from uploading ITR JSON', async () => {
            const result = await authorizationService.canUploadITRJson('user-1', 'CHECKER');
            expect(result).toBe(false);
        });

        it('should deny PARTNER from uploading ITR JSON', async () => {
            const result = await authorizationService.canUploadITRJson('user-1', 'PARTNER');
            expect(result).toBe(false);
        });
    });

    describe('canGenerateITR', () => {
        it('should allow only MAKER to generate ITR', async () => {
            expect(await authorizationService.canGenerateITR('user-1', 'MAKER')).toBe(true);
            expect(await authorizationService.canGenerateITR('user-1', 'CHECKER')).toBe(false);
            expect(await authorizationService.canGenerateITR('user-1', 'TEAM_LEAD')).toBe(false);
            expect(await authorizationService.canGenerateITR('user-1', 'SUPER_TL')).toBe(false);
            expect(await authorizationService.canGenerateITR('user-1', 'PARTNER')).toBe(false);
        });
    });
});
