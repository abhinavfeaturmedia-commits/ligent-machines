import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeDocumentTaxSummary } from '../src/utils/documentFormatting';

describe('Test Runner Smoke & Core Utils', () => {
  it('computes basic local GST totals cleanly', () => {
    const res = computeDocumentTaxSummary(
      [{ qty: 2, rate: 1000, taxRate: 18 }],
      '27',
      '27'
    );
    assert.equal(res.taxableSubtotal, 2000);
    assert.equal(res.totalTax, 360);
    assert.equal(res.grandTotal, 2360);
  });
});
