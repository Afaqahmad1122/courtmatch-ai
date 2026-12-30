import moment from 'moment';
import { Calendar, DateData } from 'react-native-calendars';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { useFocusEffect } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import ProgramCard from '../../components/ProgramCard';
import { addUserInfoToData, validateEmail } from '../../utils/functions';
import {
  checkinClubAction,
  createAdminCheckinTokenAction,
  getEventsAction,
  getFacilityCheckins,
  getGuestWaiverStatusAction,
  getFacilityMembersAction,
  getProgramsAction,
  getWaiverCheckinAction,
  getWaiverSettingsAction,
  scanCheckinQrTokenAction,
  sendGuestWaiverAction,
  signWaiverAction,
} from '../../services/V1/actions';
import Toast from 'react-native-toast-message';
import { toastConfig } from '../../utils/toastConfig';
import { getUserSocket } from '../../services/socket';
import { useRefetchOnForeground } from '../../hooks/useRefetchOnForeground';
import { getEventsResType, GetWaiverCheckinResType, WaiverType } from '../../services/V1/response';
import { useGlobalStyles } from '../../constants/golobalStyle';
import CheckinListSkeleton from '../../components/CheckinListSkeleton';
import {

  View,
  Modal,
  FlatList,
  StyleSheet,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView } from 'react-native-gesture-handler';
import { BackSvg, ChevronDownSvg, CloseSvg, EditSvg, ProgramCalendarSvg, TickSvg, TimerWarningSvg, TrashSvg } from '../../assets/icons';
import Input from '../../components/TextInput';
import CheckinCard from './CheckinCard';
import TopTab from '../../components/TopTab';
import CheckinMemberCard from './CheckinMemberCard';
import { getServerSearchTerm, matchesMemberSearch } from './memberSearch';
import { canAddGuests } from './guestPassAccess';
import {
  extractWaiverToken,
  findSignedGuest,
  getPendingWaiverTokens,
  GUEST_WAIVER_POLL_MS,
  GuestWaiverSignedPayload,
} from './guestWaiverStatus';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { buildMembershipByUserId, pickMembership } from './checkinMembership';
import { getGuestWaiverDeliveryToast } from './guestWaiverDelivery';
import { withGuestClubWaiver } from './guestWaiverSource';
import {
  getCheckinErrorMessage,
  getCheckinErrorStatus,
  isAlreadyCheckedInError,
} from './checkinErrors';
import Plus from '../../assets/icons/svg/Plus';
import Sound from 'react-native-sound';
import Button from '../../components/Button';
import Toggle from '../../components/Toggle';
import DateField from '../../components/DateField';
import { genders } from '../../constants/data';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import DropdownComponent from '../../components/DropdownComponent';
import FastImage from '@d11/react-native-fast-image';
import QRCode from 'react-native-qrcode-svg';
import ScreenView from '../../components/ScreenView';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import SignWaiverModal, { SignaturePayload } from './SignWaiverModal';
import { GuestType, buildCheckinGuests, getGuestAvatarPalette, getGuestInitials } from './guestUtils';
import { mergeCheckinsByMember } from './checkinRecords';
Sound.setActive(true);
Sound.setCategory('MultiRoute');
Sound.setMode('Default');

const GuestCard = ({
  item,
  onEdit,
  onDelete,
  onSendSms,
  isSendingSms,
  onSendEmail,
  isSendingEmail,
  onShowQr,
  onSign,
}: {
  item: GuestType;
  onEdit: () => void;
  onDelete: () => void;
  onSendSms: () => void;
  isSendingSms?: boolean;
  onSendEmail: () => void;
  isSendingEmail?: boolean;
  onShowQr: () => void;
  onSign: () => void;
}) => {
  const palette = getGuestAvatarPalette(item.firstName);
  const genderCode = genders.find(g => g.value === item.gender)?.code;

  return (
    <View style={styles.guestCard}>
      <View style={styles.guestCardRow}>
        <View style={[styles.guestCardAvatar, { backgroundColor: palette.bg }]}>
          <Text style={[styles.guestCardAvatarTxt, { color: palette.text }]}>
            {getGuestInitials(item.firstName, item.lastName)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.guestCardNameRow}>
            <Text style={styles.guestCardName}>
              {item.firstName} {item.lastName}
            </Text>
            {genderCode ? (
              <View style={styles.guestCardGenderBadge}>
                <Text style={styles.guestCardGenderTxt}>{genderCode}</Text>
              </View>
            ) : null}
          </View>
          {item.email ? <Text style={styles.guestCardDetail}>{item.email}</Text> : null}
          {item.phone ? <Text style={styles.guestCardDetail}>{item.phone}</Text> : null}
        </View>
      </View>

      <View style={styles.guestCardIcons}>
        <TouchableOpacity onPress={onDelete} style={styles.guestCardIconBtn}>
          <TrashSvg />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onEdit}
          style={[styles.guestCardIconBtn, { backgroundColor: myColors.primary99 }]}>
          <EditSvg width={normalize(16)} height={normalize(16)} />
        </TouchableOpacity>
      </View>

      {item.waiverSigned ? (
        <View style={styles.guestCardBannerSuccess}>
          <TickSvg color={myColors.darkGreen} />
          <Text style={styles.guestCardBannerSuccessTxt}>
            {item.firstName} has signed the waiver.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.guestCardBannerWarning}>
            <TimerWarningSvg width={normalize(14)} height={normalize(14)} />
            <Text style={styles.guestCardBannerWarningTxt}>
              New Guest - {item.firstName} will receive a link to sign the waiver on
              their phone.
            </Text>
          </View>
          <View style={styles.guestCardActions}>
            <TouchableOpacity
              onPress={onSendSms}
              disabled={isSendingSms || !item.phone}
              style={[
                styles.guestCardActionBtn,
                (isSendingSms || !item.phone) && styles.guestCardActionBtnDisabled,
              ]}>
              {isSendingSms ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text
                  style={[
                    styles.guestCardActionTxt,
                    !item.phone && styles.guestCardActionTxtDisabled,
                  ]}>
                  Send Via SMS
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSendEmail}
              disabled={isSendingEmail}
              style={[
                styles.guestCardActionBtn,
                isSendingEmail && styles.guestCardActionBtnDisabled,
              ]}>
              {isSendingEmail ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text style={styles.guestCardActionTxt}>Send Via Email</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.guestCardActions}>
            <TouchableOpacity onPress={onShowQr} style={styles.guestCardActionBtn}>
              <Text style={styles.guestCardActionTxt}>Show QR Code</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onSign} style={styles.guestCardActionBtn}>
              <Text style={styles.guestCardActionTxt}>Sign Here</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

const CheckinsEmptyState = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();

  return (
    <View style={globalStyles.emptyContainer}>
      <View style={styles.emptyIllustration}>
        <Image
          source={require('../../assets/images/group.png')}
          style={styles.emptyIllustrationBg}
          resizeMode="contain"
        />
        <Image
          source={require('../../assets/images/Frame.png')}
          style={styles.emptyIllustrationIcon}
          resizeMode="contain"
        />
      </View>
      <Text style={[globalStyles.emptyTxt, styles.emptyTxt]}>{t('no_results_found')}</Text>
    </View>
  );
};

function CheckinsScreen({ navigation }: { navigation: any }) {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const abortSignal = useAbortOnUnmount();

  const [guests, setGuests] = useState<GuestType[]>([]);

  const { clubInfo, clubCourts, sportsLevel } = useAppSelector(
    state => state.clubReducer,
  );
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { canManageCheckin } = useFacilityPermission();
  const [checkinTab, setCheckinTab] = useState('members');
  const [showCheckin, setShowCheckin] = useState(false);
  const [activeId, setActiveId] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [orgdata, setOrgData] = useState<getEventsResType['data']>([]);
  const [dataInfo, setDataInfo] = useState<getEventsResType['data']>([]);
  const [date, setDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [search, setSearch] = useState('');
  const [serverSearch, setServerSearch] = useState('');
  const serverSearchRef = useRef('');
  const [event, setEvent] = useState(null);
  const [recurring, setRecurring] = useState(null);
  
  const getDataRequestId = useRef(0);
  const hasFocusedBeforeRef = useRef(false);
  const hasMountedTabEffectRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedBeforeRef.current) {
        hasFocusedBeforeRef.current = true;
        getData();
        return;
      }
      // Reset a stale date filter left applied from a previous visit.
      setDate(null);
      getData();
    }, [clubInfo?.id]),
  );

  useRefetchOnForeground(
    () => {
      if (!showCheckin) return getData();
    },
    () => navigation.isFocused(),
  );

  const data = useMemo(() => {
    if (!search.trim()) return orgdata;
    return orgdata.filter((y: any) =>
      matchesMemberSearch(search, {
        ...dataInfo.find((x: any) => x.id == y.userId),
        memberId: y.memberId,
      }),
    );
  }, [search, orgdata, dataInfo]);

  const getData = async () => {
    const requestId = ++getDataRequestId.current;
    setOrgData([]);
    setDataInfo([]);
    if (!canManageCheckin) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }
    setIsLoading(true);
    try {
      if (clubInfo?.id) {
        if (checkinTab == 'checkins') {
          const [events, members] = await Promise.all([
            getFacilityCheckins(clubInfo.id, date, abortSignal),
            getFacilityMembersAction({ clubId: clubInfo?.id, signal: abortSignal }),
          ]);
          if (requestId !== getDataRequestId.current) return;

          if (events?.data?.length > 0) {
            // Checkin events don't carry membership info themselves; back it in
            // from the facility members list (keyed by userId) so the
            // Membership row renders the same as on the Search and Check-In tab.
            const membershipByUserId = new Map(
              (members?.data ?? []).map((m: any) => [m.userId, m.membership]),
            );
            const checkins = date
              ? events.data.filter(
                  (x: any) => moment.unix(x.createdAt).format('YYYY-MM-DD') === date,
                )
              : events.data;
            const checkinMembershipByUserId = buildMembershipByUserId(
              events?.config?.userMemberships,
              moment().unix(),
            );
            const checkinsWithMembership = checkins.map((c: any) => ({
              ...c,
              membership: pickMembership(
                c.membership,
                membershipByUserId.get(c.userId),
                checkinMembershipByUserId.get(c.userId),
              ),
            }));
            setOrgData(mergeCheckinsByMember(checkinsWithMembership));
            setDataInfo(events?.config.userInfo);
          }
        } else {
          const today = moment().format('YYYY-MM-DD');
          const [members, todaysCheckins] = await Promise.all([
            getFacilityMembersAction({
              clubId: clubInfo?.id,
              signal: abortSignal,
              search: serverSearchRef.current,
            }),
            getFacilityCheckins(clubInfo.id, today, abortSignal, 500),
          ]);
          if (requestId !== getDataRequestId.current) return;

          if (members?.data?.length > 0) {
            const userInfo = members?.config.userInfo;
            const checkedInTodayIds = new Set(
              (todaysCheckins?.data ?? [])
                .filter((x: any) => moment.unix(x.createdAt).format('YYYY-MM-DD') === today)
                .map((x: any) => x.userId),
            );
            const notCheckedInToday = members.data.filter(
              (x: any) => !checkedInTodayIds.has(x.userId),
            );
            const sortedData = [...notCheckedInToday].sort((a, b) =>
              (userInfo.find((x: any) => x.id == a.userId)?.firstName ?? '').localeCompare(
                userInfo.find((x: any) => x.id == b.userId)?.firstName ?? '',
              ),
            );
            setOrgData(sortedData);
            setDataInfo(userInfo);
          }
        }
      }
    } catch (err: any) {
      // A duplicate in-flight request to the same endpoint gets auto-aborted
      // (see axios.ts request dedupe) whenever checkinTab/focus effects both
      // fire on mount — that's expected, not a real failure.
      if (err?.name !== 'CanceledError' && err?.code !== 'ERR_CANCELED') {
        throw err;
      }
    } finally {
      if (requestId === getDataRequestId.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  };

  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  }
  const [isLoadingCheckin, setIsLoadingCheckin] = useState(false);
  const [checkinPhase, setCheckinPhase] = useState<
    'success' | 'denied' | 'guests' | 'allSet'
  >('success');

  const emptyGuest = () => ({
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

  const updateGuest = (id: string, patch: Record<string, any>) =>
    setGuests(prev => prev.map(g => (g.id === id ? { ...g, ...patch } : g)));

  const removeGuest = (id: string) =>
    setGuests(prev => prev.filter(g => g.id !== id));

  type GuestFieldErrors = {
    firstName?: string;
    lastName?: string;
    email?: string;
    gender?: string;
  };

  const [guestErrors, setGuestErrors] = useState<Record<string, GuestFieldErrors>>({});

  const getGuestFieldErrors = (g: GuestType): GuestFieldErrors => {
    const errors: GuestFieldErrors = {};
    if (!g.firstName?.trim()) errors.firstName = 'First name is required.';
    if (!g.lastName?.trim()) errors.lastName = 'Last name is required.';
    if (!g.email?.trim()) errors.email = 'Email is required.';
    else if (!validateEmail(g.email.trim())) errors.email = 'Enter a valid email.';
    if (!g.gender) errors.gender = 'Gender is required.';
    return errors;
  };

  const getGuestValidationError = (g: GuestType) => {
    const errors = getGuestFieldErrors(g);
    return errors.firstName ?? errors.lastName ?? errors.email ?? errors.gender ?? null;
  };


  const updateGuestField = (id: string, patch: Record<string, any>) => {
    updateGuest(id, patch);
    setGuestErrors(prev => {
      if (!prev[id]) return prev;
      const next = { ...prev[id] };
      Object.keys(patch).forEach(key => delete (next as any)[key]);
      return { ...prev, [id]: next };
    });
  };

  const confirmGuest = (id: string) => {
    const guest = guests.find(g => g.id === id);
    if (!guest) return false;
    const fieldErrors = getGuestFieldErrors(guest);
    if (Object.keys(fieldErrors).length > 0) {
      setGuestErrors(prev => ({ ...prev, [id]: fieldErrors }));
      return false;
    }
    setGuestErrors(prev => ({ ...prev, [id]: {} }));
    updateGuest(id, { confirmed: true });
    return true;
  };

  // Confirms whichever guest is still being edited (if any) before appending
  // a fresh blank row, so at most one guest is ever in the edit-form state.
  const addGuest = () => {
    const pending = guests.find(g => !g.confirmed);
    if (pending && !confirmGuest(pending.id)) return;
    setGuests(prev => [...prev, emptyGuest()]);
  };

  const guestsRef = useRef<GuestType[]>(guests);
  useEffect(() => {
    guestsRef.current = guests;
  }, [guests]);


  useEffect(() => {
    if (checkinPhase !== 'guests' || !userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onGuestWaiverSigned = (data: GuestWaiverSignedPayload) => {
      const match = findSignedGuest(guestsRef.current, data, clubInfo?.id);
      if (match) {
        updateGuest(match.id, { waiverSigned: true });
        Toast.show({ type: 'success', text2: `${match.firstName} has signed the waiver.` });
      }
    };
    socket.on('guest_waiver:signed', onGuestWaiverSigned);

    return () => {
      socket.off('guest_waiver:signed', onGuestWaiverSigned);
    };
  }, [checkinPhase, userInfo?.userId, clubInfo?.id]);

  const pendingWaiverTokens = getPendingWaiverTokens(guests);
  const pendingWaiverKey = pendingWaiverTokens.map(x => `${x.id}:${x.token}`).join('|');

  useEffect(() => {
    if (checkinPhase !== 'guests' || !pendingWaiverKey) return;
    let cancelled = false;
    const poll = async () => {
      await Promise.all(
        getPendingWaiverTokens(guestsRef.current).map(async ({ id, token }) => {
          try {
            const signed = await getGuestWaiverStatusAction(token);
            if (cancelled || !signed) return;
            const guest = guestsRef.current.find(g => g.id === id);
            if (!guest || guest.waiverSigned) return;
            updateGuest(id, { waiverSigned: true });
            Toast.show({ type: 'success', text2: `${guest.firstName} has signed the waiver.` });
          } catch {}
        }),
      );
    };
    poll();
    const timer = setInterval(poll, GUEST_WAIVER_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [checkinPhase, pendingWaiverKey]);

  const allSetAvatarList = [
    { key: 'member', kind: 'member' as const },
    ...guests
      .filter(g => g.confirmed && g.firstName?.trim())
      .map(g => ({ key: g.id, kind: 'guest' as const, guest: g })),
  ];

  const [qrGuest, setQrGuest] = useState<GuestType | null>(null);
  const [qrLink, setQrLink] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [signingGuest, setSigningGuest] = useState<GuestType | null>(null);
  const [waiverData, setWaiverData] = useState<GetWaiverCheckinResType | null>(null);
  const [isLoadingWaiver, setIsLoadingWaiver] = useState(false);
  const [sendingEmailGuestId, setSendingEmailGuestId] = useState<string | null>(null);
  const [sendingSmsGuestId, setSendingSmsGuestId] = useState<string | null>(null);

  const isGuestsFormValid =
    guests.length > 0 &&
    guests.every(
      g =>
        g.confirmed &&
        !getGuestValidationError(g) &&
        (!waiverData?.required || g.waiverSigned),
    );

  useEffect(() => {
    if (checkinPhase !== 'guests' || !clubInfo?.id) return;
    setIsLoadingWaiver(true);
    Promise.all([
      getWaiverCheckinAction({ clubId: clubInfo.id, signal: abortSignal }).catch(err => {
        console.log('[Checkins][waiver] checkin fetch failed:', err);
        return undefined;
      }),
      getWaiverSettingsAction({ clubId: clubInfo.id, signal: abortSignal }).catch(err => {
        console.log('[Checkins][waiver] settings fetch failed:', err);
        return undefined;
      }),
    ])
      .then(([checkinRes, settingsRes]) => {
        const resolved = withGuestClubWaiver(checkinRes, settingsRes);
        console.log('[Checkins][guest-waiver]', {
          clubId: clubInfo.id,
          checkinWaiverId: checkinRes?.waiver?.id ?? null,
          settingsWaiverId: settingsRes?.clubWaiver?.id ?? null,
          guestWaiverRule: settingsRes?.clubWaiver?.guestWaiverRule ?? null,
          resolvedWaiverId: resolved?.waiver?.id ?? null,
        });
        setWaiverData(resolved);
      })
      .catch(err => {
        console.log('[Checkins][waiver] fetch failed:', err);
        setWaiverData(null);
      })
      .finally(() => setIsLoadingWaiver(false));
  }, [checkinPhase, clubInfo?.id]);

  const qrRequestId = useRef(0);

  const closeGuestQr = () => {
    qrRequestId.current++;
    setQrGuest(null);
    setQrLink(null);
    setIsLoadingQr(false);
  };

  const showGuestQr = async (guest: GuestType) => {
    if (!clubInfo?.id || !waiverData?.waiver?.id) {
      Toast.show({ type: 'error', text2: 'Waiver is not available yet. Please try again.' });
      return;
    }
    const requestId = ++qrRequestId.current;
    const isStale = () => requestId !== qrRequestId.current;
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
        if (!isStale()) setQrLink(res.url);
      } else if (!isStale()) {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrGuest(null);
      }
    } catch (err) {
      if (!isStale()) {
        Toast.show({ type: 'error', text2: 'Failed to generate QR code. Please try again.' });
        setQrGuest(null);
      }
    } finally {
      if (!isStale()) setIsLoadingQr(false);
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
      Toast.show(getGuestWaiverDeliveryToast('sms', guest.firstName, { res }));
    } catch (err) {
      Toast.show(getGuestWaiverDeliveryToast('sms', guest.firstName, { err }));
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
      Toast.show(getGuestWaiverDeliveryToast('email', guest.firstName, { res }));
    } catch (err) {
      Toast.show(getGuestWaiverDeliveryToast('email', guest.firstName, { err }));
    } finally {
      setSendingEmailGuestId(null);
    }
  };

  const signGuestWaiver = (id: string) => updateGuest(id, { waiverSigned: true });

  const playCheckinSound = () => {
    try {
      let sound = new Sound('success.mp3', Sound.MAIN_BUNDLE, err => {
        if (err) {
          console.log('error', err);
          return;
        }
        try {
          sound.setVolume(1);
          sound.setPan(1);
          sound.stop(() => {
            sound.play(success => {
              console.log('success', success);
            });
          });
        } catch (err) {
          console.log('sound playback error', err);
        }
      });
    } catch (err) {
      console.log('sound error', err);
    }
  };

  const [checkinFailure, setCheckinFailure] = useState<{
    alreadyCheckedIn: boolean;
    message: string;
  } | null>(null);
  const [memberWaiver, setMemberWaiver] = useState<WaiverType | null>(null);
  const [isSigningMemberWaiver, setIsSigningMemberWaiver] = useState(false);
  const adminTokenRef = useRef('');
  const memberCheckinRequestId = useRef(0);
  const checkinRecordedRef = useRef(false);

  const guestsAllowed = canAddGuests(clubInfo?.allowGuest, activeId?.[0]?.passCount);

  const closeCheckinModal = () => {
    setShowCheckin(false);
    if (checkinRecordedRef.current) {
      checkinRecordedRef.current = false;
      setIsRefreshing(true);
    }
  };

  const memberForWaiver = useMemo<GuestType | null>(() => {
    const member = activeId?.[1];
    if (!member) return null;
    return {
      id: String(activeId?.[0]?.userId ?? ''),
      firstName: member.firstName ?? '',
      lastName: member.lastName ?? '',
      email: member.email ?? '',
      phone: member.phone ?? '',
      gender: member.gender?.code ?? member.gender ?? '',
      dob: member.birthDate ?? '',
      isChild: false,
      confirmed: true,
      waiverSigned: false,
    };
  }, [activeId]);

  const failMemberCheckin = (alreadyCheckedIn: boolean, message: string) => {
    setCheckinFailure({ alreadyCheckedIn, message });
    setCheckinPhase('denied');
  };

  const startMemberCheckin = async () => {
    const requestId = ++memberCheckinRequestId.current;
    const isStale = () => requestId !== memberCheckinRequestId.current;
    let awaitingWaiver = false;
    setMemberWaiver(null);
    setCheckinFailure(null);
    adminTokenRef.current = '';
    setIsLoadingCheckin(true);
    try {
      const tokenRes = await createAdminCheckinTokenAction({
        clubId: clubInfo?.id,
        userId: activeId[0]?.userId,
      });
      if (isStale()) return;
      if (!tokenRes?.token) {
        failMemberCheckin(false, '');
        return;
      }
      const scan: any = await scanCheckinQrTokenAction({ token: tokenRes.token });
      if (isStale()) return;
      if (scan?.status === 'CHECK_IN_SUCCESS') {
        checkinRecordedRef.current = true;
        playCheckinSound();
        setCheckinPhase('success');
      } else if (scan?.status === 'WAIVER_REQUIRED' && scan?.waiver?.id) {
        adminTokenRef.current = tokenRes.token;
        awaitingWaiver = true;
        setMemberWaiver(scan.waiver);
      } else if (scan?.status === 'ALREADY_CHECKED_IN') {
        checkinRecordedRef.current = true;
        failMemberCheckin(true, 'This member has already checked in today.');
      } else {
        failMemberCheckin(false, scan?.message ?? '');
      }
    } catch (err: any) {
      if (!isStale()) {
        if (isAlreadyCheckedInError(err)) checkinRecordedRef.current = true;
        failMemberCheckin(isAlreadyCheckedInError(err), getCheckinErrorMessage(err));
      }
    } finally {
      if (!isStale() && !awaitingWaiver) setIsLoadingCheckin(false);
    }
  };

  const closeMemberWaiver = () => {
    memberCheckinRequestId.current++;
    adminTokenRef.current = '';
    setMemberWaiver(null);
    setIsLoadingCheckin(false);
    setShowCheckin(false);
  };

  const submitMemberWaiver = async (payload: SignaturePayload) => {
    if (!memberWaiver?.id || !adminTokenRef.current || isSigningMemberWaiver) return;
    setIsSigningMemberWaiver(true);
    try {
      const sign = (adminToken: string) =>
        signWaiverAction({
          waiverId: memberWaiver.id,
          data: {
            participantType: 'member',
            adminToken,
            signatureType: payload.signatureType,
            signatureBase64: payload.signatureBase64,
            signatureText: payload.signatureText,
            filledData: payload.filledData,
          },
        });
      const isTokenExpired = (err: any) =>
        getCheckinErrorStatus(err) === 403 &&
        /expired admin token/i.test(getCheckinErrorMessage(err));
      try {
        try {
          await sign(adminTokenRef.current);
        } catch (err: any) {
          if (!isTokenExpired(err)) throw err;
          const fresh = await createAdminCheckinTokenAction({
            clubId: clubInfo?.id,
            userId: activeId[0]?.userId,
          });
          if (!fresh?.token) throw err;
          adminTokenRef.current = fresh.token;
          await sign(fresh.token);
        }
      } catch (err: any) {
        if (!isAlreadyCheckedInError(err)) throw err;
      }
      adminTokenRef.current = '';
      checkinRecordedRef.current = true;
      setMemberWaiver(null);
      playCheckinSound();
      setCheckinPhase('success');
      setIsLoadingCheckin(false);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getCheckinErrorMessage(err, 'Failed to sign the waiver. Please try again.'),
      });
    } finally {
      setIsSigningMemberWaiver(false);
    }
  };

  const showGuestsNotAdded = (message?: string) => {
    setCheckinPhase('guests');
    Toast.show({
      type: 'error',
      text1: 'Check-in Failed',
      text2: message || 'Could not add guests. Please try again.',
    });
  };

  const runCheckin = async (guestsParam: any, closeOnSuccess = false) => {
    setIsLoadingCheckin(true);
    try {
      const res = await checkinClubAction({
        clubId: clubInfo?.id,
        userId: activeId[0]?.userId,
        guests: guestsParam,
      });
      if (res?.status?.toString().startsWith(2)) {
        checkinRecordedRef.current = true;
        playCheckinSound();
        setCheckinPhase(closeOnSuccess ? 'allSet' : 'success');
      } else {
        showGuestsNotAdded();
      }
    } catch (err: any) {
      showGuestsNotAdded(getCheckinErrorMessage(err));
    } finally {
      setIsLoadingCheckin(false);
    }
  };

  useEffect(() => {
    if (showCheckin && activeId) {
      setGuests([]);
      setCheckinPhase('success');
      checkinRecordedRef.current = false;
      startMemberCheckin();
    }
  }, [showCheckin]);
  useEffect(() => {
    if (!hasMountedTabEffectRef.current) {
      hasMountedTabEffectRef.current = true;
      return;
    }
    getData();
  }, [checkinTab]);

  useEffect(() => {
    if (checkinTab == 'checkins') {
      getData();
    }
  }, [date]);

  useEffect(() => {
    const next = getServerSearchTerm(search);
    const timer = setTimeout(() => setServerSearch(next), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (serverSearchRef.current === serverSearch) return;
    serverSearchRef.current = serverSearch;
    if (checkinTab == 'members') {
      getData();
    }
  }, [serverSearch]);

  useEffect(() => {
    if (isRefreshing) {
      getData();
    }
  }, [isRefreshing]);

  if (!canManageCheckin) {
    return (
      <ScreenView>
        <MyHeader title={t('checkins')} profile />
        <View style={globalStyles.emptyContainer}>
          <Text style={globalStyles.emptyTxt}>{t('access_denied')}</Text>
        </View>
      </ScreenView>
    );
  }

  return (
    <ScreenView>
      <MyHeader title={t('checkins')} profile />

      {/* <View style={styles.filterContainer}>
                <Pressable
                    style={styles.filterBtn}
                    onPress={() => { }}
                >
                    <FiltersSvg style={{}} />
                    <Text style={styles.filterTxt}>{t('filters')}</Text>
                </Pressable>
            </View> */}

      <View style={styles.topTabContainer}>
        <TopTab
          title="Search and Check-In"
          isRentalsActive={checkinTab == 'members'}
          onPress={() => setCheckinTab('members')}
          style={{
            height: normalize(48),
            paddingHorizontal: normalize(16),
            paddingVertical: normalize(8),
            borderTopStartRadius: normalize(4),
          }}
          textStyle={{ fontSize: normalize(16), lineHeight: normalize(24) }}
        />
        <TopTab
          title="Check-Ins"
          isRentalsActive={checkinTab == 'checkins'}
          onPress={() => setCheckinTab('checkins')}
          style={{
            height: normalize(48),
            paddingHorizontal: normalize(16),
            paddingVertical: normalize(8),
            borderTopEndRadius: normalize(4),
          }}
          textStyle={{ fontSize: normalize(16), lineHeight: normalize(24) }}
        />
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <Input
          title="Search name or email"
          value={search}
          onChangeText={e => setSearch(e)}
          isSearch
        />
      </View>

      {checkinTab == 'checkins' ? (
        <View style={{ marginHorizontal: 16, marginTop: normalize(8) }}>
          <Pressable
            onPress={() => setShowDatePicker(true)}
            style={styles.dateField}>
            <View style={styles.dateFieldLeft}>
              <ProgramCalendarSvg width={normalize(24)} height={normalize(24)} />
              <Text style={styles.dateFieldTxt}>
                {date ? moment(date, 'YYYY-MM-DD').format('MMM DD, YYYY') : 'Date'}
              </Text>
            </View>
            <ChevronDownSvg width={normalize(16)} height={normalize(16)} />
          </Pressable>
        </View>
      ) : null}

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}>
        <Pressable
          style={styles.dateModalBackdrop}
          onPress={() => setShowDatePicker(false)}
        />
        <View style={styles.dateModalSheet}>
          <View style={styles.dateModalHeader}>
            <Text style={styles.dateModalTitle}>Date</Text>
            <Pressable
              onPress={() => setShowDatePicker(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <CloseSvg />
            </Pressable>
          </View>
          <Calendar
            current={date || moment().format('YYYY-MM-DD')}
            onDayPress={(day: DateData) => {
              setDate(day.dateString);
              setShowDatePicker(false);
            }}
            markedDates={
              date
                ? { [date]: { selected: true, selectedColor: myColors.primary } }
                : {}
            }
            theme={{
              todayTextColor: myColors.primary,
              arrowColor: myColors.primary,
              textDayFontFamily: font[400],
              textMonthFontFamily: font[700],
              textDayHeaderFontFamily: font[500],
            }}
          />
          {date ? (
            <Pressable
              onPress={() => {
                setDate(null);
                setShowDatePicker(false);
              }}
              style={styles.dateModalClear}>
              <Text style={styles.dateModalClearTxt}>Clear date</Text>
            </Pressable>
          ) : null}
        </View>
      </Modal>

      <View style={{ flex: 1, marginHorizontal: normalize(16) }}>
        {checkinTab == 'members' ? (
          <FlatList
            refreshControl={
              <RefreshControl onRefresh={getData} refreshing={false} />
            }
            data={data}
            ItemSeparatorComponent={() => {
              return <View style={globalStyles.line} />;
            }}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1, paddingTop: normalize(8) }}
            contentContainerStyle={{ backgroundColor: colors.background }}
            renderItem={({ item }) => {
              return (
                <CheckinMemberCard
                  item={item}
                  user={dataInfo.find(x => x.id == item.userId)}
                  setIsRefreshing={() => setIsRefreshing(true)}
                  setActiveId={setActiveId}
                  setShowCheckin={setShowCheckin}
                />
              );
            }}
            ListEmptyComponent={
              isLoading ? <CheckinListSkeleton /> : <CheckinsEmptyState />
            }
          />
        ) : (
          <FlatList
            refreshControl={
              <RefreshControl onRefresh={getData} refreshing={false} />
            }
            data={data}
            ItemSeparatorComponent={() => {
              return <View style={globalStyles.line} />;
            }}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1, paddingTop: normalize(8) }}
            contentContainerStyle={{ backgroundColor: colors.background }}
            renderItem={({ item }) => {
              return (
                <CheckinCard
                  item={item}
                  user={dataInfo.find(x => x.id == item.userId)}
                  setIsRefreshing={() => setIsRefreshing(true)}
                />
              );
            }}
            ListEmptyComponent={
              isLoading ? <CheckinListSkeleton /> : <CheckinsEmptyState />
            }
          />
        )}
      </View>
      <Modal
        visible={showCheckin}
        animationType="slide"
        onRequestClose={closeCheckinModal}>
        <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
        <SafeAreaProvider>
          <SafeAreaView
            style={{
              flex: 1,
              backgroundColor:
                checkinPhase == 'denied'
                  ? myColors.error40
                  : checkinPhase == 'guests' || checkinPhase == 'allSet'
                  ? myColors.white
                  : myColors.primary,
            }}
            edges={['bottom']}>
          <SafeAreaView
            style={[
              styles.checkinHeader,
              checkinPhase == 'guests' && styles.checkinHeaderShadow,
            ]}
            edges={['top']}>
            <View style={styles.checkinHeaderRow}>
              <Pressable
                hitSlop={20}
                onPress={() =>
                  checkinPhase == 'guests'
                    ? setCheckinPhase('success')
                    : closeCheckinModal()
                }
                style={styles.checkinHeaderBack}>
                <BackSvg />
              </Pressable>
              <Text
                style={[
                  styles.checkinHeaderTitle,
                  {
                    color:
                      checkinPhase == 'denied'
                        ? myColors.error40
                        : checkinPhase == 'guests'
                        ? myColors.primary
                        : myColors.success30,
                  },
                ]}>
                {checkinPhase == 'denied'
                  ? checkinFailure?.alreadyCheckedIn
                    ? 'Already Checked In'
                    : 'Check-In Failed!'
                  : checkinPhase == 'guests'
                  ? 'Add Guests'
                  : 'Checked-In!'}
              </Text>
            </View>
          </SafeAreaView>

          <ScrollView
            style={[
              styles.checkinBody,
              checkinPhase == 'denied' && { backgroundColor: myColors.error40 },
              checkinPhase == 'guests' && { backgroundColor: myColors.white },
            ]}
            contentContainerStyle={styles.checkinBodyContent}>
            {isLoadingCheckin ? (
              <ActivityIndicator
                color={myColors.white}
                size="large"
                style={{ marginTop: normalize(80) }}
              />
            ) : checkinPhase == 'denied' ? (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <Image
                  source={require('../../assets/images/denied.png')}
                  style={styles.checkinStatusIcon}
                  resizeMode="contain"
                />
                <Text style={styles.checkinStatusTxt}>
                  {checkinFailure?.alreadyCheckedIn ? 'Already Checked In' : 'Check-in Failed!'}
                </Text>
                {checkinFailure?.message ? (
                  <Text style={styles.checkinFailureMsg}>{checkinFailure.message}</Text>
                ) : null}

                {activeId[1]?.profileImage ? (
                  <FastImage
                    style={styles.checkinDeniedAvatar}
                    source={{ uri: activeId[1]?.profileImage }}
                  />
                ) : (
                  <View style={styles.checkinDeniedAvatarPlaceholder}>
                    <ProfilePlaceholder width={normalize(192)} height={normalize(192)} />
                  </View>
                )}

                <Text style={styles.checkinNameTxt}>{activeId[1]?.firstName}</Text>

                {checkinFailure?.alreadyCheckedIn ? null : (
                  <Button
                    style={styles.checkinRetryBtn}
                    textStyle={styles.checkinYesBtnTxt}
                    onPress={startMemberCheckin}
                    title="Try Again"
                  />
                )}
              </View>
            ) : checkinPhase == 'guests' ? (
              <View style={{ width: '100%', alignItems: 'flex-start' }}>
                <Text style={styles.checkinGuestsHeading}>Add Guests</Text>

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
                            style={styles.checkinGuestConfirmBtn}>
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
                          onChangeText={e => updateGuestField(item.id, { email: e })}
                        />
                        <Input
                          placeholder="Phone Number"
                          keyboardType="number-pad"
                          value={item.phone}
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
                            <Text style={styles.guestFieldErrorTxt}>
                              {guestErrors[item.id]?.gender}
                            </Text>
                          ) : null}
                        </View>
                        <DateField
                          label="Date of Birth (Optional)"
                          value={item.dob}
                          maxDate={moment().format('YYYY-MM-DD')}
                          onChange={date => updateGuest(item.id, { dob: date })}
                          icon={
                            <ProgramCalendarSvg width={normalize(18)} height={normalize(18)} />
                          }
                        />
                        <View style={styles.checkinChildRow}>
                          <Text style={styles.checkinChildTxt}>Is a Child</Text>
                          <Toggle
                            value={item.isChild}
                            onValueChange={v => updateGuest(item.id, { isChild: v })}
                          />
                        </View>
                      </View>
                    ),
                  )}
                </View>

                <TouchableOpacity onPress={addGuest} style={styles.checkinAddGuestBtn}>
                  <Plus color={myColors['primary']} />
                  <Text style={styles.checkinAddGuestTxt}>Add another guest</Text>
                </TouchableOpacity>
              </View>
            ) : checkinPhase == 'allSet' ? (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <Image
                  source={require('../../assets/images/check.png')}
                  style={styles.checkinStatusIcon}
                  resizeMode="contain"
                />
                <Text style={styles.allSetTitle}>All Set!</Text>
                <Text style={styles.allSetSubtitle}>Everyone is Checked in.</Text>

                <View style={styles.allSetAvatarRow}>
                  {allSetAvatarList.map((p, idx) => (
                    <View
                      key={p.key}
                      style={{
                        marginRight:
                          idx === allSetAvatarList.length - 1 ? 0 : -normalize(16),
                      }}>
                      {p.kind === 'member' ? (
                        activeId[1]?.profileImage ? (
                          <FastImage
                            style={[styles.allSetAvatar, styles.allSetAvatarMember]}
                            source={{ uri: activeId[1]?.profileImage }}
                          />
                        ) : (
                          <View
                            style={[
                              styles.allSetAvatar,
                              styles.allSetAvatarMember,
                              styles.allSetAvatarCenter,
                            ]}>
                            <ProfilePlaceholder width={normalize(48)} height={normalize(48)} />
                          </View>
                        )
                      ) : (
                        <View
                          style={[
                            styles.allSetAvatar,
                            styles.allSetAvatarGuest,
                            styles.allSetAvatarCenter,
                            { backgroundColor: getGuestAvatarPalette(p.guest.firstName).bg },
                          ]}>
                          <Text
                            style={[
                              styles.allSetAvatarTxt,
                              { color: getGuestAvatarPalette(p.guest.firstName).text },
                            ]}>
                            {getGuestInitials(p.guest.firstName, p.guest.lastName)}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
                <Text style={styles.allSetGreeting}>Have a Great Time!</Text>
              </View>
            ) : (
              <View
                style={{
                  alignItems: 'center',
                  flex: 1,
                  width: '100%',
                  marginBottom: -normalize(20),
                }}>
                <Image
                  source={require('../../assets/images/check.png')}
                  style={styles.checkinStatusIcon}
                  resizeMode="contain"
                />
                <Text style={styles.checkinStatusTxt}>Check-in Successful!</Text>

                {activeId[1]?.profileImage ? (
                  <FastImage
                    style={styles.checkinAvatar}
                    source={{ uri: activeId[1]?.profileImage }}
                  />
                ) : (
                  <View style={styles.checkinAvatarPlaceholder}>
                    <ProfilePlaceholder width={normalize(140)} height={normalize(140)} />
                  </View>
                )}

                <Text style={styles.checkinNameTxt}>{activeId[1]?.firstName}</Text>

                <View style={{ flex: 1 }} />

                {guestsAllowed ? (
                  <Text style={styles.checkinQuestionTxt}>Are There Guests?</Text>
                ) : null}
                <View style={styles.checkinChoiceRow}>
                  {guestsAllowed ? (
                    <Button
                      style={styles.checkinYesBtn}
                      textStyle={styles.checkinYesBtnTxt}
                      onPress={() => {
                        setGuests([emptyGuest()]);
                        setCheckinPhase('guests');
                      }}
                      title="Yes, Add Guests"
                    />
                  ) : null}
                  <Button
                    style={styles.checkinNoBtn}
                    textStyle={styles.checkinNoBtnTxt}
                    onPress={() => {
                      setGuests([]);
                      setCheckinPhase('allSet');
                    }}
                    title={guestsAllowed ? 'No, Continue' : 'Continue'}
                  />
                </View>
              </View>
            )}
          </ScrollView>

          {checkinPhase == 'guests' && !isLoadingCheckin ? (
            <View style={styles.checkinGuestsFooter}>
              <Button
                style={{ width: '100%' }}
                onPress={() => runCheckin(buildCheckinGuests(guests), true)}
                disabled={!isGuestsFormValid}
                title="Check In"
              />
            </View>
          ) : null}

          {checkinPhase == 'allSet' && !isLoadingCheckin ? (
            <View style={styles.checkinGuestsFooter}>
              <Button
                style={{ width: '100%' }}
                onPress={closeCheckinModal}
                title="Done"
              />
            </View>
          ) : null}

          <Modal
            visible={!!qrGuest}
            transparent
            animationType="fade"
            onRequestClose={closeGuestQr}>
            <Pressable style={styles.qrBackdrop} onPress={closeGuestQr}>
              <Pressable style={styles.qrSheet}>
                <View style={styles.qrSheetHeader}>
                  <Text style={styles.qrTitle}>Guest Waiver Access</Text>
                  <Pressable
                    onPress={closeGuestQr}
                    hitSlop={10}
                    style={styles.qrCloseBtn}>
                    <CloseSvg />
                  </Pressable>
                </View>
                <Text style={styles.qrHint}>
                  Ask your guest to scan this QR code to complete the waiver.
                </Text>
                {qrGuest ? (
                  <Text style={styles.qrGuestName} numberOfLines={1}>
                    {`${qrGuest.firstName} ${qrGuest.lastName}`.trim()}
                  </Text>
                ) : null}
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
            hideSigningFor
            onClose={() => setSigningGuest(null)}
            onSubmit={() => {
              if (signingGuest) signGuestWaiver(signingGuest.id);
              setSigningGuest(null);
            }}
          />
          <SignWaiverModal
            visible={!!memberWaiver}
            guest={memberForWaiver}
            clubName={clubInfo?.name}
            waiver={memberWaiver}
            isSubmitting={isSigningMemberWaiver}
            onClose={closeMemberWaiver}
            onSubmit={submitMemberWaiver}
          />
          {showCheckin && <Toast config={toastConfig} props={{ host: 'checkin-modal' }} />}
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </ScreenView>
  );
}

const styles = StyleSheet.create({
  checkinHeader: {
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    backgroundColor: myColors.white,
    alignItems: 'center',
    borderBottomLeftRadius: normalize(16),
    borderBottomRightRadius: normalize(16),
  },
  checkinHeaderShadow: {
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  checkinHeaderRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinHeaderBack: {
    position: 'absolute',
    left: normalize(16),
    top: '50%',
    marginTop: normalize(-16),
  },
  checkinHeaderTitle: {
    fontFamily: font[800],
    fontWeight: '800',
    fontSize: normalize(20),
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  checkinBody: {
    flex: 1,
    backgroundColor: myColors.primary,
  },
  checkinBodyContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: normalize(24),
    paddingTop: normalize(40),
    paddingBottom: normalize(40),
  },
  checkinStatusIcon: {
    width: normalize(80),
    height: normalize(80),
  },
  checkinStatusTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.white,
    marginTop: normalize(8),
  },
  checkinFailureMsg: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.white,
    textAlign: 'center',
    marginTop: normalize(4),
  },
  checkinAvatar: {
    width: normalize(140),
    height: normalize(140),
    borderRadius: normalize(70),
    borderWidth: normalize(4),
    borderColor: myColors.white,
    marginTop: normalize(40),
  },
  checkinAvatarPlaceholder: {
    width: normalize(140),
    height: normalize(140),
    borderRadius: normalize(70),
    borderWidth: normalize(4),
    borderColor: myColors.white,
    backgroundColor: myColors.white,
    marginTop: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  checkinNameTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    color: myColors.white,
    textAlign: 'center',
    marginTop: normalize(16),
  },
  allSetTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.white,
    marginTop: normalize(16),
  },
  allSetSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.white,
  },
  allSetGreeting: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.white,
    marginTop: normalize(16),
    textAlign: 'center',
  },
  allSetAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(24),
  },
  allSetAvatar: {
    width: normalize(56),
    height: normalize(56),
    borderRadius: normalize(28),
    borderWidth: normalize(4),
    overflow: 'hidden',
  },
  allSetAvatarCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  allSetAvatarMember: {
    borderColor: myColors.white,
    backgroundColor: myColors.white,
  },
  allSetAvatarGuest: {
    borderColor: myColors.white,
  },
  allSetAvatarTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
  },
  checkinDeniedAvatar: {
    width: normalize(192),
    height: normalize(192),
    borderRadius: normalize(96),
    borderWidth: normalize(4),
    borderColor: myColors.neutral90,
    marginTop: normalize(40),
  },
  checkinDeniedAvatarPlaceholder: {
    width: normalize(192),
    height: normalize(192),
    borderRadius: normalize(96),
    borderWidth: normalize(4),
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    marginTop: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  checkinRetryBtn: {
    width: normalize(156),
    backgroundColor: myColors.white,
    marginVertical: 0,
    marginTop: normalize(24),
    alignSelf: 'center',
  },
  checkinQuestionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.white,
    marginTop: normalize(16),
    textAlign: 'center',
  },
  checkinChoiceRow: {
    flexDirection: 'row',
    gap: normalize(12),
    width: '100%',
    marginTop: normalize(16),
  },
  checkinYesBtn: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  checkinYesBtnTxt: {
    color: myColors.primary,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  checkinNoBtn: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: normalize(1),
    borderColor: myColors.white,
  },
  checkinNoBtnTxt: {
    color: myColors.white,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  checkinGuestConfirmBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(2),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinGuestsHeading: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginBottom: normalize(20),
  },
  checkinChildRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  checkinChildTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  guestFieldErrorTxt: {
    paddingStart: normalize(5),
    paddingTop: normalize(4),
    color: myColors.error40,
    fontSize: normalize(12),
  },
  checkinAddGuestBtn: {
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
  checkinAddGuestTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
    textAlign: 'center',
  },
  checkinGuestsFooter: {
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
  guestCard: {
    width: '100%',
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(12),
    paddingTop: normalize(16),
    gap: normalize(8),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  guestCardRow: {
    flexDirection: 'row',
    gap: normalize(6),
    alignItems: 'flex-start',
  },
  guestCardAvatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCardAvatarTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
  },
  guestCardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  guestCardName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  guestCardGenderBadge: {
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
  },
  guestCardGenderTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  guestCardDetail: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  guestCardIcons: {
    position: 'absolute',
    top: normalize(12),
    right: normalize(12),
    flexDirection: 'row',
    gap: normalize(8),
  },
  guestCardIconBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCardBannerSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
  },
  guestCardBannerSuccessTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.darkGreen,
  },
  guestCardBannerWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(6),
    backgroundColor: myColors.toastWarningBg,
    borderRadius: normalize(4),
    paddingLeft: normalize(8),
    paddingRight: normalize(12),
    paddingVertical: normalize(6),
  },
  guestCardBannerWarningTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#722522',
  },
  guestCardActions: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  guestCardActionBtn: {
    flex: 1,
    height: normalize(40),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(8),
  },
  guestCardActionBtnDisabled: {
    borderColor: myColors.neutral90,
  },
  guestCardActionTxtDisabled: {
    color: myColors.neutral70,
  },
  guestCardActionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.primary,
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
  qrGuestName: {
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
  dateField: {
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(12),
  },
  dateFieldLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  dateFieldTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  dateModalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000070',
  },
  dateModalSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingHorizontal: normalize(8),
    paddingTop: normalize(8),
    paddingBottom: normalize(24),
  },
  dateModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(12),
  },
  dateModalTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  dateModalClear: {
    alignItems: 'center',
    paddingVertical: normalize(12),
  },
  dateModalClearTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  emptyIllustration: {
    width: normalize(196),
    height: normalize(168),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIllustrationBg: {
    position: 'absolute',
    width: normalize(196),
    height: normalize(168),
  },
  emptyIllustrationIcon: {
    width: normalize(120),
    height: normalize(120),
  },
  emptyTxt: {
    color: myColors.neutral,
  },
  topTabContainer: {
    flexDirection: 'row',
    height: normalize(48),
    marginBottom: normalize(16),
    marginHorizontal: normalize(16),
  },
  filterContainer: {
    borderBottomWidth: 1,
    height: normalize(56),
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: normalize(16),
    borderBottomColor: myColors.neutral90,
  },
  filterBtn: {
    height: '100%',
    gap: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(10),
  },
  filterTxt: {
    textAlign: 'center',
    fontFamily: font[600],
    color: myColors.neutral,
    marginStart: normalize(8),
    textAlignVertical: 'center',
  },
});

export default CheckinsScreen;
