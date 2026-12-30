import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useNavigation: () => ({navigate: mockNavigate}),
}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k})}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-get-location', () => ({__esModule: true, default: {getCurrentPosition: jest.fn()}}));
jest.mock('@stripe/stripe-react-native', () => ({
  initPaymentSheet: jest.fn(),
  isPlatformPaySupported: jest.fn(),
  presentPaymentSheet: jest.fn(),
}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {post: jest.fn()}}));
const mockUpdate = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  updatePaymentAction: jest.fn(),
  updateReservationCourtAction: (...args: any[]) => mockUpdate(...args),
}));
jest.mock('../src/assets/icons', () =>
  new Proxy({__esModule: true}, {get: (t: any, k: string) => (k in t ? t[k] : () => null)}),
);
jest.mock('../src/assets/icons/svg/Scanner', () => () => null);
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({rowBetween: {}}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('../src/components/ImageWrapper', () => () => null);
jest.mock('../src/components/LocationRecoveryNotice', () => () => null);
jest.mock('../src/utils/useFacilityPermission', () => ({
  useFacilityPermission: () => ({canManageReservation: false}),
}));
jest.mock('../src/utils/useIsFacilityAdmin', () => ({useIsFacilityAdmin: () => false}));
jest.mock('../src/utils/checkinWindow', () => ({useCheckinWindowOpen: () => true}));
jest.mock('../src/utils/locationStatus', () => ({isLocationBlocked: () => false}));
jest.mock('react-native-gesture-handler', () => ({
  Pressable: require('react-native').Pressable,
  BorderlessButton: require('react-native').Pressable,
}));
let mockClub: any;
let mockUser: any;
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: mockClub},
      userReducer: {userInfo: mockUser, impersonate: undefined},
      generalReducer: {locationStatus: 'granted'},
    }),
}));
let mockGateArgs: any;
const mockGate = jest.fn();
jest.mock('../src/hooks/useReservationWaiverGate', () => ({
  useReservationWaiverGate: (args: any) => {
    mockGateArgs = args;
    return {gate: mockGate, isBusy: false, WaiverModal: null};
  },
}));

import BookingCard from '../src/components/BookingCard';

const ME = 7;
const future = Date.now() + 5 * 60000;
const baseItem = (over: any = {}) => ({
  id: 99,
  status: 1,
  startTime: future,
  endTime: future + 3600000,
  users: [{userId: ME, firstName: 'Kane'}],
  guests: [],
  supplements: [],
  payments: [],
  resource: {name: 'P Court 2', sportId: 1},
  user: {firstName: 'Kane'},
  ...over,
});

const render = (item: any) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<BookingCard item={item} setDetail={jest.fn()} refetch={jest.fn()} />);
  });
  return r;
};
const checkinPress = (r: ReactTestRenderer.ReactTestRenderer) => {
  const text = r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === 'checkin')[0];
  let p: any = text;
  while (p && typeof p.props.onPress !== 'function') p = p.parent;
  return p;
};

beforeEach(() => {
  jest.useFakeTimers();
  mockNavigate.mockReset();
  mockGate.mockReset();
  mockUpdate.mockReset().mockResolvedValue({});
  mockClub = {id: 1, name: 'Club', selfCheckin: 0};
  mockUser = {userId: ME, firstName: 'Kane'};
});
afterEach(() => jest.useRealTimers());

describe('reservation Check In order on the card', () => {
  it('always runs the member waiver gate first, never navigating straight to the players screen', () => {
    const r = render(baseItem({users: [{userId: ME}, {userId: 8}]}));
    act(() => checkinPress(r).props.onPress());
    expect(mockGate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('opens the players screen after the gate when another player is on the reservation', () => {
    render(baseItem({users: [{userId: ME}, {userId: 8}]}));
    mockGateArgs.onProceed();
    expect(mockNavigate).toHaveBeenCalledWith('ReservationCheckin', {id: 99});
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('opens the players screen after the gate when the reservation has a guest', () => {
    render(baseItem({guests: [{id: 1, firstName: 'Afaq'}]}));
    mockGateArgs.onProceed();
    expect(mockNavigate).toHaveBeenCalledWith('ReservationCheckin', {id: 99});
  });

  it('checks in directly after the gate when the member is alone', async () => {
    render(baseItem());
    await act(async () => {
      await mockGateArgs.onProceed();
    });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate.mock.calls[0][1]).toMatchObject({id: 99, status: 2});
    expect(mockNavigate).toHaveBeenCalledWith('ReservationCheckinSuccess', expect.anything());
    expect(mockNavigate).not.toHaveBeenCalledWith('ReservationCheckin', expect.anything());
  });

  it('does not treat the member themself as another participant', () => {
    render(baseItem({users: [{userId: ME}]}));
    expect(mockGateArgs.reservationId).toBe(99);
    mockNavigate.mockReset();
    mockGateArgs.onProceed();
    expect(mockNavigate).not.toHaveBeenCalledWith('ReservationCheckin', expect.anything());
  });

  it('does not offer Check In once the reservation is already checked in', () => {
    const r = render(baseItem({status: 2}));
    expect(r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === 'checkin')).toHaveLength(0);
  });

  it('does not run the gate while Check In is disabled outside the window', () => {
    mockClub = {id: 1, name: 'Club', selfCheckin: 1, checkinDistance: 0.5};
    const r = render(baseItem());
    expect(checkinPress(r).props.disabled).toBe(true);
  });
});
