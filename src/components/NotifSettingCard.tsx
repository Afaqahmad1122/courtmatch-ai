import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import NotificationSwitch from './NotificationSwitch'
import { useGlobalStyles } from '../constants/golobalStyle'
import { StyleSheet, Text, View } from 'react-native'
import { Channel } from '../screens/profile/useNotificationSettings'

interface Props {
    item: { id: number; name: string; desc: string },
    row: Partial<Record<Channel, boolean>>,
    onToggle: (channel: Channel) => void,
    isSaving: (channel: Channel) => boolean,
}

const CHANNEL_COL_WIDTH = normalize(56)

const NotifSettingCard: React.FC<Props> = ({ item, row, onToggle, isSaving }) => {

    const globalStyles = useGlobalStyles()

    return (
        <View style={styles.container}>
            <View style={[globalStyles.rowBetween, styles.row]}>
                <Text style={styles.title} numberOfLines={2}>{item?.name}</Text>
                <View style={styles.toggleGroup}>
                    <View style={styles.channelColumn}>
                        <NotificationSwitch
                            value={!!row.push}
                            onValueChange={() => onToggle('push')}
                            disabled={isSaving('push')}
                        />
                    </View>
                    <View style={styles.channelColumn}>
                        <NotificationSwitch
                            value={!!row.email}
                            onValueChange={() => onToggle('email')}
                            disabled={isSaving('email')}
                        />
                    </View>
                </View>
            </View>
            <Text style={styles.sub}>{item?.desc}</Text>
        </View>
    )
}

export default NotifSettingCard

const styles = StyleSheet.create({
    container: {
        marginBottom: normalize(12),
        marginTop: normalize(8),
    },
    row: {
        width: '100%',
    },
    title: {
        flex: 1,
        flexShrink: 1,
        marginRight: normalize(8),
        fontFamily: font[600],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral30,
    },
    toggleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 0,
        gap: normalize(8),
        marginRight: normalize(8),
    },
    channelColumn: {
        width: CHANNEL_COL_WIDTH,
        alignItems: 'center',
    },
    sub: {
        fontFamily: font[400],
        fontSize: normalize(13),
        color: myColors.neutral30,
        lineHeight: normalize(24),
    }
})
