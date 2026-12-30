import moment from 'moment';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { isReservationOnlySport } from '../../utils/sportRestrictions';
import { getGenderMismatch } from '../../utils/eventGender';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import ProgramCard from '../../components/ProgramCard';
import { addUserInfoToData } from '../../utils/functions';
import {
  LEAGUES_PAGE_SIZE,
  LeaguesTab,
  LeaguesTabParams,
  getLeaguesTabAction,
  getLeaguesTabCountAction,
} from '../../services/V1/actions';
import { getEventsResType } from '../../services/V1/response';
import { useGlobalStyles } from '../../constants/golobalStyle';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  Pressable,
  ActivityIndicator,
  AppState,
} from 'react-native';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import LeagueCard from '../../components/LeagueCard';
import { RefreshControl } from 'react-native-gesture-handler';
import ScreenView from '../../components/ScreenView';
import { useNavigation } from '@react-navigation/native';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { checkUserHasAccessToClub } from '../../utils/hasPermission';
import CreateEventFab from '../../components/CreateEventFab';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import { SheetManager } from 'react-native-actions-sheet';
import { FiltersSvg, CloseSvg } from '../../assets/icons';
import SearchIcon from '../../assets/icons/svg/SearchIcon';
import SimpleInput from '../../components/SimpleTextInput';
import { DropdownItem } from '../../components/DropdownComponent';
import { SubTabPills, SubTabItem } from '../home/HomeListView';
import { hasEventAdminView, isInstructorOnlyRole } from '../../utils/instructorRole';

const S = SkeletonPlaceholder.Item;
const SKL_BG = '#E1E9EE';
const SKL_HL = '#F2F8FC';

const LeagueSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S marginBottom={normalize(16)}>
      {/* cover image */}
      <S width="100%" height={normalize(184)} borderRadius={normalize(6)} />
      {/* title */}
      <S height={normalize(20)} width={200} borderRadius={6} marginTop={normalize(8)} marginBottom={normalize(8)} />
      {/* info rows */}
      <S flexDirection="row" alignItems="center" marginBottom={normalize(6)}>
        <S height={normalize(14)} width={normalize(14)} borderRadius={normalize(7)} marginRight={normalize(6)} />
        <S height={normalize(14)} width={160} borderRadius={6} />
      </S>
      <S flexDirection="row" alignItems="center" marginBottom={normalize(6)}>
        <S height={normalize(14)} width={normalize(14)} borderRadius={normalize(7)} marginRight={normalize(6)} />
        <S height={normalize(14)} width={130} borderRadius={6} />
      </S>
      <S flexDirection="row" alignItems="center" marginBottom={normalize(6)}>
        <S height={normalize(14)} width={normalize(14)} borderRadius={normalize(7)} marginRight={normalize(6)} />
        <S height={normalize(14)} width={100} borderRadius={6} />
      </S>
      <S flexDirection="row" alignItems="center" marginBottom={normalize(6)}>
        <S height={normalize(28)} width={normalize(28)} borderRadius={normalize(14)} marginRight={normalize(6)} />
        <S height={normalize(14)} width={90} borderRadius={6} />
      </S>
    </S>
  </SkeletonPlaceholder>
);

const keyExtractor = (item: any, index: number) =>
  item?.id != null ? String(item.id) : `league-${index}`;
const listStyle = { flex: 1, paddingTop: normalize(8) };
const skeletonData = Array.from({ length: 4 });
const LeagueSkeletonList = memo(() => (
  <View>
    {skeletonData.map((_, i) => (
      <LeagueSkeleton key={i} />
    ))}
  </View>
));
const tabsHeaderStyle = {
  marginHorizontal: -normalize(16),
  marginBottom: normalize(12),
};
const listContainerStyle = { flex: 1, marginHorizontal: normalize(16) };
const searchContainerStyle = {
  marginHorizontal: normalize(16),
  marginTop: normalize(8),
};

type LeagueTab = LeaguesTab;
type TabLists = Record<LeagueTab, getEventsResType['data'] | null>;
type TabCounts = Record<LeagueTab, number | null>;
type TabStatus = { hasMore: boolean; error: boolean };
type TabStatuses = Record<LeagueTab, TabStatus>;
const EMPTY_LISTS: TabLists = { upcoming: null, past: null };
const EMPTY_COUNTS: TabCounts = { upcoming: null, past: null };
const IDLE_STATUS: TabStatus = { hasMore: false, error: false };
const IDLE_STATUSES: TabStatuses = { upcoming: IDLE_STATUS, past: IDLE_STATUS };
const EMPTY_LIST: getEventsResType['data'] = [];
const DAY_KEY_FORMAT = 'YYYY-MM-DD';
const todayKey = () => moment().format(DAY_KEY_FORMAT);
const msUntilNextDay = () =>
  moment().add(1, 'day').startOf('day').diff(moment()) + 1000;

const mergeById = (
  current: getEventsResType['data'],
  incoming: getEventsResType['data'],
) => {
  const seen = new Set(current.map((item: any) => item?.id));
  return [...current, ...incoming.filter((item: any) => !seen.has(item?.id))];
};

function LeaguesScreen() {
  const colors = lightTheme.colors;
  const contentContainerStyle = useMemo(
    () => ({ backgroundColor: colors.background }),
    [colors.background],
  );
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<any>();
  const { canManageLeague, canManageLadder, canManageTournament } =
    useFacilityPermission();
  const abortSignal = useAbortOnUnmount();

  const { clubInfo, clubCourts, sportsLevel, sports } = useAppSelector(
    state => state.clubReducer,
  );
  const userClubs = useAppSelector(state => state.userReducer.userClubs);
  const userInfo = useAppSelector(state => state.userReducer.userInfo);

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterTick, setFilterTick] = useState(0);
  const [tab, setTab] = useState<LeagueTab>('upcoming');
  const [lists, setLists] = useState<TabLists>(EMPTY_LISTS);
  const [counts, setCounts] = useState<TabCounts>(EMPTY_COUNTS);
  const [tabStatuses, setTabStatuses] = useState<TabStatuses>(IDLE_STATUSES);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [date, setDate] = useState(null);
  const [sport, setSport] = useState(null);
  const [status, setStatus] = useState<number | undefined>(undefined);
  const [type, setType] = useState<string | undefined>(undefined);
  const [gender, setGender] = useState<string | undefined>(undefined);
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');

  const includeDrafts = canManageLeague || canManageLadder || canManageTournament;
  const clubEntry = checkUserHasAccessToClub(clubInfo?.id, userClubs);
  const isInstructorOnly = isInstructorOnlyRole(clubEntry?.roleId);
  const isClubAdmin = Number(clubEntry?.admin) === 1;

  const statusDropdown: DropdownItem<string>[] = useMemo(() => {
    return [
      { id: 0, label: t('all'), value: 'All' },
      { id: 1, label: t('published'), value: 'Published' },
      ...(includeDrafts && !isInstructorOnly
        ? [{ id: 2, label: t('draft'), value: 'Draft' }]
        : []),
    ];
  }, [includeDrafts, isInstructorOnly, t]);

  const typeDropdown: DropdownItem<string>[] = useMemo(() => {
    return [
      { id: 0, code: 'all', label: t('all'), value: 'All' },
      { id: 1, code: 'league', label: t('league'), value: 'League' },
      { id: 2, code: 'ladder', label: t('ladder'), value: 'Ladder' },
      { id: 3, code: 'tournament', label: t('tournament'), value: 'Tournament' },
    ];
  }, [t]);

  const genderDropdown: DropdownItem<string>[] = useMemo(() => {
    return [
      { id: 0, code: 'all', label: t('all'), value: 'All' },
      { id: 1, code: 'M', label: t('men'), value: 'M' },
      { id: 2, code: 'F', label: t('women'), value: 'F' },
      { id: 3, code: 'A', label: t('mixed'), value: 'A' },
    ];
  }, [t]);

  const sportsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sports ?? [])
      .filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      .filter((x: any) => !isReservationOnlySport(x.id))
      .map((x: any) => ({ id: x.id, value: x.name, label: x.name }));
    return [{ id: 0, label: t('all'), value: 'All' }, ...options];
  }, [sports, clubInfo?.sports]);

  const data = lists[tab] ?? EMPTY_LIST;
  const isTabLoaded = lists[tab] !== null;

  const filteredData = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return data;
    return data.filter((item: any) => item?.name?.toLowerCase().includes(q));
  }, [data, searchText]);

  const hasFocusedBeforeRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedBeforeRef.current) {
        hasFocusedBeforeRef.current = true;
        getData();
        return;
      }
      // Reset filters left applied from a previous visit so a stale
      // date/sport/status/type/gender filter doesn't silently persist.
      setDate(null);
      setSport(null);
      setStatus(undefined);
      setType(undefined);
      setGender(undefined);
      setIsRefreshing(true);
    }, [clubInfo?.id]),
  );

  const requestIdRef = useRef(0);
  const loadedClubIdRef = useRef<number | undefined>(undefined);
  const inFlightRef = useRef<Record<LeagueTab, boolean>>({
    upcoming: false,
    past: false,
  });
  const pageRef = useRef<Record<LeagueTab, number>>({ upcoming: 0, past: 0 });
  const loadingMoreRef = useRef(false);
  const loadedDayRef = useRef(todayKey());

  const buildParams = (target: LeagueTab, page = 0): LeaguesTabParams => ({
    facilityId: clubInfo.id,
    tab: target,
    sport,
    date,
    status,
    type,
    gender,
    isAdmin: hasEventAdminView(clubEntry),
    page,
  });

  const isVisibleToMe = (item: any) =>
    includeDrafts ||
    isClubAdmin ||
    !getGenderMismatch(item?.genderCode, userInfo?.gender) ||
    !!item?.userEvents?.some((x: any) => x?.userId == userInfo?.userId);

  const toItems = (events: any) =>
    events?.data?.length > 0
      ? addUserInfoToData({ events, clubInfo, clubCourts, sportsLevel }).filter(
          isVisibleToMe,
        )
      : EMPTY_LIST;

  const loadTab = async (target: LeagueTab, requestId: number) => {
    inFlightRef.current[target] = true;
    try {
      const events = await getLeaguesTabAction(buildParams(target), abortSignal);
      if (requestId !== requestIdRef.current) return;
      if (!events) throw new Error('leagues tab request failed');
      pageRef.current[target] = 0;
      setLists(prev => ({ ...prev, [target]: toItems(events) }));
      setTabStatuses(prev => ({
        ...prev,
        [target]: {
          hasMore: (events.data?.length ?? 0) >= LEAGUES_PAGE_SIZE,
          error: false,
        },
      }));
    } catch {
      if (requestId !== requestIdRef.current) return;
      setLists(prev => ({ ...prev, [target]: prev[target] ?? EMPTY_LIST }));
      setTabStatuses(prev => ({
        ...prev,
        [target]: { hasMore: false, error: true },
      }));
    } finally {
      if (requestId === requestIdRef.current) inFlightRef.current[target] = false;
    }
  };

  const loadCounts = async (requestId: number) => {
    const [upcoming, past] = await Promise.all([
      getLeaguesTabCountAction(buildParams('upcoming'), abortSignal),
      getLeaguesTabCountAction(buildParams('past'), abortSignal),
    ]);
    if (requestId !== requestIdRef.current) return;
    setCounts({ upcoming, past });
  };

  const getData = async (resetList = false) => {
    const requestId = ++requestIdRef.current;
    if (!clubInfo?.id) {
      setLists({ upcoming: EMPTY_LIST, past: EMPTY_LIST });
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }
    const clubChanged = loadedClubIdRef.current !== clubInfo.id;
    loadedClubIdRef.current = clubInfo.id;
    loadedDayRef.current = todayKey();
    inFlightRef.current = { upcoming: false, past: false };
    loadingMoreRef.current = false;
    setIsLoadingMore(false);
    setLoadMoreFailed(false);
    setTabStatuses(IDLE_STATUSES);
    if (clubChanged) setCounts(EMPTY_COUNTS);
    setLists(prev => ({
      ...EMPTY_LISTS,
      [tab]: clubChanged || resetList ? null : prev[tab],
    }));
    setIsLoading(true);
    loadCounts(requestId);
    await loadTab(tab, requestId);
    if (requestId !== requestIdRef.current) return;
    setIsLoading(false);
    setIsRefreshing(false);
  };

  const onTabPress = (next: LeagueTab) => {
    setTab(next);
    setLoadMoreFailed(false);
    if (lists[next] !== null || !clubInfo?.id || inFlightRef.current[next]) {
      return;
    }
    loadTab(next, requestIdRef.current);
  };

  const retryTab = () => {
    if (!clubInfo?.id || inFlightRef.current[tab]) return;
    setLists(prev => ({ ...prev, [tab]: null }));
    setTabStatuses(prev => ({ ...prev, [tab]: IDLE_STATUS }));
    loadTab(tab, requestIdRef.current);
  };

  const loadMore = async (force = false) => {
    const target = tab;
    if (
      !clubInfo?.id ||
      lists[target] === null ||
      !tabStatuses[target].hasMore ||
      (loadMoreFailed && !force) ||
      loadingMoreRef.current
    ) {
      return;
    }
    const requestId = requestIdRef.current;
    const page = pageRef.current[target] + 1;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const events = await getLeaguesTabAction(
        buildParams(target, page),
        abortSignal,
      );
      if (requestId !== requestIdRef.current) return;
      if (!events) throw new Error('leagues tab page failed');
      pageRef.current[target] = page;
      setLists(prev => ({
        ...prev,
        [target]: mergeById(prev[target] ?? EMPTY_LIST, toItems(events)),
      }));
      setTabStatuses(prev => ({
        ...prev,
        [target]: {
          hasMore: (events.data?.length ?? 0) >= LEAGUES_PAGE_SIZE,
          error: false,
        },
      }));
    } catch {
      if (requestId === requestIdRef.current) setLoadMoreFailed(true);
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  };

  const retryLoadMore = () => {
    setLoadMoreFailed(false);
    loadMoreRef.current(true);
  };

  // The initial load is owned by useFocusEffect above — skip this effect's
  // first run so mount doesn't fetch twice; still refetches on later
  // isRefreshing toggles (e.g. after applying a filter).
  const isInitialRefreshMount = useRef(true);
  useEffect(() => {
    if (isInitialRefreshMount.current) {
      isInitialRefreshMount.current = false;
      return;
    }
    if (isRefreshing) getData();
  }, [isRefreshing]);

  const getDataRef = useRef(getData);
  getDataRef.current = getData;
  const getDataStable = useCallback(() => getDataRef.current(), []);

  const isInitialFilterMount = useRef(true);
  useEffect(() => {
    if (isInitialFilterMount.current) {
      isInitialFilterMount.current = false;
      return;
    }
    getDataRef.current(true);
  }, [filterTick]);
  const onFilterApplied = useCallback(() => setFilterTick(n => n + 1), []);

  useEffect(() => {
    if (date) return;
    let timer: ReturnType<typeof setTimeout>;
    const refreshIfNewDay = () => {
      if (todayKey() !== loadedDayRef.current && navigation.isFocused()) {
        getDataRef.current();
      }
    };
    const scheduleNextDay = () => {
      timer = setTimeout(() => {
        refreshIfNewDay();
        scheduleNextDay();
      }, msUntilNextDay());
    };
    scheduleNextDay();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshIfNewDay();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [date, navigation]);
  const refreshList = useCallback(() => setIsRefreshing(true), []);

  const renderItem = useCallback(
    ({ item }: { item: any }) => (
      <LeagueCard
        item={item}
        setIsRefreshing={refreshList}
        getData={getDataStable}
      />
    ),
    [refreshList, getDataStable],
  );

  const onTabPressRef = useRef(onTabPress);
  onTabPressRef.current = onTabPress;
  const onTabSelect = useCallback((next: LeagueTab) => onTabPressRef.current(next), []);
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;
  const onEndReached = useCallback(() => {
    loadMoreRef.current();
  }, []);
  const retryTabRef = useRef(retryTab);
  retryTabRef.current = retryTab;
  const onRetryTab = useCallback(() => retryTabRef.current(), []);
  const retryLoadMoreRef = useRef(retryLoadMore);
  retryLoadMoreRef.current = retryLoadMore;
  const onRetryLoadMore = useCallback(() => retryLoadMoreRef.current(), []);

  const tabHasMore = tabStatuses[tab].hasMore;
  useEffect(() => {
    if (isTabLoaded && data.length === 0 && tabHasMore && !isLoadingMore && !loadMoreFailed) {
      loadMoreRef.current();
    }
  }, [isTabLoaded, data, tabHasMore, isLoadingMore, loadMoreFailed]);

  const upcomingCount = counts.upcoming ?? undefined;
  const pastCount = counts.past ?? undefined;
  const tabItems: SubTabItem<LeagueTab>[] = useMemo(
    () => [
      { key: 'upcoming', title: t('upcoming'), count: upcomingCount },
      { key: 'past', title: t('past'), count: pastCount },
    ],
    [t, upcomingCount, pastCount],
  );

  const hasTabError = tabStatuses[tab].error;
  const emptyComponent = useMemo(() => {
    if (!isTabLoaded) return <LeagueSkeletonList />;
    if (hasTabError) {
      return (
        <Pressable style={globalStyles.emptyContainer} onPress={onRetryTab}>
          <Text style={globalStyles.emptyTxt}>{t('something_went_wrong')}</Text>
        </Pressable>
      );
    }
    return (
      <View style={globalStyles.emptyContainer}>
        <Text style={globalStyles.emptyTxt}>{t('leagues_empty_text')}</Text>
      </View>
    );
  }, [isTabLoaded, hasTabError, globalStyles, onRetryTab, t]);

  const listFooter = useMemo(() => {
    if (isLoadingMore) {
      return (
        <ActivityIndicator
          style={styles.footer}
          color={myColors.primary}
        />
      );
    }
    if (loadMoreFailed) {
      return (
        <Pressable style={styles.footer} onPress={onRetryLoadMore}>
          <Text style={globalStyles.emptyTxt}>{t('something_went_wrong')}</Text>
        </Pressable>
      );
    }
    return null;
  }, [isLoadingMore, loadMoreFailed, globalStyles, onRetryLoadMore, t]);

  const listHeader = useMemo(
    () => (
      <View style={tabsHeaderStyle}>
        <SubTabPills data={tabItems} activeKey={tab} onSelect={onTabSelect} />
      </View>
    ),
    [tabItems, tab, onTabSelect],
  );

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        onRefresh={getDataStable}
        refreshing={isLoading && isTabLoaded}
      />
    ),
    [getDataStable, isLoading, isTabLoaded],
  );

  const separator = useMemo(
    () => () => <View style={globalStyles.line} />,
    [globalStyles],
  );

  const fabOptions = useMemo(
    () => [
      ...(canManageLeague
        ? [
            {
              key: 'league',
              label: t('create_league') || 'Create League',
              onPress: () =>
                navigation.navigate('AddEditLeague', { onDone: getDataStable }),
            },
          ]
        : []),
      ...(canManageLadder
        ? [
            {
              key: 'ladder',
              label: t('create_ladder') || 'Create Ladder',
              onPress: () =>
                navigation.navigate('AddEditLadder', { onDone: getDataStable }),
            },
          ]
        : []),
      ...(canManageTournament
        ? [
            {
              key: 'tournament',
              label: t('create_tournament') || 'Create Tournament',
              onPress: () =>
                navigation.navigate('TournamentManage', {
                  onDone: getDataStable,
                }),
            },
          ]
        : []),
    ],
    [
      canManageLeague,
      canManageLadder,
      canManageTournament,
      t,
      navigation,
      getDataStable,
    ],
  );

  return (
    <ScreenView>
      <MyHeader title={t('leagues')} profile />

      <View style={styles.filterContainer}>
        <Pressable
          style={styles.filterBtn}
          onPress={() => {
            SheetManager.show('league-filter-sheet', {
              payload: {
                sportsDropdown,
                selectedSportId: sport,
                setSelectedSportId: setSport,
                selectedDate: date,
                setSelectedDate: setDate,
                statusDropdown,
                selectedStatus: status,
                setSelectedStatus: setStatus,
                typeDropdown,
                selectedType: type,
                setSelectedType: setType,
                genderDropdown,
                selectedGender: gender,
                setSelectedGender: setGender,
                onFilterPress: onFilterApplied,
              },
            });
          }}>
          <FiltersSvg style={{}} />
          <Text style={styles.filterTxt}>{t('filters')}</Text>
        </Pressable>
        <Pressable
          hitSlop={8}
          style={styles.searchBtn}
          onPress={() => {
            if (showSearch) {
              setSearchText('');
            }
            setShowSearch(v => !v);
          }}>
          {showSearch ? <CloseSvg /> : <SearchIcon color={myColors.neutral30} />}
        </Pressable>
      </View>

      {showSearch ? (
        <View style={searchContainerStyle}>
          <SimpleInput
            value={searchText}
            leftIcon={<SearchIcon color={myColors.neutral30} />}
            placeholder={t('search')}
            onChangeText={setSearchText}
            autoFocus
          />
        </View>
      ) : null}

      <View style={listContainerStyle}>
        <FlatList
          refreshControl={refreshControl}
          data={filteredData}
          keyExtractor={keyExtractor}
          ItemSeparatorComponent={separator}
          showsVerticalScrollIndicator={false}
          style={listStyle}
          contentContainerStyle={contentContainerStyle}
          renderItem={renderItem}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={7}
          ListHeaderComponent={listHeader}
          ListFooterComponent={listFooter}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={emptyComponent}
        />
      </View>

      <CreateEventFab options={fabOptions} />
    </ScreenView>
  );
}

const styles = StyleSheet.create({
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    height: normalize(56),
    paddingHorizontal: normalize(16),
    borderBottomColor: myColors.neutral90,
  },
  filterBtn: {
    height: '100%',
    gap: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTxt: {
    textAlign: 'center',
    fontFamily: font[600],
    color: myColors.neutral,
    marginStart: normalize(8),
    textAlignVertical: 'center',
  },
  footer: {
    paddingVertical: normalize(16),
    alignItems: 'center',
  },
  searchBtn: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default LeaguesScreen;
