import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { ProfilePlaceholderSvg } from '../assets/icons';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { getGuestAvatarPalette, getGuestInitials } from '../screens/checkins/guestUtils';
import { normalize } from '../utils/responsive';

type Props = {
  uri?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

const PersonAvatar = ({ uri, firstName, lastName }: Props) => {
  const first = firstName?.trim();
  const initials = uri ? '' : getGuestInitials(first, lastName?.trim());
  const palette = getGuestAvatarPalette(first);

  return (
    <View
      style={[
        styles.ring,
        initials ? { backgroundColor: palette.bg } : null,
      ]}>
      {uri ? (
        <FastImage source={{ uri }} style={styles.image} />
      ) : initials ? (
        <Text style={[styles.initials, { color: palette.text }]}>{initials}</Text>
      ) : (
        <ProfilePlaceholderSvg />
      )}
    </View>
  );
};

export default memo(PersonAvatar);

const styles = StyleSheet.create({
  ring: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    borderWidth: normalize(4),
    borderColor: myColors.white,
    backgroundColor: myColors.white,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
  },
  initials: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(12),
  },
});
