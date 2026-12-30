import React, { useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';

const isEarlySignupWindowOpen = (item?: any) => {
  if (!item?.earlySignupLimitEnabled || !item?.startDate) return true;
  const openTime = moment
    .unix(item.startDate)
    .subtract(Number(item.earlySignupDaysBefore) || 0, 'days')
    .subtract(Number(item.earlySignupHoursBefore) || 0, 'hours');
  return moment().isSameOrAfter(openTime);
};
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import useTaxQuote from '../../hooks/useTaxQuote';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { normalize } from '../../utils/responsive';
import { ScreenProp } from '../../navigation/types';
import {
  addUserToLeagueAction,
  confirmUserCardAction,
  getCreditBalanceAction,
  getLeagueAction,
  getLeaguePlayersScoreboardAction,
  getLeagueTeamsScoreboardAction,
  getUserCardsAction,
  initiateSplitPaymentAction,
  removeUserFromLeagueAction,
  setupSelfCardAction,
  updatePaymentAction,
  getWaiverEnrollmentAction,
  signWaiverAction,
  checkinClubAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
} from '../../services/V1/actions';
import SignWaiverModal from '../checkins/SignWaiverModal';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CatSvg,
  ChartSvg,
  ChatBubbleSvg,
  CloseSvg,
  CourtSvg,
  EditSvg,
  LeaveSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  WaitlistSvg,
} from '../../assets/icons';
import WaitlistIcon from '../../assets/icons/svg/WaitlistIcon';
import { subscribeWaitlistRemoved } from '../../utils/waitlistBus';
import {
  hasEventEnded,
  invalidateEventWaitlistCache,
  isUserOnEventWaitlist,
} from '../../utils/waitlistEvents';
import {
  WaitlistConfirmInterval,
  getWaitlistAutoBookingMode,
  getWaitlistConfirmIntervals,
  getWaitlistSettingsCached,
  isWaitlistModuleEnabled,
} from '../../utils/waitlistSettings';
import WaitlistPreferenceModal from '../../components/WaitlistPreferenceModal';
import {
  initPaymentSheet,
  isPlatformPaySupported,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';

import ROW from '../../components/ROW';
import LeagueScheduleTab from './LeagueScheduleTab';
import LeagueAddGameModal from './LeagueAddGameModal';
import LeagueMedal1Icon from './LeagueMedal1Icon';
import LeagueMedal2Icon from './LeagueMedal2Icon';
import LeagueMedal3Icon from './LeagueMedal3Icon';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import ProgramPlaceholder from '../../assets/icons/svg/ProgramPlaceholder';
import TitleText from '../../components/TitleText';

import { FlatList } from 'react-native-gesture-handler';
import { createChat, createGroupChat } from '../../services/V1/Chat';
import ManageWaitlistModal from '../../components/ManageWaitlistModal';
import { getGuestInitials, getGuestAvatarPalette } from '../checkins/guestUtils';
import FastImage from '@d11/react-native-fast-image';
import SavedCardPaymentModal, { SavedCard } from '../../components/SavedCardPaymentModal';
import LeaveOccurrenceConfirmModal, {
  LeaveRefundPreview,
  getLeaveResultToast,
  getRefundableAmount,
} from '../../components/LeaveOccurrenceConfirmModal';
import { getErrorMessage } from '../../utils/functions';
import { getEnrollSuccessToast, getLeaveEventToast } from '../../utils/enrollmentToast';
import { getGenderMismatch } from '../../utils/eventGender';
import { useFamilyEnroll } from '../../hooks/useFamilyEnroll';
import { useFamilyWaiverGate } from '../../hooks/useFamilyWaiverGate';
import type { FamilyPeopleById } from '../../hooks/useFamilyWaiverGate';
import FamilyEnrollModal from '../../components/FamilyEnrollModal';
import EventLinkPasswordGate from '../../components/EventLinkPasswordGate';
import { useEventLinkAccessGate } from '../../hooks/useEventLinkAccessGate';

const LeagueDetailContent = ({ route }: { route: any }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const [tab, setTab] = useState('scoreboard');
  const [scheduleTabOpened, setScheduleTabOpened] = useState(false);
  const [scoreboard, setScoreboard] = useState([]);
  const [teamScoreboard, setTeamScoreboard] = useState([]);
  const [teamScoreboardInfo, setTeamScoreboardInfo] = useState([]);
  const [scoreboardInfo, setScoreboardInfo] = useState([]);
  const [league, setLeague] = useState();
  const [eventUserInfo, setEventUserInfo] = useState([]);
  const [addGameVisible, setAddGameVisible] = useState(false);
  const [gamesRefreshKey, setGamesRefreshKey] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [chatId, setChatId] = useState('');
  const [waitlistVisible, setWaitlistVisible] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [myWaitlistEntry, setMyWaitlistEntry] = useState<any>(null);
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [didCheckIn, setDidCheckIn] = useState(false);
  const [waitlistPrefVisible, setWaitlistPrefVisible] = useState(false);
  const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto');
  const [waitlistConfirmIntervals, setWaitlistConfirmIntervals] = useState<WaitlistConfirmInterval[]>([]);
  const [skipWaitlistModal, setSkipWaitlistModal] = useState(false);
  const [waitlistModuleEnabled, setWaitlistModuleEnabled] = useState(true);
  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);

  const { clubInfo, sports } = useAppSelector(state => state.clubReducer);
  const { userInfo, userMemberships, userClubs } = useAppSelector(
    state => state.userReducer,
  );
  const isInstructor =
    Number(userClubs?.find((x: any) => x.facilityId == clubInfo?.id)?.roleId) === 9;
  const { canManageLeague } = useFacilityPermission();

  //const [leagueItem, getData} = route.params;
  const id = route.params?.id;
  const getData = route.params?.getData;

  const allowClubCredit = clubInfo?.allowClubCredit !== false;

  let membershipInfo =
    userMemberships?.find(
      x => x.membership.facilityMembership.facilityId == clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
        x => x.membership.facilityMembership.facilityId == clubInfo?.id,
      )?.membership?.facilityMembership
      : null;

  let amount = Number(league?.cost) || 0;
  const originalAmount = amount;
  if (membershipInfo) {
    amount = ((100 - Number(membershipInfo?.discountLeague ?? 0)) * amount) / 100;
  }
  const {taxAmount, included: taxIncluded} = useTaxQuote(
    clubInfo?.id,
    amount > 0 ? [{category: 'leagues', amount}] : [],
  );
  const displayAmount = amount + (taxIncluded ? 0 : taxAmount);
  const paymentBreakdown = useMemo(
    () => ({
      price: originalAmount,
      discount: Math.max(0, originalAmount - amount),
      tax: taxAmount,
      taxIncluded,
    }),
    [originalAmount, amount, taxAmount, taxIncluded],
  );

  // Same 3-way rank comparator as the web LeagueStandingTab: most wins first,
  // tie-break by total points, tie-break by fewer losses.
  const getPlayed = (x: any) => x?.stats?.totalGames ?? x?.played ?? 0;
  const getWins = (x: any) => x?.stats?.totalWins ?? x?.wins ?? 0;
  const getLosses = (x: any) => x?.stats?.totalLosses ?? x?.losses ?? 0;
  const getPoints = (x: any) =>
    x?.stats?.totalScore ?? x?.stats?.totalPoints ?? x?.totalPoints ?? 0;

  const rankSort = (a: any, b: any) =>
    getWins(b) - getWins(a) ||
    getPoints(b) - getPoints(a) ||
    getLosses(a) - getLosses(b);

  const defaultTabSet = useRef(false);

  async function fetchData() {
    const leagueRes = await getLeagueAction(id);
    if (leagueRes?.data) {
      setLeague(leagueRes.data[0]);
    }
    setEventUserInfo(leagueRes?.config?.userInfo ?? []);
    const scoreboradRes = getLeaguePlayersScoreboardAction(id);

    if (leagueRes?.data?.[0]?.teamSize > 1) {
      if (!defaultTabSet.current) {
        setTab('teamscoreboard');
      }
      const teamscoreboradRes = await getLeagueTeamsScoreboardAction(id);
      if (teamscoreboradRes?.data) {
        setTeamScoreboard([...teamscoreboradRes.data].sort(rankSort));
        setTeamScoreboardInfo(teamscoreboradRes.config.userInfo);
      }
    }
    defaultTabSet.current = true;
    const values = await Promise.all([scoreboradRes]);

    if (values[0]?.data) {
      setScoreboard([...values[0].data].sort(rankSort));
      setScoreboardInfo(values[0].config.userInfo);
    }
  }

  const getScoreUserInfo = id => {
    return scoreboardInfo?.find(x => x.id == id);
  };

  const getTeamScoreUserInfo = id => {
    return teamScoreboardInfo?.find(x => x.id == id);
  };

  useEffect(() => {
    fetchData().finally(() => setInitialLoading(false));
  }, []);

  useEffect(() => {
    (async function () {
      console.log(await isPlatformPaySupported());
    })();
  }, [isPlatformPaySupported]);

  const setup = async (customer, ephemeralKey, paymentIntent) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      customerId: customer,
      returnURL: 'courtmatch://payment',
      customerEphemeralKeySecret: ephemeralKey,
      paymentIntentClientSecret: paymentIntent,
      applePay: {
        merchantCountryCode: 'US',
      },
      // Set `allowsDelayedPaymentMethods` to true if your business can handle payment
      //methods that complete payment after a delay, like SEPA Debit and Sofort.
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: {
        name: userInfo?.firstName,
        email: userInfo?.email,
      },
    });
    if (error) {
      console.log('init', error);

      // handle error
    }
  };
  const [isSubmit, setIsSubmit] = useState(false);
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);
  const [pendingWaiver, setPendingWaiver] = useState<any>(null);
  const [checkingWaiver, setCheckingWaiver] = useState(false);
  const [signingWaiver, setSigningWaiver] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [enrollUserIds, setEnrollUserIds] = useState<number[]>([]);
  const [isCheckingFamilyWaiver, setIsCheckingFamilyWaiver] = useState(false);
  const isOnBehalf =
    enrollUserIds.length > 0 &&
    !(enrollUserIds.length === 1 && enrollUserIds[0] === userInfo?.userId);
  const enrollCount = isOnBehalf ? enrollUserIds.length : 1;
  const groupBreakdown = useMemo(
    () => ({
      ...paymentBreakdown,
      price: Number((paymentBreakdown.price * enrollCount).toFixed(2)),
      discount: Number((paymentBreakdown.discount * enrollCount).toFixed(2)),
      tax: Number((paymentBreakdown.tax * enrollCount).toFixed(2)),
    }),
    [paymentBreakdown, enrollCount],
  );
  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const fetchSavedCards = () => {
    if (!userInfo?.userId) {
      return;
    }
    setIsLoadingCards(true);
    getUserCardsAction(userInfo.userId)
      .then(data => {
        const list = (data as any)?.data ?? data;
        setSavedCards(Array.isArray(list) ? list : []);
      })
      .finally(() => setIsLoadingCards(false));
  };

  useEffect(() => {
    if (!showPayment) return;
    setSelectedCard(null);
    if (amount > 0 && userInfo?.userId && clubInfo?.id) {
      fetchSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPayment]);

  const handleAddCard = async () => {
    if (!userInfo?.userId || isAddingCard) {
      return;
    }
    setIsAddingCard(true);
    try {
      const setupData = await setupSelfCardAction();
      const clientSecret = setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;

      if (!clientSecret) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }

      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: { merchantCountryCode: 'US' },
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({ type: 'error', text2: initError.message });
        return;
      }

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({ type: 'error', text2: presentError.message });
        }
        return;
      }

      const { setupIntent } = await retrieveSetupIntent(clientSecret);
      if (setupIntent?.paymentMethodId) {
        const confirmResult = await confirmUserCardAction(userInfo.userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({ type: 'error', text2: t('payment_failed') });
          return;
        }
        fetchSavedCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const requiredWaiverFor = async (eventId: number) => {
    const enrollment = await getWaiverEnrollmentAction({
      eventId,
      userId: userInfo?.userId,
    });
    if (!enrollment?.required) return null;
    return enrollment.waivers?.[0] ?? null;
  };

  const guestFromUser = {
    id: String(userInfo?.userId ?? ''),
    firstName: userInfo?.firstName ?? '',
    lastName: userInfo?.lastName ?? '',
    email: userInfo?.email ?? '',
    phone: userInfo?.phone ?? '',
    gender: userInfo?.gender ?? '',
    dob: userInfo?.dob ?? '',
    isChild: false,
    confirmed: true,
    waiverSigned: false,
  };

  useEffect(() => {
    if (!showPayment || !allowClubCredit || !clubInfo?.id) return;
    setIsCreditLoading(true);
    getCreditBalanceAction(clubInfo.id)
      .then(b => setCreditBalance(Number(b) || 0))
      .finally(() => setIsCreditLoading(false));
  }, [showPayment, clubInfo?.id, allowClubCredit]);

  // GET /event/{id} returns userWaitlist, so the footer state survives an app
  // restart. The per-event waitlist endpoint is admin-only.
  useEffect(() => {
    if (!id || canManageLeague || !userInfo?.userId) return;
    if (isUserOnEventWaitlist(league, userInfo.userId)) {
      setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
    }
  }, [
    id,
    (league as any)?.userWaitlist,
    (league as any)?.waitlistRank,
    (league as any)?.confirmed,
    canManageLeague,
    userInfo?.userId,
  ]);


  useEffect(() => {
    return subscribeWaitlistRemoved(eventId => {
      if (eventId == id) setMyWaitlistEntry(null);
    });
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res: any = await getWaitlistSettingsCached();
      if (cancelled || !res || res.error) return;
      setWaitlistConfirmIntervals(getWaitlistConfirmIntervals(res));
      setSkipWaitlistModal(getWaitlistAutoBookingMode(res) === 'add_automatically');
      setWaitlistModuleEnabled(isWaitlistModuleEnabled(res, 'league'));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const joinWaitlistHandler = async () => {
    if (!userInfo?.userId || !id) return;
    if (!skipWaitlistModal) {
      setWaitlistPreference(amount > 0 ? 'notify' : 'auto');
      setWaitlistPrefVisible(true);
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      // Paid events are always "notify me" - the backend clamps autoBook to
      // false for them anyway (same rule the preference modal enforces via
      // allowAutoBook={!(amount > 0)}), but the member should be told that up
      // front instead of seeing a generic "Joined" toast either way.
      const willAutoBook = !(amount > 0);
      const res: any = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: id,
        autoBook: willAutoBook,
      });
      if (res && !res.error) {
        setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
        invalidateEventWaitlistCache(id);
        Toast.show({
          type: 'success',
          text2: willAutoBook
            ? t('joined_the_waitlist') || 'Joined the Waitlist'
            : t('joined_the_waitlist_notify') ||
              "Joined the Waitlist — we'll notify you when a spot opens",
        });
      } else {
        const msg = res?.error || t('error_occurred') || 'An error occurred';
        const lowerMsg = String(msg).toLowerCase();
        if (lowerMsg.includes('already') && lowerMsg.includes('waitlist')) {
          setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
        } else {
          Toast.show({ type: 'error', text2: msg });
        }
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const leaveWaitlistHandler = async () => {
    if (!id) return;
    setIsJoiningWaitlist(true);
    try {
      const res: any = await leaveEventWaitlistAction(id);
      if (res && !res.error) {
        setMyWaitlistEntry(null);
        invalidateEventWaitlistCache(id);
        Toast.show({
          type: 'success',
          text2: t('left_waitlist') || 'You left the waitlist',
        });
      } else {
        Toast.show({ type: 'error', text2: res?.error || t('error_occurred') || 'An error occurred' });
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const saveWaitlistPreferenceHandler = async () => {
    if (!userInfo?.userId || !id) {
      setWaitlistPrefVisible(false);
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const joinRes: any = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: id,
        autoBook: waitlistPreference === 'auto',
      });
      if (joinRes && !joinRes.error) {
        setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
        setWaitlistPrefVisible(false);
        invalidateEventWaitlistCache(id);
        Toast.show({
          type: 'success',
          text2: t('joined_the_waitlist') || 'Joined the Waitlist',
        });
      } else {
        const msg = joinRes?.error || t('error_occurred') || 'An error occurred';
        const lowerMsg = String(msg).toLowerCase();
        if (lowerMsg.includes('already') && lowerMsg.includes('waitlist')) {
          setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
          setWaitlistPrefVisible(false);
        } else {
          Toast.show({ type: 'error', text2: msg });
        }
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const addGameHandler = () => {
    if (userInfo?.userId) {
      setAddGameVisible(true);
    }
  };
  const leaveInFlightRef = useRef(false);
  const unenrollHandler = async (preview?: LeaveRefundPreview | null) => {
    if (!userInfo?.userId || leaveInFlightRef.current) {
      return;
    }
    leaveInFlightRef.current = true;
    setIsSubmit(true);
    try {
      const res = await removeUserFromLeagueAction({
        userIds: [userInfo.userId],
        eventId: league.id,
      });
      setLeaveConfirmVisible(false);
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') });
        return;
      }
      const refunds = (res as any)?.refunds;
      Toast.show({
        type: Array.isArray(refunds) && refunds.some((r: any) => r.status === 'failed') ? 'error' : 'success',
        text2: getLeaveResultToast(t, refundableAmount, preview, refunds),
      });
      fetchData();
      getData();
      navigation.goBack();
    } catch (err: any) {
      setLeaveConfirmVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred')),
      });
    } finally {
      leaveInFlightRef.current = false;
      setIsSubmit(false);
    }
  };

  const enrollHandler = async () => {
    if (!userInfo?.userId) { return; }
    familyEnroll.start();
  };

  const startSelfEnroll = async () => {
    if (!userInfo?.userId) { return; }
    setCheckingWaiver(true);
    try {
      const waiver = await requiredWaiverFor(league.id);
      if (waiver) {
        setPendingWaiver(waiver);
        return;
      }
    } catch (err) {
      Toast.show({
        type: 'error',
        text2: t('something_went_wrong') || 'Something went wrong',
      });
      return;
    } finally {
      setCheckingWaiver(false);
    }
    if (amount > 0) {
      setShowPayment(true);
      return;
    }
    await doEnroll([userInfo.userId]);
  };

  const doEnroll = async (ids?: number[]) => {
    if (!userInfo?.userId) { return; }

    const enrollIds = ids ?? (enrollUserIds.length ? enrollUserIds : [userInfo.userId]);
    const onBehalf = enrollIds.length !== 1 || enrollIds[0] !== userInfo.userId;
    const payload: any = {
      clubId: clubInfo?.id,
      userIds: enrollIds,
      eventId: league.id,
    };

    const isSplitPayment = !onBehalf && useCredit && creditBalance > 0 && amount > 0;
    const useSavedCard = amount > 0 && !isSplitPayment && !!selectedCard;

    if (amount > 0) {
      setIsSubmit(true);
      try {
        if (useSavedCard) {
          const res = await updatePaymentAction({
            payload: {
              ...payload,
              eventType: 'LEAGUE',
              amount,
              stripeCustomerId: selectedCard.stripeCustomerId,
              stripePaymentMethodId: selectedCard.stripePaymentMethodId,
              clubId: clubInfo?.id,
            },
            clubId: clubInfo?.id,
          });
          const cardPaid = (res as any)?.data?.cardPaid;
          if (cardPaid || (res as any)?.data === true) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
            getData();
          } else {
            Toast.show({ type: 'error', text2: t('payment_failed') });
          }
        } else if (isSplitPayment) {
          const creditToApply = Math.min(creditBalance, displayAmount);
          const splitRes = await initiateSplitPaymentAction({
            eventId: league.id,
            creditAmount: creditToApply,
            app: amount > 0,
          });
          if (splitRes.fullyPaidByCredit) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
            getData();
          } else if (splitRes.paymentIntent) {
            await setup(null, null, splitRes.paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
            } else {
              Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
              fetchData();
              getData();
            }
          } else {
            Toast.show({ type: 'error', text2: t('payment_failed') });
          }
        } else {
          payload.sessionId = null;
          payload.eventType = 'LEAGUE';
          payload.amount = amount;
          payload.app = true;

          const res: any = await updatePaymentAction({
            payload: { ...payload, clubId: clubInfo?.id },
            clubId: clubInfo?.id,
          });
          if (res?.data === true) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
            getData();
            return;
          }
          const paymentIntent = res?.data?.paymentIntent;
          if (!paymentIntent) {
            Toast.show({
              type: 'error',
              text2: res?.error || t('payment_failed') || 'Payment failed',
            });
            return;
          }
          if (res) {
            await setup(null, null, paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
            } else {
              Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
              fetchData();
              getData();
            }
          }
        }
      } catch (err: any) {
        const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
        const message = Array.isArray(raw) ? raw.join(', ') : raw;
        Toast.show({ type: 'error', text2: message || t('payment_failed') || 'Payment failed' });
      } finally {
        setIsSubmit(false);
      }
      return;
    }

    setIsSubmit(true);
    try {
      const res = await addUserToLeagueAction(payload);
      if (res) {
        Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
        fetchData();
        getData();
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred')),
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const familyWaiver = useFamilyWaiverGate();

  const enrollUsers = async (userIds: number[], people?: FamilyPeopleById) => {
    const selfOnly = userIds.length === 1 && userIds[0] === userInfo?.userId;
    if (userIds.includes(userInfo?.userId)) {
      const genderMismatch = getGenderMismatch(league?.genderCode, userInfo?.gender);
      if (genderMismatch) {
        Toast.show({
          type: 'error',
          text2: t('gender_restricted_event', {
            gender: t(genderMismatch === 'M' ? 'men' : 'women'),
          }),
        });
        return;
      }
    }
    setEnrollUserIds(userIds);
    if (selfOnly) {
      await startSelfEnroll();
      return;
    }
    setIsCheckingFamilyWaiver(true);
    let signed = false;
    try {
      signed = await familyWaiver.gateUsers(league.id, userIds, people);
    } finally {
      setIsCheckingFamilyWaiver(false);
    }
    if (!signed) {
      return;
    }
    if (amount > 0) {
      setShowPayment(true);
      return;
    }
    await doEnroll(userIds);
  };

  const familyEnroll = useFamilyEnroll(enrollUsers);

 
  const getEventUserInfo = (uid: any) =>
    eventUserInfo?.find((u: any) => u.id == uid);

  const userEvents = (league?.userEvents ?? []).map(x => {
    const u = getEventUserInfo(x.userId) ?? getScoreUserInfo(x.userId);
    return {
      ...x,
      firstName: x.firstName ?? u?.firstName ?? '',
      lastName: x.lastName ?? u?.lastName ?? '',
      profileImage: x.profileImage ?? u?.profileImage,
    };
  });
  const userEvent = userEvents?.find(x => x.userId == userInfo?.userId);
  const refundableAmount = getRefundableAmount(userEvent, amount, clubInfo?.paymentModelId);
  const isUserCheckedIn =
    didCheckIn ||
    !!(
      (userEvent as any)?.isCheckedIn ||
      (userEvent as any)?.checkedIn ||
      (userEvent as any)?.checkinDate ||
      (userEvent as any)?.checkInDate ||
      (league as any)?.isCheckedIn
    );

  const checkInHandler = async () => {
    if (!userInfo?.userId || !clubInfo?.id || !id || isUserCheckedIn) return;
    setIsCheckingIn(true);
    try {
      const res: any = await checkinClubAction({
        clubId: clubInfo.id,
        userId: userInfo.userId,
        guests: null,
        eventId: id,
      });
      if (res && !res.error) {
        setDidCheckIn(true);
        Toast.show({
          type: 'success',
          text2: t('checked_in_successfully') || 'Checked in successfully.',
        });
        fetchData();
      } else {
        Toast.show({
          type: 'error',
          text2: res?.error || t('error_occurred') || 'An error occurred',
        });
      }
    } catch (err: any) {
      const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      Toast.show({
        type: 'error',
        text2:
          (Array.isArray(raw) ? raw.join(', ') : raw) ||
          t('error_occurred') ||
          'An error occurred',
      });
    } finally {
      setIsCheckingIn(false);
    }
  };

  const leagueInstructors = (league?.instructors ?? []).map(ins => {
    const u = getEventUserInfo(ins.instructorId) ?? getScoreUserInfo(ins.instructorId);
    return {
      ...ins,
      firstName: ins.firstName ?? u?.firstName ?? '',
      lastName: ins.lastName ?? u?.lastName ?? '',
      profileImage: ins.profileImage ?? u?.profileImage,
    };
  });

  const sportName = sports?.find((x: any) => x.id == league?.sportId)?.name || '';
  const genderLabel =
    league?.genderCode == 'M'
      ? `Men's ${league?.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : league?.genderCode == 'F'
      ? `Women's ${league?.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : league?.genderCode == 'A'
      ? `Mixed ${league?.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : league?.teamSize == 1
      ? 'Singles'
      : league?.teamSize
      ? 'Doubles'
      : '';
  const remaining = (league?.capacity ?? 0) - (league?.enrolledCount ?? 0);

  // Real photo when present, otherwise a colored-initials avatar (mirrors the
  // guest check-in / league-schedule-step initials pattern).
  const personAvatar = (person: any, size = 32) => {
    const dim = normalize(size);
    if (person?.profileImage) {
      return (
        <FastImage
          source={{ uri: person.profileImage }}
          style={{ width: dim, height: dim, borderRadius: dim / 2 }}
        />
      );
    }
    const palette = getGuestAvatarPalette(person?.firstName);
    return (
      <View
        style={{
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.bg,
        }}>
        <Text style={{ color: palette.text, fontFamily: font[700], fontSize: dim * 0.4 }}>
          {getGuestInitials(person?.firstName, person?.lastName)}
        </Text>
      </View>
    );
  };

  const startChat = async (userIds: number[]) => {
    if (creatingChat || userIds.length === 0) return;
    setCreatingChat(true);
    try {
      const res: any = await createChat({
        participants: userIds.map(uid => ({ userId: uid })),
        facilityId: clubInfo?.id,
        eventId: id,
      });
      if (res?.status?.toString().startsWith('2') && res?.data?._id) {
        navigation.navigate('MessageIndex', { id: res.data._id });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setCreatingChat(false);
    }
  };

  async function createGroupBtn() {
    if (league?.userEvents?.length <= 2 || creatingChat) {
      return;
    }
    if (chatId == '') {
      setCreatingChat(true);
      try {
        const formData = new FormData();
        formData.append('facilityId', clubInfo?.id);
        formData.append(
          'participants',
          JSON.stringify(league?.userEvents?.map(x => ({ userId: x.userId }))),
        );

        /* if (league?.imageLinks?.files.length > 0) {
          formData.append('files', {
            uri: league?.imageLinks?.files[0]?.link,
            name: league?.name ?? 'chatgroup.jpg',
            type: 'image/jpeg',
          });
        } */

        formData.append('title', league?.name);
        formData.append('eventId', +id);

        const res = await createGroupChat(formData);
        if (res?.status.toString().startsWith(2)) {
          setChatId(res?.data?._id);
          navigation.replace('MessageIndex', { id: res?.data?._id });
        }
      } catch {
      } finally {
        setCreatingChat(false);
      }
    } else {
      navigation.replace('MessageIndex', { id: chatId });
    }
  }

  if (!league || initialLoading) {
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
        <ActivityIndicator size={'large'} color={myColors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={league?.name} icon="back" />
      {showInfo && (
        <>
          <Pressable
            style={{
              backgroundColor: '#00000070',
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              top: 0,
              zIndex: 99998,
            }}
            onPress={() => {
              setShowInfo(false);
            }}></Pressable>
          <View
            style={{
              paddingVertical: Platform.OS == 'ios' ? 48 : 0,
              paddingHorizontal: 16,
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              backgroundColor: '#fff',
              zIndex: 99999,
              width: '80%',
            }}>
            <Pressable
              onPress={() => {
                setShowInfo(false);
              }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 16,
                }}>
                <TitleText style={styles.clubTxt}>{league?.name}</TitleText>
                <CloseSvg />
              </View>
            </Pressable>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {league?.imageLinks?.files?.length > 0 ? (
              <FastImage
                style={{ width: '100%', aspectRatio: 3 / 2, borderRadius: 6 }}
                source={{ uri: league?.imageLinks?.files[0]?.link }}
              />
            ) : (
              <ROW
                bg={'#EAEAEB'}
                w={'100%'}
                style={{ aspectRatio: 3 / 2 }}
                br={6}
                aligncenter
                justifycenter>
                <ProgramPlaceholder width={48} height={48} color={'#c1c1c1'} />
              </ROW>
            )}
            <View style={{ marginVertical: normalize(8), width: '90%' }}>
              <TitleText style={styles.clubTxt}>{league?.name}</TitleText>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: normalize(8),
                  marginTop: normalize(8),
                }}>
                {sportName ? (
                  <View style={styles.statusCon}>
                    <TitleText style={styles.statusTxt}>{sportName}</TitleText>
                  </View>
                ) : null}
                <View style={styles.statusCon}>
                  <TitleText style={styles.statusTxt}>
                    {t('league') || 'League'}
                  </TitleText>
                </View>
                {genderLabel ? (
                  <View style={styles.statusCon}>
                    <TitleText style={styles.statusTxt}>{genderLabel}</TitleText>
                  </View>
                ) : null}
                {league?.facilityEventTypeName ? (
                  <View style={styles.statusCon}>
                    <TitleText style={styles.statusTxt}>
                      {league?.facilityEventTypeName}
                    </TitleText>
                  </View>
                ) : null}
              </View>

              <View style={{ marginTop: normalize(16) }}>
                <View
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <ProgramCalendarSvg />
                  <TitleText style={styles.baseRowTxt}>
                    {moment
                      .unix(league?.startDate)
                      .format(
                        moment.unix(league?.startDate).year() !== moment().year()
                          ? 'MMM DD, YYYY'
                          : 'MMM DD',
                      )}
                    {league?.endDate ? (
                      <>
                        {' - '}
                        {moment
                          .unix(league?.endDate)
                          .format(
                            moment.unix(league?.endDate).year() !== moment().year()
                              ? 'MMM DD, YYYY'
                              : 'MMM DD',
                          )}
                      </>
                    ) : null}
                  </TitleText>
                </View>

                <View
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <CourtSvg />
                  <TitleText style={styles.baseRowTxt}>
                    {league?.facility.name}
                  </TitleText>
                </View>

                <View
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <ChartSvg />
                  <TitleText style={styles.baseRowTxt}>
                    NTRP {league?.levelMinId ? league?.levelMinId + ' -' : ''}{' '}
                    {league?.levelMaxId}
                  </TitleText>
                </View>

                {league?.capacity != null ? (
                  <View
                    style={[
                      styles.row,
                      { flexDirection: langStyle.flexDirection },
                    ]}>
                    <PeopleSvg />
                    <TitleText style={styles.baseRowTxt}>
                      {league?.capacity} - {remaining} {t('remained') || 'Remained'}
                    </TitleText>
                  </View>
                ) : null}

                {canManageLeague ? (
                  <Pressable
                    style={[
                      styles.row,
                      { flexDirection: langStyle.flexDirection },
                    ]}
                    onPress={() =>
                      navigation.navigate('AddEditLeague', {
                        activeId: league,
                        onDone: fetchData,
                      })
                    }>
                    <EditSvg />
                    <TitleText style={[styles.baseRowTxt, { color: myColors.primary }]}>
                      {t('edit_league') || 'Edit League'}
                    </TitleText>
                  </Pressable>
                ) : null}
              </View>

              {leagueInstructors.length > 0 ? (
                <View style={{ marginTop: normalize(16) }}>
                  <TitleText style={styles.baseRowTxt}>
                    {t('instructors') || 'Instructors'}:
                  </TitleText>
                  {leagueInstructors.map((ins: any, index: number) => (
                    <View
                      key={ins.instructorId ?? index}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: normalize(8),
                      }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                        {personAvatar(ins)}
                        <TitleText numberOfLines={1}>{ins.firstName}</TitleText>
                      </View>
                      <Pressable
                        onPress={() => startChat([ins.instructorId])}
                        disabled={creatingChat}
                        hitSlop={8}>
                        {creatingChat ? (
                          <ActivityIndicator size="small" color={myColors.primary} />
                        ) : (
                          <ChatBubbleSvg />
                        )}
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              {userEvents.length > 0 ? (
                <View style={{ marginTop: normalize(16) }}>
                  <TitleText style={styles.baseRowTxt}>
                    {t('players_label') || 'Players:'}
                  </TitleText>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: normalize(8),
                    }}>
                    <View style={{ flexDirection: 'row' }}>
                      {userEvents.slice(0, 4).map((u: any, i: number) => (
                        <View
                          key={u.userId ?? i}
                          style={{
                            marginLeft: i > 0 ? -10 : 0,
                            borderWidth: 2,
                            borderColor: '#fff',
                            borderRadius: 100,
                          }}>
                          {personAvatar(u, 28)}
                        </View>
                      ))}
                      {userEvents.length > 4 ? (
                        <TitleText style={{ marginLeft: normalize(8) }}>
                          +{userEvents.length - 4}
                        </TitleText>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(12) }}>
                      {canManageLeague ? (
                        <Pressable
                          onPress={() =>
                            navigation.navigate('ManageLeaguePlayers', {
                              eventId: id,
                              teamSize: league?.teamSize,
                              capacity: league?.capacity,
                              eventGenderCode: league?.genderCode,
                              eventName: league?.name,
                              onDone: fetchData,
                            })
                          }
                          hitSlop={8}>
                          <EditSvg />
                        </Pressable>
                      ) : null}
                      <Pressable onPress={createGroupBtn} disabled={creatingChat} hitSlop={8}>
                        {creatingChat ? (
                          <ActivityIndicator size="small" color={myColors.primary} />
                        ) : (
                          <ChatBubbleSvg />
                        )}
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}

              {canManageLeague ? (
                <Pressable
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection, marginTop: normalize(16) },
                  ]}
                  onPress={() => setWaitlistVisible(true)}>
                  <WaitlistSvg />
                  <TitleText style={[styles.baseRowTxt, { color: myColors.primary }]}>
                    {t('manage_waitlist') || 'Manage Waitlist'}
                  </TitleText>
                </Pressable>
              ) : null}
            </View>
            </ScrollView>
            {userEvent && !hasEventEnded(league) && String((league as any)?.status) !== '0' ? (
              <Pressable
                disabled={isSubmit}
                onPress={() =>
                  refundableAmount > 0 ? setLeaveConfirmVisible(true) : unenrollHandler()
                }
                accessibilityState={{ busy: isSubmit, disabled: isSubmit }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  position: 'absolute',
                  bottom: 32,
                  left: 16,
                  opacity: isSubmit ? 0.6 : 1,
                }}>
                {isSubmit ? (
                  <ActivityIndicator color={myColors.error} />
                ) : (
                  <LeaveSvg />
                )}
                <TitleText
                  style={{
                    color: myColors.error,
                    fontSize: 14,
                    fontFamily: font[700],
                  }}>
                  {isSubmit ? t('leaving') : t('leave_the_league')}
                </TitleText>
              </Pressable>
            ) : null}
          </View>
        </>
      )}
      <ManageWaitlistModal
        visible={waitlistVisible}
        eventId={id}
        onClose={() => setWaitlistVisible(false)}
      />
      <ROW row justifybetween aligncenter ph={16}>
        <Pressable onPress={() => setShowInfo(true)}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 8,
            }}>
            <CatSvg />
            <TitleText style={{fontFamily: font[700]}}>{league?.name}</TitleText>
          </View>
        </Pressable>
        <Pressable onPress={createGroupBtn} disabled={creatingChat} hitSlop={8}>
          {creatingChat ? (
            <ActivityIndicator size="small" color={myColors.primary} />
          ) : (
            <ChatBubbleSvg />
          )}
        </Pressable>
      </ROW>
      <View
        style={{
          backgroundColor: myColors.neutral90,
          height: 1,
          width: '100%',
          marginVertical: 8,
        }}></View>

      <View
        style={{
          flexDirection: 'row',
          paddingHorizontal: 16,
          marginTop: 8,
          marginBottom: 16,
        }}>
        {league?.teamSize > 1 ? (
          <Pressable style={{flex: 1}} onPress={() => setTab('teamscoreboard')}>
            <View
              style={{
                height: 48,
                paddingHorizontal: 16,
                alignItems: 'center',
                justifyContent: 'center',
                borderTopLeftRadius: normalize(8),
                borderBottomLeftRadius: normalize(8),
                backgroundColor:
                  tab == 'teamscoreboard'
                    ? myColors.primary99
                    : myColors.neutral95,
              }}>
              <TitleText
                style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color:
                    tab == 'teamscoreboard'
                      ? myColors.primary
                      : myColors.neutral70,
                }}>
                Team Scoreboard
              </TitleText>
            </View>
          </Pressable>
        ) : null}
        <Pressable style={{flex: 1}} onPress={() => setTab('scoreboard')}>
          <View
            style={{
              height: 48,
              paddingHorizontal: 16,
              alignItems: 'center',
              justifyContent: 'center',
              borderTopLeftRadius: league?.teamSize > 1 ? 0 : normalize(8),
              borderBottomLeftRadius: league?.teamSize > 1 ? 0 : normalize(8),
              backgroundColor:
                tab == 'scoreboard' ? myColors.primary99 : myColors.neutral95,
            }}>
            <TitleText
              style={{
                fontSize: 16,
                fontWeight: '600',
                color:
                  tab == 'scoreboard' ? myColors.primary : myColors.neutral70,
              }}>
              Scoreboard
            </TitleText>
          </View>
        </Pressable>
        <Pressable
          style={{flex: 1}}
          onPress={() => {
            setTab('games');
            setScheduleTabOpened(true);
          }}>
          <View
            style={{
              height: 48,
              paddingHorizontal: 16,
              alignItems: 'center',
              justifyContent: 'center',
              borderTopRightRadius: normalize(8),
              borderBottomRightRadius: normalize(8),
              backgroundColor:
                tab == 'games' ? myColors.primary99 : myColors.neutral95,
            }}>
            <TitleText
              style={{
                fontSize: 16,
                fontWeight: '600',
                color: tab == 'games' ? myColors.primary : myColors.neutral70,
              }}>
              {t('schedule') || 'Schedule'}
            </TitleText>
          </View>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ paddingTop: normalize(16) }}>
        {scheduleTabOpened ? (
          <View
            style={{
              paddingHorizontal: 16,
              display: tab == 'games' ? 'flex' : 'none',
            }}>
            <LeagueScheduleTab
              leagueId={id}
              isAdmin={canManageLeague}
              refreshKey={gamesRefreshKey}
              onScoreChange={fetchData}
            />
          </View>
        ) : null}
        {tab == 'scoreboard' ? (
          <>
            <ROW mt={8} ph={16}>
              <FlatList
                data={scoreboard}
                contentContainerStyle={{ minHeight: 500 }}
                keyExtractor={item => String(item?.userId ?? item?.id)}
                ListEmptyComponent={() =>
                  initialLoading ? (
                    <ROW style={{ marginTop: 50 }} aligncenter justifycenter>
                      <ActivityIndicator size={'large'} color={myColors.primary} />
                    </ROW>
                  ) : (
                    <ROW style={{ marginTop: 50, backgroundColor: '#fff' }}>
                      <ROW aligncenter justifycenter>
                        <TitleText
                          style={[globalStyles.emptyTxt, { marginTop: 10 }]}
                          color={'#000'}>
                          {t('no_league_result_yet')}
                        </TitleText>
                      </ROW>
                    </ROW>
                  )
                }
                renderItem={({ item: x, index: i }) => {
                  const user = getScoreUserInfo(x.userId);
                  const isSelf = x.userId == userInfo?.userId;
                  const rowBg =
                    i == 0 ? '#FFFAEB' : i == 1 ? '#F6F8FB' : i == 2 ? '#FFF3EB' : '#fff';
                  return (
                    <ROW mt={8} pv={12} ph={12} br={12} bg={rowBg}>
                      <ROW row aligncenter>
                        <ROW mr={10}>
                          {i == 0 ? (
                            <LeagueMedal1Icon />
                          ) : i == 1 ? (
                            <LeagueMedal2Icon />
                          ) : i == 2 ? (
                            <LeagueMedal3Icon />
                          ) : (
                            <ROW
                              w={28}
                              h={28}
                              aligncenter
                              justifycenter
                              bg={'#F5F5F5'}
                              br={5}>
                              <TitleText
                                size={13}
                                style={{ lineHeight: 20 }}
                                bold={2}
                                color={myColors.primary}>
                                {i + 1}
                              </TitleText>
                            </ROW>
                          )}
                        </ROW>
                        <ROW flex row aligncenter>
                          {user?.profileImage ? (
                            <FastImage
                              style={{
                                width: normalize(32),
                                height: normalize(32),
                                borderRadius: 100,
                              }}
                              source={{ uri: user?.profileImage }}
                            />
                          ) : (
                            <ProfilePlaceholder
                              width={normalize(32)}
                              height={normalize(32)}
                            />
                          )}
                          <TitleText
                            numberOfLines={1}
                            style={{ marginLeft: 8, flexShrink: 1 }}
                            size={13}
                            bold={3}
                            color={'#505050'}>
                            {isSelf ? t('you') || 'You' : user?.firstName}
                          </TitleText>
                        </ROW>
                      </ROW>
                      <TitleText
                        size={12}
                        style={{ marginTop: 4, marginLeft: 38 }}
                        color={'#505050'}>
                        {t('played') || 'Played'}: {getPlayed(x)}
                        {'   '}
                        {t('w_short') || 'W'}:{' '}
                        <TitleText size={12} color={'#1B7C64'}>
                          {getWins(x)}
                        </TitleText>
                        {'   '}
                        {t('l_short') || 'L'}:{' '}
                        <TitleText size={12} color={'#B3261E'}>
                          {getLosses(x)}
                        </TitleText>
                      </TitleText>
                    </ROW>
                  );
                }}
              />
            </ROW>
          </>
        ) : null}

        {tab == 'teamscoreboard' ? (
          <>
            <ROW
              mt={8}
              pv={8}
              h={48}
              aligncenter
              row
              ph={16}
              bg={myColors.neutral99}>
              <ROW flex>
                <TitleText color={'#000'}>{t('league_pos')}</TitleText>
              </ROW>
              <ROW w={32} alingend justifycenter>
                <TitleText
                  bold={2}
                  color={'#000'}
                  size={13}
                  style={{ lineHeight: 20 }}>
                  {t('league_p')}
                </TitleText>
              </ROW>
              <ROW w={32} alingend justifycenter>
                <TitleText
                  bold={2}
                  color={'#000'}
                  size={13}
                  style={{ lineHeight: 20 }}>
                  {t('league_w')}
                </TitleText>
              </ROW>
              <ROW w={32} alingend justifycenter>
                <TitleText
                  bold={2}
                  color={'#000'}
                  size={13}
                  style={{ lineHeight: 20 }}>
                  {t('league_l')}
                </TitleText>
              </ROW>
            </ROW>
            <ROW mt={0} ph={16}>
              <FlatList
                data={teamScoreboard}
                contentContainerStyle={{ minHeight: 500 }}
                keyExtractor={(item, index) => item?.id}
                ListEmptyComponent={() =>
                  initialLoading ? (
                    <ROW style={{ marginTop: 50 }} aligncenter justifycenter>
                      <ActivityIndicator size={'large'} color={myColors.primary} />
                    </ROW>
                  ) : (
                    <ROW style={{ marginTop: 50, backgroundColor: '#fff' }}>
                      <ROW aligncenter justifycenter>
                        <TitleText
                          style={[globalStyles.emptyTxt, { marginTop: 10 }]}
                          color={'#000'}>
                          {t('no_league_result_yet')}
                        </TitleText>
                      </ROW>
                    </ROW>
                  )
                }
                renderItem={({ item: x, index: i }) => {
                  return (
                    <ROW mt={8} pv={8} row>
                      <ROW flex row aligncenter>
                        <ROW mr={8}>
                          {i == 0 ? (
                            <LeagueMedal1Icon />
                          ) : i == 1 ? (
                            <LeagueMedal2Icon />
                          ) : i == 2 ? (
                            <LeagueMedal3Icon />
                          ) : (
                            <ROW
                              w={32}
                              h={32}
                              aligncenter
                              justifycenter
                              bg={'#F5F5F5'}
                              br={5}>
                              <TitleText
                                size={13}
                                style={{ lineHeight: 20 }}
                                bold={2}
                                color={myColors.primary}>
                                {i + 1}
                              </TitleText>
                            </ROW>
                          )}
                        </ROW>
                        <ROW mt={8}>
                          {x?.users?.map(u => {
                            const user = getTeamScoreUserInfo(u.id);

                            return (
                              <ROW row aligncenter mt={-8}>
                                <ROW ml={8} row>
                                  <ROW ml={-10} bc={'#fff'} bw={2} br={100}>
                                    {user?.profileImage ? (
                                      <FastImage
                                        style={{
                                          width: normalize(32),
                                          height: normalize(32),
                                          borderRadius: 100,
                                          borderWidth: 2,
                                          borderColor: '#fff',
                                        }}
                                        source={{ uri: user?.profileImage }}
                                      />
                                    ) : (
                                      <ProfilePlaceholder
                                        width={normalize(32)}
                                        height={normalize(32)}
                                      />
                                    )}
                                  </ROW>
                                </ROW>
                                <TitleText
                                  numberOfLines={1}
                                  style={{
                                    marginLeft: 8,
                                    maxWidth: 180,
                                    color: '#505050',
                                  }}
                                  size={12}
                                  bold={3}
                                  lh={20}
                                  color={'#505050'}>
                                  {user?.firstName}
                                </TitleText>
                              </ROW>
                            );
                          })}
                        </ROW>
                      </ROW>
                      <ROW w={32} alingend justifycenter>
                        <TitleText
                          bold={3}
                          color={'#505050'}
                          size={13}
                          style={{
                            lineHeight: 20,
                            color: '#505050',
                            textAlign: 'left',
                          }}>
                          {getPlayed(x)}
                        </TitleText>
                      </ROW>
                      <ROW w={32} alingend justifycenter>
                        <TitleText
                          bold={3}
                          color={'#1B7C64'}
                          size={13}
                          style={{
                            lineHeight: 20,
                            color: '#1B7C64',
                            textAlign: 'left',
                          }}>
                          {getWins(x)}
                        </TitleText>
                      </ROW>
                      <ROW w={32} alingend justifycenter>
                        <TitleText
                          bold={3}
                          color={'#B3261E'}
                          size={13}
                          style={{
                            lineHeight: 20,
                            color: '#B3261E',
                            textAlign: 'left',
                          }}>
                          {getLosses(x)}
                        </TitleText>
                      </ROW>
                    </ROW>
                  );
                }}
              />
            </ROW>
          </>
        ) : null}

        <View style={{ height: normalize(180) }} />
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom, backgroundColor: '#fff' },
        ]}>
        {isInstructor ? null : userEvent ? (
          <>
            <Button
              title={
                isUserCheckedIn
                  ? t('checked_in') || 'Checked In'
                  : t('check_in') || 'Check In'
              }
              isLoading={isCheckingIn}
              disabled={isUserCheckedIn}
              onPress={checkInHandler}
            />
            <Button
              title={t('add_game')}
              isLoading={isSubmit}
              onPress={addGameHandler}
              style={styles.secondaryButton}
              textStyle={styles.secondaryButtonText}
            />
          </>
        ) : canManageLeague ? null : myWaitlistEntry ||
          (league?.capacity - league?.enrolledCount < 1 &&
            waitlistModuleEnabled &&
            !hasEventEnded(league)) ? (
          <Pressable
            disabled={isJoiningWaitlist}
            onPress={myWaitlistEntry ? leaveWaitlistHandler : joinWaitlistHandler}
            style={[
              styles.joinWaitlistButton,
              myWaitlistEntry && styles.joinedWaitlistButton,
            ]}>
            {isJoiningWaitlist ? (
              <ActivityIndicator
                size="small"
                color={myWaitlistEntry ? myColors.success30 : myColors.primary}
              />
            ) : (
              <WaitlistIcon
                width={18}
                height={18}
                color={myWaitlistEntry ? myColors.success30 : myColors.primary}
              />
            )}
            <Text
              style={[
                styles.joinWaitlistButtonText,
                myWaitlistEntry && styles.joinedWaitlistButtonText,
              ]}>
              {myWaitlistEntry
                ? t('leave_waitlist') || 'Leave Waitlist'
                : t('join_waitlist') || 'Join Waitlist'}
            </Text>
          </Pressable>
        ) : hasEventEnded(league) ? null : (
          <>
            {!isEarlySignupWindowOpen(league) && (
              <Text style={styles.creditBreakdown}>
                {t('signup_opens_on', {
                  date: moment
                    .unix(league.startDate)
                    .subtract(Number(league.earlySignupDaysBefore) || 0, 'days')
                    .subtract(Number(league.earlySignupHoursBefore) || 0, 'hours')
                    .format('MMM D, YYYY h:mm A'),
                })}
              </Text>
            )}
            <Button
              title={
                amount > 0
                  ? `${t('enroll')} for $${displayAmount.toFixed(2)}`
                  : t('enroll')
              }
              isLoading={isSubmit || checkingWaiver || isCheckingFamilyWaiver}
              onPress={enrollHandler}
              disabled={
                !isEarlySignupWindowOpen(league) ||
                league?.capacity - league?.enrolledCount < 1
              }
            />
          </>
        )}
      </View>
      <LeagueAddGameModal
        visible={addGameVisible}
        leagueId={league?.id}
        teamSize={league?.teamSize}
        players={userEvents}
        onClose={() => setAddGameVisible(false)}
        onSuccess={() => {
          setAddGameVisible(false);
          setGamesRefreshKey(key => key + 1);
          fetchData();
        }}
      />
      <WaitlistPreferenceModal
        visible={waitlistPrefVisible}
        itemName={`${league?.name ?? ''} ${moment.unix(league?.startDate).format('MMM DD')}${league?.endDate ? ` - ${moment.unix(league?.endDate).format('DD')}` : ''}`}
        preference={waitlistPreference}
        onChangePreference={setWaitlistPreference}
        isSaving={isJoiningWaitlist}
        onCancel={() => setWaitlistPrefVisible(false)}
        onSave={saveWaitlistPreferenceHandler}
        allowAutoBook={!(amount > 0)}
        confirmIntervals={waitlistConfirmIntervals}
        type="event"
      />
      <LeaveOccurrenceConfirmModal
        visible={leaveConfirmVisible}
        dateLabel={league?.name ?? ''}
        clubName={clubInfo?.name ?? ''}
        amountPaid={refundableAmount}
        facilityId={clubInfo?.id}
        startDateString={league?.startDateString}
        domain="league"
        title={t('leave_this_league')}
        body={t('leave_league_confirm_body', { date: league?.name ?? '' })}
        isSubmitting={isSubmit}
        onClose={() => setLeaveConfirmVisible(false)}
        onConfirm={unenrollHandler}
      />
      <SignWaiverModal
        visible={!!pendingWaiver}
        guest={pendingWaiver ? guestFromUser : null}
        clubName={clubInfo?.name}
        waiver={pendingWaiver}
        isSubmitting={signingWaiver}
        onClose={() => setPendingWaiver(null)}
        onSubmit={async (payload: any) => {
          const waiver = pendingWaiver;
          if (!waiver) return;
          setSigningWaiver(true);
          try {
            const res = await signWaiverAction({
              waiverId: waiver.id,
              data: {
                participantType: 'member',
                userId: userInfo?.userId,
                facilityId: clubInfo?.id,
                signatureType: payload.signatureType,
                signatureBase64: payload.signatureBase64,
                signatureText: payload.signatureText,
                filledData: payload.filledData,
              },
            });
            if (!res) {
              Toast.show({
                type: 'error',
                text2: t('waiver_sign_failed') || 'Failed to sign waiver',
              });
              return;
            }
            Toast.show({
              type: 'success',
              text2: t('waiver_signed') || 'Waiver signed successfully',
            });
            setPendingWaiver(null);
            await doEnroll([userInfo.userId]);
          } catch (err: any) {
            const description = Array.isArray(err?.description)
              ? err.description.join(', ')
              : err?.description;
            Toast.show({
              type: 'error',
              text2:
                description || err?.message || t('waiver_sign_failed') || 'Failed to sign waiver',
            });
          } finally {
            setSigningWaiver(false);
          }
        }}
      />
      {familyWaiver.FamilyWaiverModal}
      <FamilyEnrollModal
        visible={familyEnroll.showModal}
        onClose={familyEnroll.closeModal}
        membershipId={familyEnroll.ownerMembershipId}
        onContinue={familyEnroll.onContinue}
        enrolledUserIds={userEvents.map((x: any) => Number(x.userId))}
      />
      <SavedCardPaymentModal
        visible={showPayment}
        onClose={() => setShowPayment(false)}
        amount={Number((displayAmount * enrollCount).toFixed(2))}
        breakdown={groupBreakdown}
        creditBalance={isOnBehalf ? 0 : creditBalance}
        useCredit={isOnBehalf ? false : useCredit}
        onToggleCredit={setUseCredit}
        isCreditLoading={isCreditLoading}
        savedCards={savedCards}
        selectedCard={selectedCard}
        onSelectCard={setSelectedCard}
        isLoadingCards={isLoadingCards}
        isAddingCard={isAddingCard}
        onAddCard={handleAddCard}
        isSubmitting={isSubmit}
        onPay={() => {
          setShowPayment(false);
          doEnroll();
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    height: normalize(184),
    borderRadius: normalize(6),
  },
  clubTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  statusCon: {
    padding: normalize(8),
    alignSelf: 'flex-start',
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  statusTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  baseRowTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  managerImg: {
    borderRadius: 90,
    width: normalize(40),
    height: normalize(40),
  },
  managerTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  priceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  headTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
  },
  about: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary10,
  },
  more: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.primary,
    lineHeight: normalize(24),
  },
  footer: {
    bottom: 0,
    width: '100%',
    position: 'absolute',
    padding: normalize(16),
    borderTopLeftRadius: normalize(4),
    borderTopRightRadius: normalize(4),
    backgroundColor: myColors.primary20,
  },
  creditBreakdown: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.primary,
    marginBottom: normalize(8),
  },
  joinWaitlistButton: {
    width: '100%',
    height: normalize(48),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(4),
    marginVertical: normalize(10),
  },
  joinedWaitlistButton: {
    backgroundColor: myColors.success95,
    borderColor: myColors.success95,
  },
  joinWaitlistButtonText: {
    color: myColors.primary,
    fontFamily: font[700],
    fontSize: normalize(14),
  },
  joinedWaitlistButtonText: {
    color: myColors.success30,
  },
  secondaryButton: {
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  secondaryButtonText: {
    color: myColors.primary,
  },
});

const LeagueDetail = ({ route }: { route: any }) => {
  const gate = useEventLinkAccessGate(route?.params?.linkToken ?? route?.params?.token);

  if (gate.status === 'locked' || gate.status === 'invalid') {
    return (
      <EventLinkPasswordGate
        password={gate.password}
        onChangePassword={gate.onChangePassword}
        isVerifying={gate.isVerifying}
        verifyError={gate.verifyError}
        onSubmit={gate.verify}
      />
    );
  }

  return <LeagueDetailContent route={route} />;
};

export default LeagueDetail;
