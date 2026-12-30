import {
  evaluateLadderChallengeRules,
  getRankForUsers,
  isChallengeAcceptExpired,
} from '../src/utils/ladderChallengeRules';

const NOW = new Date(2026, 9, 21, 12, 0, 0);

const board = (...rows: Array<number | number[]>) =>
  rows.map((ids, index) => ({userIds: Array.isArray(ids) ? ids : [ids], position: index + 1}));

const team = (id: number, ...userIds: number[]) => ({id, userTeams: userIds.map(userId => ({userId}))});

const challenge = (
  challengerIds: number[],
  opponentIds: number[],
  extra: Record<string, any> = {},
) => ({
  status: 'pending',
  challengerTeamId: 1,
  teams: [team(1, ...challengerIds), team(2, ...opponentIds)],
  createdAt: '2026-10-20 10:00:00',
  ...extra,
});

const run = (input: Partial<Parameters<typeof evaluateLadderChallengeRules>[0]> = {}) =>
  evaluateLadderChallengeRules({
    challengerUserIds: [1],
    challengedUserIds: [2],
    now: NOW,
    ...input,
  });

describe('evaluateLadderChallengeRules basics', () => {
  it('allows a challenge when no rules are set', () => {
    expect(run()).toEqual({valid: true});
  });

  it('rejects empty challenger or opponent', () => {
    expect(run({challengerUserIds: []}).valid).toBe(false);
    expect(run({challengedUserIds: []}).reason).toBe('Please select challenger and opponent.');
  });

  it('rejects ids that are all junk', () => {
    expect(run({challengerUserIds: [0, -3, NaN, null as any, 'x' as any]}).valid).toBe(false);
  });

  it('dedupes ids and ignores order', () => {
    expect(run({challengerUserIds: [5, 5], challengedUserIds: ['7' as any, 3]}).valid).toBe(true);
    expect(run({challengerUserIds: [5, 5], challengedUserIds: [5]}).valid).toBe(false);
  });

  it('rejects self and partial team overlap', () => {
    expect(run({challengerUserIds: [1], challengedUserIds: [1]}).reason).toMatch(/cannot challenge themselves/);
    expect(run({challengerUserIds: [1, 2], challengedUserIds: [2, 3]}).valid).toBe(false);
  });
});

describe('active challenge checks', () => {
  it('blocks the same pair when already active, in either direction', () => {
    expect(run({challengesData: [challenge([1], [2])]}).reason).toMatch(/already have an active challenge/);
    expect(run({challengesData: [challenge([2], [1])]}).reason).toMatch(/already have an active challenge/);
  });

  it.each(['pending', 'accepted', 'scheduled', 'Pending', 'SCHEDULED'])('treats %s as active', status => {
    expect(run({challengesData: [challenge([1], [2], {status})]}).valid).toBe(false);
  });

  it.each(['denied', 'completed', 'forfeited', 'cancelled'])('does not treat %s as active', status => {
    expect(run({challengesData: [challenge([1], [2], {status})]}).valid).toBe(true);
  });

  it('does not crash on null or missing status', () => {
    expect(run({challengesData: [challenge([1], [2], {status: null})]}).valid).toBe(true);
    expect(run({challengesData: [{teams: []}]}).valid).toBe(true);
  });

  it('matches doubles teams regardless of team order', () => {
    const reversed = {
      status: 'accepted',
      challengerTeamId: 11,
      teams: [team(10, 3, 4), team(11, 1, 2)],
    };
    const result = run({challengerUserIds: [2, 1], challengedUserIds: [4, 3], challengesData: [reversed]});
    expect(result.valid).toBe(false);
  });

  it('accepts both {data: []} and plain array shapes', () => {
    expect(run({challengesData: {data: [challenge([1], [2])]}}).valid).toBe(false);
    expect(run({challengesData: {data: 'nope'}}).valid).toBe(true);
    expect(run({challengesData: null}).valid).toBe(true);
  });

  it('reads the challenger/opponent shape', () => {
    const item = {status: 'pending', challenger: {userId: 1}, opponent: {userId: 2}};
    expect(run({challengesData: [item]}).valid).toBe(false);
  });
});

describe('maxActiveChallenges', () => {
  const active = [challenge([1], [9])];

  it('blocks at the limit with singular and plural messages', () => {
    expect(run({eventData: {maxActiveChallenges: 1}, challengesData: active}).reason).toBe(
      'This challenger already has 1 active challenge.',
    );
    const two = [challenge([1], [8]), challenge([1], [9])];
    expect(run({eventData: {maxActiveChallenges: 2}, challengesData: two}).reason).toBe(
      'This challenger already has 2 active challenges.',
    );
  });

  it('allows below the limit', () => {
    expect(run({eventData: {maxActiveChallenges: 2}, challengesData: active}).valid).toBe(true);
  });

  it.each([0, null, 'abc', undefined])('treats %p as no limit', value => {
    expect(run({eventData: {maxActiveChallenges: value}, challengesData: active}).valid).toBe(true);
  });

  it('counts only challenges started by the challenger', () => {
    const received = [challenge([9], [1])];
    expect(run({eventData: {maxActiveChallenges: 1}, challengesData: received}).valid).toBe(true);
  });
});

describe('rank rules', () => {
  it('blocks equal ranks', () => {
    const scoreboard = [{userIds: [1], position: 3}, {userIds: [2], position: 3}];
    expect(run({scoreboard}).reason).toMatch(/same rank/);
  });

  it('enforces challengeUpRanks at the boundary', () => {
    const scoreboard = board(3, 4, 1, 2);
    const eventData = (n: number) => ({challengeUpRanks: n});
    const input = {challengerUserIds: [1], challengedUserIds: [3], scoreboard};
    expect(run({...input, eventData: eventData(2)}).valid).toBe(true);
    expect(run({...input, eventData: eventData(1)}).reason).toBe('Players can only challenge 1 rank above them.');
    expect(run({...input, eventData: eventData(0)}).valid).toBe(true);
  });

  it('enforces challengeDownSpots at the boundary', () => {
    const scoreboard = board(1, 2, 3, 4, 5);
    const input = {challengerUserIds: [1], challengedUserIds: [4], scoreboard};
    expect(run({...input, eventData: {challengeDownSpots: 3}}).valid).toBe(true);
    expect(run({...input, eventData: {challengeDownSpots: 2}}).reason).toBe(
      'Players can only challenge down 2 spots.',
    );
    expect(run({...input, eventData: {challengeDownSpots: 1}}).reason).toBe(
      'Players can only challenge down 1 spot.',
    );
  });

  it('is unlimited when limits are null', () => {
    const scoreboard = board(1, 2, 3, 4, 5, 6);
    expect(run({challengerUserIds: [6], challengedUserIds: [1], scoreboard}).valid).toBe(true);
    expect(run({challengerUserIds: [1], challengedUserIds: [6], scoreboard}).valid).toBe(true);
  });

  it('skips rank rules when either side is unranked', () => {
    const scoreboard = board(1, 2);
    const eventData = {challengeUpRanks: 1, challengeDownSpots: 1};
    expect(run({challengerUserIds: [1], challengedUserIds: [99], scoreboard, eventData}).valid).toBe(true);
    expect(run({scoreboard: undefined, eventData}).valid).toBe(true);
  });

  it('handles doubles team ranks', () => {
    const scoreboard = board([1, 2], [3, 4], [5, 6]);
    const eventData = {challengeDownSpots: 1};
    expect(
      run({challengerUserIds: [2, 1], challengedUserIds: [6, 5], scoreboard, eventData}).valid,
    ).toBe(false);
    expect(
      run({challengerUserIds: [2, 1], challengedUserIds: [4, 3], scoreboard, eventData}).valid,
    ).toBe(true);
  });
});

describe('challengeWindowDays cooldown', () => {
  const past = (extra: Record<string, any> = {}) =>
    challenge([1], [2], {status: 'completed', createdAt: '2026-10-18 12:00:00', ...extra});

  it('blocks inside the window', () => {
    const result = run({eventData: {challengeWindowDays: 7}, challengesData: [past()]});
    expect(result.reason).toBe('Players must wait 7 days before re-challenging the same person.');
  });

  it('allows exactly at the window boundary and after it', () => {
    expect(run({eventData: {challengeWindowDays: 3}, challengesData: [past()]}).valid).toBe(true);
    expect(run({eventData: {challengeWindowDays: 2}, challengesData: [past()]}).valid).toBe(true);
  });

  it('uses a singular day message', () => {
    const recent = past({createdAt: '2026-10-21 06:00:00'});
    expect(run({eventData: {challengeWindowDays: 1}, challengesData: [recent]}).reason).toMatch(/wait 1 day before/);
  });

  it.each([0, -2, null])('is off for %p', value => {
    expect(run({eventData: {challengeWindowDays: value}, challengesData: [past()]}).valid).toBe(true);
  });

  it('counts a denied challenge as past', () => {
    const denied = past({status: 'denied'});
    expect(run({eventData: {challengeWindowDays: 7}, challengesData: [denied]}).valid).toBe(false);
  });

  it('ignores past challenges against other opponents', () => {
    const other = challenge([1], [9], {status: 'completed', createdAt: '2026-10-20 12:00:00'});
    expect(run({eventData: {challengeWindowDays: 7}, challengesData: [other]}).valid).toBe(true);
  });

  it('reads match history rows', () => {
    const history = [
      {status: 'completed', challenger: {userId: 2}, opponent: {userId: 1}, completedAt: '2026-10-20 10:00:00'},
    ];
    expect(run({eventData: {challengeWindowDays: 7}, matchHistoryData: {data: history}}).valid).toBe(false);
  });

  it('prefers completedAt over createdAt', () => {
    const item = past({createdAt: '2026-01-01 00:00:00', completedAt: '2026-10-20 10:00:00'});
    expect(run({eventData: {challengeWindowDays: 7}, challengesData: [item]}).valid).toBe(false);
  });

  it('parses unix seconds and milliseconds', () => {
    const ms = new Date(2026, 9, 20, 10).getTime();
    expect(run({eventData: {challengeWindowDays: 7}, challengesData: [past({createdAt: ms})]}).valid).toBe(false);
    expect(
      run({eventData: {challengeWindowDays: 7}, challengesData: [past({createdAt: Math.floor(ms / 1000)})]}).valid,
    ).toBe(false);
  });

  it('skips cooldown when the date is missing or invalid', () => {
    const noDate = past({createdAt: undefined});
    const badDate = past({createdAt: 'not-a-date'});
    expect(run({eventData: {challengeWindowDays: 7}, challengesData: [noDate, badDate]}).valid).toBe(true);
  });
});

describe('challengesPerPeriod', () => {
  const started = (createdAt: string, extra: Record<string, any> = {}) =>
    challenge([1], [9], {status: 'completed', createdAt, ...extra});
  const weekly = {challengesPerPeriod: 1};

  it('blocks at the limit within the week', () => {
    const result = run({eventData: weekly, challengesData: [started('2026-10-20 10:00:00')]});
    expect(result.reason).toBe('This challenger has already started 1 challenge this week.');
  });

  it('allows below the limit and with no limit', () => {
    expect(run({eventData: {challengesPerPeriod: 2}, challengesData: [started('2026-10-20 10:00:00')]}).valid).toBe(true);
    expect(run({eventData: {challengesPerPeriod: 0}, challengesData: [started('2026-10-20 10:00:00')]}).valid).toBe(true);
  });

  it('uses Monday as the week start', () => {
    const sunday = new Date(2026, 9, 25, 12);
    const beforeMonday = started('2026-10-18 23:59:00');
    const onMonday = started('2026-10-19 00:00:00');
    expect(run({now: sunday, eventData: weekly, challengesData: [beforeMonday]}).valid).toBe(true);
    expect(run({now: sunday, eventData: weekly, challengesData: [onMonday]}).valid).toBe(false);
  });

  it('uses the first of the month for month periods', () => {
    const monthly = {challengesPerPeriod: 1, challengePeriod: 'month'};
    const early = started('2026-10-02 10:00:00');
    expect(run({eventData: monthly, challengesData: [early]}).reason).toMatch(/this month\.$/);
    expect(run({eventData: weekly, challengesData: [early]}).valid).toBe(true);
    expect(run({eventData: monthly, challengesData: [started('2026-09-30 23:00:00')]}).valid).toBe(true);
  });

  it('does not count denied, future or other challengers', () => {
    expect(run({eventData: weekly, challengesData: [started('2026-10-20 10:00:00', {status: 'denied'})]}).valid).toBe(true);
    expect(run({eventData: weekly, challengesData: [started('2026-10-22 10:00:00')]}).valid).toBe(true);
    const received = challenge([9], [1], {status: 'completed', createdAt: '2026-10-20 10:00:00'});
    expect(run({eventData: weekly, challengesData: [received]}).valid).toBe(true);
  });

  it('counts cancelled and accepted challenges', () => {
    const cancelled = started('2026-10-20 10:00:00', {status: 'cancelled'});
    expect(run({eventData: weekly, challengesData: [cancelled]}).valid).toBe(false);
  });

  it('dates by updatedAt before createdAt', () => {
    const item = started('2026-09-01 10:00:00', {updatedAt: '2026-10-20 10:00:00'});
    expect(run({eventData: weekly, challengesData: [item]}).valid).toBe(false);
  });
});

describe('rule ordering', () => {
  it('reports the active-pair error before later rules', () => {
    const result = run({
      eventData: {maxActiveChallenges: 1, challengesPerPeriod: 1},
      challengesData: [challenge([1], [2])],
    });
    expect(result.reason).toMatch(/already have an active challenge/);
  });

  it('reports rank errors before cooldown errors', () => {
    const scoreboard = board(1, 2, 3, 4);
    const history = [challenge([1], [4], {status: 'completed', createdAt: '2026-10-20 10:00:00'})];
    const result = run({
      challengerUserIds: [1],
      challengedUserIds: [4],
      scoreboard,
      eventData: {challengeDownSpots: 1, challengeWindowDays: 30},
      challengesData: history,
    });
    expect(result.reason).toMatch(/challenge down/);
  });
});

describe('getRankForUsers', () => {
  it('finds singles and doubles ranks irrespective of id order', () => {
    const scoreboard = board(5, [1, 2], 9);
    expect(getRankForUsers(scoreboard, [5])).toBe(1);
    expect(getRankForUsers(scoreboard, [2, 1])).toBe(2);
  });

  it('returns null for unknown users and empty scoreboards', () => {
    expect(getRankForUsers(board(1), [7])).toBeNull();
    expect(getRankForUsers([], [1])).toBeNull();
    expect(getRankForUsers(undefined, [1])).toBeNull();
  });

  it('falls back from position to rank to row index', () => {
    expect(getRankForUsers([{userIds: [1], rank: 4}], [1])).toBe(4);
    expect(getRankForUsers([{userId: 3}, {userId: 4}], [4])).toBe(2);
    expect(getRankForUsers([{userId: 3, partnerUserId: 4}], [4, 3])).toBe(1);
    expect(getRankForUsers({data: [{userIds: [1], position: 7}]}, [1])).toBe(7);
  });
});

describe('isChallengeAcceptExpired', () => {
  const created = {createdAt: '2026-10-10 12:00:00'};

  it('is false before and exactly at the deadline, true after', () => {
    expect(isChallengeAcceptExpired(created, 5, new Date(2026, 9, 14, 12))).toBe(false);
    expect(isChallengeAcceptExpired(created, 5, new Date(2026, 9, 15, 12, 0, 0))).toBe(false);
    expect(isChallengeAcceptExpired(created, 5, new Date(2026, 9, 15, 12, 0, 1))).toBe(true);
  });

  it.each([null, 0, -1, undefined, NaN])('is false for deadline %p', days => {
    expect(isChallengeAcceptExpired(created, days as any, NOW)).toBe(false);
  });

  it('is false when createdAt is missing or invalid', () => {
    expect(isChallengeAcceptExpired({}, 5, NOW)).toBe(false);
    expect(isChallengeAcceptExpired({createdAt: 'garbage'}, 5, NOW)).toBe(false);
    expect(isChallengeAcceptExpired(null, 5, NOW)).toBe(false);
  });

  it('parses unix seconds and milliseconds', () => {
    const ms = new Date(2026, 9, 10, 12).getTime();
    expect(isChallengeAcceptExpired({createdAt: ms}, 5, NOW)).toBe(true);
    expect(isChallengeAcceptExpired({createdAt: Math.floor(ms / 1000)}, 5, NOW)).toBe(true);
    expect(isChallengeAcceptExpired({createdAt: ms}, 30, NOW)).toBe(false);
  });

  it('rolls over month and year ends', () => {
    const yearEnd = {createdAt: '2026-12-30 12:00:00'};
    expect(isChallengeAcceptExpired(yearEnd, 3, new Date(2027, 0, 1, 12))).toBe(false);
    expect(isChallengeAcceptExpired(yearEnd, 3, new Date(2027, 0, 3, 12))).toBe(true);
  });

  it('handles leap day', () => {
    const leap = {createdAt: '2028-02-27 12:00:00'};
    expect(isChallengeAcceptExpired(leap, 2, new Date(2028, 1, 29, 11))).toBe(false);
    expect(isChallengeAcceptExpired(leap, 2, new Date(2028, 2, 1, 12))).toBe(true);
  });
});
