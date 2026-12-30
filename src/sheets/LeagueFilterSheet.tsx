import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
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

// Figma shows a Monday-start week with single-letter day headers. Scoped to
// this sheet's lifetime only (restored on unmount) so other screens' calendars
// keep the default locale — react-native-calendars reads day names from the
// shared LocaleConfig, there's no per-instance override.
const SHORT_DAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const ANIM_DURATION = 250;

const EMPTY_LIST: any[] = [];

const CALENDAR_THEME = {
    'stylesheet.day.basic': {
        selected: {
            borderRadius: 4,
            backgroundColor: myColors.primary60,
        },
    },
    borderRadius: 0,
    todayTextColor: myColors.primary60,
};

const LEFT_ARROW_STYLE = { transform: [{ rotate: '180deg' }] };

const renderCalendarArrow = (direction: 'left' | 'right') =>
    direction === 'left' ? <ChevronRightSvg style={LEFT_ARROW_STYLE} /> : <ChevronRightSvg />;

function LeagueFilterSheet(props: SheetProps<'league-filter-sheet'>) {
    const { t } = useTranslation();
    const { width: screenWidth } = useWindowDimensions();
    const panelWidth = Math.min(screenWidth * 0.85, 360);
    const insets = useSafeAreaInsets();

    const sportsDropdown = props.payload?.sportsDropdown ?? EMPTY_LIST;
    const selectedSportId = props.payload?.selectedSportId;
    const selectedDate = props.payload?.selectedDate;

    const statusDropdown = props.payload?.statusDropdown ?? EMPTY_LIST;
    const selectedStatus = props.payload?.selectedStatus;
    const typeDropdown = props.payload?.typeDropdown ?? EMPTY_LIST;
    const selectedType = props.payload?.selectedType;
    const genderDropdown = props.payload?.genderDropdown ?? EMPTY_LIST;
    const selectedGender = props.payload?.selectedGender;

    // Every control applies its change straight to the parent's filter state
    // and re-triggers the fetch immediately — there's no Confirm step.
    const payload = props.payload;
    const applyChange = useCallback(
        (setter: ((v: any) => void) | undefined, value: any) => {
            setter?.(value);
            payload?.onFilterPress?.();
        },
        [payload],
    );

    const onDayPress = useCallback(
        (day: any) => applyChange(payload?.setSelectedDate, day.dateString),
        [applyChange, payload],
    );
    const onStatusChange = useCallback(
        (item: any) => applyChange(payload?.setSelectedStatus, item.id === 0 ? undefined : item.id),
        [applyChange, payload],
    );
    const onSportChange = useCallback(
        (item: any) => applyChange(payload?.setSelectedSportId, item.id === 0 ? undefined : item.id),
        [applyChange, payload],
    );
    const onTypeChange = useCallback(
        (item: any) => applyChange(payload?.setSelectedType, item.code === 'all' ? undefined : item.code),
        [applyChange, payload],
    );
    const onGenderChange = useCallback(
        (item: any) => applyChange(payload?.setSelectedGender, item.code === 'all' ? undefined : item.code),
        [applyChange, payload],
    );

    const markedDates = useMemo(
        () => (selectedDate ? { [selectedDate]: { selected: true, disableTouchEvent: true } } : {}),
        [selectedDate],
    );
    const statusValue = useMemo(
        () => statusDropdown.find((x: any) => x.id == selectedStatus),
        [statusDropdown, selectedStatus],
    );
    const sportValue = useMemo(
        () => sportsDropdown.find((x: any) => x.id == selectedSportId),
        [sportsDropdown, selectedSportId],
    );
    const typeValue = useMemo(
        () => typeDropdown.find((x: any) => x.code == selectedType),
        [typeDropdown, selectedType],
    );
    const genderValue = useMemo(
        () => genderDropdown.find((x: any) => x.code == selectedGender),
        [genderDropdown, selectedGender],
    );

    // Same left-side drawer pattern as ReservationFilterSheet — plain Modal
    // driven by SheetManager.show/hide since react-native-actions-sheet only
    // supports vertical/bottom animation.
    const [isOpen, setIsOpen] = useState(true);
    const translateX = useRef(new Animated.Value(-panelWidth)).current;

    useEffect(() => {
        translateX.setValue(-panelWidth);
        setIsOpen(true);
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
        closeWithAnimation(() => SheetManager.hide('league-filter-sheet'));

    useEffect(() => {
        const locale = LocaleConfig.locales[LocaleConfig.defaultLocale];
        const original = locale.dayNamesShort;
        locale.dayNamesShort = SHORT_DAY_NAMES;
        return () => {
            locale.dayNamesShort = original;
        };
    }, []);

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

                            <Calendar
                                firstDay={1}
                                onDayPress={onDayPress}
                                markedDates={markedDates}
                                theme={CALENDAR_THEME}
                                renderArrow={renderCalendarArrow}
                            />

                            <View style={styles.divider} />

                            <Text style={styles.titleTxt}>{t('filters')}</Text>

                            <View style={styles.filterList}>
                                <DropdownComponent
                                    label={t('status')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={statusDropdown}
                                    containerStyle={styles.field}
                                    dropdownPosition="top"
                                    value={statusValue}
                                    onValueChange={onStatusChange}
                                />
                                <DropdownComponent
                                    label={t('sport')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={sportsDropdown}
                                    containerStyle={styles.field}
                                    dropdownPosition="top"
                                    value={sportValue}
                                    onValueChange={onSportChange}
                                />
                                <DropdownComponent
                                    label={t('type')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={typeDropdown}
                                    containerStyle={styles.field}
                                    dropdownPosition="top"
                                    value={typeValue}
                                    onValueChange={onTypeChange}
                                />
                                <DropdownComponent
                                    label={t('gender_competition')}
                                    placeHolder={t('all')}
                                    disabled={false}
                                    data={genderDropdown}
                                    containerStyle={styles.field}
                                    dropdownPosition="top"
                                    value={genderValue}
                                    onValueChange={onGenderChange}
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
    filterList: {
        flexDirection: 'column',
        rowGap: normalize(12),
    },
    field: {
        width: '100%',
    },
});

export default LeagueFilterSheet;
