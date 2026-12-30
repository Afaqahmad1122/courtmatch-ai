import React from 'react'
import { useTranslation } from 'react-i18next'
import MyHeader from '../../components/MyHeader'
import font from '../../constants/font.style'
import { myColors } from '../../constants/theme'
import { normalize } from '../../utils/responsive'
import { useGlobalStyles } from '../../constants/golobalStyle'
import NotifSettingCard from '../../components/NotifSettingCard'
import NotificationSwitch from '../../components/NotificationSwitch'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ActivityIndicator, SectionList, StyleSheet, Text, View } from 'react-native'
import { Template, VISIBLE_CHANNELS, useNotificationSettings } from './useNotificationSettings'

const CHANNEL_COL_WIDTH = normalize(56)

const CHANNEL_LABEL_KEY: Record<typeof VISIBLE_CHANNELS[number], string> = {
    push: 'push_notification',
    email: 'email',
}

const NotificationSetting = () => {

    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const { loading, sections, getRow, isAllOn, isSaving, handleToggle, handleToggleAll } = useNotificationSettings()

    if (loading) {
        return (
            <SafeAreaView style={globalStyles.safeArea}>
                <MyHeader title={t('notif_setting')} icon="back" />
                <View style={styles.loaderContainer}>
                    <ActivityIndicator color={myColors.primary} />
                </View>
            </SafeAreaView>
        )
    }

    return (
        <SafeAreaView style={globalStyles.safeArea} >

            <MyHeader title={t('notif_setting')} icon='back' />

            <View style={styles.topBanner}>
                <Text style={styles.masterLabel}>{t('notifications')}</Text>
                <View style={styles.headerColumnsRow}>
                    {VISIBLE_CHANNELS.map(channel => (
                        <View key={channel} style={styles.channelColumn}>
                            <Text style={styles.channelLabel}>{t(CHANNEL_LABEL_KEY[channel])}</Text>
                            <NotificationSwitch
                                value={isAllOn(channel)}
                                onValueChange={() => handleToggleAll(channel)}
                            />
                        </View>
                    ))}
                </View>
            </View>

            <View style={{ flex: 1, marginHorizontal: normalize(16) }}>

                <SectionList
                    sections={sections}
                    showsVerticalScrollIndicator={false}
                    keyExtractor={item => String(item.id)}
                    stickySectionHeadersEnabled={false}
                    ItemSeparatorComponent={() => <View style={globalStyles.line} />}
                    renderItem={({ item }: { item: Template }) => {
                        const row = getRow(item.id)
                        return (
                            <NotifSettingCard
                                item={item}
                                row={{ push: !!row.push, email: !!row.email }}
                                onToggle={channel => handleToggle(item, channel)}
                                isSaving={channel => isSaving(item.id, channel)}
                            />
                        )
                    }}
                    renderSectionHeader={({ section: { title, id } }) => (
                        <Text style={[styles.sectionTitle, { marginTop: id === sections[0]?.id ? null : normalize(24) }]}>{title}</Text>
                    )}
                />
            </View>
        </SafeAreaView>
    )
}

export default NotificationSetting

const styles = StyleSheet.create({
    loaderContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#F9F9FF',
        marginHorizontal: normalize(16),
        borderRadius: normalize(4),
        marginTop: normalize(16),
        marginBottom: normalize(8),
        paddingVertical: normalize(8),
        paddingHorizontal: normalize(16),
    },
    masterLabel: {
        fontFamily: font[700],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral40,
    },
    headerColumnsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: normalize(8),
    },
    channelColumn: {
        width: CHANNEL_COL_WIDTH,
        alignItems: 'center',
        gap: normalize(2),
    },
    channelLabel: {
        fontFamily: font[600],
        fontSize: normalize(12),
        lineHeight: normalize(16),
        color: myColors.neutral40,
    },
    sectionTitle: {
        fontFamily: font[700],
        fontSize: normalize(16),
        lineHeight: normalize(24),
        color: myColors.neutral30,
        marginBottom: normalize(4),
    },
})
