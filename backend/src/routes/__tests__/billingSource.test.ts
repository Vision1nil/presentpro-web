import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const billingRouteSource = readFileSync(
  resolve(process.cwd(), 'src/routes/billing.ts'),
  'utf8'
);

describe('billing route source', () => {
  it('does not include localhost debug beacon requests', () => {
    expect(billingRouteSource).not.toMatch(/127\.0\.0\.1:7504/);
    expect(billingRouteSource).not.toMatch(/X-Debug-Session-Id/);
  });
});
