import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';

interface Props {
  eventName: string;
  isDismissing?: boolean;
  isRejoining?: boolean;
  offset?: number;
  onDismiss: () => void;
  onRejoin: () => void;
}

const WaitlistExpiredBanner: React.FC<Props> = ({
  eventName,
  isDismissing,
  isRejoining,
  offset = 0,
  onDismiss,
  onRejoin,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const busy = isDismissing || isRejoining;

  return (
    <View style={[styles.container, { top: insets.top + normalize(8) + offset }]}>
      <View style={styles.iconWrapper}>
        <WaitlistIcon width={18} height={18} color={myColors.neutral40} />
      </View>
      <View style={styles.textWrapper}>
        <Text style={styles.title} numberOfLines={1}>
          {t('waitlist_spot_expired') || 'Your waitlist offer expired'}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {eventName}
        </Text>
      </View>
      <Pressable
        style={styles.dismissBtn}
        onPress={onDismiss}
        disabled={busy}
        hitSlop={8}>
        {isDismissing ? (
          <ActivityIndicator size="small" color={myColors.neutral40} />
        ) : (
          <Text style={styles.dismissBtnTxt}>{t('dismiss') || 'Dismiss'}</Text>
        )}
      </Pressable>
      <Pressable
        style={styles.rejoinBtn}
        onPress={onRejoin}
        disabled={busy}
        hitSlop={8}>
        {isRejoining ? (
          <ActivityIndicator size="small" color={myColors.white} />
        ) : (
          <Text style={styles.rejoinBtnTxt}>
            {t('rejoin_waitlist') || 'Rejoin Waitlist'}
          </Text>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: normalize(12),
    right: normalize(12),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    zIndex: 999,
    elevation: 8,
  },
  iconWrapper: {
    width: normalize(30),
    height: normalize(30),
    borderRadius: normalize(15),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrapper: {
    flex: 1,
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  subtitle: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  dismissBtn: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(6),
  },
  dismissBtnTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  rejoinBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(6),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
  },
  rejoinBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.white,
  },
});

export default WaitlistExpiredBanner;
