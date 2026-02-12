import { TokenService } from '../../../src/services/token.service';
import { AuthenticationError } from '../../../src/utils/errors';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Use the REAL keys from .env for token tests
const PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDKV228KGHRxj4u
+4TsZ4uXn4ykj1WF4eREMsVstd7uVtbVfN8PCH6hyP384xzL7fcrHepwwtb4WCwZ
1NDe8t+VeVgQHFS/B3lenMSyy8aZdXo7oUa6vYLbl1mf7XF6Qtc2mqor13n0lS5R
pqheyIdNXm/192cFWH9nbC4Zj6JDIwna4pB0H6rmzPFVcMB0c96DWP4ptPn4fv9X
tyubL+Z204BenmKqOWOchN++POEUFKpXnHQTC59DW/Ac6fr+aESP11Z7hFzhHFeW
e/MYhzznjrhU/OY5x7F68KLS7Pl1wfcQv+boJdcQNPHubDMmiRtRZ3l7Jnn7Q8Cy
umdbQIxXAgMBAAECggEAIAlLAOEtPlxymK0OtQCz86lkSDhqzwwelcRVc8qGkG/u
tdXT2fp7VObmJ+BW59w2fSd7E1LAsd4BUC8HdF/kkd2o2WwoPX1TycIXy+3tn3sf
2PRw/BITTOygA8KWwUfMnAL4RywSTWztQipD5Ys/Djs8jidsspukwwg4HaibL/Zs
8HvjM3mOVxwogNO9d02K9vJh0YRk2ueH/ecakc7XTsKxJlauI0Yx8WbywuvpigX2
/5rJALj1jFib/nKvZ2YqA5nDRxfDib2pEgLQwhIXn44fecoPvfrTjCINCb/PjEvx
2yOXwso3CG84fVZ2+2IKrD5nLW2PJc3xA3xRYWN5QQKBgQD2Z8Ha015tP9s9hQ8L
z0MILSvnJVZkpkcansV+waIOYiyZWVQYK/zl17EyTpVVOoVRDCAei8yx0y+3Tn2c
oQ9/ThUnqKLJ13Ym7Hl+4ldJjRLQcANb/ftj8u+4ojTGMw93MJQ7RUV7kOZogm+V
xsOn+65Q3HPepsxcTHAzcZccoQKBgQDSOG4lDVT+tPQYy3+5Qf6bjpVIl8bPseKO
pBggX1AfC7qma++pJHb/oh3gjwtyRnjp44zETJYJNfXjBaNMn6yrD78ihkIyejIf
mXloyIjGkR8KnAQaTD+H0qcwPvVvlGwAP27Hi/ciM8O4X9l5f0ruKtegNxeMZyYU
TiUK5CfN9wKBgQDtG3rXb3318vSthlSsMI14WL9edfdkcv0JCK9TAlFHNgFkryjU
+b8qDRxeJHBeyylujBR8UFpw45+O7ODCz9lxz1lcCFJdmBAB9JwVFQiZpj7shF03
MHev/h3ftXbDIm9Hal+5iTcLaKvO9XUa02GDTBS5iumU3zzXtFZjqnKXAQKBgFGl
1THS4cYjpgLTVwIvHaJxWI3fVTppzqK0HSLFoirMtWvZ1DWPkiBraMtFA58Yu/Gr
jYrYbBWbvaq1D928zqWJ8iSInMFaMImRZFRMPsNQrgvC2N0V7D7mlETqzwzNSr01
5eLe+9du33+GysKjrAig3yq8+wpvLZ0JVN3MC6G1AoGAXsn7vIIZtzs/DgAJNye9
U2WLSzNtizqt2pvXJ+B892aAh1cmwLPcaLW3m1hXix6u+NtJoNXxJyYEdNtnm/j1
l4UhzcduGQQPRka8oz6lT5FksRQ7Izut24vSNynIFRG3HYP2Agg2ZnEbLyvxVBpg
W6gcNwOO6Au06aKvjbOGhcA=
-----END PRIVATE KEY-----`;

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyldtvChh0cY+LvuE7GeL
l5+MpI9VheHkRDLFbLXe7lbW1XzfDwh+ocj9/OMcy+33Kx3qcMLW+FgsGdTQ3vLf
lXlYEBxUvwd5XpzEssvGmXV6O6FGur2C25dZn+1xekLXNpqqK9d59JUuUaaoXsiH
TV5v9fdnBVh/Z2wuGY+iQyMJ2uKQdB+q5szxVXDAdHPeg1j+KbT5+H7/V7crmy/m
dtOAXp5iqjljnITfvjzhFBSqV5x0EwufQ1vwHOn6/mhEj9dWe4Rc4RxXlnvzGIc8
5464VPzmOcexevCi0uz5dcH3EL/m6CXXEDTx7mwzJokbUWd5eyZ5+0PAsrpnW0CM
VwIDAQAB
-----END PUBLIC KEY-----`;

describe('TokenService', () => {
    let tokenService: TokenService;

    beforeAll(() => {
        process.env.JWT_PRIVATE_KEY = PRIVATE_KEY;
        process.env.JWT_PUBLIC_KEY = PUBLIC_KEY;
    });

    beforeEach(() => {
        tokenService = new TokenService();
    });

    // ═══════════════════════════════════════════════════════════════════════
    // ACCESS TOKEN GENERATION
    // ═══════════════════════════════════════════════════════════════════════

    describe('generateAccessToken()', () => {
        const payload = {
            userId: 'user-1',
            email: 'test@test.com',
            role: 'MAKER' as const,
            sessionId: 'session-1',
        };

        it('should generate a valid JWT string', () => {
            const token = tokenService.generateAccessToken(payload);

            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3); // header.payload.signature
        });

        it('should include all payload fields in the token', () => {
            const token = tokenService.generateAccessToken(payload);
            const decoded = jwt.decode(token) as Record<string, any>;

            expect(decoded.userId).toBe('user-1');
            expect(decoded.email).toBe('test@test.com');
            expect(decoded.role).toBe('MAKER');
            expect(decoded.sessionId).toBe('session-1');
        });

        it('should include typ:"access" discriminator', () => {
            const token = tokenService.generateAccessToken(payload);
            const decoded = jwt.decode(token) as Record<string, any>;

            expect(decoded.typ).toBe('access');
        });

        it('should set correct issuer and audience', () => {
            const token = tokenService.generateAccessToken(payload);
            const decoded = jwt.decode(token) as Record<string, any>;

            expect(decoded.iss).toBe('tax-automation-platform');
            expect(decoded.aud).toBe('tax-automation-api');
        });

        it('should set an expiration time', () => {
            const token = tokenService.generateAccessToken(payload);
            const decoded = jwt.decode(token) as Record<string, any>;

            expect(decoded.exp).toBeDefined();
            expect(decoded.exp).toBeGreaterThan(decoded.iat);
        });

        it('should use RS256 algorithm', () => {
            const token = tokenService.generateAccessToken(payload);
            const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());

            expect(header.alg).toBe('RS256');
        });

        it('should generate different tokens for different payloads', () => {
            const t1 = tokenService.generateAccessToken(payload);
            const t2 = tokenService.generateAccessToken({ ...payload, userId: 'user-2' });

            expect(t1).not.toBe(t2);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // ACCESS TOKEN VERIFICATION
    // ═══════════════════════════════════════════════════════════════════════

    describe('verifyAccessToken()', () => {
        const payload = {
            userId: 'user-1',
            email: 'test@test.com',
            role: 'MAKER' as const,
            sessionId: 'session-1',
        };

        it('should verify a valid token and return payload', () => {
            const token = tokenService.generateAccessToken(payload);
            const decoded = tokenService.verifyAccessToken(token);

            expect(decoded.userId).toBe('user-1');
            expect(decoded.email).toBe('test@test.com');
            expect(decoded.role).toBe('MAKER');
            expect(decoded.sessionId).toBe('session-1');
        });

        it('should reject a completely invalid token', () => {
            expect(() => tokenService.verifyAccessToken('not.a.token'))
                .toThrow();
        });

        it('should reject a tampered token (modified payload)', () => {
            const token = tokenService.generateAccessToken(payload);
            const [header, , sig] = token.split('.');
            const fakePayload = Buffer.from(
                JSON.stringify({ userId: 'hacker', typ: 'access' })
            ).toString('base64url');

            expect(() => tokenService.verifyAccessToken(`${header}.${fakePayload}.${sig}`))
                .toThrow();
        });

        it('should reject an expired token', () => {
            // Manually create an immediately-expired token
            const expired = jwt.sign(
                { ...payload, typ: 'access' },
                PRIVATE_KEY,
                {
                    algorithm: 'RS256',
                    expiresIn: '0s',
                    issuer: 'tax-automation-platform',
                    audience: 'tax-automation-api',
                }
            );

            expect(() => tokenService.verifyAccessToken(expired)).toThrow();
        });

        it('should reject token with wrong issuer', () => {
            const badIss = jwt.sign(
                { ...payload, typ: 'access' },
                PRIVATE_KEY,
                {
                    algorithm: 'RS256',
                    expiresIn: '15m',
                    issuer: 'wrong-issuer',
                    audience: 'tax-automation-api',
                }
            );

            expect(() => tokenService.verifyAccessToken(badIss)).toThrow();
        });

        it('should reject token with wrong audience', () => {
            const badAud = jwt.sign(
                { ...payload, typ: 'access' },
                PRIVATE_KEY,
                {
                    algorithm: 'RS256',
                    expiresIn: '15m',
                    issuer: 'tax-automation-platform',
                    audience: 'wrong-api',
                }
            );

            expect(() => tokenService.verifyAccessToken(badAud)).toThrow();
        });

        it('should reject token with typ != "access" (type confusion attack)', () => {
            const refreshLike = jwt.sign(
                { ...payload, typ: 'refresh' },
                PRIVATE_KEY,
                {
                    algorithm: 'RS256',
                    expiresIn: '15m',
                    issuer: 'tax-automation-platform',
                    audience: 'tax-automation-api',
                }
            );

            expect(() => tokenService.verifyAccessToken(refreshLike))
                .toThrow(AuthenticationError);
            expect(() => tokenService.verifyAccessToken(refreshLike))
                .toThrow(/invalid token type/i);
        });

        it('should reject token signed with different key', () => {
            const { privateKey: otherKey } = crypto.generateKeyPairSync('rsa', {
                modulusLength: 2048,
                publicKeyEncoding: { type: 'spki', format: 'pem' },
                privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
            });
            const wrongKeyToken = jwt.sign(
                { ...payload, typ: 'access' },
                otherKey,
                {
                    algorithm: 'RS256',
                    expiresIn: '15m',
                    issuer: 'tax-automation-platform',
                    audience: 'tax-automation-api',
                }
            );

            expect(() => tokenService.verifyAccessToken(wrongKeyToken)).toThrow();
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // REFRESH TOKEN
    // ═══════════════════════════════════════════════════════════════════════

    describe('generateRefreshToken()', () => {
        it('should generate a 128-character hex string (64 random bytes)', () => {
            const token = tokenService.generateRefreshToken();
            expect(token).toHaveLength(128);
            expect(token).toMatch(/^[0-9a-f]+$/);
        });

        it('should generate unique tokens', () => {
            const tokens = new Set<string>();
            for (let i = 0; i < 100; i++) {
                tokens.add(tokenService.generateRefreshToken());
            }
            expect(tokens.size).toBe(100);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // REFRESH TOKEN EXPIRY
    // ═══════════════════════════════════════════════════════════════════════

    describe('getRefreshTokenExpiry()', () => {
        it('should return a date in the future', () => {
            const expiry = tokenService.getRefreshTokenExpiry();
            expect(expiry.getTime()).toBeGreaterThan(Date.now());
        });

        it('should be ~ REFRESH_TOKEN_EXPIRY_DAYS days from now', () => {
            const expiry = tokenService.getRefreshTokenExpiry();
            const diffMs = expiry.getTime() - Date.now();
            const diffDays = diffMs / (1000 * 60 * 60 * 24);
            // Allow 0.01 day tolerance for test execution time
            expect(diffDays).toBeGreaterThan(6.99);
            expect(diffDays).toBeLessThan(7.01);
        });
    });
});
