import moment from 'moment';

const isEarlySignupWindowOpen = (item?: any) => {
  if (!item?.earlySignupLimitEnabled || !item?.startDate) return true;
  const openTime = moment
    .unix(item.startDate)
    .subtract(Number(item.earlySignupDaysBefore) || 0, 'days')
    .subtract(Number(item.earlySignupHoursBefore) || 0, 'hours');
  return moment().isSameOrAfter(openTime);
};
import Button from './Button';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { normalize } from '../utils/responsive';
import { useAppSelector } from '../redux/hooks';
import { getEventsResType } from '../services/V1/response';
import { useLanguageStyles } from '../constants/golobalStyle';
import { useFacilityPermission } from '../utils/useFacilityPermission';
import { calendarAssetsHandler } from '../constants/data';
import {
  addUserToEventAction,
  addUserToLeagueAction,
  cancelEventAction,
  cancelEventWithRefundAction,
  CancellationRefundSource,
  CancelEventReason,
  checkinClubAction,
  confirmUserCardAction,
  getCreditBalanceAction,
  getLeagueAction,
  getUserCardsAction,
  getWaiverEnrollmentAction,
  initiateSplitPaymentAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
  removeUserFromEventAction,
  removeUserFromLeagueAction,
  resolveEventOccurrenceAction,
  setupSelfCardAction,
  signWaiverAction,
  updatePaymentAction,
} from '../services/V1/actions';
import {
  hasEventEnded,
  invalidateEventWaitlistCache,
  isUserOnEventWaitlist,
} from '../utils/waitlistEvents';
import {
  WaitlistConfirmInterval,
  WaitlistModule,
  getWaitlistAutoBookingMode,
  getWaitlistConfirmIntervals,
  getWaitlistSettingsCached,
  isWaitlistModuleEnabled,
} from '../utils/waitlistSettings';
import CopyIcon from '../assets/icons/svg/CopyIcon';
import NeedsReviewIcon, {parseNeedsReview} from './NeedsReviewIcon';
import {useDuplicateEvent} from '../hooks/useDuplicateEvent';
import {useFamilyEnroll} from '../hooks/useFamilyEnroll';
import {useFamilyWaiverGate} from '../hooks/useFamilyWaiverGate';
import type {FamilyPeopleById} from '../hooks/useFamilyWaiverGate';
import FamilyEnrollModal from './FamilyEnrollModal';
import EventOccurrencePicker from './EventOccurrencePicker';
import WaitlistPreferenceModal from './WaitlistPreferenceModal';
import SignWaiverModal from '../screens/checkins/SignWaiverModal';
import {formatTournamentTypeName} from '../utils/tournamentUtils';
import {summarizeRecurrenceRule} from '../utils/tournamentRecurrence';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BillSvg,
  ChartSvg,
  ChevronRightSvg,
  ClockLinearSvg,
  CourtSvg,
  EditSvg,
  EyeOnSvg,
  MoreSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  TrashSvg,
} from '../assets/icons';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';
import { subscribeWaitlistRemoved } from '../utils/waitlistBus';
import { SheetManager } from 'react-native-actions-sheet';
import { useNavigation } from '@react-navigation/native';
import {
  initPaymentSheet,
  isPlatformPaySupported,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import { BASE_URL, PUBLISHABLE_KEY } from '@env';
import SportPlaceholder from './SportPlaceholder';
import ProfilePlaceholder from './ProfilePlaceholder';
import FastImage from '@d11/react-native-fast-image';
import SavedCardPaymentModal, { SavedCard } from './SavedCardPaymentModal';
import LeaveOccurrenceConfirmModal, {
  LeaveRefundPreview,
  getLeaveResultToast,
  getRefundableAmount,
} from './LeaveOccurrenceConfirmModal';
import RemoveAndRefundModal from './RemoveAndRefundModal';
import ConfirmModal from './ConfirmModal';
import {
  countMissedRefunds,
  getMemberPaidAmount,
  getPaidParticipantIds,
  hasPaidEntry,
  hasPaidParticipants,
  openRefundTrackingIfAny,
} from '../utils/refundTracking';
import { getErrorMessage } from '../utils/functions';
import { getEnrollSuccessToast, getLeaveEventToast } from '../utils/enrollmentToast';
import { getGenderMismatch } from '../utils/eventGender';
import useTaxQuote from '../hooks/useTaxQuote';

interface Props {
  setIsRefreshing: () => void;
  getData?: () => void | Promise<void>;
  item: getEventsResType['data'][0];
  hideEnroll?: boolean;
  embedded?: boolean;
}

const LeagueCard: React.FC<Props> = ({ item, setIsRefreshing, getData, hideEnroll, embedded }) => {
  const navigation = useNavigation<any>();
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const { clubInfo, sports, sportsLevel: levels, clubCourts } = useAppSelector(
    state => state.clubReducer,
  );
  const { userInfo, userMemberships } = useAppSelector(
    state => state.userReducer,
  );

  let membershipInfo =
    userMemberships?.find(
      x => x.membership.facilityMembership.facilityId == clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
        x => x.membership.facilityMembership.facilityId == clubInfo?.id,
      )?.membership?.facilityMembership
      : null;

  const allowClubCredit = clubInfo?.allowClubCredit !== false;
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);
  const [useCredit, setUseCredit] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [enrollUserIds, setEnrollUserIds] = useState<number[]>([]);
  const [isCheckingFamilyWaiver, setIsCheckingFamilyWaiver] = useState(false);
  const isOnBehalf =
    enrollUserIds.length > 0 &&
    !(enrollUserIds.length === 1 && enrollUserIds[0] === userInfo?.userId);
  const enrollCount = isOnBehalf ? enrollUserIds.length : 1;

  useEffect(() => {
    if (!showPayment || !allowClubCredit || !clubInfo?.id) return;
    setIsCreditLoading(true);
    getCreditBalanceAction(clubInfo.id)
      .then(b => setCreditBalance(Number(b) || 0))
      .finally(() => setIsCreditLoading(false));
  }, [showPayment, clubInfo?.id, allowClubCredit]);

  let amount = Number(item.cost) || 0;
  if (membershipInfo) {
    amount = ((100 - Number(membershipInfo?.discountLeague ?? 0)) * amount) / 100;
  }
  const originalAmount = Number(item.cost) || 0;
  const showEnrollPrice =
    !hideEnroll &&
    amount > 0 &&
    !hasEventEnded(item) &&
    !item.userEvents?.some(x => x.userId == userInfo?.userId);
  const {taxAmount, included: taxIncluded} = useTaxQuote(
    clubInfo?.id,
    showEnrollPrice ? [{category: 'leagues', amount}] : [],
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

  const groupBreakdown = useMemo(
    () => ({
      ...paymentBreakdown,
      price: Number((paymentBreakdown.price * enrollCount).toFixed(2)),
      discount: Number((paymentBreakdown.discount * enrollCount).toFixed(2)),
      tax: Number((paymentBreakdown.tax * enrollCount).toFixed(2)),
    }),
    [paymentBreakdown, enrollCount],
  );

  useEffect(() => {
    (async function () {
      await isPlatformPaySupported();
    })();
  }, [isPlatformPaySupported]);

  const setup = async (customer, ephemeralKey, paymentIntent) => {
    console.log('www2', PUBLISHABLE_KEY, BASE_URL);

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

  const [isSubmit, setIsSubmit] = useState(false);
  const [pendingWaiver, setPendingWaiver] = useState<any>(null);
  const [checkingWaiver, setCheckingWaiver] = useState(false);
  const [signingWaiver, setSigningWaiver] = useState(false);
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
  const [lookedUpPaid, setLookedUpPaid] = useState<number | null>(null);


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

  const getUnenrollToast = (
    preview?: LeaveRefundPreview | null,
    paidAmount: number = refundableAmount,
    refunds?: any[],
  ) =>
    isLeague
      ? getLeaveResultToast(t, paidAmount, preview, refunds)
      : getLeaveEventToast(t);

  const leaveInFlightRef = useRef(false);

  const leaveHandler = async () => {
    if (leaveInFlightRef.current || !canLeave) {
      return;
    }
    if (!isLeague) {
      unenrollHandler();
      return;
    }
    let paidAmount = refundableAmount;
    setLookedUpPaid(null);
    const needsLookup =
      !!userEvent &&
      (userEvent as any).paidAmount === undefined &&
      paidAmount > 0 &&
      !!userInfo?.userId &&
      !String(item.id).startsWith('v_');
    if (needsLookup) {
      leaveInFlightRef.current = true;
      setIsSubmit(true);
      try {
        const actual = await getMemberPaidAmount(item.id, userInfo.userId);
        if (actual !== null) {
          setLookedUpPaid(actual);
          paidAmount = actual;
        }
      } finally {
        leaveInFlightRef.current = false;
        setIsSubmit(false);
      }
    }
    if (paidAmount > 0) {
      setLeaveConfirmVisible(true);
      return;
    }
    unenrollHandler(null, paidAmount);
  };

  const unenrollHandler = async (preview?: LeaveRefundPreview | null, paidAmount?: number) => {
    if (!userInfo?.userId || leaveInFlightRef.current) {
      return;
    }
    leaveInFlightRef.current = true;
    setIsSubmit(true);
    try {
      const res = await removeUserFromLeagueAction({
        userIds: [userInfo.userId],
        eventId: item.id,
      });
      setLeaveConfirmVisible(false);
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') });
        return;
      }
      const refunds = (res as any)?.refunds;
      Toast.show({
        type: Array.isArray(refunds) && refunds.some((r: any) => r.status === 'failed') ? 'error' : 'success',
        text2: getUnenrollToast(preview, paidAmount, refunds),
      });
      setIsRefreshing();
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
    if (!userInfo?.userId) return;
    familyEnroll.start();
  };

  const startSelfEnroll = async () => {
    if (!userInfo?.userId) return;
    setCheckingWaiver(true);
    try {
      const waiver = await requiredWaiverFor(item.id);
      if (waiver) {
        setPendingWaiver(waiver);
        return;
      }
    } catch (err) {
      console.log('waiver check error', err);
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
    if (userInfo?.userId) {
      const enrollIds = ids ?? (enrollUserIds.length ? enrollUserIds : [userInfo.userId]);
      const onBehalf = enrollIds.length !== 1 || enrollIds[0] !== userInfo.userId;
      let payload = {
        clubId: clubInfo?.id,
        userIds: enrollIds,
        eventId: item.id,
      };

      if (amount > 0) {
        const isSplitPayment = !onBehalf && useCredit && creditBalance > 0;
        const useSavedCard = !isSplitPayment && !!selectedCard;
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
              setIsRefreshing();
            } else {
              Toast.show({ type: 'error', text2: t('payment_failed') });
            }
            return;
          }

          if (isSplitPayment) {
            const creditToApply = Math.min(creditBalance, displayAmount);
            const splitRes = await initiateSplitPaymentAction({
              eventId: item.id,
              creditAmount: creditToApply,
              app: true,
            });
            if (splitRes.fullyPaidByCredit) {
              Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
              setIsRefreshing();
            } else if (splitRes.paymentIntent) {
              await setup(null, null, splitRes.paymentIntent);
              const { error } = await presentPaymentSheet();
              if (error) {
                Toast.show({
                  type: 'error',
                  text2: error.message ?? t('payment_failed'),
                });
              } else {
                Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
                setIsRefreshing();
              }
            } else {
              Toast.show({ type: 'error', text2: t('payment_failed') });
            }
            return;
          }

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
            setIsRefreshing();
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
              console.log('error', error);
              Toast.show({
                type: 'error',
                text2: error.message ?? t('payment_failed'),
              });
            } else {
              Toast.show({
                type: 'success',
                text2: getEnrollSuccessToast(t, enrollIds.length),
              });
              setIsRefreshing();
            }
          }
        } catch (err: any) {
          console.log('enroll stripe error', err);
          const raw =
            err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
          const message = Array.isArray(raw) ? raw.join(', ') : raw;
          Toast.show({
            type: 'error',
            text2: message || t('payment_failed') || 'Payment failed',
          });
        } finally {
          setIsSubmit(false);
        }
        return;
      }
      setIsSubmit(true);
      try {
        const res = await addUserToLeagueAction(payload);
        if (res) {
          Toast.show({
            type: 'success',
            text2: getEnrollSuccessToast(t, enrollIds.length),
          });
          setIsRefreshing();
          if (isLadder) {
            navigation.navigate('LadderDetail', {
              id: item.id,
              teamSize: item.teamSize,
              isAdmin: canManageThis,
              onDone: getData,
            });
          } else if (isTournament) {
            navigation.navigate('TournamentDetail', {
              id: item.id,
              name: item.name,
            });
          } else {
            navigation.navigate('LeagueDetail', { id: item.id });
          }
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
    }
  };

  const familyWaiver = useFamilyWaiverGate();

  const enrollUsers = async (userIds: number[], people?: FamilyPeopleById) => {
    const selfOnly = userIds.length === 1 && userIds[0] === userInfo?.userId;
    if (userIds.includes(userInfo?.userId)) {
      const genderMismatch = getGenderMismatch(item?.genderCode, userInfo?.gender);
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
      signed = await familyWaiver.gateUsers(item.id, userIds, people);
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

  const userEvents = item?.userEvents?.length > 0 ? [...item?.userEvents] : [];
  const userEvent = userEvents?.find(x => x.userId == userInfo?.userId);
  const refundableAmount =
    (userEvent as any)?.paidAmount === undefined && lookedUpPaid !== null
      ? lookedUpPaid
      : getRefundableAmount(userEvent, amount, clubInfo?.paymentModelId);

  const isTournament = !!(item as any)?.tournamentType;
  const isLadder = (item as any)?.leagueType === 'ladder';
  const isLeague = !isTournament && !isLadder;
  const {canManageLeague, canManageLadder, canManageTournament} =
    useFacilityPermission();
  const canManageThis = isTournament
    ? canManageTournament
    : isLadder
    ? canManageLadder
    : canManageLeague;
  const waitlistModule: WaitlistModule = isTournament
    ? 'tournament'
    : isLadder
    ? 'ladder'
    : 'league';

  // Whether the member is already on the waitlist comes from the event row
  // itself (GET /event returns userWaitlist + waitlistRank per viewer), so it
  // survives an app restart. The per-event waitlist endpoint is admin-only.
  useEffect(() => {
    if (!item?.id || canManageThis || !userInfo?.userId) return;
    if (isUserOnEventWaitlist(item, userInfo.userId)) {
      setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
    }
  }, [
    item?.id,
    (item as any)?.userWaitlist,
    (item as any)?.waitlistRank,
    (item as any)?.confirmed,
    canManageThis,
    userInfo?.userId,
  ]);


  useEffect(() => {
    return subscribeWaitlistRemoved(eventId => {
      if (eventId == item?.id) setMyWaitlistEntry(null);
    });
  }, [item?.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res: any = await getWaitlistSettingsCached();
      if (cancelled || !res || res.error) return;
      setWaitlistConfirmIntervals(getWaitlistConfirmIntervals(res));
      setSkipWaitlistModal(getWaitlistAutoBookingMode(res) === 'add_automatically');
      setWaitlistModuleEnabled(isWaitlistModuleEnabled(res, waitlistModule));
    })();
    return () => {
      cancelled = true;
    };
  }, [waitlistModule]);

  const joinWaitlistHandler = async () => {
    if (!userInfo?.userId || !item?.id) return;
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
        eventId: item.id,
        autoBook: willAutoBook,
      });
      if (res && !res.error) {
        setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
        invalidateEventWaitlistCache(item.id);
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

  const checkInHandler = async () => {
    if (!userInfo?.userId || !clubInfo?.id || !item?.id || isUserCheckedIn) return;
    setIsCheckingIn(true);
    try {
      const res: any = await checkinClubAction({
        clubId: clubInfo.id,
        userId: userInfo.userId,
        guests: null,
        eventId: item.id,
      });
      if (res && !res.error) {
        setDidCheckIn(true);
        Toast.show({
          type: 'success',
          text2: t('checked_in_successfully') || 'Checked in successfully.',
        });
        setIsRefreshing();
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
        text2: (Array.isArray(raw) ? raw.join(', ') : raw) || t('error_occurred') || 'An error occurred',
      });
    } finally {
      setIsCheckingIn(false);
    }
  };

  const leaveWaitlistHandler = async () => {
    if (!item?.id) return;
    setIsJoiningWaitlist(true);
    try {
      const res: any = await leaveEventWaitlistAction(item.id);
      if (res && !res.error) {
        setMyWaitlistEntry(null);
        invalidateEventWaitlistCache(item.id);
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
    if (!userInfo?.userId || !item?.id) {
      setWaitlistPrefVisible(false);
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const joinRes: any = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: item.id,
        autoBook: waitlistPreference === 'auto',
      });
      if (joinRes && !joinRes.error) {
        setMyWaitlistEntry({ userId: userInfo.userId, status: 'waiting' });
        setWaitlistPrefVisible(false);
        invalidateEventWaitlistCache(item.id);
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

  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelLeagueVisible, setCancelLeagueVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelHasPaid, setCancelHasPaid] = useState(true);
  const cancelSubject = cancelTarget ?? item;
  const resolveCancelId = async () => {
    const id = cancelSubject?.id;
    return String(id).startsWith('v_')
      ? await resolveEventOccurrenceAction(id)
      : id;
  };

  const isDraft = String((item as any)?.status) === '2';
  const isCancelled = String((item as any)?.status) === '0';
  const showTrackRefunds =
    isCancelled &&
    canManageThis &&
    !String(item.id).startsWith('v_') &&
    userEvents.length > 0 &&
    hasPaidEntry(item, userEvents);
  const openTrackRefunds = () =>
    navigation.navigate('ReservationRefundTracking', {
      eventId: item.id,
      eventName: item.name,
      startDateString: (item as any)?.startDateString,
      endDateString: (item as any)?.endDateString,
    });
  const reviewFlags = useMemo(
    () => parseNeedsReview((item as any)?.needsReview),
    [(item as any)?.needsReview],
  );
  const courtNeedsReview = isDraft && canManageThis && !!reviewFlags?.court;
  const instructorNeedsReview = isDraft && canManageThis && !!reviewFlags?.instructor;

  const cancelLeagueWithRefund = async ({
    waiveFee,
    refundSource,
    reason,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
  }) => {
    if (!reason) return;
    setIsDeleting(true);
    try {
      const eventId = await resolveCancelId();
      if (!eventId) throw new Error('');
      const paidUserIds = await getPaidParticipantIds(eventId);
      const res = await cancelEventWithRefundAction(eventId, {
        deleteRecurring: 0,
        reason,
        waiveFee,
        refundSource,
      });
      setCancelLeagueVisible(false);
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'Failed to cancel event' });
        return;
      }
      const missedRefunds =
        countMissedRefunds(paidUserIds, res?.data?.refunds) +
        (Array.isArray(res?.data?.failedRefunds) ? res.data.failedRefunds.length : 0);
      Toast.show({
        type: missedRefunds > 0 ? 'error' : 'success',
        ...(missedRefunds > 0 ? {visibilityTime: 7000, props: {text2Lines: 8}} : {}),
        text2:
          missedRefunds > 0
            ? t('event_cancelled_refunds_failed', {count: missedRefunds})
            : refundSource === 'cash' || refundSource === 'external_billing'
            ? t('event_cancelled_refunds_pending')
            : t('event_cancelled') || 'Event cancelled',
      });
      getData?.();
      setIsRefreshing?.();
      if (refundSource !== 'no_refund') {
        openRefundTrackingIfAny(navigation, {eventId, eventName: cancelSubject?.name});
      }
    } catch (err: any) {
      setCancelLeagueVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to cancel event'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDelete = async (target?: any) => {
    const subject = target ?? item;
    setCancelTarget(target ?? null);
    const subjectUserEvents: any[] = target
      ? Array.isArray(target.userEvents)
        ? target.userEvents
        : []
      : userEvents;
    if (String(subject?.status) !== '2' && hasPaidEntry(subject, subjectUserEvents)) {
      setCancelHasPaid(await hasPaidParticipants(subject, subjectUserEvents));
      setCancelLeagueVisible(true);
      return;
    }
    setDeleteConfirmVisible(true);
  };
  const confirmDeleteRef = useRef(confirmDelete);
  confirmDeleteRef.current = confirmDelete;

  const deleteEvent = async () => {
    setDeleteConfirmVisible(false);
    setIsDeleting(true);
    let res: any = false;
    try {
      const eventId = await resolveCancelId();
      if (eventId) res = await cancelEventAction(eventId, {deleteRecurring: 0});
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to cancel event'),
      });
    }
    setIsDeleting(false);
    if (res) {
      Toast.show({
        type: 'success',
        text2: t('event_cancelled') || 'Event cancelled',
      });
      getData?.();
      setIsRefreshing?.();
    }
  };

  const goEdit = (target: any = item, initialTab?: string) => {
    if (isTournament) {
      navigation.navigate('TournamentManage', {
        eventId: target.id,
        tournamentType: target?.tournamentType,
        initialTab,
        onDone: getData,
      });
    } else if (isLadder) {
      navigation.navigate('AddEditLadder', {activeId: target, onDone: getData});
    } else {
      navigation.navigate('AddEditLeague', {activeId: target, onDone: getData});
    }
  };

  const {duplicate: duplicateEvent, isDuplicating} = useDuplicateEvent({
    eventId: item.id,
    fetchTarget: !isTournament,
    openEditor: target =>
      goEdit(
        isTournament
          ? {...target, tournamentType: (item as any)?.tournamentType}
          : target,
        'info',
      ),
    refresh: setIsRefreshing,
  });

  const openEventDetail = (id: number) => {
    if (isTournament) {
      navigation.navigate('TournamentDetail', {
        id,
        name: item.name,
      });
    } else if (isLadder) {
      navigation.navigate('LadderDetail', {
        id,
        teamSize: item.teamSize,
        isAdmin: canManageThis,
        onDone: getData,
      });
    } else {
      navigation.navigate('LeagueDetail', {id, getData});
    }
  };

  const handlePress = () => {
    if (!embedded) openEventDetail(item.id);
  };

  const openEventDetailRef = useRef(openEventDetail);
  openEventDetailRef.current = openEventDetail;
  const goEditRef = useRef(goEdit);
  goEditRef.current = goEdit;
  const editingOccurrenceRef = useRef(false);
  const itemTournamentType = (item as any)?.tournamentType;

  const openOccurrence = useCallback(
    (id: number) => openEventDetailRef.current(id),
    [],
  );

  const editOccurrence = useCallback(
    async (id: number) => {
      if (isTournament) {
        goEditRef.current({id, tournamentType: itemTournamentType});
        return;
      }
      if (editingOccurrenceRef.current) return;
      editingOccurrenceRef.current = true;
      try {
        const res: any = await getLeagueAction(id);
        const target = res?.data?.[0] ?? res?.data ?? res;
        if (target?.id) goEditRef.current(target);
        else Toast.show({type: 'error', text2: t('could_not_open_occurrence')});
      } catch (err: any) {
        Toast.show({
          type: 'error',
          text2: getErrorMessage(err, t('could_not_open_occurrence')),
        });
      } finally {
        editingOccurrenceRef.current = false;
      }
    },
    [isTournament, itemTournamentType, t],
  );

  const cancelOccurrence = useCallback(
    (occurrence: any) => confirmDeleteRef.current(occurrence),
    [],
  );

  /* ----------------------------- derived display values ----------------------------- */

  const sportColors = [
    {sportId: 1, bgColor: '#10B9811A', textColor: '#047857'},
    {sportId: 2, bgColor: '#0EA5E91A', textColor: '#0369A1'},
    {sportId: 3, bgColor: '#8B5CF61A', textColor: '#6D28D9'},
    {sportId: 4, bgColor: '#FFE4E6', textColor: '#BE123C'},
    {sportId: 7, bgColor: '#F59E0B1A', textColor: '#B45309'},
    {sportId: 18, bgColor: '#E6ECEA', textColor: '#0D4231'},
  ];
  const sportColor = sportColors.find(x => x.sportId == item?.sportId);
  const sportName = sports?.find((x: any) => x.id == item?.sportId)?.name || '';
  const {icon: sportIcon} = calendarAssetsHandler(item?.sportId);

  const levelMin = levels?.find(
    (x: any) => x.sportId == item.sportId && x.id == item.levelMinId,
  );
  const levelMax = levels?.find(
    (x: any) => x.sportId == item.sportId && x.id == item.levelMaxId,
  );
  const levelText =
    levelMin && levelMax
      ? `${levelMin.name} - ${levelMax.name}`
      : levelMin
      ? levelMin.name
      : levelMax
      ? levelMax.name
      : item.levelMaxId
      ? `${item.levelMinId ? item.levelMinId + ' - ' : ''}${item.levelMaxId}`
      : '';

  const genderLabel =
    item.genderCode == 'M'
      ? `Men's ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : item.genderCode == 'F'
      ? `Women's ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : item.genderCode == 'A'
      ? `Mixed ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
      : item.teamSize != null
      ? item.teamSize == 1
        ? 'Singles'
        : 'Doubles'
      : '';

  const typeLabel = isTournament
    ? t('tournament') || 'Tournament'
    : isLadder
    ? t('ladder') || 'Ladder'
    : t('league') || 'League';

  const formatLabel = isTournament
    ? formatTournamentTypeName((item as any)?.tournamentType)
    : item?.facilityEventTypeName || '';

  const recurrenceRaw = (item as any)?.recurrenceRule;
  const recurrenceDays = (item as any)?.daysOfWeek;
  const isRecurringSeries = Number((item as any)?.recurring) === 1;
  const recurrenceLabel = useMemo(
    () =>
      isRecurringSeries
        ? summarizeRecurrenceRule(
            recurrenceRaw,
            Array.isArray(recurrenceDays) && recurrenceDays.length
              ? recurrenceDays
              : item?.startDate
              ? [moment.unix(item.startDate).day()]
              : undefined,
          )
        : undefined,
    [isRecurringSeries, recurrenceRaw, recurrenceDays, item?.startDate],
  );

  const courtName =
    item?.resourceName ||
    (item?.resourceId
      ? clubCourts?.find((c: any) => c.id == item.resourceId)?.name
      : null) ||
    null;

  const remaining = item.capacity - item.enrolledCount;
  const isUserCheckedIn =
    didCheckIn ||
    !!(
      (userEvent as any)?.isCheckedIn ||
      (userEvent as any)?.checkedIn ||
      (userEvent as any)?.checkinDate ||
      (userEvent as any)?.checkInDate ||
      (item as any)?.isCheckedIn
    );
  const isPastEvent = (item?.endDate ?? item?.startDate) < moment().unix();
  // Mirrors the web row: an existing waitlist entry wins over enroll/leave, and
  // a full event only offers the waitlist when that module is enabled for the
  // facility - tournaments and ladders included.
  const hasEnded = hasEventEnded(item);
  const canLeave = !isLeague || (!hasEnded && !isCancelled);
  const showWaitlistButton =
    !!myWaitlistEntry ||
    (remaining < 1 && !userEvent && waitlistModuleEnabled && !hasEnded);

  const managePrimary = isTournament
    ? {
        label: `${t('manage')} ${t('players')}`,
        onPress: () =>
          navigation.navigate('TournamentManage', {
            eventId: item.id,
            tournamentType: (item as any)?.tournamentType,
            initialTab: 'teams',
            onDone: getData,
          }),
      }
    : isLadder
    ? {
        label: `${t('manage')} ${t('players')}`,
        onPress: () =>
          (item.teamSize ?? 1) >= 2
            ? navigation.navigate('LadderManageTeams', {
                eventId: item.id,
                teamSize: item.teamSize,
                capacity: item.capacity,
                eventGenderCode: (item as any)?.genderCode,
                onDone: getData,
              })
            : navigation.navigate('ManageLeaguePlayers', {
                eventId: item.id,
                waiverKind: 'ladder',
                teamSize: item.teamSize,
                capacity: item.capacity,
                eventGenderCode: (item as any)?.genderCode,
                disableGenderGate: true,
                eventName: item.name,
                onDone: getData,
              }),
      }
    : {
        label: `${t('manage')} ${t('players')}`,
        onPress: () =>
          navigation.navigate('ManageLeaguePlayers', {
            eventId: item.id,
            teamSize: item.teamSize,
            capacity: item.capacity,
            eventGenderCode: (item as any)?.genderCode,
            eventName: item.name,
            onDone: getData,
          }),
      };

  return (
    <>
    <Pressable disabled={isCancelled} onPress={handlePress}>
      <View style={{marginBottom: normalize(16)}}>
        {!embedded && (
        <View style={styles.imageWrap}>
          {item?.imageLinks?.files?.length > 0 ? (
            <FastImage
              style={styles.coverImage}
              source={{uri: item?.imageLinks?.files[0]?.link}}
            />
          ) : (
            <SportPlaceholder sportId={item?.sportId} />
          )}

          {isCancelled ? (
            <View style={styles.cancelledBadge}>
              <Text style={styles.cancelledBadgeTxt}>{t('cancelled')}</Text>
            </View>
          ) : null}

          {isDraft && canManageThis && !isCancelled ? (
            <View style={styles.draftBadge}>
              <Text style={styles.draftBadgeTxt}>{t('draft') || 'Draft'}</Text>
            </View>
          ) : null}

          {showTrackRefunds ? (
            <Pressable
              hitSlop={8}
              style={styles.trackRefundsPill}
              onPress={openTrackRefunds}>
              <ClockLinearSvg
                width={normalize(14)}
                height={normalize(14)}
                color={myColors.warningDark}
              />
              <Text style={styles.trackRefundsPillTxt}>{t('track_refunds')}</Text>
              <ChevronRightSvg
                width={normalize(14)}
                height={normalize(14)}
                color={myColors.warningDark}
              />
            </Pressable>
          ) : null}

          {canManageThis && !isCancelled && (
            <View style={styles.overlayActions}>
              <Pressable style={styles.overlayBtn} onPress={handlePress}>
                <EyeOnSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.primary}
                />
              </Pressable>
              <Pressable style={styles.overlayBtn} onPress={() => goEdit()}>
                <EditSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.primary}
                />
              </Pressable>
              <Pressable
                style={styles.overlayBtn}
                disabled={isDuplicating}
                onPress={duplicateEvent}>
                {isDuplicating ? (
                  <ActivityIndicator size="small" color={myColors.primary} />
                ) : (
                  <CopyIcon
                    width={normalize(16)}
                    height={normalize(16)}
                    color={myColors.primary}
                  />
                )}
              </Pressable>
              <Pressable
                style={[styles.overlayBtn, styles.overlayBtnDanger]}
                disabled={isDeleting}
                onPress={() => confirmDelete()}>
                <TrashSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.error}
                />
              </Pressable>
            </View>
          )}

          {canManageThis && !isCancelled && (
            <Pressable style={styles.manageBtn} onPress={managePrimary.onPress}>
              <Text style={styles.manageBtnTxt}>{managePrimary.label}</Text>
            </Pressable>
          )}

          {!canManageThis && !hideEnroll && userEvent && canLeave && (
            <View style={styles.overlayActions}>
              <Pressable
                style={styles.overlayBtn}
                onPress={() =>
                  SheetManager.show('leave-waitlist-sheet', {
                    payload: {
                      label: `${t('leave') || 'Leave'} ${item.name}`,
                      onLeave: leaveHandler,
                    },
                  })
                }>
                <MoreSvg width={normalize(16)} height={normalize(16)} />
              </Pressable>
            </View>
          )}

        </View>
        )}

        <View style={{marginVertical: normalize(8)}}>
          {!embedded && (
          <>
          <Text style={styles.clubTxt}>{item.name}</Text>

          <View style={styles.badgeRow}>
            {sportName ? (
              <View
                style={[
                  styles.sportBadge,
                  {backgroundColor: sportColor?.bgColor || myColors.neutral95},
                ]}>
                {sportIcon}
                <Text
                  style={[
                    styles.sportBadgeTxt,
                    {color: sportColor?.textColor || myColors.neutral30},
                  ]}>
                  {sportName}
                </Text>
              </View>
            ) : null}
            {genderLabel ? (
              <View style={styles.formatBadge}>
                <Text style={styles.formatBadgeTxt}>{genderLabel}</Text>
              </View>
            ) : null}
            <View style={styles.formatBadge}>
              <Text style={styles.formatBadgeTxt}>{typeLabel}</Text>
            </View>
            {formatLabel ? (
              <View style={styles.formatBadge}>
                <Text style={styles.formatBadgeTxt}>{formatLabel}</Text>
              </View>
            ) : null}
            {recurrenceLabel ? (
              <View style={styles.formatBadge}>
                <Text style={styles.formatBadgeTxt}>{`\u21BB ${recurrenceLabel}`}</Text>
              </View>
            ) : null}
          </View>

          <View style={{ marginTop: normalize(8) }}>
            {levelText ? (
              <View
                style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                <ChartSvg />
                <Text style={styles.baseRowTxt}>
                  {t('level') || 'Level'} {levelText}
                </Text>
              </View>
            ) : null}

            <View
              style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <ProgramCalendarSvg />
              <Text style={styles.baseRowTxt}>
                {moment
                  .unix(item.startDate)
                  .format(
                    moment.unix(item.startDate).year() !== moment().year()
                      ? 'MMM DD, YYYY'
                      : 'MMM DD',
                  )}
                {item.endDate ? (
                  <>
                    {' - '}
                    {moment
                      .unix(item.endDate)
                      .format(
                        moment.unix(item.endDate).year() !== moment().year()
                          ? 'MMM DD, YYYY'
                          : 'MMM DD',
                      )}
                  </>
                ) : null}
              </Text>
            </View>

            {item.instructors?.map((i, index) => (
              <View
                key={index}
                style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                <Image
                  source={require('../assets/images/Whistle.png')}
                  style={styles.whistleIcon}
                />
                {i.profileImage ? (
                  <FastImage
                    source={{uri: i.profileImage}}
                    style={styles.managerImg}
                  />
                ) : (
                  <ProfilePlaceholder
                    width={normalize(28)}
                    height={normalize(28)}
                  />
                )}
                <Text
                  style={[
                    styles.managerTxt,
                    instructorNeedsReview && styles.needsReviewTxt,
                  ]}>
                  {i?.firstName}
                </Text>
                {instructorNeedsReview ? <NeedsReviewIcon kind="instructor" /> : null}
              </View>
            ))}

            {courtName ? (
              <View
                style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                <CourtSvg />
                <Text
                  style={[
                    styles.baseRowTxt,
                    courtNeedsReview && styles.needsReviewTxt,
                  ]}>
                  {courtName}
                </Text>
                {courtNeedsReview ? <NeedsReviewIcon kind="court" /> : null}
              </View>
            ) : null}

            <View
              style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <PeopleSvg />
              <Text style={styles.baseRowTxt}>
                {item.capacity} - {remaining} {t('remained')}
              </Text>
            </View>

            {amount > 0 ? (
              <View
                style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                <BillSvg />
                <Text style={styles.priceTxt}>${amount}</Text>
              </View>
            ) : null}
          </View>
          </>
          )}

          {!hideEnroll && !canManageThis && (
            showWaitlistButton ? (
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
            ) : userEvent ? (
              <>
                <Button
                  title={
                    isUserCheckedIn
                      ? t('checked_in') || 'Checked In'
                      : t('check_in') || 'Check In'
                  }
                  isLoading={isCheckingIn}
                  disabled={isUserCheckedIn || isPastEvent}
                  onPress={checkInHandler}
                />
                {canLeave ? (
                  <Button
                    title={t('leave')}
                    isLoading={isSubmit}
                    onPress={leaveHandler}
                    style={styles.secondaryButton}
                    textStyle={styles.secondaryButtonText}
                  />
                ) : null}
              </>
            ) : hasEnded ? null : (
              <Button
                title={
                  amount > 0
                    ? `${t('enroll')} for $${amount.toFixed(2)}`
                    : t('enroll')
                }
                isLoading={isSubmit || checkingWaiver || isCheckingFamilyWaiver}
                disabled={!isEarlySignupWindowOpen(item) || remaining < 1}
                onPress={enrollHandler}
              />
            )
          )}

          {!embedded && (
            <EventOccurrencePicker
              item={item}
              isAdmin={canManageThis}
              onOpen={openOccurrence}
              onEdit={editOccurrence}
              onCancel={cancelOccurrence}
            />
          )}
        </View>
      </View>
      <WaitlistPreferenceModal
        visible={waitlistPrefVisible}
        itemName={`${item?.name ?? ''} ${moment.unix(item.startDate).format('MMM DD')}${item.endDate ? ` - ${moment.unix(item.endDate).format('DD')}` : ''}`}
        preference={waitlistPreference}
        onChangePreference={setWaitlistPreference}
        isSaving={isJoiningWaitlist}
        onCancel={() => setWaitlistPrefVisible(false)}
        onSave={saveWaitlistPreferenceHandler}
        allowAutoBook={!(amount > 0)}
        confirmIntervals={waitlistConfirmIntervals}
        type="event"
      />
    </Pressable>
    <RemoveAndRefundModal
      visible={cancelLeagueVisible}
      variant="cancelEvent"
      defaultRefundSource={(item as any)?.defaultRefundSource ?? 'no_refund'}
      useSuggestedRefundSource
      facilityId={clubInfo?.id}
      startTime={(cancelSubject as any)?.startDateString}
      entryFee={Number((cancelSubject as any)?.cost) || 0}
      isPaid={cancelHasPaid}
      memberName={item?.name ?? ''}
      domain={isTournament ? 'tournament' : isLadder ? 'ladder' : 'league'}
      isSubmitting={isDeleting}
      onClose={() => setCancelLeagueVisible(false)}
      onConfirm={cancelLeagueWithRefund}
    />
    <ConfirmModal
      visible={deleteConfirmVisible}
      title={t('delete') || 'Delete'}
      message={
        t('delete_event_confirm') ||
        'Are you sure you want to cancel this event? This cannot be undone.'
      }
      cancelLabel={t('cancel') || 'Cancel'}
      confirmLabel={t('delete') || 'Delete'}
      onCancel={() => setDeleteConfirmVisible(false)}
      onConfirm={deleteEvent}
    />
    <LeaveOccurrenceConfirmModal
      visible={leaveConfirmVisible}
      dateLabel={item?.name ?? ''}
      clubName={clubInfo?.name ?? ''}
      amountPaid={refundableAmount}
      facilityId={clubInfo?.id}
      startDateString={(item as any)?.startDateString}
      domain="league"
      title={t('leave_this_league')}
      body={t('leave_league_confirm_body', { date: item?.name ?? '' })}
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
      onSubmit={async payload => {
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
          console.log('sign waiver error', err);
          const description = Array.isArray(err?.description)
            ? err.description.join(', ')
            : err?.description;
          Toast.show({
            type: 'error',
            text2: description || err?.message || t('waiver_sign_failed') || 'Failed to sign waiver',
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
    </>
  );
};

export default React.memo(LeagueCard);

const styles = StyleSheet.create({
  imageWrap: {
    width: '100%',
    aspectRatio: 3 / 2,
    borderRadius: normalize(6),
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: myColors.neutral90,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  overlayActions: {
    position: 'absolute',
    top: normalize(10),
    right: normalize(10),
    flexDirection: 'row',
    gap: normalize(8),
  },
  overlayBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayBtnDanger: {
    backgroundColor: myColors.toastErrorBg,
  },
  manageBtn: {
    position: 'absolute',
    right: normalize(12),
    bottom: normalize(12),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.primary99,
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
  },
  manageBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  cancelledBadge: {
    position: 'absolute',
    top: normalize(10),
    left: normalize(10),
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: '#FEE2E2',
  },
  cancelledBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: '#B91C1C',
  },
  trackRefundsPill: {
    position: 'absolute',
    top: normalize(10),
    right: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.warning,
  },
  trackRefundsPillTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.warningDark,
  },
  draftBadge: {
    position: 'absolute',
    top: normalize(10),
    left: normalize(10),
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: '#FEF3C7',
  },
  draftBadgeTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#B45309',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(6),
    marginBottom: normalize(4),
  },
  sportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
  },
  sportBadgeTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  formatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  formatBadgeTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  clubTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  needsReviewTxt: {
    color: myColors.error,
  },
  baseRowTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  whistleIcon: {
    width: normalize(24),
    height: normalize(24),
    resizeMode: 'contain',
  },
  managerImg: {
    borderRadius: 90,
    width: normalize(28),
    height: normalize(28),
  },
  managerTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  priceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  challengesBtn: {
    marginTop: normalize(10),
    paddingVertical: normalize(10),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengesBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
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
