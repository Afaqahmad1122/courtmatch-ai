/** Admin league/ladder attendee check-in: request shape and error handling. */
const mockPut = jest.fn();
const mockLogger = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {put: (...a: any[]) => mockPut(...a)},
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
  Logger: (...a: any[]) => mockLogger(...a),
}));

import {checkInEventAttendeeAction} from '../src/services/V1/actions';

beforeEach(() => [mockPut, mockLogger].forEach(m => m.mockReset()));

describe('checkInEventAttendeeAction', () => {
  it('puts checkedIn=true to the attendee check-in route by default', async () => {
    mockPut.mockResolvedValue({status: 200});
    const res = await checkInEventAttendeeAction({eventId: 4698, userId: 12});
    expect(mockPut).toHaveBeenCalledWith('/event/4698/attendees/12/checkin', {checkedIn: true});
    expect(res).toEqual({status: 200});
  });

  it('can undo a check-in', async () => {
    mockPut.mockResolvedValue({status: 200});
    await checkInEventAttendeeAction({eventId: 1, userId: 2, checkedIn: false});
    expect(mockPut).toHaveBeenCalledWith('/event/1/attendees/2/checkin', {checkedIn: false});
  });

  it('passes through an undefined response from the wrapper', async () => {
    mockPut.mockResolvedValue(undefined);
    expect(await checkInEventAttendeeAction({eventId: 1, userId: 2})).toBeUndefined();
  });

  it('logs and rethrows on error so the screen can show the server message', async () => {
    const err = new Error('forbidden');
    mockPut.mockRejectedValue(err);
    await expect(checkInEventAttendeeAction({eventId: 1, userId: 2})).rejects.toBe(err);
    expect(mockLogger).toHaveBeenCalledTimes(1);
  });
});
