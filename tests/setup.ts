import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

// Generate a valid RSA key pair for tests
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

// Clean database before each test
beforeEach(async () => {
    // Note: In a real test environment, you would use a test database
    // and reset it between tests
});

// Close database connection after all tests
afterAll(async () => {
    await prisma.$disconnect();
});

// Mock Redis for tests
jest.mock('../src/config/redis.config', () => ({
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

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_PRIVATE_KEY = privateKey as string;
process.env.JWT_PUBLIC_KEY = publicKey as string;
