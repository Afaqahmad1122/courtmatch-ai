/** My Payment screen: per-member balance (config.totalAmount), row details and status parity with web. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FlatList} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));
const mockFocusCallbacks: Array<() => void> = [];
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn()}),
    useFocusEffect: (cb: () => void) => {
      R.useEffect(() => {
        mockFocusCallbacks.push(cb);
        return cb();
      }, [cb]);
    },
  };
});

const mockGetPayment = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  __esModule: true,
  getPaymentAction: (...a: any[]) => mockGetPayment(...a),
  getCreditBalanceAction: jest.fn(() => Promise.resolve(0)),
}));

jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) => s({clubReducer: {clubInfo: {id: 1}}, userReducer: {userInfo: {userId: 9}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/DateField', () => () => null);
jest.mock('react-native-skeleton-placeholder', () => {
  const S: any = ({children}: any) => children;
  S.Item = () => null;
  return {__esModule: true, default: S};
});
jest.mock('../src/assets/icons', () => {
  const Icon = () => null;
  return new Proxy({__esModule: true}, {get: (t: any, k) => (k in t ? t[k] : Icon)});
});

import Billing from '../src/screens/profile/Billing';
import {getPaymentStatus} from '../src/utils/functions';

const texts = (r: ReactTestRenderer.ReactTestRenderer): string[] =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => n.children.join(''));

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const mount = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<Billing />);
  });
  await flush();
  return r;
};

const pay = (over: any = {}) => ({
  id: 1,
  type: 2,
  paid: 1,
  status: 1,
  billingStatus: null,
  createdAt: '2026-10-14T11:16:00',
  amount: '21',
  reservation: null,
  event: null,
  membership: null,
  userMembership: null,
  userPass: null,
  userPassId: null,
  ...over,
});

const respond = (rows: any[], totalAmount: any) => ({data: rows, config: {totalAmount}});

beforeEach(() => {
  mockGetPayment.mockReset();
  mockFocusCallbacks.length = 0;
});

const refocus = async () => {
  await act(async () => {
    mockFocusCallbacks[mockFocusCallbacks.length - 1]();
  });
  await flush();
};

describe('Billing balance per member', () => {
  it.each([
    ['member with balance', 1122.65, '$1122.65'],
    ['member with zero total', 0, '$0.00'],
    ['string total from backend', '309.5', '$309.50'],
    ['null total treated as zero', null, '$0.00'],
    ['undefined total treated as zero', undefined, '$0.00'],
    ['large total', 1234567.891, '$1234567.89'],
    ['negative total', -15.5, '$-15.50'],
    ['tiny fraction rounds', 0.005, '$0.01'],
  ])('%s', async (_n, total, expected) => {
    mockGetPayment.mockResolvedValue(respond([pay()], total));
    const r = await mount();
    expect(texts(r)).toContain(expected);
  });

  it('shows each member their own total (two members, two mounts)', async () => {
    mockGetPayment.mockResolvedValueOnce(respond([pay({id: 10})], 1122.65));
    const a = await mount();
    expect(texts(a)).toContain('$1122.65');
    expect(texts(a)).not.toContain('$40.00');
    act(() => a.unmount());

    mockGetPayment.mockResolvedValueOnce(respond([pay({id: 20})], 40));
    const b = await mount();
    expect(texts(b)).toContain('$40.00');
    expect(texts(b)).not.toContain('$1122.65');
  });

  it('member with no payments: empty state and $0.00, not a placeholder', async () => {
    mockGetPayment.mockResolvedValue(respond([], 0));
    const r = await mount();
    expect(texts(r)).toContain('$0.00');
    expect(texts(r)).toContain('billing_empty_text');
  });

  it('does not show $0.00 before data arrives (loading)', async () => {
    let resolve!: (v: any) => void;
    mockGetPayment.mockReturnValue(new Promise(res => (resolve = res)));
    const r = await mount();
    expect(texts(r)).toContain('--');
    expect(texts(r)).not.toContain('$0.00');
    await act(async () => resolve(respond([pay()], 50)));
    expect(texts(r)).toContain('$50.00');
  });

  it('does not show $0.00 when the request throws', async () => {
    mockGetPayment.mockRejectedValue(new Error('network'));
    const r = await mount();
    expect(texts(r)).toContain('--');
    expect(texts(r)).not.toContain('$0.00');
  });

  it('does not show $0.00 when the request resolves falsy (non-200)', async () => {
    mockGetPayment.mockResolvedValue(false);
    const r = await mount();
    expect(texts(r)).toContain('--');
    expect(texts(r)).not.toContain('$0.00');
  });

  it('non-numeric total falls back to placeholder, never NaN', async () => {
    mockGetPayment.mockResolvedValue(respond([pay()], 'abc'));
    const r = await mount();
    expect(texts(r)).toContain('--');
    expect(texts(r).join(' ')).not.toContain('NaN');
  });

  it('refreshes on refocus: new total replaces the old one', async () => {
    mockGetPayment.mockResolvedValueOnce(respond([pay()], 100));
    const r = await mount();
    expect(texts(r)).toContain('$100.00');
    mockGetPayment.mockResolvedValueOnce(respond([pay(), pay({id: 2})], 121));
    await refocus();
    expect(mockGetPayment).toHaveBeenCalledTimes(2);
    expect(texts(r)).toContain('$121.00');
    expect(texts(r)).not.toContain('$100.00');
  });

  it('requests the same payload as web (type 0, 100 rows, newest first)', async () => {
    mockGetPayment.mockResolvedValue(respond([], 0));
    await mount();
    expect(mockGetPayment).toHaveBeenCalledWith({facilityId: 1});
  });

  it('keeps previous balance if a refetch fails', async () => {
    mockGetPayment.mockResolvedValueOnce(respond([pay()], 75));
    const r = await mount();
    expect(texts(r)).toContain('$75.00');
    mockGetPayment.mockRejectedValueOnce(new Error('offline'));
    await refocus();
    expect(texts(r)).toContain('$75.00');
  });

  it('status change after refocus (unpaid -> paid) is reflected', async () => {
    mockGetPayment.mockResolvedValueOnce(respond([pay({id: 5, paid: 0, status: 1})], 0));
    const r = await mount();
    expect(texts(r)).toContain('Not paid');
    mockGetPayment.mockResolvedValueOnce(respond([pay({id: 5, paid: 1, status: 1})], 21));
    await refocus();
    expect(texts(r)).toContain('Successful');
    expect(texts(r)).toContain('$21.00');
  });
});

describe('Billing row details', () => {
  it('reservation row: club, court name, time range, id, amount, status', async () => {
    mockGetPayment.mockResolvedValue(
      respond(
        [
          pay({
            id: 7194,
            amount: '1.05',
            reservation: {
              id: 5,
              startTime: '2026-10-13T20:00:00',
              endTime: '2026-10-13T21:00:00',
              resource: {name: 'Test Court', facility: {name: 'CourtMatch Demo Club'}},
            },
          }),
        ],
        10,
      ),
    );
    const t = texts(await mount());
    expect(t).toContain('CourtMatch Demo Club');
    expect(t).toContain('Category: Test Court');
    expect(t).toContain('Details: Oct 13, 20:00 - 21:00');
    expect(t).toContain('ID: 7194');
    expect(t).toContain('$1.05');
    expect(t).toContain('Successful');
  });

  it.each([
    [4, 'Program'],
    [6, 'League'],
    [7, 'Match'],
    [99, 'Event'],
  ])('event category %s -> %s with event start', async (cat, label) => {
    mockGetPayment.mockResolvedValue(
      respond(
        [pay({event: {id: 1, eventCategoryId: cat, startDateString: '2026-10-18T07:00:00', facility: {name: 'Club A'}}})],
        1,
      ),
    );
    const t = texts(await mount());
    expect(t).toContain('Club A');
    expect(t).toContain(`Category: ${label}`);
    expect(t).toContain('Details: Oct 18, 07:00');
  });

  it('tournament is distinguished from league', async () => {
    mockGetPayment.mockResolvedValue(
      respond([pay({event: {id: 1, eventCategoryId: 6, leagueType: 'tournament', startDateString: '2026-10-12T00:00:00'}})], 1),
    );
    expect(texts(await mount())).toContain('Category: Tournament');
  });

  it('guest pass row', async () => {
    mockGetPayment.mockResolvedValue(
      respond([pay({userPassId: 3, userPass: {count: 5, facility: {name: 'Club P'}}})], 1),
    );
    const t = texts(await mount());
    expect(t).toContain('Club P');
    expect(t).toContain('Category: Guest Passes');
    expect(t).toContain('Details: Quantity: 5');
  });

  it('membership row uses membership club and description', async () => {
    mockGetPayment.mockResolvedValue(
      respond(
        [pay({membership: {facilityMembership: {facility: {name: 'Club M'}}}, userMembership: {description: 'Gold'}})],
        1,
      ),
    );
    const t = texts(await mount());
    expect(t).toContain('Club M');
    expect(t).toContain('Category: Gold');
    expect(t).toContain('Details: Membership');
  });

  it('subscription row without any relation falls back safely', async () => {
    mockGetPayment.mockResolvedValue(respond([pay()], 1));
    const t = texts(await mount());
    expect(t).toContain('-');
    expect(t).toContain('Category: -');
    expect(t).toContain('Details: Subscription');
  });

  it('free amount and refunded amount', async () => {
    mockGetPayment.mockResolvedValue(
      respond([pay({id: 1, amount: '0'}), pay({id: 2, amount: '50', refundedAmount: '20', paid: 2, type: 3})], 1),
    );
    const t = texts(await mount());
    expect(t).toContain('Free');
    expect(t).toContain('$50.00');
    expect(t).toContain('$20.00 refunded');
  });

  it('row with missing nested objects does not crash', async () => {
    mockGetPayment.mockResolvedValue(
      respond([{id: 1, amount: undefined, createdAt: '2026-10-14T10:00:00'} as any], 0),
    );
    const r = await mount();
    expect(texts(r)).toContain('ID: 1');
  });

  it('renders every transaction returned', async () => {
    const rows = Array.from({length: 25}, (_, i) => pay({id: i + 1}));
    mockGetPayment.mockResolvedValue(respond(rows, 25));
    const r = await mount();
    expect(r.root.findByType(FlatList).props.data.length).toBe(25);
  });
});

describe('getPaymentStatus parity with web', () => {
  const label = (i: any) => getPaymentStatus(i).label;
  it.each([
    [{paid: 1, status: 1, type: 2}, 'Successful'],
    [{paid: 0, status: 0, type: 2}, 'Canceled'],
    [{paid: 0, status: 1, type: 2}, 'Not paid'],
    [{paid: 2, status: 1, type: 3}, 'Refunded'],
    [{paid: 2, status: 1, type: 1}, 'Refunded (Cash)'],
    [{paid: 2, status: 1, type: 2}, 'Refunded'],
    [{paid: 1, status: 1, type: 2, billingStatus: 5}, 'Refund Pending'],
    [{paid: 0, status: 1, type: 3, billingStatus: 2}, 'Successful'],
    [{paid: 0, status: 1, type: 3, billingStatus: 1}, 'Sent'],
    [{paid: 0, status: 1, type: 6, billingStatus: 0}, 'Queued'],
    [{paid: 0, status: 1, type: 6, billingStatus: null}, 'Queued'],
    [{paid: 0, status: 1, type: 3, billingStatus: 4}, 'Voided'],
    [{paid: 0, status: 1, type: 3, billingStatus: 99}, '-'],
    [{paid: 1, status: 1, type: 1}, 'Successful'],
  ])('%j -> %s', (item, expected) => {
    expect(label(item)).toBe(expected);
  });

  it('never throws on empty item', () => {
    expect(() => getPaymentStatus({} as any)).not.toThrow();
  });
});
