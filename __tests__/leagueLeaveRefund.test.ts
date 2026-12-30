import {getLeaveResultToast} from '../src/components/LeaveOccurrenceConfirmModal';
import {getMemberPaidAmount} from '../src/utils/refundTracking';
import {getLeagueAction} from '../src/services/V1/actions';

jest.mock('react-native-modal', () => 'Modal');
jest.mock('../src/constants/theme', () => ({myColors: {}}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/assets/icons', () => ({CloseSvg: 'CloseSvg'}));
jest.mock('../src/services/V1/actions', () => ({
  getLeagueAction: jest.fn(),
  getEventRefundsAction: jest.fn(),
}));

const t: any = (key: string, opts?: Record<string, string>) =>
  opts ? `${key}:${Object.values(opts).join(',')}` : key;

describe('getLeaveResultToast', () => {
  it('falls back to the preview toast when the backend sent no refunds', () => {
    expect(getLeaveResultToast(t, 0, null, undefined)).toBe('unenrolled_successfully');
    expect(getLeaveResultToast(t, 50, null, undefined)).toBe('unenroll_refund_notice');
  });

  it('reports a failed refund before anything else', () => {
    expect(
      getLeaveResultToast(t, 50, null, [
        {refundAmount: 20, destination: 'club_credit', status: 'refunded'},
        {refundAmount: 30, destination: 'original_card', status: 'failed'},
      ]),
    ).toBe('unenroll_refund_failed');
  });

  it('says no refund when the backend refunded nothing', () => {
    expect(getLeaveResultToast(t, 50, null, [])).toBe('unenroll_no_refund');
    expect(getLeaveResultToast(t, 0, null, [])).toBe('unenrolled_successfully');
  });

  it('reports pending manual refunds as issued by the club with the summed amount', () => {
    expect(
      getLeaveResultToast(t, 100, null, [{refundAmount: 80, destination: 'cash', status: 'pending'}]),
    ).toBe('unenroll_refund_by_club:80.00');
  });

  it('names the destination only when every refund went to the same one', () => {
    expect(
      getLeaveResultToast(t, 100, null, [{refundAmount: 90, destination: 'club_credit', status: 'refunded'}]),
    ).toBe('unenroll_refunded_to_credit:90.00');
    expect(
      getLeaveResultToast(t, 100, null, [{refundAmount: 90, destination: 'original_card', status: 'refunded'}]),
    ).toBe('unenroll_refunded_to_card:90.00');
    expect(
      getLeaveResultToast(t, 100, null, [
        {refundAmount: 27, destination: 'club_credit', status: 'refunded'},
        {refundAmount: 63, destination: 'original_card', status: 'refunded'},
      ]),
    ).toBe('unenroll_refund_processing:90.00');
    expect(
      getLeaveResultToast(t, 100, null, [{refundAmount: 90, destination: null, status: 'refunded'}]),
    ).toBe('unenroll_refund_processing:90.00');
  });

  it('uses the actual outcome even when the preview said otherwise', () => {
    const preview = {refundAmount: 100, policySource: 'facility_default' as const, refundSource: 'original_card' as const};
    expect(
      getLeaveResultToast(t, 100, preview, [{refundAmount: 50, destination: 'club_credit', status: 'refunded'}]),
    ).toBe('unenroll_refunded_to_credit:50.00');
  });
});

describe('getMemberPaidAmount', () => {
  const mock = getLeagueAction as jest.Mock;
  beforeEach(() => mock.mockReset());

  it('returns the paid amount of the member', async () => {
    mock.mockResolvedValue({data: [{userEvents: [{userId: 1, paidAmount: 0}, {userId: 2, paidAmount: 40}]}]});
    await expect(getMemberPaidAmount(9, 2)).resolves.toBe(40);
    await expect(getMemberPaidAmount(9, 1)).resolves.toBe(0);
  });

  it('treats a null paid amount as nothing paid', async () => {
    mock.mockResolvedValue({data: [{userEvents: [{userId: 2, paidAmount: null}]}]});
    await expect(getMemberPaidAmount(9, 2)).resolves.toBe(0);
  });

  it('returns null when the member or field is missing or the call fails', async () => {
    mock.mockResolvedValue({data: [{userEvents: [{userId: 3}]}]});
    await expect(getMemberPaidAmount(9, 2)).resolves.toBeNull();
    await expect(getMemberPaidAmount(9, 3)).resolves.toBeNull();
    mock.mockRejectedValue(new Error('network'));
    await expect(getMemberPaidAmount(9, 2)).resolves.toBeNull();
    mock.mockResolvedValue(false);
    await expect(getMemberPaidAmount(9, 2)).resolves.toBeNull();
  });
});
