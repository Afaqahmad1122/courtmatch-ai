import { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from 'react-native';
import { SheetProps, SheetManager } from 'react-native-actions-sheet';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ROW from '../components/ROW';
import DropdownComponent, { DropdownItem } from '../components/DropdownComponent';
import DateField from '../components/DateField';
import { CloseSvg, ProgramCalendarSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import font from '../constants/font.style';

const ANIM_DURATION = 250;

// Same left-side drawer pattern as LeagueFilterSheet/ReservationFilterSheet —
// plain Modal driven by SheetManager.show/hide since react-native-actions-sheet
// only supports vertical/bottom animation.
function FamilyActivityFilterSheet(props: SheetProps<'family-activity-filter-sheet'>) {
    const { t } = useTranslation();
    const { width: screenWidth } = useWindowDimensions();
    const panelWidth = Math.min(screenWidth * 0.85, 360);
    const insets = useSafeAreaInsets();

    const memberOptions = props.payload?.memberOptions ?? [];
    const selectedMember = props.payload?.selectedMember;
    const actionOptions = props.payload?.actionOptions ?? [];
    const selectedAction = props.payload?.selectedAction;
    const selectedDate = props.payload?.selectedDate ?? '';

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
        closeWithAnimation(() => SheetManager.hide('family-activity-filter-sheet'));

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

                            <View style={styles.fieldGroup}>
                                <DropdownComponent
                                    labelInside
                                    data={memberOptions}
                                    value={selectedMember}
                                    disabled={false}
                                    label={t('family_member') || 'Family Member'}
                                    placeHolder={t('all') || 'All'}
                                    containerStyle={styles.field}
                                    onValueChange={(item: DropdownItem<string>) => props.payload?.setSelectedMember?.(item)}
                                />
                                <DropdownComponent
                                    labelInside
                                    data={actionOptions}
                                    value={selectedAction}
                                    disabled={false}
                                    label={t('action') || 'Action'}
                                    placeHolder={t('all') || 'All'}
                                    containerStyle={styles.field}
                                    onValueChange={(item: DropdownItem<string>) => props.payload?.setSelectedAction?.(item)}
                                />
                                <DateField
                                    value={selectedDate}
                                    onChange={(date: string) => props.payload?.setSelectedDate?.(date)}
                                    placeholder={t('select_date') || 'Select date'}
                                    icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} />}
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
    fieldGroup: {
        marginTop: normalize(20),
        gap: normalize(16),
    },
    field: { width: '100%' },
});

export default FamilyActivityFilterSheet;
