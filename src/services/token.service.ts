import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Role } from '@prisma/client';
import { CONSTANTS } from '../utils/constants';

interface TokenPayload {
    userId: string;
    email: string;
    role: Role;
    sessionId: string;
}

export class TokenService {
    private privateKey: string;
    private publicKey: string;

    constructor() {
        this.privateKey = process.env.JWT_PRIVATE_KEY?.replace(/\\n/g, '\n') || '';
        this.publicKey = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') || '';
    }

    generateAccessToken(payload: TokenPayload): string {
        return jwt.sign(payload, this.privateKey, {
            algorithm: 'RS256',
            expiresIn: CONSTANTS.ACCESS_TOKEN_EXPIRY,
            issuer: 'tax-automation-platform',
            audience: 'tax-automation-api',
        });
    }

    generateRefreshToken(): string {
        return crypto.randomBytes(64).toString('hex');
    }

    getRefreshTokenExpiry(): Date {
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + CONSTANTS.REFRESH_TOKEN_EXPIRY_DAYS);
        return expiryDate;
    }

    verifyAccessToken(token: string): TokenPayload {
        return jwt.verify(token, this.publicKey, {
            algorithms: ['RS256'],
            issuer: 'tax-automation-platform',
            audience: 'tax-automation-api',
        }) as TokenPayload;
    }
}
