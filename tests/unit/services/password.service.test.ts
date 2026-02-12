import { PasswordService } from '../../../src/services/password.service';
import { ValidationError } from '../../../src/utils/errors';

describe('PasswordService', () => {
    let passwordService: PasswordService;

    beforeAll(() => {
        process.env.BCRYPT_ROUNDS = '4'; // low for fast tests
    });

    beforeEach(() => {
        passwordService = new PasswordService();
    });

    // ═══════════════════════════════════════════════════════════════════════
    // HASH + VERIFY round-trip
    // ═══════════════════════════════════════════════════════════════════════

    describe('hashPassword() + verifyPassword()', () => {
        it('should hash and verify a valid password', async () => {
            const pwd = 'StrongP@ss12';
            const hash = await passwordService.hashPassword(pwd);

            expect(hash).toBeDefined();
            expect(hash).not.toBe(pwd);
            await expect(passwordService.verifyPassword(pwd, hash)).resolves.toBe(true);
        });

        it('should reject wrong password against correct hash', async () => {
            const hash = await passwordService.hashPassword('StrongP@ss12');
            await expect(passwordService.verifyPassword('WrongP@ss12', hash)).resolves.toBe(false);
        });

        it('should produce different hashes for the same password (salt)', async () => {
            const h1 = await passwordService.hashPassword('StrongP@ss12');
            const h2 = await passwordService.hashPassword('StrongP@ss12');
            expect(h1).not.toBe(h2);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // PASSWORD STRENGTH VALIDATION
    // ═══════════════════════════════════════════════════════════════════════

    describe('validatePasswordStrength()', () => {
        it('should reject password shorter than minimum length', () => {
            const short = 'Aa1!abcde'; // 9 chars, below 12
            expect(() => passwordService.validatePasswordStrength(short))
                .toThrow(ValidationError);
            expect(() => passwordService.validatePasswordStrength(short))
                .toThrow(/at least/i);
        });

        it('should reject password without uppercase', () => {
            expect(() => passwordService.validatePasswordStrength('validpass123!'))
                .toThrow(ValidationError);
        });

        it('should reject password without lowercase', () => {
            expect(() => passwordService.validatePasswordStrength('VALIDPASS123!'))
                .toThrow(ValidationError);
        });

        it('should reject password without digit', () => {
            expect(() => passwordService.validatePasswordStrength('ValidPasswd!'))
                .toThrow(ValidationError);
        });

        it('should reject password without special character', () => {
            expect(() => passwordService.validatePasswordStrength('ValidPass1abc'))
                .toThrow(ValidationError);
        });

        it('should accept password meeting all requirements', () => {
            expect(() => passwordService.validatePasswordStrength('ValidP@ss123'))
                .not.toThrow();
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // TEMP PASSWORD GENERATION
    // ═══════════════════════════════════════════════════════════════════════

    describe('generateTempPassword()', () => {
        it('should generate a 16-character password', () => {
            const pwd = passwordService.generateTempPassword();
            expect(pwd).toHaveLength(16);
        });

        it('should contain at least one uppercase letter', () => {
            const pwd = passwordService.generateTempPassword();
            expect(pwd).toMatch(/[A-Z]/);
        });

        it('should contain at least one lowercase letter', () => {
            const pwd = passwordService.generateTempPassword();
            expect(pwd).toMatch(/[a-z]/);
        });

        it('should contain at least one digit', () => {
            const pwd = passwordService.generateTempPassword();
            expect(pwd).toMatch(/[0-9]/);
        });

        it('should contain at least one special character', () => {
            const pwd = passwordService.generateTempPassword();
            expect(pwd).toMatch(/[!@#$%^&*()]/);
        });

        it('should pass its own validation (round-trip)', () => {
            // Generate 20 passwords and verify all pass validation
            for (let i = 0; i < 20; i++) {
                const pwd = passwordService.generateTempPassword();
                expect(() => passwordService.validatePasswordStrength(pwd)).not.toThrow();
            }
        });

        it('should produce unique passwords across calls', () => {
            const passwords = new Set<string>();
            for (let i = 0; i < 50; i++) {
                passwords.add(passwordService.generateTempPassword());
            }
            // Extremely unlikely to have duplicates
            expect(passwords.size).toBe(50);
        });

        it('generated password should be hashable and verifiable', async () => {
            const temp = passwordService.generateTempPassword();
            const hash = await passwordService.hashPassword(temp);
            await expect(passwordService.verifyPassword(temp, hash)).resolves.toBe(true);
        });
    });
});
