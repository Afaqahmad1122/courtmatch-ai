import moment from 'moment'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { SheetManager } from 'react-native-actions-sheet'
import LinearGradient from 'react-native-linear-gradient'
import FastImage from '@d11/react-native-fast-image'
import MyHeader from '../../components/MyHeader'
import ConfirmActionModal from '../../components/ConfirmActionModal'
import FamilyRequestsBanner from '../../components/FamilyRequestsBanner'
import TitleText from '../../components/TitleText'
import ProfilePlaceholder from '../../components/ProfilePlaceholder'
import { myColors } from '../../constants/theme'
import { genders } from '../../constants/data'
import { normalize } from '../../utils/responsive'
import { useAppSelector } from '../../redux/hooks'
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount'
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle'
import { ScreenProp } from '../../navigation/types'
import {
    deleteFamilyMemberAction,
    deleteTemporaryFamilyMemberAction,
    FamilyActivityItem,
    getFamilyActivityAction,
    getMembershipMembersAction,
} from '../../services/V1/actions'
import { PlusSvg, MoreSvg, FiltersSvg, ChildHatSvg } from '../../assets/icons'
import { DropdownItem } from '../../components/DropdownComponent'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
    ActivityIndicator,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'

const TABLE_BREAKPOINT = 700

const ACTIVITY_PAGE_SIZE = 20

const ACTIVITY_ACTIONS = [
    'Tournament Enrollment',
    'League Enrollment',
    'Ladder Enrollment',
    'Program Enrollment',
    'Joined a Match',
    'Booked a Reservation',
    'Canceled Reservation',
    'Purchased Guest Passes',
    'Added a Member to Favorites',
    'Added a Member to Do Not Match',
]

const MyFamily = () => {

    const { t } = useTranslation()
    const langStyle = useLanguageStyles()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()
    const abortSignal = useAbortOnUnmount()
    const { width, height } = useWindowDimensions()
    const isWide = width >= TABLE_BREAKPOINT

    const { clubInfo } = useAppSelector(state => state.clubReducer)
    const { userInfo, userMemberships } = useAppSelector(state => state.userReducer)

    const [members, setMembers] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [removeTarget, setRemoveTarget] = useState<any | null>(null)
    const [isRemoving, setIsRemoving] = useState(false)
    const queuedRemove = useRef<any | null>(null)
    const [menuAnchor, setMenuAnchor] = useState<{ item: any; x: number; y: number } | null>(null)
    const [activeTab, setActiveTab] = useState<'members' | 'activity'>('members')
    const [filterMember, setFilterMember] = useState<DropdownItem<string> | undefined>()
    const [filterAction, setFilterAction] = useState<DropdownItem<string> | undefined>()
    const [filterDate, setFilterDate] = useState('')
    const [activity, setActivity] = useState<FamilyActivityItem[]>([])
    const [activityTotal, setActivityTotal] = useState(0)
    const [activityPage, setActivityPage] = useState(0)
    const [activityMembers, setActivityMembers] = useState<{ userId: number; name: string }[]>([])
    const [activityLoading, setActivityLoading] = useState(false)
    const [activityLoadingMore, setActivityLoadingMore] = useState(false)
    const [activityError, setActivityError] = useState(false)

    // Same resolution the check-in family flow uses: the caller's own
    // UserMembershipEntity row (master === 1 means they hold the family plan).
    const selfMembershipRow = userMemberships?.find(
        (m: any) => m.membership?.facilityMembership?.facilityId === clubInfo?.id,
    )
    const isFamilyPlan =
        selfMembershipRow?.membership?.facilityMembership?.membershipType === 'family'
    const isOwner = isFamilyPlan && selfMembershipRow?.master === 1
    const isActivityTab = isOwner && activeTab === 'activity'
    const masterMembershipId = selfMembershipRow
        ? selfMembershipRow.master === 1
            ? selfMembershipRow.id
            : selfMembershipRow.master
        : undefined

    // adultCount/childCount are the plan's slot limits; master doesn't count
    // against either (mirrors the web page's slot math).
    const adultsMax = selfMembershipRow?.membership?.facilityMembership?.adultCount
    const childrenMax = selfMembershipRow?.membership?.facilityMembership?.childCount
    const adultsUsed = members.filter(m => !m.isOwner && m.memberType !== 3).length
    const childrenUsed = members.filter(m => m.memberType === 3).length
    const slots =
        adultsMax != null && childrenMax != null
            ? { adultsUsed, adultsMax, childrenUsed, childrenMax }
            : undefined

    const loadMembers = useCallback(() => {
        if (!masterMembershipId) {
            setMembers([])
            setIsLoading(false)
            return
        }
        setIsLoading(true)
        getMembershipMembersAction({ membershipId: masterMembershipId, signal: abortSignal })
            .then((res: any) => {
                const rows = res?.data ?? []
                const infoById = new Map((res?.config?.userInfo ?? []).map((u: any) => [u.id, u]))
                const mapped = rows.map((r: any) => {
                    const info: any = infoById.get(r.userId) ?? r.user
                    const genderCode = info?.gender?.code ?? r.gender
                    const birthDate = info?.birthDate ?? r.birthDate
                    return {
                        id: r.id,
                        userId: r.userId,
                        temporary: !!r.temporary,
                        memberType: r.memberType,
                        firstName: info?.firstName ?? r.firstName,
                        lastName: info?.lastName ?? r.lastName,
                        email: info?.email ?? r.email,
                        phone: info?.phone ?? info?.phoneNumber ?? r.phone,
                        profileImage: info?.profileImage,
                        gender: genders.find(g => g.code === genderCode)?.label ?? '',
                        genderCode: genderCode ?? '',
                        familyRole: r.memberType === 3 ? t('child') || 'Child' : t('adult') || 'Adult',
                        birthDate,
                        dob: birthDate ? moment(birthDate).format('MM/DD/YYYY') : '',
                        isOwner: r.master === 1,
                        isMe: r.userId === userInfo?.userId,
                        hasLogin: r.hasLogin === true,
                        devicePaired: r.devicePaired === true,
                        pairedAt: r.pairedAt ?? null,
                    }
                })
                setMembers(mapped)
            })
            .catch(() => setMembers([]))
            .finally(() => setIsLoading(false))
    }, [masterMembershipId, userInfo?.userId, abortSignal])

    useFocusEffect(
        useCallback(() => {
            loadMembers()
        }, [loadMembers]),
    )

    const openAddSheet = () => {
        SheetManager.show('add-family-member-sheet', {
            payload: {
                facilityId: clubInfo?.id,
                membershipId: masterMembershipId,
                currentUserId: userInfo?.userId,
                slots,
                onSuccess: loadMembers,
            },
        })
    }

    const editRole = (item: any) => {
        navigation.navigate('EditFamilyMember', {
            member: item,
            contacts: members
                .filter(m => m.userId !== item.userId)
                .map(m => ({
                    userId: m.userId,
                    name: `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() || `Member ${m.userId}`,
                })),
            remainingAdults: adultsMax != null ? adultsMax - adultsUsed : undefined,
            remainingChildren: childrenMax != null ? childrenMax - childrenUsed : undefined,
        })
    }

    const removeMember = (item: any) => {
        if (Platform.OS === 'ios') queuedRemove.current = item
        else setRemoveTarget(item)
    }

    const onMenuDismiss = () => {
        if (!queuedRemove.current) return
        setRemoveTarget(queuedRemove.current)
        queuedRemove.current = null
    }

    const confirmRemove = async () => {
        if (!removeTarget || isRemoving) return
        setIsRemoving(true)
        try {
            await (removeTarget.temporary
                ? deleteTemporaryFamilyMemberAction(removeTarget.id)
                : deleteFamilyMemberAction(removeTarget.id))
            loadMembers()
        } catch {}
        setIsRemoving(false)
        setRemoveTarget(null)
    }

    const openMenuFor = (item: any, event: any) => {
        const { pageX, pageY } = event.nativeEvent
        setMenuAnchor({ item, x: pageX, y: pageY })
    }

    const memberFilterOptions: DropdownItem<string>[] = [
        { value: 'all', label: t('all') || 'All' },
        ...activityMembers.map(m => ({ value: String(m.userId), label: m.name })),
    ]

    const actionFilterOptions: DropdownItem<string>[] = [
        { value: 'all', label: t('all') || 'All' },
        ...ACTIVITY_ACTIONS.map(a => ({ value: a, label: a })),
    ]

    const fetchActivity = useCallback(
        async (page: number, signal?: AbortSignal) => {
            const memberUserId = filterMember && filterMember.value !== 'all' ? Number(filterMember.value) : undefined
            const action = filterAction && filterAction.value !== 'all' ? filterAction.value : undefined
            return getFamilyActivityAction(
                {
                    memberUserId,
                    action,
                    from: filterDate || undefined,
                    to: filterDate || undefined,
                    page,
                    take: ACTIVITY_PAGE_SIZE,
                },
                signal,
            )
        },
        [filterMember, filterAction, filterDate],
    )

    useEffect(() => {
        if (!isActivityTab) return
        const controller = new AbortController()
        setActivityLoading(true)
        setActivityError(false)
        fetchActivity(0, controller.signal)
            .then(res => {
                if (controller.signal.aborted) return
                setActivity(res?.data ?? [])
                setActivityTotal(res?.total ?? 0)
                setActivityMembers(res?.members ?? [])
                setActivityPage(0)
            })
            .catch(() => {
                if (controller.signal.aborted) return
                setActivity([])
                setActivityTotal(0)
                setActivityError(true)
            })
            .finally(() => {
                if (!controller.signal.aborted) setActivityLoading(false)
            })
        return () => controller.abort()
    }, [isActivityTab, fetchActivity])

    const loadMoreActivity = () => {
        if (activityLoadingMore) return
        const nextPage = activityPage + 1
        setActivityLoadingMore(true)
        fetchActivity(nextPage)
            .then(res => {
                setActivity(prev => [...prev, ...(res?.data ?? [])])
                setActivityTotal(res?.total ?? 0)
                setActivityPage(nextPage)
            })
            .catch(() => {})
            .finally(() => setActivityLoadingMore(false))
    }

    const renderAvatar = (item: any, size: number) =>
        item.profileImage ? (
            <FastImage source={{ uri: item.profileImage }} style={{ width: normalize(size), height: normalize(size), borderRadius: normalize(size / 2) }} />
        ) : (
            <View style={[styles.avatarPlaceholder, { width: normalize(size), height: normalize(size), borderRadius: normalize(size / 2) }]}>
                <ProfilePlaceholder width={normalize(size * 0.6)} height={normalize(size * 0.6)} />
            </View>
        )

    return (
        <SafeAreaView style={globalStyles.safeArea}>

            <MyHeader title={t('my_family')} icon='back' />

            <FamilyRequestsBanner enabled={isOwner} />

            {isOwner ? <View style={styles.tabRowContainer}>
                <View style={[styles.tabRow, { flexDirection: langStyle.flexDirection }]}>
                    <Pressable style={[styles.tabBtn, activeTab === 'members' && styles.tabBtnActive]} onPress={() => setActiveTab('members')}>
                        <TitleText color={activeTab === 'members' ? myColors.primary : myColors.neutral60} weight={600} size={14}>
                            {t('family_members') || 'Family Members'}
                        </TitleText>
                    </Pressable>
                    <Pressable style={[styles.tabBtn, activeTab === 'activity' && styles.tabBtnActive]} onPress={() => setActiveTab('activity')}>
                        <TitleText color={activeTab === 'activity' ? myColors.primary : myColors.neutral60} weight={600} size={14}>
                            {t('activity_log') || 'Activity Log'}
                        </TitleText>
                    </Pressable>
                </View>
            </View> : null}

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: normalize(16) }}>

                {isActivityTab ? (
                    <View>
                        <Pressable
                            style={styles.filterRow}
                            onPress={() =>
                                SheetManager.show('family-activity-filter-sheet', {
                                    payload: {
                                        memberOptions: memberFilterOptions,
                                        selectedMember: filterMember,
                                        setSelectedMember: setFilterMember,
                                        actionOptions: actionFilterOptions,
                                        selectedAction: filterAction,
                                        setSelectedAction: setFilterAction,
                                        selectedDate: filterDate,
                                        setSelectedDate: setFilterDate,
                                    },
                                })
                            }>
                            <FiltersSvg />
                            <TitleText color={myColors.neutral30} size={14}>{t('filters')}</TitleText>
                        </Pressable>
                        {activityLoading ? (
                            <View style={styles.center}>
                                <ActivityIndicator color={myColors.primary} />
                            </View>
                        ) : activity.length === 0 ? (
                            <View style={styles.center}>
                                <TitleText color={myColors.neutral60} size={14}>
                                    {activityError ? 'Unable to load activity.' : 'No activity found'}
                                </TitleText>
                            </View>
                        ) : (
                            <View style={{ gap: normalize(12) }}>
                                {activity.map(log => (
                                    <View key={log.id} style={styles.card}>
                                        <View style={styles.cardHeader}>
                                            <View style={[styles.avatarPlaceholder, { width: normalize(36), height: normalize(36), borderRadius: normalize(18) }]}>
                                                <ProfilePlaceholder width={normalize(22)} height={normalize(22)} />
                                            </View>
                                            <TitleText color={myColors.neutral30} weight={600} size={14} numberOfLines={1}>
                                                {log.memberName}
                                            </TitleText>
                                        </View>
                                        <View style={styles.cardBody}>
                                            <View style={styles.cardRow}>
                                                <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('action')}:</TitleText>
                                                <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>{log.action}</TitleText>
                                            </View>
                                            <View style={styles.cardRow}>
                                                <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('amount')}:</TitleText>
                                                <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>
                                                    {log.amount != null ? `$${Number(log.amount).toFixed(2).replace(/\.00$/, '')}` : '-'}
                                                </TitleText>
                                            </View>
                                            <View style={styles.cardRow}>
                                                <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('date_time')}:</TitleText>
                                                <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>
                                                    {moment(log.at).format('MMM D, YYYY - h:mm A')}
                                                </TitleText>
                                            </View>
                                            <View style={styles.cardRow}>
                                                <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('details')}:</TitleText>
                                                <TitleText color={myColors.primary} size={14} style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{log.detail}</TitleText>
                                            </View>
                                        </View>
                                    </View>
                                ))}
                                {activity.length < activityTotal ? (
                                    <Pressable style={styles.loadMore} onPress={loadMoreActivity} disabled={activityLoadingMore}>
                                        {activityLoadingMore ? (
                                            <ActivityIndicator color={myColors.primary} />
                                        ) : (
                                            <TitleText color={myColors.primary} weight={600} size={14}>Load more</TitleText>
                                        )}
                                    </Pressable>
                                ) : null}
                            </View>
                        )}
                    </View>
                ) : isLoading ? (
                    <View style={styles.center}>
                        <ActivityIndicator color={myColors.primary} />
                    </View>
                ) : !isFamilyPlan ? (
                    <View style={styles.center}>
                        <TitleText color={myColors.neutral60} size={14}>
                            {t('no_family_membership') || 'You are not on a family membership.'}
                        </TitleText>
                    </View>
                ) : members.length === 0 ? (
                    <View style={styles.center}>
                        <TitleText color={myColors.neutral60} size={14}>
                            {t('no_family_members_found') || 'No family members found.'}
                        </TitleText>
                    </View>
                ) : isWide ? (
                    <View style={styles.table}>
                        <View style={styles.tableHeaderRow}>
                            <TitleText style={styles.colMember} color={myColors.neutral60} size={12} weight={600}>{t('family_member')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('family_role')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('status')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('email_address')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('phone_number')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('gender')}</TitleText>
                            <TitleText style={styles.col} color={myColors.neutral60} size={12} weight={600}>{t('date_of_birth')}</TitleText>
                            {isOwner ? <View style={styles.kebabCol} /> : null}
                        </View>
                        {members.map(item => (
                            <View key={item.id} style={styles.tableRow}>
                                <View style={[styles.colMember, styles.memberCell]}>
                                    {renderAvatar(item, 32)}
                                    <TitleText color={myColors.neutral30} weight={600} size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
                                        {`${item.firstName ?? ''} ${item.lastName ?? ''}`.trim()}
                                    </TitleText>
                                    {item.isMe ? (
                                        <View style={styles.meBadge}>
                                            <TitleText color={myColors.neutral60} size={11} weight={600}>{t('me') || 'Me'}</TitleText>
                                        </View>
                                    ) : null}
                                </View>
                                <TitleText style={styles.col} color={myColors.neutral40} size={13}>{item.familyRole || '—'}</TitleText>
                                <View style={styles.col}>
                                    <View style={[styles.badge, item.isOwner ? styles.badgeOwner : styles.badgeMember]}>
                                        <TitleText color={item.isOwner ? myColors.primary : myColors.neutral60} size={12} weight={600}>
                                            {item.isOwner ? t('owner') : t('member')}
                                        </TitleText>
                                    </View>
                                </View>
                                <TitleText style={styles.col} color={myColors.neutral40} size={13} numberOfLines={1}>{item.email || '—'}</TitleText>
                                <TitleText style={styles.col} color={myColors.neutral40} size={13}>{item.phone || '—'}</TitleText>
                                <TitleText style={styles.col} color={myColors.neutral40} size={13}>{item.gender || '—'}</TitleText>
                                <TitleText style={styles.col} color={myColors.neutral40} size={13}>{item.dob || '—'}</TitleText>
                                {isOwner ? (
                                    <View style={styles.kebabCol}>
                                        {!item.isOwner ? (
                                            <Pressable hitSlop={10} onPress={e => openMenuFor(item, e)}>
                                                <MoreSvg width={normalize(18)} height={normalize(18)} />
                                            </Pressable>
                                        ) : null}
                                    </View>
                                ) : null}
                            </View>
                        ))}
                    </View>
                ) : (
                    <View style={{ gap: normalize(12) }}>
                        {members.map(item => {
                            const isChild = item.memberType === 3 || item.familyRole === (t('child') || 'Child')
                            return (
                                <View key={item.id} style={styles.card}>
                                    <View style={styles.cardHeader}>
                                        {renderAvatar(item, 48)}
                                        <View style={{ flex: 1 }}>
                                            <View style={styles.cardNameRow}>
                                                <TitleText color={myColors.neutral30} weight={600} size={14} numberOfLines={1} style={{ flexShrink: 1 }}>
                                                    {`${item.firstName ?? ''} ${item.lastName ?? ''}`.trim()}
                                                </TitleText>
                                                {item.gender ? (
                                                    <View style={styles.genderBadge}>
                                                        <TitleText color={myColors.neutral30} size={12}>{item.gender.charAt(0).toUpperCase()}</TitleText>
                                                    </View>
                                                ) : null}
                                                {item.isMe ? (
                                                    <View style={styles.meBadge}>
                                                        <TitleText color={myColors.neutral60} size={11} weight={600}>{t('me') || 'Me'}</TitleText>
                                                    </View>
                                                ) : null}
                                            </View>
                                            {isChild ? (
                                                <View style={styles.childBadge}>
                                                    <LinearGradient
                                                        colors={['#FFB868', '#FFAAAA']}
                                                        locations={[0.23, 1]}
                                                        start={{ x: 0.93, y: -0.32 }}
                                                        end={{ x: 0.07, y: 1.32 }}
                                                        style={StyleSheet.absoluteFill}
                                                    />
                                                    <ChildHatSvg width={normalize(20)} height={normalize(20)} />
                                                    <TitleText color="#1A1A22" size={14} lh={20} style={styles.childBadgeText}>{t('child') || 'Child'}</TitleText>
                                                </View>
                                            ) : null}
                                        </View>
                                        {isOwner && !item.isOwner ? (
                                            <Pressable hitSlop={10} onPress={e => openMenuFor(item, e)}>
                                                <MoreSvg width={normalize(18)} height={normalize(18)} />
                                            </Pressable>
                                        ) : null}
                                    </View>
                                    <View style={styles.cardBody}>
                                        <View style={styles.cardRow}>
                                            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('status') || 'Status'}:</TitleText>
                                            <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>
                                                {item.isOwner ? t('owner') : t('member')}
                                            </TitleText>
                                        </View>
                                        <View style={styles.cardRow}>
                                            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{(t('phone_number') || 'Phone')}:</TitleText>
                                            <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>{item.phone || '—'}</TitleText>
                                        </View>
                                        <View style={styles.cardRow}>
                                            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{(t('email_address') || 'Email')}:</TitleText>
                                            <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{item.email || '—'}</TitleText>
                                        </View>
                                        <View style={styles.cardRow}>
                                            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.cardLabel}>{t('date_of_birth')}:</TitleText>
                                            <TitleText color={myColors.neutral30} size={14} style={{ flex: 1, textAlign: 'right' }}>{item.dob || '—'}</TitleText>
                                        </View>
                                    </View>
                                </View>
                            )
                        })}
                    </View>
                )}
            </ScrollView>

            {isOwner && activeTab === 'members' ? (
                <Pressable style={styles.fab} onPress={openAddSheet} hitSlop={8}>
                    <PlusSvg color={myColors.white} />
                </Pressable>
            ) : null}

            <Modal visible={!!menuAnchor} transparent animationType="fade" onRequestClose={() => setMenuAnchor(null)} onDismiss={onMenuDismiss}>
                <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuAnchor(null)} />
                {menuAnchor ? (
                    <View
                        style={[
                            styles.menuDropdown,
                            {
                                left: Math.min(menuAnchor.x, width - normalize(160)),
                                top: Math.min(menuAnchor.y + normalize(8), height - normalize(110)),
                            },
                        ]}>
                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                const item = menuAnchor.item
                                setMenuAnchor(null)
                                editRole(item)
                            }}>
                            <Text style={styles.menuItemText}>{t('edit') || 'Edit'}</Text>
                        </Pressable>
                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                const item = menuAnchor.item
                                setMenuAnchor(null)
                                removeMember(item)
                            }}>
                            <Text style={styles.menuItemTextDanger}>{t('remove_member') || 'Remove member'}</Text>
                        </Pressable>
                    </View>
                ) : null}
            </Modal>

            <ConfirmActionModal
                isVisible={!!removeTarget}
                title={t('remove_from_family') || 'Remove from family'}
                message={`${t('remove_member_confirm') || 'Remove'} ${`${removeTarget?.firstName ?? ''} ${removeTarget?.lastName ?? ''}`.trim()}?`}
                confirmLabel={t('remove') || 'Remove'}
                cancelLabel={t('cancel') || 'Cancel'}
                isLoading={isRemoving}
                onClose={() => setRemoveTarget(null)}
                onConfirm={confirmRemove}
            />
        </SafeAreaView>
    )
}

export default MyFamily

const styles = StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: normalize(60) },
    avatarPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: myColors.neutral95,
    },
    addRow: { flexDirection: 'row', justifyContent: 'flex-start' },
    loadMore: { alignSelf: 'center', paddingVertical: normalize(8) },
    filterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: normalize(6),
        alignSelf: 'flex-start',
        marginBottom: normalize(12),
    },

    menuDropdown: {
        position: 'absolute',
        minWidth: normalize(150),
        backgroundColor: myColors.white,
        borderRadius: normalize(8),
        paddingVertical: normalize(4),
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: normalize(8),
        shadowOffset: { width: 0, height: normalize(2) },
    },
    menuItem: { paddingVertical: normalize(10), paddingHorizontal: normalize(14) },
    menuItemText: { fontSize: normalize(14), color: myColors.neutral30 },
    menuItemTextDanger: { fontSize: normalize(14), color: myColors.error },

    // wide / tablet table layout
    table: {
        borderWidth: 1,
        borderRadius: normalize(8),
        borderColor: myColors.neutral90,
        overflow: 'hidden',
    },
    tableHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: normalize(10),
        paddingHorizontal: normalize(12),
        backgroundColor: myColors.neutral95,
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: normalize(10),
        paddingHorizontal: normalize(12),
        borderTopWidth: 1,
        borderTopColor: myColors.neutral90,
    },
    colMember: { flex: 2 },
    col: { flex: 1 },
    kebabCol: { width: normalize(24), alignItems: 'center' },
    memberCell: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
    meBadge: {
        borderRadius: normalize(20),
        paddingHorizontal: normalize(8),
        paddingVertical: normalize(2),
        backgroundColor: myColors.neutral95,
    },

    // narrow / phone card layout
    card: {
        borderRadius: normalize(12),
        backgroundColor: myColors.white,
        overflow: 'hidden',
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: normalize(10),
        backgroundColor: myColors.primary99,
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(10),
    },
    cardNameRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6), flexWrap: 'wrap' },
    cardBody: { padding: normalize(14), gap: normalize(10) },
    cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    cardLabel: { width: normalize(90) },

    genderBadge: {
        borderWidth: 1,
        borderColor: myColors.neutral80,
        backgroundColor: myColors.neutral95,
        borderRadius: normalize(3),
        paddingHorizontal: normalize(6),
        alignItems: 'center',
        justifyContent: 'center',
    },
    childBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: normalize(2),
        borderRadius: normalize(4),
        paddingLeft: normalize(6),
        paddingRight: normalize(8),
        paddingVertical: normalize(2),
        marginTop: normalize(4),
        overflow: 'hidden',
    },
    childBadgeText: { flexShrink: 0 },

    // tabs
    tabRowContainer: {
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(12),
    },
    tabRow: {
        flexDirection: 'row',
        alignSelf: 'flex-start',
        borderRadius: normalize(4),
        overflow: 'hidden',
        backgroundColor: myColors.neutral95,
    },
    tabBtn: {
        height: normalize(48),
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(8),
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(6),
    },
    tabBtnActive: {
        backgroundColor: myColors.primary99,
    },

    // floating add button
    fab: {
        position: 'absolute',
        right: normalize(20),
        bottom: normalize(24),
        width: normalize(52),
        height: normalize(52),
        borderRadius: normalize(4),
        backgroundColor: myColors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: normalize(8),
        shadowOffset: { width: 0, height: normalize(3) },
    },

    badge: {
        alignSelf: 'flex-start',
        borderRadius: normalize(20),
        paddingHorizontal: normalize(10),
        paddingVertical: normalize(3),
    },
    badgeOwner: { backgroundColor: myColors.primary99 },
    badgeMember: { backgroundColor: myColors.neutral95 },
})
