import React from 'react';
import Spinner from './Spinner';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  GestureResponderEvent,
  StyleProp,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';

interface Props {
  title: string;
  disabled?: boolean;
  isLoading?: boolean;
  activeOpacity?: number;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  loadingColor?: any;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  onPress?: (event: GestureResponderEvent) => void;
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 4,
    alignItems: 'center',
    height: normalize(48),
    justifyContent: 'center',
    marginVertical: normalize(10),
  },
  title: {
    color: myColors.white,
    fontFamily: font[700],
    justifyContent: 'center',
  },
});

const Button: React.FC<Props> = props => {
  return (
    <TouchableOpacity
      onPress={props.onPress}
      activeOpacity={props.activeOpacity}
      disabled={props.isLoading || props.disabled}
      style={[
        styles.container,
        {
          backgroundColor: props.disabled
            ? myColors.neutral90
            : myColors.primary,
        },
        props.style,
        {flexDirection:'row',gap:4}
      ]}>
      {props.isLoading ? (
        <ActivityIndicator color={props.loadingColor ?? '#fff'} />
      ) : null}
      <Text
        numberOfLines={props.numberOfLines}
        adjustsFontSizeToFit={props.adjustsFontSizeToFit}
        minimumFontScale={props.adjustsFontSizeToFit ? 0.8 : undefined}
        style={[
          styles.title,
          {color: props.disabled ? myColors.neutral80 : myColors.white},
          props.textStyle,
        ]}>
        {props.title}
      </Text>
    </TouchableOpacity>
  );
};

export default Button;
