import React from 'react'
import Button from './Button'
import componentStyles from './style'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { ArrowRightSvg } from '../assets/icons'
import { normalize } from '../utils/responsive'
import { lightTheme } from '../constants/theme'
import { StyleSheet, Text, View } from 'react-native'
import { useLanguageStyles } from '../constants/golobalStyle'
import useTaxQuote from '../hooks/useTaxQuote'


interface Props {
    item: any,
    onPress?: () => void,
    disabled?: boolean,
    isLoading?: boolean,
    facilityId?: number,
}


const MembershipCard: React.FC<Props> = ({ item, onPress, disabled, isLoading, facilityId }) => {

    const colors = lightTheme.colors
    const { t } = useTranslation()
    const langStyle = useLanguageStyles()
    const price = Number(item?.pricePerMonth) || 0
    const discountedPrice = item?.discount > 0 ? ((100 - item.discount) * price) / 100 : price
    const { addedTax, includedTax } = useTaxQuote(facilityId, [
        { category: 'memberships', amount: discountedPrice },
    ])

    const facilities = [
        { id: '1', title: `${item?.maxGuest} ${t('guest_passes')}` },
        { id: '2', title: `${item?.maxReservationCount} ${t('court_bookings')}` },
        ...(item?.discount ? [{ id: '3', title: `%${item?.discount} ${t('off')}` }] : []),
        { id: '4', title: `${t('reservation_time_up_to')} ${item?.maxReservationTime}h` },
    ]

    return (
        <View key={item.id} style={[styles.container, { backgroundColor: colors.background }]}>

            <Text style={styles.title}>{item?.name}</Text>

            <Text style={styles.price}>${item?.pricePerMonth}</Text>
            {addedTax > 0 ? (
                <Text style={styles.tax}>{`+ $${addedTax.toFixed(2)} ${t('tax').toLowerCase()}`}</Text>
            ) : includedTax > 0 ? (
                <Text style={styles.tax}>{t('tax_included')}</Text>
            ) : null}

            <View style={{ marginTop: normalize(16) }}>
                {facilities.map((i: any) => {
                    return (
                        <View key={i.id}
                            style={[styles.facility, { flexDirection: langStyle.flexDirection, }]}>
                            <View style={styles.icon}>
                                <ArrowRightSvg />
                            </View>
                            <Text style={componentStyles.text14reg40}>{i.title}</Text>
                        </View>
                    )
                })}
            </View>

            <Button
                onPress={onPress}
                disabled={disabled}
                isLoading={isLoading}
                loadingColor={myColors.primary}
                title={t('get_started')}
                textStyle={{ color: disabled ? myColors.neutral80 : myColors.primary }}
                style={{ height: normalize(40), backgroundColor: colors.background, borderWidth: 1, borderColor: disabled ? myColors.neutral80 : myColors.primary }}
            />
        </View>
    )
}

export default MembershipCard

const styles = StyleSheet.create({
    container: {
        marginBottom: normalize(32),
        paddingVertical: normalize(24),
        paddingHorizontal: normalize(22),
    },
    title: {
        fontFamily: font[700],
        fontSize: normalize(18),
        color: myColors.neutral,
        lineHeight: normalize(24),
    },
    price: {
        color: myColors.green,
        fontFamily: font[700],
        fontSize: normalize(26),
        marginTop: normalize(20),
        lineHeight: normalize(26),
    },
    tax: {
        color: myColors.neutral60,
        fontFamily: font[500],
        fontSize: normalize(12),
        marginTop: normalize(4),
    },
    facility: {
        alignItems: 'center',
        marginBottom: normalize(12),
    },
    icon: {
        width: normalize(24),
        alignItems: 'center',
        height: normalize(24),
        justifyContent: 'center',
    }
})