/** Instructor-only users never get the admin (draft + cancelled) event query; Admin+Instructor and other roles are unchanged. */
const mockGet = jest.fn();
jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {get: (...a: any[]) => mockGet(...a)},
  BASE_URL: 'x',
  PUBLIC_WEB_URL: 'x',
  WEB_APP_URL: 'x',
}));
jest.mock('../src/redux/actions/userActions', () => ({setToken: jest.fn()}));
jest.mock('../src/redux/actions/generalActions', () => ({setIsLogin: jest.fn()}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('../src/redux/store', () => ({__esModule: true, default: {getState: jest.fn(), dispatch: jest.fn()}}));

import {
  hasEventAdminView,
  isInstructorOnlyRole,
  isInstructorRole,
} from '../src/utils/instructorRole';
import {
  getLeaguesTabAction,
  getLeaguesTabCountAction,
  getProgramsTabAction,
  getProgramsTabCountAction,
} from '../src/services/V1/actions';

const ROLE = {clubAdmin: 4, frontDesk: 8, instructor: 9, adminInstructor: 13, member: 1};

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({data: {data: [], count: 0}});
});

describe('isInstructorOnlyRole', () => {
  it('is true only for roleId 9', () => {
    expect(isInstructorOnlyRole(9)).toBe(true);
    expect(isInstructorOnlyRole('9')).toBe(true);
  });

  it.each([ROLE.clubAdmin, ROLE.frontDesk, ROLE.adminInstructor, ROLE.member, 0, '', null, undefined, NaN, {}])(
    'is false for %p',
    roleId => {
      expect(isInstructorOnlyRole(roleId)).toBe(false);
    },
  );

  it('does not change isInstructorRole (9 and 13 both still instructors)', () => {
    expect(isInstructorRole(9)).toBe(true);
    expect(isInstructorRole(13)).toBe(true);
    expect(isInstructorRole(4)).toBe(false);
  });
});

describe('hasEventAdminView', () => {
  it('denies an Instructor-only role even when the admin flag is 1', () => {
    expect(hasEventAdminView({admin: 1, roleId: ROLE.instructor})).toBe(false);
    expect(hasEventAdminView({admin: '1', roleId: '9'})).toBe(false);
  });

  it.each([ROLE.clubAdmin, ROLE.frontDesk, ROLE.adminInstructor])('keeps admin view for roleId %p with admin=1', roleId => {
    expect(hasEventAdminView({admin: 1, roleId})).toBe(true);
  });

  it('still requires the admin flag for every role', () => {
    expect(hasEventAdminView({admin: 0, roleId: ROLE.clubAdmin})).toBe(false);
    expect(hasEventAdminView({admin: 0, roleId: ROLE.adminInstructor})).toBe(false);
    expect(hasEventAdminView({roleId: ROLE.adminInstructor})).toBe(false);
  });

  it('is false for a member entry, a missing entry, null and undefined', () => {
    expect(hasEventAdminView({admin: 0, roleId: ROLE.member})).toBe(false);
    expect(hasEventAdminView({})).toBe(false);
    expect(hasEventAdminView(null)).toBe(false);
    expect(hasEventAdminView(undefined)).toBe(false);
  });

  it('matches the previous admin===1 behaviour for every non-Instructor-only role', () => {
    const previous = (e: any) => Number(e?.admin) === 1;
    const roles = [ROLE.clubAdmin, ROLE.frontDesk, ROLE.adminInstructor, ROLE.member, undefined, 2, 3, 5, 6, 7, 10];
    for (const roleId of roles) {
      for (const admin of [0, 1, '1', '0', undefined, null]) {
        expect(hasEventAdminView({admin, roleId})).toBe(previous({admin}));
      }
    }
  });
});

const published = {sb3: 'evnt.status', s3: 1, so3: 'eq'};

describe('leagues/ladders/tournaments tab query', () => {
  const base = {facilityId: 5, tab: 'upcoming' as const};

  it.each(['upcoming', 'past'] as const)('admin view on %s requests drafts and cancelled', async tab => {
    await getLeaguesTabAction({...base, tab, isAdmin: true});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject({df: 1, includeCancelled: 1});
    expect(params.sb3).toBeUndefined();
  });

  it.each(['upcoming', 'past'] as const)('non-admin view on %s requests published only', async tab => {
    await getLeaguesTabAction({...base, tab, isAdmin: false});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject(published);
    expect(params.df).toBeUndefined();
    expect(params.includeCancelled).toBeUndefined();
  });

  it('treats a missing isAdmin as published only', async () => {
    await getLeaguesTabAction(base);
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject(published);
    expect(params.includeCancelled).toBeUndefined();
  });

  it('count query stays published only for non-admin and never sends df', async () => {
    await getLeaguesTabCountAction({...base, isAdmin: false});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject(published);
    expect(params.includeCancelled).toBeUndefined();
    expect(params.df).toBeUndefined();
  });

  it('keeps the facility, category and ordering params for non-admin', async () => {
    await getLeaguesTabAction({...base, isAdmin: false, page: 2});
    expect(mockGet.mock.calls[0][0]).toBe('/event/upcoming');
    expect(mockGet.mock.calls[0][1]).toMatchObject({
      p: 2,
      sb2: 'evnt.eventCategoryId',
      s2: 6,
      sb6: 'evnt.facilityId',
      s6: 5,
      topLevelOnly: 1,
    });
  });
});

describe('programs tab query', () => {
  const base = {facilityId: 5, tab: 'upcoming' as const};

  it.each(['upcoming', 'past'] as const)('admin view on %s requests drafts and cancelled', async tab => {
    await getProgramsTabAction({...base, tab, isAdmin: true});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject({df: 1, includeCancelled: 1});
    expect(params.sb3).toBeUndefined();
  });

  it.each(['upcoming', 'past'] as const)('non-admin view on %s requests published only', async tab => {
    await getProgramsTabAction({...base, tab, isAdmin: false});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject(published);
    expect(params.df).toBeUndefined();
    expect(params.includeCancelled).toBeUndefined();
  });

  it('count query stays published only for non-admin and never sends df', async () => {
    await getProgramsTabCountAction({...base, isAdmin: false});
    const params = mockGet.mock.calls[0][1];
    expect(params).toMatchObject(published);
    expect(params.includeCancelled).toBeUndefined();
    expect(params.df).toBeUndefined();
  });

  it('keeps the facility and category params for non-admin', async () => {
    await getProgramsTabAction({...base, isAdmin: false});
    expect(mockGet.mock.calls[0][1]).toMatchObject({
      sb2: 'evnt.eventCategoryId',
      s2: 4,
      sb6: 'evnt.facilityId',
      s6: 5,
      topLevelOnly: 1,
    });
  });
});

describe('end to end: club entry -> query', () => {
  const queryFor = async (entry: any) => {
    mockGet.mockClear();
    await getProgramsTabAction({facilityId: 5, tab: 'upcoming', isAdmin: hasEventAdminView(entry)});
    await getLeaguesTabAction({facilityId: 5, tab: 'upcoming', isAdmin: hasEventAdminView(entry)});
    return mockGet.mock.calls.map(c => c[1]);
  };

  it('Instructor-only (admin=1, roleId 9) gets published-only queries', async () => {
    for (const params of await queryFor({admin: 1, roleId: 9})) {
      expect(params).toMatchObject(published);
      expect(params.includeCancelled).toBeUndefined();
      expect(params.df).toBeUndefined();
    }
  });

  it.each([ROLE.clubAdmin, ROLE.frontDesk, ROLE.adminInstructor])(
    'roleId %p with admin=1 keeps draft + cancelled queries',
    async roleId => {
      for (const params of await queryFor({admin: 1, roleId})) {
        expect(params).toMatchObject({df: 1, includeCancelled: 1});
      }
    },
  );

  it('an explicit Draft status request still works for admins and is not injected for instructors', async () => {
    await getProgramsTabAction({facilityId: 5, tab: 'upcoming', isAdmin: hasEventAdminView({admin: 1, roleId: 13}), status: 2});
    expect(mockGet.mock.calls[0][0]).toBe('/event');
    expect(mockGet.mock.calls[0][1]).toMatchObject({sb3: 'evnt.status', s3: 2});
  });
});
