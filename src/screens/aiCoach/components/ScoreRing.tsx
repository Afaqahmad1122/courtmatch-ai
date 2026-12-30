import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { SCORE_COLOR, scoreTone } from '../aiCoachFormat';

/** Circular 0–100 score, colored by score tone (same as the web score ring). */
export default function ScoreRing({
  score,
  size = 88,
  label,
}: {
  score: number | null;
  size?: number;
  /** Shown under the number on larger rings (e.g. "score"). */
  label?: string;
}) {
  const stroke = size / 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score ?? 0));
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`${label ?? 'Score'} ${score ?? '–'} / 100`}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke={myColors.neutral95}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={SCORE_COLOR[scoreTone(score)]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.num, { fontSize: size / 3.4 }]}>
          {score ?? '–'}
        </Text>
        {size >= 64 && label ? <Text style={styles.label}>{label}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: font[700], color: '#1A1A22' },
  label: { fontFamily: font[400], fontSize: 11, color: myColors.neutral60 },
});
