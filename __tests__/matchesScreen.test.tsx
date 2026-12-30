/** MatchesScreen: initial load, sorting, day navigation, filter sheet draft/apply/reset, pagination, stale responses and error handling. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {FlatList, RefreshControl} from 'react-native';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn()};
const mockFocus: {cb: null | (() => void)} = {cb: null};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => mockNav,
    useFocusEffect: (cb: () => void) => {
      mockFocus.cb = cb;
      R.useEffect(cb, [cb]);
    },
  };
});

const mockGetMatches = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getMatchesAction: (...args: any[]) => mockGetMatches(...args),
}));

const mockState: any = {
  clubReducer: {
    clubInfo: {id: 1, sports: [{sportId: 1}, {sportId: 2}, {sportId: 21}], eventTypes: []},
    clubCourts: [],
    sports: [
      {id: 1, name: 'Tennis'},
      {id: 2, name: 'Pickleball'},
      {id: 21, name: 'Reservation Only'},
      {id: 3, name: 'Not In Club'},
    ],
    sportsLevel: [
      {id: 10, sportId: 1, name: 'L1', ntrp: '2.5'},
      {id: 11, sportId: 1, name: 'L2', ntrp: '3.0'},
      {id: 12, sportId: 1, name: 'L3', ntrp: '3.5'},
      {id: 20, sportId: 2, name: 'P1', ntrp: '2.5'},
    ],
  },
  userReducer: {userInfo: {userId: 9, firstName: 'Me', profileImage: ''}},
};
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (selector: any) => selector(mockState),
}));

jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({line: {}, emptyContainer: {}, emptyTxt: {}}),
}));
jest.mock('react-native-paper', () => ({ActivityIndicator: () => null}));
jest.mock('react-native-skeleton-placeholder', () => {
  const {View} = require('react-native');
  const S: any = (p: any) => <View testID="skeleton">{p.children}</View>;
  S.Item = (p: any) => <View>{p.children}</View>;
  return {__esModule: true, default: S};
});
jest.mock('../src/assets/icons', () => {
  const {View} = require('react-native');
  const I = () => <View />;
  return {FiltersSvg: I, ChevronRightSvg: I, PlusSvg: I};
});
jest.mock('../src/components/ScreenView', () => (p: any) => p.children);
jest.mock('../src/components/ROW', () => (p: any) => p.children);
jest.mock('../src/components/MyHeader', () => {
  const {Text} = require('react-native');
  return (p: any) => <Text>{p.title}</Text>;
});
jest.mock('../src/components/BottomSheetModalLayout', () => (p: any) =>
  p.isBottomSheetOpen ? <>{p.children}</> : null,
);
jest.mock('react-native-calendars', () => {
  const {Pressable} = require('react-native');
  return {
    Calendar: (p: any) => (
      <Pressable testID="calendar" onPress={() => p.onDayPress({dateString: p.__pick ?? mockPickDate.value})} />
    ),
  };
});
const mockPickDate = {value: ''};
jest.mock('../src/components/Button', () => {
  const {Pressable, Text} = require('react-native');
  return (p: any) => (
    <Pressable testID={`btn-${p.title}`} onPress={p.onPress}>
      <Text>{p.title}</Text>
    </Pressable>
  );
});
jest.mock('../src/components/DropdownComponent', () => {
  const {View, Pressable} = require('react-native');
  return {
    __esModule: true,
    default: (p: any) => (
      <View testID={`dd-${p.label}`} {...{disabled: p.disabled, data: p.data, current: p.value}}>
        {p.data.map((o: any) => (
          <Pressable key={o.value} testID={`dd-${p.label}-${o.value}`} onPress={() => p.onValueChange(o)} />
        ))}
      </View>
    ),
  };
});
jest.mock('../src/components/FloatingButton', () => {
  const {Pressable} = require('react-native');
  return {__esModule: true, default: (p: any) => <Pressable testID="fab" onPress={p.onPressSingleAction} />};
});
const mockCards: {props: any}[] = [];
jest.mock('../src/components/MatchCard', () => {
  const {Text} = require('react-native');
  return {
    __esModule: true,
    default: (p: any) => {
      mockCards.push({props: p});
      return <Text testID={`match-${p.item.id}`}>{`match-${p.item.id}`}</Text>;
    },
  };
});

import MatchesScreen from '../src/screens/matches';

const TODAY = moment().format('YYYY-MM-DD');
const dayTs = (offsetDays: number, hour = 10) =>
  moment().startOf('day').add(offsetDays, 'days').hour(hour).unix();
const ev = (id: number, startDate: number, extra: any = {}) => ({
  id,
  startDate,
  userId: 9,
  userEvents: [{userId: 9}],
  instructors: [],
  sportId: 1,
  levelMinId: 10,
  levelMaxId: 11,
  ...extra,
});
const page = (events: any[], userInfo: any[] = [{id: 9, firstName: 'Me', profileImage: ''}]) => ({
  data: events,
  config: {userInfo},
});
const manyEvents = (n: number, from = 1) => Array.from({length: n}, (_, i) => ev(from + i, dayTs(1, 8) + i));

let renderer: ReactTestRenderer.ReactTestRenderer;
const root = () => renderer.root;
const host = (id: string) =>
  root().findAll(n => n.props.testID === id && typeof n.type === 'string')[0];
const hasHost = (id: string) =>
  root().findAll(n => n.props.testID === id && typeof n.type === 'string').length > 0;
const press = async (id: string) => {
  const n = root().findAll(x => x.props.testID === id && typeof x.props.onPress === 'function')[0];
  if (!n) throw new Error(`no node ${id}`);
  await act(async () => {
    n.props.onPress();
  });
};
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
const texts = () =>
  root()
    .findAll(n => typeof n.type === 'string' && n.type === 'Text')
    .map(n => [].concat(n.props.children).join(''));
const renderedIds = () =>
  root()
    .findAll(n => typeof n.type === 'string' && /^match-\d+$/.test(n.props.testID ?? ''))
    .map(n => n.props.testID);
const listProps = () =>
  root()
    .findAllByType(FlatList)
    .find(l => l.props.onEndReached)!.props;
const lastCall = () => mockGetMatches.mock.calls[mockGetMatches.mock.calls.length - 1];
const mount = async () => {
  await act(async () => {
    renderer = ReactTestRenderer.create(<MatchesScreen />);
  });
  await flush();
};
const screenPressables = () =>
  root().findAll(
    n =>
      typeof n.type !== 'string' &&
      ((n.type as any).displayName || (n.type as any).name) === 'Pressable' &&
      typeof n.props.onPress === 'function' &&
      !n.props.testID,
  );
const pressNav = async (index: number) => {
  await act(async () => {
    screenPressables()[index].props.onPress();
  });
};
const openSheet = () => pressNav(0);
const prevDay = () => pressNav(1);
const nextDay = () => pressNav(2);

beforeEach(() => {
  mockGetMatches.mockReset();
  mockGetMatches.mockResolvedValue(page([]));
  mockNav.navigate.mockReset();
  mockCards.length = 0;
  mockFocus.cb = null;
  mockState.clubReducer.clubInfo = {id: 1, sports: [{sportId: 1}, {sportId: 2}, {sportId: 21}], eventTypes: []};
});
afterEach(() => {
  act(() => renderer?.unmount());
});

describe('MatchesScreen initial load', () => {
  it('fetches once for the club from today onward (not single day)', async () => {
    await mount();
    expect(mockGetMatches).toHaveBeenCalledTimes(1);
    const a = lastCall();
    expect(a[0]).toBe(1);
    expect(a[1]).toBe(TODAY);
    expect(a.slice(2, 8)).toEqual([undefined, undefined, undefined, undefined, 0, 50]);
    expect(a[9]).toBe(false);
  });

  it('does not fetch without a selected club', async () => {
    mockState.clubReducer.clubInfo = {};
    await mount();
    expect(mockGetMatches).not.toHaveBeenCalled();
    expect(texts()).toContain('No Matches');
  });

  it('shows the empty state for an empty list', async () => {
    await mount();
    expect(texts()).toContain('No Matches');
    expect(hasHost('skeleton')).toBe(false);
  });

  it('shows the skeleton while loading and no empty text', async () => {
    let resolve!: (v: any) => void;
    mockGetMatches.mockReturnValue(new Promise(r => (resolve = r)));
    await mount();
    expect(hasHost('skeleton')).toBe(true);
    expect(texts()).not.toContain('No Matches');
    await act(async () => resolve(page([ev(1, dayTs(0))])));
    expect(hasHost('skeleton')).toBe(false);
    expect(renderedIds()).toEqual(['match-1']);
  });

  it('shows today in the header', async () => {
    await mount();
    expect(texts()).toContain(`${moment().format('MMM DD')} (Today)`);
  });

  it('does not crash and stops loading when the API returns false', async () => {
    mockGetMatches.mockResolvedValue(false);
    await mount();
    expect(hasHost('skeleton')).toBe(false);
    expect(texts()).toContain('No Matches');
  });

  it('logs real errors but ignores cancellations, and always stops loading', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    mockGetMatches.mockRejectedValueOnce(Object.assign(new Error('x'), {name: 'CanceledError'}));
    await mount();
    expect(spy).not.toHaveBeenCalled();
    expect(hasHost('skeleton')).toBe(false);
    act(() => renderer.unmount());
    mockGetMatches.mockRejectedValueOnce(new Error('boom'));
    await mount();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(hasHost('skeleton')).toBe(false);
    spy.mockRestore();
  });

  it('aborts the in-flight request on unmount', async () => {
    mockGetMatches.mockReturnValue(new Promise(() => undefined));
    await mount();
    const signal: AbortSignal = lastCall()[8];
    expect(signal.aborted).toBe(false);
    act(() => renderer.unmount());
    expect(signal.aborted).toBe(true);
    await mount();
  });
});

describe('MatchesScreen ordering', () => {
  it('orders today first (asc), then future (asc), then past (desc)', async () => {
    mockGetMatches.mockResolvedValue(
      page([
        ev(1, dayTs(-1)),
        ev(2, dayTs(2)),
        ev(3, dayTs(0, 18)),
        ev(4, dayTs(-3)),
        ev(5, dayTs(1)),
        ev(6, dayTs(0, 9)),
      ]),
    );
    await mount();
    expect(renderedIds()).toEqual(['match-6', 'match-3', 'match-5', 'match-2', 'match-1', 'match-4']);
  });

  it('keeps the order stable-correct when every match is on the same day', async () => {
    mockGetMatches.mockResolvedValue(page([ev(1, dayTs(1, 12)), ev(2, dayTs(1, 8)), ev(3, dayTs(1, 10))]));
    await mount();
    expect(renderedIds()).toEqual(['match-2', 'match-3', 'match-1']);
  });
});

describe('MatchesScreen day navigation', () => {
  it('next day fetches that single day and updates the header', async () => {
    await mount();
    mockGetMatches.mockClear();
    await nextDay();
    const a = lastCall();
    expect(a[1]).toBe(moment().add(1, 'day').format('YYYY-MM-DD'));
    expect(a[4 + 1]).toBeUndefined();
    expect(a[9]).toBe(true);
    expect(a[6]).toBe(0);
    expect(texts()).toContain(moment().add(1, 'day').format('MMM DD'));
  });

  it('previous day goes back relative to the selected date', async () => {
    await mount();
    await nextDay();
    await nextDay();
    await prevDay();
    expect(lastCall()[1]).toBe(moment().add(1, 'day').format('YYYY-MM-DD'));
  });

  it('clears the previous list while the new day loads', async () => {
    mockGetMatches.mockResolvedValueOnce(page([ev(1, dayTs(0))]));
    await mount();
    expect(renderedIds()).toEqual(['match-1']);
    let resolve!: (v: any) => void;
    mockGetMatches.mockReturnValueOnce(new Promise(r => (resolve = r)));
    await nextDay();
    expect(renderedIds()).toEqual([]);
    await act(async () => resolve(page([ev(2, dayTs(1))])));
    expect(renderedIds()).toEqual(['match-2']);
  });

  it('keeps the applied sport when navigating days', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('btn-Confirm');
    await nextDay();
    expect(lastCall()[2]).toBe(1);
  });

  it('ignores a stale response when a newer request was started', async () => {
    await mount();
    let slow!: (v: any) => void;
    mockGetMatches.mockReturnValueOnce(new Promise(r => (slow = r)));
    mockGetMatches.mockResolvedValueOnce(page([ev(2, dayTs(2))]));
    await nextDay();
    await nextDay();
    expect(renderedIds()).toEqual(['match-2']);
    await act(async () => slow(page([ev(1, dayTs(1))])));
    expect(renderedIds()).toEqual(['match-2']);
  });

  it('aborts the superseded request', async () => {
    await mount();
    mockGetMatches.mockReturnValue(new Promise(() => undefined));
    await nextDay();
    const first: AbortSignal = lastCall()[8];
    await nextDay();
    expect(first.aborted).toBe(true);
  });
});

describe('MatchesScreen filter sheet', () => {
  it('only lists club sports that are not reservation-only', async () => {
    await mount();
    await openSheet();
    expect(hasHost('dd-Sport-1')).toBe(true);
    expect(hasHost('dd-Sport-2')).toBe(true);
    expect(hasHost('dd-Sport-21')).toBe(false);
    expect(hasHost('dd-Sport-3')).toBe(false);
    expect(hasHost('dd-Sport-')).toBe(true);
  });

  it('disables level dropdowns until a sport is picked and scopes levels to that sport', async () => {
    await mount();
    await openSheet();
    expect(host('dd-From Level').props.disabled).toBe(true);
    await press('dd-Sport-1');
    expect(host('dd-From Level').props.disabled).toBe(false);
    expect(host('dd-From Level').props.data.map((o: any) => o.value)).toEqual(['', '10', '11', '12']);
    await press('dd-Sport-2');
    expect(host('dd-From Level').props.data.map((o: any) => o.value)).toEqual(['', '20']);
  });

  it('changing sport clears the draft levels', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-Sport-2');
    await press('btn-Confirm');
    expect(lastCall()[3]).toBeUndefined();
    expect(lastCall()[4]).toBeUndefined();
  });

  it('level-from above level-to clears level-to, and vice versa', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('dd-To Level-10');
    await press('dd-From Level-12');
    await press('btn-Confirm');
    expect(lastCall()[3]).toBe(12);
    expect(lastCall()[4]).toBeUndefined();

    await openSheet();
    await press('dd-To Level-10');
    await press('btn-Confirm');
    expect(lastCall()[3]).toBeUndefined();
    expect(lastCall()[4]).toBe(10);
  });

  it('confirm applies date, sport, levels and type as a single-day query from page 0', async () => {
    await mount();
    mockGetMatches.mockClear();
    mockPickDate.value = moment().add(3, 'days').format('YYYY-MM-DD');
    await openSheet();
    await press('calendar');
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-To Level-12');
    await press('dd-Type-4');
    await press('btn-Confirm');
    const a = lastCall();
    expect(a.slice(0, 8)).toEqual([1, mockPickDate.value, 1, 10, 12, 4, 0, 50]);
    expect(a[9]).toBe(true);
    expect(texts()).toContain(moment().add(3, 'days').format('MMM DD'));
    expect(hasHost('calendar')).toBe(false);
  });

  it('picking a sport in the sheet does not fetch or change the list until confirmed', async () => {
    mockGetMatches.mockResolvedValue(page([ev(1, dayTs(0))]));
    await mount();
    mockGetMatches.mockClear();
    await openSheet();
    await press('dd-Sport-1');
    expect(mockGetMatches).not.toHaveBeenCalled();
    expect(renderedIds()).toEqual(['match-1']);
  });

  it('dismissing the sheet without confirming leaves the applied filters untouched', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    mockGetMatches.mockClear();
    await act(async () => {
      root()
        .findAll(n => typeof n.type === 'function' && n.props.onDismiss)[0]
        .props.onDismiss();
    });
    await openSheet();
    expect(host('dd-Sport').props.current).toBeUndefined();
    await nextDay();
    expect(lastCall()[2]).toBeUndefined();
  });

  it('reset restores today, all filters and the not-single-day query', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-Type-2');
    await press('btn-Confirm');
    await openSheet();
    mockGetMatches.mockClear();
    await press('btn-Reset');
    const a = lastCall();
    expect(a.slice(0, 8)).toEqual([1, TODAY, undefined, undefined, undefined, undefined, 0, 50]);
    expect(a[9]).toBe(false);
    expect(texts()).toContain(`${moment().format('MMM DD')} (Today)`);
  });

  it('after reset, day navigation does not reuse the previous level filters', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-To Level-12');
    await press('btn-Confirm');
    await openSheet();
    await press('btn-Reset');
    mockGetMatches.mockClear();
    await nextDay();
    const a = lastCall();
    expect(a[2]).toBeUndefined();
    expect(a[3]).toBeUndefined();
    expect(a[4]).toBeUndefined();
  });

  it('reset button label is a real translation, not the raw key', async () => {
    await mount();
    await openSheet();
    expect(texts()).not.toContain('reset');
    expect(texts()).toContain('Reset');
  });
});

describe('MatchesScreen pagination', () => {
  it('loads the next page when the last page was full', async () => {
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(50)));
    await mount();
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(3, 100)));
    await act(async () => listProps().onEndReached());
    await flush();
    expect(lastCall()[6]).toBe(1);
    expect(listProps().data).toHaveLength(53);
  });

  it('does not load more when the last page was short', async () => {
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(10)));
    await mount();
    mockGetMatches.mockClear();
    await act(async () => listProps().onEndReached());
    await flush();
    expect(mockGetMatches).not.toHaveBeenCalled();
  });

  it('keeps the active filters and single-day mode while paging', async () => {
    mockGetMatches.mockResolvedValue(page(manyEvents(50)));
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('btn-Confirm');
    mockGetMatches.mockClear();
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(2, 500)));
    await act(async () => listProps().onEndReached());
    await flush();
    const a = lastCall();
    expect(a[2]).toBe(1);
    expect(a[6]).toBe(1);
    expect(a[9]).toBe(true);
  });

  it('does not advance the page while a reset load is in progress', async () => {
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(50)));
    await mount();
    mockGetMatches.mockReturnValueOnce(new Promise(() => undefined));
    await nextDay();
    mockGetMatches.mockClear();
    await act(async () => listProps().onEndReached());
    await flush();
    expect(mockGetMatches).not.toHaveBeenCalled();
  });

  it('accumulates user infos across pages so avatars resolve for later pages', async () => {
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(50), [{id: 9, firstName: 'Me'}]));
    await mount();
    mockGetMatches.mockResolvedValueOnce(page(manyEvents(1, 900), [{id: 77, firstName: 'Zed'}]));
    await act(async () => listProps().onEndReached());
    await flush();
    const lookup = mockCards[mockCards.length - 1].props.userInfo;
    expect(lookup(9)?.firstName).toBe('Me');
    expect(lookup(77)?.firstName).toBe('Zed');
    expect(lookup(1234)).toBeUndefined();
  });
});

describe('MatchesScreen refresh and focus', () => {
  it('pull to refresh refetches from page 0 and stops the spinner', async () => {
    mockGetMatches.mockResolvedValueOnce(page([ev(1, dayTs(0))]));
    await mount();
    mockGetMatches.mockResolvedValueOnce(page([ev(2, dayTs(0))]));
    await act(async () => root().findByType(RefreshControl).props.onRefresh());
    await flush();
    expect(lastCall()[6]).toBe(0);
    expect(root().findByType(RefreshControl).props.refreshing).toBe(false);
    expect(renderedIds()).toEqual(['match-2']);
  });

  it('returning to the tab resets filters and refetches from today', async () => {
    await mount();
    await openSheet();
    await press('dd-Sport-1');
    await press('btn-Confirm');
    mockGetMatches.mockClear();
    await act(async () => {
      mockFocus.cb!();
    });
    await flush();
    const a = lastCall();
    expect(a[1]).toBe(TODAY);
    expect(a[2]).toBeUndefined();
    expect(a[9]).toBe(false);
  });

  it('keeps showing the current list during a focus refresh instead of the skeleton', async () => {
    mockGetMatches.mockResolvedValueOnce(page([ev(1, dayTs(0))]));
    await mount();
    mockGetMatches.mockReturnValueOnce(new Promise(() => undefined));
    await act(async () => {
      mockFocus.cb!();
    });
    expect(hasHost('skeleton')).toBe(false);
    expect(renderedIds()).toEqual(['match-1']);
  });
});

describe('MatchesScreen card callbacks and navigation', () => {
  it('onUpdate replaces only the matching match', async () => {
    mockGetMatches.mockResolvedValue(page([ev(1, dayTs(0, 9), {title: 'a'}), ev(2, dayTs(0, 10), {title: 'b'})]));
    await mount();
    const card = mockCards.find(c => c.props.item.id === 1)!.props;
    await act(async () => card.onUpdate({...card.item, title: 'changed'}));
    const latest = (id: number) => [...mockCards].reverse().find(c => c.props.item.id === id)!.props.item;
    expect(latest(1).title).toBe('changed');
    expect(latest(2).title).toBe('b');
  });

  it('onUpdate adds the current user to user infos once', async () => {
    mockGetMatches.mockResolvedValue(page([ev(1, dayTs(0))], []));
    await mount();
    const card = mockCards[mockCards.length - 1].props;
    await act(async () => card.onUpdate(card.item));
    await act(async () => mockCards[mockCards.length - 1].props.onUpdate(card.item));
    const lookup = mockCards[mockCards.length - 1].props.userInfo;
    expect(lookup(9)?.firstName).toBe('Me');
  });

  it('onDelete removes the match and shows the empty state when none remain', async () => {
    mockGetMatches.mockResolvedValue(page([ev(1, dayTs(0))]));
    await mount();
    await act(async () => mockCards[mockCards.length - 1].props.onDelete(1));
    expect(renderedIds()).toEqual([]);
    expect(texts()).toContain('No Matches');
  });

  it('the floating button opens AddMatch', async () => {
    await mount();
    await press('fab');
    expect(mockNav.navigate).toHaveBeenCalledWith('AddMatch');
  });
});
