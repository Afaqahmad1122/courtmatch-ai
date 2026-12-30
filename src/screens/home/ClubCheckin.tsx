import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, View, Text, StyleSheet, StatusBar, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { BackSvg } from '../../assets/icons';
import Button from '../../components/Button';
import InfoCircle from '../../assets/icons/svg/InfoCircle';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import { getCheckinQrTokenAction } from '../../services/V1/actions';
import { getUserSocket } from '../../services/socket';

// Token expires 180s server-side (facility.service.ts generateCheckinQrToken) —
// refresh a bit early so the QR stays scannable while the member waits at the kiosk.
const REFRESH_BEFORE_EXPIRY_MS = 20000;

const ClubCheckin = ({ navigation }: { navigation: any }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);
  const abortSignal = useAbortOnUnmount();

  const [token, setToken] = useState<string | null>(null);
  const [alreadyCheckedIn, setAlreadyCheckedIn] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Mirrors `token` for the socket handler below, whose closure is fixed at
  // mount (effect deps: [userInfo?.userId]) and would otherwise see a stale
  // (null) token even after fetchToken resolves.
  const tokenRef = useRef<string | null>(null);

  const fetchToken = async () => {
    if (!clubInfo?.id) return;
    try {
      const res = await getCheckinQrTokenAction({ clubId: clubInfo.id, signal: abortSignal });
      if (res?.token) {
        setToken(res.token);
        tokenRef.current = res.token;
        const msUntilExpiry = new Date(res.expiresAt).getTime() - Date.now();
        const refreshIn = Math.max(msUntilExpiry - REFRESH_BEFORE_EXPIRY_MS, 5000);
        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = setTimeout(fetchToken, refreshIn);
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to generate check-in QR. Please try again.' });
    }
  };

  useEffect(() => {
    fetchToken();
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [clubInfo?.id]);

  // Staff scans this QR on a separate device (POST /facility/checkin/scan-qr),
  // which emits `checkin_qr_status` back to this user's socket room — this
  // screen reacts live instead of polling.
  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onCheckinQrStatus = (data: any) => {
      if (data?.facilityId != null && clubInfo?.id != null && String(data.facilityId) !== String(clubInfo.id)) {
        return;
      }
      switch (data?.status) {
        case 'CHECK_IN_SUCCESS':
          Toast.show({ type: 'success', text2: 'Checked in successfully!' });
          navigation.replace('ClubCheckinSuccess', {
            userId: data.userId ?? userInfo.userId,
            id: data.facilityId ?? clubInfo?.id,
          });
          break;
        case 'WAIVER_REQUIRED':
          navigation.replace('ClubWaiver', {
            userId: data.userId,
            id: data.facilityId,
            token: tokenRef.current,
          });
          break;
        case 'ALREADY_CHECKED_IN':
          if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
          setAlreadyCheckedIn(true);
          break;
        case 'EXPIRED':
          Toast.show({ type: 'error', text2: 'QR code expired. Generating a new one...' });
          fetchToken();
          break;
        default:
          Toast.show({ type: 'error', text2: data?.message || 'Check-in failed. Please try again.' });
      }
    };
    socket.on('checkin_qr_status', onCheckinQrStatus);

    return () => {
      socket.off('checkin_qr_status', onCheckinQrStatus);
    };
  }, [userInfo?.userId, clubInfo?.id]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={myColors.white} barStyle="dark-content" />
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable
            hitSlop={20}
            onPress={() => navigation.goBack()}
            style={styles.headerBack}>
            <BackSvg />
          </Pressable>
          <Text style={styles.headerTitle}>Check-In</Text>
        </View>
      </SafeAreaView>

      {alreadyCheckedIn ? (
        <View style={styles.body}>
          <View style={styles.qrGroup}>
            <Image
              source={require('../../assets/images/check.png')}
              style={styles.statusIcon}
              resizeMode="contain"
            />
            <Text style={[styles.title, styles.alreadyTitle]}>Already Checked In</Text>
            <Text style={styles.noticeTxt}>You have already checked in today.</Text>
          </View>
          <Button
            style={styles.closeBtn}
            textStyle={styles.closeBtnTxt}
            onPress={() => navigation.goBack()}
            title="Close"
          />
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.qrGroup}>
            <Text style={styles.title}>Scan at the Club Kiosk{'\n'}to Check-in</Text>
            <View style={styles.qrBox}>
              {!token ? (
                <ActivityIndicator size="large" color={myColors.primary} style={{ width: normalize(160), height: normalize(160) }} />
              ) : (
                <QRCode
                  size={normalize(160)}
                  value={token}
                  color={myColors.primary}
                  backgroundColor={myColors.white}
                />
              )}
            </View>
          </View>

          <View style={styles.noticeRow}>
            <InfoCircle color={myColors.white} width={normalize(16)} height={normalize(16)} />
            <Text style={styles.noticeTxt}>
              Do not close this screen until{'\n'}check-in is complete.
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

export default ClubCheckin;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.primary,
  },
  header: {
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    borderBottomLeftRadius: normalize(16),
    borderBottomRightRadius: normalize(16),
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(24),
    paddingVertical: normalize(40),
  },
  qrGroup: {
    alignItems: 'center',
    marginTop: normalize(24),
  },
  title: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.white,
    textAlign: 'center',
  },
  qrBox: {
    backgroundColor: myColors.white,
    borderRadius: normalize(20),
    padding: normalize(16),
    marginTop: normalize(40),
  },
  statusIcon: {
    width: normalize(80),
    height: normalize(80),
  },
  alreadyTitle: {
    marginTop: normalize(16),
    marginBottom: normalize(8),
  },
  closeBtn: {
    width: '100%',
    backgroundColor: myColors.white,
  },
  closeBtnTxt: {
    color: myColors.primary,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(8),
    maxWidth: normalize(260),
  },
  noticeTxt: {
    fontFamily: font[400],
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 24,
    color: myColors.white,
    textAlign: 'center',
    flexShrink: 1,
  },
});
