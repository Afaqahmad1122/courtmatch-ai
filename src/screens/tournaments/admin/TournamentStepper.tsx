import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Svg, {Circle} from 'react-native-svg';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';

interface Props {
  /** 1-based index of the current step */
  current: number;
  total: number;
  currentLabel?: string;
  nextLabel?: string;
  /** Shown in place of the "Next: ..." line when there is no next step */
  readyLabel?: string;
}

/**
 * Mobile-native wizard header: a circular progress ring showing "{current} of {total}",
 * the current step label and a hint for the next step. Mirrors the web tournament
 * sidebar's step progression in a compact, phone-friendly layout.
 */
export default function TournamentStepper({
  current,
  total,
  currentLabel,
  nextLabel,
  readyLabel,
}: Props) {
  const size = normalize(64);
  const stroke = normalize(5);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = total > 0 ? Math.min(current / total, 1) : 0;
  const offset = c * (1 - progress);

  return (
    <View style={styles.row}>
      <View style={{width: size, height: size}}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={myColors.neutral90}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={myColors.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.centerLabel}>
          <Text style={styles.countTxt}>
            {current} of {total}
          </Text>
        </View>
      </View>

      <View style={styles.labels}>
        <Text style={styles.currentTxt} numberOfLines={1}>
          {currentLabel}
        </Text>
        {nextLabel ? (
          <Text style={styles.nextTxt} numberOfLines={1}>
            Next: {nextLabel}
          </Text>
        ) : readyLabel ? (
          <Text style={styles.nextTxt} numberOfLines={1}>
            {readyLabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(14),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  centerLabel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  labels: {flex: 1},
  currentTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.primary,
  },
  nextTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
});
