/** CancelReservationModal: member fee preview mirrors web CancellationFeePreview across all states. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  const fmt = (k: string, o?: Record<string, any>) =>
    (en[k] ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, key: string) => String(o?.[key]));
  return {useTranslation: () => ({t: fmt})};
});
jest.mock('react-native-modal', () => (p: any) => (p.isVisible ? p.children : null));
jest.mock('../src/assets/icons', () => ({CloseSvg: () => null}));
jest.mock('../src/constants/theme', () => ({
  myColors: new Proxy({}, {get: () => '#000'}),
  lightTheme: {colors: {background: '#fff'}},
}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({rowBetween: {}})}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/services/V1/actions', () => ({previewCancellationChargeAction: jest.fn()}));

import CancelReservationModal from '../src/components/CancelReservationModal';
import {previewCancellationChargeAction} from '../src/services/V1/actions';

const previewMock = previewCancellationChargeAction as jest.Mock;

const textOf = (n: any): string =>
  typeof n === 'string' ? n : (n.children ?? []).map(textOf).join('');

const baseProps = {
  isVisible: true,
  onCancel: jest.fn(),
  onClose: jest.fn(),
  facilityId: 7,
  domain: 'reservation' as const,
  startTime: '2026-10-16T10:00:00.000Z',
  paymentAmount: 15.75,
  subject: 'Oct 16, Center',
};

const mount = async (props: Partial<typeof baseProps> = {}) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<CancelReservationModal {...baseProps} {...props} />);
  });
  return tree;
};

const allText = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll((n: any) => (n.type as any) === 'Text' || n.type?.displayName === 'Text' || n.type?.name === 'Text')
    .map(textOf).join(' | ');

beforeEach(() => jest.clearAllMocks());

describe('CancelReservationModal fee preview', () => {
  it('shows tier, fee and final refund exactly like web', async () => {
    previewMock.mockResolvedValue({
      data: {refundPercent: 100, refundAmount: 5.75, feeRetainedAmount: 10, policySource: 'facility_default'},
    });
    const tree = await mount();
    const text = allText(tree);
    expect(previewMock).toHaveBeenCalledWith({
      facilityId: 7,
      domain: 'reservation',
      startTime: '2026-10-16T10:00:00.000Z',
      paymentAmount: 15.75,
    });
    expect(text).toContain('Are you sure you want to cancel your reservation for Oct 16, Center?');
    expect(text).toContain('Amount paid:');
    expect(text).toContain('$15.75');
    expect(text).toContain('Cancellation policy tier:');
    expect(text).toContain('100% refund');
    expect(text).toContain('minus a $10.00 cancellation fee');
    expect(text).toContain('Final refund: $5.75');
  });

  it('omits the fee clause when no fee is retained', async () => {
    previewMock.mockResolvedValue({
      data: {refundPercent: 50, refundAmount: 7.88, feeRetainedAmount: 0, policySource: 'facility_default'},
    });
    const text = allText(await mount());
    expect(text).toContain('50% refund');
    expect(text).not.toContain('cancellation fee');
    expect(text).toContain('Final refund: $7.88');
  });

  it('shows the no-policy message with the full refund', async () => {
    previewMock.mockResolvedValue({
      data: {refundPercent: 100, refundAmount: 15.75, feeRetainedAmount: 0, policySource: 'none'},
    });
    const text = allText(await mount());
    expect(text).toContain('No cancellation policy configured');
    expect(text).toContain('Final refund: $15.75');
  });

  it('shows the calculating state while the request is pending', async () => {
    previewMock.mockReturnValue(new Promise(() => {}));
    const text = allText(await mount());
    expect(text).toContain('Amount paid:');
    expect(text).toContain('Calculating refund');
    expect(text).not.toContain('Final refund');
  });

  it('shows the paid-zero box without calling the API', async () => {
    const text = allText(await mount({paymentAmount: 0}));
    expect(previewMock).not.toHaveBeenCalled();
    expect(text).toContain('$0.00');
    expect(text).toContain('no cancellation fee applies');
  });

  it('accepts a string amount from the API payload', async () => {
    previewMock.mockResolvedValue({
      data: {refundPercent: 100, refundAmount: '20', feeRetainedAmount: '0', policySource: 'facility_default'},
    });
    const text = allText(await mount({paymentAmount: '20' as any}));
    expect(previewMock).toHaveBeenCalledWith(expect.objectContaining({paymentAmount: 20}));
    expect(text).toContain('$20.00');
    expect(text).toContain('Final refund: $20.00');
  });

  it.each([
    ['no payment', {paymentAmount: undefined}],
    ['no facility', {facilityId: undefined}],
    ['no start time', {startTime: undefined}],
  ])('renders only the plain confirmation with %s', async (_n, props) => {
    const text = allText(await mount(props as any));
    expect(previewMock).not.toHaveBeenCalled();
    expect(text).not.toContain('Final refund');
    expect(text).not.toContain('Calculating');
    expect(text).toContain('Yes, Cancel');
  });

  it('falls back to the generic prompt without a subject', async () => {
    previewMock.mockResolvedValue({data: {refundPercent: 100, refundAmount: 1, feeRetainedAmount: 0, policySource: 'none'}});
    const text = allText(await mount({subject: undefined}));
    expect(text).toContain('Are you sure you want to cancel this reservation?');
  });

  it('hides the box (keeps confirm usable) when the API fails or returns nothing', async () => {
    previewMock.mockRejectedValue(new Error('boom'));
    let text = allText(await mount());
    expect(text).not.toContain('Final refund');
    expect(text).not.toContain('Calculating');
    expect(text).toContain('Yes, Cancel');

    previewMock.mockResolvedValue(false);
    text = allText(await mount());
    expect(text).not.toContain('Final refund');
  });

  it('passes the lesson domain through', async () => {
    previewMock.mockResolvedValue({data: {refundPercent: 100, refundAmount: 1, feeRetainedAmount: 0, policySource: 'none'}});
    await mount({domain: 'lesson'});
    expect(previewMock).toHaveBeenCalledWith(expect.objectContaining({domain: 'lesson'}));
  });

  it('does not fetch while hidden and refetches for a different reservation', async () => {
    previewMock.mockResolvedValue({data: {refundPercent: 100, refundAmount: 5, feeRetainedAmount: 0, policySource: 'facility_default'}});
    const tree = await mount({isVisible: false});
    expect(previewMock).not.toHaveBeenCalled();
    await act(async () => {
      tree.update(<CancelReservationModal {...baseProps} isVisible />);
    });
    expect(previewMock).toHaveBeenCalledTimes(1);
    previewMock.mockResolvedValue({data: {refundPercent: 0, refundAmount: 0, feeRetainedAmount: 0, policySource: 'facility_default'}});
    await act(async () => {
      tree.update(<CancelReservationModal {...baseProps} isVisible paymentAmount={40} />);
    });
    expect(previewMock).toHaveBeenCalledTimes(2);
    expect(allText(tree)).toContain('$40.00');
    expect(allText(tree)).toContain('Final refund: $0.00');
  });

  it('ignores a stale response after the modal closes', async () => {
    let resolve!: (v: any) => void;
    previewMock.mockReturnValue(new Promise(r => (resolve = r)));
    const tree = await mount();
    await act(async () => {
      tree.update(<CancelReservationModal {...baseProps} isVisible={false} />);
    });
    await act(async () => {
      resolve({data: {refundPercent: 100, refundAmount: 5, feeRetainedAmount: 0, policySource: 'facility_default'}});
    });
    await act(async () => {
      tree.update(<CancelReservationModal {...baseProps} isVisible paymentAmount={0} />);
    });
    expect(allText(tree)).not.toContain('Final refund: $5.00');
  });

  it('fires onCancel and onClose from the buttons', async () => {
    previewMock.mockResolvedValue({data: {refundPercent: 100, refundAmount: 1, feeRetainedAmount: 0, policySource: 'none'}});
    const onCancel = jest.fn();
    const onClose = jest.fn();
    const tree = await mount({onCancel, onClose} as any);
    const press = (label: string) =>
      tree.root
        .findAll((n: any) => typeof n.props?.onPress === 'function' && textOf(n).includes(label))
        .pop()!.props.onPress();
    press('Yes, Cancel');
    press('No, don’t Cancel');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });
});
