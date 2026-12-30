/** Saved-card add/list flow on the reservation checkout: self and admin-for-member, response shapes, Stripe outcomes, stale responses. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  const t = (k: string, o?: any) => {
    let s: string = en[k] ?? k;
    if (o && typeof o === 'object') s = s.replace(/{{(\w+)}}/g, (_m, v) => String(o[v] ?? ''));
    return s;
  };
  return {useTranslation: () => ({t, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn(), goBack: jest.fn()};
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => mockNav}));

const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));

const mockInit = jest.fn();
const mockPresent = jest.fn();
const mockRetrieve = jest.fn();
jest.mock('@stripe/stripe-react-native', () => ({
  isPlatformPaySupported: async () => false,
  useStripe: () => ({
    initPaymentSheet: (...a: any[]) => mockInit(...a),
    presentPaymentSheet: (...a: any[]) => mockPresent(...a),
    retrieveSetupIntent: (...a: any[]) => mockRetrieve(...a),
  }),
}));

const mockGetCards = jest.fn();
const mockSetupSelf = jest.fn();
const mockSetupMember = jest.fn();
const mockConfirmCard = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addReservationRentalAction: jest.fn(),
  confirmUserCardAction: (...a: any[]) => mockConfirmCard(...a),
  getCreditBalanceAction: async () => 0,
  getFacilityMembersSearchAction: jest.fn(),
  getRentalFreeSessionStatusAction: async () => null,
  getReservationRentalsAction: async () => ({data: []}),
  getResourcesRentalsAction: async () => ({data: []}),
  getUserCardsAction: (...a: any[]) => mockGetCards(...a),
  initiateSplitPaymentAction: jest.fn(),
  previewReservationEditAction: jest.fn(),
  setupMemberCardAction: (...a: any[]) => mockSetupMember(...a),
  setupSelfCardAction: (...a: any[]) => mockSetupSelf(...a),
  updateReservationCourtAction: jest.fn(),
}));
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {post: jest.fn()}}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, timeFormat: 24, paymentModelId: 0, workHours: [{}]}},
  userReducer: {
    userInfo: {userId: 9, firstName: 'Me', email: 'me@x.com'},
    userMemberships: [],
    userClubs: [{facilityId: 1, admin: 0}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/redux/actions/clubActions', () => ({setReservationRentals: jest.fn()}));
jest.mock('../src/hooks/useTaxQuote', () => () => ({taxAmount: 0, included: false}));
const mockPerm = {canManageReservation: false};
jest.mock('../src/utils/useFacilityPermission', () => ({useFacilityPermission: () => mockPerm}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({safeArea: {}, rowBetween: {}}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('../src/constants/data', () => ({RentalsData: new Proxy([], {get: () => ({icon: null})})}));
jest.mock('../src/utils/functions', () => ({
  getTodayStartTimestamp: () => Date.now(),
  getDayOfWeek: () => 'monday',
  itemSize: () => 100,
  generateCourtTime: () => ({times: [], formattedTimes: []}),
}));
jest.mock('../src/assets/icons', () => ({
  ChevronDownSvg: () => null,
  ClockLinearSvg: () => null,
  CloseSvg: () => null,
  ProgramCalendarSvg: () => null,
}));
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/Spinner', () => () => {
  const {Text: T} = require('react-native');
  return <T>spinner</T>;
});
jest.mock('../src/components/ScrollLayout', () => ({children}: any) => children);
jest.mock('../src/components/CheckOut', () => () => null);
jest.mock('../src/components/Button', () => () => null);
jest.mock('../src/components/Quantity', () => () => null);
jest.mock('../src/components/DateRangePill', () => () => null);
jest.mock('../src/components/ConfirmModal', () => () => null);
jest.mock('../src/components/WeeklyCalendar', () => () => null);
jest.mock('../src/components/PaymentMethodSelector', () => () => null);
jest.mock('../src/components/FreeSessionCard', () => ({
  __esModule: true,
  default: () => null,
  FreeSessionNotice: () => null,
  formatFreeSessionMax: () => '',
}));
const mockPicker: {props: any} = {props: null};
jest.mock('../src/components/ReserveForPicker', () => (p: any) => {
  mockPicker.props = p;
  return null;
});

import ReserveRentalDetail from '../src/screens/home/ReserveRentalDetail';

const resource = () => ({
  id: 3,
  name: 'Racket',
  cost: '5',
  costPerDay: null,
  capacity: 3,
  status: 1,
  maxReservation: 4,
  freeSessionsEnabled: 0,
  type: {id: 2},
});

const card = (over: any = {}) => ({
  id: 1,
  label: 'Visa •••• 4242',
  brand: 'Visa',
  last4: '4242',
  exp: '12/30',
  stripeCustomerId: 'cus_1',
  stripePaymentMethodId: 'pm_1',
  status: 1,
  ...over,
});

let tree: ReactTestRenderer.ReactTestRenderer;
const flush = async () => {
  await act(async () => {
    await new Promise<void>(r => setImmediate(() => r()));
  });
};

const mount = async () => {
  await act(async () => {
    tree = ReactTestRenderer.create(<ReserveRentalDetail route={{params: {item: resource()}} as any} />);
  });
  await flush();
  await flush();
};

const flat = (c: any): string => (Array.isArray(c) ? c.map(flat).join('') : c == null ? '' : String(c));
const texts = () => tree.root.findAllByType(Text).map(n => flat(n.props.children));
const hasText = (s: string) => texts().includes(s);

const pressableOf = (label: string) => {
  let node: any = tree.root.findAllByType(Text).find(t => flat(t.props.children) === label);
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  return node;
};
const tapAddNew = async () => {
  await act(async () => {
    pressableOf('Add new').props.onPress();
  });
  await flush();
  await flush();
};
const selectAdmin = async (member: any) => {
  await act(async () => mockPicker.props.onSelect(member));
  await flush();
  await flush();
};

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return {promise, resolve};
};

const setupOk = {clientSecret: 'seti_secret', customerId: 'cus_new'};

beforeEach(() => {
  jest.clearAllMocks();
  mockPicker.props = null;
  mockPerm.canManageReservation = false;
  mockState.userReducer.userInfo = {userId: 9, firstName: 'Me', email: 'me@x.com'};
  mockGetCards.mockResolvedValue([]);
  mockSetupSelf.mockResolvedValue(setupOk);
  mockSetupMember.mockResolvedValue(setupOk);
  mockInit.mockResolvedValue({});
  mockPresent.mockResolvedValue({});
  mockRetrieve.mockResolvedValue({setupIntent: {paymentMethodId: 'pm_new'}});
  mockConfirmCard.mockResolvedValue({id: 5});
});

afterEach(() => {
  act(() => tree?.unmount());
});

describe('listing saved cards', () => {
  it('loads the signed-in member cards on open and shows the empty state when none exist', async () => {
    await mount();
    expect(mockGetCards).toHaveBeenCalledWith(9);
    expect(hasText('No saved cards. Add a card to continue.')).toBe(true);
  });

  it('shows cards returned as a plain array with label and expiry', async () => {
    mockGetCards.mockResolvedValue([card()]);
    await mount();
    expect(hasText('Visa •••• 4242')).toBe(true);
    expect(hasText('Expires 12/30')).toBe(true);
    expect(hasText('No saved cards. Add a card to continue.')).toBe(false);
  });

  it('shows cards wrapped in {data: [...]}', async () => {
    mockGetCards.mockResolvedValue({data: [card({id: 2, label: 'Mastercard •••• 1111'})]});
    await mount();
    expect(hasText('Mastercard •••• 1111')).toBe(true);
  });

  it('falls back to last4 when the label is missing and hides expiry when absent', async () => {
    mockGetCards.mockResolvedValue([card({label: undefined, exp: undefined})]);
    await mount();
    expect(hasText('•••• 4242')).toBe(true);
    expect(texts().some(s => s.startsWith('Expires'))).toBe(false);
  });

  it.each([
    ['null', null],
    ['an object without a list', {message: 'ok'}],
    ['undefined', undefined],
  ])('does not crash and shows the empty state when the API returns %s', async (_n, value) => {
    mockGetCards.mockResolvedValue(value);
    await mount();
    expect(hasText('No saved cards. Add a card to continue.')).toBe(true);
  });

  it('lists several cards and lets the member select and deselect one', async () => {
    mockGetCards.mockResolvedValue([card(), card({id: 2, label: 'Amex •••• 0005', exp: '01/31'})]);
    await mount();
    expect(hasText('Visa •••• 4242')).toBe(true);
    expect(hasText('Amex •••• 0005')).toBe(true);
    await act(async () => pressableOf('Visa •••• 4242').props.onPress());
    expect(hasText('✓ Card selected — will be charged on Reserve.')).toBe(true);
    await act(async () => pressableOf('Visa •••• 4242').props.onPress());
    expect(hasText('✓ Card selected — will be charged on Reserve.')).toBe(false);
  });

  it('shows a spinner while cards load', async () => {
    const d = deferred<any>();
    mockGetCards.mockReturnValue(d.promise);
    await mount();
    expect(hasText('spinner')).toBe(true);
    await act(async () => d.resolve([card()]));
    await flush();
    expect(hasText('spinner')).toBe(false);
    expect(hasText('Visa •••• 4242')).toBe(true);
  });
});

describe('adding a card as the member (self)', () => {
  it('confirms the new card on the server and then shows it in the list', async () => {
    mockGetCards.mockResolvedValueOnce([]).mockResolvedValue([card({id: 7, label: 'Visa •••• 4242'})]);
    await mount();
    expect(hasText('No saved cards. Add a card to continue.')).toBe(true);

    await tapAddNew();

    expect(mockSetupSelf).toHaveBeenCalledTimes(1);
    expect(mockSetupMember).not.toHaveBeenCalled();
    expect(mockInit).toHaveBeenCalledWith(
      expect.objectContaining({setupIntentClientSecret: 'seti_secret', merchantDisplayName: 'CourtMatch'}),
    );
    expect(mockRetrieve).toHaveBeenCalledWith('seti_secret');
    expect(mockConfirmCard).toHaveBeenCalledWith(9, {customerId: 'cus_new', paymentMethodId: 'pm_new'});
    expect(mockGetCards).toHaveBeenCalledTimes(2);
    expect(hasText('Visa •••• 4242')).toBe(true);
    expect(hasText('No saved cards. Add a card to continue.')).toBe(false);
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('reads setup data wrapped in {data: {...}}', async () => {
    mockSetupSelf.mockResolvedValue({data: setupOk});
    await mount();
    await tapAddNew();
    expect(mockConfirmCard).toHaveBeenCalledWith(9, {customerId: 'cus_new', paymentMethodId: 'pm_new'});
  });

  it('uses setupIntent.paymentMethod.id when paymentMethodId is absent', async () => {
    mockRetrieve.mockResolvedValue({setupIntent: {paymentMethod: {id: 'pm_nested'}}});
    await mount();
    await tapAddNew();
    expect(mockConfirmCard).toHaveBeenCalledWith(9, {customerId: 'cus_new', paymentMethodId: 'pm_nested'});
  });

  it('passes the member name and email as default billing details', async () => {
    await mount();
    await tapAddNew();
    expect(mockInit).toHaveBeenCalledWith(
      expect.objectContaining({defaultBillingDetails: {name: 'Me', email: 'me@x.com'}}),
    );
  });

  it('does nothing visible and saves nothing when the member closes the Stripe sheet', async () => {
    mockPresent.mockResolvedValue({error: {code: 'Canceled', message: 'canceled'}});
    await mount();
    await tapAddNew();
    expect(mockRetrieve).not.toHaveBeenCalled();
    expect(mockConfirmCard).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockGetCards).toHaveBeenCalledTimes(1);
  });

  it('shows the Stripe error and saves nothing when the card is declined', async () => {
    mockPresent.mockResolvedValue({error: {code: 'Failed', message: 'Your card was declined'}});
    await mount();
    await tapAddNew();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Your card was declined'});
    expect(mockConfirmCard).not.toHaveBeenCalled();
  });

  it('shows the Stripe error when the sheet fails to initialise', async () => {
    mockInit.mockResolvedValue({error: {message: 'init failed'}});
    await mount();
    await tapAddNew();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'init failed'});
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockConfirmCard).not.toHaveBeenCalled();
  });

  it.each([
    ['null', null],
    ['no clientSecret', {customerId: 'cus_new'}],
  ])('shows payment failed when the setup call returns %s', async (_n, value) => {
    mockSetupSelf.mockResolvedValue(value);
    await mount();
    await tapAddNew();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Payment failed'});
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('shows payment failed and skips confirm when Stripe returns no payment method id', async () => {
    mockRetrieve.mockResolvedValue({setupIntent: {}});
    await mount();
    await tapAddNew();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Payment failed'});
    expect(mockConfirmCard).not.toHaveBeenCalled();
  });

  it('shows payment failed and does not reload cards when the server rejects the confirm', async () => {
    mockConfirmCard.mockResolvedValue(null);
    await mount();
    await tapAddNew();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Payment failed'});
    expect(mockGetCards).toHaveBeenCalledTimes(1);
  });

  it('ignores a second tap while a card is being added', async () => {
    const d = deferred<any>();
    mockSetupSelf.mockReturnValue(d.promise);
    await mount();
    await act(async () => {
      pressableOf('Add new').props.onPress();
      pressableOf('Add new').props.onPress();
    });
    expect(mockSetupSelf).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve(setupOk));
    await flush();
    await flush();
    expect(mockConfirmCard).toHaveBeenCalledTimes(1);
  });

  it('lets the member add another card after a failed attempt', async () => {
    mockPresent.mockResolvedValueOnce({error: {code: 'Failed', message: 'declined'}}).mockResolvedValue({});
    await mount();
    await tapAddNew();
    expect(mockConfirmCard).not.toHaveBeenCalled();
    await tapAddNew();
    expect(mockConfirmCard).toHaveBeenCalledTimes(1);
  });

  it('does not start without a signed-in user id', async () => {
    mockState.userReducer.userInfo = {firstName: 'Me'};
    await mount();
    expect(mockGetCards).not.toHaveBeenCalled();
    await act(async () => {
      await pressableOf('Add new').props.onPress();
    });
    expect(mockSetupSelf).not.toHaveBeenCalled();
  });
});

describe('admin adding and viewing a card for another member', () => {
  beforeEach(() => {
    mockPerm.canManageReservation = true;
  });

  it('loads the selected member cards, not the admin cards', async () => {
    mockGetCards.mockImplementation(async (id: number) =>
      id === 55 ? [card({id: 55, label: 'Member Visa •••• 5555'})] : [card({id: 9, label: 'Admin Visa •••• 9999'})],
    );
    await mount();
    expect(hasText('Admin Visa •••• 9999')).toBe(true);
    await selectAdmin({id: 55, firstName: 'Mem', lastName: 'Ber'});
    expect(mockGetCards).toHaveBeenLastCalledWith(55);
    expect(hasText('Member Visa •••• 5555')).toBe(true);
    expect(hasText('Admin Visa •••• 9999')).toBe(false);
  });

  it('creates the setup under the member and confirms the card for that member', async () => {
    await mount();
    await selectAdmin({id: 55});
    await tapAddNew();
    expect(mockSetupMember).toHaveBeenCalledWith(55);
    expect(mockSetupSelf).not.toHaveBeenCalled();
    expect(mockConfirmCard).toHaveBeenCalledWith(55, {customerId: 'cus_new', paymentMethodId: 'pm_new'});
  });

  it('goes back to the admin own cards when the member is cleared', async () => {
    mockGetCards.mockImplementation(async (id: number) =>
      id === 55 ? [card({id: 55, label: 'Member Visa •••• 5555'})] : [card({id: 9, label: 'Admin Visa •••• 9999'})],
    );
    await mount();
    await selectAdmin({id: 55});
    await act(async () => mockPicker.props.onClear());
    await flush();
    await flush();
    expect(mockGetCards).toHaveBeenLastCalledWith(9);
    expect(hasText('Admin Visa •••• 9999')).toBe(true);
    expect(hasText('Member Visa •••• 5555')).toBe(false);
  });

  it('drops a slow response for the previous member after switching members', async () => {
    const slow = deferred<any>();
    mockGetCards.mockImplementation((id: number) => {
      if (id === 55) return slow.promise;
      if (id === 66) return Promise.resolve([card({id: 66, label: 'Second Visa •••• 6666'})]);
      return Promise.resolve([]);
    });
    await mount();
    await selectAdmin({id: 55});
    await selectAdmin({id: 66});
    expect(hasText('Second Visa •••• 6666')).toBe(true);
    await act(async () => slow.resolve([card({id: 55, label: 'First Visa •••• 5555'})]));
    await flush();
    expect(hasText('First Visa •••• 5555')).toBe(false);
    expect(hasText('Second Visa •••• 6666')).toBe(true);
    expect(hasText('spinner')).toBe(false);
  });

  it('clears the selected card when the member changes', async () => {
    mockGetCards.mockResolvedValue([card()]);
    await mount();
    await act(async () => pressableOf('Visa •••• 4242').props.onPress());
    expect(hasText('✓ Card selected — will be charged on Reserve.')).toBe(true);
    await selectAdmin({id: 55});
    expect(hasText('✓ Card selected — will be charged on Reserve.')).toBe(false);
  });
});
