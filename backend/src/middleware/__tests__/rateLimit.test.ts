import { describe, it, expect } from '@jest/globals';
import {
  transcriptionLimiter,
  coachLimiter,
  defaultLimiter,
  pdfLimiter,
} from '../rateLimit.js';

describe('Rate Limiters', () => {
  describe('transcriptionLimiter', () => {
    it('is defined and is a function', () => {
      expect(transcriptionLimiter).toBeDefined();
      expect(typeof transcriptionLimiter).toBe('function');
    });
  });

  describe('coachLimiter', () => {
    it('is defined and is a function', () => {
      expect(coachLimiter).toBeDefined();
      expect(typeof coachLimiter).toBe('function');
    });
  });

  describe('defaultLimiter', () => {
    it('is defined and is a function', () => {
      expect(defaultLimiter).toBeDefined();
      expect(typeof defaultLimiter).toBe('function');
    });
  });

  describe('pdfLimiter', () => {
    it('is defined and is a function', () => {
      expect(pdfLimiter).toBeDefined();
      expect(typeof pdfLimiter).toBe('function');
    });
  });
});
