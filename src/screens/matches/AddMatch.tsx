import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import MyHeader from '../../components/MyHeader';
import Button from '../../components/Button';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import WeeklyCalendar from '../../components/WeeklyCalendar';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { useAppSelector } from '../../redux/hooks';
import {
    addEventAction,
    editEventAction,
    getMatchesAction,
    getFacilityMembersSearchAction,
} from '../../services/V1/actions';
import {
    generateCourtTime,
    generateCourtTime2,
    isTodayNull,
} from '../../utils/functions';
import Toast from 'react-native-toast-message';
import Modal from 'react-native-modal';
import LoadingOverlay from '../../components/loading/LoadingOverlay';
import { getEventsResType, memberResType } from '../../services/V1/response';
import { CloseSvg, SuccessSvg } from '../../assets/icons';
import ReserveForPicker from '../../components/ReserveForPicker';
import { isReservationOnlySport } from '../../utils/sportRestrictions';

interface TimeSlot {
    id: number;
    time: string;
    from: string;
    to: string;
    reserved: boolean;
    available: boolean;
    selected: boolean;
}

export default function AddMatch() {
    const { t } = useTranslation();
    const navigation = useNavigation();
    const route = useRoute();
    const globalStyles = useGlobalStyles();
    const insets = useSafeAreaInsets();
    const { clubInfo, sportsLevel, sports } = useAppSelector(
        state => state.clubReducer,
    );
    const { userInfo: me, userClubs } = useAppSelector(state => state.userReducer);

    const activeId = (route.params as any)?.activeId || null;

    const currentClubUser = userClubs?.find(
        (x: any) => x.facilityId === clubInfo?.id,
    );
    const isAdmin = currentClubUser?.admin === 1;
    const showReserveFor = isAdmin && !activeId;
    const [reserveFor, setReserveFor] = useState<memberResType | null>(null);

    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedDate, setSelectedDate] = useState(
        activeId
            ? moment.unix(activeId?.startDate).format('YYYY-MM-DD')
            : moment().format('YYYY-MM-DD'),
    );
    const [currentDate, setCurrentDate] = useState(selectedDate);
    const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
    const [selectedTimes, setSelectedTimes] = useState<TimeSlot[]>([]);
    const [showErrorTime, setShowErrorTime] = useState(false);

    const types = [
        { id: 1, name: "Men's singles", gender: 'M', size: 1 },
        { id: 2, name: "Men's doubles", gender: 'M', size: 2 },
        { id: 3, name: "Women's singles", gender: 'F', size: 1 },
        { id: 4, name: "Women's doubles", gender: 'F', size: 2 },
        { id: 5, name: 'Mixed singles', gender: 'A', size: 1 },
        { id: 6, name: 'Mixed doubles', gender: 'A', size: 2 },
    ];

    const [sport, setSport] = useState<string | undefined>(
        activeId ? activeId?.sportId?.toString() : undefined,
    );
    const [type, setType] = useState<string | undefined>(
        activeId
            ? types.find(
                x =>
                    x.gender == activeId?.genderCode && x.size == activeId?.teamSize,
            )?.id?.toString()
            : undefined,
    );
    const [levelFrom, setLevelFrom] = useState<string | undefined>(
        activeId ? activeId?.levelMinId?.toString() : undefined,
    );
    const [levelTo, setLevelTo] = useState<string | undefined>(
        activeId ? activeId?.levelMaxId?.toString() : undefined,
    );

    // Update levels in edit mode.
    // Note: items coming from the Matches list are processed by `addUserInfoToData`,
    // which replaces `levelMinId/levelMaxId` with NTRP values. For editing we need level IDs.
    useEffect(() => {
        if (!activeId || !sport || !sportsLevel?.length) return;

        const sportId = parseInt(sport, 10);

        const resolveLevelId = (val: any) => {
            if (val == null) return undefined;
            const asNumber = Number(val);
            if (!Number.isFinite(asNumber)) return undefined;

            // First try direct id match
            const byId = sportsLevel.find(
                (x: any) => x.sportId === sportId && Number(x.id) === asNumber,
            );
            if (byId) return String(byId.id);

            // Fallback: treat incoming value as NTRP and map back to level id
            const byNtrp = sportsLevel.find(
                (x: any) => x.sportId === sportId && Number(x.ntrp) === asNumber,
            );
            return byNtrp ? String(byNtrp.id) : undefined;
        };

        const resolvedFrom = resolveLevelId(activeId.levelMinId);
        const resolvedTo = resolveLevelId(activeId.levelMaxId);

        if (resolvedFrom) setLevelFrom(resolvedFrom);
        if (resolvedTo) setLevelTo(resolvedTo);
    }, [activeId, sport, sportsLevel]);

    const [showErrorSport, setShowErrorSport] = useState(false);
    const [showErrorType, setShowErrorType] = useState(false);
    const [showErrorLevelFrom, setShowErrorLevelFrom] = useState(false);
    const [showErrorLevelTo, setShowErrorLevelTo] = useState(false);
    const [showMatchCreatedModal, setShowMatchCreatedModal] = useState(false);

    // Time slot labels always render in 12h format, matching Reserve Court /
    // Book Lesson / Book by Duration, so time-slot selection looks the same
    // across the app regardless of the club's configured time format.
    const formatSlotTime = useCallback((hhmm: string) => {
        const m = moment(hhmm, 'HH:mm');
        if (!m.isValid()) return hhmm;
        return m.format('h:mm A');
    }, []);

    const sportOptions: DropdownItem<string>[] = [
        ...(sports
            ?.filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
            ?.filter((x: any) => !isReservationOnlySport(x.id))
            ?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ?? []),
    ];

    const levelOptions: DropdownItem<string>[] = [
        ...(sportsLevel
            ?.filter((x: any) => x.sportId == parseInt(sport || '0'))
            ?.slice()
            ?.sort((a: any, b: any) => {
                const numOf = (s: any) => {
                    const m = String(s ?? '').match(/-?\d+(\.\d+)?/);
                    return m ? parseFloat(m[0]) : NaN;
                };
                const aNum = numOf(a.name);
                const bNum = numOf(b.name);
                if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
                return String(a.name ?? '').localeCompare(String(b.name ?? ''));
            })
            ?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ?? []),
    ];

    const typeOptions: DropdownItem<string>[] = [
        ...(types?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ??
            []),
    ];

    // Fetch reserved matches for the selected date
    const fetchReservedMatches = useCallback(async () => {
        if (!clubInfo?.id || !selectedDate) return;

        setIsLoading(true);
        try {
            const events = await getMatchesAction(
                clubInfo.id,
                selectedDate,
                undefined,
                undefined,
                undefined,
                undefined,
                0,
                200,
            );
            console.log(events?.data);

            if (events?.data) {
                // Collect reserved time ranges
                const reservedRanges: Array<{ from: string; to: string }> = [];
                events.data
                    .filter((x: any) => !activeId || x.id !== activeId.id)
                    .forEach((match: any) => {
                        reservedRanges.push({
                            from: moment.unix(match.startDate).format('HH:mm'),
                            to: moment.unix(match.endDate).format('HH:mm'),
                        });
                    });

                // Generate available time slots based on facility working hours
                const dayOfWeek = moment(selectedDate, 'YYYY-MM-DD')
                    .format('dddd')
                    .toLowerCase();
                const workHours = clubInfo?.workHours?.[0] || {};

                // Check if facility is open on this day
                if (!isTodayNull(workHours, selectedDate)) {
                    const { formattedTimes } = generateCourtTime(
                        dayOfWeek,
                        workHours,
                        12,
                    );

                    // Generate slots from formatted times
                    if (formattedTimes && formattedTimes.length > 0) {
                        const slots: TimeSlot[] = formattedTimes
                            .map((time, index) => {
                                // Check if this slot overlaps with any reserved range
                                const isReserved = reservedRanges.some(range => {
                                    const slotStart = moment(time.from, 'HH:mm');
                                    const slotEnd = moment(time.to, 'HH:mm');
                                    const rangeStart = moment(range.from, 'HH:mm');
                                    const rangeEnd = moment(range.to, 'HH:mm');

                                    return (
                                        (slotStart.isSameOrAfter(rangeStart) && slotStart.isBefore(rangeEnd)) ||
                                        (slotEnd.isAfter(rangeStart) && slotEnd.isSameOrBefore(rangeEnd)) ||
                                        (slotStart.isBefore(rangeStart) && slotEnd.isAfter(rangeEnd))
                                    );
                                });

                                // Check if slot is not in the past (if today)
                                // generateCourtTime already generates slots within working hours
                                const isToday = moment().isSame(moment(selectedDate), 'day');
                                const isPast =
                                    isToday && !moment().isBefore(moment(time.to, 'HH:mm'));

                                // Do not show past slots at all (web behavior)
                                if (isPast) {
                                    return null;
                                }

                                const isAvailable = !isReserved;

                                return {
                                    id: index + 1,
                                    time: time.time,
                                    from: time.from,
                                    to: time.to,
                                    reserved: isReserved,
                                    available: isAvailable,
                                    selected: false,
                                };
                            })
                            .filter((x): x is TimeSlot => x !== null);

                        setTimeSlots(slots);
                    } else {
                        // No time slots generated
                        setTimeSlots([]);
                    }
                } else {
                    // Facility is closed on this day
                    setTimeSlots([]);
                }
            }
        } catch (error) {
            console.error('Error fetching reserved matches:', error);
        } finally {
            setIsLoading(false);
        }
    }, [clubInfo?.id, selectedDate, activeId]);

    useEffect(() => {
        fetchReservedMatches();
    }, [fetchReservedMatches]);

    // Pre-fill selected times when editing
    useEffect(() => {
        if (activeId) {
            const matchStart = moment.unix(activeId.startDate).format('HH:mm');
            const matchEnd = moment.unix(activeId.endDate).format('HH:mm');

            // Find all slots that fall within the match time range
            const slotsInRange = timeSlots.filter(slot => {
                if (!slot.available) return false;
                const slotStart = moment(slot.from, 'HH:mm');
                const slotEnd = moment(slot.to, 'HH:mm');
                const rangeStart = moment(matchStart, 'HH:mm');
                const rangeEnd = moment(matchEnd, 'HH:mm');

                return (
                    (slotStart.isSameOrAfter(rangeStart) && slotStart.isBefore(rangeEnd)) ||
                    (slotEnd.isAfter(rangeStart) && slotEnd.isSameOrBefore(rangeEnd)) ||
                    (slotStart.isBefore(rangeStart) && slotEnd.isAfter(rangeEnd))
                );
            });

            // Sort and select consecutive slots
            const sortedSlots = slotsInRange.sort(
                (a, b) => moment(a.from, 'HH:mm').unix() - moment(b.from, 'HH:mm').unix(),
            );

            // Only set if we have consecutive slots
            if (sortedSlots.length > 0) {
                let consecutiveSlots: TimeSlot[] = [sortedSlots[0]];
                for (let i = 1; i < sortedSlots.length; i++) {
                    const prev = consecutiveSlots[consecutiveSlots.length - 1];
                    if (prev.to === sortedSlots[i].from) {
                        consecutiveSlots.push(sortedSlots[i]);
                    } else {
                        break;
                    }
                }
                setSelectedTimes(consecutiveSlots);
            } else {
                setSelectedTimes([]);
            }
        } else if (!activeId) {
            // Clear selection when not editing
            setSelectedTimes([]);
        }
    }, [activeId, timeSlots]);

    const handleTimeSlotPress = (slot: TimeSlot) => {
        if (!slot.available || slot.reserved) return;

        // Check if this slot is already selected
        const index = selectedTimes.findIndex(
            s => s.from === slot.from && s.to === slot.to,
        );

        if (index >= 0) {
            // Slot is selected - remove it and all slots after it
            const temp = [...selectedTimes];
            const res = temp.slice(0, index);
            setSelectedTimes(res);
        } else {
            // Slot is not selected - check if we can add it
            if (selectedTimes.length === 0) {
                // First selection - just add it
                setSelectedTimes([slot]);
            } else {
                // Check if the previous slot (30 minutes before) is selected
                const prevSlotTime = moment(selectedDate + ' ' + slot.from, 'YYYY-MM-DD HH:mm')
                    .subtract(30, 'minutes')
                    .format('HH:mm');

                const prevIndex = selectedTimes.findIndex(
                    s => s.from === prevSlotTime,
                );

                if (prevIndex >= 0) {
                    // Previous slot is selected - add this one
                    setSelectedTimes([...selectedTimes, slot]);
                } else {
                    // Previous slot is not selected - replace selection with this slot
                    setSelectedTimes([slot]);
                }
            }
        }
        setShowErrorTime(false);
    };

    async function loadMembers(query: any, signal: AbortSignal) {
        const facilityMember = await getFacilityMembersSearchAction({
            clubId: clubInfo?.id,
            query,
            signal,
        });
        if (facilityMember?.config) {
            const userInfoMap: Record<number, any> = {};
            (facilityMember.config.userInfo ?? []).forEach((u: any) => {
                userInfoMap[u.id] = u;
            });
            return (facilityMember.data ?? [])
                .filter((x: any) => (x.userId ?? x.id) !== me?.userId)
                .map((x: any) => {
                    const uid = x.userId ?? x.id;
                    const display = userInfoMap[uid] ?? {};
                    return { ...display, ...x, id: uid };
                });
        }
        return [];
    }

    const handleSubmit = async () => {
        // Validation
        let hasError = false;

        if (!sport) {
            setShowErrorSport(true);
            hasError = true;
        }
        if (!type) {
            setShowErrorType(true);
            hasError = true;
        }
        if (!levelFrom) {
            setShowErrorLevelFrom(true);
            hasError = true;
        }
        if (!levelTo) {
            setShowErrorLevelTo(true);
            hasError = true;
        }
        if (selectedTimes.length === 0) {
            setShowErrorTime(true);
            hasError = true;
        }

        if (hasError) {
            Toast.show({
                type: 'error',
                text2: t('please_fill_all_fields') || 'Please fill all required fields',
            });
            return;
        }

        setIsSubmitting(true);

        try {
            const sortedTimes = [...selectedTimes].sort(
                (a, b) => moment(a.from, 'HH:mm').unix() - moment(b.from, 'HH:mm').unix(),
            );

            const typeData = types.find(x => x.id == parseInt(type || '0'));
            const startDate = moment(
                `${selectedDate} ${sortedTimes[0].from}`,
                'YYYY-MM-DD HH:mm',
            ).unix();
            const endDate = moment(
                `${selectedDate} ${sortedTimes[sortedTimes.length - 1].to}`,
                'YYYY-MM-DD HH:mm',
            ).unix();

            if (activeId) {
                // Edit existing match
                const payload = {
                    id: activeId.id,
                    private: 0,
                    sportId: parseInt(sport || '0'),
                    levelMinId: parseInt(levelFrom || '0'),
                    levelMaxId: parseInt(levelTo || '0'),
                    teamSize: typeData?.size || null,
                    capacity: (typeData?.size || 1) * 2,
                    genderCode: typeData?.gender || null,
                    startDate,
                    endDate,
                    startDateString: `${selectedDate} ${sortedTimes[0].from}`,
                    endDateString: `${selectedDate} ${sortedTimes[sortedTimes.length - 1].to}`,
                };

                const res = await editEventAction({
                    clubId: clubInfo?.id || 0,
                    eventId: activeId.id,
                    data: payload,
                });

                if (res) {
                    Toast.show({
                        type: 'success',
                        text2: t('match_updated') || 'Match updated successfully',
                    });
                    navigation.goBack();
                } else {
                    Toast.show({
                        type: 'error',
                        text2: t('error_occurred') || 'An error occurred',
                    });
                }
            } else {
                // Create new match
                const formData = new FormData();
                formData.append('name', 'Match at ' + moment.unix(startDate).format('YYYY-MM-DD HH:mm') + ' for ' + (typeData?.size || 1) * 2);
                formData.append('eventCategoryId', 7);
                formData.append('private', 0);
                formData.append('capacity', (typeData?.size || 1) * 2);
                formData.append('sportId', sport || '');
                formData.append('levelMinId', levelFrom || '');
                formData.append('levelMaxId', levelTo || '');
                formData.append('teamSize', typeData?.size || '');
                formData.append('genderCode', typeData?.gender || '');
                formData.append('startDate', startDate);
                formData.append('endDate', endDate);
                formData.append('startDateString', `${selectedDate} ${sortedTimes[0].from}`);
                formData.append('endDateString', `${selectedDate} ${sortedTimes[sortedTimes.length - 1].to}`);
                formData.append('facilityId', clubInfo?.id || '');
                if (reserveFor && isAdmin) {
                    formData.append('userId', String(reserveFor.id));
                }

                const res = await addEventAction({
                    clubId: clubInfo?.id || 0,
                    data: formData,
                });

                if (res) {
                    const onMatchCreated = (route.params as any)?.onMatchCreated;
                    if (onMatchCreated) {
                        const createdMatch = (res as any)?.data?.data ?? (res as any)?.data ?? res;
                        onMatchCreated(createdMatch);
                        navigation.goBack();
                    } else {
                        setShowMatchCreatedModal(true);
                    }
                } else {
                    Toast.show({
                        type: 'error',
                        text2: t('error_occurred') || 'An error occurred',
                    });
                }
            }
        } catch (error) {
            console.error('Error submitting match:', error);
            Toast.show({
                type: 'error',
                text2: t('error_occurred') || 'An error occurred',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const closeMatchCreatedModal = () => {
        setShowMatchCreatedModal(false);
        navigation.goBack();
    };

    return (
        <SafeAreaView style={globalStyles.safeArea}>
            <MyHeader
                title={activeId ? t('edit_match') || 'Edit Match' : t('add_match') || 'Add Match'}
                icon="back"
                rightNode={
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={styles.headerCloseBtn}
                        hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
                        <CloseSvg width={normalize(28)} height={normalize(28)} />
                    </Pressable>
                }
            />

            <LoadingOverlay visible={isLoading} />

            <Modal
                useNativeDriver={true}
                animationInTiming={300}
                animationOutTiming={300}
                animationIn="fadeIn"
                animationOut="fadeOut"
                isVisible={showMatchCreatedModal}
                backdropOpacity={0.5}
                style={styles.matchCreatedModal}
            >
                <View style={styles.matchCreatedModalContent}>
                    <View style={styles.matchCreatedModalHeader}>
                        <Text style={styles.matchCreatedModalTitle}>
                            {t('match_live_title') || 'Your Match is Live!'}
                        </Text>
                        <Pressable
                            onPress={closeMatchCreatedModal}
                            style={styles.matchCreatedModalClose}
                            hitSlop={12}
                        >
                            <CloseSvg />
                        </Pressable>
                    </View>
                    <View style={styles.matchCreatedIconWrapper}>
                        <View style={styles.matchCreatedIconOuter}>
                            <SuccessSvg
                                width={normalize(48)}
                                height={normalize(48)}
                            />
                        </View>
                    </View>
                    <Text style={styles.matchCreatedHooray}>
                        {t('match_created_hooray') || 'Hooray!'}
                    </Text>
                    <Text style={styles.matchCreatedDesc}>
                        {t('match_created_desc') ||
                            "Your match has been successfully created. It's now visible to others and ready for action."}
                    </Text>
                    <Pressable
                        onPress={closeMatchCreatedModal}
                        style={styles.matchCreatedOkayBtn}
                    >
                        <Text style={styles.matchCreatedOkayText}>
                            {t('okay') || 'Okay'}
                        </Text>
                    </Pressable>
                </View>
            </Modal>

            <ScrollView
                style={styles.container}
                contentContainerStyle={[
                    styles.contentContainer,
                    { paddingBottom: normalize(96) + insets.bottom },
                ]}>
                {showReserveFor ? (
                    <View style={styles.section}>
                        <ReserveForPicker
                            selected={reserveFor}
                            onSelect={setReserveFor}
                            onClear={() => setReserveFor(null)}
                            search={loadMembers}
                        />
                    </View>
                ) : null}
                {/* Date Selection */}
                <View style={styles.section}>
                    <WeeklyCalendar
                        disabled={false}
                        currentDate={currentDate}
                        selectedDate={selectedDate}
                        setCurrentDate={setCurrentDate}
                        setSelectedDate={setSelectedDate}
                        clubAvailabilities={clubInfo?.workHours}
                    />
                </View>

                {/* Time Slot Selection */}
                {timeSlots.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>
                            {t('select_time') || 'Select Time'}
                        </Text>
                        {(() => {
                            const numColumns = 2;

                            return (
                                <FlatList
                                    data={timeSlots}
                                    numColumns={numColumns}
                                    key={String(numColumns)}
                                    keyExtractor={item => String(item.id)}
                                    scrollEnabled={false}
                                    contentContainerStyle={styles.timeSlotsContainer}
                                    columnWrapperStyle={styles.timeSlotsColumnWrapper}
                                    renderItem={({ item: slot }) => {
                                        const isSelected = selectedTimes.some(
                                            s => s.from === slot.from && s.to === slot.to,
                                        );

                                        return (
                                            <Pressable
                                                style={[
                                                    styles.timeSlot,
                                                    slot.reserved && styles.timeSlotReserved,
                                                    !slot.available && styles.timeSlotDisabled,
                                                    isSelected && styles.timeSlotSelected,
                                                ]}
                                                onPress={() => handleTimeSlotPress(slot)}
                                                disabled={slot.reserved || !slot.available}>
                                                <Text
                                                    style={[
                                                        styles.timeSlotText,
                                                        slot.reserved && styles.timeSlotTextReserved,
                                                        !slot.available && styles.timeSlotTextDisabled,
                                                        isSelected && styles.timeSlotTextSelected,
                                                    ]}>
                                                    {`${formatSlotTime(slot.from)} - ${formatSlotTime(
                                                        slot.to,
                                                    )}`}
                                                </Text>
                                            </Pressable>
                                        );
                                    }}
                                />
                            );
                        })()}
                        {showErrorTime && (
                            <Text style={styles.errorText}>
                                {t('select_time_required') || 'Please select at least one time slot'}
                            </Text>
                        )}
                    </View>
                )}

                {/* Sport Selection */}
                <View style={styles.section}>
                    <DropdownComponent
                        label={t('sport') || 'Sport'}
                        data={sportOptions}
                        value={
                            sport
                                ? sportOptions.find(x => x.value === sport)
                                : undefined
                        }
                        onValueChange={item => {
                            setSport(item.value);
                            setLevelFrom(undefined);
                            setLevelTo(undefined);
                            setShowErrorSport(false);
                        }}
                        disabled={false}
                        placeHolder={t('select_sport') || 'Select a sport'}
                    />
                    {showErrorSport && (
                        <Text style={styles.errorText}>
                            {t('sport_required') || 'Sport is required'}
                        </Text>
                    )}
                </View>

                {/* Type Selection */}
                <View style={styles.section}>
                    <DropdownComponent
                        label={t('type') || 'Type'}
                        data={typeOptions}
                        value={
                            type
                                ? typeOptions.find(x => x.value === type)
                                : undefined
                        }
                        onValueChange={item => {
                            setType(item.value);
                            setShowErrorType(false);
                        }}
                        disabled={false}
                        placeHolder={t('select_type') || 'Select a type'}
                    />
                    {showErrorType && (
                        <Text style={styles.errorText}>
                            {t('type_required') || 'Type is required'}
                        </Text>
                    )}
                </View>

                {/* Level From Selection */}
                {sport && (
                    <View style={styles.section}>
                        <DropdownComponent
                            label={t('level_from') || 'From Level'}
                            data={levelOptions}
                            value={
                                levelFrom
                                    ? levelOptions.find(x => x.value === levelFrom)
                                    : undefined
                            }
                            onValueChange={item => {
                                setLevelFrom(item.value);
                                if (levelTo && parseInt(item.value) > parseInt(levelTo)) {
                                    setLevelTo(undefined);
                                }
                                setShowErrorLevelFrom(false);
                            }}
                            disabled={false}
                            placeHolder={t('select_level_from') || 'Select level from'}
                        />
                        {showErrorLevelFrom && (
                            <Text style={styles.errorText}>
                                {t('level_from_required') || 'Level from is required'}
                            </Text>
                        )}
                    </View>
                )}

                {/* Level To Selection */}
                {sport && levelFrom && (
                    <View style={styles.section}>
                        <DropdownComponent
                            label={t('level_to') || 'To Level'}
                            data={levelOptions.filter(
                                x => parseInt(x.value) >= parseInt(levelFrom || '0'),
                            )}
                            value={
                                levelTo
                                    ? levelOptions.find(x => x.value === levelTo)
                                    : undefined
                            }
                            onValueChange={item => {
                                setLevelTo(item.value);
                                setShowErrorLevelTo(false);
                            }}
                            disabled={false}
                            placeHolder={t('select_level_to') || 'Select level to'}
                        />
                        {showErrorLevelTo && (
                            <Text style={styles.errorText}>
                                {t('level_to_required') || 'Level to is required'}
                            </Text>
                        )}
                    </View>
                )}

            </ScrollView>

            {/* Fixed footer */}
            <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
                <Pressable
                    onPress={() => (navigation as any)?.goBack?.()}
                    style={styles.cancelButton}>
                    <Text style={styles.cancelButtonText}>
                        {t('cancel') || 'Cancel'}
                    </Text>
                </Pressable>

                <View style={{ flex: 1 }}>
                    <Button
                        title={
                            activeId
                                ? t('save') || 'Save'
                                : t('post_to_find_players') || 'Post to Find Players'
                        }
                        onPress={handleSubmit}
                        isLoading={isSubmitting}
                        disabled={isSubmitting}
                        textStyle={{ fontSize: normalize(14), fontFamily: font[700] }}
                        style={{ marginVertical: 0, marginBottom: 10 }}
                    />
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: myColors.white,
    },
    contentContainer: {
        padding: normalize(16),
    },
    section: {
        marginBottom: normalize(24),
    },
    headerCloseBtn: {
        paddingHorizontal: normalize(16),
    },
    sectionTitle: {
        fontFamily: font[600],
        fontSize: normalize(16),
        color: myColors.neutral40,
        marginBottom: normalize(12),
    },
    timeSlotsContainer: {
        paddingTop: normalize(2),
        paddingBottom: normalize(2),
    },
    timeSlotsColumnWrapper: {
        justifyContent: 'space-between',
        gap: normalize(8),
        marginBottom: normalize(8),
    },
    timeSlot: {
        flex: 1,
        height: 40,
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
        backgroundColor: myColors.neutral95,
        borderWidth: 1,
        borderColor: myColors.neutral90,
        alignItems: 'center',
    },
    timeSlotSelected: {
        backgroundColor: '#736EFF',
        borderColor: '#736EFF',
    },
    timeSlotReserved: {
        backgroundColor: '#FCEEEE', // light red background like web
        borderColor: '#F2B8B5', // light red border
    },
    timeSlotDisabled: {

        opacity: 0.5,
    },
    timeSlotText: {
        fontFamily: font[400],
        fontSize: normalize(13),
        color: myColors.neutral40,
    },
    timeSlotTextSelected: {
        color: myColors.white,
        fontFamily: font[600],
    },
    timeSlotTextReserved: {
        color: '#B3261E', // dark red text like web
        fontFamily: font[400],
    },
    timeSlotTextDisabled: {

    },
    errorText: {
        fontFamily: font[400],
        fontSize: normalize(12),
        color: '#BE123C',
        marginTop: normalize(4),
    },
    footer: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: normalize(16),
        paddingTop: normalize(10),
        backgroundColor: myColors.white,
        borderTopWidth: 1,
        borderTopColor: myColors.neutral90,
        flexDirection: 'row',
        alignItems: 'center',
        gap: normalize(10),
        // Shadow (web: 2px -2px 12px 0px #6D6D6D1A)
        shadowColor: '#6D6D6D',
        shadowOffset: { width: 2, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 6,
    },
    cancelButton: {
        height: normalize(40),
        paddingHorizontal: normalize(12),
        borderRadius: normalize(8),
        backgroundColor: myColors.white,


        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelButtonText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors['primary'],
    },
    matchCreatedModal: {
        margin: normalize(24),
        justifyContent: 'center',
        alignItems: 'center',
    },
    matchCreatedModalContent: {
        backgroundColor: myColors.white,
        borderRadius: normalize(4),
        paddingHorizontal: normalize(24),
        paddingTop: normalize(20),
        paddingBottom: normalize(24),
        width: '100%',
        maxWidth: normalize(340),
        alignItems: 'center',
    },
    matchCreatedModalHeader: {
        flexDirection: 'row',
        width: '100%',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: normalize(16),
    },
    matchCreatedModalTitle: {
        fontFamily: font[700],
        fontSize: normalize(18),
        color: myColors.neutral40,
        flex: 1,
    },
    matchCreatedModalClose: {
        width: normalize(36),
        height: normalize(36),
        borderRadius: normalize(18),
        backgroundColor: myColors.gray60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    matchCreatedIconWrapper: {
        marginBottom: normalize(16),
    },
    matchCreatedIconOuter: {
        width: normalize(88),
        height: normalize(88),
        borderRadius: normalize(44),
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: myColors.lightGreen,
        backgroundColor: myColors.success99,
        alignItems: 'center',
        justifyContent: 'center',
    },
    matchCreatedHooray: {
        fontFamily: font[800],
        fontWeight: '800',
        fontSize: normalize(16),
        lineHeight: normalize(24),
        color: myColors.neutral40,
        textAlign: 'center',
        marginBottom: normalize(8),
    },
    matchCreatedDesc: {
        fontFamily: font[500],
        fontSize: normalize(16),
        color: myColors.neutral40,
        textAlign: 'center',
        lineHeight: normalize(24),
        marginBottom: normalize(24),
        paddingHorizontal: normalize(8),
    },
    matchCreatedOkayBtn: {
        alignSelf: 'flex-end',
        backgroundColor: myColors.primary,
        paddingHorizontal: normalize(24),
        paddingVertical: normalize(12),
        borderRadius: normalize(4),
    },
    matchCreatedOkayText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors.white,
    },
});
