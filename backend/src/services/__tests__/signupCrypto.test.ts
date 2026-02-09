// Set encryption key before importing module
const TEST_KEY = Buffer.from('a]3Fj!kL9#mNpQ2rStUvWxYz01234567').toString('base64'); // 32 bytes
process.env.BILLING_SIGNUP_ENCRYPTION_KEY = TEST_KEY;

// Provide required env vars for env() to not throw
process.env.STRIPE_SECRET_KEY = '';

import { describe, it, expect } from '@jest/globals';
import {
  encryptSignupSecret,
  decryptSignupSecret,
  generateSignupToken,
  verifySignupToken,
} from '../signupCrypto.js';

describe('signupCrypto', () => {
  describe('encrypt/decrypt', () => {
    it('round-trips plaintext with encrypt/decrypt', () => {
      const encrypted = encryptSignupSecret('StrongPass1');
      expect(encrypted.ciphertext).toBeTruthy();
      expect(encrypted.iv).toBeTruthy();
      expect(decryptSignupSecret(encrypted)).toBe('StrongPass1');
    });

    it('produces different ciphertext for same input (random IV)', () => {
      const a = encryptSignupSecret('SamePassword');
      const b = encryptSignupSecret('SamePassword');
      expect(a.ciphertext).not.toBe(b.ciphertext);
      expect(a.iv).not.toBe(b.iv);
      expect(decryptSignupSecret(a)).toBe('SamePassword');
      expect(decryptSignupSecret(b)).toBe('SamePassword');
    });

    it('handles empty string', () => {
      const encrypted = encryptSignupSecret('');
      expect(decryptSignupSecret(encrypted)).toBe('');
    });

    it('handles unicode characters', () => {
      const encrypted = encryptSignupSecret('Pässwörd123!');
      expect(decryptSignupSecret(encrypted)).toBe('Pässwörd123!');
    });

    it('rejects tampered ciphertext', () => {
      const encrypted = encryptSignupSecret('Original');
      const tamperedBuf = Buffer.from(encrypted.ciphertext, 'base64');
      tamperedBuf[0] ^= 0xff;
      encrypted.ciphertext = tamperedBuf.toString('base64');
      expect(() => decryptSignupSecret(encrypted)).toThrow();
    });
  });

  describe('generateSignupToken', () => {
    it('returns raw and hash as non-empty strings', () => {
      const token = generateSignupToken();
      expect(token.raw.length).toBeGreaterThan(0);
      expect(token.hash.length).toBeGreaterThan(0);
      expect(token.raw).not.toBe(token.hash);
    });

    it('generates unique tokens each time', () => {
      const a = generateSignupToken();
      const b = generateSignupToken();
      expect(a.raw).not.toBe(b.raw);
      expect(a.hash).not.toBe(b.hash);
    });
  });

  describe('verifySignupToken', () => {
    it('returns true for matching token', () => {
      const token = generateSignupToken();
      expect(verifySignupToken(token.raw, token.hash)).toBe(true);
    });

    it('returns false for wrong token', () => {
      const token = generateSignupToken();
      expect(verifySignupToken('wrong-token', token.hash)).toBe(false);
    });

    it('returns false for wrong hash', () => {
      const token = generateSignupToken();
      expect(verifySignupToken(token.raw, 'wrong-hash')).toBe(false);
    });
  });
});
