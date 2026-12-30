import React, { useEffect, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import Toast from 'react-native-toast-message';
import { useAppSelector } from '../../redux/hooks';
import { BackSvg, ToastWarningSvg } from '../../assets/icons';
import DocSvg from '../../assets/images/Doc.svg';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import HtmlText from '../../components/HtmlText';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import {
  getCheckinQrStatusAction,
  getWaiverCheckinAction,
  signWaiverAction,
} from '../../services/V1/actions';
import { GetWaiverCheckinResType } from '../../services/V1/response';
import { getCheckinErrorMessage } from '../checkins/checkinErrors';

// No image-capture lib (react-native-view-shot etc.) in this app yet, so the
// drawn signature is captured as an SVG (vector, matches what was actually
// drawn) and base64-encoded by hand — Hermes doesn't provide btoa/Buffer here.
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const toBase64 = (input: string) => {
  let output = '';
  for (let i = 0; i < input.length; i += 3) {
    const b1 = input.charCodeAt(i);
    const b2 = input.charCodeAt(i + 1);
    const b3 = input.charCodeAt(i + 2);
    output += BASE64_CHARS[b1 >> 2];
    output += BASE64_CHARS[((b1 & 3) << 4) | (isNaN(b2) ? 0 : b2 >> 4)];
    output += isNaN(b2) ? '=' : BASE64_CHARS[((b2 & 15) << 2) | (isNaN(b3) ? 0 : b3 >> 6)];
    output += isNaN(b3) ? '=' : BASE64_CHARS[b3 & 63];
  }
  return output;
};

const strokesToSignatureBase64 = (strokes: string[], width: number, height: number) => {
  const w = Math.round(width) || 300;
  const h = Math.round(height) || 160;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
    `<rect width="100%" height="100%" fill="#ffffff"/>` +
    strokes
      .map(d => `<path d="${d}" stroke="#000000" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`)
      .join('') +
    `</svg>`;
  return toBase64(svg);
};

const dropTrailingDot = (strokes: string[]) =>
  strokes.length > 0 && !strokes[strokes.length - 1].includes(' L') ? strokes.slice(0, -1) : strokes;

const ClubWaiver = ({ route, navigation }: { route: any; navigation: any }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const abortSignal = useAbortOnUnmount();
  const facilityId = route.params?.id ?? clubInfo?.id;

  const [waiverData, setWaiverData] = useState<GetWaiverCheckinResType | null>(null);
  const [isLoadingWaiver, setIsLoadingWaiver] = useState(false);
  const [waiverExpanded, setWaiverExpanded] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isChild, setIsChild] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const padSize = useRef({ width: 0, height: 0 });
  const isSubmittingRef = useRef(false);
  const signedRef = useRef(false);

  useEffect(() => {
    if (!facilityId) return;
    setIsLoadingWaiver(true);
    getWaiverCheckinAction({ clubId: facilityId, signal: abortSignal })
      .then(res => {
        if (!res) {
          Toast.show({ type: 'error', text2: 'Failed to load waiver. Please try again.' });
        }
        setWaiverData(res ?? null);
      })
      .catch(() => {
        setWaiverData(null);
        Toast.show({ type: 'error', text2: 'Failed to load waiver. Please try again.' });
      })
      .finally(() => setIsLoadingWaiver(false));
  }, [facilityId]);

  const clampToPad = (x: number, y: number) => [
    Math.min(Math.max(x, 0), padSize.current.width || x),
    Math.min(Math.max(y, 0), padSize.current.height || y),
  ];

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        setScrollEnabled(false);
        const [x, y] = clampToPad(e.nativeEvent.locationX, e.nativeEvent.locationY);
        setStrokes(prev => [...prev, `M${x.toFixed(1)},${y.toFixed(1)}`]);
      },
      onPanResponderMove: e => {
        const [x, y] = clampToPad(e.nativeEvent.locationX, e.nativeEvent.locationY);
        setStrokes(prev => {
          if (prev.length === 0) return prev;
          const next = prev.slice();
          next[next.length - 1] += ` L${x.toFixed(1)},${y.toFixed(1)}`;
          return next;
        });
      },
      onPanResponderRelease: () => {
        setScrollEnabled(true);
        setStrokes(dropTrailingDot);
      },
      onPanResponderTerminate: () => {
        setScrollEnabled(true);
        setStrokes(dropTrailingDot);
      },
    }),
  ).current;

  const hasSignature = strokes.some(d => d.includes(' L'));
  const isValid = agreed && hasSignature;

  // qr-status only jwt.decode()s the token (no signature/expiry check), so it's
  // the safe call to finalize with after signing — scan-qr re-verifies the JWT
  // and would 403 if the member took a while to fill out the waiver.
  const finalizeCheckin = async (token: string, isRetry = false): Promise<void> => {
    const finalizeRes: any = await getCheckinQrStatusAction(token, abortSignal);
    switch (finalizeRes?.status) {
      case 'CHECK_IN_SUCCESS':
      case 'ALREADY_CHECKED_IN':
        navigation.replace('ClubCheckinSuccess', route.params);
        return;
      case 'WAIVER_REQUIRED':
        // Shouldn't happen right after a successful sign — retry once in case
        // the signature write hadn't committed yet, then give up.
        if (!isRetry) return finalizeCheckin(token, true);
        Toast.show({ type: 'error', text2: 'Waiver did not register. Please try again.' });
        return;
      default:
        Toast.show({ type: 'error', text2: finalizeRes?.message || 'QR code expired. Please rescan.' });
        navigation.replace('ClubCheckin');
    }
  };

  const handleSubmit = async () => {
    if (!isValid || isSubmittingRef.current) return;
    if (!waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver failed to load. Please try again.' });
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (!signedRef.current) {
        try {
          const signed = await signWaiverAction({
            waiverId: waiverData.waiver.id,
            data: {
              signatureType: 'draw',
              signatureBase64: strokesToSignatureBase64(
                strokes,
                padSize.current.width,
                padSize.current.height,
              ),
              participantType: 'member',
              filledData: { agreed, isChild },
              userId: route.params?.userId,
              facilityId,
            },
            signal: abortSignal,
          });
          if (!signed) {
            Toast.show({ type: 'error', text2: 'Could not save your signature. Please try again.' });
            return;
          }
          signedRef.current = true;
        } catch (err) {
          Toast.show({
            type: 'error',
            text2: getCheckinErrorMessage(err, 'Could not save your signature. Check your connection and try again.'),
          });
          return;
        }
      }
      const token = route.params?.token;
      if (!token) {
        navigation.replace('ClubCheckinSuccess', route.params);
        return;
      }
      try {
        await finalizeCheckin(token);
      } catch (err) {
        Toast.show({
          type: 'error',
          text2: getCheckinErrorMessage(err, 'Your waiver is saved. Check your connection and tap Submit & Continue to finish check-in.'),
        });
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={myColors.white} barStyle="dark-content" />
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable hitSlop={20} onPress={() => navigation.goBack()} style={styles.headerBack}>
            <BackSvg />
          </Pressable>
          <Text style={styles.headerTitle}>Club Waiver</Text>
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        scrollEnabled={scrollEnabled}
        keyboardShouldPersistTaps="handled">
        <View style={styles.warningBanner}>
          <View style={styles.warningIconBox}>
            <ToastWarningSvg width={normalize(24)} height={normalize(24)} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.warningTitle}>Waiver Signature Required</Text>
            <Text style={styles.warningSubtitle}>Read and sign the waiver to continue.</Text>
          </View>
        </View>

        <Text style={styles.clubName}>{clubInfo?.name}</Text>

        {isLoadingWaiver ? null : (
          <>
            <Pressable
              style={styles.viewWaiverBtn}
              onPress={() => setWaiverExpanded(v => !v)}>
              <DocSvg width={normalize(18)} height={normalize(18)} />
              <Text style={styles.viewWaiverTxt}>
                {waiverExpanded ? 'Hide Waiver' : 'View Full Waiver'}
              </Text>
            </Pressable>
            {waiverExpanded && waiverData?.waiver?.content ? (
              <HtmlText html={waiverData.waiver.content} style={styles.waiverBody} />
            ) : null}
          </>
        )}

        <View style={styles.checkboxGroup}>
          <Checkbox
            checked={agreed}
            onPress={() => setAgreed(v => !v)}
            label="I have read and agree to the waiver terms."
            labelStyle={styles.checkboxLabel}
            style={styles.checkboxRow}
          />
          <Checkbox
            checked={isChild}
            onPress={() => setIsChild(v => !v)}
            label="I'm signing on behalf of a child."
            labelStyle={styles.checkboxLabel}
            style={styles.checkboxRow}
          />
        </View>

        <View
          style={styles.drawPad}
          onLayout={e => {
            padSize.current = {
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            };
          }}
          {...panResponder.panHandlers}>
          <Svg style={StyleSheet.absoluteFill}>
            {strokes.map((d, i) => (
              <Path
                key={i}
                d={d}
                stroke={myColors.neutral30}
                strokeWidth={2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </Svg>
          {!hasSignature ? <Text style={styles.drawPlaceholder}>Your Signature</Text> : null}
        </View>
        {strokes.length > 0 ? (
          <Pressable onPress={() => setStrokes([])} style={styles.drawClearBtn}>
            <Text style={styles.drawClearTxt}>Clear</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          style={{ width: '100%' }}
          onPress={handleSubmit}
          disabled={!isValid}
          isLoading={isSubmitting}
          title="Submit & Continue"
        />
      </View>
    </SafeAreaView>
  );
};

export default ClubWaiver;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  header: {
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    borderBottomLeftRadius: normalize(16),
    borderBottomRightRadius: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  headerRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBack: {
    position: 'absolute',
    left: normalize(16),
    top: '50%',
    marginTop: -normalize(16),
  },
  headerTitle: {
    fontFamily: font[800],
    fontWeight: '800',
    fontSize: normalize(20),
    color: myColors.primary,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: normalize(24),
    paddingTop: normalize(24),
    paddingBottom: normalize(40),
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(8),
    marginBottom: normalize(24),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  warningIconBox: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: '#FFE9CA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(15),
    lineHeight: normalize(24),
    color: '#343438',
  },
  warningSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: '#343438',
  },
  clubName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(18),
    color: myColors.neutral30,
    textAlign: 'center',
  },
  viewWaiverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    paddingVertical: normalize(12),
  },
  viewWaiverTxt: {
    fontFamily: font[600],
    fontWeight: '600',
    fontSize: normalize(14),
    color: myColors.primary,
  },
  waiverBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginBottom: normalize(12),
  },
  checkboxGroup: {
    marginTop: normalize(40),
    marginBottom: normalize(40),
    gap: normalize(16),
  },
  checkboxRow: {
    marginVertical: 0,
  },
  checkboxLabel: {
    fontFamily: font[400],
    fontWeight: '400',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  drawPad: {
    height: normalize(160),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.neutral99,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  drawPlaceholder: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
    position: 'absolute',
    top: normalize(12),
    left: normalize(12),
  },
  drawClearBtn: {
    alignSelf: 'flex-end',
    marginTop: normalize(8),
  },
  drawClearTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  footer: {
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
});
