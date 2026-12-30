/** Member match API actions: join, leave, join waitlist, leave waitlist request shapes and error handling. */
const mockPost = jest.fn();
const mockDelete = jest.fn();
const mockLogger = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {post: (...a: any[]) => mockPost(...a), delete: (...a: any[]) => mockDelete(...a)},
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

import {
  addUserToEventAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
  removeUserFromMatchAction,
} from '../src/services/V1/actions';

beforeEach(() => [mockPost, mockDelete, mockLogger].forEach(m => m.mockReset()));

describe('addUserToEventAction (join match)', () => {
  it('posts the user ids and event id to /event/users', async () => {
    mockPost.mockResolvedValue({status: 201});
    const res = await addUserToEventAction({userIds: [9], eventId: 10});
    expect(mockPost).toHaveBeenCalledWith('/event/users', {userIds: [9], eventId: 10});
    expect(res).toEqual({status: 201});
  });

  it('returns false when the wrapper resolves undefined (server refused)', async () => {
    mockPost.mockResolvedValue(undefined);
    await expect(addUserToEventAction({userIds: [9], eventId: 10})).resolves.toBe(false);
  });

  it('returns the error message instead of throwing', async () => {
    mockPost.mockRejectedValue(new Error('Event is full'));
    await expect(addUserToEventAction({userIds: [9], eventId: 10})).resolves.toEqual({error: 'Event is full'});
    expect(mockLogger).toHaveBeenCalled();
  });

  it('joins array error payloads into one message', async () => {
    mockPost.mockRejectedValue(['a', 'b']);
    await expect(addUserToEventAction({userIds: [9], eventId: 10})).resolves.toEqual({error: 'a, b'});
  });

  it('returns a null error when the rejection carries no message', async () => {
    mockPost.mockRejectedValue({});
    await expect(addUserToEventAction({userIds: [9], eventId: 10})).resolves.toEqual({error: null});
  });
});

describe('removeUserFromMatchAction (leave match)', () => {
  it('deletes /event/users with the user ids and event id as body', async () => {
    mockDelete.mockResolvedValue({status: 200});
    const res = await removeUserFromMatchAction({userIds: [9], eventId: 10});
    expect(mockDelete).toHaveBeenCalledWith('/event/users', {userIds: [9], eventId: 10});
    expect(res).toEqual({status: 200});
  });

  it('returns false when the wrapper resolves undefined', async () => {
    mockDelete.mockResolvedValue(undefined);
    await expect(removeUserFromMatchAction({userIds: [9], eventId: 10})).resolves.toBe(false);
  });

  it('returns the error message instead of throwing', async () => {
    mockDelete.mockRejectedValue(new Error('Not in event'));
    await expect(removeUserFromMatchAction({userIds: [9], eventId: 10})).resolves.toEqual({error: 'Not in event'});
  });
});

describe('waitlist actions', () => {
  it('joins the waitlist with the auto-book flag', async () => {
    mockPost.mockResolvedValue({status: 201});
    await joinEventWaitlistAction({userIds: [9], eventId: 10, autoBook: false});
    expect(mockPost).toHaveBeenCalledWith('/event/waitlist', {eventId: 10, userIds: [9], autoBook: false});
  });

  it('join waitlist returns the error message on failure', async () => {
    mockPost.mockRejectedValue(new Error('Already on waitlist'));
    await expect(joinEventWaitlistAction({userIds: [9], eventId: 10, autoBook: true})).resolves.toEqual({
      error: 'Already on waitlist',
    });
  });

  it('leaves the waitlist for the event', async () => {
    mockDelete.mockResolvedValue({status: 200});
    await leaveEventWaitlistAction(10);
    expect(mockDelete).toHaveBeenCalledWith('/event/waitlist/10');
  });

  it('leave waitlist returns false for undefined and an error object for rejections', async () => {
    mockDelete.mockResolvedValueOnce(undefined);
    await expect(leaveEventWaitlistAction(10)).resolves.toBe(false);
    mockDelete.mockRejectedValueOnce(new Error('nope'));
    await expect(leaveEventWaitlistAction(10)).resolves.toEqual({error: 'nope'});
  });
});
