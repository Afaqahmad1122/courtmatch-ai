import React, {ReactNode} from 'react';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {
  StyleSheet,
  Pressable,
  Text,
  View,
  GestureResponderEvent,
} from 'react-native';

interface HeaderRightProps {
  title: string;
  icon: ReactNode;
  iconRight: ReactNode;
  onPress: (event: GestureResponderEvent) => void;
  textStyle: any;
  style: any;
}

const HeaderRight: React.FC<HeaderRightProps> = ({
  title,
  icon,
  iconRight,
  onPress,
  textStyle,
  style,
}) => {
  return (
    <Pressable style={[styles.container, style]} onPress={onPress}>
      {icon && <View style={{marginStart: normalize(16)}}>{icon}</View>}
      {title && (
        <Text numberOfLines={1} style={[styles.title, textStyle]}>
          {title}
        </Text>
      )}
      {iconRight && <View style={{marginEnd: normalize(16)}}>{iconRight}</View>}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 5,
    flexDirection: 'row',
    alignItems: 'center',
    marginEnd: normalize(16),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
  },
  title: {
    fontFamily: font[700],
    marginEnd: normalize(8),
    color: myColors.primary,
  },
});

export default HeaderRight;
