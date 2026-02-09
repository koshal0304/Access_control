import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/**
 * Generate RSA key pair for JWT RS256 signing
 */
function generateKeys() {
    console.log('🔐 Generating RSA key pair for JWT signing...\n');

    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
            type: 'spki',
            format: 'pem',
        },
        privateKeyEncoding: {
            type: 'pkcs8',
            format: 'pem',
        },
    });

    // For .env file (escaped newlines)
    const privateKeyForEnv = privateKey.replace(/\n/g, '\\n');
    const publicKeyForEnv = publicKey.replace(/\n/g, '\\n');

    console.log('='.repeat(80));
    console.log('Add these to your .env file:');
    console.log('='.repeat(80));
    console.log(`\nJWT_PRIVATE_KEY="${privateKeyForEnv}"\n`);
    console.log(`JWT_PUBLIC_KEY="${publicKeyForEnv}"\n`);
    console.log('='.repeat(80));

    // Optionally save to files
    const keysDir = path.join(__dirname, '../../keys');
    if (!fs.existsSync(keysDir)) {
        fs.mkdirSync(keysDir, { recursive: true });
    }

    fs.writeFileSync(path.join(keysDir, 'private.pem'), privateKey);
    fs.writeFileSync(path.join(keysDir, 'public.pem'), publicKey);

    console.log(`\n✅ Keys also saved to: ${keysDir}`);
    console.log('   - private.pem');
    console.log('   - public.pem\n');
    console.log('⚠️  Keep the private key secure and never commit it to version control!');
}

generateKeys();
