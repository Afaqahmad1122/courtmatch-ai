import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import font from '../constants/font.style';
import ProgramPlaceholder from '../assets/icons/svg/ProgramPlaceholder';
import {getSportPlaceholder} from '../constants/sportPlaceholders';

interface Props {
  sportId?: number | string | null;
}

const SportPlaceholder: React.FC<Props> = ({sportId}) => {
  const {t} = useTranslation();
  const config = getSportPlaceholder(sportId);

  if (!config) {
    return (
      <View style={[StyleSheet.absoluteFill, styles.container, styles.fallbackBg]}>
        <ProgramPlaceholder width={48} height={48} color={'#c1c1c1'} />
      </View>
    );
  }

  const {Icon, iconWidth, iconHeight, rotateDeg, bgColor, textColor, titleKey} = config;

  return (
    <View style={[StyleSheet.absoluteFill, styles.container, {backgroundColor: bgColor}]}>
      <View style={rotateDeg ? {transform: [{rotate: `${rotateDeg}deg`}]} : undefined}>
        <Icon width={iconWidth} height={iconHeight} />
      </View>
      <Text style={[styles.label, {color: textColor}]}>{t(titleKey)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fallbackBg: {
    backgroundColor: '#EAEAEB',
  },
  label: {
    fontFamily: font[700],
    fontSize: 16,
    lineHeight: 24,
  },
});

export default React.memo(SportPlaceholder);
