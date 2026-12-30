import React, { ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View, Pressable, GestureResponderEvent, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { BoldCourtSvg, RentalSvg } from '../assets/icons';

export interface FabBtnProps {
  onPressCourt: (event: GestureResponderEvent) => void;
  onPressRental: (event: GestureResponderEvent) => void;
  onPressSingleAction?: () => void;
  CourtIcon?: ReactNode;
  CourtName?: string;
  RentalIcon?: ReactNode;
  RentalName?: string;
}

const TIMING = { duration: 200, easing: Easing.out(Easing.ease) } as const;
const STAGGER = 60;

const FabBtn: React.FC<FabBtnProps> = ({
  onPressCourt,
  onPressRental,
  onPressSingleAction,
  CourtIcon,
  CourtName,
  RentalIcon,
  RentalName,
}) => {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const progress = useSharedValue(0); // 0 = collapsed, 1 = expanded
  const [expanded, setExpanded] = useState(false);

  const open = () => {
    progress.value = withTiming(1, TIMING);
    setExpanded(true);
  };

  const close = () => {
    progress.value = withTiming(0, TIMING);
    setExpanded(false);
  };

  const handlePress = () => {
    if (onPressSingleAction) return onPressSingleAction();
    expanded ? close() : open();
  };

  useEffect(() => navigation.addListener('focus', close), [navigation]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.45]),
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.value, [0, 1], [0, 45])}deg` }],
  }));

  // Rental sits closest to the main button (animates first)
  const rentalStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [16, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.85, 1]) },
    ],
  }));

  // Court sits above rental (animates with stagger)
  const courtStyle = useAnimatedStyle(() => ({
    opacity: withDelay(STAGGER, withTiming(progress.value, TIMING)),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [16, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.85, 1]) },
    ],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop — tapping it closes the menu */}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
        pointerEvents={expanded ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      {/* FAB group — stacked column, bottom-right */}
      <View style={styles.fabGroup} pointerEvents="box-none">
        <Animated.View
          style={[styles.actionRow, courtStyle]}
          pointerEvents={expanded ? 'auto' : 'none'}>
          <Pressable
            style={{ flexDirection: 'row', alignItems: 'center' }}
            onPress={e => { onPressCourt(e); close(); }}>
            <View style={[styles.actionButton]}>
              {CourtIcon ?? <BoldCourtSvg />}
            </View>
            <Text style={styles.actionLabel}>{CourtName ?? t('court')}</Text>
          </Pressable>
        </Animated.View>

        <Animated.View
          style={[styles.actionRow, rentalStyle]}
          pointerEvents={expanded ? 'auto' : 'none'}>
          <Pressable
            style={{ flexDirection: 'row', alignItems: 'center' }}
            onPress={e => { onPressRental(e); close(); }}>
            <View style={[styles.actionButton]}>
              {RentalIcon ?? <RentalSvg />}
            </View>
            <Text style={styles.actionLabel}>{RentalName ?? t('rental')}</Text>
          </Pressable>
        </Animated.View>

        <Pressable onPress={handlePress} style={[styles.mainButton, styles.shadow]}>
          <Animated.Text style={[styles.mainIcon, iconStyle]}>+</Animated.Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: '#40435B',
  },
  fabGroup: {
    position: 'absolute',
    end: normalize(16),
    bottom: normalize(16),
    alignItems: 'flex-end',
    gap: normalize(8),
  },
  actionRow: {
    width: 120,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
  },
  actionLabel: {
    color: myColors.white,
    fontFamily: font[500],
    fontSize: 13,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  actionButton: {
    borderRadius: 4,
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',

  },
  mainButton: {
    borderRadius: 4,
    width: normalize(52),
    height: normalize(52),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  mainIcon: {
    fontSize: 24,
    color: myColors.white,
    lineHeight: 28,
  },
  shadow: {
    shadowRadius: 8,
    shadowOpacity: 0.15,
    shadowColor: '#40435B',
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});

export default FabBtn;
