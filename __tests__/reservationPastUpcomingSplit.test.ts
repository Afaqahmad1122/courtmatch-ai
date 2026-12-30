/** Court + rental reservation list: cancelled reservations must land in Past, never Upcoming. */
import moment from 'moment';
import {isPastReservation, isUpcomingReservation} from '../src/screens/home/lessonTabUtils';

const NOW = new Date('2026-10-14T12:00:00Z').getTime();
const at = (offsetMinutes: number) => moment(NOW).add(offsetMinutes, 'minutes').toISOString();
const res = (status: number, endOffsetMin: number) => ({status, endTime: at(endOffsetMin)});

const CANCELLED = -1;
const ACTIVE_STATUSES = [0, 1, 2, 3];

const splitFor = (rows: any[]) => ({
  upcoming: rows.filter(r => isUpcomingReservation(r, NOW)),
  past: rows.filter(r => isPastReservation(r, NOW)),
});

describe('cancelled reservations', () => {
  test('cancelled with a future end date goes to Past, not Upcoming', () => {
    const r = res(CANCELLED, 60 * 24 * 7);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('cancelled with a past end date goes to Past', () => {
    const r = res(CANCELLED, -60 * 24);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('cancelled currently in progress (started, not ended) goes to Past', () => {
    const r = {status: CANCELLED, startTime: at(-30), endTime: at(30)};
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('cancelled ending exactly now goes to Past', () => {
    const r = res(CANCELLED, 0);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('cancelled ending one minute from now still goes to Past', () => {
    const r = res(CANCELLED, 1);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('cancelled far in the future (a year out) goes to Past', () => {
    const r = res(CANCELLED, 60 * 24 * 365);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });
});

describe('non-cancelled reservations are unaffected', () => {
  test.each(ACTIVE_STATUSES)('status %i with a future end date stays in Upcoming', status => {
    const r = res(status, 60);
    expect(isUpcomingReservation(r, NOW)).toBe(true);
    expect(isPastReservation(r, NOW)).toBe(false);
  });

  test.each(ACTIVE_STATUSES)('status %i with a past end date stays in Past', status => {
    const r = res(status, -60);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('active reservation ending exactly now is Upcoming (>= boundary), not Past', () => {
    const r = res(1, 0);
    expect(isUpcomingReservation(r, NOW)).toBe(true);
    expect(isPastReservation(r, NOW)).toBe(false);
  });

  test('active reservation ended one minute ago is Past', () => {
    const r = res(1, -1);
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });
});

describe('tab split and counts', () => {
  const rows = [
    res(1, 60),
    res(CANCELLED, 120),
    res(3, -60),
    res(CANCELLED, -120),
    res(2, 30),
  ];

  test('each reservation appears in exactly one tab', () => {
    rows.forEach(r => {
      expect(isPastReservation(r, NOW)).not.toBe(isUpcomingReservation(r, NOW));
    });
  });

  test('Upcoming tab lists only non-cancelled future reservations', () => {
    const {upcoming} = splitFor(rows);
    expect(upcoming).toHaveLength(2);
    expect(upcoming.every(r => r.status !== CANCELLED)).toBe(true);
  });

  test('Past tab lists all cancelled plus completed/ended ones', () => {
    const {past} = splitFor(rows);
    expect(past).toHaveLength(3);
    expect(past.filter(r => r.status === CANCELLED)).toHaveLength(2);
  });

  test('upcoming + past counts always add up to the total', () => {
    const {upcoming, past} = splitFor(rows);
    expect(upcoming.length + past.length).toBe(rows.length);
  });

  test('a list of only cancelled reservations leaves Upcoming empty', () => {
    const only = [res(CANCELLED, 60), res(CANCELLED, 600)];
    const {upcoming, past} = splitFor(only);
    expect(upcoming).toHaveLength(0);
    expect(past).toHaveLength(2);
  });

  test('empty list gives empty tabs', () => {
    const {upcoming, past} = splitFor([]);
    expect(upcoming).toHaveLength(0);
    expect(past).toHaveLength(0);
  });
});

describe('robustness', () => {
  test('cancelled reservation with missing endTime still goes to Past', () => {
    const r = {status: CANCELLED};
    expect(isPastReservation(r, NOW)).toBe(true);
    expect(isUpcomingReservation(r, NOW)).toBe(false);
  });

  test('null/undefined items do not throw', () => {
    expect(() => isPastReservation(null, NOW)).not.toThrow();
    expect(() => isUpcomingReservation(undefined, NOW)).not.toThrow();
  });

  test('defaults to the current time when now is omitted', () => {
    const future = {status: 1, endTime: moment().add(1, 'day').toISOString()};
    const cancelledFuture = {status: CANCELLED, endTime: moment().add(1, 'day').toISOString()};
    expect(isUpcomingReservation(future)).toBe(true);
    expect(isPastReservation(cancelledFuture)).toBe(true);
    expect(isUpcomingReservation(cancelledFuture)).toBe(false);
  });
});
