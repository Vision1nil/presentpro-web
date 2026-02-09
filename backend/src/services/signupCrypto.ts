import { randomBytes, createCipheriv, createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // GCM recommended IV length
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const keyBase64 = env().BILLING_SIGNUP_ENCRYPTION_KEY;
  if (!keyBase64) {
    throw new Error('BILLING_SIGNUP_ENCRYPTION_KEY is not configured');
  }
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error('BILLING_SIGNUP_ENCRYPTION_KEY must be exactly 32 bytes (base64 encoded)');
  }
  return key;
}

export function encryptSignupSecret(plain: string): { ciphertext: string; iv: string } {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Store ciphertext + authTag together (authTag is needed for decryption)
  const combined = Buffer.concat([encrypted, authTag]);

  return {
    ciphertext: combined.toString('base64'),
    iv: iv.toString('base64'),
  };
}

export function decryptSignupSecret(payload: { ciphertext: string; iv: string }): string {
  const key = getEncryptionKey();
  const iv = Buffer.from(payload.iv, 'base64');
  const combined = Buffer.from(payload.ciphertext, 'base64');

  // Split ciphertext and authTag
  const encrypted = combined.subarray(0, combined.length - AUTH_TAG_LENGTH);
  const authTag = combined.subarray(combined.length - AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);

  return decipher.update(encrypted) + decipher.final('utf8');
}

/**
 * Generate a cryptographically random signup token and its SHA-256 hash.
 * Raw token goes to the client (via success URL); hash is stored in DB.
 */
export function generateSignupToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(raw).digest('base64');
  return { raw, hash };
}

/**
 * Verify a raw signup token against its stored hash.
 */
export function verifySignupToken(raw: string, storedHash: string): boolean {
  const computed = createHash('sha256').update(raw).digest('base64');
  const a = Buffer.from(computed);
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
