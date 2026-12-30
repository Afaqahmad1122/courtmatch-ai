import React from 'react';
import { useTranslation } from 'react-i18next';
import MyHeader from '../../../components/MyHeader';
import { normalize } from '../../../utils/responsive';
import { ScreenProp } from '../../../navigation/types';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRightSvg, ClockLinearSvg, InstructingSvg, NotificationsSvg } from '../../../assets/icons';
import { myColors } from '../../../constants/theme';

const AdminSettings = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const settingsItems = [
    {
      id: 'notification',
      svg: <NotificationsSvg fill="none" stroke={myColors.neutral40} />,
      name: t('notif_setting'),
      link: 'AdminNotificationSettings',
    },
    {
      id: 'instructorNotification',
      svg: <InstructingSvg fill="none" stroke={myColors.neutral40} />,
      name: t('instructor_notif_setting') || 'Instructor settings',
      link: 'InstructorSettings',
    },
    {
      id: 'refundTracking',
      svg: <ClockLinearSvg width={normalize(24)} height={normalize(24)} color={myColors.neutral40} />,
      name: t('refund_tracking') || 'Refund Tracking',
      link: 'ReservationRefundTracking',
    },
  ];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('settings') || 'Settings'} icon="back" />

      <View style={{ flex: 1, marginHorizontal: normalize(16) }}>
        <FlatList
          data={settingsItems}
          showsVerticalScrollIndicator={false}
          keyExtractor={item => item.id}
          ItemSeparatorComponent={() => <View style={globalStyles.line} />}
          renderItem={({ item }) => (
            <Pressable
              // @ts-ignore
              onPress={() => navigation.navigate(item.link)}
              style={[
                globalStyles.rowBetween,
                { marginVertical: normalize(6), height: normalize(48) },
              ]}>
              <View style={styles.row}>
                {item.svg}
                <Text style={styles.regTxt}>{item.name}</Text>
              </View>
              <ChevronRightSvg />
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  );
};

export default AdminSettings;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  regTxt: {
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
});
