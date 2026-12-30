import { useEffect, useRef, useState } from "react";
import {
    Animated,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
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
import Button from "../components/Button";
import { myColors } from "../constants/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { normalize } from "../utils/responsive";
import font from "../constants/font.style";
import { useTranslation } from "react-i18next";


const SHORT_DAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const ANIM_DURATION = 250;

function ReservationFilterSheet(props: SheetProps<'reservation-filter-sheet'>) {
    const { t } = useTranslation();
    const { width: screenWidth } = useWindowDimensions();
    const panelWidth = Math.min(screenWidth * 0.85, 360);
    const insets = useSafeAreaInsets();
    // `statusBarTranslucent` puts this Modal's content behind the status bar,
    // but on some Android OEM builds the SafeAreaProvider insets don't
    // propagate into a Modal's separate native surface and come back as 0 —
    // fall back to the platform's reported status bar height in that case.
    const topInset = Math.max(
        insets.top,
        Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0,
    );

    const courtsDropdown = props.payload?.courtsDropdown ?? [];
    const sportsDropdown = props.payload?.sportsDropdown ?? [];
    const courtTypesDropdown = props.payload?.courtTypesDropdown ?? [];
    const courtMaterialsDropdown = props.payload?.courtMaterialsDropdown ?? [];
    const lightsDropdown = props.payload?.lightsDropdown ?? [];
    const selectedCourtId = props.payload?.selectedCourtId;
    const selectedSportId = props.payload?.selectedSportId;
    const selectedCourtTypeId = props.payload?.selectedCourtTypeId;
    const selectedCourtMaterialId = props.payload?.selectedCourtMaterialId;
    const selectedLightsId = props.payload?.selectedLightsId;
    const [overlayInstructorAvailability, setOverlayInstructorAvailabilityLocal] = useState(
        props.payload?.overlayInstructorAvailability ?? false
    );
    const selectedDate = props.payload?.selectedDate;

    
    const activeTab = props.payload?.activeTab;
    const isListMode = activeTab != null;
    const isListView = props.payload?.isListView ?? false;
    const rentalsDropdown = props.payload?.rentalsDropdown ?? [];
    const levelDropdown = props.payload?.levelDropdown ?? [];
    const selectedLevelId = props.payload?.selectedLevelId;
    const matchTypeDropdown = props.payload?.matchTypeDropdown ?? [];
    const selectedMatchTypeId = props.payload?.selectedMatchTypeId;

    const applyChange = (
        key: 'date' | 'courtId' | 'sportId' | 'courtTypeId' | 'courtMaterialId' | 'lightsId' | 'overlayInstructorAvailability' | 'levelId' | 'matchTypeId',
        setter: ((v: any) => void) | undefined,
        value: any,
    ) => {
        setter?.(value);
        props.payload?.onFilterPress?.({ [key]: value });
    };

    const handleClear = () => {
        props.payload?.onFilterResetPress?.();
        handleClose();
    };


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
        closeWithAnimation(() => SheetManager.hide('reservation-filter-sheet'));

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
                            paddingTop: topInset,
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
                                minDate={moment().format('YYYY-MM-DD')}
                                onDayPress={(day: any) => {
                                    applyChange('date', props.payload?.setSelectedDate, day.dateString);
                                }}
                                markedDates={{
                                    [selectedDate]: {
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
                                        <ChevronRightSvg style={{ transform: [{ rotate: '180deg' }] }} />
                                    ) : (
                                        <ChevronRightSvg />
                                    );
                                }}
                            />

                            {!isListView && (
                                <>
                                    <View style={styles.divider} />

                                    <Text style={styles.titleTxt}>{t('instructors')}</Text>

                                    <View style={styles.toggleRow}>
                                        <Text style={styles.toggleLabel}>
                                            {t('overlay_instructor_availability')}
                                        </Text>
                                        <Switch
                                            value={overlayInstructorAvailability}
                                            onValueChange={v => {
                                                setOverlayInstructorAvailabilityLocal(v);
                                                applyChange('overlayInstructorAvailability', props.payload?.setOverlayInstructorAvailability, v);
                                            }}
                                            trackColor={{ true: myColors.primary, false: '#C5C4CE' }}
                                        />
                                    </View>
                                </>
                            )}

                            <View style={styles.divider} />

                            <Text style={styles.titleTxt}>{t('filters')}</Text>

                            <View style={{ gap: normalize(12) }}>
                                {(!isListMode || activeTab === 'matches') && (
                                    <DropdownComponent
                                        label={t('sport')}
                                        placeHolder={t('all')}
                                        disabled={false}
                                        data={sportsDropdown}
                                        dropdownPosition="top"
                                        value={sportsDropdown.find((x: any) => x.id == selectedSportId)}
                                        onValueChange={item =>
                                            applyChange('sportId', props.payload?.setSelectedSportId, item.id === 0 ? undefined : item.id)
                                        }
                                    />
                                )}

                                {(!isListMode || activeTab === 'bookings' || activeTab === 'lessons') && (
                                    <DropdownComponent
                                        label={t('court')}
                                        placeHolder={t('all')}
                                        disabled={false}
                                        data={courtsDropdown}
                                        dropdownPosition="top"
                                        value={courtsDropdown.find((x: any) => x.id == selectedCourtId)}
                                        onValueChange={item =>
                                            applyChange('courtId', props.payload?.setSelectedCourtId, item.id === 0 ? undefined : item.id)
                                        }
                                    />
                                )}

                                {isListMode && activeTab === 'rentals' && (
                                    <DropdownComponent
                                        label="Rentals"
                                        placeHolder={t('all')}
                                        disabled={false}
                                        data={rentalsDropdown}
                                        dropdownPosition="top"
                                        value={rentalsDropdown.find((x: any) => x.id == selectedCourtId)}
                                        onValueChange={item =>
                                            applyChange('courtId', props.payload?.setSelectedCourtId, item.id === 0 ? undefined : item.id)
                                        }
                                    />
                                )}

                                {isListMode && activeTab === 'matches' && (
                                    <>
                                        <DropdownComponent
                                            label="Level"
                                            placeHolder={t('all')}
                                            disabled={!selectedSportId}
                                            data={levelDropdown}
                                            dropdownPosition="top"
                                            value={levelDropdown.find((x: any) => x.id == selectedLevelId)}
                                            onValueChange={item =>
                                                applyChange('levelId', props.payload?.setSelectedLevelId, item.id === 0 ? undefined : item.id)
                                            }
                                        />

                                        <DropdownComponent
                                            label="Type"
                                            placeHolder={t('all')}
                                            disabled={false}
                                            data={matchTypeDropdown}
                                            dropdownPosition="top"
                                            value={matchTypeDropdown.find((x: any) => x.id == selectedMatchTypeId)}
                                            onValueChange={item =>
                                                applyChange('matchTypeId', props.payload?.setSelectedMatchTypeId, item.id === 0 ? undefined : item.id)
                                            }
                                        />
                                    </>
                                )}

                                {!isListMode && (
                                    <>
                                        <DropdownComponent
                                            label={t('court_material')}
                                            placeHolder={t('all')}
                                            disabled={false}
                                            data={courtMaterialsDropdown}
                                            dropdownPosition="top"
                                            value={courtMaterialsDropdown.find((x: any) => x.id == selectedCourtMaterialId)}
                                            onValueChange={item =>
                                                applyChange('courtMaterialId', props.payload?.setSelectedCourtMaterialId, item.id === 0 ? undefined : item.id)
                                            }
                                        />

                                        <DropdownComponent
                                            label={t('court_type')}
                                            placeHolder={t('all')}
                                            disabled={false}
                                            data={courtTypesDropdown}
                                            dropdownPosition="top"
                                            value={courtTypesDropdown.find((x: any) => x.id == selectedCourtTypeId)}
                                            onValueChange={item =>
                                                applyChange('courtTypeId', props.payload?.setSelectedCourtTypeId, item.id === 0 ? undefined : item.id)
                                            }
                                        />

                                        <DropdownComponent
                                            label={t('lights')}
                                            placeHolder={t('all')}
                                            disabled={false}
                                            data={lightsDropdown}
                                            dropdownPosition="top"
                                            value={lightsDropdown.find((x: any) => x.id == selectedLightsId)}
                                            onValueChange={item =>
                                                applyChange('lightsId', props.payload?.setSelectedLightsId, item.id === 0 ? undefined : item.id)
                                            }
                                        />
                                    </>
                                )}
                            </View>

                            <View style={{ marginTop: normalize(24) }}>
                                <Button
                                    title="Clear Filter"
                                    style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: myColors.primary }}
                                    textStyle={{ color: myColors.primary }}
                                    onPress={handleClear}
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
    },
    toggleLabel: {
        flex: 1,
        fontFamily: font[400],
        fontSize: normalize(14),
        color: myColors.neutral,
        marginRight: normalize(8),
    },
});

export default ReservationFilterSheet;
