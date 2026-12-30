/** Check-in modal mounts its own Toast (RN Modal hides the root Toast) so send-waiver feedback is visible. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {RefreshControl} from 'react-native-gesture-handler';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  const RefreshControl = (_p: any) => null;
  return {RefreshControl, Pressable: RN.Pressable, ScrollView: RN.ScrollView};
});

const mockNav = {navigate: jest.fn(), goBack: jest.fn(), isFocused: () => true};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => mockNav,
    useFocusEffect: (cb: () => void) => {
      R.useEffect(cb, [cb]);
    },
  };
});

const mockGetCheckins = jest.fn();
const mockGetMembers = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const resolved = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      getFacilityCheckins: (...a: any[]) => mockGetCheckins(...a),
      getFacilityMembersAction: (...a: any[]) => mockGetMembers(...a),
    } as any,
    {get: (t, k) => (k in t ? t[k] : resolved())},
  );
});

const mockState: any = {
  clubReducer: {clubInfo: {id: 1}, clubCourts: [], sportsLevel: []},
  userReducer: {userInfo: {userId: 9}, userClubs: [{facilityId: 1, roleId: 4, admin: 1}]},
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
}));
jest.mock('../src/services/socket', () => ({getUserSocket: jest.fn(() => ({on: jest.fn(), off: jest.fn()}))}));
jest.mock('react-native-sound', () => {
  const S: any = jest.fn();
  S.setActive = jest.fn();
  S.setCategory = jest.fn();
  S.setMode = jest.fn();
  return {__esModule: true, default: S};
});
jest.mock('react-native-toast-message', () => {
  const T: any = (p: any) => {
    const {View} = require('react-native');
    return <View testID="toast" {...{host: p.props?.host}} />;
  };
  T.show = jest.fn();
  T.hide = jest.fn();
  return {__esModule: true, default: T};
});
jest.mock('../src/utils/toastConfig', () => ({toastConfig: {}}));
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('react-native-calendars', () => ({Calendar: () => null}));
jest.mock('@d11/react-native-fast-image', () => ({__esModule: true, default: () => null}));
jest.mock('../src/assets/icons', () => {
  const Icon = () => null;
  return new Proxy({__esModule: true}, {get: (t: any, k) => (k in t ? t[k] : Icon)});
});
jest.mock('../src/assets/icons/svg/Plus', () => () => null);

const mockMemberCardProps: {current: any} = {current: null};
jest.mock('../src/screens/checkins/CheckinMemberCard', () => (p: any) => {
  mockMemberCardProps.current = p;
  return null;
});
jest.mock('../src/screens/checkins/CheckinCard', () => () => null);
jest.mock('../src/screens/checkins/SignWaiverModal', () => () => null);
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/CheckinListSkeleton', () => {
  const {View} = require('react-native');
  return () => <View testID="skeleton" />;
});
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/Button', () => () => null);
jest.mock('../src/components/Toggle', () => () => null);
jest.mock('../src/components/DateField', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/TopTab', () => (p: any) => {
  const {Pressable} = require('react-native');
  return <Pressable testID={`tab-${p.title}`} onPress={p.onPress} />;
});

import CheckinsScreen from '../src/screens/checkins';

const flush = () => act(async () => {});
const membersRes = {data: [{userId: 1, membership: []}], config: {userInfo: [{id: 1, firstName: 'A'}]}};

const toasts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props.testID === 'toast');

describe('CheckinsScreen modal toast', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMembers.mockResolvedValue(membersRes);
    mockGetCheckins.mockResolvedValue({data: [], config: {userInfo: []}});
  });

  it('does not mount a modal Toast while the check-in modal is closed', async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
    });
    await flush();
    expect(toasts(r)).toHaveLength(0);
    await act(async () => r.unmount());
  });

  it('mounts exactly one modal Toast when the check-in modal opens and removes it when it closes', async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
    });
    await flush();
    const p = mockMemberCardProps.current;
    expect(p).toBeTruthy();

    await act(async () => {
      p.setActiveId([{userId: 1}, {id: 1, firstName: 'A'}]);
      p.setShowCheckin(true);
    });
    await flush();
    const open = toasts(r);
    expect(open).toHaveLength(1);
    expect(open[0].props.host).toBe('checkin-modal');

    await act(async () => {
      mockMemberCardProps.current.setShowCheckin(false);
    });
    await flush();
    expect(toasts(r)).toHaveLength(0);
    await act(async () => r.unmount());
  });
});
