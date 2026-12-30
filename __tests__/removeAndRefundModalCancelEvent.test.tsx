/** RemoveAndRefundModal cancel-event: the admin must pick a refund source; nothing is silently preselected as No Refunds. */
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
const mockDropdown: {onValueChange?: (i: any) => void} = {};
jest.mock('../src/components/DropdownComponent', () => (p: any) => {
  mockDropdown.onValueChange = p.onValueChange;
  return null;
});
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
  mockDropdown.onValueChange = undefined;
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
        variant="cancelEvent"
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

const confirmBtn = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root
    .findAll((n: any) => typeof n.props?.onPress === 'function' && typeof n.props?.disabled === 'boolean' && /Cancel/.test(textOf(n)) && textOf(n) !== en.cancel)
    .pop()!;

const pickReason = () => act(() => mockDropdown.onValueChange!({value: 'rain_out'}));

describe('RemoveAndRefundModal cancel-event refund source', () => {
  beforeEach(() => mockPreview.mockReset());

  it('does not preselect No Refunds: confirm stays disabled until a source is picked', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'none', refundSource: null}});
    const {tree, onConfirm} = await mount();
    pickReason();
    const btn = confirmBtn(tree);
    expect(btn.props.disabled).toBe(true);
    act(() => btn.props.onPress());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sends the source the admin picked', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'none', refundSource: null}});
    const {tree, onConfirm} = await mount();
    pickReason();
    pressByText(tree, en.club_credit);
    const btn = confirmBtn(tree);
    expect(btn.props.disabled).toBe(false);
    act(() => btn.props.onPress());
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'club_credit', waiveFee: true, reason: 'rain_out'}));
  });

  it('lets the admin explicitly choose No Refunds', async () => {
    const {tree, onConfirm} = await mount();
    pickReason();
    pressByText(tree, en.no_refunds);
    act(() => confirmBtn(tree).props.onPress());
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'no_refund'}));
  });

  it('still pre-fills the facility policy source when the caller opts in', async () => {
    mockPreview.mockResolvedValue({data: {refundAmount: 50, feeRetainedAmount: 0, policySource: 'facility_default', refundSource: 'original_card'}});
    const {tree, onConfirm} = await mount({useSuggestedRefundSource: true});
    pickReason();
    act(() => confirmBtn(tree).props.onPress());
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'original_card'}));
  });

  it('uses a real default source from the event and ignores the no_refund fallback', async () => {
    const withDefault = await mount({defaultRefundSource: 'cash'});
    pickReason();
    act(() => confirmBtn(withDefault.tree).props.onPress());
    expect(withDefault.onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'cash'}));

    const withFallback = await mount({defaultRefundSource: 'no_refund'});
    pickReason();
    expect(confirmBtn(withFallback.tree).props.disabled).toBe(true);
  });

  it('requires a cancellation reason as well as a source', async () => {
    const {tree} = await mount();
    pressByText(tree, en.club_credit);
    expect(confirmBtn(tree).props.disabled).toBe(true);
  });

  it('clears a previous selection when the modal is reopened', async () => {
    const onConfirm = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    const el = (visible: boolean) => (
      <RemoveAndRefundModal visible={visible} variant="cancelEvent" memberName="L" domain="league" isPaid onClose={jest.fn()} onConfirm={onConfirm} />
    );
    await act(async () => {
      tree = ReactTestRenderer.create(el(true));
    });
    pressByText(tree, en.cash);
    await act(async () => tree.update(el(false)));
    await act(async () => tree.update(el(true)));
    pickReason();
    expect(confirmBtn(tree).props.disabled).toBe(true);
  });

  it('unpaid events skip the refund choice and confirm with no_refund', async () => {
    const {tree, onConfirm} = await mount({isPaid: false});
    pickReason();
    const btn = confirmBtn(tree);
    expect(btn.props.disabled).toBe(false);
    act(() => btn.props.onPress());
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({refundSource: 'no_refund', waiveFee: true}));
  });
});

describe('RemoveAndRefundModal submitting state', () => {
  it('shows a spinner while keeping the label mounted so the button keeps its size', async () => {
    const {tree} = await mount({isPaid: false, isSubmitting: true});
    const spinners = tree.root.findAll((n: any) => (n.type as any) === 'ActivityIndicator');
    expect(spinners).toHaveLength(1);
    const btn = confirmBtn(tree);
    expect(btn.props.disabled).toBe(true);
    const label = btn.findAll((n: any) => (n.type as any) === 'Text').pop()!;
    expect(textOf(label)).toBe(en.cancel_event_title);
    expect(textOf(label)).not.toBe('...');
    const style = [label.props.style].flat(Infinity).filter(Boolean);
    expect(style.some((x: any) => x.opacity === 0)).toBe(true);
  });

  it('shows no spinner and a visible label when idle', async () => {
    const {tree} = await mount({isPaid: false});
    expect(tree.root.findAll((n: any) => (n.type as any) === 'ActivityIndicator')).toHaveLength(0);
    const label = confirmBtn(tree).findAll((n: any) => (n.type as any) === 'Text').pop()!;
    expect([label.props.style].flat(Infinity).some((x: any) => x?.opacity === 0)).toBe(false);
  });
});
