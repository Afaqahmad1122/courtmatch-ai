import { useEffect, useRef, useState } from "react";
import {
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import { SheetProps, SheetManager } from "react-native-actions-sheet";
import ROW from "../components/ROW";
import { Calendar, LocaleConfig } from "react-native-calendars";
import moment from "moment";
import { ChevronRightSvg, CloseSvg } from "../assets/icons";
import DropdownComponent from "../components/DropdownComponent";
import { myColors } from "../constants/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { normalize } from "../utils/responsive";
import font from "../constants/font.style";
import { useTranslation } from "react-i18next";

// Same left-side drawer pattern as ReservationFilterSheet/LeagueFilterSheet —
// plain Modal driven by SheetManager.show/hide since react-native-actions-sheet
// only supports vertical/bottom animation. Scoped calendar day names restored
// on unmount so other screens keep the default locale.
const SHORT_DAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const ANIM_DURATION = 250;

function ProgramFilterSheet(props: SheetProps<'program-filter-sheet'>) {
    const { t } = useTranslation();
    const { width: screenWidth } = useWindowDimensions();
    const panelWidth = Math.min(screenWidth * 0.85, 360);
    const insets = useSafeAreaInsets();

    const sportsDropdown = props.payload?.sportsDropdown ?? [];
    const typesDropdown = props.payload?.typesDropdown ?? [];
    const levelsDropdown = props.payload?.levelsDropdown ?? [];
    const statusDropdown = props.payload?.statusDropdown ?? [];
    const canManage = props.payload?.canManage ?? false;

    const selectedDate = props.payload?.selectedDate;
    const selectedDateTo = props.payload?.selectedDateTo;
    const [recurring, setRecurringLocal] = useState(props.payload?.recurring ?? false);
    const selectedSportId = props.payload?.selectedSportId;
    const selectedTypeId = props.payload?.selectedTypeId;
    const selectedLevelId = props.payload?.selectedLevelId;
    const selectedStatus = props.payload?.selectedStatus;

    // Every control applies its change straight to the parent's filter state
    // and re-triggers the fetch immediately — there's no Confirm step. The
    // fetch fires in the same tick as the setState call above, so the parent
    // would still see the pre-change value; passing the key/value as an
    // override lets it use the fresh one instead.
    const applyChange = (
        key: 'date' | 'dateTo' | 'event' | 'recurring' | 'sport' | 'status' | 'level',
        setter: ((v: any) => void) | undefined,
        value: any,
    ) => {
        setter?.(value);
        props.payload?.onFilterPress?.({ [key]: value });
    };

    const [isOpen, setIsOpen] = useState(true);
    const translateX = useRef(new Animated.Value(-panelWidth)).current;

    useEffect(() => {
        translateX.setValue(-panelWidth);
        setIsOpen(true);
        setRecurringLocal(props.payload?.recurring ?? false);
        Animated.timing(translateX, {
            toValue: 0,
            duration: ANIM_DURATION,
            useNativeDriver: true,
        }).start();
        // Re-open (fresh payload) whenever SheetManager.show() fires again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.payload]);

    const closeWithAnimation = (after?: () => void) => {
        Animated.timing(translateX, {
            toValue: -panelWidth,
            duration: ANIM_DURATION,
            useNativeDriver: true,
        }).start(() => {
            setIsOpen(false);
            after?.();
        });
    };

    const handleClose = () =>
        closeWithAnimation(() => SheetManager.hide('program-filter-sheet'));

    useEffect(() => {
        const locale = LocaleConfig.locales[LocaleConfig.defaultLocale];
        const original = locale.dayNamesShort;
        locale.dayNamesShort = SHORT_DAY_NAMES;
        return () => {
            locale.dayNamesShort = original;
        };
    }, []);

    // Picking a date range without a dedicated range-picker component: first
    // tap sets "from" (a valid, standalone filter on its own), a later tap
    // sets "to"; tapping again once both are set starts a new range instead
    // of endlessly extending the old one.
    const onDayPress = (day: { dateString: string }) => {
        const picked = day.dateString;
        if (!selectedDate || (selectedDate && selectedDateTo)) {
            props.payload?.setSelectedDate?.(picked);
            props.payload?.setSelectedDateTo?.(undefined);
            props.payload?.onFilterPress?.({ date: picked, dateTo: undefined });
            return;
        }
        if (moment(picked).isBefore(selectedDate)) {
            applyChange('date', props.payload?.setSelectedDate, picked);
            return;
        }
        applyChange('dateTo', props.payload?.setSelectedDateTo, picked);
    };

    const rangeMarkedDates = (() => {
        if (!selectedDate) return {};
        if (!selectedDateTo) {
            return {
                [selectedDate]: {
                    startingDay: true,
                    endingDay: true,
                    color: myColors.primary60,
                    textColor: '#fff',
                },
            };
        }
        const marks: Record<string, any> = {};
        let cursor = moment(selectedDate);
        const end = moment(selectedDateTo);
        while (cursor.isSameOrBefore(end)) {
            const key = cursor.format('YYYY-MM-DD');
            marks[key] = {
                color: myColors.primary60,
                textColor: '#fff',
                startingDay: key === selectedDate,
                endingDay: key === selectedDateTo,
            };
            cursor = cursor.add(1, 'day');
        }
        return marks;
    })();

    return (
        <Modal
            visible={isOpen}
            transparent
            animationType="none"
            statusBarTranslucent
            onRequestClose={handleClose}>
            <View style={styles.root}>
                <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
                <Animated.View
                    style={[
                        styles.panel,
                        {
                            width: panelWidth,
                            paddingTop: insets.top,
                            paddingBottom: insets.bottom,
                            transform: [{ translateX }],
                        },
                    ]}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <ROW p={16}>
                            <View style={styles.header}>
                                <Text style={styles.headerTitle}>{t('filters')}</Text>
                                <Pressable hitSlop={8} onPress={handleClose}>
                                    <CloseSvg />
                                </Pressable>
                            </View>

                            <Text style={styles.titleTxt}>{t('date')}</Text>

                            <Calendar
                                firstDay={1}
                                markingType="period"
                                onDayPress={onDayPress}
                                markedDates={rangeMarkedDates}
                                theme={{
                                    borderRadius: 0,
                                    todayTextColor: myColors.primary60,
                                }}
                                renderArrow={(direction: 'left' | 'right') => {
                                    return direction === 'left' ? (
                                        <ChevronRightSvg style={{ transform: [{ rotate: '180deg' }] }} />
                                    ) : (
                                        <ChevronRightSvg />
                                    );
                                }}
                            />

                            <View style={styles.divider} />

                            <Text style={styles.titleTxt}>{t('filters')}</Text>

                            <View style={{ gap: normalize(12) }}>
                                {canManage ? (
                                    <DropdownComponent
                                        label={t('status')}
                                        placeHolder={t('all')}
                                        disabled={false}
                                        data={statusDropdown}
                                        dropdownPosition="top"
                                        value={statusDropdown.find((x: any) => x.id == selectedStatus)}
                                        onValueChange={item =>
                                            applyChange('status', props.payload?.setSelectedStatus, item.id === 0 ? undefined : item.id)
                                        }
                                    />
                                ) : null}

                                <DropdownComponent
                                    label={t('sport')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={sportsDropdown}
                                    dropdownPosition="top"
                                    value={sportsDropdown.find((x: any) => x.id == selectedSportId)}
                                    onValueChange={item => {
                                        applyChange('sport', props.payload?.setSelectedSportId, item.id === 0 ? undefined : item.id);
                                        // Level options depend on the chosen sport, so a sport
                                        // change invalidates whatever level was selected before.
                                        props.payload?.setSelectedLevelId?.(undefined);
                                    }}
                                />

                                <DropdownComponent
                                    label={t('type')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={typesDropdown}
                                    dropdownPosition="top"
                                    value={typesDropdown.find((x: any) => x.id == selectedTypeId)}
                                    onValueChange={item =>
                                        applyChange('event', props.payload?.setSelectedTypeId, item.id === 0 ? undefined : item.id)
                                    }
                                />

                                <DropdownComponent
                                    label={t('level_from')}
                                    placeHolder={t('all')}
                                    disabled={!selectedSportId}
                                    data={levelsDropdown}
                                    dropdownPosition="top"
                                    value={levelsDropdown.find((x: any) => x.id == selectedLevelId)}
                                    onValueChange={item =>
                                        applyChange('level', props.payload?.setSelectedLevelId, item.id === 0 ? undefined : item.id)
                                    }
                                />
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.toggleRow}>
                                <Text style={styles.toggleLabel}>{t('recurring')}</Text>
                                <Switch
                                    value={recurring}
                                    onValueChange={v => {
                                        setRecurringLocal(v);
                                        applyChange('recurring', props.payload?.setRecurring, v);
                                    }}
                                    trackColor={{ true: myColors.primary, false: '#C5C4CE' }}
                                />
                            </View>
                        </ROW>
                    </ScrollView>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        flexDirection: 'row',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    panel: {
        height: '100%',
        backgroundColor: '#fff',
        elevation: 8,
        shadowColor: '#000',
        shadowOffset: { width: 2, height: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: normalize(4),
    },
    headerTitle: {
        fontFamily: font[700],
        fontSize: normalize(20),
        lineHeight: normalize(26),
        color: myColors.neutral,
    },
    divider: {
        height: 1,
        marginTop: normalize(16),
        backgroundColor: myColors.neutral90,
    },
    titleTxt: {
        fontFamily: font[700],
        color: myColors.neutral,
        marginTop: normalize(24),
        marginBottom: normalize(8),
        textAlignVertical: 'center',
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: myColors.neutral95,
        borderRadius: normalize(4),
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(12),
        marginTop: normalize(4),
    },
    toggleLabel: {
        flex: 1,
        fontFamily: font[500],
        fontSize: normalize(14),
        color: myColors.neutral40,
        marginRight: normalize(8),
    },
});

export default ProgramFilterSheet;
