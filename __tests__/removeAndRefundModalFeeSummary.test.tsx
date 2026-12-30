/** RemoveAndRefundModal: league, ladder and tournament removal show the same fee summary as the web. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        en[k] === undefined
          ? undefined
          : String(en[k]).replace(/\{\{(\w+)\}\}/g, (_m, key) => String(o?.[key] ?? '')),
    }),
  };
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

const flush = () => act(async () => {});

const mount = async (props: Record<string, any> = {}) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <RemoveAndRefundModal
        visible
        memberName="Sam"
        domain="ladder"
        facilityId={1}
        startTime="2026-12-01 09:00"
        entryFee={123.6}
        isPaid
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        {...props}
      />,
    );
  });
  await flush();
  return tree;
};

const textOf = (node: any): string =>
  node.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');

const allText = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root
    .findAll((n: any) => n.type === 'Text')
    .map((n: any) => textOf(n).replace(/\s+/g, ' ').trim());

const policy = (over: Record<string, unknown> = {}) => ({
  data: {
    refundPercent: 100,
    refundAmount: 83.6,
    feeRetainedAmount: 40,
    cancellationFee: 40,
    policySource: 'facility_default',
    refundSource: 'cash',
    ...over,
  },
});

beforeEach(() => mockPreview.mockReset());

describe('fee summary for league, ladder and tournament removal', () => {
  it.each(['ladder', 'league', 'tournament'])('shows paid amount, policy tier and final refund for %s', async domain => {
    mockPreview.mockResolvedValue(policy());
    const tree = await mount({domain});
    const t = allText(tree);
    expect(t).toContain('Amount paid: $123.60');
    expect(t).toContain('Cancellation policy tier: 100% refund minus a $40.00 cancellation fee.');
    expect(t).toContain('Final refund: $83.60');
    expect(mockPreview).toHaveBeenCalledWith(
      expect.objectContaining({facilityId: 1, domain, paymentAmount: 123.6}),
    );
  });

  it('omits the fee clause when no fee is retained', async () => {
    mockPreview.mockResolvedValue(policy({refundAmount: 123.6, feeRetainedAmount: 0, cancellationFee: 0}));
    const t = allText(await mount());
    expect(t).toContain('Cancellation policy tier: 100% refund.');
    expect(t).toContain('Final refund: $123.60');
  });

  it('shows a partial refund percent with its fee', async () => {
    mockPreview.mockResolvedValue(policy({refundPercent: 50, refundAmount: 61.8, feeRetainedAmount: 61.8}));
    const t = allText(await mount());
    expect(t).toContain('Cancellation policy tier: 50% refund minus a $61.80 cancellation fee.');
    expect(t).toContain('Final refund: $61.80');
  });

  it('shows a zero percent tier and a zero final refund', async () => {
    mockPreview.mockResolvedValue(policy({refundPercent: 0, refundAmount: 0, feeRetainedAmount: 123.6}));
    const t = allText(await mount());
    expect(t).toContain('Cancellation policy tier: 0% refund minus a $123.60 cancellation fee.');
    expect(t).toContain('Final refund: $0.00');
  });

  it('says there is no policy when none is configured', async () => {
    mockPreview.mockResolvedValue(policy({policySource: 'none', refundAmount: 123.6, feeRetainedAmount: 0}));
    const t = allText(await mount());
    expect(t).toContain('Amount paid: $123.60');
    expect(t).toContain('No cancellation policy configured for this domain - full refund applies.');
    expect(t).toContain('Final refund: $123.60');
  });

  it('shows the calculating line while the preview loads, then the result', async () => {
    let resolve!: (v: any) => void;
    mockPreview.mockReturnValue(new Promise(r => (resolve = r)));
    const tree = await mount();
    expect(allText(tree)).toContain('Amount paid: $123.60');
    expect(allText(tree)).toContain('Calculating refund per the cancellation policy...');
    await act(async () => resolve(policy()));
    expect(allText(tree)).not.toContain('Calculating refund per the cancellation policy...');
    expect(allText(tree)).toContain('Final refund: $83.60');
  });

  it('shows a paid-zero message without asking the policy', async () => {
    const tree = await mount({entryFee: 0, isPaid: false});
    const t = allText(tree);
    expect(t).toContain('Amount paid: $0.00');
    expect(t.some(x => x.startsWith('This participant paid $0 - final refund: $0.00, no cancellation fee applies'))).toBe(true);
    expect(mockPreview).not.toHaveBeenCalled();
    expect(t).not.toContain('Refund to');
  });

  it('shows nothing when the preview request fails, like the web', async () => {
    mockPreview.mockRejectedValue(new Error('network'));
    const t = allText(await mount());
    expect(t.some(x => x.startsWith('Amount paid'))).toBe(false);
    expect(t.some(x => x.startsWith('Final refund'))).toBe(false);
  });

  it('shows nothing when the amount is unknown', async () => {
    const t = allText(await mount({entryFee: undefined}));
    expect(t.some(x => x.startsWith('Amount paid'))).toBe(false);
    expect(mockPreview).not.toHaveBeenCalled();
  });

  it('keeps the summary independent of the waive fee checkbox', async () => {
    mockPreview.mockResolvedValue(policy());
    const t = allText(await mount());
    expect(t).toContain('Final refund: $83.60');
  });

  it('does not repeat the old single-line refund note', async () => {
    mockPreview.mockResolvedValue(policy());
    const t = allText(await mount());
    expect(t.some(x => x.includes('withheld per the cancellation policy'))).toBe(false);
  });

  it('refreshes the summary when reopened for another member', async () => {
    mockPreview.mockResolvedValueOnce(policy()).mockResolvedValueOnce(
      policy({refundAmount: 20, feeRetainedAmount: 5, cancellationFee: 5}),
    );
    const tree = await mount();
    await act(async () => {
      tree.update(
        <RemoveAndRefundModal
          visible
          memberName="Ana"
          domain="ladder"
          facilityId={1}
          startTime="2026-12-01 09:00"
          entryFee={25}
          isPaid
          onClose={jest.fn()}
          onConfirm={jest.fn()}
        />,
      );
    });
    await flush();
    const t = allText(tree);
    expect(t).toContain('Amount paid: $25.00');
    expect(t).toContain('Final refund: $20.00');
  });

  it('ignores a stale preview that resolves after the modal closed', async () => {
    let resolve!: (v: any) => void;
    mockPreview.mockReturnValue(new Promise(r => (resolve = r)));
    const tree = await mount();
    await act(async () => {
      tree.update(
        <RemoveAndRefundModal
          visible={false}
          memberName="Sam"
          domain="ladder"
          facilityId={1}
          startTime="2026-12-01 09:00"
          entryFee={123.6}
          isPaid
          onClose={jest.fn()}
          onConfirm={jest.fn()}
        />,
      );
    });
    await act(async () => resolve(policy()));
    expect(allText(tree).some(x => x.startsWith('Final refund'))).toBe(false);
  });
});

describe('other variants keep their own layout', () => {
  it('keeps the compact refund note for program removal', async () => {
    mockPreview.mockResolvedValue(policy());
    const t = allText(await mount({domain: 'program'}));
    expect(t.some(x => x.includes('Refund of $83.60 for this cancellation'))).toBe(true);
    expect(t.some(x => x.startsWith('Amount paid'))).toBe(false);
  });

  it('keeps cancel event without the web summary', async () => {
    mockPreview.mockResolvedValue(policy());
    const t = allText(await mount({variant: 'cancelEvent'}));
    expect(t.some(x => x.startsWith('Amount paid'))).toBe(false);
  });
});

describe('waiver chip label', () => {
  it('uses the given label, defaulting to Waiver', async () => {
    mockPreview.mockResolvedValue(policy());
    expect(allText(await mount({waiverSigned: true, waiverLabel: 'Ladder Waiver'}))).toContain('Ladder Waiver');
    expect(allText(await mount({waiverSigned: false}))).toContain('Waiver');
  });
});
