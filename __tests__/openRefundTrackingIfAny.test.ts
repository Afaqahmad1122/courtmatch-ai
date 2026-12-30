/** After cancelling, Refund Tracking opens when rows exist or when the check itself fails. */
const mockGetRefunds = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getEventRefundsAction: (...a: any[]) => mockGetRefunds(...a),
  getLeagueAction: jest.fn(),
}));

import {openRefundTrackingIfAny} from '../src/utils/refundTracking';

const params = {eventId: 5, eventName: 'L'};
const nav = () => ({navigate: jest.fn()});

beforeEach(() => mockGetRefunds.mockReset());

it('opens the screen when refund rows exist', async () => {
  mockGetRefunds.mockResolvedValue({rows: [{id: 1}]});
  const n = nav();
  await openRefundTrackingIfAny(n, params);
  expect(n.navigate).toHaveBeenCalledWith('ReservationRefundTracking', params);
});

it('stays on the current screen for free events with no rows', async () => {
  mockGetRefunds.mockResolvedValue({rows: []});
  const n = nav();
  await openRefundTrackingIfAny(n, params);
  expect(n.navigate).not.toHaveBeenCalled();
});

it('stays when the response is falsy or has no rows array', async () => {
  const n = nav();
  mockGetRefunds.mockResolvedValueOnce(false);
  await openRefundTrackingIfAny(n, params);
  mockGetRefunds.mockResolvedValueOnce({});
  await openRefundTrackingIfAny(n, params);
  expect(n.navigate).not.toHaveBeenCalled();
});

it('still opens the screen when the check fails so the admin is not left without a result', async () => {
  mockGetRefunds.mockRejectedValue(new Error('network'));
  const n = nav();
  await openRefundTrackingIfAny(n, params);
  expect(n.navigate).toHaveBeenCalledWith('ReservationRefundTracking', params);
});

it('does not throw when navigation is missing', async () => {
  mockGetRefunds.mockResolvedValueOnce({rows: [{id: 1}]});
  await expect(openRefundTrackingIfAny(undefined, params)).resolves.toBeUndefined();
  mockGetRefunds.mockRejectedValueOnce(new Error('network'));
  await expect(openRefundTrackingIfAny(null, params)).resolves.toBeUndefined();
});
