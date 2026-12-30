import moment from 'moment';


export type ProgramDiscount = {
  id?: number;
  type?: number;
  percent?: number | string;
  from?: number | string;
  to?: number | string;
  classification?: string;
};

export type DiscountableOccurrence = {
  id: number;
  classification?: string;
  startDateString?: string;
  cost?: number;
  weekIndex?: number | null;
};

export function calculateProgramDiscount(
  allOccurrences: DiscountableOccurrence[],
  discounts: ProgramDiscount[],
  selectedIds: number[],
  subtotal: number,
): number {
  if (!discounts?.length || !subtotal || !selectedIds.length) {
    return 0;
  }
  const selected = allOccurrences.filter(o => selectedIds.includes(o.id));

  let totalDiscount = 0;

  // Type 1: session-count tier — best matching percent applied to subtotal.
  const type1 = discounts.filter(d => d.type === 1);
  if (type1.length) {
    const count = selected.length;
    let best = 0;
    type1.forEach(d => {
      const from = d.from != null ? Number(d.from) : NaN;
      const to = d.to != null ? Number(d.to) : NaN;
      const pct = d.percent != null ? Number(d.percent) : 0;
      if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) {
        return;
      }
      if (count >= from && (!Number.isFinite(to) || to <= 0 || count <= to)) {
        best = Math.max(best, pct);
      }
    });
    if (best > 0) {
      totalDiscount += (subtotal * best) / 100;
    }
  }

  // Type 2: advance-booking tier — daysInAdvance from the earliest selected
  // occurrence's start date; best matching percent applied to subtotal.
  const type2 = discounts.filter(d => d.type === 2);
  if (type2.length) {
    const moments = selected
      .map(o => (o.startDateString ? moment(o.startDateString) : null))
      .filter((m): m is moment.Moment => m != null && m.isValid());
    if (moments.length) {
      const daysInAdvance = moment.min(moments).diff(moment(), 'days');
      const best = getOccurrenceEarlyBirdDiscountPercent(daysInAdvance, type2);
      if (best > 0) {
        totalDiscount += (subtotal * best) / 100;
      }
    }
  }

  // Type 3: classification — requires every occurrence in the classification
  // to be selected; percent applies only to that classification's subtotal.
  const type3 = discounts.filter(d => d.type === 3 && d.classification);
  if (type3.length) {
    type3.forEach(d => {
      if (!d.classification || !d.percent) {
        return;
      }
      const group = allOccurrences.filter(o => o.classification === d.classification);
      if (!group.length || !group.every(o => selectedIds.includes(o.id))) {
        return;
      }
      const groupSubtotal = group.reduce((sum, o) => sum + Number(o.cost ?? 0), 0);
      if (groupSubtotal > 0) {
        totalDiscount += (groupSubtotal * Number(d.percent)) / 100;
      }
    });
  }

  // Type 4: week-count tier (Multi-Week only) — best matching percent applied to
  // subtotal, based on how many distinct weeks are represented in the selection.
  const type4 = discounts.filter(d => d.type === 4);
  if (type4.length) {
    const weekCount = new Set(
      selected.map(o => o.weekIndex).filter((w): w is number => w != null),
    ).size;
    if (weekCount > 0) {
      let best = 0;
      type4.forEach(d => {
        const from = d.from != null ? Number(d.from) : NaN;
        const to = d.to != null ? Number(d.to) : NaN;
        const pct = d.percent != null ? Number(d.percent) : 0;
        if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) {
          return;
        }
        if (weekCount >= from && (!Number.isFinite(to) || to <= 0 || weekCount <= to)) {
          best = Math.max(best, pct);
        }
      });
      if (best > 0) {
        totalDiscount += (subtotal * best) / 100;
      }
    }
  }

  return Number(Math.min(totalDiscount, subtotal).toFixed(2));
}


export function getOccurrenceEarlyBirdDiscountPercent(
  daysInAdvance: number,
  discounts: ProgramDiscount[],
): number {
  if (daysInAdvance < 0) {
    return 0;
  }
  let best = 0;
  discounts
    .filter(d => d.type === 2)
    .forEach(d => {
      const from = d.from != null ? Number(d.from) : NaN;
      const to = d.to != null ? Number(d.to) : NaN;
      const pct = d.percent != null ? Number(d.percent) : 0;
      if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) {
        return;
      }
      const matches =
        !Number.isFinite(to) || to <= 0
          ? daysInAdvance <= from
          : daysInAdvance >= Math.min(from, to) && daysInAdvance <= Math.max(from, to);
      if (matches) {
        best = Math.max(best, pct);
      }
    });
  return best;
}

export function calculateOccurrenceDiscount(
  occurrence: DiscountableOccurrence,
  discounts: ProgramDiscount[],
): {originalCost: number; discountPercent: number; discountedCost: number} {
  const originalCost = Number(occurrence.cost ?? 0);
  const daysInAdvance = occurrence.startDateString
    ? moment(occurrence.startDateString).diff(moment(), 'days')
    : -1;
  const discountPercent = getOccurrenceEarlyBirdDiscountPercent(daysInAdvance, discounts);
  const discountedCost = Number((originalCost * (1 - discountPercent / 100)).toFixed(2));
  return {originalCost, discountPercent, discountedCost};
}
