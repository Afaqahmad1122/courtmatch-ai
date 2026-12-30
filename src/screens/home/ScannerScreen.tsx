import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import {RectButton} from 'react-native-gesture-handler';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import {runOnJS} from 'react-native-reanimated';
import {
  Camera,
  Code,
  Point,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {BackSvg} from '../../assets/icons';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import {SafeAreaView} from 'react-native-safe-area-context';
import {scanCheckinQrTokenAction} from '../../services/V1/actions';

const {width, height} = Dimensions.get('window');

const scanOverlayColor: Record<string, string> = {
  success: 'rgba(36, 166, 133, 0.6)',
  error: 'rgba(220, 54, 46, 0.6)',
  warning: 'rgba(245, 143, 0, 0.6)',
  null: 'rgba(0, 0, 0, 0.6)',
};

const scanResultColor: Record<string, string> = {
  success: myColors.success40,
  error: myColors.error,
  warning: myColors.pending,
  null: myColors.white,
};

const ScannerScreen = ({navigation}) => {
  const [canScan, setCanScan] = useState(true);
  const [scanResult, setScanResult] = useState<
    'success' | 'error' | 'warning' | null
  >(null);
  const [message, setMessage] = useState<string | null>(null);

  const prevScanValueRef = useRef<string | null>(null);
  const clearTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraRef = useRef<Camera>(null);
  const cameraLayoutRef = useRef({width, height});
  const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();

  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  useEffect(() => {
    return () => {
      if (clearTimeoutRef.current) clearTimeout(clearTimeoutRef.current);
      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
    };
  }, []);

  const resetScan = useCallback((delayMs = 5000) => {
    if (clearTimeoutRef.current) clearTimeout(clearTimeoutRef.current);
    clearTimeoutRef.current = setTimeout(() => {
      setScanResult(null);
      setMessage(null);
      prevScanValueRef.current = null;
      setCanScan(true);
      clearTimeoutRef.current = null;
    }, delayMs);
  }, []);

  const handleQRCodeRead = useCallback(
    async (data: string) => {
      setMessage('Checking...');
      setScanResult(null);

      try {
        const res: any = await scanCheckinQrTokenAction({ token: data });
        switch (res?.status) {
          case 'CHECK_IN_SUCCESS':
            setScanResult('success');
            setMessage('Checked in!');
            Vibration.vibrate(100);
            resetScan(3000);
            break;
          case 'WAIVER_REQUIRED':
            setScanResult('warning');
            setMessage('Waiver required...');
            Vibration.vibrate(100);
            setTimeout(() => {
              navigation.replace('ClubWaiver', { userId: res.userId, id: res.facilityId, token: data });
            }, 500);
            break;
          case 'ALREADY_CHECKED_IN':
            setScanResult('warning');
            setMessage('Already checked in today');
            Vibration.vibrate(100);
            resetScan(4000);
            break;
          default:
            setScanResult('error');
            setMessage(res?.message || 'Invalid or expired QR code');
            Vibration.vibrate([0, 100, 50, 100]);
            resetScan(5000);
        }
      } catch (err) {
        setScanResult('error');
        setMessage('Invalid QR code');
        Vibration.vibrate([0, 100, 50, 100]);
        resetScan(5000);
      }
    },
    [navigation, resetScan],
  );

  const onCodeScanned = useCallback(
    (codes: Code[]) => {
      const value = codes[0]?.value;
      if (!canScan || value == null || prevScanValueRef.current === value)
        return;
      setCanScan(false);
      prevScanValueRef.current = value;
      handleQRCodeRead(value);
    },
    [canScan, handleQRCodeRead],
  );

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned,
  });

  const focus = useCallback(
    async (point: Point) => {
      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = setTimeout(async () => {
        const camera = cameraRef.current;
        if (!camera || !device?.supportsFocus) return;
        const normalized = {
          x: Math.max(0, Math.min(1, point.x)),
          y: Math.max(0, Math.min(1, point.y)),
        };
        try {
          await camera.focus(normalized);
        } catch {}
      }, 10);
    },
    [device],
  );

  const tapGesture = Gesture.Tap().onEnd(event => {
    const {width: cw, height: ch} = cameraLayoutRef.current;
    const focusPoint = {
      x: Math.max(0, Math.min(1, event.x / (cw > 0 ? cw : width))),
      y: Math.max(0, Math.min(1, event.y / (ch > 0 ? ch : height))),
    };
    runOnJS(focus)(focusPoint);
  });

  const overlayBg = scanOverlayColor[scanResult ?? 'null'];

  if (!hasPermission || device == null) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.permissionText}>Camera permission required</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <RectButton
          hitSlop={20}
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <BackSvg />
        </RectButton>
        <Text style={styles.headerTitle}>Scanner</Text>
      </View>

      {/* Camera + Overlay */}
      <GestureDetector gesture={tapGesture}>
        <View
          style={styles.cameraContainer}
          onLayout={_e => {
            const {width: cw, height: ch} = Dimensions.get('window');
            cameraLayoutRef.current = {width: cw, height: ch};
          }}>
          <Camera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={true}
            codeScanner={codeScanner}
            enableZoomGesture
          />

          {/* Overlay */}
          <View style={styles.overlay} pointerEvents="none">
            {/* Top */}
            <View style={[styles.overlayTop, {backgroundColor: overlayBg}]} />

            {/* Middle row */}
            <View style={styles.overlayMiddle}>
              <View style={[styles.overlaySide, {backgroundColor: overlayBg}]} />

              {/* Scan frame */}
              <View style={styles.scanFrameContainer}>
                <View style={styles.scanFrame}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />
                </View>
              </View>

              <View style={[styles.overlaySide, {backgroundColor: overlayBg}]} />
            </View>

            {/* Message */}
            {message && (
              <View style={styles.messageContainer}>
                <Text
                  style={[
                    styles.messageText,
                    {color: scanResultColor[scanResult ?? 'null']},
                  ]}>
                  {message}
                </Text>
              </View>
            )}

            {/* Bottom */}
            <View
              style={[styles.overlayBottom, {backgroundColor: overlayBg}]}
            />
          </View>
        </View>
      </GestureDetector>
    </SafeAreaView>
  );
};

export default ScannerScreen;

const FRAME_SIZE = 280;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionText: {
    color: myColors.white,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
  },
  header: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 32 : 0,
    left: 0,
    right: 0,
    zIndex: 99999,
    alignItems: 'center',
    backgroundColor: myColors.white,
    height: 80,
    justifyContent: 'center',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  backButton: {
    borderRadius: 100,
    position: 'absolute',
    left: 16,
    transform: [{rotate: '180deg'}],
  },
  headerTitle: {
    fontFamily: font[800],
    color: myColors.primary,
    fontSize: 20,
  },
  cameraContainer: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  overlayTop: {
    flex: 1,
  },
  overlayMiddle: {
    flexDirection: 'row',
    height: FRAME_SIZE + 40,
  },
  overlaySide: {
    flex: 1,
  },
  scanFrameContainer: {
    width: FRAME_SIZE + 40,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  scanFrame: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    borderWidth: 2,
    borderColor: myColors.white,
    borderRadius: 16,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: myColors.white,
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },
  messageContainer: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: FRAME_SIZE / 2 + 24,
    zIndex: 20,
  },
  messageText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  overlayBottom: {
    flex: 1,
  },
});
