export interface RefundSummary {
  totalParticipants: number;
  totalRefundDue: number;
  refundedCount: number;
  refundedAmount: number;
  remainingCount: number;
  remainingAmount: number;
}

interface SummaryRow {
  status?: string;
  refundDue?: number | string | null;
  amountDue?: number | string | null;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const summarizeRefundRows = (rows: SummaryRow[]): RefundSummary => {
  let totalRefundDue = 0;
  let refundedAmount = 0;
  let refundedCount = 0;
  let remainingAmount = 0;
  let remainingCount = 0;
  rows.forEach(r => {
    const due = num(r.refundDue);
    const open = num(r.amountDue);
    totalRefundDue += due;
    refundedAmount += Math.max(0, due - open);
    if (r.status === 'refunded') refundedCount += 1;
    if (r.status !== 'waived' && open > 0) {
      remainingCount += 1;
      remainingAmount += open;
    }
  });
  return {
    totalParticipants: rows.length,
    totalRefundDue,
    refundedCount,
    refundedAmount,
    remainingCount,
    remainingAmount,
  };
};

const SUMMARY_KEYS: (keyof RefundSummary)[] = [
  'totalParticipants',
  'totalRefundDue',
  'refundedCount',
  'refundedAmount',
  'remainingCount',
  'remainingAmount',
];

/** Returns the server summary only when every field is a finite number, otherwise null so the caller falls back to row math. */
export const normalizeServerSummary = (raw: unknown): RefundSummary | null => {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const out = {} as RefundSummary;
  for (const key of SUMMARY_KEYS) {
    const v = src[key];
    if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) return null;
    out[key] = Number(v);
  }
  return out;
};

/** The fee actually withheld can never exceed what the participant paid. */
export const getWithheldFee = (row: {paid?: number | string | null; cancellationFee?: number | string | null}) => {
  const fee = Math.max(0, num(row.cancellationFee));
  const paid = num(row.paid);
  return paid > 0 ? Math.min(fee, paid) : fee;
};
