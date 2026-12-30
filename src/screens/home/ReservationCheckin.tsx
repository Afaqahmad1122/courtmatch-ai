import { io } from 'socket.io-client';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native-gesture-handler';
import { SheetManager } from 'react-native-actions-sheet';
import FastImage from '@d11/react-native-fast-image';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import moment from 'moment';
import { useCheckinWindowOpen } from '../../utils/checkinWindow';
import { isLocationBlocked } from '../../utils/locationStatus';
import { useIsFacilityAdmin } from '../../utils/useIsFacilityAdmin';
import LocationRecoveryNotice from '../../components/LocationRecoveryNotice';
import {
  getCheckinDistanceMiles,
  isWithinCheckinDistance as isWithinCheckinLimit,
  resolveCheckinDistanceLimit,
} from '../../utils/checkinDistance';
import { BackSvg, BillSvg, CloseSvg, CourtSvg, TickSvg, TimerWarningSvg } from '../../assets/icons';
import Scanner from '../../assets/icons/svg/Scanner';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import {
  getReservationInfoAction,
  getWaiverCheckinAction,
  getGuestWaiverStatusAction,
  sendGuestWaiverAction,
  signGuestWaiverAction,
  signWaiverAction,
  updateReservationCourtAction,
} from '../../services/V1/actions';
import { BASE_URL } from '../../services/V1/axios';
import { GetWaiverCheckinResType } from '../../services/V1/response';
import { getClubWaiverFallback } from '../../utils/clubWaiverFallback';
import { getCheckinErrorMessage } from '../checkins/checkinErrors';
import SignWaiverModal from '../checkins/SignWaiverModal';
import { getGuestAvatarPalette, getGuestInitials } from '../checkins/guestUtils';
import {
  GUEST_WAIVER_POLL_MS,
  GuestWaiverSignedPayload,
  extractWaiverToken,
  findSignedGuest,
  getPendingWaiverTokens,
} from '../checkins/guestWaiverStatus';

type Participant = {
  id: string;
  userId?: number;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  profileImage?: string;
  genderCode?: string;
  isSelf: boolean;
  waiverSigned: boolean;
  waiverToken?: string;
};

const ParticipantCard = ({
  item,
  onSendEmail,
  isSendingEmail,
  onShowQr,
  isWaiverReady,
  onSign,
}: {
  item: Participant;
  onSendEmail: () => void;
  isSendingEmail?: boolean;
  onShowQr: () => void;
  isWaiverReady: boolean;
  onSign: () => void;
}) => {
  const palette = getGuestAvatarPalette(item.firstName);

  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        {item.profileImage ? (
          <FastImage style={styles.cardAvatar} source={{ uri: item.profileImage }} />
        ) : (
          <View style={[styles.cardAvatar, { backgroundColor: palette.bg }]}>
            <Text style={[styles.cardAvatarInitials, { color: palette.text }]}>
              {getGuestInitials(item.firstName, item.lastName)}
            </Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={styles.cardNameRow}>
            <Text style={styles.cardName}>
              {item.firstName} {item.lastName}
            </Text>
            {item.genderCode ? (
              <View style={styles.cardGenderBadge}>
                <Text style={styles.cardGenderTxt}>{item.genderCode}</Text>
              </View>
            ) : null}
          </View>
          {item.email ? <Text style={styles.cardDetail}>{item.email}</Text> : null}
          {item.phone ? <Text style={styles.cardDetail}>{item.phone}</Text> : null}
        </View>
      </View>

      {item.waiverSigned ? (
        <View style={styles.bannerSuccess}>
          <TickSvg color={myColors.darkGreen} />
          <Text style={styles.bannerSuccessTxt}>{item.firstName} has signed the waiver.</Text>
        </View>
      ) : (
        <>
          <View style={styles.bannerWarning}>
            <TimerWarningSvg width={normalize(14)} height={normalize(14)} />
            <Text style={styles.bannerWarningTxt}>
              {item.firstName} hasn't signed the waiver yet.
            </Text>
          </View>
          <View style={styles.actionsRow}>
            <TouchableOpacity disabled style={[styles.actionBtn, styles.actionBtnDisabled]}>
              <Text style={[styles.actionTxt, styles.actionTxtDisabled]}>Send Via SMS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSendEmail}
              disabled={isSendingEmail || !isWaiverReady}
              style={[styles.actionBtn, (isSendingEmail || !isWaiverReady) && styles.actionBtnDisabled]}>
              {isSendingEmail ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text style={[styles.actionTxt, !isWaiverReady && styles.actionTxtDisabled]}>
                  Send Via Email
                </Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={onShowQr}
              disabled={!isWaiverReady}
              style={[styles.actionBtn, styles.actionBtnRow, !isWaiverReady && styles.actionBtnDisabled]}>
              <Scanner width={normalize(14)} height={normalize(14)} color={isWaiverReady ? myColors.primary : myColors.neutral70} />
              <Text style={[styles.actionTxt, !isWaiverReady && styles.actionTxtDisabled]}>
                Show QR Code
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onSign} style={styles.actionBtn}>
              <Text style={styles.actionTxt}>Sign Here</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

// Reservation-scoped counterpart to ClubCheckinFamily.tsx: same guest-waiver
// delivery/signing pattern (send SMS/Email/QR, in-app Sign Here, live update
// via the guest_waiver:signed socket event), applied to a reservation's own
// players + guests instead of family members.
const ReservationCheckin = ({ route, navigation }: { route: any; navigation: any }) => {
  const id = route.params?.id;
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, impersonate } = useAppSelector(state => state.userReducer);
  const locationStatus = useAppSelector(state => state.generalReducer.locationStatus);
  const locationBlocked = isLocationBlocked(locationStatus);
  const isFacilityAdmin = useIsFacilityAdmin();

  const [reservation, setReservation] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [waiverData, setWaiverData] = useState<GetWaiverCheckinResType | null>(null);
  const [isLoadingWaiver, setIsLoadingWaiver] = useState(false);
  // Whether the waiver requirement is genuinely unknown right now (fetch failed) — must
  // NOT be treated the same as "no waiver required", otherwise a network/server error
  // silently lets check-in proceed with no waiver actually verified.
  const [waiverLoadFailed, setWaiverLoadFailed] = useState(false);
  const [waiverRetryKey, setWaiverRetryKey] = useState(0);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [qrParticipant, setQrParticipant] = useState<Participant | null>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [signingParticipant, setSigningParticipant] = useState<Participant | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isSubmittingSignature, setIsSubmittingSignature] = useState(false);

  const isCheckingInRef = useRef(false);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const participantsRef = useRef<Participant[]>(participants);
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  
  const waiverParticipantsRef = useRef<GetWaiverCheckinResType['participants']>(undefined);
  const applyWaiverParticipants = (list: Participant[]): Participant[] => {
    const waiverParticipants = waiverParticipantsRef.current;
    if (!waiverParticipants?.length) return list;
    return list.map(p => {
      const match = p.userId != null
        ? waiverParticipants.find(rp => rp.userId === p.userId)
        : waiverParticipants.find(rp => rp.guestId === Number(p.id.replace('guest-', '')));
      return match?.signed ? { ...p, waiverSigned: true } : p;
    });
  };

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    getReservationInfoAction(id)
      .then(res => {
        const info = res?.[1];
        const usersInfo = res?.[0] ?? [];
        setReservation(info);

        const players: Participant[] = (info?.users ?? []).map((u: any) => {
          const match = usersInfo.find((i: any) => i.id === u.userId);
          return {
            id: `player-${u.userId}`,
            userId: u.userId,
            firstName: match?.firstName ?? u.firstName ?? '',
            email: match?.email ?? '',
            profileImage: match?.profileImage ?? u.profileImage ?? '',
            genderCode: match?.gender?.code,
            isSelf: u.userId === userInfo?.userId,
            waiverSigned: !!u.waiverSigned,
          };
        });

        const guests: Participant[] = (info?.guests ?? []).map((g: any) => ({
          id: `guest-${g.id}`,
          firstName: g.guestUser?.firstName ?? g.firstName ?? g.name ?? '',
          lastName: g.guestUser?.lastName ?? g.lastName ?? '',
          email: g.guestUser?.email ?? g.email ?? '',
          phone: g.guestUser?.phone ?? g.phone ?? '',
          genderCode: g.guestUser?.gender?.code ?? g.genderCode,
          isSelf: false,
          waiverSigned: !!g.waiverSigned,
        }));

        setParticipants(applyWaiverParticipants([...players, ...guests]));
      })
      .catch(() => Toast.show({ type: 'error', text2: 'Failed to load reservation.' }))
      .finally(() => setIsLoading(false));
  }, [id, userInfo?.userId]);

  useEffect(() => {
    if (!clubInfo?.id || !id) return;
    setIsLoadingWaiver(true);
    getWaiverCheckinAction({ clubId: clubInfo.id, reservationId: id })
      .then(async res => {
        let data = res ?? null;
        if (data && !data.waiver?.id) {
          const clubWaiver = await getClubWaiverFallback(clubInfo.id).catch(() => null);
          if (clubWaiver) data = { ...data, waiver: clubWaiver };
        }
        setWaiverData(data);
        setWaiverLoadFailed(false);
        if (!data?.required) {
          setParticipants(prev => prev.map(p => (p.isSelf ? { ...p, waiverSigned: true } : p)));
        } else if (data.participants?.length) {
          waiverParticipantsRef.current = data.participants;
          setParticipants(prev => applyWaiverParticipants(prev));
        }
      })
      .catch(() => {
        // Whether a waiver is required is unknown now - fail closed (block check-in)
        // rather than defaulting to "not required".
        setWaiverData(null);
        setWaiverLoadFailed(true);
      })
      .finally(() => setIsLoadingWaiver(false));
  }, [clubInfo?.id, id, waiverRetryKey]);

  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = io(BASE_URL + '?userid=' + userInfo.userId);

    socket.on('guest_waiver:signed', (data: GuestWaiverSignedPayload) => {
      const match = findSignedGuest(participantsRef.current, data, clubInfo?.id);
      if (match) {
        updateParticipant(match.id, { waiverSigned: true });
        Toast.show({ type: 'success', text2: `${match.firstName} has signed the waiver.` });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [userInfo?.userId, clubInfo?.id]);

  const pendingWaiverKey = getPendingWaiverTokens(participants)
    .map(({ id, token }) => `${id}:${token}`)
    .join('|');

  useEffect(() => {
    if (!pendingWaiverKey) return;
    let cancelled = false;
    const poll = () =>
      Promise.all(
        getPendingWaiverTokens(participantsRef.current).map(async ({ id, token }) => {
          try {
            const signed = await getGuestWaiverStatusAction(token);
            if (cancelled || !signed) return;
            const participant = participantsRef.current.find(p => p.id === id);
            if (!participant || participant.waiverSigned || participant.waiverToken !== token) return;
            updateParticipant(id, { waiverSigned: true });
            Toast.show({ type: 'success', text2: `${participant.firstName} has signed the waiver.` });
          } catch {}
        }),
      );
    poll();
    const timer = setInterval(poll, GUEST_WAIVER_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pendingWaiverKey]);

  const updateParticipant = (participantId: string, patch: Partial<Participant>) =>
    setParticipants(prev => prev.map(p => (p.id === participantId ? { ...p, ...patch } : p)));

  const isValid =
    !waiverLoadFailed &&
    participants.length > 0 &&
    participants.every(p => !waiverData?.required || p.waiverSigned);

  const userLatitude = locationBlocked ? undefined : userInfo?.latitude;
  const userLongitude = locationBlocked ? undefined : userInfo?.longitude;
  const distanceMiles = getCheckinDistanceMiles(
    userLatitude,
    userLongitude,
    clubInfo?.address?.latitude,
    clubInfo?.address?.longitude,
  );
  const isCheckinWindowOpenNow = useCheckinWindowOpen(
    reservation?.startTime,
    clubInfo?.checkinLeadTime ?? 10,
  );
  const checkinLeadTimeMinutes = clubInfo?.checkinLeadTime ?? 10;
  const graceTimeMinutes = clubInfo?.gracePeriod ?? 15;
  const isWithinCheckinGracePeriod = moment().isBetween(
    moment(reservation?.startTime).subtract(checkinLeadTimeMinutes, 'minutes'),
    moment(reservation?.startTime).add(graceTimeMinutes, 'minutes'),
    undefined,
    '[]',
  );
  const isLocationMissing =
    !!clubInfo?.selfCheckin && !impersonate && !isFacilityAdmin && distanceMiles == null;
  const canSelfCheckin = (() => {
    if (!isCheckinWindowOpenNow) return false;
    if (!clubInfo?.selfCheckin) return true;
    return (
      isWithinCheckinGracePeriod &&
      (isFacilityAdmin ||
        isWithinCheckinLimit(
          distanceMiles,
          resolveCheckinDistanceLimit(clubInfo?.checkinDistance),
          !!impersonate,
        ))
    );
  })();
  const showLocationNotice =
    isLocationMissing && isCheckinWindowOpenNow && isWithinCheckinGracePeriod;

  const showParticipantQr = async (participant: Participant) => {
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setQrParticipant(participant);
    setQrLink(null);
    setIsLoadingQr(true);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: {
          deliveryMethod: 'qr',
          guest: {
            name: `${participant.firstName} ${participant.lastName ?? ''}`.trim(),
            email: participant.email,
            phone: participant.phone,
          },
          ...(participant.userId != null ? { userId: participant.userId } : {}),
        },
      });
      if (res?.success && res.url) {
        const token = extractWaiverToken(res.url);
        if (token) updateParticipant(participant.id, { waiverToken: token });
        setQrLink(res.url);
      } else {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrParticipant(null);
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
      setQrParticipant(null);
    } finally {
      setIsLoadingQr(false);
    }
  };

  const sendViaEmail = async (participant: Participant) => {
    if (!participant.email) {
      Toast.show({ type: 'error', text2: 'No email address on file.' });
      return;
    }
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setSendingEmailId(participant.id);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: {
          deliveryMethod: 'email',
          guest: {
            name: `${participant.firstName} ${participant.lastName ?? ''}`.trim(),
            email: participant.email,
            phone: participant.phone,
          },
          ...(participant.userId != null ? { userId: participant.userId } : {}),
        },
      });
      const token = extractWaiverToken(res?.url);
      if (token) updateParticipant(participant.id, { waiverToken: token });
      if (res?.success) {
        Toast.show({ type: 'success', text2: 'Waiver sent successfully via Email.' });
      } else {
        Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleSign = (participant: Participant) => setSigningParticipant(participant);

  const extractGuestTokenFromUrl = (url: string) => {
    const match = url.match(/[?&]token=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  };

  const submitSignature = async (payload: any) => {
    if (!signingParticipant) return;
    if (!clubInfo?.id || !waiverData?.waiver?.id) return;

    setIsSubmittingSignature(true);
    try {
      if (signingParticipant.isSelf) {
        await signWaiverAction({
          waiverId: waiverData.waiver.id,
          data: {
            participantType: 'member',
            userId: userInfo?.userId,
            facilityId: clubInfo.id,
            signatureType: payload.signatureType,
            signatureBase64: payload.signatureBase64,
            signatureText: payload.signatureText,
            filledData: payload.filledData,
          },
        });
      } else {
        const sendRes = await sendGuestWaiverAction({
          clubId: clubInfo.id,
          waiverId: waiverData.waiver.id,
          data: {
            deliveryMethod: 'qr',
            guest: {
              name: `${signingParticipant.firstName} ${signingParticipant.lastName ?? ''}`.trim(),
              email: signingParticipant.email,
              phone: signingParticipant.phone,
            },
            userId: signingParticipant.userId,
          },
        });
        const token = sendRes?.url ? extractGuestTokenFromUrl(sendRes.url) : null;
        if (!token) {
          Toast.show({
            type: 'error',
            text2: 'A waiver link was already sent to this participant. Ask them to complete it, or resend via Email/QR.',
          });
          return;
        }
        await signGuestWaiverAction({
          token,
          data: {
            signatureBase64: payload.signatureBase64,
            filledData: payload.filledData,
          },
        });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to sign the waiver. Please try again.' });
      return;
    } finally {
      setIsSubmittingSignature(false);
    }

    updateParticipant(signingParticipant.id, { waiverSigned: true });
    setSigningParticipant(null);
  };

  const handleCheckIn = async () => {
    if (!isValid || !clubInfo?.id || !reservation?.id || isCheckingInRef.current) return;
    if (!canSelfCheckin) {
      Toast.show({
        type: 'error',
        text2: isLocationMissing
          ? 'We could not confirm your location. Turn on location access and try again.'
          : 'You are outside the check-in window or too far from the club.',
      });
      return;
    }
    isCheckingInRef.current = true;
    setIsCheckingIn(true);
    try {
      await updateReservationCourtAction(clubInfo.id, {
        id: reservation.id,
        status: 2,
        checkinDate: moment().format('YYYY-MM-DD HH:mm:ss'),
        latitude: userLatitude !== '' ? userLatitude : undefined,
        longitude: userLongitude !== '' ? userLongitude : undefined,
      } as any);
      if (!isMountedRef.current) return;
      navigation.replace('ReservationCheckinSuccess', {
        participants: participants.map(p => ({
          id: p.id,
          firstName: p.firstName,
          lastName: p.lastName,
          profileImage: p.profileImage,
        })),
        summary: {
          startTimeLabel,
          endTimeLabel,
          price: reservation?.payments?.[0]?.amount,
          courtName: reservation?.resource?.name,
          courtRules: reservation?.resource?.description,
        },
      });
    } catch (err) {
      const message = getCheckinErrorMessage(err);
      Toast.show({
        type: 'error',
        text2:
          message === 'WAIVER_REQUIRED'
            ? 'Please sign the club waiver to check in.'
            : message || 'Check-in failed. Please try again.',
      });
    } finally {
      isCheckingInRef.current = false;
      if (isMountedRef.current) setIsCheckingIn(false);
    }
  };

  const startTimeLabel = reservation?.startTime
    ? moment(reservation.startTime).format('MMM D, h:mm A')
    : '';
  const endTimeLabel = reservation?.endTime ? moment(reservation.endTime).format('h:mm A') : '';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={myColors.white} barStyle="dark-content" />
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable hitSlop={20} onPress={() => navigation.goBack()}>
            <BackSvg />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Check-In: {startTimeLabel}
            {endTimeLabel ? ` - ${endTimeLabel}` : ''}
          </Text>
        </View>
      </SafeAreaView>

      {reservation ? (
        <View style={styles.summaryCard}>
          <FastImage style={styles.summaryImg} source={require('../../assets/images/reserveInfo.png')} />
          <View style={styles.summaryFooter}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTime}>
                {startTimeLabel}
                {endTimeLabel ? ` - ${endTimeLabel}` : ''}
              </Text>
              {reservation?.payments?.[0]?.amount != null ? (
                <View style={styles.summaryPriceRow}>
                  <BillSvg color={myColors.white} />
                  <Text style={styles.summaryPriceTxt}>${reservation.payments[0].amount}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.summaryCourtRow}>
              <CourtSvg color={myColors.white} />
              <Text style={styles.summaryCourtTxt}>{reservation?.resource?.name}</Text>
              {reservation?.resource?.description ? (
                <Pressable
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() =>
                    SheetManager.show('court-rules-sheet', {
                      payload: {
                        courtName: reservation?.resource?.name,
                        rules: reservation?.resource?.description,
                      },
                    })
                  }
                  style={styles.rulesBtn}>
                  <View style={styles.rulesInfoCircle}>
                    <Text style={styles.rulesInfoTxt}>i</Text>
                  </View>
                  <Text style={styles.rulesTxt}>Rules</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.heading}>Players:</Text>

        {isLoading ? (
          <ActivityIndicator color={myColors.primary} style={{ marginTop: normalize(24) }} />
        ) : (
          <View style={{ width: '100%', gap: normalize(20) }}>
            {participants.map(item => (
              <ParticipantCard
                key={item.id}
                item={item}
                onSendEmail={() => sendViaEmail(item)}
                isSendingEmail={sendingEmailId === item.id}
                onShowQr={() => showParticipantQr(item)}
                isWaiverReady={!isLoadingWaiver && !!waiverData?.waiver?.id}
                onSign={() => handleSign(item)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {waiverLoadFailed ? (
          <TouchableOpacity
            onPress={() => setWaiverRetryKey(k => k + 1)}
            style={{ alignItems: 'center', marginBottom: normalize(8) }}>
            <Text style={{ color: myColors.error }}>
              Couldn't verify the waiver requirement. Tap to retry.
            </Text>
          </TouchableOpacity>
        ) : null}
        {showLocationNotice ? <LocationRecoveryNotice status={locationStatus} /> : null}
        <Button
          style={{ width: '100%' }}
          onPress={handleCheckIn}
          disabled={!isValid || isCheckingIn || isLoadingWaiver || !canSelfCheckin}
          title="Check In"
        />
      </View>

      <Modal
        visible={!!qrParticipant}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setQrParticipant(null);
          setQrLink(null);
        }}>
        <Pressable
          style={styles.qrBackdrop}
          onPress={() => {
            setQrParticipant(null);
            setQrLink(null);
          }}>
          <Pressable style={styles.qrSheet}>
            <View style={styles.qrSheetHeader}>
              <Text style={styles.qrTitle}>Waiver Access</Text>
              <Pressable
                onPress={() => {
                  setQrParticipant(null);
                  setQrLink(null);
                }}
                hitSlop={10}
                style={styles.qrCloseBtn}>
                <CloseSvg />
              </Pressable>
            </View>
            <Text style={styles.qrHint}>Ask them to scan this QR code to complete the waiver.</Text>
            <View style={styles.qrBox}>
              {isLoadingQr ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : qrParticipant && qrLink ? (
                <QRCode value={qrLink} size={normalize(160)} color={myColors.primary} />
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <SignWaiverModal
        visible={!!signingParticipant}
        guest={
          signingParticipant
            ? {
                id: signingParticipant.id,
                firstName: signingParticipant.firstName,
                lastName: signingParticipant.lastName ?? '',
                email: signingParticipant.email ?? '',
                phone: signingParticipant.phone ?? '',
                gender: '',
                dob: '',
                isChild: false,
                confirmed: true,
                waiverSigned: signingParticipant.waiverSigned,
              }
            : null
        }
        clubName={clubInfo?.name}
        waiver={waiverData?.waiver}
        additionalWaivers={waiverData?.additionalWaivers}
        isLoadingWaiver={isLoadingWaiver}
        isSubmitting={isSubmittingSignature}
        onClose={() => setSigningParticipant(null)}
        onSubmit={submitSignature}
      />
    </SafeAreaView>
  );
};

export default ReservationCheckin;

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
    paddingBottom: normalize(16),
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingHorizontal: normalize(16),
  },
  headerTitle: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  summaryCard: {
    marginHorizontal: normalize(16),
    borderRadius: normalize(12),
    overflow: 'hidden',
  },
  summaryImg: {
    width: '100%',
    height: normalize(110),
  },
  summaryFooter: {
    backgroundColor: myColors.primary,
    padding: normalize(16),
    gap: normalize(8),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTime: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.white,
  },
  summaryPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  summaryPriceTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.white,
  },
  summaryCourtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  summaryCourtTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.white,
  },
  rulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  rulesInfoCircle: {
    width: normalize(16),
    height: normalize(16),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rulesInfoTxt: {
    fontFamily: font[700],
    fontSize: normalize(10),
    color: myColors.white,
  },
  rulesTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.white,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    alignItems: 'flex-start',
    paddingHorizontal: normalize(24),
    paddingTop: normalize(24),
    paddingBottom: normalize(40),
  },
  heading: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginBottom: normalize(20),
  },
  card: {
    width: '100%',
    backgroundColor: myColors.white,
    borderRadius: normalize(8),
    padding: normalize(12),
    gap: normalize(8),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  cardRow: {
    flexDirection: 'row',
    gap: normalize(8),
    alignItems: 'center',
  },
  cardAvatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardAvatarInitials: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  cardName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  cardGenderBadge: {
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
  },
  cardGenderTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  cardDetail: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  bannerSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
  },
  bannerSuccessTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.darkGreen,
  },
  bannerWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(6),
    backgroundColor: myColors.toastWarningBg,
    borderRadius: normalize(4),
    paddingLeft: normalize(8),
    paddingRight: normalize(12),
    paddingVertical: normalize(6),
  },
  bannerWarningTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#722522',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  actionBtn: {
    flex: 1,
    height: normalize(40),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(8),
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: normalize(6),
  },
  actionBtnDisabled: {
    borderColor: myColors.neutral90,
  },
  actionTxtDisabled: {
    color: myColors.neutral70,
  },
  actionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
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
  qrBackdrop: {
    flex: 1,
    backgroundColor: '#00000070',
    justifyContent: 'flex-end',
  },
  qrSheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(24),
    paddingBottom: normalize(40),
  },
  qrSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(12),
  },
  qrCloseBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTitle: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  qrHint: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(8),
  },
  qrBox: {
    alignSelf: 'center',
    marginTop: normalize(24),
    padding: normalize(21),
    backgroundColor: myColors.white,
    borderRadius: normalize(14),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
  },
});
