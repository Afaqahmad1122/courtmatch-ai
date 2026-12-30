import React from 'react';
import {Text} from 'react-native';
import font from '../constants/font.style';

interface TitleTextType {
  children?: any | string;
  style?: any;
  color?: string;
  weight?: number;
  bold?: number;
  medium?: boolean;
  size?: number;
  numberOfLines?: number;
  lh?: number;
}

const TitleText = ({
  children,
  style,
  color = '#002a32',
  weight = 400,
  bold = 1,
  medium = false,
  size = 13.5,
  numberOfLines = 1,
  lh = 22,
}: TitleTextType) => {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontSize: size,
          color: color,
          lineHeight: lh,
          fontFamily: font[weight],
          fontWeight: weight,
        },
        style,
      ]}>
      {children}
    </Text>
  );
};

export default TitleText;
