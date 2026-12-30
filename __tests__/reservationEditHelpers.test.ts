import {
  filterRentalsForCourt,
  findEditInstructor,
  isEditingLessonItem,
  planEditPayment,
  shouldShowGatedSlots,
  withoutInstructorPlayer,
} from '../src/screens/home/reservationEditHelpers';
import {rentalPriceLabel} from '../src/utils/rentalPricing';

const card = {stripeCustomerId: 'cus_1', stripePaymentMethodId: 'pm_1'};
const none = {has: () => false};

describe('filterRentalsForCourt', () => {
  const rentals = [
    {id: 1, linked: [{id: 10}, {id: 11}]},
    {id: 2, linked: []},
    {id: 3},
    {id: 4, linked: [{id: 99}]},
  ];
  it('keeps unlinked rentals and those linked to the court', () => {
    expect(filterRentalsForCourt(rentals, 10).map(r => r.id)).toEqual([1, 2, 3]);
  });
  it('matches string and number court ids', () => {
    expect(filterRentalsForCourt(rentals, '99').map(r => r.id)).toEqual([2, 3, 4]);
  });
  it('shows everything when no court is selected', () => {
    expect(filterRentalsForCourt(rentals, undefined)).toHaveLength(4);
    expect(filterRentalsForCourt(rentals, null)).toHaveLength(4);
  });
  it('returns an empty list for an empty input', () => {
    expect(filterRentalsForCourt([], 5)).toEqual([]);
  });
});

describe('findEditInstructor', () => {
  const users = [
    {userId: 1, firstName: 'Owner'},
    {userId: 2, firstName: 'Jacob'},
    {userId: 3, firstName: 'Pal'},
  ];
  it('returns null outside lessons or without an item', () => {
    expect(findEditInstructor({item: {userId: 1, users, instructorMemberId: 2}, isLesson: false, clubInstructors: none})).toBeNull();
    expect(findEditInstructor({item: null, isLesson: true, clubInstructors: none})).toBeNull();
  });
  it.each([
    ['instructorMemberId', {instructorMemberId: 2}],
    ['instructor.id', {instructor: {id: 2}}],
    ['scheduling.memberId', {scheduling: {memberId: 2}}],
    ['segment.scheduling.memberId', {segment: {scheduling: {memberId: 2}}}],
  ])('resolves the instructor via %s', (_n, extra) => {
    const r = findEditInstructor({item: {userId: 1, users, ...extra}, isLesson: true, clubInstructors: none});
    expect(r?.userId).toBe(2);
  });
  it('resolves via the club instructor roster and isCoach flag', () => {
    expect(findEditInstructor({item: {userId: 1, users}, isLesson: true, clubInstructors: {has: (id: number) => id === 2}})?.userId).toBe(2);
    const coachUsers = [{userId: 1}, {userId: 7, isCoach: 1}];
    expect(findEditInstructor({item: {userId: 1, users: coachUsers}, isLesson: true, clubInstructors: none})?.userId).toBe(7);
  });
  it('never treats the reservation owner as the instructor', () => {
    const r = findEditInstructor({item: {userId: 1, users, instructorMemberId: 1}, isLesson: true, clubInstructors: none});
    expect(r).toBeNull();
  });
  it('returns null when nobody matches or users is missing', () => {
    expect(findEditInstructor({item: {userId: 1, users}, isLesson: true, clubInstructors: none})).toBeNull();
    expect(findEditInstructor({item: {userId: 1}, isLesson: true, clubInstructors: none})).toBeNull();
  });
});

describe('planEditPayment', () => {
  const base = {selectedCard: null, useCredit: false, creditBalance: 0};
  it('sends the payment type for cash, membership and free', () => {
    for (const payment of [1, 3, 5]) {
      expect(planEditPayment({...base, payment, delta: 40})).toEqual({mode: 'direct', fields: {paymentType: payment}});
    }
  });
  it('charges the saved card directly', () => {
    expect(planEditPayment({...base, payment: 2, delta: 41.2, selectedCard: card})).toEqual({
      mode: 'direct',
      fields: {stripeCustomerId: 'cus_1', stripePaymentMethodId: 'pm_1'},
    });
  });
  it('uses credit alone when it covers the whole delta, even with a card', () => {
    const plan = planEditPayment({payment: 2, delta: 10, selectedCard: card, useCredit: true, creditBalance: 10});
    expect(plan.mode).toBe('direct');
    expect(plan.fields.useCredit).toBe(true);
  });
  it('with a saved card and partial credit charges the card for the full delta', () => {
    const plan = planEditPayment({payment: 2, delta: 50, selectedCard: card, useCredit: true, creditBalance: 20});
    expect(plan.mode).toBe('direct');
    expect(plan.fields.useCredit).toBeUndefined();
    expect(plan.fields.stripePaymentMethodId).toBe('pm_1');
  });
  it('splits credit and card when there is partial credit and no saved card', () => {
    expect(planEditPayment({payment: 2, delta: 50, useCredit: true, creditBalance: 20, selectedCard: null}).mode).toBe('split');
  });
  it('falls back to the interactive sheet with no card and no credit', () => {
    expect(planEditPayment({...base, payment: 2, delta: 50}).mode).toBe('interactive');
    expect(planEditPayment({payment: 2, delta: 50, useCredit: true, creditBalance: 0, selectedCard: null}).mode).toBe('interactive');
  });
  it('needs no payment for no change or a refund', () => {
    expect(planEditPayment({...base, payment: 2, delta: 0})).toEqual({mode: 'direct', fields: {}});
    expect(planEditPayment({...base, payment: 2, delta: -5})).toEqual({mode: 'direct', fields: {}});
    expect(planEditPayment({...base, payment: 2, delta: 0.005, useCredit: true, creditBalance: 100}).fields.useCredit).toBeUndefined();
  });
});

describe('rentalPriceLabel with selected duration', () => {
  const tiered = {cost: '0.5', priceTiers: [{maxHours: 1, price: 12}, {maxHours: 2, price: 18}]};
  it('shows the range when no time is selected', () => {
    expect(rentalPriceLabel(tiered, 0)).toBe('$0.5 - $18');
  });
  it('shows the duration price when time is selected', () => {
    expect(rentalPriceLabel(tiered, 1)).toBe('$12.00 for 1h');
    expect(rentalPriceLabel(tiered, 1.5)).toBe('$18.00 for 1.5h');
  });
  it('shows the hourly rate for plain rentals', () => {
    expect(rentalPriceLabel({cost: '1'}, 1)).toBe('$1.00/h');
  });
});

describe('isEditingLessonItem', () => {
  it('is false without an item', () => {
    expect(isEditingLessonItem(null, true)).toBe(false);
    expect(isEditingLessonItem(undefined, false)).toBe(false);
  });
  it('is true when the isLesson flag is set', () => {
    expect(isEditingLessonItem({id: 1}, true)).toBe(true);
  });
  it('is true when the reservation carries a scheduling or segment id', () => {
    expect(isEditingLessonItem({id: 1, schedulingId: 4}, false)).toBe(true);
    expect(isEditingLessonItem({id: 1, segmentId: 9}, false)).toBe(true);
    expect(isEditingLessonItem({id: 1, schedulingId: 0}, false)).toBe(true);
  });
  it('is false for a plain court reservation', () => {
    expect(isEditingLessonItem({id: 1, schedulingId: null, segmentId: undefined}, false)).toBe(false);
  });
});

describe('shouldShowGatedSlots', () => {
  const lesson = {id: 1, schedulingId: 3};
  const court = {id: 2};
  it('keeps the gated slot list for new bookings when courts are hidden', () => {
    expect(shouldShowGatedSlots({hideCourtPicker: true, item: null, isLesson: false})).toBe(true);
  });
  it('keeps the gated slot list when editing a plain court reservation', () => {
    expect(shouldShowGatedSlots({hideCourtPicker: true, item: court, isLesson: false})).toBe(true);
  });
  it('shows the reservation own time grid when editing a lesson', () => {
    expect(shouldShowGatedSlots({hideCourtPicker: true, item: lesson, isLesson: true})).toBe(false);
    expect(shouldShowGatedSlots({hideCourtPicker: true, item: lesson, isLesson: false})).toBe(false);
  });
  it('never shows the gated list when courts are not hidden', () => {
    expect(shouldShowGatedSlots({hideCourtPicker: false, item: null, isLesson: false})).toBe(false);
    expect(shouldShowGatedSlots({hideCourtPicker: false, item: lesson, isLesson: true})).toBe(false);
  });
});

describe('withoutInstructorPlayer', () => {
  const players = [{id: 2}, {id: 5}];
  it('removes the instructor from the players list', () => {
    expect(withoutInstructorPlayer(players, {userId: 2})).toEqual([{id: 5}]);
  });
  it('matches string and number ids', () => {
    expect(withoutInstructorPlayer(players, {userId: '5'})).toEqual([{id: 2}]);
  });
  it('returns the same array reference when nothing changes', () => {
    expect(withoutInstructorPlayer(players, {userId: 9})).toBe(players);
    expect(withoutInstructorPlayer(players, null)).toBe(players);
  });
});

import {reservationChargeTotal} from '../src/screens/home/reservationEditHelpers';

describe('reservationChargeTotal', () => {
  it('sums original charge rows after an edit adds a top-up payment', () => {
    expect(reservationChargeTotal([{amount: 6.25}, {amount: 41.2}])).toBe(47.45);
  });
  it('ignores refund/payout rows', () => {
    expect(reservationChargeTotal([{amount: 10}, {amount: 4, originalPaymentId: 1}])).toBe(10);
  });
  it('single row unchanged', () => {
    expect(reservationChargeTotal([{amount: '6.25'}])).toBe(6.25);
  });
  it('zero stays zero, not undefined', () => {
    expect(reservationChargeTotal([{amount: 0}])).toBe(0);
  });
  it('undefined for no payments or null amounts', () => {
    expect(reservationChargeTotal([])).toBeUndefined();
    expect(reservationChargeTotal(undefined)).toBeUndefined();
    expect(reservationChargeTotal([{amount: null}])).toBeUndefined();
  });
  it('avoids float noise', () => {
    expect(reservationChargeTotal([{amount: 0.1}, {amount: 0.2}])).toBe(0.3);
  });
  it('only refund rows falls back to first amount', () => {
    expect(reservationChargeTotal([{amount: 5, originalPaymentId: 2}])).toBe(5);
  });
});
