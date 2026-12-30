import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import font from '../constants/font.style';
import ProfilePlaceholder from './ProfilePlaceholder';
import {getAvatarColor, getInitials} from '../utils/avatarInitials';

interface Props {
  userId?: string | number | null;
  firstName?: string | null;
  lastName?: string | null;
  size: number;
}

const InitialsAvatar: React.FC<Props> = ({userId, firstName, lastName, size}) => {
  const initials = getInitials(firstName, lastName);
  if (!initials) {
    return <ProfilePlaceholder width={size} height={size} />;
  }
  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: getAvatarColor(userId),
        },
      ]}>
      <Text style={[styles.text, {fontSize: Math.round(size * 0.38)}]} allowFontScaling={false}>
        {initials}
      </Text>
    </View>
  );
};

export default React.memo(InitialsAvatar);

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#fff',
    fontFamily: font[600],
    includeFontPadding: false,
  },
});
