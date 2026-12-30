import moment from 'moment'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigation, useRoute } from '@react-navigation/native'
import LinearGradient from 'react-native-linear-gradient'
import FastImage from '@d11/react-native-fast-image'
import Toast from 'react-native-toast-message'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native'
import TitleText from '../../components/TitleText'
import ProfilePlaceholder from '../../components/ProfilePlaceholder'
import Input from '../../components/TextInput'
import Button from '../../components/Button'
import DateField from '../../components/DateField'
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent'
import FamilyPermissionsPanel from '../../components/FamilyPermissionsPanel'
import FamilyChatAccessPanel, { ChatPerson } from '../../components/FamilyChatAccessPanel'
import FamilyInfoBox from '../../components/FamilyInfoBox'
import ConfirmActionModal from '../../components/ConfirmActionModal'
import { myColors } from '../../constants/theme'
import font from '../../constants/font.style'
import { genders } from '../../constants/data'
import { normalize } from '../../utils/responsive'
import { validateEmail, validatePassword } from '../../utils/functions'
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle'
import { ScreenProp } from '../../navigation/types'
import { useAppSelector } from '../../redux/hooks'
import {
    BlockCircleSvg,
    CheckCircleSvg,
    ChildHatSvg,
    CloseSquareSvg,
    LockPasswordSvg,
    MobileDeviceSvg,
    SendInviteSvg,
    WarningCircleSvg,
} from '../../assets/icons'
import {
    deleteFamilyMemberAction,
    deleteTemporaryFamilyMemberAction,
    getFacilityDirectoryAction,
    getFacilityInstructorsAction,
    getFamilyMemberPermissionsAction,
    getFamilyRequestsAction,
    graduateFamilyMemberAction,
    resolveFamilyRequestAction,
    revokeFamilyMemberAccessAction,
    setFamilyMemberPasswordAction,
    saveFamilyMemberPermissionsAction,
    updateFamilyMemberAction,
    updateFamilyMemberProfileAction,
    updateTemporaryFamilyMemberAction,
} from '../../services/V1/actions'
import {
    FamilyPermissionSettings,
    defaultFamilyPermissions,
} from './familyPermissions'

const ALL_ROLES: DropdownItem<string>[] = [
    { value: 'Adult', label: 'Adult' },
    { value: 'Child', label: 'Child' },
]

const FAMILY_GENDERS = genders.filter(g => g.code !== 'N') as DropdownItem<string>[]

const pronounFor = (code?: string) => {
    if (code === 'M') return { subject: 'he', possessive: 'his', object: 'him' }
    if (code === 'F') return { subject: 'she', possessive: 'her', object: 'her' }
    return { subject: 'they', possessive: 'their', object: 'them' }
}
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

const noop = () => {}

const errorMessage = (err: any, fallback: string) => {
    const message = err?.message
    if (Array.isArray(message)) return message.join(', ')
    return typeof message === 'string' && message ? message : fallback
}

const EditFamilyMember = () => {
    const { t } = useTranslation()
    const langStyle = useLanguageStyles()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()
    const route = useRoute<any>()
    const { clubInfo } = useAppSelector(state => state.clubReducer)
    const { userInfo } = useAppSelector(state => state.userReducer)

    const member = route.params?.member
    const contacts: { userId: number; name: string }[] = route.params?.contacts ?? []
    const remainingAdults: number | undefined = route.params?.remainingAdults
    const remainingChildren: number | undefined = route.params?.remainingChildren
    const readOnly = member?.hasLogin === true
    const initialEmail = (() => {
        const memberEmail = String(member?.email ?? '')
        const [memberLocal, memberDomain] = memberEmail.toLowerCase().split('@')
        const [ownerLocal, ownerDomain] = String(userInfo?.email ?? '').toLowerCase().split('@')
        const isDerived =
            !!memberLocal && !!ownerLocal && memberDomain === ownerDomain && memberLocal.startsWith(`${ownerLocal.split('+')[0]}+`)
        return isDerived ? '' : memberEmail
    })()

    const [activeTab, setActiveTab] = useState<'profile' | 'permissions' | 'chat'>('profile')

    const [firstName, setFirstName] = useState(member?.firstName ?? '')
    const [lastName, setLastName] = useState(member?.lastName ?? '')
    const [email, setEmail] = useState(initialEmail)
    const [phone, setPhone] = useState(member?.phone ?? '')
    const [dob, setDob] = useState(member?.birthDate ? moment(member.birthDate).format('YYYY-MM-DD') : '')
    const [familyRole, setFamilyRole] = useState<DropdownItem<string> | undefined>(
        ALL_ROLES.find(r => r.value === (member?.memberType === 3 ? 'Child' : 'Adult')),
    )
    const [gender, setGender] = useState<DropdownItem<string> | undefined>(
        FAMILY_GENDERS.find(g => g.code === member?.genderCode),
    )
    const [saved, setSaved] = useState({
        firstName: member?.firstName ?? '',
        lastName: member?.lastName ?? '',
        email: initialEmail,
        phone: member?.phone ?? '',
        dob: member?.birthDate ? moment(member.birthDate).format('YYYY-MM-DD') : '',
        genderCode: FAMILY_GENDERS.some(g => g.code === member?.genderCode) ? member.genderCode : '',
        memberType: member?.memberType,
    })
    const [graduationEmail, setGraduationEmail] = useState('')
    const [graduateError, setGraduateError] = useState('')
    const [isGraduating, setIsGraduating] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [isRemoving, setIsRemoving] = useState(false)

    const [password, setPassword] = useState('')
    const [showPasswordForm, setShowPasswordForm] = useState(false)
    const [passwordSet, setPasswordSet] = useState(false)
    const [isSettingPassword, setIsSettingPassword] = useState(false)
    const [isRevoking, setIsRevoking] = useState(false)
    const [pendingAction, setPendingAction] = useState<'revoke' | 'remove' | 'graduate' | null>(null)
    const [signInError, setSignInError] = useState('')
    const passwordIsSet = member?.hasLogin === true || passwordSet

    const [permissions, setPermissions] = useState<FamilyPermissionSettings | null>(null)
    const [permissionsLoading, setPermissionsLoading] = useState(true)
    const [permissionsDirty, setPermissionsDirty] = useState(false)
    const [chatKnownPeople, setChatKnownPeople] = useState<ChatPerson[]>([])
    const [requests, setRequests] = useState<Awaited<ReturnType<typeof getFamilyRequestsAction>>>([])
    const [chatSearch, setChatSearch] = useState('')
    const [chatResults, setChatResults] = useState<ChatPerson[]>([])

    const fullName = `${firstName ?? ''} ${lastName ?? ''}`.trim() || t('family_member')
    const displayFirstName = firstName || fullName
    const pronoun = pronounFor(gender?.code)
    const isChild = familyRole?.value === 'Child'

    const age = dob ? moment().diff(moment(dob, 'YYYY-MM-DD'), 'years') : undefined

    const disabledRoles = useMemo(() => {
        const disabled: string[] = []
        if (!member) return disabled
        const isChildByAge = age !== undefined ? age < 18 : null
        const roleSwitched = saved.memberType !== member.memberType
        const wasChild = member.memberType === 3
        const adultsLeft = remainingAdults === undefined ? undefined : remainingAdults + (roleSwitched ? (wasChild ? -1 : 1) : 0)
        const childrenLeft = remainingChildren === undefined ? undefined : remainingChildren + (roleSwitched ? (wasChild ? 1 : -1) : 0)
        const currentlyChild = saved.memberType === 3 || isChildByAge === true
        const currentlyAdult = !currentlyChild

        if (isChildByAge === true) {
            disabled.push('Adult')
            if (!currentlyChild && (childrenLeft ?? Infinity) < 1) disabled.push('Child')
        } else if (isChildByAge === false) {
            disabled.push('Child')
            if (!currentlyAdult && (adultsLeft ?? Infinity) < 1) disabled.push('Adult')
        } else if (currentlyChild) {
            disabled.push('Adult')
        } else {
            disabled.push('Child')
            if ((adultsLeft ?? Infinity) < 1) disabled.push('Adult')
        }
        return disabled
    }, [member, saved.memberType, age, remainingAdults, remainingChildren])

    const availableRoles = ALL_ROLES.filter(r => !disabledRoles.includes(r.value))

    const loadRequests = useCallback(() => {
        getFamilyRequestsAction()
            .then(setRequests)
            .catch(() => setRequests([]))
    }, [])

    useEffect(() => {
        if (!member?.userId) {
            setPermissionsLoading(false)
            return
        }
        const controller = new AbortController()
        getFamilyMemberPermissionsAction(member.userId, controller.signal)
            .then(res => {
                setPermissions({ ...defaultFamilyPermissions, ...(res?.settings ?? {}) })
                setChatKnownPeople(
                    (res?.chatMemberInfo ?? []).map(p => ({ userId: p.userId, name: p.name })),
                )
            })
            .catch(() => setPermissions(null))
            .finally(() => setPermissionsLoading(false))
        loadRequests()
        return () => controller.abort()
    }, [member?.userId, loadRequests])

    useEffect(() => {
        const query = chatSearch.trim()
        if (activeTab !== 'chat' || query.length < 2 || !clubInfo?.id) {
            setChatResults([])
            return
        }
        const controller = new AbortController()
        const timer = setTimeout(() => {
            const params = { clubId: clubInfo.id, search: query, signal: controller.signal }
            Promise.all([
                getFacilityDirectoryAction(params).catch(() => null),
                getFacilityInstructorsAction(params).catch(() => null),
            ])
                .then((responses: any[]) => {
                    const seen = new Set<number>()
                    const people: ChatPerson[] = []
                    responses.forEach((res, index) => {
                        const userInfo = res?.config?.userInfo ?? []
                        const rows = Array.isArray(res?.data)
                            ? res.data
                            : res?.data?.members ?? res?.data?.instructors ?? res?.data?.data ?? []
                        rows.forEach((row: any) => {
                            const id = row?.userId ?? row?.id
                            if (!id || id === member?.userId || seen.has(id)) return
                            seen.add(id)
                            const info = userInfo.find((u: any) => u?.id === id)
                            people.push({
                                userId: id,
                                name:
                                    row?.fullName ||
                                    `${info?.firstName ?? ''} ${info?.lastName ?? ''}`.trim() ||
                                    `Member ${id}`,
                                subtitle: index === 1 ? 'Instructor' : undefined,
                            })
                        })
                    })
                    setChatResults(people)
                })
                .catch(() => setChatResults([]))
        }, 300)
        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [chatSearch, activeTab, clubInfo?.id, member?.userId])

    const updatePermissions = (patch: Partial<FamilyPermissionSettings>) => {
        setPermissions(prev => ({ ...(prev ?? defaultFamilyPermissions), ...patch }))
        setPermissionsDirty(true)
    }

    const handleResolveRequest = async (id: string, approve: boolean) => {
        try {
            await resolveFamilyRequestAction(id, approve)
            loadRequests()
        } catch (err: any) {
            Toast.show({ type: 'error', text2: errorMessage(err, 'Unable to update the request.') })
        }
    }

    const handleClose = () => navigation.goBack()

    const getPermissionsError = () => {
        if (!permissionsDirty || !permissions) return null
        const isAmount = (v: string) => Number.isFinite(Number(v)) && v !== '' && v !== '.'
        if (permissions.purchase === 'limit' && !isAmount(permissions.purchaseLimit)) return 'Enter a purchase limit amount.'
        if (permissions.leagues === 'cost' && !isAmount(permissions.leagueCostLimit)) return 'Enter a league cost limit amount.'
        if (permissions.lessons === 'cost' && !isAmount(permissions.lessonCostLimit)) return 'Enter a lesson cost limit amount.'
        if (permissions.reservations === 'window' && Number(permissions.windowStart) >= Number(permissions.windowEnd)) {
            return 'Latest time must be after the earliest time.'
        }
        return null
    }

    const handleSave = async () => {
        if (!member || !familyRole) return
        if (disabledRoles.includes(familyRole.value)) {
            Toast.show({
                type: 'error',
                text1: t('role_not_allowed') || 'This role is not allowed for this member (check age and membership slots).',
            })
            return
        }
        if (!passwordIsSet) {
            if (!firstName.trim() || !lastName.trim()) {
                Toast.show({ type: 'error', text2: 'First name and last name are required.' })
                return
            }
            if (email.trim() && !validateEmail(email.trim())) {
                Toast.show({ type: 'error', text2: 'Please enter a valid email address.' })
                return
            }
        }
        const permissionsError = getPermissionsError()
        if (permissionsError) {
            Toast.show({ type: 'error', text2: permissionsError })
            return
        }

        const memberType = familyRole.value === 'Child' ? 3 : 1
        const profileChanged =
            !passwordIsSet &&
            (firstName.trim() !== saved.firstName ||
                lastName.trim() !== saved.lastName ||
                email.trim() !== saved.email ||
                phone.trim() !== saved.phone ||
                dob !== saved.dob ||
                (gender?.code ?? '') !== saved.genderCode)
        const roleChanged = memberType !== saved.memberType

        if (!profileChanged && !permissionsDirty && !roleChanged) {
            Toast.show({ type: 'info', text2: t('no_changes_to_save') || 'No changes to save.' })
            return
        }

        setIsSaving(true)
        try {
            if (profileChanged) {
                await updateFamilyMemberProfileAction(member.userId, {
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    phone: phone.trim(),
                    birthDate: dob || undefined,
                    gender: gender?.code === 'M' || gender?.code === 'F' ? gender.code : undefined,
                    email: email.trim() || undefined,
                })
            }
            if (permissionsDirty && permissions) {
                await saveFamilyMemberPermissionsAction(
                    member.userId,
                    permissions as unknown as Record<string, unknown>,
                )
            }
            if (roleChanged) {
                await (member.temporary
                    ? updateTemporaryFamilyMemberAction(member.id, memberType)
                    : updateFamilyMemberAction(member.id, memberType))
            }
            setSaved({
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                dob,
                genderCode: gender?.code ?? '',
                memberType,
            })
            setPermissionsDirty(false)
            Toast.show({ type: 'success', text2: t('family_member_updated') || 'Family member updated' })
        } catch (err: any) {
            Toast.show({ type: 'error', text2: errorMessage(err, t('something_went_wrong')) })
        } finally {
            setIsSaving(false)
        }
    }

    const handleRemove = async () => {
        if (!member || isRemoving) return
        setIsRemoving(true)
        try {
            const call = member.temporary
                ? deleteTemporaryFamilyMemberAction(member.id)
                : deleteFamilyMemberAction(member.id)
            await call
            setPendingAction(null)
            navigation.goBack()
        } catch {
            setPendingAction(null)
            Toast.show({ type: 'error', text1: t('something_went_wrong') })
        } finally {
            setIsRemoving(false)
        }
    }

    const handleSubmitPassword = async () => {
        if (!member?.userId || isSettingPassword) return
        if (!validatePassword(password)) {
            setSignInError(t('invalid_password'))
            return
        }
        setIsSettingPassword(true)
        setSignInError('')
        try {
            await setFamilyMemberPasswordAction(member.userId, password)
            setPassword('')
            setShowPasswordForm(false)
            setPasswordSet(true)
            Toast.show({ type: 'success', text2: 'Password saved.' })
        } catch (err: any) {
            setSignInError(errorMessage(err, 'Could not set password.'))
        } finally {
            setIsSettingPassword(false)
        }
    }

    const handleRevokeAccess = async () => {
        if (!member?.userId || isRevoking) return
        setIsRevoking(true)
        setSignInError('')
        try {
            const revoked = await revokeFamilyMemberAccessAction(member.userId)
            if (!revoked) {
                setPendingAction(null)
                setSignInError('Could not revoke access.')
                return
            }
            setPendingAction(null)
            Toast.show({
                type: 'success',
                text2: 'Access revoked. All sessions signed out and password reset.',
            })
            navigation.goBack()
        } catch (err: any) {
            setPendingAction(null)
            setSignInError(errorMessage(err, 'Could not revoke access.'))
        } finally {
            setIsRevoking(false)
        }
    }

    const graduateTarget = (readOnly ? member?.email ?? '' : graduationEmail).trim()
    const canGraduate = !!member?.userId && validateEmail(graduateTarget)

    const handleGraduate = async () => {
        if (!canGraduate || isGraduating) return
        setIsGraduating(true)
        setGraduateError('')
        try {
            await graduateFamilyMemberAction(member.userId, graduateTarget)
            setPendingAction(null)
            Toast.show({
                type: 'success',
                text2: 'Invitation sent. The member was removed from your family.',
            })
            navigation.goBack()
        } catch (err: any) {
            setPendingAction(null)
            setGraduateError(errorMessage(err, 'Could not send the invitation.'))
        } finally {
            setIsGraduating(false)
        }
    }

    const confirmConfig = {
        revoke: {
            title: 'Revoke Sign-in Access',
            message: `Revoke ${displayFirstName}'s access? All their signed-in sessions will be logged out and their password will be reset. They will need a new password to sign in again.`,
            confirmLabel: 'Yes, revoke',
            confirmColor: myColors.error,
            isLoading: isRevoking,
            onConfirm: handleRevokeAccess,
        },
        remove: {
            title: t('remove_from_family') || 'Remove from family',
            message: `${t('remove_member_confirm') || 'Remove'} ${fullName}?`,
            confirmLabel: t('remove') || 'Remove',
            confirmColor: myColors.error,
            isLoading: isRemoving,
            onConfirm: handleRemove,
        },
        graduate: {
            title: 'Graduate to individual membership',
            message: `${fullName} will be removed from your family plan and invited to set up their own membership.`,
            confirmLabel: 'Send Invite',
            confirmColor: myColors.primary,
            isLoading: isGraduating,
            onConfirm: handleGraduate,
        },
    } as const
    const activeConfirm = pendingAction ? confirmConfig[pendingAction] : null

    const lockedProps = {
        pointerEvents: readOnly ? ('none' as const) : ('auto' as const),
        style: readOnly ? styles.locked : undefined,
    }

    const tabGap = normalize(activeTab === 'profile' ? 28 : 16)

    const tabs: { key: 'profile' | 'permissions' | 'chat'; label: string }[] = [
        { key: 'profile', label: t('profile') || 'Profile' },
        { key: 'permissions', label: t('permissions') || 'Permissions' },
        { key: 'chat', label: t('chat_access') || 'Chat Access' },
    ]

    const passwordForm = (
        <View style={styles.passwordForm}>
            <View style={styles.passwordField}>
                <Input
                    value={password}
                    onChangeText={v => {
                        setPassword(v)
                        setSignInError('')
                    }}
                    isSecureTextEntry
                    placeholder="Create a Password"
                    errTxt={signInError}
                    containerStyle={{ marginTop: 0 }}
                />
                <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
                    Must be different from the password used by anyone else signing in with this email.
                </TitleText>
            </View>
            <Pressable
                style={[styles.primaryBtn, (isSettingPassword || !password) && styles.locked]}
                disabled={isSettingPassword || !password}
                onPress={handleSubmitPassword}>
                {isSettingPassword ? <ActivityIndicator color={myColors.white} /> : null}
                <TitleText color={myColors.white} weight={700} size={14} lh={24}>
                    {passwordIsSet ? 'Reset Password' : 'Set Password'}
                </TitleText>
            </Pressable>
        </View>
    )

    const resetButton = (
        <Pressable
            style={[styles.actionBtn, styles.inviteBtn]}
            onPress={() => {
                setShowPasswordForm(true)
                setSignInError('')
            }}>
            <LockPasswordSvg width={normalize(24)} height={normalize(24)} color={myColors.primary} />
            <TitleText color={myColors.primary} weight={500} size={14} lh={24}>
                Reset Password
            </TitleText>
        </Pressable>
    )

    const revokeButton = (
        <Pressable
            style={[styles.actionBtn, styles.revokeBtn]}
            onPress={() => setPendingAction('revoke')}>
            <BlockCircleSvg width={normalize(24)} height={normalize(24)} color={myColors.error40} />
            <TitleText color={myColors.error40} weight={500} size={14} lh={24}>
                Revoke Sign-in Access
            </TitleText>
        </Pressable>
    )

    return (
        <SafeAreaView style={globalStyles.safeArea}>
            <ConfirmActionModal
                isVisible={!!activeConfirm}
                title={activeConfirm?.title ?? ''}
                message={activeConfirm?.message ?? ''}
                confirmLabel={activeConfirm?.confirmLabel ?? ''}
                cancelLabel={t('cancel') || 'Cancel'}
                confirmColor={activeConfirm?.confirmColor}
                isLoading={activeConfirm?.isLoading}
                onClose={() => setPendingAction(null)}
                onConfirm={activeConfirm?.onConfirm ?? noop}
            />
            <ScrollView contentContainerStyle={{ paddingBottom: normalize(28) }} keyboardShouldPersistTaps="handled">
                <View style={[styles.headerRow, { flexDirection: langStyle.flexDirection }]}>
                    <View style={[styles.headerLeft, { flexDirection: langStyle.flexDirection }]}>
                        {member?.profileImage ? (
                            <FastImage source={{ uri: member.profileImage }} style={styles.avatar} />
                        ) : (
                            <View style={[styles.avatar, styles.avatarPlaceholder]}>
                                <ProfilePlaceholder width={normalize(30)} height={normalize(30)} />
                            </View>
                        )}
                        <View style={{ flexShrink: 1 }}>
                            <View style={[styles.nameRow, { flexDirection: langStyle.flexDirection }]}>
                                <TitleText color={myColors.neutral30} weight={700} size={14} lh={24} numberOfLines={1} style={{ flexShrink: 1 }}>
                                    {fullName}
                                </TitleText>
                                {gender ? (
                                    <View style={styles.genderBadge}>
                                        <TitleText color={myColors.neutral30} size={12} lh={24}>{gender.code}</TitleText>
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
                            <TitleText color={myColors.neutral30} size={13} lh={16}>
                                {String(member?.userId ?? member?.id ?? '')}
                            </TitleText>
                        </View>
                    </View>
                    <Pressable onPress={handleClose} hitSlop={8}>
                        <CloseSquareSvg width={normalize(40)} height={normalize(40)} />
                    </Pressable>
                </View>

                <View style={[styles.tabRow, { flexDirection: langStyle.flexDirection, marginTop: tabGap }]}>
                    {tabs.map((tab, index) => {
                        const active = activeTab === tab.key
                        return (
                            <Pressable
                                key={tab.key}
                                style={[
                                    styles.tabBtn,
                                    active && styles.tabBtnActive,
                                    index === 0 && styles.tabFirst,
                                    index === tabs.length - 1 && styles.tabLast,
                                ]}
                                onPress={() => setActiveTab(tab.key)}>
                                <TitleText color={active ? myColors.primary : myColors.neutral70} weight={600} size={14} lh={24}>
                                    {tab.label}
                                </TitleText>
                            </Pressable>
                        )
                    })}
                </View>

                {activeTab !== 'profile' ? (
                    <View style={[styles.body, { marginTop: tabGap }]}>
                        {permissionsLoading ? (
                            <View style={styles.center}>
                                <ActivityIndicator color={myColors.primary} />
                            </View>
                        ) : !permissions ? (
                            <View style={styles.center}>
                                <TitleText color={myColors.neutral60} size={14} numberOfLines={0}>
                                    Could not load permissions. Please try again later.
                                </TitleText>
                            </View>
                        ) : activeTab === 'permissions' ? (
                            <FamilyPermissionsPanel
                                firstName={displayFirstName}
                                possessive={pronoun.possessive}
                                settings={permissions}
                                onChange={updatePermissions}
                            />
                        ) : (
                            <FamilyChatAccessPanel
                                firstName={displayFirstName}
                                settings={permissions}
                                contacts={contacts}
                                knownPeople={chatKnownPeople}
                                searchResults={chatResults}
                                search={chatSearch}
                                onSearchChange={setChatSearch}
                                requests={requests.filter(r => r.type === 'chat' && r.memberUserId === member?.userId)}
                                onResolveRequest={handleResolveRequest}
                                onChange={updatePermissions}
                            />
                        )}
                    </View>
                ) : (
                    <View style={[styles.body, { marginTop: tabGap }]}>
                        <View>
                            <Text style={styles.sectionTitle}>{t('personal_information') || 'Personal Information'}</Text>

                            <View {...lockedProps}>
                                <Input value={firstName} onChangeText={setFirstName} placeholder={`${t('first_name')} *`} containerStyle={styles.fieldFirst} />
                            </View>
                            <View {...lockedProps}>
                                <Input value={lastName} onChangeText={setLastName} placeholder={`${t('last_name')} *`} containerStyle={styles.field} />
                            </View>

                            <View style={[styles.row, styles.field, { flexDirection: langStyle.flexDirection }]}>
                                <DropdownComponent
                                    labelInside
                                    data={availableRoles}
                                    value={familyRole}
                                    disabled={false}
                                    required
                                    label={t('family_role') || 'Family Role'}
                                    placeHolder={t('select_type') || 'Select type'}
                                    containerStyle={styles.half}
                                    onValueChange={setFamilyRole}
                                />
                                <DropdownComponent
                                    labelInside
                                    data={FAMILY_GENDERS}
                                    value={gender}
                                    disabled={readOnly}
                                    required
                                    label={t('gender_competition') || 'Gender Competition'}
                                    placeHolder={t('select_gender') || 'Select Gender'}
                                    containerStyle={styles.half}
                                    onValueChange={setGender}
                                />
                            </View>

                            <View {...lockedProps}>
                                <Input value={email} onChangeText={setEmail} keyboardType="email-address" placeholder={t('email_address') || 'Email Address'} containerStyle={styles.field} />
                            </View>

                            <FamilyInfoBox
                                style={styles.fieldTight}
                                title={t('email_optional_for_family') || 'Email is optional for family members'}>
                                {t('email_optional_for_family_desc') || 'You can add a family member without adding an email address.'}
                            </FamilyInfoBox>

                            <View style={styles.field}>
                                <DateField
                                    labelInside
                                    value={dob}
                                    onChange={setDob}
                                    required
                                    disabled={readOnly}
                                    label={t('date_of_birth') || 'Date of Birth'}
                                    maxDate={new Date().toISOString().slice(0, 10)}
                                />
                            </View>

                            <View {...lockedProps}>
                                <Input value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder={t('phone_number') || 'Phone Number'} containerStyle={styles.field} />
                            </View>
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>{t('sign_in_access') || 'Sign-in Access'}</Text>
                            {passwordIsSet ? (
                                <View style={styles.passwordSetup}>
                                    <View style={[styles.statusBox, styles.pairedBox]}>
                                        <View style={[styles.statusTitleRow, { flexDirection: langStyle.flexDirection }]}>
                                            <CheckCircleSvg width={normalize(24)} height={normalize(24)} />
                                            <TitleText color={myColors.success20} weight={600} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
                                                Password set
                                            </TitleText>
                                        </View>
                                        <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
                                            <Text style={styles.bold}>{`${displayFirstName} `}</Text>
                                            {`signs in with your account email${userInfo?.email ? ` (${userInfo.email})` : ''} or their CourtMatch ID (CM${String(member.userId).padStart(5, '0')}), plus this password.`}
                                        </TitleText>
                                    </View>
                                    {showPasswordForm ? passwordForm : resetButton}
                                    {!!member?.userId && !member?.temporary ? revokeButton : null}
                                    {!showPasswordForm && signInError ? (
                                        <TitleText color={myColors.error} size={12} lh={16} numberOfLines={0}>
                                            {signInError}
                                        </TitleText>
                                    ) : null}
                                </View>
                            ) : (
                                <View style={styles.passwordSetup}>
                                    <View style={[styles.statusBox, styles.unpairedBox]}>
                                        <View style={[styles.statusTitleRow, { flexDirection: langStyle.flexDirection }]}>
                                            <MobileDeviceSvg width={normalize(24)} height={normalize(24)} />
                                            <TitleText color={myColors.neutral30} weight={600} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
                                                No password set yet
                                            </TitleText>
                                        </View>
                                        <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
                                            <Text style={styles.bold}>{displayFirstName}</Text>
                                            {" can't sign in until you set a password. They'll use your account email (or their CourtMatch ID) along with it."}
                                        </TitleText>
                                    </View>
                                    {passwordForm}
                                </View>
                            )}
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>{t('graduate_to_individual_membership') || 'Graduate to Individual Membership'}</Text>
                            <FamilyInfoBox title={t('nothing_is_lost') || 'Nothing is lost'}>
                                {'When '}
                                <Text style={styles.bold}>{displayFirstName}</Text>
                                {` is ready for ${pronoun.possessive} own membership, add an email to convert ${pronoun.object}. ${cap(pronoun.subject)} keeps ${pronoun.possessive} profile, CourtMatch Rating, and activity history — nothing is lost.`}
                            </FamilyInfoBox>
                            <View pointerEvents={readOnly ? 'none' : 'auto'} style={readOnly ? styles.locked : undefined}>
                                <Input
                                    value={readOnly ? member?.email ?? '' : graduationEmail}
                                    onChangeText={v => {
                                        setGraduationEmail(v)
                                        setGraduateError('')
                                    }}
                                    keyboardType="email-address"
                                    placeholder={t('email_address') || 'Email Address'}
                                    errTxt={graduateError}
                                    containerStyle={{ marginTop: 0 }}
                                />
                            </View>
                            <Pressable
                                style={[styles.graduateBtn, (!canGraduate || isGraduating) && styles.locked]}
                                disabled={!canGraduate || isGraduating}
                                onPress={() => canGraduate && setPendingAction('graduate')}>
                                {isGraduating ? <ActivityIndicator color={myColors.primary} /> : null}
                                <TitleText color={myColors.primary} weight={700} size={14} lh={24}>
                                    {t('send_graduation_invite') || 'Send Graduation Invite'}
                                </TitleText>
                                <SendInviteSvg width={normalize(24)} height={normalize(24)} />
                            </Pressable>
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>{t('remove_from_family_plan') || 'Remove From Family Plan'}</Text>
                            <View style={styles.warningBox}>
                                <View style={[styles.statusTitleRow, { flexDirection: langStyle.flexDirection }]}>
                                    <View style={styles.warningIconBox}>
                                        <WarningCircleSvg width={normalize(20)} height={normalize(20)} color={myColors.warningIcon} />
                                    </View>
                                    <TitleText color={myColors.error40} weight={600} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
                                        {`${t('remove_member') || 'Remove'} ${fullName}`}
                                    </TitleText>
                                </View>
                                <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
                                    {t('remove_member_archive_desc', {
                                        possessiveCap: cap(pronoun.possessive),
                                        subjectCap: cap(pronoun.subject),
                                    }) ||
                                        `${cap(pronoun.possessive)} profile, rating history, and past activity will be archived, not deleted. ${cap(pronoun.subject)} will no longer appear on the family plan.`}
                                </TitleText>
                                <Pressable
                                    style={[styles.removeBtn, isRemoving && { opacity: 0.6 }]}
                                    disabled={isRemoving}
                                    onPress={() => setPendingAction('remove')}>
                                    <TitleText color={myColors.white} weight={700} size={14} lh={24}>
                                        {t('remove_family_member') || 'Remove Family Member'}
                                    </TitleText>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                )}
            </ScrollView>

            <View style={[styles.footerRow, { flexDirection: langStyle.flexDirection }]}>
                <Pressable style={styles.cancelBtn} onPress={handleClose}>
                    <TitleText color={myColors.primary} weight={700} size={15}>
                        {t('cancel') || 'Cancel'}
                    </TitleText>
                </Pressable>
                <Button
                    title={t('save_changes') || 'Save Changes'}
                    isLoading={isSaving}
                    style={{ flex: 1, marginVertical: 0 }}
                    onPress={handleSave}
                />
            </View>
        </SafeAreaView>
    )
}

export default EditFamilyMember

const styles = StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: normalize(60) },
    locked: { opacity: 0.6 },
    bold: { fontFamily: font[700], fontWeight: '700' },

    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: normalize(16),
        paddingTop: normalize(16),
    },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: normalize(8), flexShrink: 1 },
    avatar: { width: normalize(50), height: normalize(50), borderRadius: normalize(25) },
    avatarPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: myColors.neutral95,
    },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(5) },
    genderBadge: {
        backgroundColor: myColors.neutral90,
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
        marginVertical: normalize(2),
        overflow: 'hidden',
    },
    childBadgeText: { flexShrink: 0 },

    tabRow: {
        flexDirection: 'row',
        alignSelf: 'flex-start',
        height: normalize(40),
        marginTop: normalize(28),
        marginHorizontal: normalize(16),
    },
    tabBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(6),
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(8),
        backgroundColor: myColors.neutral95,
    },
    tabBtnActive: { backgroundColor: myColors.primary99 },
    tabFirst: { borderTopLeftRadius: normalize(4) },
    tabLast: { borderTopRightRadius: normalize(4) },

    body: { paddingHorizontal: normalize(16), marginTop: normalize(28) },
    section: { marginTop: normalize(28), gap: normalize(8) },
    sectionTitle: {
        fontFamily: font[700],
        fontWeight: '700',
        fontSize: normalize(16),
        lineHeight: normalize(24),
        color: myColors.neutral30,
    },
    fieldFirst: { marginTop: normalize(8) },
    field: { marginTop: normalize(16) },
    fieldTight: { marginTop: normalize(8) },
    row: { flexDirection: 'row', gap: normalize(16) },
    half: { flex: 1 },

    statusBox: {
        gap: normalize(2),
        paddingHorizontal: normalize(12),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
        borderWidth: 1,
        borderColor: myColors.neutral90,
    },
    unpairedBox: { backgroundColor: myColors.white },
    pairedBox: { backgroundColor: myColors.success99 },
    statusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(4) },

    passwordSetup: { gap: normalize(16) },
    passwordForm: { gap: normalize(8) },
    passwordField: { gap: normalize(4) },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(8),
        height: normalize(48),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
        backgroundColor: myColors.primary,
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(6),
        height: normalize(40),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
    },
    inviteBtn: { backgroundColor: '#EDEDFF' },
    revokeBtn: { backgroundColor: myColors.error95 },
    graduateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(8),
        height: normalize(48),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
        backgroundColor: myColors.primary99,
        marginTop: normalize(8),
    },

    warningBox: {
        gap: normalize(2),
        paddingTop: normalize(8),
        paddingBottom: normalize(16),
        paddingHorizontal: normalize(12),
        borderRadius: normalize(4),
        backgroundColor: myColors.error95,
    },
    warningIconBox: {
        width: normalize(24),
        height: normalize(24),
        alignItems: 'center',
        justifyContent: 'center',
    },
    removeBtn: {
        alignSelf: 'flex-start',
        alignItems: 'center',
        justifyContent: 'center',
        height: normalize(40),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        borderRadius: normalize(4),
        backgroundColor: myColors.error,
    },

    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: normalize(16),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(10),
        borderTopWidth: 1,
        borderTopColor: myColors.neutral90,
        backgroundColor: myColors.white,
    },
    cancelBtn: { height: normalize(48), justifyContent: 'center' },
})
