import React from 'react';
import { useTranslation } from 'react-i18next';
import MyHeader from '../../../components/MyHeader';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, SectionList, StyleSheet, Text, View } from 'react-native';
import NotificationSwitch from '../../../components/NotificationSwitch';
import {
  Channel,
  Template,
  VISIBLE_CHANNELS,
  useAdminNotificationSettings,
} from './useAdminNotificationSettings';

const CHANNEL_LABEL: Record<Channel, string> = { push: 'Push', email: 'Email', sms: 'SMS' };

const SIDE_SPACING = normalize(16);


const CHANNEL_COL_WIDTH = normalize(48);

// Bare push/email switches, no per-switch label — used for each template row.
const ToggleRow = ({
  row,
  onToggle,
  isSaving,
}: {
  row: Partial<Record<Channel, boolean>>;
  onToggle: (channel: Channel) => void;
  isSaving: (channel: Channel) => boolean;
}) => (
  <View style={styles.toggleGroup}>
    {VISIBLE_CHANNELS.map(channel => (
      <View key={channel} style={styles.channelColumn}>
        <NotificationSwitch
          value={!!row[channel]}
          onValueChange={() => onToggle(channel)}
          disabled={isSaving(channel)}
        />
      </View>
    ))}
  </View>
);

const AdminNotificationSettings = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const { loading, sections, getRow, isAllOn, isSaving, handleToggle, handleToggleAll } =
    useAdminNotificationSettings();

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title={t('notif_setting')} icon="back" />
        <View style={styles.loaderContainer}>
          <ActivityIndicator color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('notif_setting')} icon="back" />

      <View style={{ flex: 1 }}>
        <View style={styles.topBanner}>
          <Text style={styles.masterLabel}>Notification</Text>
          <View style={styles.headerColumnsRow}>
            {VISIBLE_CHANNELS.map(channel => (
              <View key={channel} style={styles.channelColumn}>
                <Text style={styles.columnLabel}>{CHANNEL_LABEL[channel]}</Text>
                <NotificationSwitch
                  value={isAllOn(channel)}
                  onValueChange={() => handleToggleAll(channel)}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.listContainer}>
          <SectionList
            sections={sections}
            showsVerticalScrollIndicator={false}
            keyExtractor={item => String(item.id)}
            stickySectionHeadersEnabled={false}
            ItemSeparatorComponent={() => <View style={globalStyles.line} />}
            renderItem={({ item }: { item: Template }) => {
              const row = getRow(item.id);
              return (
                <View style={styles.itemRow}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <ToggleRow
                      row={{ push: !!row.push, email: !!row.email }}
                      onToggle={channel => handleToggle(item, channel)}
                      isSaving={channel => isSaving(item.id, channel)}
                    />
                  </View>
                  <Text style={styles.itemDesc}>{item.desc}</Text>
                </View>
              );
            }}
            renderSectionHeader={({ section: { title, id } }) => (
              <Text
                style={[
                  styles.sectionTitle,
                  { marginTop: id === sections[0]?.id ? normalize(20) : normalize(24) },
                ]}>
                {title}
              </Text>
            )}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default AdminNotificationSettings;

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: normalize(16),
    marginRight: normalize(12),
  },
  columnLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    textAlign: 'center',
  },
  topBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Figma: Neutral/Neutral 99 (#F9F9FF) — kept as the exact spec hex here
    // rather than myColors.neutral99 (#FBFBFF), which is reused elsewhere.
    backgroundColor: '#F9F9FF',
    borderRadius: normalize(4),
    marginTop: normalize(16),
    marginBottom: normalize(16),
    paddingVertical: normalize(8),
    paddingHorizontal: SIDE_SPACING,
  },
  headerColumnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(16),
    marginRight: normalize(12),
  },
  
  channelColumn: {
    width: CHANNEL_COL_WIDTH,
    alignItems: 'center',
    gap: normalize(2),
  },
  masterLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginBottom: normalize(12),
  },
  listContainer: {
    flex: 1,
    marginHorizontal: SIDE_SPACING,
  },
  itemRow: {
    marginBottom: normalize(14),
  },
  itemTitle: {
    flex: 1,
    flexShrink: 1,
    marginRight: normalize(8),
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  itemDesc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(2),
  },
});
