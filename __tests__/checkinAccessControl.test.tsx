/** Check-in management is only reachable, and its data only requested, for accounts with the check-in permission. */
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
const mockCreateToken = jest.fn();
const mockScan = jest.fn();
const mockSign = jest.fn();
const mockCheckin = jest.fn();
const mockToastShow = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const resolved = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      getFacilityCheckins: (...a: any[]) => mockGetCheckins(...a),
      getFacilityMembersAction: (...a: any[]) => mockGetMembers(...a),
      createAdminCheckinTokenAction: (...a: any[]) => mockCreateToken(...a),
      scanCheckinQrTokenAction: (...a: any[]) => mockScan(...a),
      signWaiverAction: (...a: any[]) => mockSign(...a),
      checkinClubAction: (...a: any[]) => mockCheckin(...a),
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
  T.show = (...a: any[]) => mockToastShow(...a);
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

jest.mock('../src/screens/checkins/CheckinMemberCard', () => (p: any) => {
  const {View} = require('react-native');
  return <View testID="member-card" memberUserId={p.item.userId} />;
});
jest.mock('../src/screens/checkins/CheckinCard', () => () => null);
jest.mock('../src/components/CheckinListSkeleton', () => {
  const {View} = require('react-native');
  return () => <View testID="skeleton" />;
});
const mockSignModalProps: {current: any} = {current: null};
jest.mock('../src/screens/checkins/SignWaiverModal', () => (p: any) => {
  mockSignModalProps.current = p;
  return null;
});
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/CheckinListSkeleton', () => {
  const {View} = require('react-native');
  return () => <View testID="skeleton" />;
});
const mockInputProps: {current: any} = {current: null};
jest.mock('../src/components/TextInput', () => (p: any) => {
  mockInputProps.current = p;
  return null;
});
jest.mock('../src/components/Button', () => (p: any) => {
  const {Pressable, Text} = require('react-native');
  return (
    <Pressable testID={`btn-${p.title}`} onPress={p.onPress}>
      <Text>{p.title}</Text>
    </Pressable>
  );
});
jest.mock('../src/components/Toggle', () => () => null);
jest.mock('../src/components/DateField', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/TopTab', () => (p: any) => {
  const {Pressable} = require('react-native');
  return <Pressable testID={`tab-${p.title}`} onPress={p.onPress} />;
});

import CheckinsScreen from '../src/screens/checkins';
import {hasPermission, FacilityCapability} from '../src/utils/hasPermission';

const flush = () => act(async () => {});
type Tree = ReactTestRenderer.ReactTestRenderer;

const texts = (r: Tree) => r.root.findAll(n => (n.type as any) === 'Text').map(n => [n.props.children].flat().join(''));
const cards = (r: Tree) => r.root.findAll(n => (n.type as any) === 'View' && n.props?.testID === 'member-card').length;

const mount = async (userClubs: any, clubId = 1) => {
  mockState.userReducer.userClubs = userClubs;
  mockState.clubReducer.clubInfo = {id: clubId};
  let r!: Tree;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
  });
  await flush();
  return r;
};

const denied = (r: Tree) => {
  expect(texts(r)).toContain('access_denied');
  expect(cards(r)).toBe(0);
  expect(r.root.findAll(n => n.props?.testID === 'btn-Check-In').length).toBe(0);
  expect(r.root.findAll(n => n.props?.testID?.startsWith?.('tab-')).length).toBe(0);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetCheckins.mockResolvedValue({data: [], config: {userInfo: []}});
  mockGetMembers.mockResolvedValue({
    data: [{userId: 1, membership: []}],
    config: {userInfo: [{id: 1, firstName: 'Afaq', lastName: 'Ahmad', email: 'afaq@x.com'}]},
  });
});

describe('check-in management access', () => {
  it.each([
    ['no club entry at all', []],
    ['userClubs missing', undefined],
    ['a plain member', [{facilityId: 1, roleId: 1, admin: 0}]],
    ['front desk without the permission', [{facilityId: 1, roleId: 8, admin: 1, permissions: ['MANAGE_PROGRAM']}]],
    ['front desk with an empty permission list', [{facilityId: 1, roleId: 8, admin: 1, permissions: []}]],
    ['front desk with no permission list', [{facilityId: 1, roleId: 8, admin: 1}]],
    ['an instructor without the permission', [{facilityId: 1, roleId: 9, admin: 1, permissions: []}]],
    ['an admin of a different club only', [{facilityId: 2, roleId: 4, admin: 1}]],
  ])('denies %s and never requests protected data', async (_n, clubs) => {
    const r = await mount(clubs);
    denied(r);
    expect(mockGetMembers).not.toHaveBeenCalled();
    expect(mockGetCheckins).not.toHaveBeenCalled();
  });

  it.each([
    ['club admin', [{facilityId: 1, roleId: 4, admin: 1}]],
    ['front desk with MANAGE_CHECKIN', [{facilityId: 1, roleId: 8, admin: 1, permissions: ['MANAGE_CHECKIN']}]],
    ['club admin with a string facility id', [{facilityId: '1', roleId: 4, admin: 1}]],
  ])('allows %s and loads the member list', async (_n, clubs) => {
    const r = await mount(clubs);
    expect(texts(r)).not.toContain('access_denied');
    expect(mockGetMembers).toHaveBeenCalled();
    expect(cards(r)).toBe(1);
  });

  it('uses the permission of the selected club, not of another club', async () => {
    const clubs = [
      {facilityId: 1, roleId: 8, admin: 1, permissions: []},
      {facilityId: 2, roleId: 4, admin: 1},
    ];
    denied(await mount(clubs, 1));
    expect(mockGetMembers).not.toHaveBeenCalled();
    const r2 = await mount(clubs, 2);
    expect(texts(r2)).not.toContain('access_denied');
    expect(mockGetMembers).toHaveBeenCalled();
  });
});

describe('hasPermission for check-in management', () => {
  const can = (clubs: any) => hasPermission(1, clubs, FacilityCapability.ManageCheckin);
  it('is true only for club admin or an explicit MANAGE_CHECKIN grant on that club', () => {
    expect(can([{facilityId: 1, roleId: 4}])).toBe(true);
    expect(can([{facilityId: 1, roleId: 8, permissions: ['MANAGE_CHECKIN']}])).toBe(true);
    expect(can([{facilityId: 1, roleId: 8, admin: 1, permissions: []}])).toBe(false);
    expect(can([{facilityId: 2, roleId: 8, permissions: ['MANAGE_CHECKIN']}])).toBe(false);
    expect(can(null)).toBe(false);
    expect(can(undefined)).toBe(false);
  });
});
