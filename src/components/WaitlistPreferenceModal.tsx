import React from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import Toast from 'react-native-toast-message'
import { CloseSvg } from '../assets/icons'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { toastConfig } from '../utils/toastConfig'
import font from '../constants/font.style'
import { WaitlistConfirmInterval } from '../utils/waitlistSettings'

interface WaitlistPreferenceModalProps {
    visible: boolean;
    itemName?: string;
    preference: 'auto' | 'notify';
    onChangePreference: (preference: 'auto' | 'notify') => void;
    isSaving?: boolean;
    onCancel: () => void;
    onSave: () => void;
    allowAutoBook?: boolean;
    confirmIntervals?: WaitlistConfirmInterval[];
    type?: 'event' | 'rental';
}

const WaitlistPreferenceModal: React.FC<WaitlistPreferenceModalProps> = ({
    visible,
    itemName,
    preference,
    onChangePreference,
    isSaving = false,
    onCancel,
    onSave,
    allowAutoBook = true,
    confirmIntervals = [],
    type = 'event',
}) => {
    const { t } = useTranslation()
    const isRental = type === 'rental'

    React.useEffect(() => {
        if (!allowAutoBook) onChangePreference('notify')
    }, [allowAutoBook])

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
            <View style={styles.overlay}>
                <View style={styles.content}>
                    <View style={styles.header}>
                        <Text style={styles.title}>{t('joined_the_waitlist') || 'Joined the Waitlist'}</Text>
                        <Pressable onPress={onCancel} style={styles.closeBtn} hitSlop={12}>
                            <CloseSvg />
                        </Pressable>
                    </View>

                    <View style={styles.successIconWrapper}>
                        <View style={styles.successIcon}>
                            <Text style={styles.successCheck}>{'✓'}</Text>
                        </View>
                    </View>
                    <Text style={styles.successMessage}>
                        {t('successfully_joined_waitlist') || 'Successfully Joined the Waitlist'}
                    </Text>
                    {!!itemName && <Text style={styles.successName}>{itemName}</Text>}

                    <View style={styles.divider} />

                    <Text style={styles.subtitle}>
                        {t('when_my_name_comes_up') || 'When my name comes up on a waitlist'}
                    </Text>

                    {allowAutoBook && <Pressable
                        style={[styles.option, preference === 'auto' && styles.optionSelected]}
                        onPress={() => onChangePreference('auto')}>
                        <View style={styles.optionRow}>
                            <View style={[styles.radioOuter, preference === 'auto' && styles.radioOuterSelected]}>
                                {preference === 'auto' ? <View style={styles.radioInner} /> : null}
                            </View>
                            <View style={styles.optionTextWrapper}>
                                <View style={styles.optionTitleRow}>
                                    <Text style={styles.optionTitle}>
                                        {t('book_me_automatically') || 'Book me automatically'}
                                    </Text>
                                    <View style={styles.recommendedChip}>
                                        <Text style={styles.recommendedChipText}>
                                            {t('recommended') || 'Recommended'}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.optionDesc}>
                                    {isRental
                                        ? t('book_me_automatically_rental_desc')
                                        : t('book_me_automatically_desc')}
                                </Text>
                            </View>
                        </View>
                    </Pressable>}

                    <Pressable
                        style={[styles.option, preference === 'notify' && styles.optionSelected]}
                        onPress={() => onChangePreference('notify')}>
                        <View style={styles.optionRow}>
                            <View style={[styles.radioOuter, preference === 'notify' && styles.radioOuterSelected]}>
                                {preference === 'notify' ? <View style={styles.radioInner} /> : null}
                            </View>
                            <View style={styles.optionTextWrapper}>
                                <Text style={styles.optionTitle}>
                                    {t('send_me_notification_first') || 'Send me a notification first'}
                                </Text>
                                <Text style={styles.optionDesc}>
                                    {isRental
                                        ? t('send_me_notification_first_rental_desc')
                                        : t('send_me_notification_first_desc')}
                                </Text>
                                {!isRental && confirmIntervals.length > 0 ? (
                                    <View style={styles.timeChip}>
                                        <Text style={styles.timeChipText}>
                                            {confirmIntervals.map((interval, index) => (
                                                <Text key={index}>
                                                    {index > 0 ? ' • ' : ''}
                                                    {t('waitlist_confirm_interval_prefix', {
                                                        value: interval.eventLeadValue,
                                                        unit: interval.eventLeadUnit,
                                                    }) || `${interval.eventLeadValue} ${interval.eventLeadUnit} away - `}
                                                    <Text style={styles.timeChipTextBold}>
                                                        {`${interval.confirmWindowValue} ${interval.confirmWindowUnit}`}
                                                    </Text>
                                                    {t('waitlist_confirm_interval_suffix') || ' to Confirm'}
                                                </Text>
                                            ))}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                        </View>
                    </Pressable>

                    <View style={styles.footer}>
                        <Pressable disabled={isSaving} onPress={onCancel} style={styles.cancelBtn}>
                            <Text style={styles.cancelBtnText}>{t('cancel') || 'Cancel'}</Text>
                        </Pressable>
                        <Pressable disabled={isSaving} onPress={onSave} style={styles.saveBtn}>
                            {isSaving ? (
                                <ActivityIndicator size="small" color={myColors.white} />
                            ) : (
                                <Text style={styles.saveBtnText}>{t('save') || 'Save'}</Text>
                            )}
                        </Pressable>
                    </View>
                </View>
                {/* RN's Modal renders above the app root, hiding the root <Toast/> — mount one here too.
                    Only while visible - an always-mounted Toast would outrank the app-root Toast (and
                    other modals' Toasts) even while this modal is closed, since react-native-toast-message
                    routes show() to whichever <Toast/> mounted last. */}
                {visible && <Toast config={toastConfig} />}
            </View>
        </Modal>
    )
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    content: {
        backgroundColor: myColors.white,
        borderTopLeftRadius: normalize(16),
        borderTopRightRadius: normalize(16),
        padding: normalize(20),
        width: '100%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: normalize(16),
    },
    title: {
        fontFamily: font[700],
        fontSize: normalize(18),
        color: '#74747E',
        flex: 1,
    },
    closeBtn: {
        width: normalize(32),
        height: normalize(32),
        borderRadius: normalize(16),
        backgroundColor: myColors.neutral95,
        alignItems: 'center',
        justifyContent: 'center',
    },
    successIconWrapper: {
        alignItems: 'center',
        marginBottom: normalize(12),
    },
    successIcon: {
        width: normalize(36),
        height: normalize(36),
        borderRadius: normalize(8),
        backgroundColor: '#25A486',
        alignItems: 'center',
        justifyContent: 'center',
    },
    successCheck: {
        color: myColors.white,
        fontSize: normalize(18),
        fontFamily: font[700],
    },
    successMessage: {
        fontFamily: font[700],
        fontSize: normalize(18),
        color: '#25A486',
        textAlign: 'center',
        marginBottom: normalize(6),
    },
    successName: {
        fontFamily: font[700],
        fontSize: normalize(18),
        color: '#1a1a2e',
        textAlign: 'center',
        marginBottom: normalize(16),
    },
    divider: {
        height: 1,
        backgroundColor: '#E4E4E7',
        marginBottom: normalize(16),
    },
    subtitle: {
        fontFamily: font[400],
        fontSize: normalize(14),
        color: '#71717A',
        textAlign: 'center',
        marginBottom: normalize(12),
    },
    option: {
        borderWidth: 1,
        borderColor: '#E4E4E7',
        borderRadius: normalize(4),
        padding: normalize(12),
        marginBottom: normalize(10),
        backgroundColor: myColors.white,
    },
    optionSelected: {
        borderColor: '#504AFF',
        backgroundColor: '#F3F2FF',
    },
    optionRow: {
        flexDirection: 'row',
        gap: normalize(10),
    },
    radioOuter: {
        width: normalize(20),
        height: normalize(20),
        borderRadius: normalize(10),
        borderWidth: 2,
        borderColor: '#A1A1AA',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: normalize(2),
    },
    radioOuterSelected: {
        borderColor: '#504AFF',
    },
    radioInner: {
        width: normalize(10),
        height: normalize(10),
        borderRadius: normalize(5),
        backgroundColor: '#504AFF',
    },
    optionTextWrapper: {
        flex: 1,
    },
    optionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: normalize(8),
        marginBottom: normalize(4),
    },
    optionTitle: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: '#1a1a2e',
        marginBottom: normalize(4),
    },
    recommendedChip: {
        backgroundColor: '#EEF0FF',
        borderRadius: normalize(4),
        paddingHorizontal: normalize(8),
        paddingVertical: normalize(2),
    },
    recommendedChipText: {
        fontFamily: font[500],
        fontSize: normalize(12),
        color: '#504AFF',
    },
    optionDesc: {
        fontFamily: font[400],
        fontSize: normalize(14),
        color: '#71717A',
    },
    timeChip: {
        backgroundColor: myColors.neutral95,
        borderRadius: normalize(4),
        paddingHorizontal: normalize(8),
        paddingVertical: normalize(4),
        marginTop: normalize(8),
        alignSelf: 'flex-start',
    },
    timeChipText: {
        fontFamily: font[500],
        fontSize: normalize(11),
        color: myColors.neutral40,
    },
    timeChipTextBold: {
        fontFamily: font[700],
        fontSize: normalize(11),
        color: '#1a1a2e',
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: normalize(16),
        marginTop: normalize(12),
    },
    cancelBtn: {
        paddingVertical: normalize(12),
        paddingHorizontal: normalize(8),
    },
    cancelBtnText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: '#504AFF',
    },
    saveBtn: {
        height: normalize(48),
        minWidth: normalize(96),
        backgroundColor: '#504AFF',
        borderRadius: normalize(4),
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: normalize(24),
    },
    saveBtnText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors.white,
    },
})

export default WaitlistPreferenceModal
