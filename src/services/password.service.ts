import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { CONSTANTS } from '../utils/constants';
import { ValidationError } from '../utils/errors';

export class PasswordService {
    private readonly saltRounds: number;

    constructor() {
        this.saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
    }

    async hashPassword(password: string): Promise<string> {
        this.validatePasswordStrength(password);
        return bcrypt.hash(password, this.saltRounds);
    }

    async verifyPassword(password: string, hash: string): Promise<boolean> {
        return bcrypt.compare(password, hash);
    }

    validatePasswordStrength(password: string): void {
        if (password.length < CONSTANTS.PASSWORD_MIN_LENGTH) {
            throw new ValidationError(
                `Password must be at least ${CONSTANTS.PASSWORD_MIN_LENGTH} characters long`
            );
        }

        if (!CONSTANTS.PASSWORD_REGEX.test(password)) {
            throw new ValidationError(
                'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
            );
        }
    }

    /**
     * Generate a cryptographically secure temporary password.
     * Uses crypto.randomBytes() (OS CSPRNG) instead of Math.random().
     * Guarantees at least one uppercase, lowercase, digit, and special character.
     */
    generateTempPassword(): string {
        const lower = 'abcdefghijklmnopqrstuvwxyz';
        const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const digits = '0123456789';
        const special = '!@#$%^&*()';
        const allChars = lower + upper + digits + special;

        // Guarantee one character from each required category
        const mandatory = [
            lower[crypto.randomInt(lower.length)],
            upper[crypto.randomInt(upper.length)],
            digits[crypto.randomInt(digits.length)],
            special[crypto.randomInt(special.length)],
        ];

        // Fill remaining 12 characters from the full set
        const remaining: string[] = [];
        const randomBytes = crypto.randomBytes(12);
        for (let i = 0; i < 12; i++) {
            remaining.push(allChars[randomBytes[i] % allChars.length]);
        }

        // Shuffle all 16 characters using Fisher-Yates with secure randomness
        const password = [...mandatory, ...remaining];
        for (let i = password.length - 1; i > 0; i--) {
            const j = crypto.randomInt(i + 1);
            [password[i], password[j]] = [password[j], password[i]];
        }

        return password.join('');
    }
}
