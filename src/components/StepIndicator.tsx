import React from 'react';
import {StyleSheet, Text, View, Pressable} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';

interface Props {
  steps: string[];
  /** 0-based index of the current step */
  current: number;
  /** 0-based index of the furthest reachable step (steps ≤ this are tappable) */
  maxReached: number;
  onStepPress?: (index: number) => void;
}

const Check = () => (
  <Svg width={normalize(14)} height={normalize(14)} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 13l4 4L19 7"
      stroke={myColors.white}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Horizontal numbered step indicator matching the web ladder wizard:
 * completed steps show a checkmark, the current step a ringed number,
 * reached-but-not-current a light number, future steps a small dot.
 */
export default function StepIndicator({
  steps,
  current,
  maxReached,
  onStepPress,
}: Props) {
  return (
    <View style={styles.row}>
      {steps.map((label, i) => {
        const isCurrent = i === current;
        const isCompleted = i < current;
        const isReached = i <= maxReached;
        const tappable = isReached && !!onStepPress;
        return (
          <React.Fragment key={label}>
            <Pressable
              style={styles.stepItem}
              disabled={!tappable}
              onPress={() => tappable && onStepPress?.(i)}>
              {isCompleted ? (
                <View style={styles.circleDone}>
                  <Check />
                </View>
              ) : isCurrent ? (
                <View style={styles.circleCurrentRing}>
                  <View style={styles.circleCurrent}>
                    <Text style={styles.numCurrent}>{i + 1}</Text>
                  </View>
                </View>
              ) : isReached ? (
                <View style={styles.circleReached}>
                  <Text style={styles.numReached}>{i + 1}</Text>
                </View>
              ) : (
                <View style={styles.dot} />
              )}
              <Text
                style={[
                  styles.label,
                  (isCurrent || isCompleted) && styles.labelActive,
                ]}
                numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
            {i < steps.length - 1 ? <View style={styles.line} /> : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const SIZE = normalize(26);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(14),
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    flexShrink: 0,
  },
  circleDone: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCurrentRing: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCurrent: {
    width: SIZE - normalize(8),
    height: SIZE - normalize(8),
    borderRadius: (SIZE - normalize(8)) / 2,
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numCurrent: {
    color: myColors.white,
    fontFamily: font[700],
    fontSize: normalize(11),
  },
  circleReached: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: (myColors as any).primary95 ?? '#EDEDFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numReached: {
    color: myColors.primary,
    fontFamily: font[700],
    fontSize: normalize(11),
  },
  dot: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(9),
    backgroundColor: (myColors as any).primary95 ?? '#EDEDFF',
  },
  label: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  labelActive: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral30 ?? myColors.neutral40,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: myColors.neutral90 ?? '#E5E5EA',
    marginHorizontal: normalize(6),
  },
});
