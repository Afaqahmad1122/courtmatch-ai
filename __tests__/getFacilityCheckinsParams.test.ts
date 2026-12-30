/** getFacilityCheckins sends the backend's startDate/endDate/p/t params (not the ignored createdAt). */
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

import moment from 'moment';
import {getFacilityCheckins} from '../src/services/V1/actions';

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({data: {data: [], config: {}}});
});

describe('getFacilityCheckins', () => {
  it('sends a whole-day range for a date', async () => {
    await getFacilityCheckins(3, '2026-10-15', undefined, 500);
    const params = mockGet.mock.calls[0][1];
    expect(params.startDate).toBe(moment('2026-10-15', 'YYYY-MM-DD').startOf('day').unix());
    expect(params.endDate).toBe(moment('2026-10-15', 'YYYY-MM-DD').endOf('day').unix());
    expect(params).toMatchObject({p: 0, t: 500});
    expect(params.createdAt).toBeUndefined();
    expect(mockGet.mock.calls[0][2]).toEqual({facility_id: 3});
  });

  it('omits the range without a date and defaults the limit to 100', async () => {
    await getFacilityCheckins(3);
    const params = mockGet.mock.calls[0][1];
    expect(params.startDate).toBeUndefined();
    expect(params.endDate).toBeUndefined();
    expect(params).toMatchObject({p: 0, t: 100});
  });

  it('omits the range for an invalid date', async () => {
    await getFacilityCheckins(3, 'garbage');
    expect(mockGet.mock.calls[0][1].startDate).toBeUndefined();
  });

  it('returns false when there is no data', async () => {
    mockGet.mockResolvedValue({});
    expect(await getFacilityCheckins(3)).toBe(false);
  });
});

describe('getGuestWaiverStatusAction', () => {
  const {getGuestWaiverStatusAction} = require('../src/services/V1/actions');

  it('requests the status for the encoded token and returns the signed flag', async () => {
    mockGet.mockResolvedValue({data: {signed: true}});
    expect(await getGuestWaiverStatusAction('a/b c')).toBe(true);
    expect(mockGet.mock.calls[0][0]).toBe('/waiver/guest-status/a%2Fb%20c');
  });

  it('is false for unsigned, malformed or missing responses', async () => {
    for (const res of [{data: {signed: false}}, {data: {}}, {data: {signed: 'yes'}}, undefined]) {
      mockGet.mockResolvedValue(res);
      expect(await getGuestWaiverStatusAction('t')).toBe(false);
    }
  });
});
