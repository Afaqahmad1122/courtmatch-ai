import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {TextInput as RNTextInput} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {toastConfig} from '../../../utils/toastConfig';
import {validateEmail} from '../../../utils/functions';
import ReactNativeBlobUtil from 'react-native-blob-util';
import {saveDocuments} from '@react-native-documents/picker';
import {Buffer} from 'buffer';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Input from '../../../components/TextInput';
import Button from '../../../components/Button';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import DropdownComponent from '../../../components/DropdownComponent';
import {CloseSvg, TickSvg, CrossSvg, MoreSvg, PlusSvg} from '../../../assets/icons';
import {genders as GENDER_OPTIONS} from '../../../constants/data';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import {GetWaiverCheckinResType} from '../../../services/V1/response';
import {
  addUserToLeagueAction,
  addUserToEventAction,
  addUserToProgramAction,
  createGuestMemberAction,
  getLeagueAction,
  getFacilityMembersSearchAction,
  getGuestMemberIdsAction,
  getEventWaitlistAction,
  getWaiverCheckinAction,
  getAdditionalWaiversAction,
  getWaiverSubmissionsAction,
  checkinClubAction,
  checkInEventAttendeeAction,
  exportSignedWaiversPdfAction,
  removeUserFromLeagueWithRefundAction,
  removeUserFromMatchAction,
  removeUserFromProgramWithRefundAction,
  CancellationRefundSource,
} from '../../../services/V1/actions';
import {openRefundTrackingIfAny} from '../../../utils/refundTracking';
import ManageWaitlistModal from '../../../components/ManageWaitlistModal';
import AddMemberPaymentOptions from '../../../components/AddMemberPaymentOptions';
import RemoveAndRefundModal, {
  getRemoveRefundToast,
} from '../../../components/RemoveAndRefundModal';
import {useProgramEnrollmentWaiverGate} from '../../../hooks/useProgramEnrollmentWaiverGate';
import {WaiverTargetMember} from '../../../utils/programEnrollmentWaiver';

type Member = {
  userId: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  profileImage?: string;
  gender?: string;
  isCheckedIn?: boolean;
  paidAmount?: number;
};

const IOS_MODAL_DISMISS_MS = 450;
const CLUB_GUEST_MEMBER_ROLE_ID = 11;

const firstTierPrice = (tiers: any) =>
  Array.isArray(tiers) ? Number(tiers.find(t => Number(t?.price) > 0)?.price) || 0 : 0;

const resolveEventPrice = (ev: any) =>
  Number(ev?.cost) ||
  Number(ev?.entryFee) ||
  firstTierPrice(ev?.priceTiers) ||
  Number(ev?.parent?.cost) ||
  Number(ev?.parent?.entryFee) ||
  firstTierPrice(ev?.parent?.priceTiers) ||
  0;

const GENDER_BADGE: Record<string, {bg: string; text: string}> = {
  M: {bg: '#ECF7FF', text: '#007CD5'},
  F: {bg: '#FEEEFF', text: '#AB00B6'},
};

const genderLetter = (m?: Member | any): '' | 'M' | 'F' => {
  const code = m?.gender?.code ?? m?.gender ?? m?.genderCode ?? '';
  return code === 'M' || code === 'F' ? code : '';
};

const normalizeMembers = (res: any): Member[] => {
  const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
  const infoMap: Record<number, any> = {};
  (res?.config?.userInfo ?? []).forEach((u: any) => {
    infoMap[u.id] = u;
  });
  return list.map((row: any) => {
    const uid = row.userId ?? row.id;
    const info = infoMap[uid] ?? row;
    return {
      userId: uid,
      firstName: info?.firstName ?? row?.firstName,
      lastName: info?.lastName ?? row?.lastName,
      email: info?.email ?? row?.email,
      profileImage: info?.profileImage ?? row?.profileImage,
      gender: info?.gender?.code ?? info?.genderCode ?? row?.gender,
    };
  });
};

type EventWaiverState = {
  exists: boolean;
  signedIds: Set<number>;
  signedEmails: Set<string>;
};

const NO_EVENT_WAIVER: EventWaiverState = {
  exists: false,
  signedIds: new Set(),
  signedEmails: new Set(),
};

const Avatar = ({uri}: {uri?: string}) =>
  uri ? (
    <FastImage style={{width: 40, height: 40, borderRadius: 20}} source={{uri}} />
  ) : (
    <ProfilePlaceholder width={40} height={40} />
  );

const GenderBadge = ({letter}: {letter: 'M' | 'F'}) => {
  const c = GENDER_BADGE[letter];
  return (
    <View style={[styles.genderBadge, {backgroundColor: c.bg}]}>
      <Text style={[styles.genderBadgeTxt, {color: c.text}]}>{letter}</Text>
    </View>
  );
};

// A failed `arraybuffer`-responseType request rejects with the raw error
// bytes, not parsed JSON — axios applies responseType to error bodies too —
// so the backend's NestJS message has to be decoded by hand.
const readArrayBufferErrorMessage = (err: any): string | undefined => {
  if (!(err instanceof ArrayBuffer)) return undefined;
  try {
    const parsed = JSON.parse(Buffer.from(err).toString('utf-8'));
    const message = parsed?.description ?? parsed?.message;
    return Array.isArray(message) ? message.join(', ') : message;
  } catch {
    return undefined;
  }
};

const escapeCsvCell = (value: unknown) => {
  const str = String(value ?? '');
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

export default function ManageLeaguePlayers() {
  const {t} = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const globalStyles = useGlobalStyles();
  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const eventId: number = route.params?.eventId;
  const onDone = route.params?.onDone;
  const eventName: string | undefined = route.params?.eventName;
  const capacity: number = route.params?.capacity ?? 0;
  const eventGenderCode: string = route.params?.eventGenderCode ?? '';
  const teamSize: number = route.params?.teamSize ?? 0;
  const tournamentType: string = route.params?.tournamentType ?? '';
  const genderFilter: 'M' | 'F' | undefined = route.params?.genderFilter;
  const disableGenderGate: boolean = !!route.params?.disableGenderGate;
  const eventType: 'league' | 'match' | 'program' = route.params?.eventType ?? 'league';
  const isMatch = eventType === 'match';
  const isProgram = eventType === 'program';
  const isLadder: boolean = route.params?.waiverKind === 'ladder';
  const showParticipantRow = !isMatch;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Member[]>([]);
  const [searching, setSearching] = useState(false);
  const [enrolled, setEnrolled] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showGuest, setShowGuest] = useState(false);
  const [waitlistCount, setWaitlistCount] = useState(0);
  const [waitlistVisible, setWaitlistVisible] = useState(false);
  const [eventMeta, setEventMeta] = useState<{startTime?: string; entryFee?: number; price?: number}>({});
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [pendingGuest, setPendingGuest] = useState<Member | null>(null);
  const [guestIds, setGuestIds] = useState<Set<number>>(new Set());
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingRemove, setPendingRemove] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const [waiverCheckin, setWaiverCheckin] = useState<GetWaiverCheckinResType | null>(null);
  const [eventWaiver, setEventWaiver] = useState<EventWaiverState>(NO_EVENT_WAIVER);
  const [checkingInId, setCheckingInId] = useState<number | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const isMixed = eventGenderCode === 'A';
  const isEqualGender =
    isMixed &&
    capacity > 0 &&
    (tournamentType === 'round_robin' || tournamentType === 'round_robin_rotate');
  const halfCap = Math.floor(capacity / 2);
  const formatLabel = teamSize === 1 ? 'Singles' : teamSize === 2 ? 'Doubles' : '';
  const genderLabel =
    eventGenderCode === 'M'
      ? 'Men'
      : eventGenderCode === 'F'
      ? 'Women'
      : eventGenderCode === 'A'
      ? 'Mixed'
      : '';

  const removeAmount = pendingRemove?.paidAmount ?? eventMeta.entryFee ?? 0;
  const addPrice = eventMeta.price ?? 0;
  const hasAddPaymentOptions = !isMatch && addPrice > 0;

  const {runWithWaiverGate, waiverModal, checkingUserId} = useProgramEnrollmentWaiverGate({
    eventId,
    clubId: clubInfo?.id,
    enabled: !isMatch,
  });

  const maleCount = enrolled.filter(e => genderLetter(e) === 'M').length;
  const femaleCount = enrolled.filter(e => genderLetter(e) === 'F').length;

  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const loadGuestIds = useCallback(
    async (userIds: number[]) => {
      try {
        const ids = await getGuestMemberIdsAction({clubId: clubInfo?.id as number, userIds});
        if (!unmountedRef.current) setGuestIds(new Set(ids));
      } catch {}
    },
    [clubInfo?.id],
  );

  const loadEnrolled = useCallback(async () => {
    setLoading(true);
    const res = await getLeagueAction(eventId);
    const ev = res?.data?.[0] ?? res?.data ?? res;
    const ues = ev?.userEvents ?? [];
    const info = res?.config?.userInfo ?? ev?.config?.userInfo ?? [];
    const map: Record<number, any> = {};
    info.forEach((u: any) => (map[u.id] = u));
    setEventMeta({
      startTime: ev?.startDateString,
      entryFee: ev?.entryFee != null ? Number(ev.entryFee) : undefined,
      price: resolveEventPrice(ev),
    });
    setEnrolled(
      ues.map((ue: any) => {
        const u = map[ue.userId] ?? {};
        return {
          userId: ue.userId,
          firstName: u.firstName ?? ue.firstName,
          lastName: u.lastName,
          email: u.email,
          profileImage: u.profileImage ?? ue.profileImage,
          gender: u.gender?.code ?? u.genderCode,
          isCheckedIn: !!(ue.isCheckedIn ?? ue.checkedIn),
          paidAmount: ue.paidAmount != null ? Number(ue.paidAmount) || 0 : undefined,
        };
      }),
    );
    loadGuestIds(ues.map((ue: any) => Number(ue.userId)).filter(Number.isFinite));
    setLoading(false);
  }, [eventId, loadGuestIds]);

  useEffect(() => {
    loadEnrolled();
  }, [loadEnrolled]);

  useEffect(
    () => () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    },
    [],
  );

  const loadWaiverCheckin = useCallback(async () => {
    if (!isProgram || !clubInfo?.id || !eventId) return;
    try {
      const res = await getWaiverCheckinAction({clubId: clubInfo.id, eventId});
      setWaiverCheckin(res ?? null);
    } catch {
      setWaiverCheckin(null);
    }
  }, [isProgram, clubInfo?.id, eventId]);

  useEffect(() => {
    loadWaiverCheckin();
  }, [loadWaiverCheckin]);

  const loadEventWaiver = useCallback(
    async (isCancelled: () => boolean = () => unmountedRef.current) => {
      if (isMatch || !clubInfo?.id || !eventId) return;
      try {
        const waivers = await getAdditionalWaiversAction({clubId: clubInfo.id});
        const match = waivers?.find((w: any) => {
          const type = w.appliedTo?.type ?? w.appliedToType;
          const id = w.appliedTo?.id ?? w.appliedToId;
          const typeMatches = isProgram
            ? type === 'program'
            : !type || type === 'event' || type === 'league';
          return typeMatches && Number(id) === Number(eventId);
        });
        if (isCancelled()) return;
        if (!match?.id) {
          setEventWaiver(NO_EVENT_WAIVER);
          return;
        }
        const submissions = await getWaiverSubmissionsAction({waiverId: match.id});
        const signedIds = new Set<number>();
        const signedEmails = new Set<string>();
        (submissions ?? []).forEach((s: any) => {
          const uid = Number(s.userId ?? s.user?.id);
          if (Number.isFinite(uid)) signedIds.add(uid);
          const email = (s.user?.email ?? s.guestEmail ?? '').toLowerCase();
          if (email) signedEmails.add(email);
        });
        if (!isCancelled()) setEventWaiver({exists: true, signedIds, signedEmails});
      } catch {
        if (!isCancelled()) setEventWaiver(NO_EVENT_WAIVER);
      }
    },
    [isProgram, isMatch, clubInfo?.id, eventId],
  );

  useEffect(() => {
    let cancelled = false;
    loadEventWaiver(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadEventWaiver]);

  const refreshWaiverStatus = useCallback(
    () => Promise.all([loadWaiverCheckin(), loadEventWaiver()]),
    [loadWaiverCheckin, loadEventWaiver],
  );

  const isWaiverSigned = useCallback(
    (m: Member) =>
      eventWaiver.signedIds.has(Number(m.userId)) ||
      eventWaiver.signedEmails.has((m.email ?? '').toLowerCase()) ||
      (isProgram &&
        !!waiverCheckin?.participants?.find(p => p.userId === m.userId)?.signed),
    [isProgram, waiverCheckin, eventWaiver],
  );

  const waiverRequired = eventWaiver.exists || (isProgram && !!waiverCheckin?.required);
  const waiverLabel = isProgram
    ? t('program_waiver') || 'Program Waiver'
    : isLadder
    ? t('ladder_waiver') || 'Ladder Waiver'
    : tournamentType
    ? t('tournament_waiver') || 'Tournament Waiver'
    : t('league_waiver') || 'League Waiver';

  const loadWaitlistCount = useCallback(async () => {
    if (!isProgram || !eventId) return;
    const res: any = await getEventWaitlistAction(eventId);
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    setWaitlistCount(list.length);
  }, [isProgram, eventId]);

  useEffect(() => {
    loadWaitlistCount();
  }, [loadWaitlistCount]);

  useFocusEffect(
    useCallback(() => {
      if (!isProgram || !eventId) return;
      const interval = setInterval(loadWaitlistCount, 30000);
      return () => clearInterval(interval);
    }, [isProgram, eventId, loadWaitlistCount]),
  );

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearching(true);
      const res = await getFacilityMembersSearchAction({
        clubId: clubInfo?.id,
        query: query.trim(),
        signal: controller.signal,
      });
      const enrolledIds = new Set(enrolled.map(e => e.userId));
      setResults(normalizeMembers(res).filter(m => !enrolledIds.has(m.userId)));
      setSearching(false);
    }, 350);
    return () => clearTimeout(handle);
  }, [query, clubInfo?.id, enrolled]);

  // capacity- and gender-aware availability for a given gender letter ('' = unknown)
  const canAddGender = (g: '' | 'M' | 'F'): boolean => {
    if (!capacity || capacity <= 0) return true;
    if (disableGenderGate) return capacity > enrolled.length;
    if (isMixed) {
      if (g === 'M') return maleCount < halfCap;
      if (g === 'F') return femaleCount < halfCap;
      return true;
    }
    if (eventGenderCode && eventGenderCode !== 'A') {
      if (g && g !== eventGenderCode) return false;
      const count = enrolled.filter(
        e => genderLetter(e) === eventGenderCode,
      ).length;
      return capacity > count;
    }
    return capacity > enrolled.length;
  };

  const canAdd = (m: Member): boolean => canAddGender(genderLetter(m));

  const canAddGuestGender = (g: '' | 'M' | 'F'): boolean =>
    canAddGender(eventGenderCode === 'M' || eventGenderCode === 'F' ? eventGenderCode : g);

  // true when no capacity remains for any gender (used to disable "Add guest")
  const isFull =
    !!capacity &&
    capacity > 0 &&
    (disableGenderGate
      ? enrolled.length >= capacity
      : isMixed
      ? maleCount >= halfCap && femaleCount >= halfCap
      : eventGenderCode && eventGenderCode !== 'A'
      ? enrolled.filter(e => genderLetter(e) === eventGenderCode).length >=
        capacity
      : enrolled.length >= capacity);

  const visibleResults = useMemo(
    () =>
      results
        .filter(m => {
          const g = genderLetter(m);
          if (genderFilter) return !g || g === genderFilter;
          if (isMixed) return true;
          if (eventGenderCode && eventGenderCode !== 'A' && g && g !== eventGenderCode)
            return false;
          return true;
        })
        .sort((a, b) =>
          `${a.firstName ?? ''} ${a.lastName ?? ''}`
            .trim()
            .localeCompare(`${b.firstName ?? ''} ${b.lastName ?? ''}`.trim()),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [results, eventGenderCode, genderFilter],
  );

  const showActionError = (e: any) => {
    const message =
      e?.response?.data?.message ||
      e?.response?.data?.errors?.error ||
      e?.message ||
      t('error_occurred') ||
      'An error occurred';
    Toast.show({type: 'error', text2: message});
  };

  const enroll = async (m: Member) => {
    setBusyId(m.userId);
    try {
      const res = isMatch
        ? await addUserToEventAction({userIds: [m.userId], eventId})
        : isProgram
        ? await addUserToProgramAction({userIds: [m.userId], eventId})
        : await addUserToLeagueAction({
            clubId: clubInfo?.id,
            userIds: [m.userId],
            eventId,
          });
      if (res && !(res as any)?.error) {
        Toast.show({type: 'success', text2: t('player_added') || 'Player added'});
        setQuery('');
        setPendingGuest(null);
        setResults(prev => prev.filter(x => x.userId !== m.userId));
        await Promise.all([loadEnrolled(), refreshWaiverStatus()]);
        onDone?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      showActionError(e);
    }
    setBusyId(null);
  };

  const handleMemberPaid = async (delayed: boolean) => {
    setExpandedId(null);
    setPendingGuest(null);
    setQuery('');
    setResults([]);
    await Promise.all([loadEnrolled(), refreshWaiverStatus()]);
    onDone?.();
    if (delayed) {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(async () => {
        await Promise.all([loadEnrolled(), refreshWaiverStatus()]);
        onDone?.();
      }, 1500);
    }
  };

  // Matches only — league/program removal goes through confirmUnenrollWithRefund
  // (backend only exposes a refund-aware removal route for those two event types).
  const unenroll = async (m: Member) => {
    setBusyId(m.userId);
    try {
      const res = await removeUserFromMatchAction({userIds: [m.userId], eventId});
      if (res && !(res as any)?.error) {
        Toast.show({type: 'success', text2: t('player_removed') || 'Player removed'});
        await loadEnrolled();
        onDone?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      showActionError(e);
    }
    setBusyId(null);
  };

  const runCheckin = async (m: Member) => {
    if (!clubInfo?.id) return;
    setCheckingInId(m.userId);
    try {
      const res: any = isProgram
        ? await checkinClubAction({
            clubId: clubInfo.id,
            userId: m.userId,
            guests: null,
            eventId,
          })
        : await checkInEventAttendeeAction({eventId, userId: m.userId});
      if (res?.status?.toString().startsWith('2')) {
        setEnrolled(prev =>
          prev.map(x => (x.userId === m.userId ? {...x, isCheckedIn: true} : x)),
        );
        Toast.show({type: 'success', text2: t('checked_in') || 'Checked In'});
        onDone?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      showActionError(e);
    }
    setCheckingInId(null);
  };

  const registerDownload = async (path: string, fileName: string, mime: string) => {
    if (Platform.OS !== 'android') return;
    try {
      await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
        {name: fileName, mimeType: mime, parentFolder: ''},
        'Download',
        path,
      );
    } catch (err) {
      console.log('[export] copyToMediaStore threw (non-fatal)', err);
    }
  };

  const saveExportFile = async (
    data: string,
    encoding: 'utf8' | 'base64',
    fileName: string,
    mime: string,
  ) => {
    const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${fileName}`;
    await ReactNativeBlobUtil.fs.writeFile(path, data, encoding);
    if (Platform.OS === 'android') {
      await registerDownload(path, fileName, mime);
      Toast.show({type: 'success', text2: 'Downloaded to your Downloads folder'});
    } else {
      await saveDocuments({sourceUris: [`file://${encodeURI(path)}`], fileName, mimeType: mime});
    }
  };

  const exportParticipantsCsv = async () => {
    if (!eventId || enrolled.length === 0 || exportingCsv) return;
    setExportingCsv(true);
    try {
      const headers = ['Participant', 'Email', 'Gender', 'Waiver Status'];
      const rows = enrolled.map(m => [
        fullName(m),
        m.email ?? '',
        genderLetter(m) || '',
        waiverCheckin?.required ? (isWaiverSigned(m) ? 'Signed' : 'Missing') : '',
      ]);
      const csv = [headers, ...rows].map(row => row.map(escapeCsvCell).join(',')).join('\n');
      await saveExportFile(csv, 'utf8', `participants-${eventId}.csv`, 'text/csv');
    } catch (e: any) {
      showActionError(e);
    } finally {
      setExportingCsv(false);
    }
  };

  const exportWaiversPdf = async () => {
    if (!eventId || exportingPdf) return;
    setExportingPdf(true);
    try {
      const buffer = await exportSignedWaiversPdfAction({eventId});
      if (!buffer) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        return;
      }
      const base64 = Buffer.from(buffer).toString('base64');
      await saveExportFile(base64, 'base64', `event-${eventId}-signed-waivers.pdf`, 'application/pdf');
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2: readArrayBufferErrorMessage(e) || t('error_occurred') || 'An error occurred',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const confirmUnenrollWithRefund = async ({
    waiveFee,
    refundSource,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  }) => {
    if (!pendingRemove) return;
    setRemoving(true);
    try {
      const res = isProgram
        ? await removeUserFromProgramWithRefundAction({
            userIds: [pendingRemove.userId],
            eventId,
            waiveFee,
            refundSource,
          })
        : await removeUserFromLeagueWithRefundAction({
            userIds: [pendingRemove.userId],
            eventId,
            waiveFee,
            refundSource,
          });
      if (res && !(res as any)?.error) {
        const refundFailed =
          Array.isArray((res as any)?.failedRefunds) && (res as any).failedRefunds.length > 0;
        Toast.show({
          type: refundFailed ? 'error' : 'success',
          text2: refundFailed ? t('player_removed_refund_failed') : getRemoveRefundToast(t, refundSource),
        });
        setPendingRemove(null);
        await loadEnrolled();
        onDone?.();
        if (!isProgram && eventName && refundSource !== 'no_refund') {
          openRefundTrackingIfAny(navigation, {eventId, eventName});
        }
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      showActionError(e);
    }
    setRemoving(false);
  };

  const fullName = (m: Member) =>
    `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() || m.email || `#${m.userId}`;

  const handleAddPress = (m: Member, expanded: boolean) => {
    if (hasAddPaymentOptions && expanded) {
      setExpandedId(null);
      return;
    }
    runWithWaiverGate(m, () =>
      hasAddPaymentOptions ? setExpandedId(m.userId) : enroll(m),
    );
  };

  const onGuestCreated = async (newUserId: number, info?: WaiverTargetMember) => {
    setShowGuest(false);
    if (!newUserId) {
      await loadEnrolled();
      return;
    }
    if (!isMatch && Platform.OS === 'ios') {
      await new Promise<void>(resolve => setTimeout(resolve, IOS_MODAL_DISMISS_MS));
    }
    const guest: Member = {...info, userId: newUserId};
    await runWithWaiverGate(guest, () =>
      hasAddPaymentOptions ? setPendingGuest(guest) : enroll(guest),
    );
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={isProgram ? 'Manage Participants' : t('manage_players') || 'Manage Players'}
        icon="back"
      />
      <View style={styles.container}>
        {isProgram ? (
          <Pressable
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
            style={styles.waitlistLink}
            onPress={() => setWaitlistVisible(true)}>
            <Text style={styles.waitlistLinkTxt}>
              {`${t('waitlist')} (${waitlistCount})`}
            </Text>
          </Pressable>
        ) : null}

        {/* Header counts */}
        {capacity > 0 ? (
          <View style={styles.headerBox}>
            <Text style={styles.headerSubtitle}>
              {[genderLabel, formatLabel].filter(Boolean).join(' ')}
              {genderLabel || formatLabel ? ' • ' : ''}
              {capacity} {t('players') || 'Players'}
            </Text>
            {isEqualGender ? (
              <View style={styles.countRow}>
                <View style={styles.countItem}>
                  <View style={styles.countTag}>
                    <Text style={styles.countTagTxt}>F</Text>
                  </View>
                  <Text style={styles.countVal}>
                    <Text
                      style={{
                        color:
                          femaleCount >= halfCap ? '#34A853' : myColors.neutral40,
                      }}>
                      {femaleCount}
                    </Text>
                    <Text style={{color: myColors.neutral60}}> / {halfCap}</Text>
                  </Text>
                </View>
                <View style={styles.countItem}>
                  <View style={styles.countTag}>
                    <Text style={styles.countTagTxt}>M</Text>
                  </View>
                  <Text style={styles.countVal}>
                    <Text
                      style={{
                        color:
                          maleCount >= halfCap ? '#34A853' : myColors.neutral40,
                      }}>
                      {maleCount}
                    </Text>
                    <Text style={{color: myColors.neutral60}}> / {halfCap}</Text>
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.countItem}>
                <View style={styles.countTag}>
                  <Text style={styles.countTagTxt}>{t('players') || 'Players'}</Text>
                </View>
                <Text style={styles.countVal}>
                  <Text
                    style={{
                      color:
                        enrolled.length >= capacity ? '#34A853' : myColors.neutral40,
                    }}>
                    {enrolled.length}
                  </Text>
                  <Text style={{color: myColors.neutral60}}> / {capacity}</Text>
                </Text>
              </View>
            )}
          </View>
        ) : null}

        <Input
          isSearch
          value={query}
          onChangeText={setQuery}
          placeholder={
            isProgram
              ? t('add_participants_placeholder') || 'Add participants to the program'
              : t('search_members') || 'Search members'
          }
        />

        {!isMatch ? (
          <Pressable
            style={styles.addGuestLink}
            disabled={isFull}
            onPress={() => setShowGuest(true)}>
            <PlusSvg
              width={normalize(20)}
              height={normalize(20)}
              color={isFull ? myColors.neutral60 : myColors.primary}
            />
            <Text
              style={[styles.addGuestLinkTxt, isFull && {color: myColors.neutral60}]}>
              {t('add_guest') || 'Add a guest'}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.guestBtn, isFull && styles.guestBtnDisabled]}
            disabled={isFull}
            onPress={() => setShowGuest(true)}>
            <Text
              style={[styles.guestBtnTxt, isFull && styles.guestBtnTxtDisabled]}>
              {t('add_guest') || 'Add guest'}
            </Text>
          </Pressable>
        )}

        {pendingGuest ? (
          <View style={styles.expandedBox}>
            <View style={[styles.row, styles.rowExpanded]}>
              <Avatar uri={pendingGuest.profileImage} />
              <View style={styles.rowInfo}>
                <Text style={styles.rowName}>{fullName(pendingGuest)}</Text>
                {pendingGuest.email ? (
                  <Text style={styles.rowSub}>{pendingGuest.email}</Text>
                ) : null}
              </View>
              <Pressable style={styles.addBtn} onPress={() => setPendingGuest(null)}>
                <Text style={styles.addBtnTxt}>{t('cancel') || 'Cancel'}</Text>
              </Pressable>
            </View>
            <AddMemberPaymentOptions
              userId={pendingGuest.userId}
              firstName={pendingGuest.firstName}
              email={pendingGuest.email}
              eventId={eventId}
              eventType={isProgram ? 'PROGRAM' : 'LEAGUE'}
              price={addPrice}
              clubId={clubInfo?.id}
              paymentModelId={clubInfo?.paymentModelId}
              allowClubCredit={clubInfo?.allowClubCredit}
              onAddFree={() => enroll(pendingGuest)}
              onPaid={({delayed}) => handleMemberPaid(delayed)}
            />
          </View>
        ) : null}

        {query.trim() ? (
          <View style={{flex: 1}}>
            <Text style={styles.sectionTitle}>
              {t('search_results') || 'Search results'}
            </Text>
            {searching ? (
              <ActivityIndicator color={myColors.primary} style={{marginTop: 16}} />
            ) : (
              <FlatList
                data={visibleResults}
                keyExtractor={m => String(m.userId)}
                keyboardShouldPersistTaps="handled"
                extraData={expandedId}
                renderItem={({item}) => {
                  const g = genderLetter(item);
                  const allowed = canAdd(item);
                  const expanded = hasAddPaymentOptions && expandedId === item.userId;
                  return (
                    <View style={expanded ? styles.expandedBox : undefined}>
                      <View
                        style={[
                          styles.row,
                          !allowed && {opacity: 0.5},
                          expanded && styles.rowExpanded,
                        ]}>
                        <Avatar uri={item.profileImage} />
                        <View style={styles.rowInfo}>
                          <Text style={styles.rowName}>{fullName(item)}</Text>
                          {item.email ? (
                            <Text style={styles.rowSub}>{item.email}</Text>
                          ) : null}
                        </View>
                        {g ? <GenderBadge letter={g} /> : null}
                        <Pressable
                          style={[styles.addBtn, !allowed && {opacity: 0.5}]}
                          disabled={
                            busyId === item.userId ||
                            checkingUserId !== null ||
                            !allowed
                          }
                          onPress={() => handleAddPress(item, expanded)}>
                          <Text style={styles.addBtnTxt}>
                            {busyId === item.userId || checkingUserId === item.userId
                              ? '...'
                              : expanded
                              ? t('cancel') || 'Cancel'
                              : t('add') || 'Add'}
                          </Text>
                        </Pressable>
                      </View>
                      {expanded ? (
                        <AddMemberPaymentOptions
                          userId={item.userId}
                          firstName={item.firstName}
                          email={item.email}
                          eventId={eventId}
                          eventType={isProgram ? 'PROGRAM' : 'LEAGUE'}
                          price={addPrice}
                          clubId={clubInfo?.id}
                          paymentModelId={clubInfo?.paymentModelId}
                          allowClubCredit={clubInfo?.allowClubCredit}
                          onAddFree={() => enroll(item)}
                          onPaid={({delayed}) => handleMemberPaid(delayed)}
                        />
                      ) : null}
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <Text style={styles.empty}>
                    {t('no_members_found') || 'No members found'}
                  </Text>
                }
              />
            )}
          </View>
        ) : (
          <View style={{flex: 1}}>
            <Text style={styles.sectionTitle}>
              {isProgram
                ? t('participants') || 'Participants'
                : `${t('enrolled_players') || 'Enrolled players'} (${enrolled.length})`}
            </Text>

            {isProgram ? (
              <View style={styles.exportRow}>
                <Pressable
                  style={[styles.exportBtn, exportingPdf && {opacity: 0.6}]}
                  disabled={exportingPdf}
                  onPress={exportWaiversPdf}>
                  {exportingPdf ? (
                    <ActivityIndicator size="small" color={myColors.neutral40} />
                  ) : (
                    <Text style={styles.exportBtnTxt} numberOfLines={1}>
                      {t('export_waivers_pdf') || 'Export Waivers PDF'}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  style={[styles.exportBtn, exportingCsv && {opacity: 0.6}]}
                  disabled={exportingCsv}
                  onPress={exportParticipantsCsv}>
                  {exportingCsv ? (
                    <ActivityIndicator size="small" color={myColors.neutral40} />
                  ) : (
                    <Text style={styles.exportBtnTxt} numberOfLines={1}>
                      {t('export_csv') || 'Export CSV'}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {loading ? (
              <ActivityIndicator color={myColors.primary} style={{marginTop: 16}} />
            ) : (
              <FlatList
                data={enrolled}
                keyExtractor={m => String(m.userId)}
                renderItem={({item}) => {
                  const g = genderLetter(item);

                  if (showParticipantRow) {
                    const required = waiverRequired;
                    const signed = isWaiverSigned(item);
                    return (
                      <View style={styles.programRow}>
                        <View style={styles.programRowTop}>
                          <View style={styles.programRowIdentity}>
                            <Avatar uri={item.profileImage} />
                            <Text style={styles.programRowName}>{fullName(item)}</Text>
                            {g ? (
                              <View style={styles.genderChip}>
                                <Text style={styles.genderChipTxt}>{g}</Text>
                              </View>
                            ) : null}
                            {guestIds.has(Number(item.userId)) ? (
                              <View style={styles.genderChip}>
                                <Text style={styles.genderChipTxt}>{t('guest')}</Text>
                              </View>
                            ) : null}
                          </View>
                          <Pressable
                            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                            onPress={() => setPendingRemove(item)}>
                            <MoreSvg width={normalize(20)} height={normalize(20)} />
                          </Pressable>
                        </View>
                        <View style={styles.programRowBottom}>
                          {required ? (
                            <View
                              style={[
                                styles.waiverBadge,
                                signed ? styles.waiverBadgeSigned : styles.waiverBadgeMissing,
                              ]}>
                              {signed ? (
                                <TickSvg width={normalize(12)} height={normalize(12)} color="#547438" />
                              ) : (
                                <CrossSvg width={normalize(12)} height={normalize(12)} color="#B3261E" />
                              )}
                              <Text
                                style={[
                                  styles.waiverBadgeTxt,
                                  {color: signed ? '#547438' : '#B3261E'},
                                ]}>
                                {waiverLabel}
                              </Text>
                            </View>
                          ) : (
                            <View />
                          )}
                          {item.isCheckedIn ? (
                            <View style={styles.checkedInPill}>
                              <Text style={styles.checkedInPillTxt}>
                                {t('checked_in') || 'Checked In'}
                              </Text>
                            </View>
                          ) : (
                            <Pressable
                              style={styles.checkinBtn}
                              disabled={checkingInId === item.userId}
                              onPress={() => runCheckin(item)}>
                              {checkingInId === item.userId ? (
                                <ActivityIndicator size="small" color={myColors.white} />
                              ) : (
                                <Text style={styles.checkinBtnTxt}>
                                  {t('check_in') || 'Check In'}
                                </Text>
                              )}
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  }

                  return (
                    <View style={styles.row}>
                      <Avatar uri={item.profileImage} />
                      <View style={styles.rowInfo}>
                        <Text style={styles.rowName}>{fullName(item)}</Text>
                        {item.email ? (
                          <Text style={styles.rowSub}>{item.email}</Text>
                        ) : null}
                      </View>
                      {guestIds.has(Number(item.userId)) ? (
                        <View style={styles.genderChip}>
                          <Text style={styles.genderChipTxt}>{t('guest')}</Text>
                        </View>
                      ) : null}
                      {g ? <GenderBadge letter={g} /> : null}
                      <Pressable
                        style={styles.removeBtn}
                        disabled={busyId === item.userId}
                        onPress={() =>
                          isMatch ? unenroll(item) : setPendingRemove(item)
                        }>
                        <Text style={styles.removeBtnTxt}>
                          {busyId === item.userId ? '...' : t('remove') || 'Remove'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <Text style={styles.empty}>
                    {t('no_enrolled_players') || 'No players enrolled yet'}
                  </Text>
                }
              />
            )}
          </View>
        )}
      </View>

      <GuestMemberModal
        visible={showGuest}
        clubId={clubInfo?.id}
        eventGenderCode={isMatch ? eventGenderCode : undefined}
        canAddGender={isMatch ? canAddGender : canAddGuestGender}
        onClose={() => setShowGuest(false)}
        onCreated={onGuestCreated}
      />

      {waiverModal}

      <RemoveAndRefundModal
        visible={!!pendingRemove}
        memberName={pendingRemove ? fullName(pendingRemove) : ''}
        genderLetter={pendingRemove ? genderLetter(pendingRemove) || undefined : undefined}
        waiverSigned={
          showParticipantRow && pendingRemove && waiverRequired
            ? isWaiverSigned(pendingRemove)
            : undefined
        }
        waiverLabel={isProgram ? undefined : waiverLabel}
        useSuggestedRefundSource={!isProgram}
        domain={
          isProgram ? 'program' : isLadder ? 'ladder' : tournamentType ? 'tournament' : 'league'
        }
        facilityId={clubInfo?.id}
        startTime={eventMeta.startTime}
        entryFee={removeAmount}
        isPaid={removeAmount > 0}
        isSubmitting={removing}
        onClose={() => (removing ? null : setPendingRemove(null))}
        onConfirm={confirmUnenrollWithRefund}
      />

      {isProgram && (
        <ManageWaitlistModal
          visible={waitlistVisible}
          eventId={eventId}
          onClose={() => {
            setWaitlistVisible(false);
            loadWaitlistCount();
          }}
          onChanged={() => {
            loadWaitlistCount();
            loadEnrolled();
            onDone?.();
          }}
        />
      )}
    </SafeAreaView>
  );
}

/* ----------------------------- Guest member modal ----------------------------- */

function GuestMemberModal({
  visible,
  clubId,
  eventGenderCode,
  canAddGender,
  onClose,
  onCreated,
}: {
  visible: boolean;
  clubId?: number;
  eventGenderCode?: string;
  canAddGender: (g: '' | 'M' | 'F') => boolean;
  onClose: () => void;
  onCreated: (userId: number, info: WaiverTargetMember) => void;
}) {
  const {t} = useTranslation();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setGender(
        eventGenderCode === 'M' || eventGenderCode === 'F'
          ? eventGenderCode
          : undefined,
      );
    }
  }, [visible, eventGenderCode]);

  const genderItems = (
    eventGenderCode === 'M' || eventGenderCode === 'F'
      ? GENDER_OPTIONS.filter(g => g.code === eventGenderCode)
      : GENDER_OPTIONS
  ).map(g => ({value: g.code, label: g.label}));

  const submit = async () => {
    if (savingRef.current) return;
    if (!firstName.trim()) {
      Toast.show({type: 'error', text2: t('first_name_required') || 'First name is required'});
      return;
    }
    if (!email.trim()) {
      Toast.show({type: 'error', text2: t('email_required')});
      return;
    }
    if (!validateEmail(email.trim())) {
      Toast.show({type: 'error', text2: t('email_not_valid')});
      return;
    }
    if (!canAddGender((gender as 'M' | 'F') || '')) {
      Toast.show({type: 'error', text2: t('event_full') || 'Event full'});
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const res: any = await createGuestMemberAction(
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          gender: gender || undefined,
          facilityId: clubId,
          roleId: CLUB_GUEST_MEMBER_ROLE_ID,
        },
        clubId,
      );
      const newId =
        res?.id ?? res?.userId ?? res?.data?.id ?? res?.data?.userId;
      if (res) {
        Toast.show({type: 'success', text2: t('guest_added') || 'Guest added'});
        onCreated(newId, {
          userId: newId,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        });
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to add guest'});
      }
    } catch (e: any) {
      const description = Array.isArray(e?.description)
        ? e.description.join(', ')
        : e?.description;
      const message =
        description ||
        e?.message ||
        e?.errors?.error ||
        e?.error ||
        t('error_occurred') ||
        'Failed to add guest';
      Toast.show({type: 'error', text2: message});
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.guestOverlay}>
        <View style={styles.guestSheet}>
          <View style={styles.guestHeader}>
            <Text style={styles.guestTitle}>{t('add_guest') || 'Add guest'}</Text>
            <Pressable onPress={onClose} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{padding: normalize(16)}}>
            <Text style={styles.guestLabel}>{t('first_name') || 'First name'}</Text>
            <RNTextInput
              value={firstName}
              onChangeText={setFirstName}
              placeholder={t('first_name') || 'First name'}
              placeholderTextColor={myColors.neutral60}
              style={styles.guestInput}
            />
            <Text style={styles.guestLabel}>{t('last_name') || 'Last name'}</Text>
            <RNTextInput
              value={lastName}
              onChangeText={setLastName}
              placeholder={t('last_name') || 'Last name'}
              placeholderTextColor={myColors.neutral60}
              style={styles.guestInput}
            />
            <Text style={styles.guestLabel}>{t('email') || 'Email'}</Text>
            <RNTextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={t('email') || 'Email'}
              placeholderTextColor={myColors.neutral60}
              style={styles.guestInput}
            />
            <Text style={styles.guestLabel}>{t('phone') || 'Phone'}</Text>
            <RNTextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder={t('phone') || 'Phone'}
              placeholderTextColor={myColors.neutral60}
              style={styles.guestInput}
            />
            <Text style={styles.guestLabel}>{t('gender') || 'Gender'}</Text>
            <DropdownComponent
              data={genderItems}
              value={genderItems.find(x => x.value === gender)}
              onValueChange={(item: any) => setGender(item.value)}
              disabled={false}
              placeHolder={t('select_gender') || 'Select gender'}
            />
            <Button
              title={t('add_guest') || 'Add guest'}
              onPress={submit}
              isLoading={saving}
              disabled={saving || !canAddGender((gender as 'M' | 'F') || '')}
            />
          </ScrollView>
        </View>
        {visible && <Toast config={toastConfig} />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: normalize(16)},
  waitlistLink: {alignSelf: 'flex-start', marginBottom: normalize(12)},
  waitlistLinkTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.primary,
  },
  headerBox: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(12),
    gap: normalize(8),
  },
  headerSubtitle: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  countRow: {flexDirection: 'row', gap: normalize(20)},
  countItem: {flexDirection: 'row', alignItems: 'center', gap: normalize(6)},
  countTag: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  countTagTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  countVal: {fontFamily: font[700], fontSize: normalize(13)},
  sectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginTop: normalize(12),
    marginBottom: normalize(8),
  },
  guestBtn: {
    marginTop: normalize(10),
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
    alignItems: 'center',
  },
  guestBtnTxt: {fontFamily: font[700], fontSize: normalize(14), color: myColors.primary},
  guestBtnDisabled: {
    borderColor: myColors.neutral80,
    backgroundColor: myColors.neutral95,
  },
  guestBtnTxtDisabled: {color: myColors.neutral60},
  addGuestLink: {
    marginTop: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    alignSelf: 'flex-start',
  },
  addGuestLinkTxt: {fontFamily: font[700], fontSize: normalize(14), color: myColors.primary},
  exportRow: {
    flexDirection: 'row',
    gap: normalize(8),
    marginBottom: normalize(12),
  },
  exportBtn: {
    flex: 1,
    paddingVertical: normalize(10),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBtnTxt: {fontFamily: font[600], fontSize: normalize(13), color: myColors.neutral40},
  programRow: {
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    gap: normalize(2),
  },
  programRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  programRowIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    flex: 1,
  },
  programRowName: {fontFamily: font[600], fontSize: normalize(14), color: myColors.neutral30},
  programRowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  genderChip: {
    backgroundColor: '#EAEAEB',
    height: normalize(20),
    paddingHorizontal: normalize(6),
    borderRadius: normalize(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderChipTxt: {fontFamily: font[400], fontSize: normalize(12), color: myColors.neutral30},
  waiverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    height: normalize(28),
    paddingLeft: normalize(10),
    paddingRight: normalize(12),
    borderRadius: normalize(4),
  },
  waiverBadgeSigned: {backgroundColor: '#EAFFD8'},
  waiverBadgeMissing: {backgroundColor: '#FCEEEE'},
  waiverBadgeTxt: {fontFamily: font[400], fontSize: normalize(12)},
  checkedInPill: {
    height: normalize(28),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: '#E1F6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedInPillTxt: {fontFamily: font[400], fontSize: normalize(14), color: '#2A5546'},
  checkinBtn: {
    height: normalize(28),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinBtnTxt: {fontFamily: font[700], fontSize: normalize(14), color: myColors.white},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    gap: normalize(10),
  },
  rowInfo: {flex: 1},
  rowName: {fontFamily: font[600], fontSize: normalize(14), color: myColors.neutral40},
  rowSub: {fontFamily: font[400], fontSize: normalize(12), color: myColors.neutral60},
  genderBadge: {
    width: normalize(26),
    height: normalize(26),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBadgeTxt: {fontFamily: font[700], fontSize: normalize(13)},
  expandedBox: {
    backgroundColor: '#F4F3FF',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    marginBottom: normalize(4),
  },
  rowExpanded: {borderBottomWidth: 0},
  addBtn: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary,
  },
  addBtnTxt: {fontFamily: font[700], fontSize: normalize(13), color: myColors.white},
  removeBtn: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(8),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: '#F2B8B5',
    backgroundColor: '#FCEEEE',
  },
  removeBtnTxt: {fontFamily: font[700], fontSize: normalize(13), color: '#B3261E'},
  empty: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(24),
  },
  guestOverlay: {flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end'},
  guestSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    maxHeight: '88%',
  },
  guestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  guestTitle: {fontFamily: font[700], fontSize: normalize(16), color: myColors.neutral40},
  guestLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(6),
    marginTop: normalize(10),
  },
  guestInput: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
});
