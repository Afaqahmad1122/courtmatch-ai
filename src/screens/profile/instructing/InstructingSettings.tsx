import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import MyHeader from '../../../components/MyHeader';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { ScreenProp } from '../../../navigation/types';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { ChevronRightSvg } from '../../../assets/icons';

const InstructingSettings = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const items = [
    {
      id: 'sports',
      name: t('teaching_sports_pricing'),
      link: 'CoachSportsPricing',
    },
    {
      id: 'availability',
      name: t('availability'),
      link: 'CoachAvailability',
    },
  ];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader icon="back" title={t('instructing_settings')} />

      <View style={globalStyles.container}>
        <View style={{ paddingTop: normalize(8) }}>
          {items.map((item, index) => (
            <View key={item.id}>
              <Pressable
                onPress={() => navigation.navigate(item.link as any)}
                style={[
                  globalStyles.rowBetween,
                  { marginVertical: normalize(6), height: normalize(48) },
                ]}>
                <Text style={styles.label}>{item.name}</Text>
                <ChevronRightSvg />
              </Pressable>
              {index < items.length - 1 ? (
                <View style={globalStyles.line} />
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default InstructingSettings;

const styles = StyleSheet.create({
  label: {
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
});
