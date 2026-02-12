import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Role } from '@prisma/client';
import { CONSTANTS } from '../utils/constants';
import { AuthenticationError } from '../utils/errors';

interface TokenPayload {
    userId: string;
    email: string;
    role: Role;
    sessionId: string;
}

/** Internal JWT payload including the token type discriminator */
interface JwtPayloadWithType extends TokenPayload {
    typ: 'access';
}

export class TokenService {
    private privateKey: string;
    private publicKey: string;

    constructor() {
        this.privateKey = process.env.JWT_PRIVATE_KEY?.replace(/\\n/g, '\n') || '';
        this.publicKey = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') || '';
    }

    generateAccessToken(payload: TokenPayload): string {
        const signPayload: JwtPayloadWithType = { ...payload, typ: 'access' };
        return jwt.sign(signPayload, this.privateKey, {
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

    /**
     * Verify an access token and ensure it carries `typ: 'access'`.
     * Rejects tokens that were not issued as access tokens (e.g. if
     * a refresh token were somehow JWT-encoded with the same key).
     */
    verifyAccessToken(token: string): TokenPayload {
        const decoded = jwt.verify(token, this.publicKey, {
            algorithms: ['RS256'],
            issuer: 'tax-automation-platform',
            audience: 'tax-automation-api',
        }) as JwtPayloadWithType;

        if (decoded.typ !== 'access') {
            throw new AuthenticationError('Invalid token type');
        }

        return decoded;
    }
}
