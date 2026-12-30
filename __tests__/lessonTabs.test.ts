/** Member "Lessons" tab: Upcoming / Past split + counts for every lesson type, and the Requested (waitlist) feed. */
import moment from 'moment';
import {
  buildMemberLessonTabParams,
  isPastReservation,
  isUpcomingReservation,
  normalizeLessonWaitlistHistory,
  splitMemberLessons,
} from '../src/screens/home/lessonTabUtils';

const NOW = new Date('2026-10-14T12:00:00Z').getTime();
const at = (min: number) => moment(NOW).add(min, 'minutes').toISOString();
const CANCELLED = -1;
const ACTIVE = [0, 1, 2, 3];

type LessonKind = 'private' | 'semi-private' | 'group' | 'clinic' | 'custom-type' | 'no-instructor' | 'multi-court';
const KINDS: Record<LessonKind, any> = {
  private: {lessonTypeId: null, users: [{userId: 1}], instructorId: 50},
  'semi-private': {lessonTypeId: null, users: [{userId: 1}, {userId: 2}], instructorId: 50},
  group: {lessonTypeId: null, users: [{userId: 1}, {userId: 2}, {userId: 3}, {userId: 4}], instructorId: 50},
  clinic: {lessonTypeId: 7, users: Array.from({length: 8}, (_, i) => ({userId: i + 1})), instructorId: 51},
  'custom-type': {lessonTypeId: 99, users: [{userId: 1}], instructorId: 52},
  'no-instructor': {lessonTypeId: null, users: [{userId: 1}], instructorId: null},
  'multi-court': {lessonTypeId: null, users: [{userId: 1}, {userId: 2}], instructorId: 50, resourceIds: [1, 2]},
};
const KIND_NAMES = Object.keys(KINDS) as LessonKind[];

let seq = 0;
const lesson = (kind: LessonKind, status: number, endOffsetMin: number, extra: any = {}) => ({
  id: ++seq,
  kind,
  status,
  startTime: at(endOffsetMin - 60),
  endTime: at(endOffsetMin),
  ...KINDS[kind],
  ...extra,
});
const res = (rows: any[], userInfo: any[] = []) => ({data: rows, config: {userInfo}});
const split = (up: any[], past: any[], tab: 'upcoming' | 'past', upInfo: any[] = [], pastInfo: any[] = []) =>
  splitMemberLessons(res(up, upInfo), res(past, pastInfo), tab, NOW);

describe.each(KIND_NAMES)('%s lesson', kind => {
  test.each(ACTIVE)('active status %i ending in the future is only in Upcoming', status => {
    const l = lesson(kind, status, 120);
    expect(split([l], [], 'upcoming')!.data).toEqual([l]);
    expect(split([l], [], 'past')!.data).toEqual([]);
  });

  test.each(ACTIVE)('active status %i that already ended is only in Past', status => {
    const l = lesson(kind, status, -120);
    expect(split([], [l], 'past')!.data).toEqual([l]);
    expect(split([], [l], 'upcoming')!.data).toEqual([]);
  });

  test('cancelled lesson ending in the future moves from Upcoming to Past', () => {
    const l = lesson(kind, CANCELLED, 60 * 24 * 3);
    expect(split([l], [], 'upcoming')!.data).toEqual([]);
    expect(split([l], [], 'past')!.data).toEqual([l]);
  });

  test('cancelled lesson that is in progress is in Past', () => {
    const l = lesson(kind, CANCELLED, 30);
    expect(split([l], [], 'upcoming')!.data).toEqual([]);
    expect(split([l], [], 'past')!.data).toEqual([l]);
  });

  test('cancelled lesson that already ended stays in Past once', () => {
    const l = lesson(kind, CANCELLED, -300);
    expect(split([], [l], 'past')!.data).toEqual([l]);
    expect(split([], [l], 'upcoming')!.data).toEqual([]);
  });

  test('lesson ending exactly now is still Upcoming, one minute ago is Past', () => {
    const edge = lesson(kind, 1, 0);
    const ended = lesson(kind, 1, -1);
    expect(split([edge], [], 'upcoming')!.data).toEqual([edge]);
    expect(isPastReservation(ended, NOW)).toBe(true);
    expect(split([], [ended], 'past')!.data).toEqual([ended]);
  });
});

describe('mixed list of every lesson type', () => {
  const upcomingRows = [
    ...KIND_NAMES.map(k => lesson(k, 1, 60 + seq)),
    ...KIND_NAMES.map(k => lesson(k, CANCELLED, 600 + seq)),
  ];
  const pastRows = [
    ...KIND_NAMES.map(k => lesson(k, 3, -60 - seq)),
    ...KIND_NAMES.map(k => lesson(k, CANCELLED, -600 - seq)),
  ];

  test('Upcoming shows only non-cancelled future lessons of every type', () => {
    const {data} = split(upcomingRows, pastRows, 'upcoming')!;
    expect(data).toHaveLength(KIND_NAMES.length);
    expect(data.every((l: any) => l.status !== CANCELLED)).toBe(true);
    expect(new Set(data.map((l: any) => l.kind))).toEqual(new Set(KIND_NAMES));
  });

  test('Past shows every cancelled lesson plus every ended lesson, of every type', () => {
    const {data} = split(upcomingRows, pastRows, 'past')!;
    expect(data).toHaveLength(KIND_NAMES.length * 3);
    expect(new Set(data.map((l: any) => l.kind))).toEqual(new Set(KIND_NAMES));
  });

  test('every lesson lands in exactly one tab and the counts add up', () => {
    const up = split(upcomingRows, pastRows, 'upcoming')!.data;
    const past = split(upcomingRows, pastRows, 'past')!.data;
    const ids = [...up, ...past].map((l: any) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(up.length + past.length).toBe(upcomingRows.length + pastRows.length);
  });

  test('cancelled-ahead lessons come first in Past, latest end time first, before server-ordered past rows', () => {
    const c1 = lesson('private', CANCELLED, 100);
    const c2 = lesson('group', CANCELLED, 500);
    const p1 = lesson('private', 1, -10);
    const p2 = lesson('private', 1, -20);
    const {data} = split([c1, c2], [p1, p2], 'past')!;
    expect(data.map((l: any) => l.id)).toEqual([c2.id, c1.id, p1.id, p2.id]);
  });
});

describe('Past tab ordering: latest on top', () => {
  const startOf = (l: any) => moment(l.startTime).valueOf();
  const isDesc = (rows: any[]) => rows.every((r, i) => i === 0 || startOf(rows[i - 1]) >= startOf(r));

  test('server rows in any order come out newest first', () => {
    const rows = [-500, -10, -3000, -200, -60 * 24 * 40].map(m => lesson('private', 3, m));
    const {data} = split([], rows, 'past')!;
    expect(isDesc(data)).toBe(true);
    expect(data[0].id).toBe(rows[1].id);
  });

  test('a cancelled lesson from today lands above older no-shows', () => {
    const older = [-60 * 24 * 40, -60 * 24 * 45].map(m => lesson('private', 3, m));
    const cancelledToday = lesson('private', CANCELLED, 400);
    const {data} = split([cancelledToday], older, 'past')!;
    expect(data[0].id).toBe(cancelledToday.id);
    expect(isDesc(data)).toBe(true);
  });

  test('mixed lesson types and statuses stay strictly newest first', () => {
    const rows = KIND_NAMES.flatMap((k, i) => [lesson(k, 3, -100 * (i + 1) * 7), lesson(k, CANCELLED, -50 * (i + 1) * 3)]);
    const {data} = split([lesson('private', CANCELLED, 90), lesson('group', CANCELLED, 9000)], rows.reverse(), 'past')!;
    expect(isDesc(data)).toBe(true);
    expect(data).toHaveLength(rows.length + 2);
  });

  test('equal start times keep their original relative order', () => {
    const a = lesson('private', 3, -100, {startTime: at(-160)});
    const b = lesson('group', 3, -100, {startTime: at(-160)});
    const c = lesson('clinic', 3, -100, {startTime: at(-160)});
    expect(split([], [a, b, c], 'past')!.data.map((l: any) => l.id)).toEqual([a.id, b.id, c.id]);
  });

  test('rows missing start time fall back to end time, and rows with neither go last', () => {
    const noStart = {id: 8001, status: 3, endTime: at(-30)};
    const noTimes = {id: 8002, status: 3};
    const dated = lesson('private', 3, -500);
    expect(split([], [noTimes, dated, noStart], 'past')!.data.map((l: any) => l.id)).toEqual([noStart.id, dated.id, noTimes.id]);
  });

  test('Upcoming order is left exactly as the server sent it', () => {
    const rows = [lesson('private', 1, 500), lesson('private', 1, 60), lesson('private', 1, 900)];
    expect(split(rows, [], 'upcoming')!.data.map((l: any) => l.id)).toEqual(rows.map(l => l.id));
  });
});

describe('data shape and robustness', () => {
  test('returns undefined while the relevant query has not loaded', () => {
    expect(splitMemberLessons(undefined, res([]), 'upcoming', NOW)).toBeUndefined();
    expect(splitMemberLessons(res([]), undefined, 'past', NOW)).toBeUndefined();
  });

  test('Past still works when the Upcoming query has not loaded yet', () => {
    const p = lesson('private', 1, -60);
    expect(splitMemberLessons(undefined, res([p]), 'past', NOW)!.data).toEqual([p]);
  });

  test('Upcoming works when the Past query has not loaded yet', () => {
    const u = lesson('private', 1, 60);
    expect(splitMemberLessons(res([u]), undefined, 'upcoming', NOW)!.data).toEqual([u]);
  });

  test('empty results give empty tabs', () => {
    expect(split([], [], 'upcoming')!.data).toEqual([]);
    expect(split([], [], 'past')!.data).toEqual([]);
  });

  test('a lesson returned by both queries is listed once', () => {
    const c = lesson('private', CANCELLED, 60);
    expect(split([c], [c], 'past')!.data).toEqual([c]);
  });

  test('rows without an id are never dropped by de-duplication', () => {
    const a = {status: CANCELLED, endTime: at(10)};
    const b = {status: CANCELLED, endTime: at(20)};
    expect(split([a, b], [], 'past')!.data).toHaveLength(2);
  });

  test('Past merges user infos from both queries without duplicates so avatars resolve', () => {
    const c = lesson('private', CANCELLED, 60);
    const p = lesson('group', 1, -60);
    const out = split([c], [p], 'past', [{id: 1, firstName: 'A'}, {id: 2, firstName: 'B'}], [{id: 2, firstName: 'B'}, {id: 3, firstName: 'C'}])!;
    expect(out.config.userInfo.map((u: any) => u.id).sort()).toEqual([1, 2, 3]);
  });

  test('Upcoming keeps the upcoming query config untouched', () => {
    const u = lesson('private', 1, 60);
    const out = split([u], [], 'upcoming', [{id: 1}])!;
    expect(out.config.userInfo).toEqual([{id: 1}]);
  });

  test('does not mutate the query results', () => {
    const c = lesson('private', CANCELLED, 60);
    const up = res([c, lesson('private', 1, 30)]);
    const snapshot = JSON.stringify(up);
    splitMemberLessons(up, res([]), 'past', NOW);
    splitMemberLessons(up, res([]), 'upcoming', NOW);
    expect(JSON.stringify(up)).toBe(snapshot);
  });

  test('defaults to the current time when now is omitted', () => {
    const future = lesson('private', 1, 0, {endTime: moment().add(1, 'day').toISOString()});
    const cancelled = lesson('private', CANCELLED, 0, {endTime: moment().add(1, 'day').toISOString()});
    expect(splitMemberLessons(res([future, cancelled]), res([]), 'upcoming')!.data).toEqual([future]);
    expect(splitMemberLessons(res([future, cancelled]), res([]), 'past')!.data).toEqual([cancelled]);
  });

  test('cancelled lesson with a missing end time is in Past, not Upcoming', () => {
    const c = {id: 9000, status: CANCELLED};
    expect(isUpcomingReservation(c, NOW)).toBe(false);
    expect(split([c], [], 'past')!.data).toEqual([c]);
    expect(split([c], [], 'upcoming')!.data).toEqual([]);
  });
});

describe('Requested tab data (lesson waitlist history)', () => {
  const entry = (extra: any = {}) => ({id: ++seq, facilityId: 1, status: 'PENDING', mode: 'AUTOBOOK', ...extra});

  test('accepts { data: [] }, a bare array, and empty/invalid responses', () => {
    expect(normalizeLessonWaitlistHistory({data: [entry()]})).toHaveLength(1);
    expect(normalizeLessonWaitlistHistory([entry(), entry()])).toHaveLength(2);
    expect(normalizeLessonWaitlistHistory(null)).toEqual([]);
    expect(normalizeLessonWaitlistHistory(undefined)).toEqual([]);
    expect(normalizeLessonWaitlistHistory({data: 'oops'})).toEqual([]);
    expect(normalizeLessonWaitlistHistory({})).toEqual([]);
  });

  test('only entries for the current club are kept', () => {
    const rows = [entry({facilityId: 1}), entry({facilityId: 2}), entry({facilityId: '1'}), entry({facilityId: null})];
    expect(normalizeLessonWaitlistHistory({data: rows}, 1)).toHaveLength(2);
    expect(normalizeLessonWaitlistHistory({data: rows}, 2)).toHaveLength(1);
  });

  test('without a club id nothing is filtered out', () => {
    const rows = [entry({facilityId: 1}), entry({facilityId: 2})];
    expect(normalizeLessonWaitlistHistory({data: rows})).toHaveLength(2);
    expect(normalizeLessonWaitlistHistory({data: rows}, null as any)).toHaveLength(2);
  });

  test('history is kept for every status so cancelled/booked/expired requests still show', () => {
    const statuses = ['PENDING', 'CLAIM_OFFERED', 'FULFILLED', 'CANCELLED', 'WAITING', 'OFFERED', 'CLAIMED', 'EXPIRED', 'CANCELED'];
    const rows = statuses.map(status => entry({status}));
    expect(normalizeLessonWaitlistHistory({data: rows}, 1).map((r: any) => r.status)).toEqual(statuses);
  });

  test('a cancelled booking never removes its request from the Requested tab', () => {
    const booked = entry({status: 'FULFILLED'});
    expect(normalizeLessonWaitlistHistory({data: [booked]}, 1)).toEqual([booked]);
  });
});

describe('member lesson tab query params', () => {
  const base = {
    p: 0,
    t: 50,
    sb: 'res.facilityId',
    so: 'eq',
    s: 1,
    sb4: 'reserve.userId',
    so4: 'eq',
    s4: 9,
    sb5: 'reserve.status',
    so5: 'ne',
    s5: 0,
    sb8: 'reserve.status',
    so8: 'ne',
    s8: -1,
    lessonsOnly: 1,
    ob: 'reserve.startTime',
    o: 'd',
  };

  test('Past asks the backend for past=1 so cancelled lessons come back', () => {
    expect(buildMemberLessonTabParams(base, 'past').past).toBe(1);
  });

  test('Past drops the "status != cancelled" exclusion that hid cancelled lessons', () => {
    const p: any = buildMemberLessonTabParams(base, 'past');
    expect(p.sb8).toBeUndefined();
    expect(p.so8).toBeUndefined();
    expect(p.s8).toBeUndefined();
  });

  test('Past does not use a client end-time filter that would hide a cancelled future lesson', () => {
    const p: any = buildMemberLessonTabParams(base, 'past');
    expect(p.sb9).toBeUndefined();
    expect(p.s9).toBeUndefined();
  });

  test('Past keeps every other filter (club, own user, lessons only, paging, order)', () => {
    const {sb8, so8, s8, ...expected} = base;
    expect(buildMemberLessonTabParams(base, 'past')).toEqual({...expected, past: 1});
  });

  test('Upcoming is unchanged and does not request past', () => {
    const u: any = buildMemberLessonTabParams(base, 'upcoming');
    expect(u).toEqual(base);
    expect(u.past).toBeUndefined();
    expect(u.sb8).toBe('reserve.status');
  });

  test('does not mutate the shared base params', () => {
    const snapshot = JSON.stringify(base);
    buildMemberLessonTabParams(base, 'past');
    buildMemberLessonTabParams(base, 'upcoming');
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  test('works when the base has no status exclusion at all', () => {
    const {sb8, so8, s8, ...noExclusion} = base;
    expect(buildMemberLessonTabParams(noExclusion, 'past')).toEqual({...noExclusion, past: 1});
  });
});
