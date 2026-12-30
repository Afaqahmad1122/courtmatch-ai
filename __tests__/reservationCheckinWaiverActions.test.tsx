import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: any) => children,
  SafeAreaView: ({children}: any) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: (props: any) => require('react').createElement('MockScroll', props, props.children),
}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('socket.io-client', () => ({io: () => ({on: jest.fn(), disconnect: jest.fn()})}));
jest.mock('../src/services/V1/axios', () => ({BASE_URL: 'http://x'}));
jest.mock('../src/assets/icons', () => ({
  BackSvg: () => null,
  BillSvg: () => null,
  CloseSvg: () => null,
  CourtSvg: () => null,
  TickSvg: () => null,
  TimerWarningSvg: () => null,
}));
jest.mock('../src/assets/icons/svg/Scanner', () => () => require('react').createElement('MockScanner'));
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/utils/locationStatus', () => ({
  isLocationBlocked: () => false,
  refreshLocation: jest.fn(),
}));
jest.mock('../src/components/LocationRecoveryNotice', () => ({__esModule: true, default: () => null}));
jest.mock('../src/utils/checkinWindow', () => ({useCheckinWindowOpen: () => true}));
jest.mock('../src/utils/useIsFacilityAdmin', () => ({useIsFacilityAdmin: () => false}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({__esModule: true, default: () => null}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: {id: 1, name: 'Club', selfCheckin: 0}},
      userReducer: {userInfo: {userId: 7, firstName: 'Kane'}, impersonate: undefined},
      generalReducer: {locationStatus: 'granted'},
    }),
}));
let mockResolveUpdate: (v?: any) => void;
const mockUpdate = jest.fn();
const mockSettings = jest.fn();
const mockWaiverCheckin = jest.fn();
const mockSend = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getWaiverSettingsAction: (...args: any[]) => mockSettings(...args),
  getReservationInfoAction: jest.fn(async () => [
    [{id: 7, firstName: 'Kane', email: 'k@x.com'}, {id: 8, firstName: 'Afaq', email: 'a@x.com'}],
    {id: 99, startTime: '2026-10-15T13:00:00Z', endTime: '2026-10-15T14:00:00Z', users: [{userId: 7}, {userId: 8}], guests: []},
  ]),
  getWaiverCheckinAction: (...args: any[]) => mockWaiverCheckin(...args),
  getGuestWaiverStatusAction: jest.fn(),
  sendGuestWaiverAction: (...args: any[]) => mockSend(...args),
  signGuestWaiverAction: jest.fn(),
  signWaiverAction: jest.fn(),
  updateReservationCourtAction: (...args: any[]) => mockUpdate(...args),
}));


import ReservationCheckin from '../src/screens/home/ReservationCheckin';

const clubWaiver = {id: 5, name: 'Club Waiver', title: 'T', content: '<p>x</p>'};
const requiredData = (over: any = {}) => ({
  required: true,
  waiver: null,
  additionalWaivers: [],
  participants: [],
  ...over,
});

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const mount = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ReservationCheckin route={{params: {id: 99}}} navigation={{goBack: jest.fn(), replace: jest.fn()}} />,
    );
  });
  mounted.push(r);
  return r;
};
const touchables = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  r.root
    .findAll(n => (n.type as any) === 'Text' && n.props.children === label)
    .map(n => {
      let p: any = n;
      while (p && !('disabled' in p.props) && typeof p.props.onPress !== 'function') p = p.parent;
      return p;
    });

afterEach(() => {
  mounted.splice(0).forEach(r => act(() => r.unmount()));
});

beforeEach(() => {
  mockWaiverCheckin.mockReset().mockResolvedValue(requiredData());
  mockSettings.mockReset().mockResolvedValue({clubWaiver, additionalWaivers: []});
  mockSend.mockReset().mockResolvedValue({success: true, url: 'https://x/guest-waiver?token=T1'});
});

describe('ReservationCheckin waiver actions', () => {
  it('enables Send Via Email and Show QR Code by falling back to the club waiver', async () => {
    const r = await mount();
    expect(mockSettings).toHaveBeenCalledWith({clubId: 1});
    for (const label of ['Send Via Email', 'Show QR Code']) {
      const buttons = touchables(r, label);
      expect(buttons.length).toBeGreaterThan(0);
      buttons.forEach(b => expect(b.props.disabled).toBeFalsy());
    }
  });

  it('does not look up the club waiver when the reservation already has one', async () => {
    mockWaiverCheckin.mockResolvedValue(requiredData({waiver: {id: 9, name: 'W', content: 'c'}}));
    const r = await mount();
    expect(mockSettings).not.toHaveBeenCalled();
    touchables(r, 'Send Via Email').forEach(b => expect(b.props.disabled).toBeFalsy());
  });

  it('sends the waiver using the fallback waiver id', async () => {
    const r = await mount();
    const other = touchables(r, 'Send Via Email').at(-1);
    await act(async () => {
      await other.props.onPress();
    });
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({clubId: 1, waiverId: 5});
  });

  it('keeps the buttons disabled when the club has no waiver configured', async () => {
    mockSettings.mockResolvedValue({clubWaiver: null, additionalWaivers: []});
    const r = await mount();
    touchables(r, 'Send Via Email').forEach(b => expect(b.props.disabled).toBe(true));
    touchables(r, 'Show QR Code').forEach(b => expect(b.props.disabled).toBe(true));
  });

  it('keeps the buttons disabled and does not crash when the club waiver lookup fails', async () => {
    mockSettings.mockRejectedValue(new Error('net'));
    const r = await mount();
    touchables(r, 'Send Via Email').forEach(b => expect(b.props.disabled).toBe(true));
    expect(r.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(true);
  });

  it('shows the club check-in scanner icon on Show QR Code', async () => {
    const r = await mount();
    expect(r.root.findAllByType('MockScanner' as any).length).toBeGreaterThan(0);
    const qrButton = touchables(r, 'Show QR Code')[0];
    expect(qrButton.findAllByType('MockScanner' as any)).toHaveLength(1);
  });

  it('shows no member-signing buttons for a participant who already signed', async () => {
    mockWaiverCheckin.mockResolvedValue(
      requiredData({participants: [{userId: 7, signed: true}, {userId: 8, signed: true}]}),
    );
    const r = await mount();
    expect(touchables(r, 'Send Via Email')).toHaveLength(0);
    expect(touchables(r, 'Show QR Code')).toHaveLength(0);
  });
});
