import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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
process.env.JWT_PRIVATE_KEY = `-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEA7V9Ycf8tK8kqK9+JKjvHb5H5Y0K8RKV6Y8xX1b2+Q7Y2X5Z3
YK8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k
0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5
T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K
8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q
6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8Y7Z3K8Yh7k0Q6T9R5T8
Y7Z3K8Yh7k0Q6T9R5T8Y7WIBAQAB
-----END RSA PRIVATE KEY-----`;
process.env.JWT_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A
-----END PUBLIC KEY-----`;
