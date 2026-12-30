/** Guest roster lookup: request shape and tolerant response parsing. */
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

import {getGuestMemberIdsAction} from '../src/services/V1/actions';

beforeEach(() => mockGet.mockReset());

describe('getGuestMemberIdsAction', () => {
  it('asks for guest-role members of this club among the given users', async () => {
    mockGet.mockResolvedValue({data: {data: []}});
    const signal = new AbortController().signal;
    await getGuestMemberIdsAction({clubId: 7, userIds: [1, 2, 3], signal});
    expect(mockGet).toHaveBeenCalledWith(
      '/facility/members',
      {
        s: 7,
        sb: 'usr_fclt.facilityId',
        so: 'eq',
        s2: 11,
        sb2: 'usr_fclt.roleId',
        so2: 'eq',
        s3: '1,2,3',
        sb3: 'usr_fclt.userId',
        so3: 'in',
        t: 3,
      },
      {facility_id: 7},
      signal,
    );
  });

  it('returns the user ids from the rows', async () => {
    mockGet.mockResolvedValue({data: {data: [{userId: 2}, {id: 3}, {userId: '5'}]}});
    expect(await getGuestMemberIdsAction({clubId: 7, userIds: [2, 3, 5]})).toEqual([2, 3, 5]);
  });

  it('skips the request without users or a club', async () => {
    expect(await getGuestMemberIdsAction({clubId: 7, userIds: []})).toEqual([]);
    expect(await getGuestMemberIdsAction({clubId: 0, userIds: [1]})).toEqual([]);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it.each([[undefined], [null], [{}], [{data: null}], [{data: {data: 'x'}}]])(
    'returns an empty list for an unusable response %j',
    async res => {
      mockGet.mockResolvedValue(res);
      expect(await getGuestMemberIdsAction({clubId: 7, userIds: [1]})).toEqual([]);
    },
  );

  it('drops rows without a numeric id', async () => {
    mockGet.mockResolvedValue({data: {data: [{userId: 'abc'}, {}, {userId: 9}]}});
    expect(await getGuestMemberIdsAction({clubId: 7, userIds: [9]})).toEqual([9]);
  });

  it('lets request errors reach the caller', async () => {
    mockGet.mockRejectedValue(new Error('boom'));
    await expect(getGuestMemberIdsAction({clubId: 7, userIds: [1]})).rejects.toThrow('boom');
  });
});
