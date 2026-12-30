import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import Spinner from "../../components/Spinner"
import { myColors } from "../../constants/theme"
import MyHeader from "../../components/MyHeader"
import { useAppSelector } from "../../redux/hooks"
import { normalize } from "../../utils/responsive"
import { ScreenProp } from "../../navigation/types"
import { EmptyBookingSvg } from "../../assets/icons"
import { useGlobalStyles } from "../../constants/golobalStyle"
import { setIsLoading } from "../../redux/actions/generalActions"
import ReserveRentalCard from "../../components/ReserveRentalCard"
import ManageWaitlistModal from "../../components/ManageWaitlistModal"
import WaitlistPreferenceModal from "../../components/WaitlistPreferenceModal"
import { useFocusEffect, useNavigation } from "@react-navigation/native"
import { GetResourcesRentalsType } from "../../services/V1/response"
import { useFacilityPermission } from "../../utils/useFacilityPermission"
import {
    getResourcesRentalsAction,
    getMyResourceWaitlistAction,
    getResourceWaitlistAction,
    joinResourceWaitlistAction,
    leaveResourceWaitlistAction,
    claimResourceWaitlistAction,
    declineResourceWaitlistAction,
    rejoinResourceWaitlistAction,
} from "../../services/V1/actions"
import { View, Text, FlatList, StyleSheet } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import Toast from "react-native-toast-message"


function ReserveRental() {

    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()
    const { clubInfo } = useAppSelector(state => state.clubReducer)
    const { isLoading } = useAppSelector(state => state.generalReducer)
    const { canManageReservation: isAdmin } = useFacilityPermission()

    const [data, setData] = useState<GetResourcesRentalsType[]>()
    const [manageWaitlistResourceId, setManageWaitlistResourceId] = useState<number | null>(null)
   
    const [accurateWaitlistCounts, setAccurateWaitlistCounts] = useState<Map<number, number>>(new Map())

    const [waitlistByResourceId, setWaitlistByResourceId] = useState<Map<number, any>>(new Map())
    const [waitlistLoadingId, setWaitlistLoadingId] = useState<number | null>(null)
    const [waitlistPrefResourceId, setWaitlistPrefResourceId] = useState<number | null>(null)
    const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto')


    useEffect(() => {
        getData()
        fetchMyWaitlist()
    }, [clubInfo])


    const getData = async () => {
        setIsLoading(true)
        if (clubInfo) {
            const res = await getResourcesRentalsAction({ clubId: clubInfo?.id })
            setIsLoading(false)
            if (res) {
                setData(res.data)
                fetchAccurateWaitlistCounts(res.data)
            }
        }
    }

    // Matches ManageWaitlistModal's normalizeRows: a row is "waiting" whenever
    // confirmed !== 1, regardless of claimDeadline - keep both in sync.
    const countPendingWaitlist = (res: any): number => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
        return list.filter((row: any) => row?.confirmed !== 1).length
    }

    const fetchAccurateWaitlistCounts = async (resources?: GetResourcesRentalsType[]) => {
        if (!isAdmin || !resources?.length) return
        const entries = await Promise.all(resources.map(async (r) => {
            try {
                const res = await getResourceWaitlistAction(r.id)
                return [r.id, countPendingWaitlist(res)] as const
            } catch (e: any) {
                if (e?.code === 'ERR_CANCELED' || e?.message === 'canceled') return null
                return [r.id, r.waitlistCount ?? 0] as const
            }
        }))
        setAccurateWaitlistCounts(prev => {
            const next = new Map(prev)
            entries.forEach(entry => { if (entry) next.set(entry[0], entry[1]) })
            return next
        })
    }

    useFocusEffect(
        useCallback(() => {
            if (!isAdmin || !data?.length) return
            const interval = setInterval(() => fetchAccurateWaitlistCounts(data), 30000)
            return () => clearInterval(interval)
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [isAdmin, data]),
    )

    const fetchMyWaitlist = async () => {
        try {
            const res = await getMyResourceWaitlistAction()
            const list = Array.isArray(res) ? res : res?.data ?? []
            const map = new Map<number, any>()
            list.forEach((w: any) => {
                const resourceId = w?.resourceId ?? w?.resource?.id
                if (resourceId != null) map.set(resourceId, w)
            })
            setWaitlistByResourceId(map)
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
        }
    }

    // Also used to rejoin after an expired claim window - same POST, just re-adds them.
    const joinWaitlist = async (resourceId: number, autoBook: boolean) => {
        setWaitlistLoadingId(resourceId)
        try {
            const res = await joinResourceWaitlistAction({ resourceId, autoBook })
            setWaitlistByResourceId(prev => {
                const next = new Map(prev)
                next.set(resourceId, res && typeof res === 'object' ? res : { resourceId, status: 'waiting', autoBook })
                return next
            })
            Toast.show({ type: 'success', text2: t('joined_the_waitlist') })
            return true
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
            return false
        } finally {
            setWaitlistLoadingId(null)
        }
    }

    // Opens the preference sheet first - the actual join only fires once, on
    // Save, with whichever preference (auto-book vs notify) was picked there.
    const onJoinWaitlist = (resourceId: number) => {
        setWaitlistPreference('auto')
        setWaitlistPrefResourceId(resourceId)
    }

    const saveWaitlistPreference = async () => {
        if (waitlistPrefResourceId == null) return
        const ok = await joinWaitlist(waitlistPrefResourceId, waitlistPreference === 'auto')
        if (ok) setWaitlistPrefResourceId(null)
    }

    const onLeaveWaitlist = async (resourceId: number) => {
        setWaitlistLoadingId(resourceId)
        try {
            await leaveResourceWaitlistAction(resourceId)
            setWaitlistByResourceId(prev => {
                const next = new Map(prev)
                next.delete(resourceId)
                return next
            })
            Toast.show({ type: 'success', text2: t('left_waitlist') })
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
        } finally {
            setWaitlistLoadingId(null)
        }
    }

    const onRejoinWaitlist = async (resourceId: number) => {
        setWaitlistLoadingId(resourceId)
        try {
            const res = await rejoinResourceWaitlistAction(resourceId)
            setWaitlistByResourceId(prev => {
                const next = new Map(prev)
                next.set(resourceId, res && typeof res === 'object' ? res : { resourceId, status: 'waiting' })
                return next
            })
            Toast.show({ type: 'success', text2: t('joined_the_waitlist') })
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
        } finally {
            setWaitlistLoadingId(null)
        }
    }

    const onClaimWaitlist = async (resourceId: number) => {
        setWaitlistLoadingId(resourceId)
        try {
            await claimResourceWaitlistAction(resourceId)
            Toast.show({ type: 'success', text2: t('spot_claimed') || 'Spot claimed!' })
            await Promise.all([getData(), fetchMyWaitlist()])
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
        } finally {
            setWaitlistLoadingId(null)
        }
    }

    const onDeclineWaitlist = async (resourceId: number) => {
        setWaitlistLoadingId(resourceId)
        try {
            await declineResourceWaitlistAction(resourceId)
            setWaitlistByResourceId(prev => {
                const next = new Map(prev)
                next.delete(resourceId)
                return next
            })
            Toast.show({ type: 'success', text2: t('offer_declined') || 'Offer declined' })
        } catch (e: any) {
            Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error') })
        } finally {
            setWaitlistLoadingId(null)
        }
    }


    return (
        <SafeAreaView style={[globalStyles.safeArea, styles.screen]}>

            <MyHeader
                title={t('reserve_rental')}
                icon="cross"
                containerStyle={styles.header}
            />

            <View style={styles.content}>

                <View style={styles.flatListContainer}>

                    {!isLoading ?
                        <FlatList
                            data={data}
                            style={styles.flatListStyle}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{
                                paddingTop: normalize(16),
                                paddingBottom: normalize(70),
                                backgroundColor: myColors.lightGray,
                            }}
                            renderItem={({ item }) => {
                                const waitlistEntry = waitlistByResourceId.get(item.id)
                                const isWaitlistExpired = waitlistEntry?.status === 'expired'
                                const waitlistStatus = (waitlistEntry?.confirmed === 1 || waitlistEntry?.status === 'confirmed')
                                    ? 'confirmed'
                                    : (waitlistEntry?.status === 'selected' || waitlistEntry?.status === 'pending_claim')
                                        ? 'selected'
                                        : 'waiting'
                                const claimDeadline = waitlistEntry?.claimDeadline ?? waitlistEntry?.claimExpiresAt ?? null
                                const accurateCount = accurateWaitlistCounts.get(item.id)
                                return (
                                    <ReserveRentalCard
                                        data={accurateCount != null ? { ...item, waitlistCount: accurateCount } : item}
                                        onPress={() => navigation.navigate('ReserveRentalDetail', { item: item })}
                                        isOnWaitlist={!!waitlistEntry && !isWaitlistExpired}
                                        isWaitlistExpired={isWaitlistExpired}
                                        waitlistStatus={waitlistStatus}
                                        claimDeadline={claimDeadline}
                                        isWaitlistLoading={waitlistLoadingId === item.id}
                                        onJoinWaitlist={() => onJoinWaitlist(item.id)}
                                        onLeaveWaitlist={() => onLeaveWaitlist(item.id)}
                                        onRejoinWaitlist={() => onRejoinWaitlist(item.id)}
                                        onClaimWaitlist={() => onClaimWaitlist(item.id)}
                                        onDeclineWaitlist={() => onDeclineWaitlist(item.id)}
                                        isAdmin={isAdmin}
                                        onManageWaitlist={() => setManageWaitlistResourceId(item.id)}
                                        isReservedByMe={item.isReservedByMe}
                                    />
                                )
                            }}
                            ListEmptyComponent={() => {
                                return (
                                    <View style={globalStyles.emptyContainer}>
                                        <EmptyBookingSvg />
                                        <Text style={globalStyles.emptyTxt}>{t('booking_empty_text')}</Text>
                                    </View>
                                )
                            }}
                        /> :
                        <Spinner color={myColors.primary} />
                    }

                </View>

            </View>

            <ManageWaitlistModal
                visible={manageWaitlistResourceId != null}
                resourceId={manageWaitlistResourceId ?? undefined}
                onClose={() => {
                    setManageWaitlistResourceId(null)
                    fetchAccurateWaitlistCounts(data)
                }}
                onChanged={getData}
            />

            <WaitlistPreferenceModal
                visible={waitlistPrefResourceId != null}
                itemName={data?.find(d => d.id === waitlistPrefResourceId)?.name}
                preference={waitlistPreference}
                onChangePreference={setWaitlistPreference}
                isSaving={waitlistLoadingId === waitlistPrefResourceId}
                onCancel={() => setWaitlistPrefResourceId(null)}
                onSave={saveWaitlistPreference}
            />

        </SafeAreaView>
    );
}


const styles = StyleSheet.create({
    screen: {
        backgroundColor: myColors.white,
    },
    header: {
        backgroundColor: myColors.white,
    },
    content: {
        flex: 1,
        backgroundColor: myColors.lightGray,
    },
    flatListContainer: {
        flex: 1,
        backgroundColor: myColors.lightGray,
    },
    flatListStyle: {
        flex: 1,
    },
})

export default ReserveRental
