import {
  buildInstructorLessonParams,
  buildMemberLessonTabParams,
  splitMemberLessons,
} from '../src/screens/home/lessonTabUtils';

jest.mock('@reduxjs/toolkit/query/react', () => ({
  fetchBaseQuery: (cfg: any) => {
    (global as any).__baseQueryCfg = cfg;
    return jest.fn();
  },
  createApi: (cfg: any) => {
    const builder = {query: (def: any) => def, mutation: (def: any) => def};
    return {endpoints: cfg.endpoints(builder)};
  },
}));
jest.mock('../src/services/V1/axios', () => ({BASE_URL: 'http://x'}));

import {apiSlice} from '../src/services/V1/apiSlice';

const base = {
  p: 0,
  t: 50,
  sb: 'res.facilityId',
  s: 1,
  sb4: 'reserve.userId',
  so4: 'eq',
  s4: 99,
  sb5: 'reserve.status',
  so5: 'ne',
  s5: 0,
  sb7: 'reserve.type',
  so7: 'eq',
  s7: 1,
  sb8: 'reserve.status',
  so8: 'ne',
  s8: -1,
  lessonsOnly: 1,
  o: 'd',
};

describe('buildInstructorLessonParams', () => {
  it('drops owner/type filters and flags my-reservations', () => {
    const out: any = buildInstructorLessonParams(base);
    expect(out.sb4).toBeUndefined();
    expect(out.so4).toBeUndefined();
    expect(out.s4).toBeUndefined();
    expect(out.sb7).toBeUndefined();
    expect(out.s7).toBeUndefined();
    expect(out.myReservations).toBe(1);
  });

  it('keeps every other filter and does not mutate input', () => {
    const copy = {...base};
    const out: any = buildInstructorLessonParams(base);
    expect(base).toEqual(copy);
    expect(out).toMatchObject({lessonsOnly: 1, sb5: 'reserve.status', s5: 0, t: 50, s: 1});
  });

  it('past tab keeps past=1 and drops the cancelled exclusion', () => {
    const out: any = buildMemberLessonTabParams(buildInstructorLessonParams(base), 'past');
    expect(out.past).toBe(1);
    expect(out.sb8).toBeUndefined();
    expect(out.myReservations).toBe(1);
    expect(out.sb4).toBeUndefined();
  });

  it('upcoming tab keeps params as-is', () => {
    const out: any = buildMemberLessonTabParams(buildInstructorLessonParams(base), 'upcoming');
    expect(out.past).toBeUndefined();
    expect(out.sb8).toBe('reserve.status');
  });

  it('works without owner filters present', () => {
    const out: any = buildInstructorLessonParams({lessonsOnly: 1});
    expect(out).toEqual({lessonsOnly: 1, myReservations: 1, ob: 'reserve.createdAt', o: 'd'});
  });
});

describe('apiSlice reservation endpoints', () => {
  const run = (endpoint: string, arg: any) => (apiSlice as any).endpoints[endpoint].query(arg);

  it('instructor lessons hit my-reservations without leaking the flag', () => {
    const call = run('getReservations', {a: 1, myReservations: 1});
    expect(call.url).toBe('reservation/my-reservations');
    expect(call.params).toEqual({a: 1});
  });

  it('instructor counts hit my-reservations/count', () => {
    const call = run('getReservationTimelineCount', {a: 1, myReservations: 1});
    expect(call.url).toBe('reservation/my-reservations/count');
    expect(call.params).toEqual({a: 1});
  });

  it('existing routes unchanged', () => {
    expect((run('getReservations', {a: 2})).url).toBe('reservation');
    expect((run('getReservations', {a: 3, tab: 'upcoming'})).url).toBe('reservation/timeline');
    const c = run('getReservationTimelineCount', {a: 4, tab: 'past'});
    expect(c.url).toBe('reservation/timeline/count');
    expect(c.params).toEqual({a: 4, tab: 'past'});
  });
});

describe('instructor lesson ordering', () => {
  const now = new Date('2026-10-16T10:00:00').getTime();
  const row = (id: number, start: string, end: string, status = 1) => ({id, startTime: start, endTime: end, status});

  it('past tab lists the most recent lesson first', () => {
    const past = {data: [row(1, '2026-10-01T10:00', '2026-10-01T11:00'), row(2, '2026-10-10T10:00', '2026-10-10T11:00')]};
    const out: any = splitMemberLessons({data: []}, past, 'past', now);
    expect(out.data.map((r: any) => r.id)).toEqual([2, 1]);
  });

  it('cancelled future lesson moves to past and is not in upcoming', () => {
    const up = {data: [row(3, '2026-10-20T10:00', '2026-10-20T11:00', -1), row(4, '2026-10-21T10:00', '2026-10-21T11:00')]};
    expect((splitMemberLessons(up, {data: []}, 'upcoming', now) as any).data.map((r: any) => r.id)).toEqual([4]);
    expect((splitMemberLessons(up, {data: []}, 'past', now) as any).data.map((r: any) => r.id)).toEqual([3]);
  });
});

describe('instructor newest-created-first ordering', () => {
  const now = new Date('2026-10-16T10:00:00').getTime();
  const row = (id: number, start: string, end: string, extra: any = {}) => ({id, startTime: start, endTime: end, status: 1, ...extra});
  const ids = (r: any) => r.data.map((x: any) => x.id);

  it('server order is createdAt desc', () => {
    const out: any = buildInstructorLessonParams({o: 'a', ob: 'reserve.startTime'});
    expect(out.ob).toBe('reserve.createdAt');
    expect(out.o).toBe('d');
  });

  it('upcoming: newest created first regardless of start date', () => {
    const up = {data: [
      row(1, '2026-10-20T10:00', '2026-10-20T11:00', {createdAt: '2026-10-01T00:00:00Z'}),
      row(3, '2026-12-20T10:00', '2026-12-20T11:00', {createdAt: '2026-10-15T00:00:00Z'}),
      row(2, '2026-10-25T10:00', '2026-10-25T11:00', {createdAt: '2026-10-10T00:00:00Z'}),
    ]};
    expect(ids(splitMemberLessons(up, {data: []}, 'upcoming', now, 'created'))).toEqual([3, 2, 1]);
  });

  it('past: newest created first, cancelled-ahead included', () => {
    const up = {data: [row(9, '2026-10-30T10:00', '2026-10-30T11:00', {status: -1, createdAt: '2026-10-16T00:00:00Z'})]};
    const past = {data: [
      row(5, '2026-10-12T10:00', '2026-10-12T11:00', {createdAt: '2026-09-01T00:00:00Z'}),
      row(6, '2026-09-12T10:00', '2026-09-12T11:00', {createdAt: '2026-10-05T00:00:00Z'}),
    ]};
    expect(ids(splitMemberLessons(up, past, 'past', now, 'created'))).toEqual([9, 6, 5]);
  });

  it('falls back to id when createdAt missing; stable on ties', () => {
    const up = {data: [row(10, '2026-10-20T10:00', '2026-10-20T11:00'), row(12, '2026-10-21T10:00', '2026-10-21T11:00'), row(11, '2026-10-22T10:00', '2026-10-22T11:00')]};
    expect(ids(splitMemberLessons(up, {data: []}, 'upcoming', now, 'created'))).toEqual([12, 11, 10]);
  });

  it('dedupes by id', () => {
    const up = {data: [row(1, '2026-10-20T10:00', '2026-10-20T11:00'), row(1, '2026-10-20T10:00', '2026-10-20T11:00')]};
    expect(ids(splitMemberLessons(up, {data: []}, 'upcoming', now, 'created'))).toEqual([1]);
  });

  it('default (member) order is untouched', () => {
    const up = {data: [row(2, '2026-10-25T10:00', '2026-10-25T11:00'), row(1, '2026-10-20T10:00', '2026-10-20T11:00')]};
    expect(ids(splitMemberLessons(up, {data: []}, 'upcoming', now))).toEqual([2, 1]);
    const past = {data: [row(1, '2026-10-01T10:00', '2026-10-01T11:00'), row(2, '2026-10-10T10:00', '2026-10-10T11:00')]};
    expect(ids(splitMemberLessons({data: []}, past, 'past', now))).toEqual([2, 1]);
  });

  it('undefined responses pass through', () => {
    expect(splitMemberLessons(undefined, undefined, 'upcoming', now, 'created')).toBeUndefined();
  });
});

describe('apiSlice headers', () => {
  const headersFor = (userReducer: any) => {
    const h = new Headers();
    (global as any).__baseQueryCfg.prepareHeaders(h, {
      getState: () => ({clubReducer: {clubInfo: {id: 7}}, userReducer}),
    });
    return h;
  };

  it('forwards impersonate and act-as when authenticated', () => {
    const h = headersFor({token: {id_token: 't'}, impersonate: 'a@b.c', actAs: 'x@y.z'});
    expect(h.get('impersonate')).toBe('a@b.c');
    expect(h.get('act-as')).toBe('x@y.z');
    expect(h.get('Authorization')).toBe('Bearer t');
    expect(h.get('facility_id')).toBe('7');
  });

  it('adds nothing extra when not impersonating', () => {
    const h = headersFor({token: {id_token: 't'}});
    expect(h.get('impersonate')).toBeNull();
    expect(h.get('act-as')).toBeNull();
  });

  it('never sends impersonate without a token', () => {
    const h = headersFor({token: {}, impersonate: 'a@b.c'});
    expect(h.get('impersonate')).toBeNull();
    expect(h.get('Authorization')).toBeNull();
  });
});

import {filterOwnInstructorLessons, isOwnInstructorLesson} from '../src/screens/home/lessonTabUtils';

describe('instructor sees only own lessons', () => {
  const ME = 5;
  const JACOB = 9;
  const lesson = (id: number, o: any = {}) => ({id, userId: 100, users: [], guests: [], ...o});

  it('hides another instructor lesson I have no part in', () => {
    const row = lesson(1, {users: [{userId: 100}, {userId: JACOB}], scheduling: {memberId: JACOB}});
    expect(isOwnInstructorLesson(row, ME)).toBe(false);
  });

  it('hides it when scheduling is nested under segment', () => {
    expect(isOwnInstructorLesson(lesson(1, {segment: {scheduling: {memberId: JACOB}}}), ME)).toBe(false);
  });

  it('keeps lessons I teach via scheduling even if not in users', () => {
    expect(isOwnInstructorLesson(lesson(1, {scheduling: {memberId: ME}}), ME)).toBe(true);
    expect(isOwnInstructorLesson(lesson(1, {segment: {scheduling: {memberId: String(ME)}}}), ME)).toBe(true);
  });

  it('keeps lessons I booked, play in, or attend as guest', () => {
    expect(isOwnInstructorLesson(lesson(1, {userId: ME, scheduling: {memberId: JACOB}}), ME)).toBe(true);
    expect(isOwnInstructorLesson(lesson(1, {users: [{userId: ME}], scheduling: {memberId: JACOB}}), ME)).toBe(true);
    expect(isOwnInstructorLesson(lesson(1, {guests: [{userId: ME}], scheduling: {memberId: JACOB}}), ME)).toBe(true);
  });

  it('keeps rows with no scheduling info (cannot prove they are foreign)', () => {
    expect(isOwnInstructorLesson(lesson(1), ME)).toBe(true);
  });

  it('does nothing without a user id and tolerates missing arrays', () => {
    expect(isOwnInstructorLesson({id: 1, scheduling: {memberId: JACOB}}, undefined)).toBe(true);
    expect(isOwnInstructorLesson({id: 1, scheduling: {memberId: JACOB}}, ME)).toBe(false);
  });

  it('filters a response, preserving config and other fields', () => {
    const res = {config: {userInfo: [1]}, data: [
      lesson(1, {scheduling: {memberId: JACOB}}),
      lesson(2, {scheduling: {memberId: ME}}),
      lesson(3),
    ]};
    const out: any = filterOwnInstructorLessons(res, ME);
    expect(out.data.map((r: any) => r.id)).toEqual([2, 3]);
    expect(out.config).toBe(res.config);
    expect(res.data).toHaveLength(3);
  });

  it('passes through undefined and non-array data', () => {
    expect(filterOwnInstructorLessons(undefined, ME)).toBeUndefined();
    const odd: any = {config: {}};
    expect(filterOwnInstructorLessons(odd, ME)).toBe(odd);
  });
});
