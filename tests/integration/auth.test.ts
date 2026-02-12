import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/config/database.config';
import bcrypt from 'bcrypt';

// Mock Prisma
jest.mock('../../src/config/database.config', () => ({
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
        },
    },
}));

describe('Auth Integration Tests', () => {
    const testUser = {
        id: 'test-user-id',
        email: 'test@company.com',
        passwordHash: '$2b$12$testhashedpassword',
        firstName: 'Test',
        lastName: 'User',
        role: 'MAKER' as const,
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /api/v1/auth/login', () => {
        it('should return 400 for invalid email format', async () => {
            const response = await request(app)
                .post('/api/v1/auth/login')
                .send({ email: 'invalid-email', password: 'password123' });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it('should return 400 for missing password', async () => {
            const response = await request(app)
                .post('/api/v1/auth/login')
                .send({ email: 'test@company.com' });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it('should return 401 for non-existent user', async () => {
            (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

            const response = await request(app)
                .post('/api/v1/auth/login')
                .send({ email: 'nonexistent@company.com', password: 'password123' });

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });

        it('should return 401 for incorrect password', async () => {
            const hashedPassword = await bcrypt.hash('correctpassword', 12);
            (prisma.user.findUnique as jest.Mock).mockResolvedValue({
                ...testUser,
                passwordHash: hashedPassword,
            });

            // login() calls prisma.user.update to increment failedLoginAttempts
            // and reads updatedUser.failedLoginAttempts from the result
            (prisma.user.update as jest.Mock).mockResolvedValue({
                failedLoginAttempts: 1,
            });

            const response = await request(app)
                .post('/api/v1/auth/login')
                .send({ email: 'test@company.com', password: 'wrongpassword' });

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe('GET /health', () => {
        it('should return 200 with health status', async () => {
            const response = await request(app).get('/health');

            expect(response.status).toBe(200);
            expect(response.body.status).toBe('ok');
            expect(response.body).toHaveProperty('timestamp');
            expect(response.body).toHaveProperty('uptime');
        });
    });

    describe('Protected routes without token', () => {
        it('should return 401 for /api/v1/auth/me without token', async () => {
            const response = await request(app).get('/api/v1/auth/me');

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });

        it('should return 401 for /api/v1/clients without token', async () => {
            const response = await request(app).get('/api/v1/clients');

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });

        it('should return 401 for /api/v1/filings without token', async () => {
            const response = await request(app).get('/api/v1/filings');

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe('404 handling', () => {
        it('should return 404 for unknown routes', async () => {
            const response = await request(app).get('/api/v1/unknown-route');

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });
});
