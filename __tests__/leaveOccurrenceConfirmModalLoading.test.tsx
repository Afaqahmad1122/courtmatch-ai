/** LeaveOccurrenceConfirmModal: submitting state shows a spinner and blocks every way to dismiss or re-submit. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k})};
});
jest.mock('react-native-modal', () => (p: any) => {
  mockModalProps.current = p;
  return p.children;
});
jest.mock('../src/assets/icons', () => ({CloseSvg: () => null}));
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/services/V1/actions', () => ({
  previewCancellationChargeAction: jest.fn(async () => ({data: {refundAmount: 10, policySource: 'facility_default', refundSource: 'club_credit'}})),
}));

const mockModalProps: {current: any} = {current: null};
import {ActivityIndicator} from 'react-native';
import LeaveOccurrenceConfirmModal from '../src/components/LeaveOccurrenceConfirmModal';

const en = require('../src/translation/lang/en.json');

const mount = async (isSubmitting: boolean) => {
  const onClose = jest.fn();
  const onConfirm = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <LeaveOccurrenceConfirmModal
        visible
        dateLabel="Summer League"
        clubName="Club"
        amountPaid={20}
        facilityId={1}
        startDateString="2026-12-01 09:00"
        domain="league"
        isSubmitting={isSubmitting}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );
  });
  return {tree, onClose, onConfirm};
};

const textOf = (n: any): string => n.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');
const pressables = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll((n: any) => typeof n.props?.onPress === 'function' && typeof n.props?.disabled !== 'undefined');

describe('LeaveOccurrenceConfirmModal loading state', () => {
  it('shows the leave label and allows dismissing while idle', async () => {
    const {tree, onClose} = await mount(false);
    expect(tree.root.findAllByType(ActivityIndicator).length).toBe(0);
    expect(textOf(tree.root as any)).toContain(en.leave_and_get_refund);
    mockModalProps.current.onBackdropPress();
    mockModalProps.current.onBackButtonPress();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('replaces the leave label with a spinner while submitting', async () => {
    const {tree} = await mount(true);
    expect(textOf(tree.root as any)).not.toContain(en.leave_and_get_refund);
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  });

  it('cannot be dismissed while submitting', async () => {
    const {onClose} = await mount(true);
    expect(mockModalProps.current.onBackdropPress).toBeUndefined();
    expect(mockModalProps.current.onBackButtonPress).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('disables close, keep and leave while submitting', async () => {
    const {tree} = await mount(true);
    const disabled = pressables(tree).filter((n: any) => n.props.disabled === true);
    expect(disabled.length).toBeGreaterThanOrEqual(3);
  });

  it('marks the leave button busy for accessibility', async () => {
    const {tree} = await mount(true);
    const busy = tree.root.findAll((n: any) => n.props?.accessibilityState?.busy === true);
    expect(busy.length).toBeGreaterThan(0);
  });
});
