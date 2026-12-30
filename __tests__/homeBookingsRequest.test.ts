/** Home Courts tab: admins must keep loading all facility reservations (not just their own) after filters reset on refocus. */
const mockAdmin = jest.fn();
const mockMine = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getReservationAction: (...a: any[]) => mockAdmin(...a),
  getMyReservationsAction: (...a: any[]) => mockMine(...a),
}));

import {fetchBookingsPage} from '../src/screens/home/bookingsRequest';

const base = {clubId: 7, page: 0, limit: 50, past: false};

beforeEach(() => {
  mockAdmin.mockReset().mockResolvedValue({data: ['admin']});
  mockMine.mockReset().mockResolvedValue({data: ['mine']});
});

describe('fetchBookingsPage', () => {
  it('admin path loads facility reservations, never the member-only endpoint', async () => {
    const res = await fetchBookingsPage({...base, adminPath: true});
    expect(res).toEqual({data: ['admin']});
    expect(mockMine).not.toHaveBeenCalled();
    expect(mockAdmin).toHaveBeenCalledWith({
      clubId: 7,
      courtId: undefined,
      timestamp: undefined,
      page: 0,
      limit: 50,
      signal: undefined,
      beforeToday: false,
    });
  });

  it('member path loads only own reservations, never the admin endpoint', async () => {
    const res = await fetchBookingsPage({...base, adminPath: false});
    expect(res).toEqual({data: ['mine']});
    expect(mockAdmin).not.toHaveBeenCalled();
    expect(mockMine).toHaveBeenCalledWith({
      facilityId: 7,
      courtId: undefined,
      date: undefined,
      page: 0,
      limit: 50,
      past: false,
      signal: undefined,
    });
  });

  it('maps the past sub-tab to beforeToday for admins and past for members', async () => {
    await fetchBookingsPage({...base, adminPath: true, past: true});
    expect(mockAdmin).toHaveBeenCalledWith(expect.objectContaining({beforeToday: true}));
    await fetchBookingsPage({...base, adminPath: false, past: true});
    expect(mockMine).toHaveBeenCalledWith(expect.objectContaining({past: true}));
  });

  it('forwards date, court, page and abort signal', async () => {
    const signal = new AbortController().signal;
    await fetchBookingsPage({...base, adminPath: true, courtId: 3, date: '2026-10-15', page: 2, signal});
    expect(mockAdmin).toHaveBeenCalledWith(
      expect.objectContaining({courtId: 3, timestamp: '2026-10-15', page: 2, signal}),
    );
    await fetchBookingsPage({...base, adminPath: false, courtId: 3, date: '2026-10-15', page: 2, signal});
    expect(mockMine).toHaveBeenCalledWith(
      expect.objectContaining({courtId: '3', date: '2026-10-15', page: 2, signal}),
    );
  });

  it('treats null filters (reset) like no filter', async () => {
    await fetchBookingsPage({...base, adminPath: true, courtId: null, date: null});
    expect(mockAdmin).toHaveBeenCalledWith(
      expect.objectContaining({courtId: undefined, timestamp: undefined}),
    );
    await fetchBookingsPage({...base, adminPath: false, courtId: null, date: null});
    expect(mockMine).toHaveBeenCalledWith(
      expect.objectContaining({courtId: undefined, date: undefined}),
    );
  });

  it('treats court id 0 as no court filter for members (same as before)', async () => {
    await fetchBookingsPage({...base, adminPath: false, courtId: 0});
    expect(mockMine).toHaveBeenCalledWith(expect.objectContaining({courtId: undefined}));
  });

  it('propagates errors and undefined responses unchanged', async () => {
    mockAdmin.mockResolvedValue(undefined);
    expect(await fetchBookingsPage({...base, adminPath: true})).toBeUndefined();
    const err = new Error('x');
    mockMine.mockRejectedValue(err);
    await expect(fetchBookingsPage({...base, adminPath: false})).rejects.toBe(err);
  });
});
