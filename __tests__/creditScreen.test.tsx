/** Credit screen: charging credit must record it (userId/method/note), reflect balance + history, and report failures. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FlatList, TextInput} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => ({
  ...require('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k})};
});

jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn()})}));

const mockInit = jest.fn();
const mockPresent = jest.fn();
jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({initPaymentSheet: (...a: any[]) => mockInit(...a), presentPaymentSheet: (...a: any[]) => mockPresent(...a)}),
}));
const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));

const mockBalance = jest.fn();
const mockHistory = jest.fn();
const mockIntent = jest.fn();
const mockAdd = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  __esModule: true,
  getCreditBalanceAction: (...a: any[]) => mockBalance(...a),
  getCreditHistoryAction: (...a: any[]) => mockHistory(...a),
  createCreditPaymentIntentAction: (...a: any[]) => mockIntent(...a),
  addCreditAction: (...a: any[]) => mockAdd(...a),
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 3, stripeAccount: {stripeAccountId: 'acct_1'}}},
  userReducer: {userInfo: {userId: 9, firstName: 'Al', email: 'a@b.c'}},
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
}));
jest.mock('../src/components/MyHeader', () => () => null);

import Credit from '../src/screens/profile/Credit';

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
};
const mount = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<Credit />);
  });
  await flush();
  return r;
};
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => n.children.join(''));
const openModal = async (r: ReactTestRenderer.ReactTestRenderer) => {
  const btn = r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.title === 'Charge Credit')[0];
  await act(async () => btn.props.onPress());
};
const typeAmount = async (r: ReactTestRenderer.ReactTestRenderer, v: string, note?: string) => {
  if (r.root.findAllByType(TextInput).length === 0) await openModal(r);
  const inputs = r.root.findAllByType(TextInput);
  await act(async () => inputs[0].props.onChangeText(v));
  if (note !== undefined) await act(async () => inputs[1].props.onChangeText(note));
};
const payBtn = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.title?.startsWith('Pay'))[0];
const pay = async (r: ReactTestRenderer.ReactTestRenderer) => {
  await act(async () => {
    await payBtn(r).props.onPress();
  });
  await flush();
};

beforeEach(() => {
  [mockInit, mockPresent, mockToast, mockBalance, mockHistory, mockIntent, mockAdd].forEach(m => m.mockReset());
  mockBalance.mockResolvedValue(0);
  mockHistory.mockResolvedValue({data: [], totalCount: 0});
  mockIntent.mockResolvedValue({clientSecret: 'pi_123_secret_abc'});
  mockInit.mockResolvedValue({});
  mockPresent.mockResolvedValue({});
  mockAdd.mockResolvedValue(true);
});

describe('Credit display', () => {
  it('shows balance and history with correct signs per type', async () => {
    mockBalance.mockResolvedValue(125.5);
    mockHistory.mockResolvedValue({
      data: [
        {id: 1, type: 1, amount: '50.00', note: 'Top up', createdAt: '2026-10-14T10:00:00'},
        {id: 2, type: 0, amount: '20.00', note: 'Court', createdAt: '2026-10-13T10:00:00'},
      ],
      totalCount: 2,
    });
    const t = texts(await mount());
    expect(t).toContain('$125.50');
    expect(t).toContain('+$50.00');
    expect(t).toContain('-$20.00');
    expect(t).not.toContain('+$20.00');
  });

  it('empty history shows empty text and $0.00', async () => {
    const t = texts(await mount());
    expect(t).toContain('$0.00');
    expect(t).toContain('No transactions yet.');
  });

  it('paginates using the total count and stops when all rows are loaded', async () => {
    const rows = (s: number, n: number) => Array.from({length: n}, (_, i) => ({id: s + i, type: 1, amount: 1}));
    mockHistory.mockResolvedValueOnce({data: rows(1, 20), totalCount: 25});
    const r = await mount();
    mockHistory.mockResolvedValueOnce({data: rows(21, 5), totalCount: 25});
    await act(async () => r.root.findByType(FlatList).props.onEndReached());
    await flush();
    expect(mockHistory).toHaveBeenLastCalledWith(3, 2);
    expect(r.root.findByType(FlatList).props.data.length).toBe(25);
    await act(async () => r.root.findByType(FlatList).props.onEndReached());
    await flush();
    expect(mockHistory).toHaveBeenCalledTimes(2);
  });
});

describe('Charging credit', () => {
  it('records the credit with userId, method-bound payload, note default and refreshes balance + history', async () => {
    const r = await mount();
    mockBalance.mockResolvedValue(25);
    mockHistory.mockResolvedValue({data: [{id: 9, type: 1, amount: '25.00', note: 'Self top-up'}], totalCount: 1});
    await typeAmount(r, '25');
    await pay(r);
    expect(mockIntent).toHaveBeenCalledWith(25, 3, 9, 'Self top-up');
    expect(mockAdd).toHaveBeenCalledWith({
      amount: 25,
      note: 'Self top-up',
      paymentIntentId: 'pi_123',
      facilityId: 3,
      userId: 9,
    });
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'success'}));
    expect(texts(r)).toContain('$25.00');
    expect(texts(r)).toContain('+$25.00');
  });

  it('uses the typed note', async () => {
    const r = await mount();
    await typeAmount(r, '10', '  monthly  ');
    await pay(r);
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({note: 'monthly'}));
  });

  it.each([
    ['10,5', 10.5],
    ['10.555', 10.56],
    ['0.5', 0.5],
  ])('amount "%s" is normalised to %s', async (input, expected) => {
    const r = await mount();
    await typeAmount(r, input);
    await pay(r);
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({amount: expected}));
    expect(mockIntent.mock.calls[0][0]).toBe(expected);
  });

  it.each(['', '0', '0.49', 'abc', '-5'])('amount "%s" cannot be paid', async input => {
    const r = await mount();
    await typeAmount(r, input);
    expect(payBtn(r).props.disabled).toBe(true);
  });

  it('pay is disabled when the club has no Stripe account', async () => {
    const saved = mockState.clubReducer.clubInfo;
    mockState.clubReducer.clubInfo = {id: 3};
    const r = await mount();
    await typeAmount(r, '10');
    expect(payBtn(r).props.disabled).toBe(true);
    mockState.clubReducer.clubInfo = saved;
  });

  it('SUCCESS toast is NOT shown and an error is displayed when the credit record fails after payment', async () => {
    mockAdd.mockRejectedValue({response: {data: {message: 'Self credit top-ups must be paid online'}}});
    const r = await mount();
    await typeAmount(r, '25');
    await pay(r);
    expect(mockToast).not.toHaveBeenCalled();
    const t = texts(r).join(' ');
    expect(t).toContain('Payment received but credit was not added');
    expect(t).toContain('Self credit top-ups must be paid online');
    expect(mockBalance.mock.calls.length).toBeGreaterThan(1);
  });

  it('validation-array messages from the backend are joined', async () => {
    mockAdd.mockRejectedValue({response: {data: {message: ['note should not be empty', 'userId must be a number']}}});
    const r = await mount();
    await typeAmount(r, '5');
    await pay(r);
    expect(texts(r).join(' ')).toContain('note should not be empty, userId must be a number');
  });

  it('payment sheet cancelled: no credit recorded, error shown, modal stays', async () => {
    mockPresent.mockResolvedValue({error: {message: 'Canceled'}});
    const r = await mount();
    await typeAmount(r, '10');
    await pay(r);
    expect(mockAdd).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
    expect(texts(r)).toContain('Canceled');
  });

  it('payment sheet init error: no credit recorded', async () => {
    mockInit.mockResolvedValue({error: {message: 'init failed'}});
    const r = await mount();
    await typeAmount(r, '10');
    await pay(r);
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
    expect(texts(r)).toContain('init failed');
  });

  it('payment intent creation fails: shows backend message, nothing recorded', async () => {
    mockIntent.mockRejectedValue({response: {data: {message: 'Club payment account is not configured'}}});
    const r = await mount();
    await typeAmount(r, '10');
    await pay(r);
    expect(mockInit).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
    expect(texts(r)).toContain('Club payment account is not configured');
  });

  it('failed charge is retryable (button re-enabled)', async () => {
    mockPresent.mockResolvedValueOnce({error: {message: 'Canceled'}});
    const r = await mount();
    await typeAmount(r, '10');
    await pay(r);
    expect(payBtn(r).props.disabled).toBe(false);
    await pay(r);
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it('double press only creates one payment intent', async () => {
    let release!: (v: any) => void;
    mockIntent.mockImplementation(() => new Promise(res => (release = res)));
    const r = await mount();
    await typeAmount(r, '10');
    await act(async () => {
      payBtn(r).props.onPress();
      payBtn(r).props.onPress();
    });
    await act(async () => release({clientSecret: 'pi_1_secret_x'}));
    await flush();
    expect(mockIntent).toHaveBeenCalledTimes(1);
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it('form is cleared after a successful charge', async () => {
    const r = await mount();
    await typeAmount(r, '10', 'n');
    await pay(r);
    expect(r.root.findAllByType(TextInput).length).toBe(0);
    await openModal(r);
    const inputs = r.root.findAllByType(TextInput);
    expect(inputs[0].props.value).toBe('');
    expect(inputs[1].props.value).toBe('');
  });
});
