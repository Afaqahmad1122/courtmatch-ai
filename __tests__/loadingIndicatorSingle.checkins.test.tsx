/** CheckinsScreen: single loading indicator (list skeleton only) and no duplicate fetches on mount, tab change or post-refresh. */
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
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn()}}));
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

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return {promise, resolve};
};

const flush = () => act(async () => {});
const membersRes = {data: [{userId: 1, membership: []}], config: {userInfo: [{id: 1, firstName: 'A'}]}};
const checkinsRes = {data: [{userId: 1, createdAt: 1}], config: {userInfo: [{id: 1, firstName: 'A'}]}};

type Tree = ReactTestRenderer.ReactTestRenderer;

const render = async () => {
  let r!: Tree;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
  });
  return r;
};

const skeletonCount = (r: Tree) => r.root.findAll(n => typeof n.type === 'string' && n.props.testID === 'skeleton').length;
const refreshControls = (r: Tree) => r.root.findAllByType(RefreshControl as any);
const pullSpinnerOn = (r: Tree) => refreshControls(r).some(c => c.props.refreshing === true);
const unmount = (r: Tree) => act(async () => r.unmount());

beforeEach(() => {
  jest.clearAllMocks();
  mockGetMembers.mockResolvedValue(membersRes);
  mockGetCheckins.mockResolvedValue(checkinsRes);
});

describe('CheckinsScreen single loading indicator', () => {
  it('initial load: exactly one skeleton, pull spinner never on, one fetch round', async () => {
    const d = deferred<any>();
    mockGetMembers.mockReturnValueOnce(d.promise);
    const r = await render();
    expect(skeletonCount(r)).toBe(1);
    expect(pullSpinnerOn(r)).toBe(false);

    await act(async () => d.resolve(membersRes));
    expect(skeletonCount(r)).toBe(0);
    expect(pullSpinnerOn(r)).toBe(false);
    expect(mockGetMembers).toHaveBeenCalledTimes(1);
    expect(mockGetCheckins).toHaveBeenCalledTimes(1);
    await unmount(r);
  });

  it('switching to Check-Ins tab fetches exactly once more with one skeleton', async () => {
    const r = await render();
    await flush();
    mockGetMembers.mockClear();
    mockGetCheckins.mockClear();

    const d = deferred<any>();
    mockGetCheckins.mockReturnValueOnce(d.promise);
    await act(async () => {
      r.root.findByProps({testID: 'tab-Check-Ins'}).props.onPress();
    });
    expect(skeletonCount(r)).toBe(1);
    expect(pullSpinnerOn(r)).toBe(false);

    await act(async () => d.resolve(checkinsRes));
    expect(skeletonCount(r)).toBe(0);
    expect(mockGetCheckins).toHaveBeenCalledTimes(1);
    expect(mockGetMembers).toHaveBeenCalledTimes(1);
    await unmount(r);
  });

  it('pull to refresh triggers one fetch and shows only the skeleton', async () => {
    const r = await render();
    await flush();
    mockGetMembers.mockClear();
    mockGetCheckins.mockClear();

    const d = deferred<any>();
    mockGetMembers.mockReturnValueOnce(d.promise);
    await act(async () => {
      refreshControls(r)[0].props.onRefresh();
    });
    expect(skeletonCount(r)).toBe(1);
    expect(pullSpinnerOn(r)).toBe(false);
    await act(async () => d.resolve(membersRes));
    expect(skeletonCount(r)).toBe(0);
    expect(mockGetMembers).toHaveBeenCalledTimes(1);
    await unmount(r);
  });

  it('setIsRefreshing(true) refetches once and does not loop after completion', async () => {
    const r = await render();
    await flush();
    mockGetMembers.mockClear();
    mockGetCheckins.mockClear();

    await act(async () => {
      mockMemberCardProps.current.setIsRefreshing();
    });
    await flush();
    await flush();
    expect(mockGetMembers).toHaveBeenCalledTimes(1);
    expect(mockGetCheckins).toHaveBeenCalledTimes(1);
    expect(skeletonCount(r)).toBe(0);
    await unmount(r);
  });

  it('a second setIsRefreshing after the first completed refetches again', async () => {
    const r = await render();
    await flush();
    mockGetMembers.mockClear();

    await act(async () => mockMemberCardProps.current.setIsRefreshing());
    await flush();
    await act(async () => mockMemberCardProps.current.setIsRefreshing());
    await flush();
    expect(mockGetMembers).toHaveBeenCalledTimes(2);
    await unmount(r);
  });

  it('canceled request leaves no stuck skeleton', async () => {
    mockGetMembers.mockRejectedValueOnce(Object.assign(new Error('c'), {name: 'CanceledError'}));
    const r = await render();
    await flush();
    expect(skeletonCount(r)).toBe(0);
    expect(pullSpinnerOn(r)).toBe(false);
    await unmount(r);
  });

  it('empty results: no skeleton left and no pull spinner', async () => {
    mockGetMembers.mockResolvedValueOnce({data: [], config: {userInfo: []}});
    const r = await render();
    await flush();
    expect(skeletonCount(r)).toBe(0);
    expect(pullSpinnerOn(r)).toBe(false);
    await unmount(r);
  });

  it('rapid tab flip: only the latest request settles the skeleton', async () => {
    const r = await render();
    await flush();
    const slow = deferred<any>();
    mockGetCheckins.mockReturnValueOnce(slow.promise);
    await act(async () => r.root.findByProps({testID: 'tab-Check-Ins'}).props.onPress());
    await act(async () => r.root.findByProps({testID: 'tab-Search and Check-In'}).props.onPress());
    await flush();
    expect(skeletonCount(r)).toBe(0);
    await act(async () => slow.resolve(checkinsRes));
    expect(skeletonCount(r)).toBe(0);
    await unmount(r);
  });
});
