/** Check-in member search: server term selection, multi-field local matching, and the members request shape. */
const mockGet = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {get: (...a: any[]) => mockGet(...a)},
  BASE_URL: 'https://test',
  PUBLIC_WEB_URL: 'https://test',
  WEB_APP_URL: 'https://test',
}));
jest.mock('../src/redux/actions/userActions', () => ({setToken: jest.fn()}));
jest.mock('../src/redux/actions/generalActions', () => ({setIsLogin: jest.fn()}));
jest.mock('../src/redux/store', () => ({__esModule: true, default: {getState: jest.fn(), dispatch: jest.fn()}}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));

import {getServerSearchTerm, matchesMemberSearch} from '../src/screens/checkins/memberSearch';
import {getFacilityMembersAction} from '../src/services/V1/actions';

const baby = {firstName: 'Baby', lastName: 'Cooper', email: 'walter+babycooper@sharklasers.com', memberId: 'M-1042'};

describe('getServerSearchTerm', () => {
  it('returns empty for empty, whitespace and short input', () => {
    expect(getServerSearchTerm('')).toBe('');
    expect(getServerSearchTerm('   ')).toBe('');
    expect(getServerSearchTerm('a')).toBe('');
    expect(getServerSearchTerm('ab')).toBe('');
  });

  it('uses the whole token for a single word of 3+ chars', () => {
    expect(getServerSearchTerm('baby')).toBe('baby');
    expect(getServerSearchTerm('  Cooper  ')).toBe('Cooper');
  });

  it('uses the longest token for a multi-word search so reversed names still hit', () => {
    expect(getServerSearchTerm('Baby Cooper')).toBe('Cooper');
    expect(getServerSearchTerm('Cooper Baby')).toBe('Cooper');
    expect(getServerSearchTerm('Jo Li  Anderson')).toBe('Anderson');
  });

  it('falls back to the joined phrase when every token is short', () => {
    expect(getServerSearchTerm('Al Li')).toBe('Al Li');
    expect(getServerSearchTerm('a b')).toBe('a b');
    expect(getServerSearchTerm('a')).toBe('');
  });

  it('strips LIKE wildcards and backslashes so they never reach the server', () => {
    expect(getServerSearchTerm('100%')).toBe('100');
    expect(getServerSearchTerm('1%')).toBe('');
    expect(getServerSearchTerm('ba*by')).toBe('ba by');
    expect(getServerSearchTerm('%%%')).toBe('');
    expect(getServerSearchTerm('co\\oper')).toBe('oper');
    expect(getServerSearchTerm('coop%er')).toBe('coop');
  });

  it('keeps email characters intact', () => {
    expect(getServerSearchTerm('walter+babycooper@sharklasers.com')).toBe('walter+babycooper@sharklasers.com');
  });

  it('handles nullish input', () => {
    expect(getServerSearchTerm(undefined as any)).toBe('');
    expect(getServerSearchTerm(null as any)).toBe('');
  });
});

describe('matchesMemberSearch', () => {
  it('matches everything for an empty or whitespace search', () => {
    expect(matchesMemberSearch('', baby)).toBe(true);
    expect(matchesMemberSearch('   ', baby)).toBe(true);
    expect(matchesMemberSearch('   ', undefined)).toBe(true);
  });

  it('never matches a missing member for a real search', () => {
    expect(matchesMemberSearch('baby', undefined)).toBe(false);
  });

  it('matches on first name', () => {
    expect(matchesMemberSearch('baby', baby)).toBe(true);
    expect(matchesMemberSearch('ba', baby)).toBe(true);
  });

  it('matches on last name', () => {
    expect(matchesMemberSearch('cooper', baby)).toBe(true);
    expect(matchesMemberSearch('coo', baby)).toBe(true);
  });

  it('matches on full name in either order', () => {
    expect(matchesMemberSearch('baby cooper', baby)).toBe(true);
    expect(matchesMemberSearch('cooper baby', baby)).toBe(true);
    expect(matchesMemberSearch('baby cooper ', baby)).toBe(true);
    expect(matchesMemberSearch('baby   cooper', baby)).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(matchesMemberSearch('BABY COOPER', baby)).toBe(true);
    expect(matchesMemberSearch('WALTER', baby)).toBe(true);
  });

  it('matches on email, full or partial', () => {
    expect(matchesMemberSearch('walter+babycooper@sharklasers.com', baby)).toBe(true);
    expect(matchesMemberSearch('sharklasers', baby)).toBe(true);
    expect(matchesMemberSearch('@sharklasers.com', baby)).toBe(true);
    expect(matchesMemberSearch('babycooper', baby)).toBe(true);
  });

  it('matches on member id', () => {
    expect(matchesMemberSearch('m-1042', baby)).toBe(true);
    expect(matchesMemberSearch('1042', baby)).toBe(true);
    expect(matchesMemberSearch('1042', {...baby, memberId: 1042})).toBe(true);
  });

  it('requires every token to match', () => {
    expect(matchesMemberSearch('baby smith', baby)).toBe(false);
    expect(matchesMemberSearch('zzz', baby)).toBe(false);
  });

  it('mixes a name token and an email token', () => {
    expect(matchesMemberSearch('baby sharklasers', baby)).toBe(true);
  });

  it('tolerates null and missing fields', () => {
    const partial = {firstName: 'Solo', lastName: null, email: undefined, memberId: null};
    expect(matchesMemberSearch('solo', partial)).toBe(true);
    expect(matchesMemberSearch('null', partial)).toBe(false);
    expect(matchesMemberSearch('undefined', partial)).toBe(false);
    expect(matchesMemberSearch('solo x', partial)).toBe(false);
  });

  it('treats regex and wildcard characters literally', () => {
    expect(matchesMemberSearch('.*', baby)).toBe(false);
    expect(matchesMemberSearch('%', baby)).toBe(false);
    expect(matchesMemberSearch('(', baby)).toBe(false);
  });

  it('does not match a last-name-only member on the first name alone being absent', () => {
    const lastOnly = {firstName: '', lastName: 'Cooper', email: 'x@y.com'};
    expect(matchesMemberSearch('cooper', lastOnly)).toBe(true);
    expect(matchesMemberSearch('baby', lastOnly)).toBe(false);
  });
});

describe('getFacilityMembersAction search params', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({data: {data: []}});
  });

  it('omits search params when no search is given', async () => {
    await getFacilityMembersAction({clubId: 7});
    const params = mockGet.mock.calls[0][1];
    expect(params.s3).toBeUndefined();
    expect(params.sb3).toBeUndefined();
    expect(params.so3).toBeUndefined();
    expect(params.s2).toBe(7);
    expect(params.sb).toBe('usr_fclt.confirmed');
  });

  it('omits search params for an empty search string', async () => {
    await getFacilityMembersAction({clubId: 7, search: ''});
    expect(mockGet.mock.calls[0][1].s3).toBeUndefined();
  });

  it('sends a contains search over name, first, last, email and member id', async () => {
    await getFacilityMembersAction({clubId: 7, search: 'cooper'});
    const params = mockGet.mock.calls[0][1];
    expect(params.s3).toBe('*cooper*');
    expect(params.so3).toBe('l');
    expect(params.sb3).toContain('usr.lastName');
    expect(params.sb3).toContain('usr.email');
    expect(params.sb3).toContain('usr_fclt.memberId');
    expect(params.sb3).toContain('usr.firstName');
    expect(params.s2).toBe(7);
    expect(mockGet.mock.calls[0][2]).toEqual({facility_id: 7});
  });

  it('passes the abort signal through', async () => {
    const controller = new AbortController();
    await getFacilityMembersAction({clubId: 7, search: 'abc', signal: controller.signal});
    expect(mockGet.mock.calls[0][3]).toBe(controller.signal);
  });
});
