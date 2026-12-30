/** Admin match API actions: create (multipart), update (PUT), cancel and delete request shapes and failure handling. */
const mockPost = jest.fn();
const mockPut = jest.fn();
const mockDelete = jest.fn();
const mockLogger = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {
    post: (...a: any[]) => mockPost(...a),
    put: (...a: any[]) => mockPut(...a),
    delete: (...a: any[]) => mockDelete(...a),
  },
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

import {addEventAction, cancelEventAction, deleteEventAction, editEventAction} from '../src/services/V1/actions';

beforeEach(() => {
  [mockPost, mockPut, mockDelete, mockLogger].forEach(m => m.mockReset());
});

describe('addEventAction (create match)', () => {
  const form = new FormData();

  it('posts multipart form data to /event with the facility header', async () => {
    mockPost.mockResolvedValue({status: 201, data: {id: 5}});
    const res = await addEventAction({clubId: 7, data: form});
    expect(mockPost).toHaveBeenCalledWith('/event', form, {'Content-Type': 'multipart/form-data', facility_id: 7});
    expect(res).toEqual({status: 201, data: {id: 5}});
  });

  it('returns false when the server gives no body', async () => {
    mockPost.mockResolvedValue({status: 201});
    await expect(addEventAction({clubId: 7, data: form})).resolves.toBe(false);
  });

  it('returns false when the API wrapper resolves undefined (non-2xx)', async () => {
    mockPost.mockResolvedValue(undefined);
    await expect(addEventAction({clubId: 7, data: form})).resolves.toBe(false);
  });

  it('logs and rethrows network errors', async () => {
    const err = new Error('network');
    mockPost.mockRejectedValue(err);
    await expect(addEventAction({clubId: 7, data: form})).rejects.toBe(err);
    expect(mockLogger).toHaveBeenCalledWith(expect.objectContaining({data: err}));
  });
});

describe('editEventAction (update match)', () => {
  const payload = {id: 9, sportId: 1, startDate: 1, endDate: 2};

  it('puts the JSON payload to /event/:id with the facility header', async () => {
    mockPut.mockResolvedValue({status: 200, data: {id: 9}});
    const res = await editEventAction({clubId: 7, eventId: 9, data: payload});
    expect(mockPut).toHaveBeenCalledWith('/event/9', payload, {}, {facility_id: 7});
    expect(res).toEqual({status: 200, data: {id: 9}});
  });

  it('adds the multipart header only for FormData bodies', async () => {
    mockPut.mockResolvedValue({status: 200, data: {}});
    const fd = new FormData();
    await editEventAction({clubId: 7, eventId: '9', data: fd});
    expect(mockPut).toHaveBeenCalledWith('/event/9', fd, {}, {facility_id: 7, 'Content-Type': 'multipart/form-data'});
  });

  it('returns false when no body or undefined response', async () => {
    mockPut.mockResolvedValueOnce({status: 200});
    await expect(editEventAction({clubId: 7, eventId: 9, data: payload})).resolves.toBe(false);
    mockPut.mockResolvedValueOnce(undefined);
    await expect(editEventAction({clubId: 7, eventId: 9, data: payload})).resolves.toBe(false);
  });

  it('logs and rethrows errors', async () => {
    const err = new Error('boom');
    mockPut.mockRejectedValue(err);
    await expect(editEventAction({clubId: 7, eventId: 9, data: payload})).rejects.toBe(err);
    expect(mockLogger).toHaveBeenCalled();
  });
});

describe('cancelEventAction (cancel/delete match from the card)', () => {
  it('puts to /event/cancel/:id with deleteRecurring 0 by default', async () => {
    mockPut.mockResolvedValue({status: 200});
    const res = await cancelEventAction(12);
    expect(mockPut).toHaveBeenCalledWith('/event/cancel/12', {deleteRecurring: 0});
    expect(res).toEqual({status: 200});
  });

  it('forwards a custom body', async () => {
    mockPut.mockResolvedValue({status: 200});
    await cancelEventAction(12, {deleteRecurring: 1});
    expect(mockPut).toHaveBeenCalledWith('/event/cancel/12', {deleteRecurring: 1});
  });

  it('returns false instead of throwing on failure or undefined response', async () => {
    mockPut.mockResolvedValueOnce(undefined);
    await expect(cancelEventAction(12)).resolves.toBe(false);
    mockPut.mockRejectedValueOnce(new Error('x'));
    await expect(cancelEventAction(12)).resolves.toBe(false);
    expect(mockLogger).toHaveBeenCalledTimes(1);
  });
});

describe('deleteEventAction', () => {
  it('calls DELETE /event/delete/:id and returns the response', async () => {
    mockDelete.mockResolvedValue({status: 200});
    const res = await deleteEventAction({clubId: 7, eventId: 3});
    expect(mockDelete.mock.calls[0][0]).toBe('/event/delete/3');
    expect(res).toEqual({status: 200});
  });

  it('logs and rethrows errors', async () => {
    const err = new Error('nope');
    mockDelete.mockRejectedValue(err);
    await expect(deleteEventAction({clubId: 7, eventId: 3})).rejects.toBe(err);
    expect(mockLogger).toHaveBeenCalled();
  });
});
