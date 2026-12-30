import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }),
}));
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    DefaultTheme: { colors: {} },
    useFocusEffect: (cb: any) => React.useEffect(cb, [cb]),
  };
});

let mockState: any;
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: (s: any) => any) => fn(mockState),
  useAppDispatch: () => jest.fn(),
}));

const mockGetMembers = jest.fn();
const mockGetCheckins = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const noop = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      getFacilityMembersAction: (...a: any[]) => mockGetMembers(...a),
      getFacilityCheckins: (...a: any[]) => mockGetCheckins(...a),
    } as any,
    { get: (t, k) => (k in t ? t[k] : noop()) },
  );
});
jest.mock('../src/services/socket', () => ({ getUserSocket: () => ({ on: jest.fn(), off: jest.fn() }) }));
jest.mock('react-native-sound', () => {
  const S: any = function () {};
  S.setActive = jest.fn();
  S.setCategory = jest.fn();
  S.setMode = jest.fn();
  return { __esModule: true, default: S };
});
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('react-native-calendars', () => ({ Calendar: () => null }));
jest.mock('react-native-skeleton-placeholder', () => {
  const { View } = require('react-native');
  const S: any = ({ children }: any) => <View testID="skeleton-root">{children}</View>;
  S.Item = (p: any) => <View {...p} />;
  return { __esModule: true, default: S };
});
jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  return { Pressable: RN.Pressable, RefreshControl: RN.RefreshControl, ScrollView: RN.ScrollView };
});
jest.mock('../src/assets/icons', () => {
  const { View } = require('react-native');
  const Icon = () => <View />;
  return new Proxy({ __esModule: true }, { get: (t: any, k) => (k in t ? t[k] : Icon) });
});
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/DateField', () => () => null);
jest.mock('../src/components/Button', () => () => null);
jest.mock('../src/components/Toggle', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/ScreenView', () => ({ children }: any) => {
  const { View } = require('react-native');
  return <View>{children}</View>;
});
jest.mock('../src/screens/checkins/SignWaiverModal', () => () => null);
jest.mock('../src/components/TopTab', () => ({ title, onPress }: any) => {
  const { Pressable, Text } = require('react-native');
  return (
    <Pressable testID={`tab-${title}`} onPress={onPress}>
      <Text>{title}</Text>
    </Pressable>
  );
});
jest.mock('../src/screens/checkins/CheckinMemberCard', () => ({ item }: any) => {
  const { Text } = require('react-native');
  return <Text>{`member-${item.userId}`}</Text>;
});
jest.mock('../src/screens/checkins/CheckinCard', () => ({ item }: any) => {
  const { Text } = require('react-native');
  return <Text>{`checkin-${item.userId}`}</Text>;
});

import CheckinsScreen from '../src/screens/checkins/index';

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: any) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const membersRes = (ids: number[]) => ({
  data: ids.map(id => ({ userId: id, membership: null })),
  config: { userInfo: ids.map(id => ({ id, firstName: `N${id}`, email: `e${id}@x.com` })) },
});
const checkinsRes = (ids: number[]) => ({
  data: ids.map(id => ({ userId: id, createdAt: 1 })),
  config: { userInfo: ids.map(id => ({ id, firstName: `N${id}`, email: `e${id}@x.com` })) },
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat(Infinity).join(''));
const skeletons = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props.testID === 'skeleton-root').length;

const mount = async () => {
  mockState = {
    clubReducer: { clubInfo: { id: 7 }, clubCourts: [], sportsLevel: [] },
    userReducer: { userInfo: { userId: 1 }, userClubs: [{ facilityId: 7, roleId: 4, admin: 1 }] },
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />);
  });
  return r;
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Checkins loading skeleton', () => {
  it('shows the skeleton while the members tab loads, then the cards', async () => {
    const members = deferred<any>();
    const checkins = deferred<any>();
    mockGetMembers.mockReturnValue(members.promise);
    mockGetCheckins.mockReturnValue(checkins.promise);

    const r = await mount();
    expect(skeletons(r)).toBe(1);
    expect(texts(r)).not.toContain('no_results_found');

    await act(async () => {
      members.resolve(membersRes([1, 2]));
      checkins.resolve(checkinsRes([]));
    });
    expect(skeletons(r)).toBe(0);
    expect(texts(r)).toEqual(expect.arrayContaining(['member-1', 'member-2']));
  });

  it('replaces the skeleton with the empty state when there are no members', async () => {
    mockGetMembers.mockResolvedValue({ data: [], config: { userInfo: [] } });
    mockGetCheckins.mockResolvedValue({ data: [], config: { userInfo: [] } });
    const r = await mount();
    expect(skeletons(r)).toBe(0);
    expect(texts(r)).toContain('no_results_found');
  });

  it('never leaves the skeleton on screen after a canceled request', async () => {
    const err: any = new Error('canceled');
    err.name = 'CanceledError';
    mockGetMembers.mockRejectedValue(err);
    mockGetCheckins.mockRejectedValue(err);
    const r = await mount();
    expect(skeletons(r)).toBe(0);
    expect(texts(r)).toContain('no_results_found');
  });

  it('shows the skeleton again on the Check-Ins tab, then the check-in cards', async () => {
    mockGetMembers.mockResolvedValue(membersRes([1]));
    mockGetCheckins.mockResolvedValue(checkinsRes([]));
    const r = await mount();
    expect(texts(r)).toContain('member-1');

    const members = deferred<any>();
    const checkins = deferred<any>();
    mockGetMembers.mockReturnValue(members.promise);
    mockGetCheckins.mockReturnValue(checkins.promise);
    await act(async () => {
      r.root.findByProps({ testID: 'tab-Check-Ins' }).props.onPress();
    });
    expect(skeletons(r)).toBe(1);
    expect(texts(r)).not.toContain('member-1');

    await act(async () => {
      members.resolve(membersRes([5]));
      checkins.resolve(checkinsRes([5, 6]));
    });
    expect(skeletons(r)).toBe(0);
    expect(texts(r)).toEqual(expect.arrayContaining(['checkin-5', 'checkin-6']));
  });

  it('only the latest request controls the skeleton when tabs switch quickly', async () => {
    const first = deferred<any>();
    mockGetMembers.mockReturnValue(first.promise);
    mockGetCheckins.mockReturnValue(first.promise);
    const r = await mount();

    const second = deferred<any>();
    mockGetMembers.mockReturnValue(second.promise);
    mockGetCheckins.mockReturnValue(second.promise);
    await act(async () => {
      r.root.findByProps({ testID: 'tab-Check-Ins' }).props.onPress();
    });

    await act(async () => {
      first.resolve(membersRes([1]));
    });
    expect(skeletons(r)).toBe(1);
    expect(texts(r)).not.toContain('member-1');

    await act(async () => {
      second.resolve(checkinsRes([9]));
    });
    expect(skeletons(r)).toBe(0);
    expect(texts(r)).toContain('checkin-9');
  });

  it('no longer renders the blocking full-screen spinner overlay', async () => {
    const members = deferred<any>();
    mockGetMembers.mockReturnValue(members.promise);
    mockGetCheckins.mockReturnValue(members.promise);
    const r = await mount();
    const overlays = r.root.findAll(
      n => typeof n.type === 'string' && n.props.style && JSON.stringify(n.props.style).includes('rgba(0, 0, 0, 0.1)'),
    );
    expect(overlays).toHaveLength(0);
  });
});
