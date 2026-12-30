import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusEffect } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { getFamilyRequestsAction, resolveFamilyRequestAction } from '../services/V1/actions'

const REQUESTS_POLL_MS = 20000

type FamilyRequest = Awaited<ReturnType<typeof getFamilyRequestsAction>>[number]

const requestSubject = (r: FamilyRequest) =>
    r.type === 'chat' && r.direction === 'inbound'
        ? r.targetName || 'A member'
        : r.memberName || 'A family member'

const requestText = (r: FamilyRequest) => {
    if (r.type === 'chat' && r.direction === 'inbound') {
        return `wants to chat with ${r.memberName || 'a family member'}.`
    }
    return r.type === 'chat'
        ? `wants to chat with ${r.targetName || 'a member'}.`
        : `wants to make a purchase of $${Number(r.amount).toFixed(2)}.`
}

const FamilyRequestsBanner = ({ enabled }: { enabled: boolean }) => {
    const { t } = useTranslation()
    const [requests, setRequests] = useState<FamilyRequest[]>([])

    const loadRequests = useCallback(() => {
        getFamilyRequestsAction()
            .then(setRequests)
            .catch(() => setRequests([]))
    }, [])

    useFocusEffect(
        useCallback(() => {
            if (!enabled) return
            loadRequests()
            const timer = setInterval(loadRequests, REQUESTS_POLL_MS)
            return () => clearInterval(timer)
        }, [enabled, loadRequests]),
    )

    const resolveRequest = async (id: string, approve: boolean) => {
        try {
            await resolveFamilyRequestAction(id, approve)
            loadRequests()
        } catch (err: any) {
            const message = err?.message
            Toast.show({
                type: 'error',
                text2: typeof message === 'string' && message ? message : 'Unable to update the request.',
            })
        }
    }

    if (!enabled || requests.length === 0) return null

    return (
        <View style={styles.requestList}>
            {requests.map(r => (
                <View key={r.id} style={styles.requestCard}>
                    <Text style={styles.requestText}>
                        <Text style={styles.requestName}>{requestSubject(r)}</Text>
                        {` ${requestText(r)}`}
                    </Text>
                    <View style={styles.requestActions}>
                        <Pressable style={styles.requestDecline} onPress={() => resolveRequest(r.id, false)}>
                            <Text style={styles.requestDeclineText}>{t('decline') || 'Decline'}</Text>
                        </Pressable>
                        <Pressable style={styles.requestApprove} onPress={() => resolveRequest(r.id, true)}>
                            <Text style={styles.requestApproveText}>Approve</Text>
                        </Pressable>
                    </View>
                </View>
            ))}
        </View>
    )
}

export default FamilyRequestsBanner

const styles = StyleSheet.create({
    requestList: { paddingHorizontal: normalize(16), paddingTop: normalize(12), gap: normalize(8) },
    requestCard: {
        gap: normalize(10),
        padding: normalize(12),
        borderRadius: normalize(8),
        borderWidth: 1,
        borderColor: '#FFE0B2',
        backgroundColor: '#FFF7EA',
    },
    requestText: { fontSize: normalize(14), color: myColors.neutral30 },
    requestName: { fontWeight: '700' },
    requestActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: normalize(8) },
    requestDecline: {
        paddingVertical: normalize(8),
        paddingHorizontal: normalize(14),
        borderRadius: normalize(6),
        borderWidth: 1,
        borderColor: myColors.neutral90,
        backgroundColor: myColors.white,
    },
    requestDeclineText: { fontSize: normalize(14), color: myColors.neutral30 },
    requestApprove: {
        paddingVertical: normalize(8),
        paddingHorizontal: normalize(14),
        borderRadius: normalize(6),
        backgroundColor: myColors.primary,
    },
    requestApproveText: { fontSize: normalize(14), fontWeight: '600', color: myColors.white },
})
