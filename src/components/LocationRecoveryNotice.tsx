import React, {memo, useEffect} from 'react';
import {AppState, Linking, StyleSheet, Text, View} from 'react-native';
import {Pressable} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {LocationStatus, refreshLocation} from '../utils/locationStatus';

const LocationRecoveryNotice = ({status}: {status?: LocationStatus}) => {
  const {t} = useTranslation();
  const isDenied = status === 'denied';

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') refreshLocation();
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.message}>
        {isDenied
          ? t('location_permission_denied_message')
          : t('location_unavailable_message')}
      </Text>
      {isDenied ? (
        <View style={styles.actions}>
          <Pressable hitSlop={8} onPress={() => Linking.openSettings()}>
            <Text style={styles.action}>{t('open_settings')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

export default memo(LocationRecoveryNotice);

const styles = StyleSheet.create({
  container: {
    backgroundColor: myColors.warning,
    borderRadius: normalize(4),
    padding: normalize(10),
    marginBottom: normalize(8),
    gap: normalize(6),
  },
  message: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: myColors.warningDark,
  },
  actions: {
    flexDirection: 'row',
    gap: normalize(16),
    alignItems: 'center',
  },
  action: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
  },
});
