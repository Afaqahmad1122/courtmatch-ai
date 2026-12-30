/** Guest waiver source: use /waiver/checkin when it has a waiver, else the club waiver from settings per the guest rule. */
import {withGuestClubWaiver} from '../src/screens/checkins/guestWaiverSource';

const checkin = (waiver: any, extra: any = {}) =>
  ({required: false, waiver, additionalWaivers: [], clubCheckedIn: true, ...extra} as any);
const settings = (clubWaiver: any) => ({clubWaiver, additionalWaivers: []} as any);
const club = (extra: any = {}) => ({id: 7, name: 'Club', title: 'Club Waiver', content: '<p>x</p>', guestWaiverRule: 'first_check_in', ...extra});

describe('withGuestClubWaiver', () => {
  it('keeps the checkin response when it already has a waiver', () => {
    const res = checkin({id: 1, name: 'A', content: 'c'}, {required: true});
    expect(withGuestClubWaiver(res, settings(club()))).toBe(res);
  });

  it('falls back to the settings club waiver when the admin already signed (waiver null)', () => {
    const out = withGuestClubWaiver(checkin(null), settings(club()));
    expect(out?.waiver).toEqual({id: 7, name: 'Club Waiver', content: '<p>x</p>'});
    expect(out?.required).toBe(false);
    expect(out?.clubCheckedIn).toBe(true);
  });

  it('preserves required and additional waivers from the checkin response', () => {
    const out = withGuestClubWaiver(checkin(null, {required: true, additionalWaivers: [{id: 9}]}), settings(club()));
    expect(out?.required).toBe(true);
    expect(out?.additionalWaivers).toEqual([{id: 9}]);
  });

  it('uses name when title is missing', () => {
    expect(withGuestClubWaiver(checkin(null), settings(club({title: undefined})))?.waiver?.name).toBe('Club');
  });

  it('builds a response when the checkin response is missing', () => {
    const out = withGuestClubWaiver(undefined, settings(club()));
    expect(out?.waiver?.id).toBe(7);
    expect(out?.additionalWaivers).toEqual([]);
  });

  it.each(['no_expiration', undefined, null, ''])('does not use a club waiver whose guest rule is %p', rule => {
    const res = checkin(null);
    expect(withGuestClubWaiver(res, settings(club({guestWaiverRule: rule})))).toBe(res);
  });

  it.each(['first_check_in', 'per_check_in', 'specific_date'])('uses the club waiver for guest rule %s', rule => {
    expect(withGuestClubWaiver(checkin(null), settings(club({guestWaiverRule: rule})))?.waiver?.id).toBe(7);
  });

  it('returns the original response when settings have no club waiver or fail to load', () => {
    const res = checkin(null);
    expect(withGuestClubWaiver(res, settings(null))).toBe(res);
    expect(withGuestClubWaiver(res, undefined)).toBe(res);
    expect(withGuestClubWaiver(res, null)).toBe(res);
  });

  it('returns null when neither source has anything', () => {
    expect(withGuestClubWaiver(undefined, undefined)).toBeNull();
    expect(withGuestClubWaiver(null, settings({}))).toBeNull();
  });
});
