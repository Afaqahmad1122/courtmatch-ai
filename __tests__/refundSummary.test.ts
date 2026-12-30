/** Refund tracking math: server summary validation, client fallback summary, withheld fee clamp. */
import {getWithheldFee, normalizeServerSummary, summarizeRefundRows} from '../src/utils/refundSummary';

describe('normalizeServerSummary', () => {
  const full = {totalParticipants: 4, totalRefundDue: 247.2, refundedCount: 2, refundedAmount: 100, remainingCount: 2, remainingAmount: 147.2};

  it('accepts a complete summary and coerces numeric strings', () => {
    expect(normalizeServerSummary(full)).toEqual(full);
    expect(normalizeServerSummary({...full, totalRefundDue: '247.20'})!.totalRefundDue).toBe(247.2);
  });

  it.each([undefined, null, 5, 'x', [], {}, {...full, remainingAmount: undefined}, {...full, refundedCount: null}, {...full, totalParticipants: ''}, {...full, refundedAmount: 'abc'}, {...full, remainingCount: NaN}])(
    'rejects an incomplete or invalid summary %p',
    raw => {
      expect(normalizeServerSummary(raw)).toBeNull();
    },
  );
});

describe('summarizeRefundRows', () => {
  it('handles an empty list', () => {
    expect(summarizeRefundRows([])).toEqual({totalParticipants: 0, totalRefundDue: 0, refundedCount: 0, refundedAmount: 0, remainingCount: 0, remainingAmount: 0});
  });

  it('counts refunded, partial and pending rows', () => {
    const s = summarizeRefundRows([
      {status: 'refunded', refundDue: 10.9, amountDue: 0},
      {status: 'partial', refundDue: 20, amountDue: 5},
      {status: 'pending', refundDue: 30, amountDue: 30},
    ]);
    expect(s).toMatchObject({totalParticipants: 3, totalRefundDue: 60.9, refundedCount: 1, remainingCount: 2, remainingAmount: 35});
    expect(s.refundedAmount).toBeCloseTo(10.9 + 15, 5);
  });

  it('excludes waived rows from remaining even with a leftover balance', () => {
    const s = summarizeRefundRows([{status: 'waived', refundDue: 20, amountDue: 20}]);
    expect(s.remainingCount).toBe(0);
    expect(s.remainingAmount).toBe(0);
  });

  it('tolerates missing, string and non-finite amounts', () => {
    const s = summarizeRefundRows([{status: 'pending'}, {status: 'pending', refundDue: '12.5', amountDue: 'x'}, {refundDue: null, amountDue: null}]);
    expect(s.totalRefundDue).toBe(12.5);
    expect(s.remainingAmount).toBe(0);
    expect(s.totalParticipants).toBe(3);
  });

  it('never reports a negative refunded amount when due is below the open amount', () => {
    expect(summarizeRefundRows([{status: 'pending', refundDue: 5, amountDue: 9}]).refundedAmount).toBe(0);
  });
});

describe('getWithheldFee', () => {
  it('returns the fee when paid covers it', () => {
    expect(getWithheldFee({paid: 30.9, cancellationFee: 20})).toBe(20);
  });

  it('caps the fee at the paid amount', () => {
    expect(getWithheldFee({paid: 12.36, cancellationFee: 20})).toBe(12.36);
  });

  it('keeps the fee when paid is zero or missing', () => {
    expect(getWithheldFee({paid: 0, cancellationFee: 20})).toBe(20);
    expect(getWithheldFee({cancellationFee: 20})).toBe(20);
  });

  it('returns 0 for no, negative or invalid fees', () => {
    expect(getWithheldFee({paid: 10})).toBe(0);
    expect(getWithheldFee({paid: 10, cancellationFee: -5})).toBe(0);
    expect(getWithheldFee({paid: 10, cancellationFee: 'abc'})).toBe(0);
    expect(getWithheldFee({paid: '10', cancellationFee: '4'})).toBe(4);
  });
});
