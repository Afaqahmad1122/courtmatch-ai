import React from 'react'
import moment from 'moment'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { StyleSheet, Text, View } from 'react-native'
import { getPaymentStatus } from '../utils/functions'
import { useGlobalStyles } from '../constants/golobalStyle'
import { GetPaymentResType } from '../services/V1/response'


type PaymentItem = GetPaymentResType['data'][0]

interface Props {
    item: PaymentItem
}

const TIME_FORMAT = 'MMM D, HH:mm'

const getClubName = (item: PaymentItem) =>
    item.reservation?.resource?.facility?.name ||
    item.event?.facility?.name ||
    item.membership?.facilityMembership?.facility?.name ||
    item.userPass?.facility?.name ||
    '-'

const getCategory = (item: PaymentItem) => {
    if (item.userPassId) return 'Guest Passes'
    if (item.reservation) return item.reservation.resource?.name || '-'
    if (item.event) {
        switch (item.event.eventCategoryId) {
            case 4: return 'Program'
            case 6: return item.event.leagueType === 'tournament' ? 'Tournament' : 'League'
            case 7: return 'Match'
            default: return 'Event'
        }
    }
    return item.userMembership?.description || item.description || '-'
}

const getDetails = (item: PaymentItem) => {
    if (item.reservation?.startTime) {
        const start = moment(item.reservation.startTime)
        const end = item.reservation.endTime ? ' - ' + moment(item.reservation.endTime).format('HH:mm') : ''
        return start.format(TIME_FORMAT) + end
    }
    if (item.event?.startDateString) return moment(item.event.startDateString).format(TIME_FORMAT)
    if (item.userPassId) return `Quantity: ${item.userPass?.count ?? '-'}`
    return item.membership || item.userMembership ? 'Membership' : 'Subscription'
}

const BillingCard: React.FC<Props> = ({ item }) => {

    const globalStyles = useGlobalStyles()
    const { label, bgColor, textColor } = getPaymentStatus(item)
    const amount = Number(item.amount) || 0



    return (
        <View style={{ paddingVertical: normalize(9), gap: normalize(8) }}>

            <View style={globalStyles.rowBetween}>

                <Text style={styles.date}>{moment(item.createdAt).format('MMM DD, HH:mm')}</Text>

                <View style={[styles.statusContainer, { backgroundColor: bgColor }]}>
                    <Text style={[styles.statusText, { color: textColor }]}>{label}</Text>
                </View>

            </View>

            <View style={globalStyles.rowBetween}>
                <Text style={styles.for}>{getClubName(item)}</Text>
                <Text style={styles.text}>{amount > 0 ? `$${amount.toFixed(2)}` : 'Free'}</Text>
            </View>

            {Number(item.refundedAmount) > 0 && (
                <Text style={styles.refunded}>${Number(item.refundedAmount).toFixed(2)} refunded</Text>
            )}

            <Text style={styles.line}>Category: {getCategory(item)}</Text>

            <Text style={styles.line}>Details: {getDetails(item)}</Text>

            <Text style={styles.line}>ID: {item.id}</Text>
        </View>
    )
}

export default React.memo(BillingCard)

const styles = StyleSheet.create({
    date: {
        fontFamily: font[700],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral40,
    },
    statusContainer: {
        padding: normalize(8),
        borderRadius: normalize(4)
    },
    statusText: {
        fontFamily: font[400],
        fontSize: normalize(12)
    },
    for: {
        flex: 4,
        fontFamily: font[400],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral40,
    },
    line: {
        fontFamily: font[400],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral40,
    },
    refunded: {
        fontFamily: font[400],
        fontSize: normalize(12),
        color: myColors.darkAliceBlue,
    },
    text: {
        flex: 1,
        textAlign: 'right',
        fontFamily: font[600],
        fontSize: normalize(14),
        color: myColors.neutral40,
    },
})