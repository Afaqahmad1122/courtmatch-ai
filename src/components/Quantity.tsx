import React from 'react'
import componentStyles from './style'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { MinusSvg, PlusSvg } from '../assets/icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useGlobalStyles, useLanguageStyles } from '../constants/golobalStyle'


interface Props {
    count: number;
    capacity: number;
    /** Max quantity per reservation (number). API may return time string "HH:mm" for rentals - we ignore that for count. */
    maxReservation?: number | string | null;
    setCount: React.Dispatch<React.SetStateAction<number>>;
    /** Number of units available to reserve - shown as "N Available" next to the label. */
    available?: number | null;
}

const Quantity: React.FC<Props> = ({ count, setCount, maxReservation, capacity, available }) => {

    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const langStyles = useLanguageStyles()


    const maxReservationNum =
        maxReservation != null ? Number(maxReservation) : Number.NaN;
    const maxCount =
        !Number.isNaN(maxReservationNum) && maxReservationNum > 0
            ? Math.min(maxReservationNum, capacity)
            : capacity;

    const onPressPlus = () => {
        if (count >= capacity) return;
        if (!Number.isNaN(maxReservationNum) && maxReservationNum > 0) {
            setCount((prevCount: number) =>
                prevCount < maxReservationNum ? prevCount + 1 : prevCount,
            );
        } else {
            setCount(count + 1);
        }
    };


    return (
        <View>
            <View style={[globalStyles.rowBetween]}>

                <View style={[styles.labelRow, { flexDirection: langStyles.flexDirection }]}>
                    <Text style={[componentStyles.text14reg40,]}>{t('quantity')}:</Text>
                    {available != null && (
                        <Text style={styles.availableTxt}>{available} {t('available')}</Text>
                    )}
                </View>

                <View style={[styles.container, { flexDirection: langStyles.flexDirection, }]}>

                    <Pressable
                        hitSlop={10}
                        style={styles.icon}
                        onPress={() => setCount(count > 0 ? count - 1 : 0)}
                    >
                        <MinusSvg color={myColors.neutral40} />
                    </Pressable>

                    <Text style={styles.count}>{count}</Text>

                    <Pressable
                        hitSlop={10}
                        style={styles.icon}
                        onPress={onPressPlus}
                    >
                        <PlusSvg color={myColors.neutral40} />
                    </Pressable>

                </View>
            </View>
            {Number.isFinite(maxCount) && count >= maxCount ? (
                <Text style={styles.maxTxt}>{t('max_is', { count: maxCount })}</Text>
            ) : null}
        </View>
    )
}

export default Quantity

const styles = StyleSheet.create({
    labelRow: {
        alignItems: 'center',
        gap: normalize(8),
    },
    availableTxt: {
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors.success30,
    },
    container: {
        alignItems: 'center',
        width: normalize(105),
        borderRadius: normalize(4),
        paddingVertical: normalize(12),
        paddingHorizontal: normalize(4),
        backgroundColor: myColors.neutral95,
    },
    icon: {
        alignItems: 'center',
        width: normalize(24),
        height: normalize(24),
        justifyContent: 'center',
    },
    count: {
        flex: 1,
        textAlign: 'center',
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors.primary,
    },
    maxTxt: {
        textAlign: 'right',
        fontFamily: font[400],
        fontSize: normalize(12),
        color: myColors.error,
        marginTop: normalize(4),
    }
})