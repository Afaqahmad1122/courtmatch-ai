/** Search and Check-in: a nonexistent member shows the empty state and no unrelated member is listed. */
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

const flush = () => act(async () => {});
const people = [
  {userId: 1, membership: []},
  {userId: 2, membership: []},
  {userId: 3, membership: []},
];
const infos = [
  {id: 1, firstName: 'Afaq', lastName: 'Ahmad', email: 'afaq@x.com'},
  {id: 2, firstName: 'Sangeen', lastName: 'Khan', email: 'sangeen@x.com'},
  {id: 3, firstName: 'Baby', lastName: 'Cooper', email: 'baby@x.com'},
];

type Tree = ReactTestRenderer.ReactTestRenderer;
const cards = (r: Tree) => r.root.findAll(n => (n.type as any) === 'View' && n.props?.testID === 'member-card').length;
const emptyShown = (r: Tree) =>
  r.root.findAll(n => (n.type as any) === 'Text' && [n.props.children].flat().join('') === 'no_results_found').length > 0;
const skeleton = (r: Tree) => r.root.findAll(n => (n.type as any) === 'View' && n.props?.testID === 'skeleton').length > 0;

const mount = async () => {
  let r!: Tree;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
  });
  await flush();
  return r;
};

const type = async (text: string) => {
  await act(async () => {
    mockInputProps.current.onChangeText(text);
  });
  await act(async () => {
    jest.advanceTimersByTime(400);
  });
  await flush();
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockGetCheckins.mockResolvedValue({data: [], config: {userInfo: []}});
  mockGetMembers.mockImplementation(async ({search}: any = {}) =>
    search
      ? {data: [], config: {userInfo: []}}
      : {data: people, config: {userInfo: infos}},
  );
});

afterEach(() => {
  jest.useRealTimers();
});

describe('nonexistent member search', () => {
  it('lists every member and no empty state before searching', async () => {
    const r = await mount();
    expect(cards(r)).toBe(3);
    expect(emptyShown(r)).toBe(false);
  });

  it('shows the empty state and no cards for a name nobody has', async () => {
    const r = await mount();
    await type('Zzyzx');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('shows the empty state for an email nobody has', async () => {
    const r = await mount();
    await type('nobody@nowhere.com');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('shows the empty state for a short term that matches nobody (client filter only)', async () => {
    const r = await mount();
    await type('zz');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('shows the empty state for a full name nobody has', async () => {
    const r = await mount();
    await type('Afaq Cooper');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('never lists an unrelated member even if the server returns one', async () => {
    mockGetMembers.mockImplementation(async () => ({data: people, config: {userInfo: infos}}));
    const r = await mount();
    await type('Zzyzx');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('only lists the matching member when the term matches one', async () => {
    mockGetMembers.mockImplementation(async () => ({data: people, config: {userInfo: infos}}));
    const r = await mount();
    await type('sangeen');
    expect(cards(r)).toBe(1);
    expect(emptyShown(r)).toBe(false);
  });

  it('ignores whitespace-only input and shows the empty state for wildcard-only input', async () => {
    const r = await mount();
    await type('   ');
    expect(cards(r)).toBe(3);
    await type('%%%');
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('recovers the full list when the search is cleared', async () => {
    const r = await mount();
    await type('Zzyzx');
    expect(emptyShown(r)).toBe(true);
    await type('');
    expect(cards(r)).toBe(3);
    expect(emptyShown(r)).toBe(false);
  });

  it('shows the empty state when the members request fails', async () => {
    mockGetMembers.mockResolvedValue(undefined);
    const r = await mount();
    expect(cards(r)).toBe(0);
    expect(emptyShown(r)).toBe(true);
  });

  it('shows the skeleton, not the empty state, while loading', async () => {
    let release!: (v: any) => void;
    mockGetMembers.mockImplementation(() => new Promise(res => (release = res)));
    let r!: Tree;
    await act(async () => {
      r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
    });
    expect(skeleton(r)).toBe(true);
    expect(emptyShown(r)).toBe(false);
    await act(async () => {
      release({data: people, config: {userInfo: infos}});
    });
    await flush();
    expect(skeleton(r)).toBe(false);
    expect(cards(r)).toBe(3);
  });
});
