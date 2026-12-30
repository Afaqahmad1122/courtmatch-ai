/** Check-ins tab membership: builds per-user active memberships from the checkins response and picks the best source. */
import {buildMembershipByUserId, pickMembership} from '../src/screens/checkins/checkinMembership';

const NOW = 1_800_000_000;
const row = (userId: number, name: string, extra: any = {}) => ({
  userId,
  status: 1,
  endTime: NOW + 1000,
  memberType: 'child',
  membership: {facilityMembership: {name, facilityId: 5}},
  ...extra,
});

describe('buildMembershipByUserId', () => {
  it('groups active memberships by user id, including family members', () => {
    const map = buildMembershipByUserId([row(1, 'Family Plan'), row(2, 'Family Plan'), row(1, 'Gold')], NOW);
    expect(map.get(2)?.[0].membership?.facilityMembership?.name).toBe('Family Plan');
    expect(map.get(1)).toHaveLength(2);
  });

  it('keeps the shape the card reads (membership.facilityMembership.facilityId)', () => {
    const map = buildMembershipByUserId([row(1, 'Family Plan')], NOW);
    expect(map.get(1)?.[0].membership?.facilityMembership?.facilityId).toBe(5);
  });

  it('orders by latest end time first', () => {
    const map = buildMembershipByUserId(
      [row(1, 'Old', {endTime: NOW + 10}), row(1, 'New', {endTime: NOW + 9000})],
      NOW,
    );
    expect(map.get(1)?.map(e => e.membership?.facilityMembership?.name)).toEqual(['New', 'Old']);
  });

  it('drops expired memberships, including ones ending exactly now', () => {
    const map = buildMembershipByUserId(
      [row(1, 'Past', {endTime: NOW - 1}), row(2, 'Edge', {endTime: NOW})],
      NOW,
    );
    expect(map.size).toBe(0);
  });

  it('keeps suspended and drops inactive memberships', () => {
    const map = buildMembershipByUserId([row(1, 'Susp', {status: 2}), row(2, 'Off', {status: 0})], NOW);
    expect(map.has(1)).toBe(true);
    expect(map.has(2)).toBe(false);
  });

  it('keeps entries with no end time (lifetime) and no status', () => {
    const map = buildMembershipByUserId([row(1, 'Life', {endTime: null, status: undefined})], NOW);
    expect(map.get(1)).toHaveLength(1);
  });

  it('skips rows without a user id or facility membership', () => {
    const map = buildMembershipByUserId(
      [{status: 1, endTime: NOW + 5, membership: {facilityMembership: {name: 'x'}}}, row(3, 'x', {membership: null}), row(4, 'x', {membership: {facilityMembership: null}})] as any,
      NOW,
    );
    expect(map.size).toBe(0);
  });

  it('handles missing or malformed input', () => {
    expect(buildMembershipByUserId(undefined, NOW).size).toBe(0);
    expect(buildMembershipByUserId(null, NOW).size).toBe(0);
    expect(buildMembershipByUserId({} as any, NOW).size).toBe(0);
    expect(buildMembershipByUserId([null as any], NOW).size).toBe(0);
  });

  it('does not mutate the input', () => {
    const input = [row(1, 'A', {endTime: NOW + 1}), row(1, 'B', {endTime: NOW + 2})];
    const copy = JSON.parse(JSON.stringify(input));
    buildMembershipByUserId(input, NOW);
    expect(input).toEqual(copy);
  });
});

describe('pickMembership', () => {
  const a = [row(1, 'A')];
  const b = [row(1, 'B')];

  it('prefers the first non-empty source', () => {
    expect(pickMembership(a, b)).toBe(a);
    expect(pickMembership(undefined, b)).toBe(b);
    expect(pickMembership(null, [], b)).toBe(b);
  });

  it('returns undefined when nothing has a membership', () => {
    expect(pickMembership(undefined, null, [])).toBeUndefined();
    expect(pickMembership()).toBeUndefined();
  });

  it('ignores non-array values', () => {
    expect(pickMembership('x' as any, {} as any, b)).toBe(b);
  });
});
