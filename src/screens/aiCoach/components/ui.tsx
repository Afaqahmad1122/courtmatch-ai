/**
 * Small building blocks shared by the AI Coach screens (cards, pills, text), following the
 * app's style: StyleSheet + normalize(), Inter fonts, myColors tokens.
 */
import React, { ReactNode } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import type { PillColors } from '../aiCoachFormat';

export const Card = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => <View style={[styles.card, style]}>{children}</View>;

export const Title = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}) => (
  <Text style={[styles.title, style]} accessibilityRole="header">
    {children}
  </Text>
);

export const Body = ({
  children,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) => (
  <Text style={[styles.body, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);

export const Small = ({
  children,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) => (
  <Text style={[styles.small, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);

export const Pill = ({
  label,
  colors,
  style,
}: {
  label: string;
  colors: PillColors;
  style?: StyleProp<ViewStyle>;
}) => (
  <View style={[styles.pill, { backgroundColor: colors.bg }, style]}>
    <Text style={[styles.pillText, { color: colors.fg }]} numberOfLines={1}>
      {label}
    </Text>
  </View>
);

/** Tappable text in the primary color (e.g. "Show all"). */
export const LinkText = ({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress: () => void;
  style?: StyleProp<TextStyle>;
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    hitSlop={8}
    style={styles.linkWrap}>
    <Text style={[styles.link, style]}>{label}</Text>
  </Pressable>
);

/** Outlined button used for secondary actions. */
export const OutlineButton = ({
  label,
  onPress,
  disabled,
  style,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityState={{ disabled: !!disabled }}
    style={({ pressed }) => [
      styles.outline,
      pressed && { backgroundColor: myColors.primary99 },
      disabled && { opacity: 0.5 },
      style,
    ]}>
    {icon}
    <Text style={styles.outlineText}>{label}</Text>
  </Pressable>
);

/** Line-chart icon for progress & trends. */
export const TrendIcon = ({
  color = myColors.primary,
  size = normalize(20),
}: {
  color?: string;
  size?: number;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 3v18h18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path
      d="M7 15l4-4 3 3 6-6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * A tappable card that opens another screen: tinted icon, title, one-line hint and a chevron —
 * the same row pattern as the Profile menu, as a card.
 */
export const NavCard = ({
  icon,
  title,
  subtitle,
  onPress,
  style,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
    style={({ pressed }) => [
      styles.card,
      styles.navCard,
      pressed && { backgroundColor: myColors.primary99 },
      style,
    ]}>
    <View style={styles.navIcon}>{icon}</View>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={styles.navTitle} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.small} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    <Text style={styles.navChevron}>›</Text>
  </Pressable>
);

/** Choice chip (radio-like) used for sport, hand and detail pickers. */
export const Choice = ({
  label,
  selected,
  onPress,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="radio"
    accessibilityState={{ selected }}
    style={[styles.choice, selected && styles.choiceOn, style]}>
    <Text style={[styles.choiceText, selected && styles.choiceTextOn]}>
      {label}
    </Text>
  </Pressable>
);

export const styles = StyleSheet.create({
  card: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    padding: normalize(16),
    marginBottom: normalize(12),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(22),
    color: myColors.neutral30,
    marginBottom: normalize(6),
  },
  body: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
  },
  small: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(17),
    color: myColors.neutral60,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  pillText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    lineHeight: normalize(16),
  },
  linkWrap: { alignSelf: 'flex-start', paddingVertical: normalize(4) },
  link: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  outline: {
    flexDirection: 'row',
    gap: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: normalize(44),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(4),
    borderWidth: 2,
    borderColor: myColors.primary,
    backgroundColor: myColors.white,
  },
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingVertical: normalize(12),
    minHeight: normalize(64),
  },
  navIcon: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontFamily: font[700],
    fontSize: normalize(15),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  navChevron: {
    fontFamily: font[400],
    fontSize: normalize(24),
    lineHeight: normalize(26),
    color: myColors.neutral60,
  },
  outlineText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  choice: {
    minHeight: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral80,
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceOn: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  choiceText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  choiceTextOn: { color: myColors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(6),
  },
});
