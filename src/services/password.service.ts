import bcrypt from 'bcrypt';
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

    generateTempPassword(): string {
        const chars =
            'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()';
        let password = '';
        for (let i = 0; i < 16; i++) {
            password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
    }
}
