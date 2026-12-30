/** LeaguesScreen: only one loading indicator at a time (skeleton on first load, pull spinner only when the list is already loaded). */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {RefreshControl} from 'react-native-gesture-handler';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

jest.mock('react-native-gesture-handler', () => {
  const R = require('react');
  const RN = require('react-native');
  const RefreshControl = (_p: any) => null;
  return {RefreshControl, Pressable: RN.Pressable, ScrollView: RN.ScrollView};
});

const mockFocus: {cb: null | (() => void)} = {cb: null};
const mockNav = {navigate: jest.fn(), isFocused: () => true};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => mockNav,
    useIsFocused: () => true,
    useFocusEffect: (cb: () => void) => {
      mockFocus.cb = cb;
      R.useEffect(cb, [cb]);
    },
  };
});

const mockGetTab = jest.fn();
const mockGetCount = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  LEAGUES_PAGE_SIZE: 20,
  getLeaguesTabAction: (...a: any[]) => mockGetTab(...a),
  getLeaguesTabCountAction: (...a: any[]) => mockGetCount(...a),
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, sports: []}, clubCourts: [], sportsLevel: [], sports: []},
  userReducer: {userClubs: [], userInfo: {userId: 9}},
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({line: {}, emptyContainer: {}, emptyTxt: {}}),
}));
jest.mock('../src/utils/useFacilityPermission', () => ({
  useFacilityPermission: () => ({canManageLeague: false, canManageLadder: false, canManageTournament: false}),
}));
jest.mock('../src/utils/hasPermission', () => ({checkUserHasAccessToClub: () => undefined}));
jest.mock('../src/utils/functions', () => ({addUserInfoToData: ({events}: any) => events.data}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/LeagueCard', () => () => null);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/CreateEventFab', () => () => null);
jest.mock('../src/components/SimpleTextInput', () => () => null);
jest.mock('../src/screens/home/HomeListView', () => ({SubTabPills: () => null}));
jest.mock('../src/assets/icons', () => ({FiltersSvg: () => null, CloseSvg: () => null}));
jest.mock('../src/assets/icons/svg/SearchIcon', () => () => null);
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('react-native-skeleton-placeholder', () => {
  const S: any = ({children}: any) => children;
  S.Item = ({children}: any) => children ?? null;
  return {__esModule: true, default: S};
});

import LeaguesScreen from '../src/screens/leagues';

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: any) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
};

const events = (n: number) => ({data: Array.from({length: n}, (_, i) => ({id: i + 1, name: `L${i + 1}`}))});
const flush = () => act(async () => {});

const render = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<LeaguesScreen />);
  });
  return r;
};

const refreshing = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findByType(RefreshControl as any).props.refreshing;
const skeletonVisible = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any)?.Item !== undefined || n.props?.highlightColor !== undefined).length > 0;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetCount.mockResolvedValue(0);
});

describe('LeaguesScreen single loading indicator', () => {
  it('first load: skeleton only, pull spinner stays off, then neither', async () => {
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    const r = await render();
    expect(skeletonVisible(r)).toBe(true);
    expect(refreshing(r)).toBe(false);

    await act(async () => d.resolve(events(2)));
    expect(skeletonVisible(r)).toBe(false);
    expect(refreshing(r)).toBe(false);
    await act(async () => r.unmount());
  });

  it('pull refresh on a loaded list: spinner on, no skeleton, then off', async () => {
    mockGetTab.mockResolvedValueOnce(events(2));
    const r = await render();
    await flush();
    expect(refreshing(r)).toBe(false);

    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await act(async () => {
      r.root.findByType(RefreshControl as any).props.onRefresh();
    });
    expect(refreshing(r)).toBe(true);
    expect(skeletonVisible(r)).toBe(false);

    await act(async () => d.resolve(events(3)));
    expect(refreshing(r)).toBe(false);
    await act(async () => r.unmount());
  });

  it('first load failure: no stuck spinner or skeleton', async () => {
    mockGetTab.mockResolvedValueOnce(undefined);
    const r = await render();
    await flush();
    expect(refreshing(r)).toBe(false);
    expect(skeletonVisible(r)).toBe(false);
    await act(async () => r.unmount());
  });

  it('refresh that fails after a loaded list: spinner stops', async () => {
    mockGetTab.mockResolvedValueOnce(events(2));
    const r = await render();
    await flush();

    mockGetTab.mockResolvedValueOnce(undefined);
    await act(async () => {
      r.root.findByType(RefreshControl as any).props.onRefresh();
    });
    await flush();
    expect(refreshing(r)).toBe(false);
    await act(async () => r.unmount());
  });

  it('empty first load: no spinner or skeleton left behind', async () => {
    mockGetTab.mockResolvedValueOnce({data: []});
    const r = await render();
    await flush();
    expect(refreshing(r)).toBe(false);
    expect(skeletonVisible(r)).toBe(false);
    await act(async () => r.unmount());
  });

  it('refresh control element is stable across unrelated re-renders', async () => {
    mockGetTab.mockResolvedValueOnce(events(1));
    const r = await render();
    await flush();
    const before = r.root.findByType(RefreshControl as any).props.onRefresh;
    await flush();
    expect(r.root.findByType(RefreshControl as any).props.onRefresh).toBe(before);
    await act(async () => r.unmount());
  });
});
