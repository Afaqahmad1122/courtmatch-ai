import moment from 'moment';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { isReservationOnlySport } from '../../utils/sportRestrictions';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { checkUserHasAccessToClub } from '../../utils/hasPermission';
import { lightTheme } from '../../constants/theme';
import ProgramCard from '../../components/ProgramCard';
import { addUserInfoToData } from '../../utils/functions';
import {
  LeaguesTab,
  PROGRAMS_PAGE_SIZE,
  ProgramsTabFilters,
  ProgramsTabParams,
  getProgramsTabAction,
  getProgramsTabCountAction,
} from '../../services/V1/actions';
import { getEventsResType } from '../../services/V1/response';
import { DropdownItem } from '../../components/DropdownComponent';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { View, FlatList, StyleSheet, Text, ActivityIndicator, AppState } from 'react-native';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import { Pressable, RefreshControl } from 'react-native-gesture-handler';
import ScreenView from '../../components/ScreenView';
import { FiltersSvg, CloseSvg } from '../../assets/icons';
import SearchIcon from '../../assets/icons/svg/SearchIcon';
import SimpleInput from '../../components/SimpleTextInput';
import CreateEventFab from '../../components/CreateEventFab';
import { SheetManager } from 'react-native-actions-sheet';
import { SubTabPills, SubTabItem } from '../home/HomeListView';
import { hasEventAdminView, isInstructorOnlyRole } from '../../utils/instructorRole';

const S = SkeletonPlaceholder.Item;
const SKL_BG = '#E1E9EE';
const SKL_HL = '#F2F8FC';

const ProgramSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S marginBottom={normalize(16)}>
      {/* cover image */}
      <S width="100%" height={normalize(184)} borderRadius={normalize(6)} />
      {/* title */}
      <S height={normalize(20)} width={200} borderRadius={6} marginTop={normalize(8)} marginBottom={normalize(8)} />
      {/* info rows: icon + text */}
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

const skeletonData = Array.from({ length: 4 });
const ProgramSkeletonList = memo(() => (
  <View>
    {skeletonData.map((_, i) => (
      <ProgramSkeleton key={i} />
    ))}
  </View>
));

type ProgramsTab = LeaguesTab;
type ProgramsLoadMode = 'reset' | 'refresh' | 'silent';
type ProgramsList = getEventsResType['data'];
type TabRecord<T> = Record<ProgramsTab, T>;
type TabStatus = { hasMore: boolean; error: boolean; loadMoreError: boolean };
type FilterOverrides = ProgramsTabFilters & { level?: number | null };

const EMPTY_LIST: ProgramsList = [];
const EMPTY_LISTS: TabRecord<ProgramsList | null> = { upcoming: null, past: null };
const EMPTY_COUNTS: TabRecord<number | null> = { upcoming: null, past: null };
const IDLE_FLAGS: TabRecord<boolean> = { upcoming: false, past: false };
const IDLE_STATUS: TabStatus = { hasMore: false, error: false, loadMoreError: false };
const IDLE_STATUSES: TabRecord<TabStatus> = { upcoming: IDLE_STATUS, past: IDLE_STATUS };
const todayKey = () => moment().format('YYYY-MM-DD');
const msUntilNextDay = () => moment().add(1, 'day').startOf('day').diff(moment()) + 1000;

const keyExtractor = (item: any, index: number) =>
  item?.id != null ? String(item.id) : `program-${index}`;
const listStyle = { flex: 1, paddingTop: normalize(8) };
const listContainerStyle = { flex: 1, marginHorizontal: normalize(16) };
const searchContainerStyle = { marginHorizontal: normalize(16), marginTop: normalize(8) };
const tabsHeaderStyle = { marginHorizontal: -normalize(16), marginBottom: normalize(12) };

const mergeById = (current: ProgramsList, incoming: ProgramsList) => {
  const seen = new Set(current.map((item: any) => item?.id));
  return [...current, ...incoming.filter((item: any) => !seen.has(item?.id))];
};

function ProgramsScreen() {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<any>();
  const { canManageProgram } = useFacilityPermission();

  const { clubInfo, clubCourts, sportsLevel, sports } = useAppSelector(
    state => state.clubReducer,
  );
  const userClubs = useAppSelector(state => state.userReducer.userClubs);
  const clubEntry = checkUserHasAccessToClub(clubInfo?.id, userClubs);
  const isInstructorOnly = isInstructorOnlyRole(clubEntry?.roleId);
  const isClubAdmin = hasEventAdminView(clubEntry);

  const [tab, setTab] = useState<ProgramsTab>('upcoming');
  const [lists, setLists] = useState(EMPTY_LISTS);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [tabStatuses, setTabStatuses] = useState(IDLE_STATUSES);
  const [loadingMore, setLoadingMore] = useState(IDLE_FLAGS);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [dateTo, setDateTo] = useState<string | null>(null);
  const [event, setEvent] = useState<number | null>(null);
  const [recurring, setRecurring] = useState<boolean | null>(null);
  const [sport, setSport] = useState<number | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const [status, setStatus] = useState<1 | 2 | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearchText, setDebouncedSearchText] = useState('');

  const requestIdRef = useRef(0);
  const inFlightRef = useRef({ ...IDLE_FLAGS });
  const staleRef = useRef({ ...IDLE_FLAGS });
  const loadControllerRef = useRef<AbortController | null>(null);
  const loadingMoreRef = useRef({ ...IDLE_FLAGS });
  const pageRef = useRef<TabRecord<number>>({ upcoming: 0, past: 0 });
  const loadedClubIdRef = useRef<number | undefined>(undefined);
  const loadedDayRef = useRef(todayKey());
  const lastRefreshAtRef = useRef(0);
  const filtersRef = useRef<ProgramsTabFilters>({});
  filtersRef.current = { date, dateTo, event, recurring, sport, status };

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearchText(searchText), 300);
    return () => clearTimeout(handler);
  }, [searchText]);

  const isSearchPending =
    showSearch && searchText.trim().toLowerCase() !== debouncedSearchText.trim().toLowerCase();

  const sportsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sports ?? [])
      .filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      .filter((x: any) => !isReservationOnlySport(x.id))
      .map((x: any) => ({ id: x.id, value: x.name, label: x.name }));
    return [{ id: 0, label: t('all'), value: 'All' }, ...options];
  }, [sports, clubInfo?.sports, t]);

  const typesDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (clubInfo?.eventTypes ?? []).map((x: any) => ({
      id: x.id,
      value: x.name,
      label: x.name,
    }));
    return [{ id: 0, label: t('all'), value: 'All' }, ...options];
  }, [clubInfo?.eventTypes, t]);

  const levelsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sportsLevel ?? [])
      .filter((x: any) => x.sportId == sport)
      .map((x: any) => ({ id: x.id, value: x.name, label: x.name }))
      .sort((a: DropdownItem<string>, b: DropdownItem<string>) =>
        a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }),
      );
    return [{ id: 0, label: t('all'), value: 'All' }, ...options];
  }, [sportsLevel, sport, t]);

  const statusDropdown: DropdownItem<string>[] = useMemo(
    () => [
      { id: 0, label: t('all'), value: 'All' },
      { id: 1, label: t('event_published'), value: 'Published' },
      ...(isInstructorOnly ? [] : [{ id: 2, label: t('draft'), value: 'Draft' }]),
    ],
    [t, isInstructorOnly],
  );

  const data = lists[tab] ?? EMPTY_LIST;
  const isTabLoaded = lists[tab] !== null;

  // Search and level are client-side only per the web filtering spec — they
  // narrow the already-fetched list instead of triggering a new request.
  const filteredData = useMemo(() => {
    let filtered = data;
    const q = debouncedSearchText.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((item: any) => item?.name?.toLowerCase().includes(q));
    }
    if (level) {
      const selectedNtrp = sportsLevel?.find((x: any) => x.id == level)?.ntrp;
      const selectedValue = selectedNtrp ? parseFloat(selectedNtrp) : undefined;
      if (selectedValue !== undefined) {
        filtered = filtered.filter((item: any) => {
          const minNtrp = item?.levelMinNtrp;
          return minNtrp !== undefined && parseFloat(minNtrp) >= selectedValue;
        });
      }
    }
    return filtered;
  }, [data, debouncedSearchText, level, sportsLevel]);

  const buildParams = (target: ProgramsTab, page = 0): ProgramsTabParams => ({
    ...filtersRef.current,
    facilityId: clubInfo.id,
    tab: target,
    isAdmin: isClubAdmin,
    page,
  });

  const loadSignal = () => {
    if (!loadControllerRef.current) loadControllerRef.current = new AbortController();
    return loadControllerRef.current.signal;
  };

  const toItems = (events: any): ProgramsList =>
    events?.data?.length > 0
      ? addUserInfoToData({ events, clubInfo, clubCourts, sportsLevel })
      : EMPTY_LIST;

  const loadTab = async (target: ProgramsTab, requestId: number) => {
    inFlightRef.current[target] = true;
    try {
      const events = await getProgramsTabAction(buildParams(target), loadSignal());
      if (requestId !== requestIdRef.current) return;
      if (!events) throw new Error('programs tab request failed');
      pageRef.current[target] = 0;
      staleRef.current[target] = false;
      setLists(prev => ({ ...prev, [target]: toItems(events) }));
      setTabStatuses(prev => ({
        ...prev,
        [target]: {
          hasMore: (events.data?.length ?? 0) >= PROGRAMS_PAGE_SIZE,
          error: false,
          loadMoreError: false,
        },
      }));
    } catch {
      if (requestId !== requestIdRef.current) return;
      setLists(prev => ({ ...prev, [target]: prev[target] ?? EMPTY_LIST }));
      setTabStatuses(prev => ({ ...prev, [target]: { ...IDLE_STATUS, error: true } }));
    } finally {
      if (requestId === requestIdRef.current) inFlightRef.current[target] = false;
    }
  };

  const loadCounts = async (requestId: number) => {
    const [upcoming, past] = await Promise.all([
      getProgramsTabCountAction(buildParams('upcoming'), loadSignal()),
      getProgramsTabCountAction(buildParams('past'), loadSignal()),
    ]);
    if (requestId !== requestIdRef.current) return;
    setCounts({ upcoming, past });
  };

  const getData = async (mode: ProgramsLoadMode = 'silent') => {
    const requestId = ++requestIdRef.current;
    lastRefreshAtRef.current = Date.now();
    loadControllerRef.current?.abort();
    loadControllerRef.current = new AbortController();
    if (!clubInfo?.id) {
      setLists({ upcoming: EMPTY_LIST, past: EMPTY_LIST });
      setIsRefreshing(false);
      return;
    }
    const clubChanged = loadedClubIdRef.current !== clubInfo.id;
    loadedClubIdRef.current = clubInfo.id;
    loadedDayRef.current = todayKey();
    inFlightRef.current = { ...IDLE_FLAGS };
    loadingMoreRef.current = { ...IDLE_FLAGS };
    staleRef.current = { upcoming: true, past: true };
    setLoadingMore(IDLE_FLAGS);
    setTabStatuses(IDLE_STATUSES);
    if (clubChanged) setCounts(EMPTY_COUNTS);
    const keepCache = !clubChanged && mode !== 'reset';
    setLists(prev => (keepCache ? prev : EMPTY_LISTS));
    if (mode === 'refresh') setIsRefreshing(true);
    loadCounts(requestId);
    await loadTab(tab, requestId);
    if (requestId === requestIdRef.current) setIsRefreshing(false);
  };

  const onTabPress = (next: ProgramsTab) => {
    setTab(next);
    if (!clubInfo?.id || inFlightRef.current[next]) return;
    if (lists[next] === null || staleRef.current[next]) {
      loadTab(next, requestIdRef.current);
    }
  };

  const retryTab = () => {
    if (!clubInfo?.id || inFlightRef.current[tab]) return;
    setLists(prev => ({ ...prev, [tab]: null }));
    setTabStatuses(prev => ({ ...prev, [tab]: IDLE_STATUS }));
    loadTab(tab, requestIdRef.current);
  };

  const loadMore = async (force = false) => {
    const target = tab;
    const tabStatus = tabStatuses[target];
    if (
      !clubInfo?.id ||
      lists[target] === null ||
      !tabStatus.hasMore ||
      (tabStatus.loadMoreError && !force) ||
      loadingMoreRef.current[target]
    ) {
      return;
    }
    const requestId = requestIdRef.current;
    const page = pageRef.current[target] + 1;
    loadingMoreRef.current[target] = true;
    setLoadingMore(prev => ({ ...prev, [target]: true }));
    try {
      const events = await getProgramsTabAction(buildParams(target, page), loadSignal());
      if (requestId !== requestIdRef.current) return;
      if (!events) throw new Error('programs tab page failed');
      pageRef.current[target] = page;
      setLists(prev => ({
        ...prev,
        [target]: mergeById(prev[target] ?? EMPTY_LIST, toItems(events)),
      }));
      setTabStatuses(prev => ({
        ...prev,
        [target]: {
          hasMore: (events.data?.length ?? 0) >= PROGRAMS_PAGE_SIZE,
          error: false,
          loadMoreError: false,
        },
      }));
    } catch {
      if (requestId !== requestIdRef.current) return;
      setTabStatuses(prev => ({ ...prev, [target]: { ...prev[target], loadMoreError: true } }));
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current[target] = false;
        setLoadingMore(prev => ({ ...prev, [target]: false }));
      }
    }
  };

  const onFilterPress = (overrides?: FilterOverrides) => {
    if (overrides) {
      const { level: _level, ...serverFilters } = overrides;
      if (!Object.keys(serverFilters).length) return;
      filtersRef.current = { ...filtersRef.current, ...serverFilters };
    }
    getData('reset');
  };

  const handlersRef = useRef({ getData, onTabPress, retryTab, loadMore, onFilterPress });
  handlersRef.current = { getData, onTabPress, retryTab, loadMore, onFilterPress };

  const silentRefresh = useCallback(() => handlersRef.current.getData('silent'), []);
  const pullRefresh = useCallback(() => handlersRef.current.getData('refresh'), []);
  const onTabSelect = useCallback(
    (next: ProgramsTab) => handlersRef.current.onTabPress(next),
    [],
  );
  const onRetryTab = useCallback(() => handlersRef.current.retryTab(), []);
  const onEndReached = useCallback(() => handlersRef.current.loadMore(), []);
  const onRetryLoadMore = useCallback(() => handlersRef.current.loadMore(true), []);
  const onFilterApply = useCallback(
    (overrides?: FilterOverrides) => handlersRef.current.onFilterPress(overrides),
    [],
  );

  useEffect(() => () => loadControllerRef.current?.abort(), []);

  const focusedClubId = clubInfo?.id;
  useFocusEffect(
    useCallback(() => {
      // An edit callback refreshes while this screen is hidden. Avoid immediately
      // repeating that request when goBack focuses Programs again.
      if (
        loadedClubIdRef.current === focusedClubId &&
        Date.now() - lastRefreshAtRef.current < 750
      ) {
        return;
      }
      handlersRef.current.getData('silent');
    }, [focusedClubId]),
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refreshIfNewDay = () => {
      if (todayKey() !== loadedDayRef.current && navigation.isFocused()) {
        handlersRef.current.getData('silent');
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
  }, [navigation]);

  const renderSeparator = useCallback(() => <View style={globalStyles.line} />, [globalStyles.line]);

  const renderItem = useCallback(
    ({ item }: any) => (
      <ProgramCard
        item={item}
        setIsRefreshing={silentRefresh}
        isAdmin={canManageProgram}
      />
    ),
    [canManageProgram, silentRefresh],
  );

  const upcomingCount = counts.upcoming ?? undefined;
  const pastCount = counts.past ?? undefined;
  const tabItems: SubTabItem<ProgramsTab>[] = useMemo(
    () => [
      { key: 'upcoming', title: t('upcoming'), count: upcomingCount },
      { key: 'past', title: t('past'), count: pastCount },
    ],
    [t, upcomingCount, pastCount],
  );

  const listHeader = useMemo(
    () => (
      <View style={tabsHeaderStyle}>
        <SubTabPills data={tabItems} activeKey={tab} onSelect={onTabSelect} />
      </View>
    ),
    [tabItems, tab, onTabSelect],
  );

  const hasTabError = tabStatuses[tab].error;
  const trimmedSearch = debouncedSearchText.trim();
  const emptyComponent = useMemo(() => {
    if (!isTabLoaded) return <ProgramSkeletonList />;
    if (isSearchPending) return null;
    if (hasTabError) {
      return (
        <Pressable style={globalStyles.emptyContainer} onPress={onRetryTab}>
          <Text style={globalStyles.emptyTxt}>{t('something_went_wrong')}</Text>
        </Pressable>
      );
    }
    return (
      <View style={globalStyles.emptyContainer}>
        <Text style={globalStyles.emptyTxt}>
          {trimmedSearch
            ? t('programs_search_empty_text', { query: trimmedSearch })
            : t('programs_empty_text')}
        </Text>
      </View>
    );
  }, [isTabLoaded, isSearchPending, hasTabError, trimmedSearch, globalStyles, onRetryTab, t]);

  const isTabLoadingMore = loadingMore[tab];
  const hasLoadMoreError = tabStatuses[tab].loadMoreError;
  const listFooter = useMemo(() => {
    if (isTabLoadingMore) {
      return <ActivityIndicator style={styles.footer} color={colors.primary} />;
    }
    if (hasLoadMoreError) {
      return (
        <Pressable style={styles.footer} onPress={onRetryLoadMore}>
          <Text style={globalStyles.emptyTxt}>{t('something_went_wrong')}</Text>
        </Pressable>
      );
    }
    return null;
  }, [isTabLoadingMore, hasLoadMoreError, colors.primary, globalStyles, onRetryLoadMore, t]);

  const contentContainerStyle = useMemo(
    () => ({ backgroundColor: colors.background }),
    [colors.background],
  );

  const refreshControl = useMemo(
    () => <RefreshControl onRefresh={pullRefresh} refreshing={isRefreshing} />,
    [pullRefresh, isRefreshing],
  );

  return (
    <ScreenView>
      <MyHeader title={t('programs')} profile />

      <View style={styles.filterContainer}>
        <Pressable
          style={styles.filterBtn}
          onPress={() => {
            SheetManager.show('program-filter-sheet', {
              payload: {
                selectedDate: date,
                setSelectedDate: setDate,
                selectedDateTo: dateTo,
                setSelectedDateTo: setDateTo,
                recurring,
                setRecurring: setRecurring,
                sportsDropdown,
                selectedSportId: sport,
                setSelectedSportId: setSport,
                typesDropdown,
                selectedTypeId: event,
                setSelectedTypeId: setEvent,
                levelsDropdown,
                selectedLevelId: level,
                setSelectedLevelId: setLevel,
                canManage: canManageProgram,
                statusDropdown,
                selectedStatus: status,
                setSelectedStatus: setStatus,
                onFilterPress: onFilterApply,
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
            rightIcon={isSearchPending ? <ActivityIndicator size="small" color={myColors.primary} /> : undefined}
            placeholder={t('search')}
            onChangeText={setSearchText}
            autoFocus
          />
        </View>
      ) : null}

      <View style={listContainerStyle}>
        <FlatList
          refreshControl={refreshControl}
          data={isTabLoaded ? filteredData : EMPTY_LIST}
          keyExtractor={keyExtractor}
          ItemSeparatorComponent={renderSeparator}
          showsVerticalScrollIndicator={false}
          style={listStyle}
          contentContainerStyle={contentContainerStyle}
          renderItem={renderItem}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={7}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={emptyComponent}
          ListFooterComponent={listFooter}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
        />
      </View>

      {canManageProgram ? (
        <CreateEventFab
          options={[
            {
              key: 'program',
              label: t('programs'),
              onPress: () =>
                navigation.navigate('AddProgram', {onDone: silentRefresh}),
            },
          ]}
        />
      ) : null}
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

export default ProgramsScreen;
