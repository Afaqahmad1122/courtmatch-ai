/** getMatchesAction: query-param building for date window, single-day, sport, level range and type filters. */
const mockGet = jest.fn();
const mockLogger = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {get: (...args: any[]) => mockGet(...args)},
  BASE_URL: 'https://test',
  PUBLIC_WEB_URL: 'https://test',
  WEB_APP_URL: 'https://test',
}));
jest.mock('../src/redux/actions/userActions', () => ({setToken: jest.fn()}));
jest.mock('../src/redux/actions/generalActions', () => ({setIsLogin: jest.fn()}));
jest.mock('../src/redux/store', () => ({__esModule: true, default: {getState: jest.fn(), dispatch: jest.fn()}}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('../src/utils/functions', () => ({
  ...jest.requireActual('../src/utils/functions'),
  Logger: (...args: any[]) => mockLogger(...args),
}));

import {getMatchesAction} from '../src/services/V1/actions';

const paramsOf = () => mockGet.mock.calls[0][1];

beforeEach(() => {
  mockGet.mockReset();
  mockLogger.mockReset();
  mockGet.mockResolvedValue({data: {data: [], config: {}}});
});

describe('getMatchesAction', () => {
  it('requests /event with facility, category 7, active status and paging defaults', async () => {
    await getMatchesAction(12, '2026-10-20');
    expect(mockGet.mock.calls[0][0]).toBe('/event');
    expect(paramsOf()).toMatchObject({
      p: 0,
      t: 50,
      sb2: 'evnt.eventCategoryId',
      s2: 7,
      so2: 'eq',
      sb3: 'evnt.status',
      s3: 1,
      so3: 'eq',
      sb6: 'evnt.facilityId',
      s6: 12,
      so6: 'eq',
      o: 'd',
      ob: 'evnt.startDate',
    });
  });

  it('uses start of the given day as the lower bound', async () => {
    await getMatchesAction(1, '2026-10-20');
    expect(paramsOf()).toMatchObject({sb: 'evnt.endDateString', s: '2026-10-20 00:00', so: 'gte'});
  });

  it('falls back to today when no date is given', async () => {
    await getMatchesAction(1);
    expect(paramsOf().s).toMatch(/^\d{4}-\d{2}-\d{2} 00:00$/);
  });

  it('adds the end-of-day upper bound by default (single day)', async () => {
    await getMatchesAction(1, '2026-10-20');
    expect(paramsOf()).toMatchObject({sb4: 'evnt.endDateString', s4: '2026-10-20 23:59', so4: 'lte'});
  });

  it('omits the upper bound when singleDay is false (all upcoming)', async () => {
    await getMatchesAction(1, '2026-10-20', undefined, undefined, undefined, undefined, 0, 50, undefined, false);
    const p = paramsOf();
    expect(p.sb4).toBeUndefined();
    expect(p.s4).toBeUndefined();
    expect(p.so4).toBeUndefined();
  });

  it('passes page, limit and abort signal through', async () => {
    const signal = new AbortController().signal;
    await getMatchesAction(1, '2026-10-20', undefined, undefined, undefined, undefined, 3, 25, signal);
    expect(paramsOf()).toMatchObject({p: 3, t: 25});
    expect(mockGet.mock.calls[0][3]).toBe(signal);
  });

  it('adds sport filter only when sport is set', async () => {
    await getMatchesAction(1, '2026-10-20', 5);
    expect(paramsOf()).toMatchObject({sb7: 'evnt.sportId', s7: 5, so7: 'eq'});
    mockGet.mockClear();
    await getMatchesAction(1, '2026-10-20');
    expect(paramsOf().sb7).toBeUndefined();
  });

  it('maps level range to overlap filters', async () => {
    await getMatchesAction(1, '2026-10-20', 5, 3, 7);
    expect(paramsOf()).toMatchObject({
      sb5: 'evnt.levelMaxId',
      s5: 3,
      so5: 'gte',
      sb8: 'evnt.levelMinId',
      s8: 7,
      so8: 'lte',
    });
  });

  it('applies only levelFrom or only levelTo independently', async () => {
    await getMatchesAction(1, '2026-10-20', 5, 3);
    expect(paramsOf().sb5).toBe('evnt.levelMaxId');
    expect(paramsOf().sb8).toBeUndefined();
    mockGet.mockClear();
    await getMatchesAction(1, '2026-10-20', 5, undefined, 7);
    expect(paramsOf().sb5).toBeUndefined();
    expect(paramsOf().sb8).toBe('evnt.levelMinId');
  });

  it.each([
    [1, 1, 'M'],
    [2, 2, 'M'],
    [3, 1, 'F'],
    [4, 2, 'F'],
    [5, 1, 'A'],
    [6, 2, 'A'],
  ])('maps type %i to team size %i and gender %s', async (type, size, gender) => {
    mockGet.mockClear();
    await getMatchesAction(1, '2026-10-20', undefined, undefined, undefined, type);
    expect(paramsOf()).toMatchObject({sb9: 'evnt.teamSize', s9: size, so9: 'eq', sb1: 'evnt.genderCode', s1: gender, so1: 'eq'});
  });

  it('ignores an unknown type id', async () => {
    await getMatchesAction(1, '2026-10-20', undefined, undefined, undefined, 99);
    expect(paramsOf().sb9).toBeUndefined();
    expect(paramsOf().sb1).toBeUndefined();
  });

  it('returns the response body on success', async () => {
    const body = {data: [{id: 1}], config: {userInfo: []}};
    mockGet.mockResolvedValue({data: body});
    await expect(getMatchesAction(1, '2026-10-20')).resolves.toBe(body);
  });

  it('returns false when the API resolves undefined (non-200)', async () => {
    mockGet.mockResolvedValue(undefined);
    await expect(getMatchesAction(1, '2026-10-20')).resolves.toBe(false);
  });

  it('returns false when the response has no data', async () => {
    mockGet.mockResolvedValue({});
    await expect(getMatchesAction(1, '2026-10-20')).resolves.toBe(false);
  });

  it('logs and rethrows request errors so callers can detect cancellation', async () => {
    const err = Object.assign(new Error('canceled'), {name: 'CanceledError'});
    mockGet.mockRejectedValue(err);
    await expect(getMatchesAction(1, '2026-10-20')).rejects.toBe(err);
    expect(mockLogger).toHaveBeenCalledWith(expect.objectContaining({data: err}));
  });
});
