/** Refund Tracking screen: server summary, row-math fallback, withheld fee clamp, load error retry. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FlatList, Text} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string, o?: any) => (en[k] ?? k).replace('{{max}}', o?.max ?? '')})};
});
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: ({children}: any) => children}));
jest.mock('react-native-gesture-handler', () => ({TextInput: require('react-native').TextInput}));
jest.mock('@d11/react-native-fast-image', () => 'FastImage');
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn(), hide: jest.fn()}}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useNavigation: () => ({goBack: jest.fn(), navigate: jest.fn()}),
  useRoute: () => ({params: mockParams}),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: any) => fn({clubReducer: {clubInfo: {id: 1, timeFormat: 12}}, userReducer: {userInfo: {userId: 1}}}),
}));
jest.mock('../src/utils/useFacilityPermission', () => ({
  useFacilityPermission: () => ({canManageReservation: true, canManageProgram: true, canManageLeague: true, canManageLadder: true, canManageTournament: true}),
}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/utils/functions', () => ({Logger: jest.fn(), formatFullName: (u: any) => u?.name ?? ''}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/CheckBox', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/Button', () => (p: any) => {
  const {Text: T} = require('react-native');
  return <T accessibilityLabel="btn" {...{isLoading: p.isLoading}}>{p.title}</T>;
});
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));

const mockParams: any = {eventId: 5};
const mockGetEventRefunds = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getReservationInfoAction: jest.fn(),
  getReservationRefundsAction: jest.fn(),
  bulkUpdateReservationRefundStatusAction: jest.fn(),
  updateReservationRefundAction: jest.fn(),
  getEventRefundsAction: (...a: any[]) => mockGetEventRefunds(...a),
  getFacilityRefundsAction: jest.fn(),
  bulkUpdateEventRefundStatusAction: jest.fn(),
  updateEventRefundAction: jest.fn(),
}));

import ReservationRefundTracking from '../src/screens/home/admin/ReservationRefundTracking';

const row = (over: any = {}) => ({
  id: 1,
  eventId: 5,
  participant: {id: 1, userId: 1, name: 'Sam'},
  paid: 30.9,
  cancellationFee: 20,
  refundDue: 10.9,
  refundedSoFar: 10.9,
  amountDue: 0,
  handledByUserId: 1,
  handledByName: 'Admin',
  status: 'refunded',
  refundSource: 'original_card',
  ...over,
});

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const render = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ReservationRefundTracking />);
  });
  mounted.push(r);
  await act(async () => {});
  return r;
};
afterEach(async () => {
  while (mounted.length) await act(async () => mounted.pop()!.unmount());
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat(Infinity).join(''));
const allText = (r: ReactTestRenderer.ReactTestRenderer) => texts(r).join('|');

beforeEach(() => mockGetEventRefunds.mockReset());

describe('Refund Tracking summary', () => {
  it('uses the server summary when it is complete', async () => {
    mockGetEventRefunds.mockResolvedValue({
      rows: [row()],
      summary: {totalParticipants: 4, totalRefundDue: 247.2, refundedCount: 2, refundedAmount: 100, remainingCount: 2, remainingAmount: 147.2},
    });
    const r = await render();
    const out = allText(r);
    expect(out).toContain('$247.20');
    expect(out).toContain('Refunded so far (2)');
    expect(out).toContain('Remaining (2)');
    expect(out).toContain('$147.20');
  });

  it('falls back to row math when the summary is missing or incomplete', async () => {
    mockGetEventRefunds.mockResolvedValue({rows: [row()], summary: {totalParticipants: 9}});
    const r = await render();
    const out = allText(r);
    expect(out).toContain('$10.90');
    expect(out).toContain('Refunded so far (1)');
    expect(out).toContain('Remaining (0)');
  });
});

describe('Refund Tracking fee display', () => {
  it('shows the full fee when paid covers it', async () => {
    mockGetEventRefunds.mockResolvedValue({rows: [row()]});
    expect(allText(await render())).toContain('-$20 fee');
  });

  it('caps the shown fee at what was paid', async () => {
    mockGetEventRefunds.mockResolvedValue({rows: [row({paid: 12.36, refundDue: 0, refundedSoFar: 0, status: 'waived'})]});
    const out = allText(await render());
    expect(out).toContain('-$12.36 fee');
    expect(out).not.toContain('-$20 fee');
  });

  it('hides the fee row when there is no fee', async () => {
    mockGetEventRefunds.mockResolvedValue({rows: [row({cancellationFee: 0})]});
    expect(allText(await render())).not.toContain('fee');
  });
});

describe('Refund Tracking load errors', () => {
  it('shows an error instead of an empty list and retries on tap', async () => {
    mockGetEventRefunds.mockRejectedValueOnce(new Error('network'));
    const r = await render();
    expect(allText(r)).toContain('Something went wrong');
    expect(allText(r)).not.toContain('No refund rows found');

    mockGetEventRefunds.mockResolvedValueOnce({rows: [row()]});
    const retry = r.root.findAll(n => typeof n.props?.onPress === 'function' && n.findAllByType(Text).some(t => t.props.children === 'Something went wrong')).pop()!;
    await act(async () => retry.props.onPress());
    await act(async () => {});
    expect(allText(r)).not.toContain('Something went wrong');
    expect(allText(r)).toContain('Sam');
  });

  it('shows the plain empty text when there are simply no rows', async () => {
    mockGetEventRefunds.mockResolvedValue({rows: []});
    const r = await render();
    expect(allText(r)).toContain('No refund rows found');
    expect(allText(r)).not.toContain('Something went wrong');
    expect(r.root.findByType(FlatList as any).props.data).toEqual([]);
  });
});

describe('Refund Tracking resilience to bad data', () => {
  it('does not crash on null rows, unknown statuses, or missing fields', async () => {
    mockGetEventRefunds.mockResolvedValue({
      rows: [null, undefined, 7, 'x', row({status: 'mystery'}), {id: 9}, row({id: 3, participant: undefined, paid: null, refundDue: 'abc', amountDue: undefined})],
      summary: 'garbage',
    });
    const r = await render();
    expect(r.root.findByType(FlatList as any).props.data).toHaveLength(3);
    expect(allText(r)).not.toContain('Something went wrong');
  });

  it('does not crash when the response has no rows or is false', async () => {
    mockGetEventRefunds.mockResolvedValueOnce(false);
    await render();
    mockGetEventRefunds.mockResolvedValueOnce({rows: 'nope'});
    const r = await render();
    expect(allText(r)).toContain('No refund rows found');
  });
});
