/** RemoveAndRefundModal: league callers default the refund source from the facility policy; others require an explicit pick. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k]})};
});
jest.mock('react-native-modal', () => ({children}: any) => children);
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({bottom: 0})}));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/components/CheckBox', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));

const mockPreview = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  previewCancellationChargeAction: (...a: any[]) => mockPreview(...a),
}));

import RemoveAndRefundModal from '../src/components/RemoveAndRefundModal';

const en = require('../src/translation/lang/en.json');

const flush = () => act(async () => {});

const mount = async (props: Record<string, any> = {}) => {
  const onConfirm = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <RemoveAndRefundModal
        visible
        memberName="Sam"
        domain="league"
        facilityId={1}
        startTime="2026-12-01 09:00"
        entryFee={50}
        isPaid
        onClose={jest.fn()}
        onConfirm={onConfirm}
        {...props}
      />,
    );
  });
  await flush();
  return {tree, onConfirm};
};

const textOf = (node: any): string =>
  node.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');

const pressByText = (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const target = tree.root
    .findAll((n: any) => typeof n.props?.onPress === 'function' && textOf(n) === label)
    .pop();
  if (!target) throw new Error(`no pressable "${label}"`);
  act(() => target.props.onPress());
};

describe('RemoveAndRefundModal refund source default', () => {
  beforeEach(() => mockPreview.mockReset());

  it('applies the policy source when the caller opts in', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'facility_default', refundSource: 'club_credit'}});
    const {tree, onConfirm} = await mount({useSuggestedRefundSource: true});
    pressByText(tree, en.remove_and_refund);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'club_credit'}));
  });

  it('requires an explicit pick when the caller does not opt in', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'facility_default', refundSource: 'club_credit'}});
    const {tree, onConfirm} = await mount();
    pressByText(tree, en.remove_participant);
    expect(onConfirm).not.toHaveBeenCalled();
    pressByText(tree, en.no_refunds);
    pressByText(tree, en.remove_participant);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'no_refund'}));
  });

  it('does not override a source the admin already picked', async () => {
    let resolve!: (v: any) => void;
    mockPreview.mockReturnValue(new Promise(r => (resolve = r)));
    const {tree, onConfirm} = await mount({useSuggestedRefundSource: true});
    pressByText(tree, en.cash);
    await act(async () => resolve({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'facility_default', refundSource: 'club_credit'}}));
    pressByText(tree, en.remove_and_refund);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'cash'}));
  });

  it('requires an explicit pick when the facility has no policy source', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'none', refundSource: null}});
    const {tree, onConfirm} = await mount({useSuggestedRefundSource: true});
    pressByText(tree, en.remove_participant);
    expect(onConfirm).not.toHaveBeenCalled();
    pressByText(tree, en.cash);
    pressByText(tree, en.remove_and_refund);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'cash'}));
  });

  it('survives a failing preview request and still requires a pick', async () => {
    mockPreview.mockRejectedValue(new Error('network'));
    const {tree, onConfirm} = await mount({useSuggestedRefundSource: true});
    pressByText(tree, en.remove_participant);
    expect(onConfirm).not.toHaveBeenCalled();
    pressByText(tree, en.club_credit);
    pressByText(tree, en.remove_and_refund);
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'club_credit'}));
  });

  it('hides the fee preview for cancel-event while the fee is waived', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 20, feeRetainedAmount: 30, policySource: 'facility_default', refundSource: 'club_credit'}});
    const {tree} = await mount({variant: 'cancelEvent'});
    const hasBox = tree.root.findAll((n: any) => typeof n.children?.[0] === 'string' && /withheld|Refund of/.test(n.children[0]));
    expect(hasBox).toHaveLength(0);
  });
});
