/** ProgramOccurrencePicker enroll: payment-intent flow, saved card, free, family, and every failure path shows the right toast. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        (en[k] ?? k).replace(/{{(\w+)}}/g, (_: string, n: string) => String(o?.[n])),
    }),
  };
});
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn()})}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn(), hide: jest.fn()}}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('react-native-modal', () => () => null);
jest.mock('@stripe/stripe-react-native', () => ({
  initPaymentSheet: jest.fn(),
  presentPaymentSheet: jest.fn(),
  retrieveSetupIntent: jest.fn(),
}));
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/assets/icons/svg/ClockIcon', () => () => null);
jest.mock('../src/assets/icons/svg/WaitlistIcon', () => () => null);
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/CheckBox', () => () => null);
jest.mock('../src/components/Button', () => () => null);
jest.mock('../src/components/Spinner', () => () => null);
jest.mock('../src/components/RemoveAndRefundModal', () => () => null);
jest.mock('../src/components/WaitlistPreferenceModal', () => () => null);
jest.mock('../src/components/FamilyEnrollModal', () => () => null);
jest.mock('../src/utils/functions', () => ({
  getErrorMessage: (e: any, fallback: string) => e?.message || fallback,
}));
jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {post: jest.fn(async () => ({data: {paymentIntent: 'legacy', sessionId: 'legacy'}}))},
}));
jest.mock('../src/services/V1/actions', () => ({
  addUserToProgramAction: jest.fn(),
  cancelEventWithRefundAction: jest.fn(),
  checkinClubAction: jest.fn(),
  confirmUserCardAction: jest.fn(),
  getCreditBalanceAction: jest.fn(),
  getLeagueAction: jest.fn(),
  getUserCardsAction: jest.fn(),
  initiateSplitPaymentAction: jest.fn(),
  joinEventWaitlistAction: jest.fn(),
  leaveEventWaitlistAction: jest.fn(),
  previewCancellationChargeAction: jest.fn(),
  removeUserFromProgramAction: jest.fn(),
  setupSelfCardAction: jest.fn(),
  updatePaymentAction: jest.fn(),
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, name: 'Club', paymentModelId: 3, allowClubCredit: false, timeFormat: 24}},
  userReducer: {userInfo: {userId: 5, firstName: 'Sam', email: 's@x.co'}, userMemberships: []},
};
const mockFamilyIds: {current: number[] | null} = {current: null};
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: any) => fn(mockState),
}));
jest.mock('../src/hooks/useWaiverGate', () => ({
  useWaiverGate: (opts: any) => ({gate: async () => opts.onProceed(), WaiverModal: null, checkingWaiver: false}),
}));
jest.mock('../src/hooks/useFamilyWaiverGate', () => ({
  useFamilyWaiverGate: () => ({gateUsers: async () => true, FamilyWaiverModal: null}),
}));
jest.mock('../src/hooks/useFamilyEnroll', () => ({
  useFamilyEnroll: (enrollUsers: any) => ({
    start: () => enrollUsers(mockFamilyIds.current ?? [5]),
    showModal: false,
    closeModal: jest.fn(),
    onContinue: jest.fn(),
    ownerMembershipId: null,
  }),
}));

import Toast from 'react-native-toast-message';
import {initPaymentSheet, presentPaymentSheet} from '@stripe/stripe-react-native';
import {
  addUserToProgramAction,
  getCreditBalanceAction,
  getLeagueAction,
  getUserCardsAction,
  updatePaymentAction,
} from '../src/services/V1/actions';
import API from '../src/services/V1/axios';
import ProgramOccurrencePicker, {ProgramOccurrencePickerHandle} from '../src/components/ProgramOccurrencePicker';

const en = require('../src/translation/lang/en.json');
const toast = Toast.show as jest.Mock;
const update = updatePaymentAction as jest.Mock;
const sheetInit = initPaymentSheet as jest.Mock;
const sheetPresent = presentPaymentSheet as jest.Mock;
const addFree = addUserToProgramAction as jest.Mock;

const future = (days: number) => moment().add(days, 'days').format('YYYY-MM-DD HH:mm:ss');
const makeItem = (price: number | null) => ({
  id: 10,
  recurring: 1,
  name: 'Program 13 oct',
  status: 1,
  capacity: 10,
  enrolledCount: 1,
  startDateString: future(1),
  endDateString: future(1.1),
  cost: price ?? 0,
  priceTiers: price == null ? [] : [{price}],
  userEvents: [],
  sessions: [
    {id: 11, parentId: 10, status: 1, capacity: 10, enrolledCount: 0, startDateString: future(8), endDateString: future(8.1), cost: price ?? 0, userEvents: []},
    {id: 12, parentId: 10, status: 1, capacity: 10, enrolledCount: 0, startDateString: future(15), endDateString: future(15.1), cost: price ?? 0, userEvents: []},
  ],
});

const mount = async (opts: {price?: number | null; selectedIds?: number[]; cards?: any[]; pickCard?: boolean} = {}) => {
  const {price = 100, selectedIds = [11], cards = [], pickCard = false} = opts;
  (getUserCardsAction as jest.Mock).mockResolvedValue({data: cards});
  const onEnrolled = jest.fn();
  const onSelectedIdsChange = jest.fn();
  const ref = React.createRef<ProgramOccurrencePickerHandle>();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProgramOccurrencePicker
        ref={ref}
        item={makeItem(price)}
        expanded
        onToggle={jest.fn()}
        selectedIds={selectedIds}
        onSelectedIdsChange={onSelectedIdsChange}
        onEnrolled={onEnrolled}
      />,
    );
  });
  if (pickCard) {
    const label = tree.root.findAll(n => (n.type as any) === 'Text' && n.props.children === '•••• 4242')[0];
    let node: any = label;
    while (node && !node.props.onPress) {
      node = node.parent;
    }
    await act(async () => {
      node.props.onPress();
    });
  }
  const enroll = async () => {
    await act(async () => {
      await ref.current!.enroll();
    });
  };
  return {enroll, onEnrolled, onSelectedIdsChange, tree};
};

const toastTexts = () => toast.mock.calls.map(c => c[0].text2);
const sheetOk = () => {
  sheetInit.mockResolvedValue({});
  sheetPresent.mockResolvedValue({});
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFamilyIds.current = null;
  mockState.userReducer.userInfo = {userId: 5, firstName: 'Sam', email: 's@x.co'};
  (getCreditBalanceAction as jest.Mock).mockResolvedValue(0);
  (getLeagueAction as jest.Mock).mockResolvedValue({data: [{}]});
  sheetOk();
});

describe('paid enroll with a new card (app:true payment intent)', () => {
  const intent = {data: {paymentIntent: 'pi_secret', ephemeralKey: 'ek_1', customer: 'cus_1', sessionId: 'pi_1'}};

  it('asks the server for the intent with app:true and opens the sheet, then shows the enrolled toast', async () => {
    update.mockResolvedValue(intent);
    const {enroll, onEnrolled, onSelectedIdsChange} = await mount();
    await enroll();
    expect(API.post).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].clubId).toBe(1);
    expect(update.mock.calls[0][0].payload).toMatchObject({
      userIds: [5],
      eventId: 10,
      selectedSessionIds: [11],
      eventType: 'PROGRAM',
      amount: 100,
      sessionId: null,
      app: true,
      clubId: 1,
    });
    expect(update.mock.calls[0][0].payload.stripeCustomerId).toBeUndefined();
    expect(sheetInit).toHaveBeenCalledWith(
      expect.objectContaining({paymentIntentClientSecret: 'pi_secret', customerId: 'cus_1', customerEphemeralKeySecret: 'ek_1'}),
    );
    expect(sheetPresent).toHaveBeenCalledTimes(1);
    expect(toastTexts()).toEqual([en.enrolled_successfully]);
    expect(toast.mock.calls[0][0].type).toBe('success');
    expect(onSelectedIdsChange).toHaveBeenCalledWith([]);
    expect(onEnrolled).toHaveBeenCalledTimes(1);
  });

  it('charges the sum of every selected occurrence', async () => {
    update.mockResolvedValue(intent);
    const {enroll} = await mount({selectedIds: [11, 12]});
    await enroll();
    expect(update.mock.calls[0][0].payload).toMatchObject({selectedSessionIds: [11, 12], amount: 200});
  });

  it('omits customer and ephemeral key when the server does not send them', async () => {
    update.mockResolvedValue({data: {paymentIntent: 'pi_secret'}});
    const {enroll, onEnrolled} = await mount();
    await enroll();
    const args = sheetInit.mock.calls[0][0];
    expect(args.paymentIntentClientSecret).toBe('pi_secret');
    expect('customerId' in args).toBe(false);
    expect('customerEphemeralKeySecret' in args).toBe(false);
    expect(onEnrolled).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['undefined response', undefined],
    ['false response', false],
    ['response without data', {}],
    ['response with only a message', {data: {message: 'Card failed'}}],
    ['empty payment intent', {data: {paymentIntent: ''}}],
  ])('shows payment failed and never opens the sheet for %s', async (_name, response) => {
    update.mockResolvedValue(response);
    const {enroll, onEnrolled, onSelectedIdsChange} = await mount();
    await enroll();
    expect(sheetInit).not.toHaveBeenCalled();
    expect(sheetPresent).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([en.payment_failed]);
    expect(toast.mock.calls[0][0].type).toBe('error');
    expect(onEnrolled).not.toHaveBeenCalled();
    expect(onSelectedIdsChange).not.toHaveBeenCalled();
  });

  it('shows the Stripe error and does not enroll when payment is declined', async () => {
    update.mockResolvedValue(intent);
    sheetPresent.mockResolvedValue({error: {code: 'Failed', message: 'Your card was declined.'}});
    const {enroll, onEnrolled, onSelectedIdsChange} = await mount();
    await enroll();
    expect(toastTexts()).toEqual(['Your card was declined.']);
    expect(toast.mock.calls[0][0].type).toBe('error');
    expect(onEnrolled).not.toHaveBeenCalled();
    expect(onSelectedIdsChange).not.toHaveBeenCalled();
  });

  it('never reports success when the sheet is cancelled', async () => {
    update.mockResolvedValue(intent);
    sheetPresent.mockResolvedValue({error: {code: 'Canceled', message: 'The payment flow has been canceled'}});
    const {enroll, onEnrolled} = await mount();
    await enroll();
    expect(toast.mock.calls.every(c => c[0].type === 'error')).toBe(true);
    expect(onEnrolled).not.toHaveBeenCalled();
  });

  it('shows the server message when the payment request throws', async () => {
    update.mockRejectedValue({message: 'Club payment account is not configured yet.'});
    const {enroll, onEnrolled} = await mount();
    await enroll();
    expect(toastTexts()).toEqual(['Club payment account is not configured yet.']);
    expect(sheetPresent).not.toHaveBeenCalled();
    expect(onEnrolled).not.toHaveBeenCalled();
  });

  it('falls back to payment failed when the thrown error has no message', async () => {
    update.mockRejectedValue({});
    const {enroll} = await mount();
    await enroll();
    expect(toastTexts()).toEqual([en.payment_failed]);
  });

  it('can be retried after a failure', async () => {
    update.mockResolvedValueOnce(undefined).mockResolvedValueOnce(intent);
    const {enroll, onEnrolled} = await mount();
    await enroll();
    expect(onEnrolled).not.toHaveBeenCalled();
    await enroll();
    expect(onEnrolled).toHaveBeenCalledTimes(1);
    expect(toastTexts()).toEqual([en.payment_failed, en.enrolled_successfully]);
  });
});

describe('paid enroll with a saved card', () => {
  const card = {id: 1, stripeCustomerId: 'cus_9', stripePaymentMethodId: 'pm_9', last4: '4242', label: '•••• 4242'};

  it('charges the saved card without opening the sheet', async () => {
    update.mockResolvedValue({data: {cardPaid: true}});
    const {enroll, onEnrolled} = await mount({cards: [card], pickCard: true});
    await enroll();
    expect(update.mock.calls[0][0].payload).toMatchObject({
      stripeCustomerId: 'cus_9',
      stripePaymentMethodId: 'pm_9',
      amount: 100,
      eventType: 'PROGRAM',
    });
    expect(sheetInit).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([en.enrolled_successfully]);
    expect(onEnrolled).toHaveBeenCalledTimes(1);
  });

  it.each([[{data: {cardPaid: false}}], [undefined], [{data: {}}]])(
    'shows payment failed when the saved card is not charged (%j)',
    async response => {
      update.mockResolvedValue(response);
      const {enroll, onEnrolled} = await mount({cards: [card], pickCard: true});
      await enroll();
      expect(toastTexts()).toEqual([en.payment_failed]);
      expect(onEnrolled).not.toHaveBeenCalled();
    },
  );
});

describe('free enroll', () => {
  it('enrolls without any payment call', async () => {
    addFree.mockResolvedValue({id: 1});
    const {enroll, onEnrolled} = await mount({price: null});
    await enroll();
    expect(update).not.toHaveBeenCalled();
    expect(sheetInit).not.toHaveBeenCalled();
    expect(addFree).toHaveBeenCalledWith(expect.objectContaining({userIds: [5], eventId: 10, selectedSessionIds: [11]}));
    expect(toastTexts()).toEqual([en.enrolled_successfully]);
    expect(onEnrolled).toHaveBeenCalledTimes(1);
  });

  it('shows the error and does not refresh when the free enroll fails', async () => {
    addFree.mockRejectedValue({message: 'Program is full'});
    const {enroll, onEnrolled} = await mount({price: null});
    await enroll();
    expect(toastTexts()).toEqual(['Program is full']);
    expect(onEnrolled).not.toHaveBeenCalled();
  });
});

describe('family enroll (on behalf)', () => {
  it('uses the people-count toast after the intent payment', async () => {
    mockFamilyIds.current = [5, 6];
    update.mockResolvedValue({data: {paymentIntent: 'pi_secret', customer: 'cus_1', ephemeralKey: 'ek_1'}});
    const {enroll, onEnrolled} = await mount();
    await enroll();
    expect(update.mock.calls[0][0].payload).toMatchObject({
      userIds: [5, 6],
      eventType: 'PROGRAM',
      sessionId: null,
      app: true,
    });
    expect(toastTexts()).toEqual(['2 people enrolled successfully.']);
    expect(onEnrolled).toHaveBeenCalledTimes(1);
  });

  it('enrolling only a child shows the single enrolled toast', async () => {
    mockFamilyIds.current = [6];
    update.mockResolvedValue({data: {paymentIntent: 'pi_secret'}});
    const {enroll} = await mount();
    await enroll();
    expect(update.mock.calls[0][0].payload.userIds).toEqual([6]);
    expect(toastTexts()).toEqual([en.enrolled_successfully]);
  });
});

describe('guards', () => {
  it('does nothing when nothing is selected', async () => {
    const {enroll, onEnrolled} = await mount({selectedIds: []});
    await enroll();
    expect(update).not.toHaveBeenCalled();
    expect(addFree).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(onEnrolled).not.toHaveBeenCalled();
  });

  it('does nothing when the user is not loaded', async () => {
    mockState.userReducer.userInfo = {};
    const {enroll} = await mount();
    await enroll();
    expect(update).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });
});
