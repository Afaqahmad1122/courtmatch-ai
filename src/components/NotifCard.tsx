import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { StyleSheet, Text, View } from 'react-native'
import { useLanguageStyles } from '../constants/golobalStyle'
import { ActiveBellSvg, InActiveBellSvg } from '../assets/icons'


interface Props {
    item: any,
    index: number,

}

const NotifCard: React.FC<Props> = ({ item, index }) => {

    const langStyle = useLanguageStyles()

    return (
        <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>

            <View style={[styles.iconCon, {
                backgroundColor: item.isRead ? myColors.lightGray : myColors.primary99
            }]}>
                {item.isRead ? <InActiveBellSvg /> : <ActiveBellSvg />}
            </View>

            <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: item.isRead ? myColors.neutral : myColors.neutral40 }]}>
                    {item.title}
                </Text>

                <Text style={styles.subTitle}>
                    {item.desc}
                </Text>

                <Text style={styles.date}>
                    {item.date}
                </Text>
            </View>

        </View>
    )
}

export default NotifCard

const styles = StyleSheet.create({
    row: {
        gap: normalize(16),
        marginVertical: normalize(14),
        justifyContent: 'flex-start',
    },
    iconCon: {
        width: normalize(28),
        alignItems: 'center',
        height: normalize(28),
        justifyContent: 'center',
        borderRadius: normalize(8),
    },
    title: {
        fontFamily: font[600],
        fontSize: normalize(13),
        color: myColors.neutral40,
    },
    subTitle: {
        fontFamily: font[400],
        fontSize: normalize(13.5),
        color: myColors.neutral40,
    },
    date: {
        fontFamily: font[600],
        fontSize: normalize(12),
        color: myColors.neutral60,
    }
})