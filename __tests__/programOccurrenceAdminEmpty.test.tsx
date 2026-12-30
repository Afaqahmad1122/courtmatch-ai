/** ProgramOccurrencePicker admin view: hidden for a dateless draft copy with no real occurrences, unchanged otherwise. */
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

import {
  addUserToProgramAction,
  getCreditBalanceAction,
  getLeagueAction,
  getUserCardsAction,
  updatePaymentAction,
} from '../src/services/V1/actions';
import API from '../src/services/V1/axios';
import ProgramOccurrencePicker, {ProgramOccurrencePickerHandle} from '../src/components/ProgramOccurrencePicker';

const future = (days: number) => moment().add(days, 'days').format('YYYY-MM-DD HH:mm:ss');
const row = (id: number, extra: any = {}) => ({
  id,
  parentId: 10,
  status: 1,
  capacity: 10,
  enrolledCount: 0,
  startDateString: future(id),
  endDateString: future(id + 0.1),
  cost: 100,
  userEvents: [],
  ...extra,
});
const makeItem = (extra: any = {}) => ({
  id: 10,
  recurring: 1,
  name: 'Program',
  status: 1,
  capacity: 10,
  enrolledCount: 0,
  startDateString: future(1),
  endDateString: future(1.1),
  cost: 100,
  priceTiers: [],
  userEvents: [],
  sessions: [],
  ...extra,
});

const render = async (item: any, isAdmin: boolean) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProgramOccurrencePicker
        item={item}
        expanded={false}
        onToggle={jest.fn()}
        selectedIds={[]}
        onSelectedIdsChange={jest.fn()}
        onEnrolled={jest.fn()}
        isAdmin={isAdmin}
      />,
    );
  });
  return tree;
};
const hasHeader = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(n => (n.type as any) === 'Text' && /Occurrences/.test(String(n.props.children))).length > 0;
const dateless = {startDateString: null, endDateString: null, startDate: null, endDate: null};

beforeEach(() => {
  jest.clearAllMocks();
  mockState.userReducer.userInfo = {userId: 5, firstName: 'Sam', email: 's@x.co'};
  (getUserCardsAction as jest.Mock).mockResolvedValue({data: []});
});

describe('admin occurrence picker visibility', () => {
  it('hides for a dateless draft copy with no sessions', async () => {
    expect(hasHeader(await render(makeItem({...dateless, status: 2}), true))).toBe(false);
  });
  it('hides when dates are undefined instead of null', async () => {
    const item = makeItem({status: 2});
    delete item.startDateString;
    delete item.endDateString;
    expect(hasHeader(await render(item, true))).toBe(false);
  });
  it('hides when sessions is missing entirely', async () => {
    const item: any = makeItem({...dateless});
    delete item.sessions;
    expect(hasHeader(await render(item, true))).toBe(false);
  });
  it('still shows for a single dated occurrence', async () => {
    expect(hasHeader(await render(makeItem(), true))).toBe(true);
  });
  it('still shows when only the unix startDate exists', async () => {
    const item = makeItem({startDateString: null, endDateString: null, startDate: moment().add(1, 'day').unix()});
    expect(hasHeader(await render(item, true))).toBe(true);
  });
  it('still shows for multiple dated occurrences', async () => {
    const tree = await render(makeItem({sessions: [row(11), row(12)]}), true);
    expect(hasHeader(tree)).toBe(true);
    expect(tree.root.findAll(n => (n.type as any) === 'Text' && /View All 3 Occurrences/.test(String(n.props.children))).length).toBe(1);
  });
  it('still shows for a dateless parent that has dated sessions', async () => {
    expect(hasHeader(await render(makeItem({...dateless, sessions: [row(11)]}), true))).toBe(true);
  });
  it('still shows a dateless parent with a dateless session (two rows)', async () => {
    expect(hasHeader(await render(makeItem({...dateless, sessions: [row(11, dateless)]}), true))).toBe(true);
  });
  it('hides when every occurrence is in the past (existing behaviour)', async () => {
    const past = moment().subtract(3, 'days').format('YYYY-MM-DD HH:mm:ss');
    const item = makeItem({startDateString: past, endDateString: past});
    expect(hasHeader(await render(item, true))).toBe(false);
  });
  it('member (non-admin) view is untouched by the guard', async () => {
    const tree = await render(makeItem({...dateless}), false);
    expect(tree.toJSON()).not.toBeNull();
  });
});
