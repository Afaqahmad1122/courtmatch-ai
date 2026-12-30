/** Member-side Leagues tab: loading, tabs, filters, search, pagination, errors, stale responses, visibility rules. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FlatList, Pressable, Text} from 'react-native';
import {RefreshControl} from 'react-native-gesture-handler';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  const RefreshControl = (_p: any) => null;
  return {RefreshControl, Pressable: RN.Pressable, ScrollView: RN.ScrollView};
});

const mockFocus: {cb: null | (() => void)} = {cb: null};
const mockNav = {navigate: jest.fn(), isFocused: jest.fn(() => true)};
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
  LEAGUES_PAGE_SIZE: 3,
  getLeaguesTabAction: (...a: any[]) => mockGetTab(...a),
  getLeaguesTabCountAction: (...a: any[]) => mockGetCount(...a),
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, sports: []}, clubCourts: [], sportsLevel: [], sports: []},
  userReducer: {userClubs: [], userInfo: {userId: 9, gender: {code: 'F'}}},
};
const mockPerm = {canManageLeague: false, canManageLadder: false, canManageTournament: false};
const mockAccess: {admin: any} = {admin: undefined};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({line: {}, emptyContainer: {}, emptyTxt: {}}),
}));
jest.mock('../src/utils/useFacilityPermission', () => ({useFacilityPermission: () => mockPerm}));
jest.mock('../src/utils/hasPermission', () => ({
  checkUserHasAccessToClub: () => (mockAccess.admin === undefined ? undefined : {admin: mockAccess.admin}),
}));
jest.mock('../src/utils/functions', () => ({addUserInfoToData: ({events}: any) => events.data}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/LeagueCard', () => {
  const {Text} = require('react-native');
  return (p: any) => <Text>{`card:${p.item.name}`}</Text>;
});
jest.mock('../src/components/ProgramCard', () => () => null);

const mockFab: {options: any[]} = {options: []};
jest.mock('../src/components/CreateEventFab', () => (p: any) => {
  mockFab.options = p.options;
  return null;
});

const mockSearch: {props: any} = {props: null};
jest.mock('../src/components/SimpleTextInput', () => (p: any) => {
  mockSearch.props = p;
  return null;
});
const mockPills: {props: any} = {props: null};
jest.mock('../src/screens/home/HomeListView', () => ({
  SubTabPills: (p: any) => {
    mockPills.props = p;
    return null;
  },
}));
jest.mock('../src/assets/icons', () => {
  const {Text} = require('react-native');
  return {FiltersSvg: () => <Text>filters-icon</Text>, CloseSvg: () => <Text>close-icon</Text>};
});
jest.mock('../src/assets/icons/svg/SearchIcon', () => {
  const {Text} = require('react-native');
  return () => <Text>search-icon</Text>;
});
const mockShowSheet = jest.fn();
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: (...a: any[]) => mockShowSheet(...a)}}));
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

const ev = (ids: number[], extra: any = {}) => ({
  data: ids.map(id => ({id, name: `League ${id}`, ...extra})),
});
const flush = () => act(async () => {});
type R = ReactTestRenderer.ReactTestRenderer;

const mounted: R[] = [];
const render = async () => {
  let r!: R;
  await act(async () => {
    r = ReactTestRenderer.create(<LeaguesScreen />);
  });
  mounted.push(r);
  await flush();
  return r;
};

afterEach(async () => {
  while (mounted.length) {
    const r = mounted.pop()!;
    try {
      await act(async () => r.unmount());
    } catch {}
  }
});

const texts = (r: R) =>
  r.root
    .findAllByType(Text)
    .map(n => [n.props.children].flat().join(''))
    .filter(Boolean);
const list = (r: R) => r.root.findByType(FlatList as any);
const cards = (r: R) => list(r).props.data.map((i: any) => i.name);
const pressableWith = (r: R, label: string) => {
  const textNode = r.root.findAllByType(Text).find(n => n.props.children === label)!;
  let p: any = textNode;
  while (p && typeof p.props?.onPress !== 'function') p = p.parent;
  return p.props as {onPress: () => void};
};
const pressByTestText = (r: R, label: string) =>
  act(async () => {
    pressableWith(r, label).onPress();
  });
const refreshControl = (r: R) => r.root.findByType(RefreshControl as any).props;
const pullToRefresh = (r: R) =>
  act(async () => {
    refreshControl(r).onRefresh();
  });
const endReached = (r: R) =>
  act(async () => {
    list(r).props.onEndReached();
  });
const selectTab = (tab: string) =>
  act(async () => {
    mockPills.props.onSelect(tab);
  });
const sheetPayload = () => mockShowSheet.mock.calls[mockShowSheet.mock.calls.length - 1][1].payload;

const upcomingCalls = () => mockGetTab.mock.calls.filter(c => c[0].tab === 'upcoming');
const pastCalls = () => mockGetTab.mock.calls.filter(c => c[0].tab === 'past');

beforeEach(() => {
  jest.clearAllMocks();
  mockGetTab.mockReset();
  mockGetCount.mockReset();
  mockGetCount.mockResolvedValue(0);
  mockState.clubReducer = {clubInfo: {id: 1, sports: []}, clubCourts: [], sportsLevel: [], sports: []};
  mockState.userReducer = {userClubs: [], userInfo: {userId: 9, gender: {code: 'F'}}};
  mockPerm.canManageLeague = mockPerm.canManageLadder = mockPerm.canManageTournament = false;
  mockAccess.admin = undefined;
  mockNav.isFocused.mockReturnValue(true);
  mockSearch.props = null;
});

describe('Leagues tab (member): initial load', () => {
  it('requests the upcoming tab for the active club on page 0 as a non-admin', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2]));
    const r = await render();
    expect(mockGetTab).toHaveBeenCalledTimes(1);
    const params = mockGetTab.mock.calls[0][0];
    expect(params).toMatchObject({facilityId: 1, tab: 'upcoming', page: 0, isAdmin: false});
    expect(mockGetTab.mock.calls[0][1]).toBeInstanceOf(AbortSignal);
    expect(cards(r)).toEqual(['League 1', 'League 2']);
    await act(async () => r.unmount());
  });

  it('fetches only once on mount (no double fetch)', async () => {
    mockGetTab.mockResolvedValue(ev([1]));
    const r = await render();
    expect(upcomingCalls()).toHaveLength(1);
    expect(mockGetCount).toHaveBeenCalledTimes(2);
    await act(async () => r.unmount());
  });

  it('passes isAdmin=true when the user is admin of the club', async () => {
    mockAccess.admin = 1;
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    expect(mockGetTab.mock.calls[0][0].isAdmin).toBe(true);
    await act(async () => r.unmount());
  });

  it('admin flag as string "0" is not treated as admin', async () => {
    mockAccess.admin = '0';
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    expect(mockGetTab.mock.calls[0][0].isAdmin).toBe(false);
    await act(async () => r.unmount());
  });

  it('no club selected: no network calls and the empty text shows', async () => {
    mockState.clubReducer.clubInfo = undefined;
    const r = await render();
    expect(mockGetTab).not.toHaveBeenCalled();
    expect(mockGetCount).not.toHaveBeenCalled();
    expect(texts(r)).toContain('leagues_empty_text');
    await act(async () => r.unmount());
  });

  it('empty result shows the empty text, not an error', async () => {
    mockGetTab.mockResolvedValueOnce({data: []});
    const r = await render();
    expect(texts(r)).toContain('leagues_empty_text');
    expect(texts(r)).not.toContain('something_went_wrong');
    await act(async () => r.unmount());
  });

  it('response without a data array does not crash', async () => {
    mockGetTab.mockResolvedValueOnce({});
    const r = await render();
    expect(texts(r)).toContain('leagues_empty_text');
    await act(async () => r.unmount());
  });

  it('request failure (undefined) shows the error text and tapping retries', async () => {
    mockGetTab.mockResolvedValueOnce(undefined);
    const r = await render();
    expect(texts(r)).toContain('something_went_wrong');
    mockGetTab.mockResolvedValueOnce(ev([5]));
    await pressByTestText(r, 'something_went_wrong');
    expect(cards(r)).toEqual(['League 5']);
    expect(texts(r)).not.toContain('something_went_wrong');
    await act(async () => r.unmount());
  });

  it('request throwing shows the error text instead of crashing', async () => {
    mockGetTab.mockRejectedValueOnce(new Error('boom'));
    const r = await render();
    expect(texts(r)).toContain('something_went_wrong');
    await act(async () => r.unmount());
  });

  it('retry while the retry is already in flight does not double fetch', async () => {
    mockGetTab.mockResolvedValueOnce(undefined);
    const r = await render();
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await pressByTestText(r, 'something_went_wrong');
    expect(mockGetTab).toHaveBeenCalledTimes(2);
    await act(async () => d.resolve(ev([1])));
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): tab counts and switching', () => {
  it('shows counts from the count endpoint and leaves them blank on failure', async () => {
    mockGetCount.mockImplementation(async (p: any) => (p.tab === 'upcoming' ? 7 : null));
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    expect(mockPills.props.data).toEqual([
      {key: 'upcoming', title: 'upcoming', count: 7},
      {key: 'past', title: 'past', count: undefined},
    ]);
    await act(async () => r.unmount());
  });

  it('switching to past loads once and switching back does not refetch upcoming', async () => {
    mockGetTab.mockImplementation(async (p: any) => (p.tab === 'past' ? ev([21]) : ev([1])));
    const r = await render();
    await selectTab('past');
    expect(pastCalls()).toHaveLength(1);
    expect(pastCalls()[0][0]).toMatchObject({tab: 'past', page: 0});
    expect(cards(r)).toEqual(['League 21']);
    await selectTab('upcoming');
    expect(upcomingCalls()).toHaveLength(1);
    expect(cards(r)).toEqual(['League 1']);
    await selectTab('past');
    expect(pastCalls()).toHaveLength(1);
    await act(async () => r.unmount());
  });

  it('rapid double tap on the same unloaded tab fetches once', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await selectTab('past');
    await selectTab('past');
    expect(pastCalls()).toHaveLength(1);
    await act(async () => d.resolve(ev([21])));
    expect(cards(r)).toEqual(['League 21']);
    await act(async () => r.unmount());
  });

  it('past tab failure shows its own error while upcoming keeps its data', async () => {
    mockGetTab.mockImplementation(async (p: any) => (p.tab === 'past' ? undefined : ev([1])));
    const r = await render();
    await selectTab('past');
    expect(texts(r)).toContain('something_went_wrong');
    await selectTab('upcoming');
    expect(cards(r)).toEqual(['League 1']);
    expect(texts(r)).not.toContain('something_went_wrong');
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): visibility rules', () => {
  const mixed = {
    data: [
      {id: 1, name: 'Mens', genderCode: 'M', userEvents: []},
      {id: 2, name: 'Womens', genderCode: 'F', userEvents: []},
      {id: 3, name: 'Mixed', genderCode: 'A', userEvents: []},
      {id: 4, name: 'MensJoined', genderCode: 'M', userEvents: [{userId: 9}]},
      {id: 5, name: 'NoGender', userEvents: []},
    ],
  };

  it('hides leagues of the other gender unless the member is already enrolled', async () => {
    mockGetTab.mockResolvedValueOnce(mixed);
    const r = await render();
    expect(cards(r)).toEqual(['Womens', 'Mixed', 'MensJoined', 'NoGender']);
    await act(async () => r.unmount());
  });

  it('shows everything when the member has no gender on file', async () => {
    mockState.userReducer.userInfo = {userId: 9};
    mockGetTab.mockResolvedValueOnce(mixed);
    const r = await render();
    expect(cards(r)).toHaveLength(5);
    await act(async () => r.unmount());
  });

  it('enrolled-by-string-id still matches (loose userId compare)', async () => {
    mockGetTab.mockResolvedValueOnce({
      data: [{id: 1, name: 'Mens', genderCode: 'M', userEvents: [{userId: '9'}]}],
    });
    const r = await render();
    expect(cards(r)).toEqual(['Mens']);
    await act(async () => r.unmount());
  });

  it('league with null userEvents does not crash', async () => {
    mockGetTab.mockResolvedValueOnce({data: [{id: 1, name: 'Mens', genderCode: 'M', userEvents: null}]});
    const r = await render();
    expect(cards(r)).toEqual([]);
    expect(texts(r)).toContain('leagues_empty_text');
    await act(async () => r.unmount());
  });

  it('managers see every gender', async () => {
    mockPerm.canManageLeague = true;
    mockGetTab.mockResolvedValueOnce(mixed);
    const r = await render();
    expect(cards(r)).toHaveLength(5);
    await act(async () => r.unmount());
  });

  it('club admins see every gender', async () => {
    mockAccess.admin = 1;
    mockGetTab.mockResolvedValueOnce(mixed);
    const r = await render();
    expect(cards(r)).toHaveLength(5);
    await act(async () => r.unmount());
  });

  it('create FAB gets no options for a plain member', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    expect(mockFab.options).toEqual([]);
    await act(async () => r.unmount());
  });

  it('status dropdown hides Draft for members and shows it for managers', async () => {
    mockGetTab.mockResolvedValue(ev([1]));
    let r = await render();
    await pressByTestText(r, 'filters-icon');
    expect(sheetPayload().statusDropdown.map((x: any) => x.value)).toEqual(['All', 'Published']);
    await act(async () => r.unmount());

    mockPerm.canManageLadder = true;
    r = await render();
    await pressByTestText(r, 'filters-icon');
    expect(sheetPayload().statusDropdown.map((x: any) => x.value)).toEqual(['All', 'Published', 'Draft']);
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): search', () => {
  const openSearch = async (r: R) => {
    await pressByTestText(r, 'search-icon');
  };
  const data = {data: [{id: 1, name: 'Summer Singles'}, {id: 2, name: 'winter doubles'}, {id: 3}]};

  it('filters case-insensitively, trims, and tolerates items without a name', async () => {
    mockGetTab.mockResolvedValueOnce(data);
    const r = await render();
    expect(cards(r)).toHaveLength(3);
    await openSearch(r);
    await act(async () => mockSearch.props.onChangeText('  SINGLES '));
    expect(cards(r)).toEqual(['Summer Singles']);
    await act(async () => mockSearch.props.onChangeText('DOUBLES'));
    expect(cards(r)).toEqual(['winter doubles']);
    await act(async () => r.unmount());
  });

  it('no match shows the empty text; whitespace-only shows everything', async () => {
    mockGetTab.mockResolvedValueOnce(data);
    const r = await render();
    await openSearch(r);
    await act(async () => mockSearch.props.onChangeText('zzz'));
    expect(cards(r)).toEqual([]);
    expect(texts(r)).toContain('leagues_empty_text');
    await act(async () => mockSearch.props.onChangeText('   '));
    expect(cards(r)).toHaveLength(3);
    await act(async () => r.unmount());
  });

  it('closing the search clears the query and restores the list without refetching', async () => {
    mockGetTab.mockResolvedValueOnce(data);
    const r = await render();
    await openSearch(r);
    await act(async () => mockSearch.props.onChangeText('summer'));
    expect(cards(r)).toHaveLength(1);
    await pressByTestText(r, 'close-icon');
    expect(cards(r)).toHaveLength(3);
    expect(mockSearch.props).not.toBeNull();
    expect(mockGetTab).toHaveBeenCalledTimes(1);
    await act(async () => r.unmount());
  });

  it('search applies to the active tab only', async () => {
    mockGetTab.mockImplementation(async (p: any) =>
      p.tab === 'past' ? {data: [{id: 9, name: 'Old Cup'}]} : data,
    );
    const r = await render();
    await openSearch(r);
    await act(async () => mockSearch.props.onChangeText('summer'));
    await selectTab('past');
    expect(cards(r)).toEqual([]);
    await act(async () => mockSearch.props.onChangeText('old'));
    expect(cards(r)).toEqual(['Old Cup']);
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): filters', () => {
  it('applying a sport filter refetches with that sport and resets pagination', async () => {
    mockGetTab.mockResolvedValue(ev([1]));
    const r = await render();
    await pressByTestText(r, 'filters-icon');
    await act(async () => sheetPayload().setSelectedSportId(4));
    await act(async () => sheetPayload().onFilterPress());
    await flush();
    const last = upcomingCalls().pop()![0];
    expect(last).toMatchObject({sport: 4, page: 0});
    await act(async () => r.unmount());
  });

  it('status, type, gender and date filters are all forwarded', async () => {
    mockGetTab.mockResolvedValue(ev([1]));
    const r = await render();
    await pressByTestText(r, 'filters-icon');
    await act(async () => {
      sheetPayload().setSelectedStatus(1);
      sheetPayload().setSelectedType('League');
      sheetPayload().setSelectedGender('F');
      sheetPayload().setSelectedDate('2026-11-02');
    });
    await act(async () => sheetPayload().onFilterPress());
    await flush();
    const last = upcomingCalls().pop()![0];
    expect(last).toMatchObject({status: 1, type: 'League', gender: 'F', date: '2026-11-02'});
    await act(async () => r.unmount());
  });

  it('applying a filter swaps the stale list for the loading skeleton until new data arrives', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2]));
    const r = await render();
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await pressByTestText(r, 'filters-icon');
    await act(async () => sheetPayload().onFilterPress());
    expect(cards(r)).toEqual([]);
    expect(texts(r)).not.toContain('leagues_empty_text');
    expect(texts(r)).not.toContain('something_went_wrong');
    await act(async () => d.resolve(ev([7])));
    expect(cards(r)).toEqual(['League 7']);
    await act(async () => r.unmount());
  });

  it('pull-to-refresh keeps the current list visible while reloading', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2]));
    const r = await render();
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await pullToRefresh(r);
    expect(cards(r)).toEqual(['League 1', 'League 2']);
    expect(refreshControl(r).refreshing).toBe(true);
    await act(async () => d.resolve(ev([7])));
    expect(cards(r)).toEqual(['League 7']);
    await act(async () => r.unmount());
  });

  it('a second filter change while the first is loading refetches and the stale response is ignored', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    const first = deferred<any>();
    const second = deferred<any>();
    mockGetTab.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await pressByTestText(r, 'filters-icon');
    await act(async () => {
      sheetPayload().setSelectedSportId(4);
      sheetPayload().onFilterPress();
    });
    await act(async () => {
      sheetPayload().setSelectedStatus(1);
      sheetPayload().onFilterPress();
    });
    const calls = upcomingCalls();
    expect(calls).toHaveLength(3);
    expect(calls[2][0]).toMatchObject({sport: 4, status: 1, page: 0});
    await act(async () => second.resolve(ev([9])));
    await act(async () => first.resolve(ev([8])));
    expect(cards(r)).toEqual(['League 9']);
    await act(async () => r.unmount());
  });

  it('a failed filter request replaces the skeleton with the error text', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce(undefined);
    await pressByTestText(r, 'filters-icon');
    await act(async () => sheetPayload().onFilterPress());
    await flush();
    expect(texts(r)).toContain('something_went_wrong');
    expect(cards(r)).toEqual([]);
    await act(async () => r.unmount());
  });

  it('filter yielding no results shows empty text, not the skeleton or error', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce({data: []});
    await pressByTestText(r, 'filters-icon');
    await act(async () => sheetPayload().onFilterPress());
    await flush();
    expect(texts(r)).toContain('leagues_empty_text');
    await act(async () => r.unmount());
  });

  it('refocusing the screen clears stale filters and reloads', async () => {
    mockGetTab.mockResolvedValue(ev([1]));
    const r = await render();
    await pressByTestText(r, 'filters-icon');
    await act(async () => sheetPayload().setSelectedSportId(4));
    await act(async () => sheetPayload().onFilterPress());
    await flush();
    expect(upcomingCalls().pop()![0].sport).toBe(4);

    await act(async () => {
      mockFocus.cb!();
    });
    await flush();
    const last = upcomingCalls().pop()![0];
    expect(last.sport).toBeNull();
    expect(last.status).toBeUndefined();
    await act(async () => r.unmount());
  });

  it('sports dropdown only lists club sports that are not reservation-only', async () => {
    mockState.clubReducer.sports = [
      {id: 1, name: 'Tennis'},
      {id: 2, name: 'Padel'},
      {id: 3, name: 'Golf'},
    ];
    mockState.clubReducer.clubInfo = {id: 1, sports: [{sportId: 1}, {sportId: 2}]};
    mockGetTab.mockResolvedValue(ev([1]));
    const r = await render();
    await pressByTestText(r, 'filters-icon');
    const values = sheetPayload().sportsDropdown.map((x: any) => x.value);
    expect(values[0]).toBe('All');
    expect(values).toEqual(expect.arrayContaining(['Tennis']));
    expect(values).not.toContain('Golf');
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): pagination', () => {
  it('full page shows more via onEndReached; merges and de-duplicates by id', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce(ev([3, 4, 5]));
    await endReached(r);
    expect(mockGetTab.mock.calls[1][0]).toMatchObject({tab: 'upcoming', page: 1});
    expect(cards(r)).toEqual(['League 1', 'League 2', 'League 3', 'League 4', 'League 5']);
    await act(async () => r.unmount());
  });

  it('short page ends pagination (no further requests)', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2]));
    const r = await render();
    await endReached(r);
    await endReached(r);
    expect(mockGetTab).toHaveBeenCalledTimes(1);
    await act(async () => r.unmount());
  });

  it('exactly one extra page then a short page stops', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce(ev([4]));
    await endReached(r);
    await endReached(r);
    expect(mockGetTab).toHaveBeenCalledTimes(2);
    await act(async () => r.unmount());
  });

  it('concurrent onEndReached triggers a single page request', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    await act(async () => {
      list(r).props.onEndReached();
      list(r).props.onEndReached();
    });
    expect(mockGetTab).toHaveBeenCalledTimes(2);
    await act(async () => d.resolve(ev([4])));
    await act(async () => r.unmount());
  });

  it('page failure keeps loaded items, shows retry footer, blocks auto retries, and retry succeeds', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce(undefined);
    await endReached(r);
    expect(cards(r)).toHaveLength(3);
    expect(texts(r)).toContain('something_went_wrong');
    await endReached(r);
    expect(mockGetTab).toHaveBeenCalledTimes(2);

    mockGetTab.mockResolvedValueOnce(ev([4]));
    await pressByTestText(r, 'something_went_wrong');
    expect(mockGetTab).toHaveBeenCalledTimes(3);
    expect(mockGetTab.mock.calls[2][0].page).toBe(1);
    expect(cards(r)).toHaveLength(4);
    expect(texts(r)).not.toContain('something_went_wrong');
    await act(async () => r.unmount());
  });

  it('pagination state is tracked per tab', async () => {
    mockGetTab.mockImplementation(async (p: any) => (p.tab === 'past' ? ev([21, 22]) : ev([1, 2, 3])));
    const r = await render();
    await selectTab('past');
    await endReached(r);
    expect(pastCalls()).toHaveLength(1);
    await selectTab('upcoming');
    mockGetTab.mockResolvedValueOnce(ev([4]));
    await endReached(r);
    expect(upcomingCalls()[1][0].page).toBe(1);
    await act(async () => r.unmount());
  });

  it('onEndReached while the first load has not finished does nothing', async () => {
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    const r = await render();
    await endReached(r);
    expect(mockGetTab).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve(ev([1])));
    await act(async () => r.unmount());
  });

  it('a full page that is entirely hidden by the gender rule still lets the member reach later pages', async () => {
    const hiddenPage = {data: [1, 2, 3].map(id => ({id, name: `Men ${id}`, genderCode: 'M', userEvents: []}))};
    mockGetTab.mockResolvedValueOnce(hiddenPage);
    mockGetTab.mockResolvedValueOnce(ev([4]));
    const r = await render();
    await flush();
    await flush();
    expect(cards(r)).toEqual(['League 4']);
    await act(async () => r.unmount());
  });
});

describe('Leagues tab (member): stale responses and refresh', () => {
  it('pull to refresh replaces list and a late stale response cannot overwrite it', async () => {
    const first = deferred<any>();
    mockGetTab.mockReturnValueOnce(first.promise);
    const r = await render();
    const second = deferred<any>();
    mockGetTab.mockReturnValueOnce(second.promise);
    await pullToRefresh(r);
    await act(async () => second.resolve(ev([2])));
    await act(async () => first.resolve(ev([1])));
    expect(cards(r)).toEqual(['League 2']);
    await act(async () => r.unmount());
  });

  it('refresh resets pagination back to page 0', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    mockGetTab.mockResolvedValueOnce(ev([4, 5, 6]));
    await endReached(r);
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    await pullToRefresh(r);
    await flush();
    mockGetTab.mockResolvedValueOnce(ev([4]));
    await endReached(r);
    expect(mockGetTab.mock.calls.pop()![0].page).toBe(1);
    await act(async () => r.unmount());
  });

  it('page response that lands after a refresh is discarded', async () => {
    mockGetTab.mockResolvedValueOnce(ev([1, 2, 3]));
    const r = await render();
    const page = deferred<any>();
    mockGetTab.mockReturnValueOnce(page.promise);
    await endReached(r);
    mockGetTab.mockResolvedValueOnce(ev([9]));
    await pullToRefresh(r);
    await flush();
    await act(async () => page.resolve(ev([4, 5])));
    expect(cards(r)).toEqual(['League 9']);
    await act(async () => r.unmount());
  });

  it('switching clubs shows the new club data and drops the old counts', async () => {
    mockGetCount.mockResolvedValue(5);
    mockGetTab.mockResolvedValueOnce(ev([1]));
    const r = await render();
    expect(mockPills.props.data[0].count).toBe(5);

    mockState.clubReducer = {...mockState.clubReducer, clubInfo: {id: 2, sports: []}};
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    mockGetCount.mockResolvedValue(1);
    await act(async () => {
      mockFocus.cb!();
      r.update(<LeaguesScreen />);
    });
    await flush();
    await act(async () => d.resolve(ev([30])));
    await flush();
    expect(mockGetTab.mock.calls.pop()![0].facilityId).toBe(2);
    expect(cards(r)).toEqual(['League 30']);
    await act(async () => r.unmount());
  });

  it('unmounting mid-request aborts via the shared signal without throwing', async () => {
    const d = deferred<any>();
    mockGetTab.mockReturnValueOnce(d.promise);
    const r = await render();
    const signal: AbortSignal = mockGetTab.mock.calls[0][1];
    expect(signal.aborted).toBe(false);
    await act(async () => r.unmount());
    expect(signal.aborted).toBe(true);
    await act(async () => d.reject(new Error('aborted')));
  });
});
