import React, { ReactNode, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, GestureResponderEvent } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  interpolate,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';

export interface CreateOption {
  key: string;
  label: string;
  icon?: ReactNode;
  onPress: () => void;
}

interface Props {
  options: CreateOption[];
  onPressSingleAction?: () => void;
}

const TIMING = { duration: 200, easing: Easing.out(Easing.ease) } as const;
const STAGGER = 60;

/**
 * Floating "+" button that expands into a staggered column of creation options,
 * matching the home screen FAB (rotating +, dimmed backdrop, rising pills).
 * Renders nothing when no options are available.
 */
const ActionRow = ({
  option,
  progress,
  expanded,
  delay,
  onPick,
}: {
  option: CreateOption;
  progress: SharedValue<number>;
  expanded: boolean;
  delay: number;
  onPick: (o: CreateOption) => void;
}) => {
  const style = useAnimatedStyle(() => ({
    opacity: withDelay(delay, withTiming(progress.value, TIMING)),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [16, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.85, 1]) },
    ],
  }));
  return (
    <Animated.View
      style={[styles.actionRow, style]}
      pointerEvents={expanded ? 'auto' : 'none'}>
      <Pressable style={styles.actionPress} onPress={() => onPick(option)}>
        {option.icon ? (
          <View style={styles.actionIcon}>{option.icon}</View>
        ) : null}
        <Text style={styles.actionLabel}>{option.label}</Text>
      </Pressable>
    </Animated.View>
  );
};

const CreateEventFab: React.FC<Props> = ({ onPressSingleAction, options }) => {
  const navigation = useNavigation();
  const progress = useSharedValue(0); // 0 = collapsed, 1 = expanded
  const [expanded, setExpanded] = useState(false);



  const open = () => {
    if (onPressSingleAction) {
      onPressSingleAction()
      return
    }
    progress.value = withTiming(1, TIMING);
    setExpanded(true);
  };
  const close = () => {
    progress.value = withTiming(0, TIMING);
    setExpanded(false);
  };

  useEffect(() => navigation.addListener('focus', close), [navigation]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.45]),
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.value, [0, 1], [0, 45])}deg` }],
  }));

  if (!options.length) return null;

  const handleMain = (_e: GestureResponderEvent) => {
    if (options.length === 1) {
      options[0].onPress();
      return;
    }
    expanded ? close() : open();
  };

  const onPick = (o: CreateOption) => {
    close();
    o.onPress();
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop — tapping it closes the menu */}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
        pointerEvents={expanded ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      {/* FAB group — stacked column, bottom-right (matches home FAB position) */}
      <View style={styles.fabGroup} pointerEvents="box-none">
        {options.map((opt, i) => (
          <ActionRow
            key={opt.key}
            option={opt}
            progress={progress}
            expanded={expanded}
            // Bottom-most option (closest to the +) animates first.
            delay={(options.length - 1 - i) * STAGGER}
            onPick={onPick}
          />
        ))}

        <Pressable onPress={handleMain} style={[styles.mainButton, styles.shadow]}>
          <Animated.Text style={[styles.mainIcon, iconStyle]}>+</Animated.Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: { backgroundColor: '#40435B' },
  fabGroup: {
    position: 'absolute',
    end: normalize(16),
    bottom: normalize(16),
    alignItems: 'flex-end',
    gap: normalize(8),
  },
  actionRow: {
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
  },
  actionPress: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(14),
    minHeight: normalize(40),
    width: normalize(120),
  },
  actionIcon: {
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    color: myColors.white,
    fontFamily: font[500],
    fontSize: 13,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  mainButton: {
    borderRadius: 4,
    width: normalize(52),
    height: normalize(52),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  mainIcon: { fontSize: 24, color: myColors.white, lineHeight: 28 },
  shadow: {
    shadowRadius: 8,
    shadowOpacity: 0.15,
    shadowColor: '#40435B',
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});

export default CreateEventFab;
