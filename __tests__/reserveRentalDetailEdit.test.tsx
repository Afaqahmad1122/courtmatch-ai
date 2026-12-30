/** ReserveRentalDetail edit mode: prefill, own-booking exclusion, preview/payment/refund paths, errors, and create-mode regression. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {StyleSheet, Text} from 'react-native';
import moment from 'moment';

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
jest.mock('@stripe/stripe-react-native', () => ({
  isPlatformPaySupported: async () => false,
  useStripe: () => ({
    initPaymentSheet: (...a: any[]) => mockInit(...a),
    presentPaymentSheet: (...a: any[]) => mockPresent(...a),
    retrieveSetupIntent: jest.fn(),
  }),
}));

const mockPreview = jest.fn();
const mockUpdate = jest.fn();
const mockAdd = jest.fn();
const mockResources = jest.fn();
const mockRentals = jest.fn();
const mockFreeStatus = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addReservationRentalAction: (...a: any[]) => mockAdd(...a),
  confirmUserCardAction: jest.fn(),
  getCreditBalanceAction: async () => 0,
  getFacilityMembersSearchAction: jest.fn(),
  getRentalFreeSessionStatusAction: (...a: any[]) => mockFreeStatus(...a),
  getReservationRentalsAction: (...a: any[]) => mockRentals(...a),
  getResourcesRentalsAction: (...a: any[]) => mockResources(...a),
  getUserCardsAction: async () => [],
  initiateSplitPaymentAction: jest.fn(),
  previewReservationEditAction: (...a: any[]) => mockPreview(...a),
  setupMemberCardAction: jest.fn(),
  setupSelfCardAction: jest.fn(),
  updateReservationCourtAction: (...a: any[]) => mockUpdate(...a),
}));
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {post: jest.fn()}}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, timeFormat: 24, paymentModelId: 0, workHours: [{}]}},
  userReducer: {userInfo: {userId: 9, firstName: 'Me'}, userMemberships: [], userClubs: [{facilityId: 1, admin: 0}]},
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
  generateCourtTime: () => {
    const formattedTimes: {time: string; from: string; to: string}[] = [];
    for (let m = 8 * 60; m < 14 * 60; m += 30) {
      const f = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
      formattedTimes.push({time: `${f(m)} - ${f(m + 30)}`, from: f(m), to: f(m + 30)});
    }
    return {times: [], formattedTimes};
  },
}));
jest.mock('../src/assets/icons', () => ({
  ChevronDownSvg: () => null,
  ClockLinearSvg: () => null,
  CloseSvg: () => null,
  ProgramCalendarSvg: () => null,
}));
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/Spinner', () => () => null);
jest.mock('../src/components/ScrollLayout', () => ({children}: any) => children);
jest.mock('../src/components/CheckOut', () => () => null);

const mockButton: {props: any} = {props: null};
jest.mock('../src/components/Button', () => (p: any) => {
  mockButton.props = p;
  return null;
});
const mockQty: {props: any} = {props: null};
jest.mock('../src/components/Quantity', () => (p: any) => {
  mockQty.props = p;
  return null;
});
const mockDate: {pills: Record<string, any>} = {pills: {}};
jest.mock('../src/components/DateRangePill', () => (p: any) => {
  mockDate.pills[p.label] = p;
  return null;
});
const mockConfirm: {props: any} = {props: null};
jest.mock('../src/components/ConfirmModal', () => (p: any) => {
  mockConfirm.props = p;
  return null;
});
jest.mock('../src/components/WeeklyCalendar', () => () => null);
jest.mock('../src/components/ReserveForPicker', () => () => {
  const {Text: T} = require('react-native');
  return <T>reserve-for-picker</T>;
});
jest.mock('../src/components/PaymentMethodSelector', () => () => {
  const {Text: T} = require('react-native');
  return <T>payment-selector</T>;
});
jest.mock('../src/components/FreeSessionCard', () => {
  const {Text: T} = require('react-native');
  return {
    __esModule: true,
    default: () => <T>free-card</T>,
    FreeSessionNotice: () => null,
    formatFreeSessionMax: () => '',
  };
});

import ReserveRentalDetail from '../src/screens/home/ReserveRentalDetail';
import {myColors} from '../src/constants/theme';

const DAY = moment().add(2, 'days').format('YYYY-MM-DD');
const DAY2 = moment().add(3, 'days').format('YYYY-MM-DD');
const DAY3 = moment().add(4, 'days').format('YYYY-MM-DD');

const resource = (over: any = {}) => ({
  id: 3,
  name: 'Racket',
  cost: '5',
  costPerDay: null,
  capacity: 3,
  status: 1,
  maxReservation: 4,
  freeSessionsEnabled: 0,
  type: {id: 2},
  ...over,
});
const booking = (over: any = {}) => ({
  id: 77,
  userId: 9,
  resourceId: 3,
  status: 1,
  count: 1,
  startTime: `${DAY} 10:00:00`,
  endTime: `${DAY} 11:00:00`,
  ...over,
});
const other = (over: any = {}) => ({
  id: 88,
  userId: 5,
  resourceId: 3,
  status: 1,
  count: 3,
  startTime: `${DAY} 12:00:00`,
  endTime: `${DAY} 13:00:00`,
  ...over,
});

let tree: ReactTestRenderer.ReactTestRenderer;
const flush = async () => {
  await act(async () => {
    await new Promise<void>(r => setImmediate(() => r()));
  });
};

const mount = async (params: any) => {
  mockButton.props = null;
  await act(async () => {
    tree = ReactTestRenderer.create(<ReserveRentalDetail route={{params} as any} />);
  });
  await flush();
  await flush();
};

const texts = () => tree.root.findAllByType(Text).map(n => n.props.children);

const pressableOf = (label: string) => {
  let node: any = tree.root.findAllByType(Text).find(t => t.props.children === label);
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  return node;
};
const slotBg = (label: string) => {
  const p = pressableOf(label);
  return StyleSheet.flatten(p.props.style).backgroundColor;
};
const pressSlot = async (label: string) => {
  const p = pressableOf(label);
  await act(async () => p.props.onPress());
};
const submit = async () => {
  await act(async () => {
    mockButton.props.onPress();
  });
  await flush();
};

const pressAlert = async (label: string) => {
  const handler = label === 'Confirm' ? mockConfirm.props.onConfirm : mockConfirm.props.onCancel;
  await act(async () => handler());
  await flush();
};

beforeEach(() => {
  jest.clearAllMocks();
  mockConfirm.props = null;
  mockPerm.canManageReservation = false;
  mockResources.mockResolvedValue({data: [resource()]});
  mockRentals.mockResolvedValue({data: [booking(), other()]});
  mockFreeStatus.mockResolvedValue(null);
  mockPreview.mockResolvedValue({delta: 0, paymentIntent: null});
  mockUpdate.mockResolvedValue({status: 200});
  mockInit.mockResolvedValue({});
  mockPresent.mockResolvedValue({});
});

afterEach(() => {
  act(() => tree?.unmount());
});

const editParams = (over: any = {}) => ({item: resource(), mitem: booking(), refetch: jest.fn(), ...over});

describe('edit mode: prefill and UI', () => {
  it('prefills the booked slots, keeps Update disabled until something changes', async () => {
    await mount(editParams());
    expect(slotBg('10:00 - 10:30')).toBe(myColors.primary60);
    expect(slotBg('10:30 - 11:00')).toBe(myColors.primary60);
    expect(slotBg('09:30 - 10:00')).not.toBe(myColors.primary60);
    expect(slotBg('11:00 - 11:30')).not.toBe(myColors.primary60);
    expect(mockButton.props.title).toBe('Update');
    expect(mockButton.props.disabled).toBe(true);
    expect(mockQty.props.count).toBe(1);
  });

  it('does not treat the rental being edited as a conflict, but still blocks other bookings', async () => {
    mockRentals.mockResolvedValue({data: [booking({count: 3}), other()]});
    await mount(editParams({mitem: booking({count: 3})}));
    expect(pressableOf('10:00 - 10:30').props.disabled).toBe(false);
    expect(pressableOf('12:00 - 12:30').props.disabled).toBe(true);
  });

  it('hides payment selector, reserve-for picker and free-session card', async () => {
    mockPerm.canManageReservation = true;
    await mount(editParams({item: resource({freeSessionsEnabled: 1})}));
    const t = texts();
    expect(t).not.toContain('payment-selector');
    expect(t).not.toContain('reserve-for-picker');
    expect(t).not.toContain('free-card');
    expect(mockFreeStatus).not.toHaveBeenCalled();
  });

  it('enables Update after extending the time, and disables again when reverted', async () => {
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    expect(mockButton.props.disabled).toBe(false);
    await pressSlot('11:00 - 11:30');
    expect(mockButton.props.disabled).toBe(true);
  });

  it('enables Update when only the quantity changes', async () => {
    await mount(editParams());
    await act(async () => mockQty.props.setCount(2));
    expect(mockButton.props.disabled).toBe(false);
  });
});

describe('edit mode: submit paths', () => {
  it('price increase: previews, pays via payment sheet, then saves with the payment id', async () => {
    const params = editParams();
    mockPreview.mockResolvedValue({delta: 2.5, paymentIntent: 'pi_123_secret_abc', sessionId: 'pi_123'});
    await mount(params);
    await pressSlot('11:00 - 11:30');
    await submit();

    expect(mockPreview).toHaveBeenCalledWith(1, 77, {
      startTime: `${DAY} 10:00`,
      endTime: `${DAY} 11:30`,
      count: 1,
    });
    expect(mockInit.mock.calls[0][0].paymentIntentClientSecret).toBe('pi_123_secret_abc');
    expect(mockPresent).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate.mock.calls[0][1]).toMatchObject({id: 77, startTime: `${DAY} 10:00`, endTime: `${DAY} 11:30`, count: 1, sessionId: 'pi_123'});
    expect(params.refetch).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'success', text2: 'Rental updated successfully.'}));
  });

  it('falls back to the payment intent id from the client secret when sessionId is missing', async () => {
    mockPreview.mockResolvedValue({delta: 2.5, paymentIntent: 'pi_999_secret_zzz'});
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockUpdate.mock.calls[0][1].sessionId).toBe('pi_999');
  });

  it('payment sheet dismissed by the user: nothing saved, no error toast, button usable again', async () => {
    mockPreview.mockResolvedValue({delta: 2.5, paymentIntent: 'pi_1_secret_a', sessionId: 'pi_1'});
    mockPresent.mockResolvedValue({error: {code: 'Canceled', message: 'canceled'}});
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(mockButton.props.isLoading).toBe(false);
  });

  it('payment failure: shows the error and does not save', async () => {
    mockPreview.mockResolvedValue({delta: 2.5, paymentIntent: 'pi_1_secret_a', sessionId: 'pi_1'});
    mockPresent.mockResolvedValue({error: {code: 'Failed', message: 'Card declined'}});
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'Card declined'}));
  });

  it('price increase without a payment intent from the server: error, nothing saved', async () => {
    mockPreview.mockResolvedValue({delta: 2.5});
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('price decrease: asks for refund confirmation, saves only after confirm, no payment sheet', async () => {
    const params = editParams({mitem: booking({endTime: `${DAY} 12:00:00`})});
    mockPreview.mockResolvedValue({delta: -2.5});
    await mount(params);
    await pressSlot('11:30 - 12:00');
    await submit();

    expect(mockConfirm.props.visible).toBe(true);
    expect(mockConfirm.props.title).toBe('Confirm Change');
    expect(mockConfirm.props.message).toBe('A refund of $2.50 will be issued for this change.');
    expect(mockUpdate).not.toHaveBeenCalled();

    await pressAlert('Confirm');
    expect(mockConfirm.props.visible).toBe(false);
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate.mock.calls[0][1]).not.toHaveProperty('sessionId');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'success', text2: 'Rental updated. Refunded $2.50'}));
    expect(params.refetch).toHaveBeenCalled();
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it('price decrease: cancelling the confirmation saves nothing and re-enables the button', async () => {
    mockPreview.mockResolvedValue({delta: -2.5});
    await mount(editParams({mitem: booking({endTime: `${DAY} 12:00:00`})}));
    await pressSlot('11:30 - 12:00');
    await submit();
    await pressAlert('Cancel');
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(mockButton.props.isLoading).toBe(false);
  });

  it('no price change: confirmation says so and saves on confirm', async () => {
    mockPreview.mockResolvedValue({delta: 0});
    await mount(editParams());
    await act(async () => mockQty.props.setCount(2));
    await submit();
    expect(mockConfirm.props.message).toBe('This change does not affect the price.');
    await pressAlert('Confirm');
    expect(mockUpdate.mock.calls[0][1]).toMatchObject({id: 77, count: 2});
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({text2: 'Rental updated successfully.'}));
  });

  it('server rejects the preview (e.g. below minimum charge): shows its message, nothing saved', async () => {
    mockPreview.mockRejectedValue({message: 'The additional amount owed is below the $0.50 minimum online charge.'});
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'The additional amount owed is below the $0.50 minimum online charge.'}),
    );
    expect(mockButton.props.isLoading).toBe(false);
  });

  it('save request fails after payment: error shown, no navigation, no success toast', async () => {
    mockPreview.mockResolvedValue({delta: 2.5, paymentIntent: 'pi_1_secret_a', sessionId: 'pi_1'});
    mockUpdate.mockRejectedValue({message: 'Payment mismatch'});
    const params = editParams();
    await mount(params);
    await pressSlot('11:00 - 11:30');
    await submit();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'Payment mismatch'}));
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(params.refetch).not.toHaveBeenCalled();
  });

  it('save returns no response: error shown, no navigation', async () => {
    mockUpdate.mockResolvedValue(undefined);
    await mount(editParams());
    await act(async () => mockQty.props.setCount(2));
    await submit();
    await pressAlert('Confirm');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('slot taken by someone else right before submit: conflict toast, no preview, no payment', async () => {
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    mockRentals.mockResolvedValue({data: [booking(), other({startTime: `${DAY} 11:00:00`, endTime: `${DAY} 12:00:00`})]});
    await submit();
    expect(mockPreview).not.toHaveBeenCalled();
    expect(mockPresent).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: expect.stringContaining('already booked')}));
  });

  it('rental resource deactivated meanwhile: conflict toast, no preview', async () => {
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    mockResources.mockResolvedValue({data: [resource({status: 0})]});
    await submit();
    expect(mockPreview).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('double tap while submitting only previews once', async () => {
    let release: (v: any) => void = () => {};
    mockPreview.mockReturnValue(new Promise(r => (release = r)));
    await mount(editParams());
    await pressSlot('11:00 - 11:30');
    await act(async () => {
      mockButton.props.onPress();
      mockButton.props.onPress();
    });
    await flush();
    expect(mockPreview).toHaveBeenCalledTimes(1);
    await act(async () => release({delta: 0}));
    await flush();
  });
});

describe('edit mode: daily rental', () => {
  const dailyResource = resource({cost: null, costPerDay: '20'});
  const dailyBooking = booking({startTime: `${DAY} 09:00:00`, endTime: `${DAY2} 23:59:59`});

  it('prefills the date range, disabled until dates change, then previews the new range', async () => {
    mockRentals.mockResolvedValue({data: [dailyBooking]});
    mockPreview.mockResolvedValue({delta: 0});
    await mount(editParams({item: dailyResource, mitem: dailyBooking}));
    expect(mockDate.pills.from.date).toBe(DAY);
    expect(mockDate.pills.to.date).toBe(DAY2);
    expect(mockButton.props.title).toBe('Update');
    expect(mockButton.props.disabled).toBe(true);

    await act(async () => mockDate.pills.to.onPress());
    const navArgs = mockNav.navigate.mock.calls.find(c => c[0] === 'Dates')![1];
    await act(async () => navArgs.onConfirm(DAY, DAY3));
    await flush();
    expect(mockButton.props.disabled).toBe(false);

    await submit();
    expect(mockPreview).toHaveBeenCalledWith(1, 77, {
      startTime: `${DAY} 09:00:00`,
      endTime: `${DAY3} 23:59:59`,
      count: 1,
    });
  });
});

describe('create mode is unchanged', () => {
  it('shows Reserve, payment selector, no prefill and never touches the edit endpoints', async () => {
    await mount({item: resource()});
    expect(mockButton.props.title).toBe('Reserve');
    expect(mockButton.props.disabled).toBe(true);
    expect(texts()).toContain('payment-selector');
    expect(slotBg('10:00 - 10:30')).not.toBe(myColors.primary60);
    expect(mockPreview).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('create still counts every active booking toward availability (no own-id exclusion)', async () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(moment().startOf('day').add(6, 'hours').valueOf());
    const today = moment().format('YYYY-MM-DD');
    mockRentals.mockResolvedValue({data: []});
    await mount({item: resource()});
    expect(pressableOf('10:00 - 10:30').props.disabled).toBe(false);
    act(() => tree.unmount());
    mockRentals.mockResolvedValue({
      data: [booking({id: 77, count: 3, startTime: `${today} 10:00:00`, endTime: `${today} 11:00:00`})],
    });
    await mount({item: resource()});
    expect(pressableOf('10:00 - 10:30').props.disabled).toBe(true);
    nowSpy.mockRestore();
  });

  it('create submit goes to addReservationRentalAction', async () => {
    mockAdd.mockResolvedValue(false);
    await mount({item: resource()});
    await pressSlot('08:00 - 08:30');
    expect(mockButton.props.disabled).toBe(false);
    await submit();
    expect(mockAdd).toHaveBeenCalledTimes(1);
    expect(mockPreview).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
