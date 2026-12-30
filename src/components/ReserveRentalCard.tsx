import Button from './Button'
import { myColors } from '../constants/theme'
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { ReserveRentalData } from '../constants/data'
import { GetResourcesRentalsType } from '../services/V1/response'
import { ActivityIndicator, Dimensions, GestureResponderEvent, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useLanguageStyles } from '../constants/golobalStyle'
import font from '../constants/font.style'
import { ClockLinearSvg, MoreSvg } from '../assets/icons'


interface ReserveRentalCardProps {
    data: GetResourcesRentalsType
    onPress: (event: GestureResponderEvent) => void;
    isOnWaitlist?: boolean;
    isWaitlistExpired?: boolean;
    waitlistStatus?: 'waiting' | 'selected' | 'confirmed';
    claimDeadline?: number | string | null;
    isWaitlistLoading?: boolean;
    onJoinWaitlist?: () => void;
    onLeaveWaitlist?: () => void;
    onRejoinWaitlist?: () => void;
    onClaimWaitlist?: () => void;
    onDeclineWaitlist?: () => void;
    isAdmin?: boolean;
    onManageWaitlist?: () => void;
    isReservedByMe?: boolean;
}


const toDeadlineMs = (deadline?: string | number | null): number | null => {
    if (deadline == null) return null
    if (typeof deadline === 'string') {
        const parsed = Date.parse(deadline)
        return Number.isFinite(parsed) ? parsed : null
    }
    const num = Number(deadline)
    if (!Number.isFinite(num)) return null
    return num > 9999999999 ? num : num * 1000
}

const formatTimeLeft = (deadline: number | string | null | undefined): string | null => {
    const deadlineMs = toDeadlineMs(deadline)
    if (deadlineMs == null) return null
    const ms = deadlineMs - Date.now()
    if (ms <= 0) return null
    const totalMinutes = Math.floor(ms / 60000)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`
}

const useCountdown = (deadline: number | string | null | undefined) => {
    const [label, setLabel] = useState(() => formatTimeLeft(deadline))
    useEffect(() => {
        setLabel(formatTimeLeft(deadline))
        if (!deadline) return
        const interval = setInterval(() => setLabel(formatTimeLeft(deadline)), 30000)
        return () => clearInterval(interval)
    }, [deadline])
    return label
}

const ReserveRentalCard: React.FC<ReserveRentalCardProps> = ({
    data,
    onPress,
    isOnWaitlist = false,
    isWaitlistExpired = false,
    waitlistStatus = 'waiting',
    claimDeadline = null,
    isWaitlistLoading = false,
    onJoinWaitlist,
    onLeaveWaitlist,
    onRejoinWaitlist,
    onClaimWaitlist,
    onDeclineWaitlist,
    isAdmin = false,
    onManageWaitlist,
    isReservedByMe = false,
}) => {

    const { t } = useTranslation()
    const langStyle = useLanguageStyles()
    const timeLeft = useCountdown(waitlistStatus === 'selected' ? claimDeadline : null)

    const moreBtnRef = useRef<View>(null)
    const [menuVisible, setMenuVisible] = useState(false)
    const [menuPos, setMenuPos] = useState({ top: 0, right: 0 })

    const ESTIMATED_MENU_HEIGHT = normalize(48)

    const openMenu = () => {
        moreBtnRef.current?.measureInWindow((x, y, width, height) => {
            const windowHeight = Dimensions.get('window').height
            const opensBelow = y + height + ESTIMATED_MENU_HEIGHT <= windowHeight
            setMenuPos({
                top: opensBelow ? y + height + normalize(4) : y - ESTIMATED_MENU_HEIGHT - normalize(4),
                right: Dimensions.get('window').width - (x + width),
            })
            setMenuVisible(true)
        })
    }

    const handleLeaveWaitlist = () => {
        setMenuVisible(false)
        onLeaveWaitlist?.()
    }

    const availableCount = data.availableQuantity ?? data.quantity ?? data.capacity;
    const isFullyBooked = availableCount < 1;
    const isAvailable = data.status === 1 && availableCount > 0;
    const waitlistCount = data.waitlistCount ?? 0;
    const priceText = data.costPerDay
        ? `$${data.cost}/${t('hour')} - $${data.costPerDay}/${t('day')}`
        : `$${data.cost}/${t('hour')}`;

    return (
        <View style={styles.card}>

            <View style={[styles.detailsRow, { flexDirection: langStyle.flexDirection }]}>

                <View style={styles.iconContainer}>
                    {ReserveRentalData[data.type.id - 2]?.icon}
                </View>

                <View style={[styles.copy, { alignItems: langStyle.alignItems }]}>
                    <View style={[styles.titleRow, { flexDirection: langStyle.flexDirection }]}>
                        <Text style={[styles.title, { textAlign: langStyle.textAlign }]} numberOfLines={1}>{data.name?.trim() || data.type.name}</Text>
                        {data.availableQuantity != null && (
                            <Text style={styles.availableTxt}>{data.availableQuantity} {t('available')}</Text>
                        )}
                    </View>
                    <Text style={[styles.subTitle, { textAlign: langStyle.textAlign }]}>{priceText}</Text>
                    <Text style={[styles.subTitle, { textAlign: langStyle.textAlign }]}>{t('max_reservation_time')}: {data?.maxReservation ?? '-'}</Text>
                </View>

            </View>


            <View style={styles.actions}>
                {isAdmin && data.status === 1 && (isFullyBooked || waitlistCount > 0) ? (
                    <Pressable
                        onPress={onManageWaitlist}
                        style={[styles.waitlistBtn, styles.manageWaitlistBtn]}>
                        <Text style={styles.manageWaitlistBtnTxt}>
                            {t('manage_waitlist')} ({waitlistCount})
                        </Text>
                    </Pressable>
                ) : isReservedByMe ? (
                    <View style={[styles.waitlistBtn, styles.reservedBtn]}>
                        <Text style={styles.reservedBtnTxt}>{t('reserved_badge') || 'Reserved'}</Text>
                    </View>
                ) : isWaitlistExpired && !isAdmin ? (
                    <Pressable
                        onPress={onRejoinWaitlist ?? onJoinWaitlist}
                        disabled={isWaitlistLoading}
                        style={[styles.waitlistBtn, styles.expiredBtn, isWaitlistLoading && styles.waitlistBtnDisabled]}>
                        {isWaitlistLoading ? (
                            <ActivityIndicator size="small" color="#B91C1C" />
                        ) : (
                            <Text style={styles.expiredBtnTxt}>{t('waitlist_spot_expired_btn') || 'Waitlist Spot Expired'}</Text>
                        )}
                    </Pressable>
                ) : (isAvailable || isAdmin) && !isOnWaitlist ? (
                    <Button
                        onPress={onPress}
                        title={t('reserve')}
                        style={{ height: normalize(40), marginVertical: 0 }}
                    />
                ) : isOnWaitlist && waitlistStatus === 'selected' ? (
                    isWaitlistLoading ? (
                        <View style={[styles.waitlistBtn]}>
                            <ActivityIndicator size="small" color={myColors.primary} />
                        </View>
                    ) : (
                        <View style={styles.selectedWrap}>
                            {!!timeLeft && <Text style={styles.timeLeftTxt}>{timeLeft}</Text>}
                            <View style={styles.selectedActionsRow}>
                                <Pressable
                                    onPress={onDeclineWaitlist}
                                    style={[styles.waitlistBtn, styles.declineBtn]}>
                                    <Text style={styles.declineBtnTxt}>{t('decline')}</Text>
                                </Pressable>
                                <Pressable
                                    onPress={onClaimWaitlist}
                                    style={[styles.waitlistBtn, styles.claimBtn]}>
                                    <Text style={styles.claimBtnTxt}>{t('claim')}</Text>
                                </Pressable>
                            </View>
                        </View>
                    )
                ) : isOnWaitlist ? (
                    <View style={styles.joinedRow}>
                        <View style={[styles.waitlistBtn, styles.joinedBtn, styles.joinedPill]}>
                            {isWaitlistLoading ? (
                                <ActivityIndicator size="small" color="#1A6B52" />
                            ) : (
                                <>
                                    <ClockLinearSvg width={normalize(20)} height={normalize(20)} color="#1A6B52" />
                                    <Text style={styles.joinedBtnTxt}>
                                        {t('joined_waitlist_button')} · {t(waitlistStatus)}
                                    </Text>
                                </>
                            )}
                        </View>
                        <Pressable
                            ref={moreBtnRef}
                            onPress={openMenu}
                            disabled={isWaitlistLoading}
                            style={[styles.moreBtn, isWaitlistLoading && styles.waitlistBtnDisabled]}>
                            <MoreSvg width={normalize(20)} height={normalize(20)} />
                        </Pressable>
                        <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
                            <Pressable style={styles.menuBackdrop} onPress={() => setMenuVisible(false)}>
                                <View style={[styles.menuPopup, { top: menuPos.top, right: menuPos.right }]}>
                                    <Pressable style={styles.menuItem} onPress={handleLeaveWaitlist}>
                                        <Text style={styles.menuItemTxt}>{t('leave_waitlist')}</Text>
                                    </Pressable>
                                </View>
                            </Pressable>
                        </Modal>
                    </View>
                ) : (
                    <Pressable
                        onPress={onJoinWaitlist}
                        disabled={isWaitlistLoading}
                        style={[styles.waitlistBtn, styles.joinBtn, isWaitlistLoading && styles.waitlistBtnDisabled]}>
                        {isWaitlistLoading ? (
                            <Text style={styles.joinBtnTxt}>{t('joining') || 'Joining...'}</Text>
                        ) : (
                            <>
                                <ClockLinearSvg width={normalize(20)} height={normalize(20)} color="#504AFF" />
                                <Text style={styles.joinBtnTxt}>{t('join_waitlist')}</Text>
                            </>
                        )}
                    </Pressable>
                )}
            </View>

        </View>
    )
}

const styles = StyleSheet.create({
    card: {
        width: 'auto',
        padding: normalize(16),
        gap: normalize(20),
        alignItems: 'flex-start',
        marginHorizontal: normalize(16),
        marginBottom: normalize(20),
        borderRadius: normalize(4),
        backgroundColor: myColors.white,
        shadowColor: '#5D558E',
        shadowOffset: { width: 0, height: normalize(7) },
        shadowOpacity: 0.08,
        shadowRadius: normalize(14),
        elevation: Platform.OS === 'android' ? 7 : 0,
    },
    detailsRow: {
        width: '100%',
        alignItems: 'center',
        gap: normalize(16),
    },
    iconContainer: {
        width: normalize(68),
        height: normalize(68),
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    copy: {
        flex: 1,
        minWidth: 0,
        gap: normalize(5),
    },
    actions: {
        width: '100%',
    },
    titleRow: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: normalize(8),
    },
    availableTxt: {
        fontFamily: font[600],
        fontSize: normalize(13),
        color: myColors.success40,
        flexShrink: 0,
    },
    title: {
        flex: 1,
        fontFamily: font[700],
        fontSize: normalize(16),
        color: myColors.neutral,
    },
    subTitle: {
        width: '100%',
        fontFamily: font[600],
        fontSize: normalize(14),
        color: myColors.neutral,
    },
    waitlistBtn: {
        height: normalize(40),
        width: '100%',
        borderRadius: normalize(6),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(8),
    },
    waitlistBtnDisabled: {
        opacity: 0.6,
    },
    joinBtn: {
        borderWidth: normalize(1),
        borderColor: '#504AFF',
        backgroundColor: 'transparent',
    },
    joinBtnTxt: {
        color: '#504AFF',
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    joinedBtn: {
        backgroundColor: '#E8F5F1',
    },
    joinedBtnTxt: {
        color: '#1A6B52',
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    joinedRow: {
        width: '100%',
        flexDirection: 'row',
        gap: normalize(8),
    },
    joinedPill: {
        flex: 1,
        width: undefined,
    },
    moreBtn: {
        width: normalize(40),
        height: normalize(40),
        borderRadius: normalize(6),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#EEF0FF',
    },
    menuBackdrop: {
        flex: 1,
    },
    menuPopup: {
        position: 'absolute',
        minWidth: normalize(160),
        backgroundColor: myColors.white,
        borderRadius: normalize(8),
        paddingVertical: normalize(4),
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 6,
    },
    menuItem: {
        paddingVertical: normalize(12),
        paddingHorizontal: normalize(16),
    },
    menuItemTxt: {
        color: '#B91C1C',
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    reservedBtn: {
        backgroundColor: '#E8F5F1',
    },
    reservedBtnTxt: {
        color: '#1A6B52',
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    expiredBtn: {
        backgroundColor: '#FEE2E2',
    },
    expiredBtnTxt: {
        color: '#B91C1C',
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    selectedWrap: {
        width: '100%',
        gap: normalize(8),
    },
    timeLeftTxt: {
        textAlign: 'center',
        fontFamily: font[600],
        fontSize: normalize(13),
        color: myColors.error,
    },
    selectedActionsRow: {
        flexDirection: 'row',
        gap: normalize(12),
    },
    claimBtn: {
        flex: 1,
        backgroundColor: myColors.primary,
    },
    claimBtnTxt: {
        color: myColors.white,
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    declineBtn: {
        flex: 1,
        borderWidth: normalize(1),
        borderColor: myColors.error,
        backgroundColor: myColors.white,
    },
    declineBtnTxt: {
        color: myColors.error,
        fontFamily: font[700],
        fontSize: normalize(14),
    },
    manageWaitlistBtn: {
        borderWidth: normalize(1),
        borderColor: myColors.primary,
        backgroundColor: myColors.white,
    },
    manageWaitlistBtnTxt: {
        color: myColors.primary,
        fontFamily: font[700],
        fontSize: normalize(14),
    },
})

export default ReserveRentalCard
