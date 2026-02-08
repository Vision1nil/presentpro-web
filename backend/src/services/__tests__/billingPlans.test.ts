import { describe, it, expect } from '@jest/globals';
import { getPlanByCode } from '../billingPlans.js';

describe('billingPlans', () => {
  it('maps premium monthly to premium access and 3x limits', () => {
    const plan = getPlanByCode('premium_monthly');
    expect(plan.accessLevel).toBe('premium');
    expect(plan.limits.minutes).toBe(1500);
  });
});
