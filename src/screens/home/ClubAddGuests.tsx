import moment from 'moment';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { BackSvg, CloseSvg, ProgramCalendarSvg, TickSvg } from '../../assets/icons';
import Plus from '../../assets/icons/svg/Plus';
import Button from '../../components/Button';
import DateField from '../../components/DateField';
import DropdownComponent from '../../components/DropdownComponent';
import GuestCard from '../../components/GuestCard';
import Input from '../../components/TextInput';
import Toggle from '../../components/Toggle';
import font from '../../constants/font.style';
import { genders } from '../../constants/data';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import { useAppSelector } from '../../redux/hooks';
import {
  checkEmailAvailabilityAction,
  checkinClubAction,
  getGuestWaiverStatusAction,
  getWaiverCheckinAction,
  sendGuestWaiverAction,
} from '../../services/V1/actions';
import { GetWaiverCheckinResType } from '../../services/V1/response';
import { getUserSocket } from '../../services/socket';
import { validateEmail } from '../../utils/functions';
import SignWaiverModal from '../checkins/SignWaiverModal';
import {
  FACILITY_MEMBER_EMAIL_MESSAGE,
  GuestType,
  buildCheckinGuests,
  getGuestEmailConflict,
  getGuestLimit,
  isValidGuestPhone,
  normalizeGuestEmail,
} from '../checkins/guestUtils';
import {
  GUEST_WAIVER_POLL_MS,
  GuestWaiverSignedPayload,
  extractWaiverToken,
  findSignedGuest,
  getPendingWaiverTokens,
} from '../checkins/guestWaiverStatus';

const generateUUID = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

const emptyGuest = (): GuestType => ({
  id: generateUUID(),
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  gender: '',
  dob: '',
  isChild: false,
  confirmed: false,
  waiverSigned: false,
});

type GuestFieldErrors = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  gender?: string;
};

const getGuestFieldErrors = (g: GuestType, emailConflict?: string): GuestFieldErrors => {
  const errors: GuestFieldErrors = {};
  if (!g.firstName?.trim()) errors.firstName = 'First name is required.';
  if (!g.lastName?.trim()) errors.lastName = 'Last name is required.';
  if (!g.email?.trim()) errors.email = 'Email is required.';
  else if (!validateEmail(g.email.trim())) errors.email = 'Enter a valid email.';
  else if (emailConflict) errors.email = emailConflict;
  if (!isValidGuestPhone(g.phone)) errors.phone = 'Enter a valid phone number.';
  if (!g.gender) errors.gender = 'Gender is required.';
  return errors;
};

const getGuestValidationError = (g: GuestType) => {
  const errors = getGuestFieldErrors(g);
  return errors.firstName ?? errors.lastName ?? errors.email ?? errors.phone ?? errors.gender ?? null;
};

const isSameGuestDetails = (a: GuestType, b: GuestType) =>
  a.firstName === b.firstName &&
  a.lastName === b.lastName &&
  a.email === b.email &&
  a.phone === b.phone &&
  a.gender === b.gender;

const ClubAddGuests = ({ navigation }: { navigation: any }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs, userMemberships } = useAppSelector(state => state.userReducer);
  const abortSignal = useAbortOnUnmount();

  const [guests, setGuests] = useState<GuestType[]>([emptyGuest()]);
  const [guestErrors, setGuestErrors] = useState<Record<string, GuestFieldErrors>>({});
  const [waiverData, setWaiverData] = useState<GetWaiverCheckinResType | null>(null);
  const [isLoadingWaiver, setIsLoadingWaiver] = useState(false);
  const [sendingSmsGuestId, setSendingSmsGuestId] = useState<string | null>(null);
  const [sendingEmailGuestId, setSendingEmailGuestId] = useState<string | null>(null);
  const [qrGuest, setQrGuest] = useState<GuestType | null>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [signingGuest, setSigningGuest] = useState<GuestType | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  const guestLimit = useMemo(() => {
    const club = (userClubs as any[] | undefined)?.find(x => x.facilityId == clubInfo?.id);
    const membership = (userMemberships as any[] | undefined)?.find(
      (m: any) =>
        m?.membership?.facilityMembership?.facilityId == clubInfo?.id &&
        m?.endTime > moment().unix(),
    )?.membership?.facilityMembership;
    return getGuestLimit({
      allowGuest: clubInfo?.allowGuest,
      maxGuest: membership?.maxGuest,
      guestMaxLimit: clubInfo?.guestMaxLimit,
      passCount: club?.passCount,
    });
  }, [userClubs, userMemberships, clubInfo?.id, clubInfo?.allowGuest, clubInfo?.guestMaxLimit]);

  const memberEmailCache = useRef(new Map<string, Promise<boolean | null>>());
  const guestsRef = useRef<GuestType[]>(guests);
  useEffect(() => {
    guestsRef.current = guests;
  }, [guests]);

  useEffect(() => {
    if (!clubInfo?.id) return;
    setIsLoadingWaiver(true);
    getWaiverCheckinAction({ clubId: clubInfo.id, signal: abortSignal })
      .then(res => setWaiverData(res ?? null))
      .catch(() => setWaiverData(null))
      .finally(() => setIsLoadingWaiver(false));
  }, [clubInfo?.id]);

  const waiverId = waiverData?.waiver?.id;

  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onGuestWaiverSigned = (data: GuestWaiverSignedPayload) => {
      const match = findSignedGuest(guestsRef.current, data, clubInfo?.id, waiverId);
      if (match) {
        updateGuest(match.id, { waiverSigned: true });
        Toast.show({ type: 'success', text2: `${match.firstName} has signed the waiver.` });
      }
    };
    socket.on('guest_waiver:signed', onGuestWaiverSigned);

    return () => {
      socket.off('guest_waiver:signed', onGuestWaiverSigned);
    };
  }, [userInfo?.userId, clubInfo?.id, waiverId]);

  const pendingWaiverKey = getPendingWaiverTokens(guests)
    .map(({ id, token }) => `${id}:${token}`)
    .join('|');

  useEffect(() => {
    if (!pendingWaiverKey) return;
    let cancelled = false;
    const poll = () =>
      Promise.all(
        getPendingWaiverTokens(guestsRef.current).map(async ({ id, token }) => {
          try {
            const signed = await getGuestWaiverStatusAction(token);
            if (cancelled || !signed) return;
            const guest = guestsRef.current.find(g => g.id === id);
            if (!guest || guest.waiverSigned || guest.waiverToken !== token) return;
            updateGuest(id, { waiverSigned: true });
            Toast.show({ type: 'success', text2: `${guest.firstName} has signed the waiver.` });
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

  const updateGuest = (id: string, patch: Record<string, any>) =>
    setGuests(prev => prev.map(g => (g.id === id ? { ...g, ...patch } : g)));

  const removeGuest = (id: string) => {
    setGuests(prev => prev.filter(g => g.id !== id));
    setGuestErrors(prev => {
      if (!prev[id]) return prev;
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const showGuestLimitReached = () =>
    Toast.show({
      type: 'error',
      text2:
        guestLimit > 0
          ? `You can add up to ${guestLimit} guest${guestLimit === 1 ? '' : 's'}.`
          : 'Guests are not available for your account.',
    });

  const updateGuestField = (id: string, patch: Record<string, any>) => {
    const changesIdentity = ['firstName', 'lastName', 'email'].some(key => key in patch);
    updateGuest(
      id,
      changesIdentity
        ? {
            ...patch,
            waiverSigned: false,
            waiverToken: undefined,
            waiverSignatureBase64: undefined,
          }
        : patch,
    );
    setGuestErrors(prev => {
      if (!prev[id]) return prev;
      const next = { ...prev[id] };
      Object.keys(patch).forEach(key => delete (next as any)[key]);
      return { ...prev, [id]: next };
    });
  };

  const setGuestEmailError = (id: string, message: string) =>
    setGuestErrors(prev => ({ ...prev, [id]: { ...prev[id], email: message } }));

  const isFacilityMemberEmail = (email: string) => {
    const key = normalizeGuestEmail(email);
    const cached = memberEmailCache.current.get(key);
    if (cached) return cached;
    const request = checkEmailAvailabilityAction(key, clubInfo?.id).then(status => {
      if (status === null) memberEmailCache.current.delete(key);
      return status === null ? null : status === 1;
    });
    memberEmailCache.current.set(key, request);
    return request;
  };

  const checkGuestEmail = async (id: string) => {
    const guest = guestsRef.current.find(g => g.id === id);
    const email = guest?.email.trim();
    if (!guest || !email || !validateEmail(email)) return;
    const conflict = getGuestEmailConflict(guest, guestsRef.current, userInfo?.email);
    if (conflict) {
      setGuestEmailError(id, conflict);
      return;
    }
    const isMember = await isFacilityMemberEmail(email);
    const current = guestsRef.current.find(g => g.id === id);
    if (isMember && current && normalizeGuestEmail(current.email) === normalizeGuestEmail(email)) {
      setGuestEmailError(id, FACILITY_MEMBER_EMAIL_MESSAGE);
    }
  };

  const confirmGuest = async (id: string) => {
    const guest = guests.find(g => g.id === id);
    if (!guest) return false;
    if (guests.indexOf(guest) >= guestLimit) {
      showGuestLimitReached();
      return false;
    }
    const fieldErrors = getGuestFieldErrors(
      guest,
      getGuestEmailConflict(guest, guests, userInfo?.email),
    );
    if (Object.keys(fieldErrors).length > 0) {
      setGuestErrors(prev => ({ ...prev, [id]: fieldErrors }));
      return false;
    }
    const isMember = await isFacilityMemberEmail(guest.email);
    const current = guestsRef.current.find(g => g.id === id);
    if (!current || !isSameGuestDetails(current, guest)) return false;
    if (isMember) {
      setGuestEmailError(id, FACILITY_MEMBER_EMAIL_MESSAGE);
      return false;
    }
    setGuestErrors(prev => ({ ...prev, [id]: {} }));
    updateGuest(id, { confirmed: true });
    return true;
  };

  const addGuest = async () => {
    const results = await Promise.all(guests.filter(g => !g.confirmed).map(g => confirmGuest(g.id)));
    if (!results.every(Boolean)) return;
    if (guestsRef.current.length >= guestLimit) {
      showGuestLimitReached();
      return;
    }
    setGuests(prev => (prev.length >= guestLimit ? prev : [...prev, emptyGuest()]));
  };

  const isGuestsFormValid =
    guests.length > 0 &&
    guests.length <= guestLimit &&
    guests.every(
      g =>
        g.confirmed &&
        !getGuestValidationError(g) &&
        (!waiverData?.required || g.waiverSigned),
    );

  const showGuestQr = async (guest: GuestType) => {
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setQrGuest(guest);
    setQrLink(null);
    setIsLoadingQr(true);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: {
          deliveryMethod: 'qr',
          guest: {
            name: `${guest.firstName} ${guest.lastName}`.trim(),
            email: guest.email,
            phone: guest.phone,
            isChild: guest.isChild,
          },
        },
      });
      if (res?.success && res.url) {
        const token = extractWaiverToken(res.url);
        if (token) updateGuest(guest.id, { waiverToken: token });
        setQrLink(res.url);
      } else {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrGuest(null);
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
      setQrGuest(null);
    } finally {
      setIsLoadingQr(false);
    }
  };

  const sendWaiverViaSms = async (guest: GuestType) => {
    if (!guest.phone) {
      Toast.show({ type: 'error', text2: 'This guest has no phone number.' });
      return;
    }
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setSendingSmsGuestId(guest.id);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: {
          deliveryMethod: 'sms',
          guest: {
            name: `${guest.firstName} ${guest.lastName}`.trim(),
            email: guest.email,
            phone: guest.phone,
            isChild: guest.isChild,
          },
        },
      });
      const token = extractWaiverToken(res?.url);
      if (token) updateGuest(guest.id, { waiverToken: token });
      if (res?.success) {
        Toast.show({
          type: 'success',
          text2:
            res.status === 'resent'
              ? `Waiver link resent to ${guest.firstName}.`
              : `Waiver link sent to ${guest.firstName}.`,
        });
      } else {
        Toast.show({ type: 'error', text2: 'Failed to send waiver SMS. Please try again.' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to send waiver SMS. Please try again.' });
    } finally {
      setSendingSmsGuestId(null);
    }
  };

  const sendWaiverViaEmail = async (guest: GuestType) => {
    if (!guest.email) {
      Toast.show({ type: 'error', text2: 'This guest has no email address.' });
      return;
    }
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setSendingEmailGuestId(guest.id);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: {
          deliveryMethod: 'email',
          guest: {
            name: `${guest.firstName} ${guest.lastName}`.trim(),
            email: guest.email,
            phone: guest.phone,
            isChild: guest.isChild,
          },
        },
      });
      const token = extractWaiverToken(res?.url);
      if (token) updateGuest(guest.id, { waiverToken: token });
      if (res?.success) {
        Toast.show({
          type: 'success',
          text2:
            res.status === 'resent'
              ? `Waiver link resent to ${guest.firstName}.`
              : `Waiver link sent to ${guest.firstName}.`,
        });
      } else {
        Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
    } finally {
      setSendingEmailGuestId(null);
    }
  };

  const handleCheckIn = async () => {
    if (!isGuestsFormValid || isCheckingIn || !clubInfo?.id || !userInfo?.userId) return;
    setIsCheckingIn(true);
    try {
      const res = await checkinClubAction({
        clubId: clubInfo.id,
        userId: userInfo.userId,
        guests: buildCheckinGuests(guests),
      });
      if (!res) {
        Toast.show({ type: 'error', text2: 'Check-in failed. Please try again.' });
        return;
      }
      navigation.replace('ClubCheckinFamilySuccess', {
        members: [
          {
            id: String(userInfo.userId),
            firstName: userInfo.firstName,
            profileImage: userInfo.profileImage,
          },
        ],
        guests: guests.map(g => ({ id: g.id, firstName: g.firstName, lastName: g.lastName })),
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: err?.message || 'Check-in failed. Please try again.',
      });
    } finally {
      setIsCheckingIn(false);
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
          <Text style={styles.headerTitle}>Add Guests</Text>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.heading}>Add Guests</Text>

        <View style={{ width: '100%', gap: normalize(20) }}>
          {guests.map(item =>
            item.confirmed ? (
              <GuestCard
                key={item.id}
                item={item}
                onEdit={() => updateGuest(item.id, { confirmed: false })}
                onDelete={() => removeGuest(item.id)}
                onSendSms={() => sendWaiverViaSms(item)}
                isSendingSms={sendingSmsGuestId === item.id}
                onSendEmail={() => sendWaiverViaEmail(item)}
                isSendingEmail={sendingEmailGuestId === item.id}
                onShowQr={() => showGuestQr(item)}
                onSign={() => setSigningGuest(item)}
              />
            ) : (
              <View style={{ width: '100%', gap: normalize(12) }} key={item.id}>
                <View style={{ flexDirection: 'row', gap: normalize(8), alignItems: 'flex-start' }}>
                  <Input
                    placeholder="Name"
                    value={item.firstName}
                    containerStyle={{ flex: 1 }}
                    errTxt={guestErrors[item.id]?.firstName}
                    onChangeText={e => updateGuestField(item.id, { firstName: e })}
                  />
                  <TouchableOpacity
                    onPress={() => confirmGuest(item.id)}
                    style={styles.confirmBtn}>
                    <TickSvg color={myColors.white} />
                  </TouchableOpacity>
                </View>
                <Input
                  placeholder="Last Name"
                  value={item.lastName}
                  errTxt={guestErrors[item.id]?.lastName}
                  onChangeText={e => updateGuestField(item.id, { lastName: e })}
                />
                <Input
                  placeholder="Email"
                  keyboardType="email-address"
                  value={item.email}
                  errTxt={guestErrors[item.id]?.email}
                  onBlur={() => checkGuestEmail(item.id)}
                  onChangeText={e => updateGuestField(item.id, { email: e })}
                />
                <Input
                  placeholder="Phone Number"
                  keyboardType="number-pad"
                  value={item.phone}
                  errTxt={guestErrors[item.id]?.phone}
                  onChangeText={e => updateGuestField(item.id, { phone: e })}
                />
                <View>
                  <DropdownComponent
                    data={genders}
                    disabled={false}
                    label="Gender competition"
                    placeHolder="Select"
                    value={genders.find(g => g.value === item.gender)}
                    onValueChange={g => updateGuestField(item.id, { gender: g.value })}
                    containerStyle={{ padding: 0 }}
                  />
                  {guestErrors[item.id]?.gender ? (
                    <Text style={styles.fieldErrorTxt}>{guestErrors[item.id]?.gender}</Text>
                  ) : null}
                </View>
                <DateField
                  label="Date of Birth (Optional)"
                  value={item.dob}
                  maxDate={moment().format('YYYY-MM-DD')}
                  onChange={date => updateGuest(item.id, { dob: date })}
                  icon={<ProgramCalendarSvg width={normalize(18)} height={normalize(18)} />}
                />
                <View style={styles.childRow}>
                  <Text style={styles.childTxt}>Is a Child</Text>
                  <Toggle
                    value={item.isChild}
                    onValueChange={v => updateGuest(item.id, { isChild: v })}
                  />
                </View>
              </View>
            ),
          )}
        </View>

        <TouchableOpacity
          onPress={addGuest}
          style={[styles.addGuestBtn, guests.length >= guestLimit && styles.addGuestBtnDisabled]}>
          <Plus color={myColors.primary} />
          <Text style={styles.addGuestTxt}>Add another guest</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          style={{ width: '100%' }}
          onPress={handleCheckIn}
          disabled={!isGuestsFormValid}
          isLoading={isCheckingIn}
          title="Check In"
        />
      </View>

      <Modal
        visible={!!qrGuest}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setQrGuest(null);
          setQrLink(null);
        }}>
        <Pressable
          style={styles.qrBackdrop}
          onPress={() => {
            setQrGuest(null);
            setQrLink(null);
          }}>
          <Pressable style={styles.qrSheet}>
            <View style={styles.qrSheetHeader}>
              <Text style={styles.qrTitle}>Guest Waiver Access</Text>
              <Pressable
                onPress={() => {
                  setQrGuest(null);
                  setQrLink(null);
                }}
                hitSlop={10}
                style={styles.qrCloseBtn}>
                <CloseSvg />
              </Pressable>
            </View>
            <Text style={styles.qrHint}>
              Ask your guest to scan this QR code to complete the waiver.
            </Text>
            <View style={styles.qrBox}>
              {isLoadingQr ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : qrGuest && qrLink ? (
                <QRCode value={qrLink} size={normalize(160)} color={myColors.primary} />
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <SignWaiverModal
        visible={!!signingGuest}
        guest={signingGuest}
        clubName={clubInfo?.name}
        waiver={waiverData?.waiver}
        additionalWaivers={waiverData?.additionalWaivers}
        isLoadingWaiver={isLoadingWaiver}
        onClose={() => setSigningGuest(null)}
        onSubmit={payload => {
          if (signingGuest) {
            updateGuest(signingGuest.id, {
              waiverSigned: true,
              waiverSignatureBase64: payload.signatureBase64,
            });
          }
          setSigningGuest(null);
        }}
      />
    </SafeAreaView>
  );
};

export default ClubAddGuests;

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
  confirmBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(2),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  childTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  fieldErrorTxt: {
    paddingStart: normalize(5),
    paddingTop: normalize(4),
    color: myColors.error40,
    fontSize: normalize(12),
  },
  addGuestBtn: {
    flexDirection: 'row',
    gap: normalize(4),
    marginTop: normalize(20),
    backgroundColor: myColors.primary99,
    height: normalize(48),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(16),
    alignSelf: 'flex-start',
  },
  addGuestTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
    textAlign: 'center',
  },
  addGuestBtnDisabled: {
    opacity: 0.5,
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
