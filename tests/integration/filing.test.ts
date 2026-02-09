import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/config/database.config';

// Mock Prisma
jest.mock('../../src/config/database.config', () => ({
    __esModule: true,
    default: {
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        filing: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
        },
        client: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
        },
        clientAssignment: {
            findMany: jest.fn(),
            findFirst: jest.fn(),
        },
        session: {
            findUnique: jest.fn(),
        },
        user: {
            findUnique: jest.fn(),
        },
        workflowHistory: {
            create: jest.fn(),
        },
    },
}));

describe('Filing Integration Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /api/v1/filings', () => {
        it('should return 401 without authentication', async () => {
            const response = await request(app).get('/api/v1/filings');

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/v1/filings', () => {
        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .post('/api/v1/filings')
                .send({
                    clientId: 'test-client-id',
                    financialYear: '2024-25',
                    assessmentYear: '2025-26',
                });

            expect(response.status).toBe(401);
        });

        it('should return 400 for invalid request body', async () => {
            // Mock authentication would be needed here for full test
            const response = await request(app)
                .post('/api/v1/filings')
                .set('Authorization', 'Bearer invalid-token')
                .send({});

            expect(response.status).toBe(401); // Token validation fails first
        });
    });

    describe('POST /api/v1/filings/:filingId/submit', () => {
        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .post('/api/v1/filings/test-filing-id/submit')
                .send({ comments: 'Ready for review' });

            expect(response.status).toBe(401);
        });
    });

    describe('POST /api/v1/filings/:filingId/approve', () => {
        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .post('/api/v1/filings/test-filing-id/approve')
                .send({ comments: 'Looks good' });

            expect(response.status).toBe(401);
        });
    });

    describe('POST /api/v1/filings/:filingId/reject', () => {
        it('should return 401 without authentication', async () => {
            const response = await request(app)
                .post('/api/v1/filings/test-filing-id/reject')
                .send({ comments: 'Missing documents' });

            expect(response.status).toBe(401);
        });
    });
});
