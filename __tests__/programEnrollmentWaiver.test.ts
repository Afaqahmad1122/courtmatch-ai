/** Program enrollment waiver helpers: response parsing fails closed, socket payload matching is strict. */
import {
  canViewSignedWaiver,
  isWaiverSignedForMember,
  parsePendingEnrollmentWaivers,
  waiverMemberName,
} from '../src/utils/programEnrollmentWaiver';

describe('parsePendingEnrollmentWaivers', () => {
  it('returns null for unusable responses so callers fail closed', () => {
    expect(parsePendingEnrollmentWaivers(undefined)).toBeNull();
    expect(parsePendingEnrollmentWaivers(null)).toBeNull();
    expect(parsePendingEnrollmentWaivers(false)).toBeNull();
    expect(parsePendingEnrollmentWaivers('ok')).toBeNull();
    expect(parsePendingEnrollmentWaivers({})).toBeNull();
    expect(parsePendingEnrollmentWaivers({required: 'yes', waivers: []})).toBeNull();
  });

  it('returns an empty list when no waiver is required', () => {
    expect(parsePendingEnrollmentWaivers({required: false, waivers: []})).toEqual([]);
    expect(
      parsePendingEnrollmentWaivers({required: false, waivers: [{id: 1, name: 'x'}]}),
    ).toEqual([]);
  });

  it('returns the pending waivers when required', () => {
    expect(
      parsePendingEnrollmentWaivers({
        required: true,
        waivers: [
          {id: 5, name: 'Summer', content: '<p>x</p>'},
          {id: '6', title: 'Fall'},
        ],
      }),
    ).toEqual([
      {id: 5, name: 'Summer'},
      {id: 6, name: 'Fall'},
    ]);
  });

  it('drops entries without a usable id and tolerates a missing list', () => {
    expect(
      parsePendingEnrollmentWaivers({
        required: true,
        waivers: [null, {name: 'no id'}, {id: null}, {id: 'abc'}, {id: 7, name: 'ok'}],
      }),
    ).toEqual([{id: 7, name: 'ok'}]);
    expect(parsePendingEnrollmentWaivers({required: true})).toEqual([]);
    expect(parsePendingEnrollmentWaivers({required: true, waivers: 'x'})).toEqual([]);
  });
});

describe('waiverMemberName', () => {
  it('joins first and last name, falling back to email then empty', () => {
    expect(waiverMemberName({firstName: 'Sam', lastName: 'Lee'})).toBe('Sam Lee');
    expect(waiverMemberName({firstName: 'Sam'})).toBe('Sam');
    expect(waiverMemberName({email: ' a@b.co '})).toBe('a@b.co');
    expect(waiverMemberName({})).toBe('');
  });
});

describe('isWaiverSignedForMember', () => {
  it('matches only the member that signed', () => {
    expect(isWaiverSignedForMember({userId: 21, action: 'signed'}, 21)).toBe(true);
    expect(isWaiverSignedForMember({userId: '21', action: 'signed'}, 21)).toBe(true);
    expect(isWaiverSignedForMember({userId: 22, action: 'signed'}, 21)).toBe(false);
  });

  it('ignores payloads without a user id or with another action', () => {
    expect(isWaiverSignedForMember({action: 'signed'}, 21)).toBe(false);
    expect(isWaiverSignedForMember({userId: null, action: 'signed'}, 21)).toBe(false);
    expect(isWaiverSignedForMember({userId: 21, action: 'revoked'}, 21)).toBe(false);
    expect(isWaiverSignedForMember(null, 21)).toBe(false);
    expect(isWaiverSignedForMember(undefined, 21)).toBe(false);
  });

  it('treats a missing action as signed and enforces the facility when both are known', () => {
    expect(isWaiverSignedForMember({userId: 21}, 21)).toBe(true);
    expect(isWaiverSignedForMember({userId: 21, facilityId: 1}, 21, 1)).toBe(true);
    expect(isWaiverSignedForMember({userId: 21, facilityId: '1'}, 21, 1)).toBe(true);
    expect(isWaiverSignedForMember({userId: 21, facilityId: 2}, 21, 1)).toBe(false);
    expect(isWaiverSignedForMember({userId: 21, facilityId: 2}, 21)).toBe(true);
    expect(isWaiverSignedForMember({userId: 21}, 21, 1)).toBe(true);
  });
});

describe('canViewSignedWaiver', () => {
  it('is enabled only when the member signed and a submission exists', () => {
    expect(canViewSignedWaiver(true, 42)).toBe(true);
    expect(canViewSignedWaiver(true, 'abc-123')).toBe(true);
  });

  it('is disabled when the member has not signed', () => {
    expect(canViewSignedWaiver(false, 42)).toBe(false);
    expect(canViewSignedWaiver(false, undefined)).toBe(false);
    expect(canViewSignedWaiver(false, null)).toBe(false);
  });

  it('is disabled when signed but there is no downloadable submission id', () => {
    expect(canViewSignedWaiver(true, undefined)).toBe(false);
    expect(canViewSignedWaiver(true, null)).toBe(false);
    expect(canViewSignedWaiver(true, 0)).toBe(false);
    expect(canViewSignedWaiver(true, '')).toBe(false);
  });
});
