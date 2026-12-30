/** Cancel flow: refund options must stay visible unless the roster is known to be unpaid. */
const mockGetLeague = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getEventRefundsAction: jest.fn(),
  getLeagueAction: (...a: any[]) => mockGetLeague(...a),
}));

import {hasPaidParticipants} from '../src/utils/refundTracking';

beforeEach(() => mockGetLeague.mockReset());

describe('hasPaidParticipants', () => {
  it('is true when a local participant paid, without fetching', async () => {
    expect(await hasPaidParticipants({id: 1}, [{paidAmount: 30}])).toBe(true);
    expect(mockGetLeague).not.toHaveBeenCalled();
  });

  it('is true for a participant whose paid amount is unknown', async () => {
    expect(await hasPaidParticipants({id: 1}, [{userId: 2}])).toBe(true);
  });

  it('is true for recurring events even with an empty local roster', async () => {
    expect(await hasPaidParticipants({id: 1, recurring: 1}, [])).toBe(true);
    expect(await hasPaidParticipants({id: 1, recurring: '1'}, [])).toBe(true);
    expect(mockGetLeague).not.toHaveBeenCalled();
  });

  it('is true for virtual occurrence ids and missing ids', async () => {
    expect(await hasPaidParticipants({id: 'v_12_2026-10-12'}, [])).toBe(true);
    expect(await hasPaidParticipants({}, [])).toBe(true);
    expect(await hasPaidParticipants(undefined, [])).toBe(true);
  });

  it('checks the server roster when the local one is empty and finds a paid player', async () => {
    mockGetLeague.mockResolvedValue({data: [{userEvents: [{paidAmount: 30.9}]}]});
    expect(await hasPaidParticipants({id: 7}, [])).toBe(true);
    expect(mockGetLeague).toHaveBeenCalledWith(7);
  });

  it('is false only when every server participant paid zero', async () => {
    mockGetLeague.mockResolvedValue({data: [{userEvents: [{paidAmount: 0}, {paidAmount: 0}]}]});
    expect(await hasPaidParticipants({id: 7}, [{paidAmount: 0}])).toBe(false);
  });

  it('is false for a known empty server roster', async () => {
    mockGetLeague.mockResolvedValue({data: [{userEvents: []}]});
    expect(await hasPaidParticipants({id: 7}, [])).toBe(false);
  });

  it('is true when the server response has no roster or the request fails', async () => {
    mockGetLeague.mockResolvedValueOnce({data: [{}]});
    expect(await hasPaidParticipants({id: 7}, [])).toBe(true);
    mockGetLeague.mockResolvedValueOnce(undefined);
    expect(await hasPaidParticipants({id: 7}, [])).toBe(true);
    mockGetLeague.mockRejectedValueOnce(new Error('network'));
    expect(await hasPaidParticipants({id: 7}, [])).toBe(true);
  });

  it('accepts a bare event object response', async () => {
    mockGetLeague.mockResolvedValue({userEvents: [{paidAmount: 5}]});
    expect(await hasPaidParticipants({id: 7}, [])).toBe(true);
  });
});

describe('hasPaidParticipants null safety', () => {
  it('does not throw when the local roster is null or not an array', async () => {
    mockGetLeague.mockResolvedValue({data: [{userEvents: [{paidAmount: 5}]}]});
    expect(await hasPaidParticipants({id: 3}, null)).toBe(true);
    expect(await hasPaidParticipants({id: 3}, undefined as any)).toBe(true);
    expect(await hasPaidParticipants({id: 3}, 'x' as any)).toBe(true);
  });
});
