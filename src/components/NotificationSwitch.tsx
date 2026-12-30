import React, { useCallback, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, Switch, View } from 'react-native';
import { myColors } from '../constants/theme';

const TRACK_COLOR = { false: '#767577', true: myColors.primary };

// Native Switch has no width/height prop, so it's shrunk with a transform.
// The scale must be UNIFORM — separate scaleX/scaleY squash the round thumb
// into an ellipse and, combined with a clipped wrapper, visibly cut the
// switch off (the "broken toggle" artifact). The native control size differs
// per OS version (RN measures it from UISwitch.intrinsicContentSize at
// runtime, e.g. 63x28 on iOS 26 vs 51x31 before), so the size below is only
// the first-render guess; onLayout replaces it with the real measurement.
// The switch is positioned absolutely and centered by hand because Yoga
// clamps an oversized child to x=0 instead of centering it, which pushed the
// painted switch out of its wrapper (and off the right edge of the screen).
const INITIAL_NATIVE_SIZE = Platform.select({
  ios: { width: 51, height: 31 },
  default: { width: 52, height: 32 },
});
const DEFAULT_TARGET_HEIGHT = 24;

type Props = {
  value: boolean;
  onValueChange: () => void;
  disabled?: boolean;
  /** Rendered track height in px; scaled uniformly from the native control. */
  size?: number;
};

const NotificationSwitch: React.FC<Props> = ({
  value,
  onValueChange,
  disabled,
  size = DEFAULT_TARGET_HEIGHT,
}) => {
  const [nativeSize, setNativeSize] = useState(INITIAL_NATIVE_SIZE);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (!width || !height) return;
      if (Math.round(width) !== Math.round(nativeSize.width) || Math.round(height) !== Math.round(nativeSize.height)) {
        setNativeSize({ width, height });
      }
    },
    [nativeSize],
  );

  const scale = size / nativeSize.height;
  const scaledWidth = Math.round(nativeSize.width * scale);

  return (
    <View style={[styles.wrapper, { width: scaledWidth, height: size }]}>
      <Switch
        onLayout={onLayout}
        style={{
          position: 'absolute',
          left: (scaledWidth - nativeSize.width) / 2,
          top: (size - nativeSize.height) / 2,
          transform: [{ scale }],
        }}
        trackColor={TRACK_COLOR}
        thumbColor={myColors.white}
        ios_backgroundColor={myColors.neutral}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
      />
    </View>
  );
};

export default React.memo(NotificationSwitch);

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
