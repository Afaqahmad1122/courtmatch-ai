import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import FastImage from '@d11/react-native-fast-image';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import {CloseSvg, TimerWarningSvg} from '../assets/icons';
import ProfilePlaceholder from './ProfilePlaceholder';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {toastConfig} from '../utils/toastConfig';
import {useAppSelector} from '../redux/hooks';
import {getUserSocket} from '../services/socket';
import {
  getWaiverEnrollmentAction,
  sendGuestWaiverAction,
  sendMemberWaiverAction,
} from '../services/V1/actions';
import {
  ENROLLMENT_WAIVER_POLL_MS,
  EnrollmentWaiver,
  WaiverTargetMember,
  isWaiverSignedForMember,
  parsePendingEnrollmentWaivers,
  waiverMemberName,
} from '../utils/programEnrollmentWaiver';

type SendMethod = 'email' | 'qr' | 'push';

type Props = {
  eventId: number;
  clubId?: number;
  member: WaiverTargetMember;
  waiver: EnrollmentWaiver;
  onSigned: () => void;
  onClose: () => void;
};

const showToast = (type: 'success' | 'error', text2: string) => Toast.show({type, text2});

const sendErrorText = (err: any, fallback: string) => {
  const raw = err?.description ?? err?.message ?? err?.error;
  const message = Array.isArray(raw) ? raw.join(', ') : raw;
  return typeof message === 'string' && message ? message : fallback;
};

function ProgramWaiverRequiredModal({
  eventId,
  clubId,
  member,
  waiver,
  onSigned,
  onClose,
}: Props) {
  const {t} = useTranslation();
  const actingUserId = useAppSelector(state => state.userReducer.userInfo?.userId);
  const [currentWaiver, setCurrentWaiver] = useState(waiver);
  const [sending, setSending] = useState<SendMethod | null>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);

  const doneRef = useRef(false);
  const verifyingRef = useRef(false);
  const requestIdRef = useRef(0);
  const waiverIdRef = useRef(waiver.id);
  const controllerRef = useRef<AbortController | null>(null);
  const onSignedRef = useRef(onSigned);
  onSignedRef.current = onSigned;

  const name = waiverMemberName(member) || `#${member.userId}`;
  const firstName = member.firstName?.trim() || name;

  const verifySigned = useCallback(async () => {
    if (doneRef.current || verifyingRef.current) {
      return;
    }
    verifyingRef.current = true;
    try {
      const res = await getWaiverEnrollmentAction({
        eventId,
        userId: member.userId,
        signal: controllerRef.current?.signal,
      });
      const pending = parsePendingEnrollmentWaivers(res);
      if (doneRef.current || pending === null) {
        return;
      }
      if (pending.length === 0) {
        doneRef.current = true;
        onSignedRef.current();
        return;
      }
      if (pending[0].id !== waiverIdRef.current) {
        waiverIdRef.current = pending[0].id;
        requestIdRef.current++;
        setSending(null);
        setQrLink(null);
        setCurrentWaiver(pending[0]);
      }
    } catch {
    } finally {
      verifyingRef.current = false;
    }
  }, [eventId, member.userId]);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    doneRef.current = false;
    const interval = setInterval(verifySigned, ENROLLMENT_WAIVER_POLL_MS);
    return () => {
      doneRef.current = true;
      requestIdRef.current++;
      clearInterval(interval);
      controller.abort();
    };
  }, [verifySigned]);

  useEffect(() => {
    if (!actingUserId) {
      return;
    }
    const socket = getUserSocket(actingUserId);
    const onWaiverSigned = (payload: any) => {
      if (isWaiverSignedForMember(payload, member.userId, clubId)) {
        verifySigned();
      }
    };
    socket.on('guest_waiver:signed', onWaiverSigned);
    return () => {
      socket.off('guest_waiver:signed', onWaiverSigned);
    };
  }, [actingUserId, member.userId, clubId, verifySigned]);

  const send = async (method: SendMethod) => {
    if (sending || doneRef.current) {
      return;
    }
    if (method === 'email' && !member.email?.trim()) {
      showToast('error', t('waiver_member_no_email'));
      return;
    }
    if (method !== 'push' && !clubId) {
      showToast('error', t('waiver_send_failed'));
      return;
    }
    const requestId = ++requestIdRef.current;
    const isStale = () => requestId !== requestIdRef.current;
    setSending(method);
    if (method !== 'qr') {
      setQrLink(null);
    }
    try {
      const res: any =
        method === 'push'
          ? await sendMemberWaiverAction({
              waiverId: currentWaiver.id,
              userId: member.userId,
              deliveryMethod: 'qr',
              eventId,
            })
          : await sendGuestWaiverAction({
              clubId: clubId as number,
              waiverId: currentWaiver.id,
              data: {
                deliveryMethod: method,
                userId: member.userId,
                guest: {
                  name: name,
                  email: member.email?.trim() || undefined,
                  phone: member.phone?.trim() || undefined,
                },
              },
            });
      if (isStale()) {
        return;
      }
      if (!res?.success || (method === 'qr' && !res.url)) {
        showToast('error', t('waiver_send_failed'));
        return;
      }
      if (method === 'qr') {
        setQrLink(res.url);
      } else {
        showToast(
          'success',
          method === 'email' ? t('waiver_email_sent') : t('waiver_notification_sent'),
        );
      }
    } catch (err: any) {
      if (!isStale()) {
        showToast('error', sendErrorText(err, t('waiver_send_failed')));
      }
    } finally {
      if (!isStale()) {
        setSending(null);
      }
    }
  };

  const busy = sending !== null;
  const label = (method: SendMethod, text: string) =>
    sending === method ? t('waiver_sending') : text;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet}>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text style={styles.title}>{t('waiver_required')}</Text>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('close')}
                style={styles.closeBtn}>
                <CloseSvg />
              </Pressable>
            </View>

            <View style={styles.memberRow}>
              {member.profileImage ? (
                <FastImage style={styles.avatar} source={{uri: member.profileImage}} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                </View>
              )}
              <View style={styles.memberInfo}>
                <Text style={styles.memberName} numberOfLines={1}>
                  {name}
                </Text>
                {currentWaiver.name ? (
                  <Text style={styles.waiverName} numberOfLines={2}>
                    {currentWaiver.name}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.warning}>
              <TimerWarningSvg width={normalize(14)} height={normalize(14)} />
              <Text style={styles.warningTxt}>
                {t('waiver_member_not_signed', {name: firstName})}
              </Text>
            </View>

            <View style={styles.actionsRow}>
              <Pressable
                disabled
                accessibilityRole="button"
                accessibilityState={{disabled: true}}
                style={[styles.actionBtn, styles.actionBtnDisabled]}>
                <Text style={[styles.actionTxt, styles.actionTxtDisabled]}>
                  {t('waiver_send_via_sms')}
                </Text>
              </Pressable>
              <Pressable
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{disabled: busy}}
                onPress={() => send('email')}
                style={[styles.actionBtn, busy && styles.actionBtnDisabled]}>
                <Text style={[styles.actionTxt, busy && styles.actionTxtDisabled]}>
                  {label('email', t('waiver_send_via_email'))}
                </Text>
              </Pressable>
            </View>
            <View style={styles.actionsRow}>
              <Pressable
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{disabled: busy}}
                onPress={() => send('qr')}
                style={[styles.actionBtn, busy && styles.actionBtnDisabled]}>
                <Text style={[styles.actionTxt, busy && styles.actionTxtDisabled]}>
                  {label('qr', t('waiver_show_qr_code'))}
                </Text>
              </Pressable>
              <Pressable
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{disabled: busy}}
                onPress={() => send('push')}
                style={[styles.actionBtn, busy && styles.actionBtnDisabled]}>
                <Text
                  style={[styles.actionTxt, busy && styles.actionTxtDisabled]}
                  numberOfLines={2}>
                  {label('push', t('waiver_send_app_notification'))}
                </Text>
              </Pressable>
            </View>

            {qrLink ? (
              <View style={styles.qrWrap}>
                <Text style={styles.qrHint}>{t('waiver_scan_qr_hint', {name: firstName})}</Text>
                <View style={styles.qrBox}>
                  <QRCode value={qrLink} size={normalize(160)} color={myColors.primary} />
                </View>
              </View>
            ) : null}

            <View style={styles.waitingRow}>
              <ActivityIndicator size="small" color={myColors.primary} />
              <Text style={styles.waitingTxt}>
                {t('waiver_waiting_for_signature', {name: firstName})}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>{t('cancel')}</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
      <Toast config={toastConfig} />
    </Modal>
  );
}

export default React.memo(ProgramWaiverRequiredModal);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000070',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(24),
    paddingBottom: normalize(32),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(12),
    marginBottom: normalize(16),
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  closeBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginBottom: normalize(12),
  },
  avatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
  },
  avatarPlaceholder: {
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  memberInfo: {flex: 1},
  memberName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  waiverName: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(6),
    backgroundColor: myColors.toastWarningBg,
    borderRadius: normalize(4),
    paddingLeft: normalize(8),
    paddingRight: normalize(12),
    paddingVertical: normalize(6),
    marginBottom: normalize(12),
  },
  warningTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#722522',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: normalize(8),
    marginBottom: normalize(8),
  },
  actionBtn: {
    flex: 1,
    minHeight: normalize(40),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(6),
  },
  actionBtnDisabled: {
    borderColor: myColors.neutral90,
  },
  actionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(13),
    textAlign: 'center',
    color: myColors.primary,
  },
  actionTxtDisabled: {
    color: myColors.neutral70,
  },
  qrWrap: {
    marginTop: normalize(8),
    alignItems: 'center',
  },
  qrHint: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
    textAlign: 'center',
  },
  qrBox: {
    marginTop: normalize(12),
    padding: normalize(21),
    backgroundColor: myColors.white,
    borderRadius: normalize(14),
    shadowColor: '#6D6D6D',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    marginTop: normalize(16),
  },
  waitingTxt: {
    flexShrink: 1,
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  cancelBtn: {
    alignSelf: 'center',
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(24),
    marginTop: normalize(8),
  },
  cancelTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
});
