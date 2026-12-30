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
import FastImage from '@d11/react-native-fast-image';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { BackSvg, CloseSvg, TickSvg, TimerWarningSvg } from '../../assets/icons';
import Button from '../../components/Button';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import font from '../../constants/font.style';
import { genders } from '../../constants/data';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import { useAppSelector } from '../../redux/hooks';
import {
  checkinClubAction,
  getGuestWaiverStatusAction,
  getMembershipMembersAction,
  getWaiverSettingsAction,
  sendGuestWaiverAction,
  signWaiverAction,
} from '../../services/V1/actions';
import { GetWaiverCheckinResType } from '../../services/V1/response';
import { getUserSocket } from '../../services/socket';
import SignWaiverModal, { SignaturePayload } from '../checkins/SignWaiverModal';
import { findSignedFamilyMember, FamilyWaiverSignedPayload } from '../checkins/familyWaiverStatus';
import {
  extractWaiverToken,
  getPendingWaiverTokens,
  GUEST_WAIVER_POLL_MS,
} from '../checkins/guestWaiverStatus';

const FamilyMemberCard = ({
  item,
  selected,
  onToggleSelect,
  onSendSms,
  isSendingSms,
  onSendEmail,
  isSendingEmail,
  onShowQr,
  isWaiverReady,
  onSign,
}: {
  item: any;
  selected: boolean;
  onToggleSelect: () => void;
  onSendSms: () => void;
  isSendingSms?: boolean;
  onSendEmail: () => void;
  isSendingEmail?: boolean;
  onShowQr: () => void;
  isWaiverReady: boolean;
  onSign: () => void;
}) => {
  const genderCode = genders.find(g => g.value === item.gender)?.code;

  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        {item.profileImage ? (
          <FastImage style={styles.cardAvatar} source={{ uri: item.profileImage }} />
        ) : (
          <View style={[styles.cardAvatar, styles.cardAvatarPlaceholder]}>
            <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={styles.cardNameRow}>
            <Text style={styles.cardName}>
              {item.firstName} {item.lastName}
            </Text>
            {genderCode ? (
              <View style={styles.cardGenderBadge}>
                <Text style={styles.cardGenderTxt}>{genderCode}</Text>
              </View>
            ) : null}
          </View>
          {item.email ? <Text style={styles.cardDetail}>{item.email}</Text> : null}
          {item.phone ? <Text style={styles.cardDetail}>{item.phone}</Text> : null}
        </View>
        <TouchableOpacity
          onPress={onToggleSelect}
          style={[styles.selectBox, selected && styles.selectBoxChecked]}>
          {selected ? <TickSvg color={myColors.white} /> : null}
        </TouchableOpacity>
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
            <TouchableOpacity
              onPress={onSendSms}
              disabled
              style={[styles.actionBtn, styles.actionBtnDisabled]}>
              <Text style={[styles.actionTxt, styles.actionTxtDisabled]}>
                Send Via SMS
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSendEmail}
              disabled={isSendingEmail || !isWaiverReady}
              style={[
                styles.actionBtn,
                (isSendingEmail || !isWaiverReady) && styles.actionBtnDisabled,
              ]}>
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
              style={[styles.actionBtn, !isWaiverReady && styles.actionBtnDisabled]}>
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

// Mirrors admin's guest-waiver flow (checkins/index.tsx / ClubAddGuests.tsx)
// but for real family-member accounts instead of ad-hoc guests: no add/edit
// form, just select-to-include + waiver delivery/signing, then a real
// checkinClubAction call per selected member.
const ClubCheckinFamily = ({ navigation }: { navigation: any }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userMemberships } = useAppSelector(state => state.userReducer);
  const abortSignal = useAbortOnUnmount();

  const [members, setMembers] = useState<any[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [waiverData, setWaiverData] = useState<GetWaiverCheckinResType | null>(null);
  const [isLoadingWaiver, setIsLoadingWaiver] = useState(false);
  const [sendingSmsId, setSendingSmsId] = useState<string | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [qrMember, setQrMember] = useState<any>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [signingMember, setSigningMember] = useState<any>(null);
  const [sentBanner, setSentBanner] = useState<{ method: string } | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isSigningWaiver, setIsSigningWaiver] = useState(false);

  // This IS the current user's own UserMembershipEntity row — id/master are
  // siblings of .membership at the top level (see index.tsx for why
  // membership.users[] is deliberately not used — it's a known-broken
  // relation on the backend).
  const selfMembershipRow = userMemberships?.find(
    (m: any) => m.membership?.facilityMembership?.facilityId === clubInfo?.id,
  );
  const masterMembershipId = selfMembershipRow
    ? selfMembershipRow.master === 1
      ? selfMembershipRow.id
      : selfMembershipRow.master
    : undefined;

  const membersRef = useRef<any[]>(members);
  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    if (!masterMembershipId) {
      setMembersLoaded(true);
      return;
    }
    setIsLoadingMembers(true);
    getMembershipMembersAction({ membershipId: masterMembershipId, signal: abortSignal })
      .then((res: any) => {
        const rows = res?.data ?? [];
        const infoById = new Map((res?.config?.userInfo ?? []).map((u: any) => [u.id, u]));
        const mapped = rows
          .map((r: any) => ({ u: infoById.get(r.userId) as any, waiverSigned: !!r.waiverSigned }))
          .filter(({ u }: any) => u && u.id !== userInfo?.userId)
          .map(({ u, waiverSigned }: any) => ({
            id: String(u.id),
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email,
            phone: u.phone,
            gender: genders.find(g => g.code === u.gender?.code)?.value ?? '',
            dob: '',
            isChild: false,
            memberType: rows.find((r: any) => r.userId === u.id)?.memberType,
            profileImage: u.profileImage,
            selected: true,
            waiverSigned,
          }));
        setMembers(mapped);
      })
      .catch(() => setMembers([]))
      .finally(() => {
        setIsLoadingMembers(false);
        setMembersLoaded(true);
      });
  }, [masterMembershipId, userInfo?.userId]);

  useEffect(() => {
    if (!clubInfo?.id) return;
    setIsLoadingWaiver(true);
    getWaiverSettingsAction({ clubId: clubInfo.id, signal: abortSignal })
      .then(res => {
        const clubWaiver = res?.clubWaiver;
        setWaiverData(
          clubWaiver?.memberWaiverRule
            ? {
                required: true,
                waiver: {
                  id: clubWaiver.id,
                  name: clubWaiver.name ?? clubWaiver.title ?? 'Club Waiver',
                  content: clubWaiver.content,
                },
                additionalWaivers: [],
                clubCheckedIn: false,
              }
            : null,
        );
      })
      .catch(() => setWaiverData(null))
      .finally(() => setIsLoadingWaiver(false));
  }, [clubInfo?.id]);

  const waiverId = waiverData?.waiver?.id;

  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const markSigned = (payload: FamilyWaiverSignedPayload) => {
      const match = findSignedFamilyMember(membersRef.current, payload, clubInfo?.id, waiverId);
      if (match) {
        updateMember(match.id, { waiverSigned: true });
        Toast.show({ type: 'success', text2: `${match.firstName} has signed the waiver.` });
      }
    };
    const onFamilyMemberUpdated = (data: FamilyWaiverSignedPayload & { action?: string }) => {
      if (data?.action !== 'signed' || data?.userId == null) return;
      markSigned({ userId: data.userId, facilityId: data.facilityId });
    };
    socket.on('guest_waiver:signed', markSigned);
    socket.on('family_member:updated', onFamilyMemberUpdated);

    return () => {
      socket.off('guest_waiver:signed', markSigned);
      socket.off('family_member:updated', onFamilyMemberUpdated);
    };
  }, [userInfo?.userId, clubInfo?.id, waiverId]);

  const pendingWaiverKey = getPendingWaiverTokens(members)
    .map(({ id, token }) => `${id}:${token}`)
    .join('|');

  useEffect(() => {
    if (!pendingWaiverKey) return;
    const controller = new AbortController();
    const checkPendingTokens = () =>
      getPendingWaiverTokens(membersRef.current).forEach(async ({ id, token }) => {
        try {
          if (await getGuestWaiverStatusAction(token, controller.signal)) {
            const member = membersRef.current.find(m => m.id === id);
            if (member && !member.waiverSigned) {
              updateMember(id, { waiverSigned: true });
              Toast.show({ type: 'success', text2: `${member.firstName} has signed the waiver.` });
            }
          }
        } catch {}
      });
    checkPendingTokens();
    const interval = setInterval(checkPendingTokens, GUEST_WAIVER_POLL_MS);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [pendingWaiverKey]);

  const qrRequestId = useRef(0);

  const closeMemberQr = () => {
    qrRequestId.current++;
    setQrMember(null);
    setQrLink(null);
    setIsLoadingQr(false);
  };

  const updateMember = (id: string, patch: Record<string, any>) =>
    setMembers(prev => prev.map(m => (m.id === id ? { ...m, ...patch } : m)));

  const toggleSelect = (id: string) =>
    setMembers(prev => prev.map(m => (m.id === id ? { ...m, selected: !m.selected } : m)));

  const isValid =
    members.some(m => m.selected) &&
    members.filter(m => m.selected).every(m => !waiverData?.required || m.waiverSigned);

  const buildWaiverRequest = (member: any, deliveryMethod: 'sms' | 'email' | 'qr') => ({
    deliveryMethod,
    userId: Number(member.id),
    guest: {
      name: `${member.firstName} ${member.lastName}`.trim(),
      email: member.email,
      phone: member.phone,
      isChild: member.isChild,
    },
  });

  const rememberWaiverToken = (memberId: string, url?: string) => {
    const token = extractWaiverToken(url);
    if (token) updateMember(memberId, { waiverToken: token });
  };

  const showMemberQr = async (member: any) => {
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      console.log(
        '[ClubCheckinFamily][showMemberQr] blocked — clubId =',
        clubInfo?.id,
        'isLoadingWaiver =',
        isLoadingWaiver,
        'waiverData =',
        JSON.stringify(waiverData),
      );
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    const requestId = ++qrRequestId.current;
    const isStale = () => requestId !== qrRequestId.current;
    setQrMember(member);
    setQrLink(null);
    setIsLoadingQr(true);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: buildWaiverRequest(member, 'qr'),
      });
      if (res?.success && res.url) {
        rememberWaiverToken(member.id, res.url);
        if (!isStale()) setQrLink(res.url);
      } else if (!isStale()) {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrMember(null);
      }
    } catch (err) {
      if (!isStale()) {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrMember(null);
      }
    } finally {
      if (!isStale()) setIsLoadingQr(false);
    }
  };

  const sendViaSms = async (member: any) => {
    if (!member.phone) {
      Toast.show({ type: 'error', text2: 'This family member has no phone number.' });
      return;
    }
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      console.log(
        '[ClubCheckinFamily][sendViaSms] blocked — clubId =',
        clubInfo?.id,
        'isLoadingWaiver =',
        isLoadingWaiver,
        'waiverData =',
        JSON.stringify(waiverData),
      );
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setSendingSmsId(member.id);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: buildWaiverRequest(member, 'sms'),
      });
      if (res?.success) {
        rememberWaiverToken(member.id, res.url);
        setSentBanner({ method: 'SMS' });
      } else {
        Toast.show({ type: 'error', text2: 'Failed to send waiver SMS. Please try again.' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to send waiver SMS. Please try again.' });
    } finally {
      setSendingSmsId(null);
    }
  };

  const sendViaEmail = async (member: any) => {
    if (!member.email) {
      Toast.show({ type: 'error', text2: 'This family member has no email address.' });
      return;
    }
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      console.log(
        '[ClubCheckinFamily][sendViaEmail] blocked — clubId =',
        clubInfo?.id,
        'isLoadingWaiver =',
        isLoadingWaiver,
        'waiverData =',
        JSON.stringify(waiverData),
      );
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    setSendingEmailId(member.id);
    try {
      const res = await sendGuestWaiverAction({
        clubId: clubInfo.id,
        waiverId: waiverData.waiver.id,
        data: buildWaiverRequest(member, 'email'),
      });
      if (res?.success) {
        rememberWaiverToken(member.id, res.url);
        setSentBanner({ method: 'Email' });
      } else {
        Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Failed to send waiver email. Please try again.' });
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleSignSubmit = async (payload: SignaturePayload) => {
    if (!signingMember || !clubInfo?.id || !waiverData?.waiver?.id) return;
    setIsSigningWaiver(true);
    try {
      const res = await signWaiverAction({
        waiverId: waiverData.waiver.id,
        data: {
          participantType: 'family_member',
          userId: Number(signingMember.id),
          facilityId: clubInfo.id,
          filledData: payload.filledData,
          signatureType: payload.signatureType,
          signatureBase64: payload.signatureBase64,
          signatureText: payload.signatureText,
        },
        signal: abortSignal,
      });
      if (!res) {
        Toast.show({ type: 'error', text2: "Couldn't save signature. Please try again." });
        return;
      }
      updateMember(signingMember.id, { waiverSigned: true });
      setSigningMember(null);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: err?.message || "Couldn't save signature. Please try again.",
      });
    } finally {
      setIsSigningWaiver(false);
    }
  };

  const handleCheckIn = async () => {
    if (!isValid || !clubInfo?.id) return;
    const selectedMembers = members.filter(m => m.selected);
    setIsCheckingIn(true);
    try {
      const results = await Promise.allSettled(
        selectedMembers.map(m =>
          checkinClubAction({ clubId: clubInfo.id, userId: Number(m.id), guests: null }),
        ),
      );
      const isAlreadyCheckedIn = (reason: any) =>
        !!reason?.alreadyCheckedIn || reason?.statusCode === 409;
      const failed = results.filter(r =>
        r.status === 'rejected' ? !isAlreadyCheckedIn(r.reason) : !r.value,
      );
      const alreadyCount = results.filter(
        r => r.status === 'rejected' && isAlreadyCheckedIn(r.reason),
      ).length;
      const successCount = results.length - failed.length - alreadyCount;

      if (failed.length > 0) {
        Toast.show({ type: 'error', text2: 'Check-in failed. Please try again.' });
        return;
      }
      if (successCount === 0) {
        Toast.show({ type: 'info', text2: 'Selected members are already checked in today.' });
        return;
      }
      if (alreadyCount > 0) {
        Toast.show({ type: 'info', text2: 'Some family members were already checked in today.' });
      }
      navigation.replace('ClubCheckinFamilySuccess', {
        members: selectedMembers.map(m => ({
          id: m.id,
          firstName: m.firstName,
          profileImage: m.profileImage,
        })),
      });
    } catch (err) {
      Toast.show({ type: 'error', text2: 'Check-in failed. Please try again.' });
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
          <Text style={styles.headerTitle}>Check-In Family</Text>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {sentBanner ? (
          <View style={styles.sentBanner}>
            <View style={styles.sentBannerIconBox}>
              <TickSvg color={myColors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sentBannerTitle}>Waiver Sent</Text>
              <Text style={styles.sentBannerSubtitle}>
                Successfully sent via {sentBanner.method}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setSentBanner(null)} style={styles.sentBannerClose}>
              <CloseSvg width={normalize(14)} height={normalize(14)} />
            </TouchableOpacity>
          </View>
        ) : null}

        <Text style={styles.heading}>Family Members</Text>

        {isLoadingMembers ? (
          <ActivityIndicator color={myColors.primary} style={{ marginTop: normalize(24) }} />
        ) : membersLoaded && members.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No family members found</Text>
            <Text style={styles.emptyHint}>
              There are no family members linked to this membership yet. Add them to your family
              plan to check them in together.
            </Text>
          </View>
        ) : (
          <View style={{ width: '100%', gap: normalize(20) }}>
            {members.map(item => (
              <FamilyMemberCard
                key={item.id}
                item={item}
                selected={item.selected}
                onToggleSelect={() => toggleSelect(item.id)}
                onSendSms={() => sendViaSms(item)}
                isSendingSms={sendingSmsId === item.id}
                onSendEmail={() => sendViaEmail(item)}
                isSendingEmail={sendingEmailId === item.id}
                onShowQr={() => showMemberQr(item)}
                isWaiverReady={!isLoadingWaiver && !!waiverData?.waiver?.id}
                onSign={() => setSigningMember(item)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          style={{ width: '100%' }}
          onPress={handleCheckIn}
          disabled={!isValid || isCheckingIn || isLoadingWaiver}
          title="Check In"
        />
      </View>

      <Modal
        visible={!!qrMember}
        transparent
        animationType="fade"
        onRequestClose={closeMemberQr}>
        <Pressable style={styles.qrBackdrop} onPress={closeMemberQr}>
          <Pressable style={styles.qrSheet}>
            <View style={styles.qrSheetHeader}>
              <Text style={styles.qrTitle}>Family Waiver Access</Text>
              <Pressable
                onPress={closeMemberQr}
                hitSlop={10}
                style={styles.qrCloseBtn}>
                <CloseSvg />
              </Pressable>
            </View>
            <Text style={styles.qrHint}>
              Ask your family member to scan this QR code to complete the waiver.
            </Text>
            {qrMember ? (
              <Text style={styles.qrMemberName} numberOfLines={1}>
                {`${qrMember.firstName} ${qrMember.lastName}`.trim()}
              </Text>
            ) : null}
            <View style={styles.qrBox}>
              {isLoadingQr ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : qrMember && qrLink ? (
                <QRCode value={qrLink} size={normalize(160)} color={myColors.primary} />
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <SignWaiverModal
        visible={!!signingMember}
        guest={signingMember ? { ...signingMember, isChild: signingMember.memberType === 3 } : null}
        signer={userInfo}
        clubName={clubInfo?.name}
        waiver={waiverData?.waiver}
        additionalWaivers={waiverData?.additionalWaivers}
        isLoadingWaiver={isLoadingWaiver}
        onClose={() => setSigningMember(null)}
        isSubmitting={isSigningWaiver}
        onSubmit={handleSignSubmit}
      />
    </SafeAreaView>
  );
};

export default ClubCheckinFamily;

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
  emptyState: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: normalize(48),
    paddingHorizontal: normalize(16),
    gap: normalize(8),
  },
  emptyTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral,
    textAlign: 'center',
  },
  sentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(8),
    padding: normalize(8),
    marginBottom: normalize(20),
    width: '100%',
  },
  sentBannerIconBox: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    backgroundColor: myColors.darkGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentBannerTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  sentBannerSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  sentBannerClose: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  cardAvatarPlaceholder: {
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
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
  selectBox: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    borderWidth: normalize(1.5),
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBoxChecked: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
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
  qrMemberName: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginTop: normalize(4),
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
