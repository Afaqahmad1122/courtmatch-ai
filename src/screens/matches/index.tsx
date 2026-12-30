import {
    Pressable,

    StyleSheet,
    Text,
    View,
    FlatList,
    RefreshControl,
} from 'react-native';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import { normalize } from '../../utils/responsive';
import { isReservationOnlySport } from '../../utils/sportRestrictions';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';

import { FiltersSvg, ChevronRightSvg, PlusSvg } from '../../assets/icons';

import { useTranslation } from 'react-i18next';
import moment from 'moment';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { addOrSubtractDays, addUserInfoToData, addUserProfileImageToData } from '../../utils/functions';
import { useGlobalStyles } from '../../constants/golobalStyle';
import BottomSheetModalLayout from '../../components/BottomSheetModalLayout';
import ROW from '../../components/ROW';
import { Calendar } from 'react-native-calendars';
import Button from '../../components/Button';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenView from '../../components/ScreenView';
import { useAppSelector } from '../../redux/hooks';
import { getEventsResType } from '../../services/V1/response';
import { getMatchesAction } from '../../services/V1/actions';
import MatchCard from '../../components/MatchCard';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import MyHeader from '../../components/MyHeader';
import FabBtn from '../../components/FloatingButton';
import { ActivityIndicator } from 'react-native-paper';

const S = SkeletonPlaceholder.Item;
const SKL_BG = '#E1E9EE';
const SKL_HL = '#F2F8FC';

const MATCH_TYPES = [
    { id: 1, name: "Men's singles", gender: 'M', size: 1 },
    { id: 2, name: "Men's doubles", gender: 'M', size: 2 },
    { id: 3, name: "Women's singles", gender: 'F', size: 1 },
    { id: 4, name: "Women's doubles", gender: 'F', size: 2 },
    { id: 5, name: 'Mixed singles', gender: 'A', size: 1 },
    { id: 6, name: 'Mixed doubles', gender: 'A', size: 2 },
];

const matchKeyExtractor = (item: any) => String(item.id);

const MatchSkeleton = () => (
    <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
        <S marginVertical={normalize(16)} marginHorizontal={normalize(16)}>
            {/* date row: icon + text, join button floated right */}
            <S flexDirection="row" alignItems="center" justifyContent="space-between" marginBottom={normalize(6)}>
                <S flexDirection="row" alignItems="center">
                    <S height={normalize(14)} width={normalize(14)} borderRadius={normalize(7)} marginRight={normalize(6)} />
                    <S height={normalize(14)} width={150} borderRadius={6} />
                </S>
                <S height={normalize(40)} width={100} borderRadius={normalize(4)} />
            </S>
            {/* time row: icon + text */}
            <S flexDirection="row" alignItems="center" marginBottom={normalize(12)}>
                <S height={normalize(14)} width={normalize(14)} borderRadius={normalize(7)} marginRight={normalize(6)} />
                <S height={normalize(14)} width={110} borderRadius={6} />
            </S>
            {/* badges: sport + type + level */}
            <S flexDirection="row" marginBottom={normalize(12)}>
                <S height={normalize(24)} width={60} borderRadius={normalize(4)} marginRight={normalize(6)} />
                <S height={normalize(24)} width={80} borderRadius={normalize(4)} marginRight={normalize(6)} />
                <S height={normalize(24)} width={70} borderRadius={normalize(4)} />
            </S>
            {/* created by: label + avatar + name + player avatars */}
            <S flexDirection="row" alignItems="center" marginBottom={normalize(6)}>
                <S height={normalize(14)} width={20} borderRadius={4} marginRight={normalize(4)} />
                <S height={40} width={40} borderRadius={20} marginRight={normalize(4)} />
                <S height={normalize(14)} width={70} borderRadius={6} marginRight={normalize(12)} />
                <S height={40} width={40} borderRadius={20} />
                <S height={40} width={40} borderRadius={20} marginLeft={normalize(-12)} />
                <S height={40} width={40} borderRadius={20} marginLeft={normalize(-12)} />
            </S>
            {/* spots remaining */}
            <S flexDirection="row" alignItems="center" marginBottom={normalize(12)}>
                <S height={normalize(24)} width={normalize(24)} borderRadius={normalize(4)} marginRight={normalize(4)} />
                <S height={normalize(14)} width={20} borderRadius={4} marginRight={normalize(4)} />
                <S height={normalize(24)} width={normalize(24)} borderRadius={normalize(4)} marginRight={normalize(4)} />
                <S height={normalize(14)} width={100} borderRadius={4} />
            </S>
        </S>
    </SkeletonPlaceholder>
);

export default function MatchesScreen() {
    const { t } = useTranslation();
    const navigation = useNavigation();
    // Per-call controller so a rapid day-nav tap or filter change cancels the
    // still-in-flight previous request instead of letting it complete unused.
    const activeControllerRef = useRef<AbortController | null>(null);
    useEffect(() => {
        return () => activeControllerRef.current?.abort();
    }, []);
    const [isFilter, setIsFilter] = useState(false);
    const [selectedDate, setSelectedDate] = useState(moment().format('YYYY-MM-DD'));
    const [date, setDate] = useState<string | undefined>(undefined);
    // false = show all upcoming matches from `selectedDate` onward (default/reset);
    // true = narrow to that single day (explicit filter date pick or day-nav).
    const [singleDay, setSingleDay] = useState(false);
    const [sport, setSport] = useState<number | undefined>(undefined);
    const [levelFrom, setLevelFrom] = useState<number | undefined>(undefined);
    const [levelTo, setLevelTo] = useState<number | undefined>(undefined);
    const [type, setType] = useState<number | undefined>(undefined);

    // Draft filter state, edited inside the sheet only. Applied state (above)
    // only changes on Confirm/Reset, so dismissing the sheet without
    // confirming can't leave the list and the sheet's own controls
    // out of sync with each other.
    const [draftDate, setDraftDate] = useState(selectedDate);
    const [draftSport, setDraftSport] = useState<number | undefined>(undefined);
    const [draftLevelFrom, setDraftLevelFrom] = useState<number | undefined>(undefined);
    const [draftLevelTo, setDraftLevelTo] = useState<number | undefined>(undefined);
    const [draftType, setDraftType] = useState<number | undefined>(undefined);
    const [page, setPage] = useState(0);
    const [total, setTotal] = useState(0);
    const [limit] = useState(50);
    const [isLoading, setIsLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [data, setData] = useState<getEventsResType['data']>([]);
    const [userInfos, setUserInfos] = useState<any[]>([]);

    const currentDate = moment().format('YYYY-MM-DD');
    const globalStyles = useGlobalStyles();
    const insets = useSafeAreaInsets();

    const { clubInfo, clubCourts, sportsLevel, sports } = useAppSelector(
        state => state.clubReducer,
    );
    const { userInfo: me } = useAppSelector(state => state.userReducer);

    const userInfosRef = useRef(userInfos);
    userInfosRef.current = userInfos;
    const userInfo = useCallback(
        (id: number) => userInfosRef.current?.find((x: any) => x.id == id),
        [],
    );

    const sportOptions = useMemo<DropdownItem<string>[]>(
        () => [
            { value: '', label: t('all') || 'All' },
            ...(sports
                ?.filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
                ?.filter((x: any) => !isReservationOnlySport(x.id))
                ?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ?? []),
        ],
        [sports, clubInfo?.sports, t],
    );

    const levelOptions = useMemo<DropdownItem<string>[]>(
        () => [
            { value: '', label: t('all') || 'All' },
            ...(sportsLevel
                ?.filter((x: any) => x.sportId == draftSport)
                ?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ?? []),
        ],
        [sportsLevel, draftSport, t],
    );

    const typeOptions = useMemo<DropdownItem<string>[]>(
        () => [
            { value: '', label: t('all') || 'All' },
            ...MATCH_TYPES.map((x: any) => ({ value: x.id.toString(), label: x.name })),
        ],
        [t],
    );

  
    const sortMatches = (list: any[]) => {
        const todayStart = moment().startOf('day');
        const groupOf = (match: any) => {
            const dayDiff = moment.unix(match.startDate).startOf('day').diff(todayStart, 'days');
            return dayDiff === 0 ? 0 : dayDiff > 0 ? 1 : 2;
        };
        return [...list].sort((a: any, b: any) => {
            const groupA = groupOf(a);
            const groupB = groupOf(b);
            if (groupA !== groupB) return groupA - groupB;
            return groupA === 2 ? b.startDate - a.startDate : a.startDate - b.startDate;
        });
    };

    const hasFocusedBefore = useRef(false);
    const getDataRequestId = useRef(0);

    
    useFocusEffect(
        useCallback(() => {
            if (!clubInfo?.id) return;
            if (!hasFocusedBefore.current) {
                hasFocusedBefore.current = true;
                getData(true);
            } else {
                setIsRefreshing(true);
                onFilterResetPress();
            }
        }, [clubInfo?.id]),
    );

    const getData = async (
        reset: boolean = false,
        filterOverrides?: {
            date: string;
            sport?: number;
            levelFrom?: number;
            levelTo?: number;
            type?: number;
            singleDay?: boolean;
        },
    ) => {
        const requestId = ++getDataRequestId.current;
        activeControllerRef.current?.abort();
        const controller = new AbortController();
        activeControllerRef.current = controller;
        if (reset) {
            setPage(0);
            setIsLoading(true);
        } else {
            setIsLoadingMore(true);
        }

        if (!clubInfo?.id) {
            setIsLoading(false);
            setIsLoadingMore(false);
            setIsRefreshing(false);
            return;
        }

        try {
            const currentPage = reset ? 0 : page;
          
            const effectiveDate = filterOverrides ? filterOverrides.date : (date ?? selectedDate);
            const effectiveSport = filterOverrides ? filterOverrides.sport : sport;
            const effectiveLevelFrom = filterOverrides ? filterOverrides.levelFrom : levelFrom;
            const effectiveLevelTo = filterOverrides ? filterOverrides.levelTo : levelTo;
            const effectiveType = filterOverrides ? filterOverrides.type : type;
            // No filterOverrides (initial load / loadMore) falls back to the
            // persisted `singleDay` state; an explicit reset or day-nav/filter
            // date pick sets it via filterOverrides.singleDay.
            const effectiveSingleDay = filterOverrides ? (filterOverrides.singleDay ?? true) : singleDay;
            const events = await getMatchesAction(
                clubInfo.id,
                effectiveDate,
                effectiveSport,
                effectiveLevelFrom,
                effectiveLevelTo,
                effectiveType,
                currentPage,
                limit,
                controller.signal,
                effectiveSingleDay,
            );

            
            if (requestId !== getDataRequestId.current) return;

            if (events?.data) {
                const result = addUserProfileImageToData(events);
                const processedData = addUserInfoToData({
                    events: { ...events, data: result },
                    clubInfo,
                    clubCourts,
                    sportsLevel,
                });

                if (events?.config?.userInfo) {
                    if (reset) {
                        setUserInfos(events.config.userInfo);
                    } else {
                        setUserInfos([...userInfos, ...events.config.userInfo]);
                    }
                }

                // total tracks the last fetched page's size (like fetchMyBookings'
                // myBookingsTotal) so loadMore can tell whether that page was full,
                // not the accumulated data length.
                setTotal(events?.data?.length || 0);
                if (reset) {
                    setData(sortMatches(processedData || []));
                } else {
                    setData(sortMatches([...data, ...(processedData || [])]));
                }
            }
        } catch (error: any) {
            const isCanceled =
                error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
            if (!isCanceled) {
                console.error('Error fetching matches:', error);
            }
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
            setIsRefreshing(false);
        }
    };

    useEffect(() => {
        if (page > 0 && !isLoading) {
            getData(false);
        }
    }, [page]);

    const openFilterSheet = () => {
        // Seed the sheet's draft with the currently applied filters every time
        // it opens, so a previous cancel-without-confirming never leaks in.
        setDraftDate(selectedDate);
        setDraftSport(sport);
        setDraftLevelFrom(levelFrom);
        setDraftLevelTo(levelTo);
        setDraftType(type);
        setIsFilter(true);
    };

    const onFilterPress = async () => {
        setSelectedDate(draftDate);
        setDate(draftDate);
        setSport(draftSport);
        setLevelFrom(draftLevelFrom);
        setLevelTo(draftLevelTo);
        setType(draftType);
        setSingleDay(true);
        setIsFilter(false);
        setPage(0);
        setData([]);
        await getData(true, {
            date: draftDate,
            sport: draftSport,
            levelFrom: draftLevelFrom,
            levelTo: draftLevelTo,
            type: draftType,
            singleDay: true,
        });
    };

    const onFilterResetPress = async () => {
        const today = moment().format('YYYY-MM-DD');
        setSelectedDate(today);
        setDate(undefined);
        setSport(undefined);
        setLevelFrom(undefined);
        setLevelTo(undefined);
        setType(undefined);
        setDraftDate(today);
        setDraftSport(undefined);
        setDraftLevelFrom(undefined);
        setDraftLevelTo(undefined);
        setDraftType(undefined);
        setSingleDay(false);
        setIsFilter(false);
        setPage(0);
        // Refetch explicitly with reset values instead of relying on the
        // date-change effect, so this doesn't depend on `date` having
        // actually changed (e.g. reset clicked before any date was applied).
        await getData(true, {
            date: today,
            sport: undefined,
            levelFrom: undefined,
            levelTo: undefined,
            type: undefined,
            singleDay: false,
        });
    };

    const actionsDayHandler = async (day: -1 | 1) => {
        const res = addOrSubtractDays(day, selectedDate);
        setSelectedDate(res);
        // Keep applied date in sync with header navigation (web behavior)
        setDate(res);
        setSingleDay(true);
        setPage(0);
        setData([]);
        await getData(true, { date: res, sport, levelFrom, levelTo, type, singleDay: true });
    };

    const handleSportChange = (item: DropdownItem<string>) => {
        setDraftSport(item.value ? parseInt(item.value) : undefined);
        setDraftLevelFrom(undefined);
        setDraftLevelTo(undefined);
    };

    const handleLevelFromChange = (item: DropdownItem<string>) => {
        const value = item.value ? parseInt(item.value) : undefined;
        setDraftLevelFrom(value);
        if (value && draftLevelTo && value > draftLevelTo) {
            setDraftLevelTo(undefined);
        }
    };

    const handleLevelToChange = (item: DropdownItem<string>) => {
        const value = item.value ? parseInt(item.value) : undefined;
        setDraftLevelTo(value);
        if (value && draftLevelFrom && value < draftLevelFrom) {
            setDraftLevelFrom(undefined);
        }
    };

    const handleTypeChange = (item: DropdownItem<string>) => {
        setDraftType(item.value ? parseInt(item.value) : undefined);
    };

    const handleMatchUpdate = useCallback(
        (updatedItem: any) => {
            setData(prevData =>
                prevData.map(match => (match.id === updatedItem.id ? updatedItem : match)),
            );
            if (me) {
                setUserInfos(prev =>
                    prev.some((u: any) => u.id === me.userId)
                        ? prev
                        : [
                              ...prev,
                              {
                                  id: me.userId,
                                  firstName: me.firstName,
                                  profileImage: me.profileImage,
                              },
                          ],
                );
            }
        },
        [me],
    );

    const handleMatchDelete = useCallback((eventId: any) => {
        setData(prev => prev.filter(m => m.id !== eventId));
    }, []);

    const renderMatch = useCallback(
        ({ item }: { item: any }) => (
            <MatchCard
                item={item}
                userInfo={userInfo}
                onUpdate={handleMatchUpdate}
                onDelete={handleMatchDelete}
            />
        ),
        [userInfo, handleMatchUpdate, handleMatchDelete],
    );

    const ItemSeparator = useCallback(() => <View style={globalStyles.line} />, [globalStyles.line]);

    const listEmpty = useMemo(
        () =>
            !isLoading ? (
                <View style={globalStyles.emptyContainer}>
                    <Text style={globalStyles.emptyTxt}>{t('no_matches') || 'No Matches'}</Text>
                </View>
            ) : null,
        [isLoading, globalStyles.emptyContainer, globalStyles.emptyTxt, t],
    );

    const listFooter = useMemo(
        () =>
            isLoadingMore ? (
                <View style={{ padding: normalize(16) }}>
                    <Text style={styles.loadingText}>{t('loading_more') || 'Loading more...'}</Text>
                </View>
            ) : null,
        [isLoadingMore, t],
    );

    const loadMore = () => {
        if (!isLoadingMore && total >= limit) {
            setPage(page + 1);
        }
    };

    const handleRefresh = () => {
        setIsRefreshing(true);
        setPage(0);
        setData([]);
        getData(true);
    };

    const getDisplayDate = () => {
        const currentDate = date ? moment(date) : moment(selectedDate);
        const today = moment();
        const isToday = currentDate.isSame(today, 'day');
        const dateFormat = currentDate.format('MMM DD');
        return isToday ? `${dateFormat} (Today)` : dateFormat;
    };

    return (
        <ScreenView>
            <MyHeader title={t('matches') || 'Matches'} profile />

            <View style={{ flex: 1 }}>
                <View style={styles.claledarFilterContainer}>
                    <Pressable
                        style={styles.filterBtn}
                        onPress={openFilterSheet}>
                        <FiltersSvg />
                        <Text style={styles.filterTxt}>{getDisplayDate()}</Text>
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: normalize(10),
                            }}>
                            <Pressable onPress={() => actionsDayHandler(-1)}>
                                <ChevronRightSvg
                                    style={{ transform: [{ rotate: '180deg' }] }}
                                />
                            </Pressable>

                            <Pressable onPress={() => actionsDayHandler(1)}>
                                <ChevronRightSvg />
                            </Pressable>
                        </View>
                    </Pressable>


                </View>

                <View style={{ flex: 1, marginHorizontal: normalize(16) }}>

                    {isLoading && !isRefreshing ? (
                        <FlatList
                            data={Array.from({ length: 5 })}
                            keyExtractor={(_, i) => `skeleton-${i}`}
                            scrollEnabled={false}
                            renderItem={() => <MatchSkeleton />}
                            style={{ paddingTop: normalize(8) }}
                        />
                    ) : null}

                    <FlatList
                        refreshControl={
                            <RefreshControl
                                onRefresh={handleRefresh}
                                refreshing={isRefreshing}
                            />
                        }
                        data={isLoading && !isRefreshing ? [] : data}
                        ItemSeparatorComponent={ItemSeparator}

                        showsVerticalScrollIndicator={false}
                        style={{ flex: 1, paddingTop: normalize(8) }}
                        keyExtractor={matchKeyExtractor}
                        renderItem={renderMatch}
                        ListEmptyComponent={listEmpty}
                        onEndReached={loadMore}
                        onEndReachedThreshold={0.5}
                        initialNumToRender={6}
                        maxToRenderPerBatch={6}
                        windowSize={7}
                        ListFooterComponent={listFooter}
                    />
                </View>
            </View>

            <BottomSheetModalLayout
                isBottomSheetOpen={isFilter}
                onDismiss={() => {
                    
                    setSelectedDate(date ?? currentDate);
                    setIsFilter(false);
                }}>
                <ROW p={16}>
                    <Calendar
                        minDate={moment().format('YYYY-MM-DD')}
                        onDayPress={(day: any) => {
                            setDraftDate(day.dateString);
                        }}
                        markedDates={{
                            [draftDate]: {
                                selected: true,
                                disableTouchEvent: true,
                            },
                        }}
                        theme={{
                            'stylesheet.day.basic': {
                                selected: {
                                    borderRadius: 4,
                                    backgroundColor: myColors.primary60,
                                },
                            },
                            borderRadius: 0,
                            todayTextColor: myColors.primary60,
                        }}
                        renderArrow={(direction: 'left' | 'right') => {
                            return direction === 'left' ? (
                                <ChevronRightSvg
                                    style={{ transform: [{ rotate: '180deg' }] }}
                                />
                            ) : (
                                <ChevronRightSvg />
                            );
                        }}
                    />

                    <View style={{ marginTop: normalize(16) }}>
                        <DropdownComponent
                            label={t('sport') || 'Sport'}
                            data={sportOptions}
                            value={
                                draftSport
                                    ? sportOptions.find((x: DropdownItem<string>) => x.value === draftSport.toString())
                                    : undefined
                            }
                            onValueChange={handleSportChange}
                            disabled={false}
                            placeHolder={t('select_sport') || 'Select a sport'}
                        />
                    </View>

                    <View style={{ marginTop: normalize(16) }}>
                        <DropdownComponent
                            label={t('level_from') || 'Level From'}
                            data={levelOptions}
                            value={
                                draftLevelFrom
                                    ? levelOptions.find((x: DropdownItem<string>) => x.value === draftLevelFrom.toString())
                                    : undefined
                            }
                            onValueChange={handleLevelFromChange}
                            disabled={!draftSport}
                            placeHolder={t('select_level_from') || 'Select level from'}
                        />
                    </View>

                    <View style={{ marginTop: normalize(16) }}>
                        <DropdownComponent
                            label={t('level_to') || 'Level To'}
                            data={levelOptions}
                            value={
                                draftLevelTo
                                    ? levelOptions.find((x: DropdownItem<string>) => x.value === draftLevelTo.toString())
                                    : undefined
                            }
                            onValueChange={handleLevelToChange}
                            disabled={!draftSport}
                            placeHolder={t('select_level_to') || 'Select level to'}
                        />
                    </View>

                    <View style={{ marginTop: normalize(16) }}>
                        <DropdownComponent
                            label={t('type') || 'Type'}
                            data={typeOptions}
                            value={
                                draftType
                                    ? typeOptions.find((x: DropdownItem<string>) => x.value === draftType.toString())
                                    : undefined
                            }
                            onValueChange={handleTypeChange}
                            disabled={false}
                            placeHolder={t('select_type') || 'Select a type'}
                        />
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: normalize(16) }}>
                        <View style={[{ paddingBottom: insets.bottom, flex: 1 }]}>
                            <Button title={t('confirm') || 'Confirm'} onPress={onFilterPress} />
                        </View>
                        <View style={[{ paddingBottom: insets.bottom, flex: 1 }]}>
                            <Button
                                title={t('reset') || 'Reset'}
                                style={{ backgroundColor: '#fff' }}
                                textStyle={{ color: myColors.primary }}
                                onPress={onFilterResetPress}
                            />
                        </View>
                    </View>
                </ROW>
            </BottomSheetModalLayout>

            <FabBtn
                onPressSingleAction={() => {
                    navigation.navigate('AddMatch' as never);
                }}
                onPressCourt={() => {}}
                onPressRental={() => {}}
            />

        </ScreenView>
    );
}


const styles = StyleSheet.create({
    topTabContainer: {
        flexDirection: 'row',
        height: normalize(56),
        marginTop: normalize(8),
        marginHorizontal: normalize(16),
    },
    filterContainer: {
        borderBottomWidth: 1,
        height: normalize(56),
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: normalize(16),
        borderBottomColor: myColors.neutral90,
        flexDirection: 'row',
    },
    claledarFilterContainer: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        alignItems: 'center',
        height: normalize(56),
        justifyContent: 'space-between',
        paddingHorizontal: normalize(16),
        borderBottomColor: myColors.neutral90,
    },
    filterBtn: {
        height: '100%',
        gap: normalize(10),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: normalize(10),
    },
    filterTxt: {
        textAlign: 'center',
        fontFamily: font[600],
        color: myColors.neutral,
        marginStart: normalize(8),
        textAlignVertical: 'center',
    },
    flatListContainer: {
        flex: 1,
    },
    contentContainer: {
        gap: 5,
        minHeight: 10,
        alignItems: 'center',
    },
    titleTxt: {
        fontFamily: font[700],
        color: myColors.neutral,
        marginTop: normalize(24),
        marginBottom: normalize(8),
        textAlignVertical: 'center',
    },
    btnContainer: {
        gap: 12,
        flexDirection: 'row',
        paddingTop: normalize(8),
        paddingBottom: normalize(20),
    },
    loadingText: {
        fontFamily: font[500],
        fontSize: normalize(14),
        color: myColors.neutral40,
        textAlign: 'center',
    },
    fabContainer: {
        position: 'absolute',
        bottom: normalize(16),
        right: normalize(16),
        zIndex: 1,
    },
    fabButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: myColors.primary,
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(12),
        borderRadius: normalize(8),
        gap: normalize(8),
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    fabText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: '#fff',
    },
});

