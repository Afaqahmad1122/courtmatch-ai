import moment from 'moment';
import Button from './Button';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { normalize } from '../utils/responsive';
import {getEnrollSuccessToast} from '../utils/enrollmentToast';
import { useAppSelector } from '../redux/hooks';
import { getEventsResType } from '../services/V1/response';
import { useLanguageStyles } from '../constants/golobalStyle';
import {
  addUserToProgramAction,
  cancelEventAction,
  cancelEventWithRefundAction,
  CancellationRefundSource,
  CancelEventReason,
  confirmUserCardAction,
  getCreditBalanceAction,
  getResourcesCourtsAction,
  getUserCardsAction,
  initiateSplitPaymentAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
  removeUserFromProgramAction,
  setupSelfCardAction,
  updatePaymentAction,
} from '../services/V1/actions';
import {useWaiverGate} from '../hooks/useWaiverGate';
import {useFamilyEnroll} from '../hooks/useFamilyEnroll';
import {useFamilyWaiverGate} from '../hooks/useFamilyWaiverGate';
import type {FamilyPeopleById} from '../hooks/useFamilyWaiverGate';
import FamilyEnrollModal from './FamilyEnrollModal';
import {useDuplicateEvent} from '../hooks/useDuplicateEvent';
import CopyIcon from '../assets/icons/svg/CopyIcon';
import NeedsReviewIcon, {parseNeedsReview} from './NeedsReviewIcon';
import {SheetManager} from 'react-native-actions-sheet';

// Module-level cache so all cards share a single fetch per facility
const courtCache: Record<number, any[]> = {};
const courtPending: Record<number, Promise<any[]>> = {};
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  BillSvg,
  ChartSvg,
  CourtSvg,
  EditSvg,
  MoreSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  TrashSvg,
} from '../assets/icons';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';
import {
  initPaymentSheet,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import API from '../services/V1/axios';
import { useNavigation } from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import ProfilePlaceholder from './ProfilePlaceholder';
import SportPlaceholder from './SportPlaceholder';
import ProgramOccurrencePicker, {
  ProgramOccurrencePickerHandle,
} from './ProgramOccurrencePicker';
import WaitlistPreferenceModal from './WaitlistPreferenceModal';
import RemoveAndRefundModal from './RemoveAndRefundModal';
import LeaveOccurrenceConfirmModal, {
  LeaveRefundPreview,
  getLeaveRefundToast,
  getRefundableAmount,
} from './LeaveOccurrenceConfirmModal';
import {buildProgramCancelSummary, hasPaidProgram} from '../utils/programCancelSummary';
import {hasEventEnded} from '../utils/waitlistEvents';
import {getErrorMessage} from '../utils/functions';

const RECURRING_CATEGORY_ID = 8;

interface Props {
  setIsRefreshing: () => void | Promise<void>;
  item: getEventsResType['data'][0];
  hideEnroll?: boolean;
  isAdmin?: boolean;
}

const ProgramCard: React.FC<Props> = ({item, setIsRefreshing, hideEnroll, isAdmin}) => {
  const {t} = useTranslation();
  const langStyle = useLanguageStyles();
  const navigation = useNavigation();
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userInfo, userMemberships} = useAppSelector(
    state => state.userReducer,
  );

  const [courtResources, setCourtResources] = useState<any[]>(
    clubInfo?.id ? courtCache[clubInfo.id] ?? [] : [],
  );

  useEffect(() => {
    if (!clubInfo?.id) {
      return;
    }
    if (courtCache[clubInfo.id]) {
      setCourtResources(courtCache[clubInfo.id]);
      return;
    }
    if (!courtPending[clubInfo.id]) {
      courtPending[clubInfo.id] = getResourcesCourtsAction({
        clubId: clubInfo.id,
      }).then(res => {
        const data = res?.data ?? [];
        courtCache[clubInfo.id] = data;
        delete courtPending[clubInfo.id];
        return data;
      });
    }
    courtPending[clubInfo.id].then(data => setCourtResources(data));
  }, [clubInfo?.id]);

  const getCourtName = (): string | null => {
    const it = item as any;
    if (it?.resources?.length > 0) {
      const names = it.resources
        .map(
          (r: any) =>
            courtResources.find((c: any) => c.id === r.resourceId)?.name,
        )
        .filter(Boolean);
      return names.length > 0 ? names.join(', ') : null;
    }
    if (it?.resourceName) {
      return it.resourceName;
    }
    if (it?.resourceId) {
      return (
        courtResources.find((c: any) => c.id === it.resourceId)?.name ?? null
      );
    }
    return null;
  };


  const recurringType = (item as any)?.recurring;
  const isRecurring = recurringType === 2;
  const isMultiOccurrence = recurringType === 1;
  const isPublic = recurringType === 3;
  const isDraft = (item as any)?.status === 2;
  const isCancelled = String((item as any)?.status) === '0';
  const sessions: any[] = (item as any)?.sessions ?? [];
  const {
    recurringSessions,
    sessionCapacityTotal,
    sessionEnrolledTotal,
    occurrenceCount,
    occurrenceStart,
    occurrenceEnd,
  } = useMemo(() => {
    const recurring = sessions.filter(
      s => s.eventCategoryId === RECURRING_CATEGORY_ID,
    );
    const capacityTotal = recurring.reduce(
      (sum, s) => sum + (s.capacity || 0),
      0,
    );
    const enrolledTotal = recurring.reduce(
      (sum, s) => sum + (s.enrolledCount || 0),
      0,
    );
    const multiOccurrenceSessions = sessions.filter(
      s => s.parentId == (item as any)?.id,
    );
    const occurrenceDates = [item, ...multiOccurrenceSessions]
      .map((o: any) => o?.startDateString)
      .filter(Boolean)
      .sort();
    return {
      recurringSessions: recurring,
      sessionCapacityTotal: capacityTotal,
      sessionEnrolledTotal: enrolledTotal,
      occurrenceCount: occurrenceDates.length,
      occurrenceStart: occurrenceDates[0],
      occurrenceEnd: occurrenceDates[occurrenceDates.length - 1],
    };
  }, [sessions, item]);
  const timeFormat = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';
  const levelMinNtrp = (item as any)?.levelMinNtrp;
  const levelMaxNtrp = (item as any)?.levelMaxNtrp;

  let membershipInfo =
    userMemberships?.find(
      (x: any) => x.membership.facilityMembership.facilityId === clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
          (x: any) =>
            x.membership.facilityMembership.facilityId === clubInfo?.id,
        )?.membership?.facilityMembership
      : null;

  let amount = Number(item.cost) || 0;
  if (membershipInfo) {
    amount = ((100 - membershipInfo?.discountProgram) * amount) / 100;
  }

  const allowClubCredit =
    (clubInfo?.paymentModelId ?? 0) !== 1 && clubInfo?.allowClubCredit !== false;
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);

  const [showPayment, setShowPayment] = useState(false);
  const [enrollUserIds, setEnrollUserIds] = useState<number[]>([]);
  const [isCheckingFamilyWaiver, setIsCheckingFamilyWaiver] = useState(false);
  const isOnBehalf =
    enrollUserIds.length > 0 &&
    !(enrollUserIds.length === 1 && enrollUserIds[0] === userInfo?.userId);
  const effectiveUseCredit = useCredit && !isOnBehalf;
  const payTotal = isOnBehalf
    ? Number((amount * enrollUserIds.length).toFixed(2))
    : amount;
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [selectedCard, setSelectedCard] = useState<any>(null);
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
    if (showPayment) {
      setSelectedCard(null);
      fetchSavedCards();
      if (allowClubCredit && clubInfo?.id) {
        setIsCreditLoading(true);
        getCreditBalanceAction(clubInfo.id)
          .then(b => setCreditBalance(Number(b) || 0))
          .finally(() => setIsCreditLoading(false));
      }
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
      const clientSecret =
        (setupData as any)?.clientSecret ?? (setupData as any)?.data?.clientSecret;
      const customerId =
        (setupData as any)?.customerId ?? (setupData as any)?.data?.customerId;

      if (!clientSecret) {
        Toast.show({type: 'error', text2: t('payment_failed')});
        return;
      }

      const {error: initError} = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: {merchantCountryCode: 'US'},
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({type: 'error', text2: initError.message});
        return;
      }

      const {error: presentError} = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({type: 'error', text2: presentError.message});
        }
        return;
      }

      const {setupIntent} = await retrieveSetupIntent(clientSecret);
      if (setupIntent?.paymentMethodId) {
        await confirmUserCardAction(userInfo.userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        fetchSavedCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const minSessionCost =
    isRecurring && recurringSessions.length > 0
      ? recurringSessions
          .slice()
          .sort((a: any, b: any) => Number(a.cost) - Number(b.cost))[0]?.cost
      : null;

  // Info-row price is the base list price (tiers/session cost, or the plain
  // cost), separate from `amount` above which is the membership-discounted
  // price actually charged on enroll.
  const priceTiers: any[] = (item as any)?.priceTiers ?? [];
  const showFromPrefix = isRecurring ? minSessionCost != null : priceTiers.length > 0;
  const baseCost = isRecurring
    ? minSessionCost != null
      ? Number(minSessionCost)
      : null
    : priceTiers.length > 0
      ? Number(priceTiers[0]?.price)
      : Number((item as any)?.parent?.cost ?? item.cost);

  const fetchPaymentSheetParams = async () => {
    const response = await API.post(
      `/payment/stripe/payment-sheet`,
      {amount: Math.round(Number(amount) * 100), currency: 'usd'},
      {'Content-Type': 'application/json'},
    );
    return response?.data;
  };

  const setup = async (
    customer: string | null,
    ephemeralKey: string | null,
    paymentIntent: string,
  ) => {
    const {error} = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      ...(customer ? {customerId: customer} : {}),
      returnURL: 'courtmatch://payment',
      ...(ephemeralKey ? {customerEphemeralKeySecret: ephemeralKey} : {}),
      paymentIntentClientSecret: paymentIntent,
      applePay: {merchantCountryCode: 'US'},
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: {
        name: userInfo?.firstName,
        email: userInfo?.email,
      },
    });
    if (error) {
      console.log('initPaymentSheet error', error);
    }
  };

  const [isSubmit, setIsSubmit] = useState(false);

  // Card-level waitlist only applies to flat/one-time programs — sessions
  // (recurring==2) still route to ProgramDetail, and multi-occurrence
  // (recurring==1) has its own per-occurrence waitlist inside the picker.
  // A null/undefined capacity means no limit was set on this program - never
  // treat it as full (null - enrolledCount would otherwise coerce to a
  // negative number and force everyone into the waitlist flow).
  const remainingSpots =
    item.capacity != null ? item.capacity - item.enrolledCount : null;
  const isFull =
    !isRecurring && !isMultiOccurrence && remainingSpots != null && remainingSpots <= 0;
  const hasEnded = hasEventEnded(item);

  const [occurrenceExpanded, setOccurrenceExpanded] = useState(false);
  const toggleOccurrenceExpanded = useCallback(
    () => setOccurrenceExpanded(v => !v),
    [],
  );
  const [selectedOccurrenceIds, setSelectedOccurrenceIds] = useState<number[]>([]);
  const occurrencePickerRef = useRef<ProgramOccurrencePickerHandle>(null);

  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [isOnWaitlist, setIsOnWaitlist] = useState(false);
  const [waitlistPrefEventId, setWaitlistPrefEventId] = useState<number | null>(null);
  const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto');

  useEffect(() => {
    setIsOnWaitlist(
      !!(item as any)?.userWaitlist?.some(
        (x: any) => x.userId === userInfo?.userId,
      ),
    );
  }, [(item as any)?.userWaitlist, userInfo?.userId]);

  // Opens the preference dialog first - the actual join only fires once, on
  // Save, with whichever preference (auto-book vs notify) was picked there.
  const openWaitlistPreference = () => {
    setWaitlistPreference('auto');
    setWaitlistPrefEventId(item.id);
  };

  const saveWaitlistPreference = async () => {
    if (!userInfo?.userId || waitlistPrefEventId == null) {
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const res = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: waitlistPrefEventId,
        autoBook: waitlistPreference === 'auto',
      });
      if (res && !(res as any).error) {
        setIsOnWaitlist(true);
        setWaitlistPrefEventId(null);
        Toast.show({type: 'success', text2: t('joined_waitlist_button')});
      } else {
        const msg = (res as any)?.error || t('error_occurred');
        if (String(msg).toLowerCase().includes('waitlist')) {
          setIsOnWaitlist(true);
          setWaitlistPrefEventId(null);
          Toast.show({type: 'info', text2: t('already_on_waitlist')});
        } else {
          Toast.show({type: 'error', text2: msg});
        }
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const leaveWaitlistHandler = async () => {
    if (!userInfo?.userId) {
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const res = await leaveEventWaitlistAction(item.id);
      if (res && !(res as any).error) {
        setIsOnWaitlist(false);
        Toast.show({
          type: 'success',
          text2: t('left_waitlist') || 'You left the waitlist',
        });
      } else {
        const msg = (res as any)?.error || t('error_occurred');
        Toast.show({type: 'error', text2: msg});
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteRecurringModal, setShowDeleteRecurringModal] = useState(false);
  const [deleteAllOccurrences, setDeleteAllOccurrences] = useState(false);

  const goManage = () => {
    navigation.navigate('AddProgram' as never, {
      activeId: item,
      onDone: setIsRefreshing,
    } as never);
  };

  const {duplicate: duplicateProgram, isDuplicating} = useDuplicateEvent({
    eventId: item.id,
    openEditor: target =>
      navigation.navigate('AddProgram' as never, {
        activeId: target,
        onDone: setIsRefreshing,
      } as never),
    refresh: setIsRefreshing,
  });

  const reviewFlags = useMemo(
    () => parseNeedsReview((item as any)?.needsReview),
    [(item as any)?.needsReview],
  );
  const courtNeedsReview = isDraft && !!isAdmin && !!reviewFlags?.court;
  const instructorNeedsReview = isDraft && !!isAdmin && !!reviewFlags?.instructor;

  const goManageParticipants = () => {
    navigation.navigate('ManageLeaguePlayers' as never, {
      eventId: item.id,
      capacity: item.capacity,
      eventType: 'program',
      onDone: setIsRefreshing,
    } as never);
  };

  const goManageParticipantsForOccurrence = useCallback((occurrence: any) => {
    navigation.navigate('ManageLeaguePlayers' as never, {
      eventId: occurrence.id,
      capacity: occurrence.capacity,
      eventType: 'program',
      onDone: setIsRefreshing,
    } as never);
  }, [navigation]);

  const goEditOccurrence = useCallback((occurrence: any) => {
    navigation.navigate('AddProgram' as never, {
      activeId: {
        ...item,
        id: occurrence.id,
        capacity: occurrence.capacity,
        cost: occurrence.cost,
        resources: occurrence.resources ?? (item as any).resources,
        resourceId: occurrence.resourceId ?? (item as any).resourceId,
        cutOffDate: occurrence.cutOffDate ?? (item as any).cutOffDate,
        cutOffDateString:
          occurrence.cutOffDateString ?? (item as any).cutOffDateString,
        startDate: occurrence.startDate,
        startDateString: occurrence.startDateString,
        endDate: occurrence.endDate,
        endDateString: occurrence.endDateString,
      },
      editOccurrenceId: occurrence.id,
      parentProgramId: item.id,
      parentStartDateString: (item as any).startDateString,
      rescheduleAnchorDateString: occurrence.startDateString,
      onDone: setIsRefreshing,
    } as never);
  }, [navigation, item]);

  const runDelete = async (deleteRecurring: 0 | 1) => {
    setIsDeleting(true);
    try {
      const res = await cancelEventAction(item.id, {deleteRecurring});
      if (res) {
        Toast.show({
          type: 'success',
          text2: t('event_cancelled') || 'Event cancelled',
        });
        setIsRefreshing();
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'Failed to delete program',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Something went wrong'),
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteRecurringModal(false);
    }
  };

  const [cancelProgramVisible, setCancelProgramVisible] = useState(false);

  const cancelProgramSummary = useMemo(
    () => buildProgramCancelSummary(item, clubInfo?.timeFormat),
    [item, clubInfo?.timeFormat],
  );

  const cancelProgramWithRefund = async ({
    waiveFee,
    refundSource,
    reason,
    deleteRecurring = 0,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
    deleteRecurring?: 0 | 1;
  }) => {
    if (!reason) return;
    setIsDeleting(true);
    try {
      const res = await cancelEventWithRefundAction(item.id, {
        deleteRecurring,
        reason,
        waiveFee,
        refundSource,
      });
      setCancelProgramVisible(false);
      if (!res) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to cancel program'});
        return;
      }
      Toast.show({
        type: 'success',
        text2:
          refundSource === 'cash' || refundSource === 'external_billing'
            ? t('event_cancelled_refunds_pending')
            : t('event_cancelled') || 'Event cancelled',
      });
      setIsRefreshing();
      if (refundSource !== 'no_refund') {
        navigation.navigate('ReservationRefundTracking' as never, {
          eventId: item.id,
          eventName: item.name,
          startDateString: (item as any).startDateString,
          endDateString: (item as any).endDateString,
          includeSeries: deleteRecurring === 1,
        } as never);
      }
    } catch (err: any) {
      setCancelProgramVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to cancel program'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDelete = () => {
    setCancelProgramVisible(true);
  };

  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);

  const leaveHandler = () => {
    if (refundableAmount > 0) {
      setLeaveConfirmVisible(true);
      return;
    }
    unenrollHandler();
  };

  const unenrollHandler = async (preview?: LeaveRefundPreview | null) => {
    if (!userInfo?.userId) {
      return;
    }
    setIsSubmit(true);
    try {
      const res = await removeUserFromProgramAction({
        userIds: [userInfo.userId],
        eventId: item.id,
      });
      setLeaveConfirmVisible(false);
      if (!res) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to leave program'});
        return;
      }
      Toast.show({type: 'success', text2: getLeaveRefundToast(t, refundableAmount, preview)});
      setIsRefreshing();
    } catch (err: any) {
      setLeaveConfirmVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to leave program'),
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const enrollHandler = async () => {
    if (!userInfo?.userId) {
      return;
    }
    if (isRecurring) {
      navigation.navigate('ProgramDetail' as never, {id: item.id} as never);
      return;
    }
    if (isMultiOccurrence) {
      if (occurrenceExpanded && selectedOccurrenceIds.length > 0) {
        await occurrencePickerRef.current?.enroll();
      } else {
        setOccurrenceExpanded(true);
      }
      return;
    }
    familyEnroll.start();
  };

  const doEnroll = async (ids?: number[]) => {
    if (!userInfo?.userId) {
      return;
    }

    const enrollIds = ids ?? (enrollUserIds.length ? enrollUserIds : [userInfo.userId]);
    const onBehalf = enrollIds.length !== 1 || enrollIds[0] !== userInfo.userId;
    const payload: any = {userIds: enrollIds, eventId: item.id};
    const isSplitPayment = !onBehalf && useCredit && creditBalance > 0 && amount > 0;
    const useSavedCard = amount > 0 && !isSplitPayment && !!selectedCard;

    if (amount > 0) {
      setIsSubmit(true);
      try {
        if (onBehalf) {
          payload.eventType = 'PROGRAM';
          payload.amount = amount;
          payload.sessionId = null;
          payload.app = !useSavedCard;
          if (useSavedCard) {
            payload.stripeCustomerId = selectedCard.stripeCustomerId;
            payload.stripePaymentMethodId = selectedCard.stripePaymentMethodId;
          }
          const res: any = await updatePaymentAction({
            payload: {...payload, clubId: clubInfo?.id},
            clubId: clubInfo?.id,
          });
          const data = res?.data;
          if (!res) {
            Toast.show({type: 'error', text2: t('payment_failed')});
            return;
          }
          if (data === true || data?.cardPaid) {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            setIsRefreshing();
            return;
          }
          if (!data?.paymentIntent) {
            Toast.show({type: 'error', text2: t('payment_failed')});
            return;
          }
          await setup(data.customer ?? null, data.ephemeralKey ?? null, data.paymentIntent);
          const {error} = await presentPaymentSheet();
          if (error) {
            Toast.show({
              type: 'error',
              text2: error.message ?? t('payment_failed'),
            });
          } else {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            setIsRefreshing();
          }
          return;
        }

        if (isSplitPayment) {
          payload.eventType = 'PROGRAM';
          payload.amount = amount;
          payload.createPendingOnly = true;
          const pendingRes = await updatePaymentAction({
            payload: {...payload, clubId: clubInfo?.id},
            clubId: clubInfo?.id,
          });
          const pendingId = (pendingRes as any)?.data?.id;
          if (!pendingRes || !pendingId) {
            Toast.show({type: 'error', text2: t('payment_failed')});
            return;
          }

          const creditToApply = Math.min(creditBalance, amount);
          const splitRes = await initiateSplitPaymentAction({
            paymentId: pendingId,
            eventId: item.id,
            creditAmount: creditToApply,
            app: amount > 0,
          });
          if (splitRes.fullyPaidByCredit) {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            setIsRefreshing();
          } else if (splitRes.paymentIntent) {
            await setup(null, null, splitRes.paymentIntent);
            const {error} = await presentPaymentSheet();
            if (error) {
              Toast.show({
                type: 'error',
                text2: error.message ?? t('payment_failed'),
              });
            } else {
              Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
              setIsRefreshing();
            }
          }
          return;
        }

        if (useSavedCard) {
          payload.eventType = 'PROGRAM';
          payload.amount = amount;
          payload.stripeCustomerId = selectedCard.stripeCustomerId;
          payload.stripePaymentMethodId = selectedCard.stripePaymentMethodId;

          const res: any = await updatePaymentAction({
            payload: {...payload, clubId: clubInfo?.id},
            clubId: clubInfo?.id,
          });
          if (res?.cardPaid || res) {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            setIsRefreshing();
          }
          return;
        }

        const pi = await fetchPaymentSheetParams();
        const {sessionId, paymentIntent, ephemeralKey, customer} = pi;
        payload.sessionId = sessionId;
        payload.eventType = 'PROGRAM';
        payload.amount = amount;

        const res = await updatePaymentAction({
          payload: {...payload, clubId: clubInfo?.id},
          clubId: clubInfo?.id,
        });
        if (res) {
          await setup(customer, ephemeralKey, paymentIntent);
          const {error} = await presentPaymentSheet();
          if (error) {
            Toast.show({
              type: 'error',
              text2: error.message ?? t('payment_failed'),
            });
          } else {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            setIsRefreshing();
          }
        }
      } catch (err: any) {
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
      const res = await addUserToProgramAction(payload);
      if (res) {
        Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
        setIsRefreshing();
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to enroll'),
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const userEvents = item?.userEvents?.length > 0 ? [...item.userEvents] : [];
  const userEvent = userEvents?.find(x => x.userId === userInfo?.userId);
  const refundableAmount = getRefundableAmount(userEvent, amount, clubInfo?.paymentModelId);

  const waiverGate = useWaiverGate({
    eventId: item.id,
    userId: userInfo?.userId,
    firstName: userInfo?.firstName,
    lastName: userInfo?.lastName,
    email: userInfo?.email,
    phone: userInfo?.phone,
    gender: userInfo?.gender,
    dob: userInfo?.dob,
    facilityId: clubInfo?.id,
    clubName: clubInfo?.name,
    skip: isRecurring || isMultiOccurrence || !!userEvent,
    onProceed: async () => {
      if (amount > 0) {
        setShowPayment(true);
        return;
      }
      await doEnroll([userInfo.userId]);
    },
  });

  const familyWaiver = useFamilyWaiverGate();

  const enrollUsers = async (userIds: number[], people?: FamilyPeopleById) => {
    setEnrollUserIds(userIds);
    const selfOnly = userIds.length === 1 && userIds[0] === userInfo?.userId;
    if (selfOnly) {
      await waiverGate.gate();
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

  const dateRow = isRecurring ? (
    <Text style={styles.baseRowTxt}>
      <Text style={styles.sessionCountTxt}>{sessions.length} Sessions</Text>
      {(item as any)?.startDateString
        ? `, From ${moment((item as any).startDateString).format('MMM DD')}`
        : ''}
    </Text>
  ) : isMultiOccurrence && isAdmin ? (
    <Text style={styles.baseRowTxt}>
      <Text style={styles.sessionCountTxt}>
        {occurrenceCount} Occurrences
      </Text>
      {occurrenceStart ? `, From ${moment(occurrenceStart).format('MMM DD')}` : ''}
      {occurrenceEnd && occurrenceEnd !== occurrenceStart
        ? ` to ${moment(occurrenceEnd).format('MMM DD')}`
        : ''}
    </Text>
  ) : isPublic ? (
    <Text style={styles.baseRowTxt}>
      {moment.unix(item.startDate).format(`ddd, MMM DD - ${timeFormat} `)}-
      {moment.unix(item.endDate).isSame(moment.unix(item.startDate), 'day')
        ? moment.unix(item.endDate).format(` ${timeFormat}`)
        : moment.unix(item.endDate).format(` ddd, MMM DD - ${timeFormat}`)}
    </Text>
  ) : (
    <Text style={styles.baseRowTxt}>
      {moment.unix(item.startDate).format(`ddd, MMM DD - ${timeFormat} `)}-
      {moment.unix(item.endDate).format(` ${timeFormat}`)}
    </Text>
  );

  const costRow = baseCost != null ? (
    <Text style={styles.priceTxt}>
      {showFromPrefix ? `From $${baseCost.toFixed(2)}` : `$${baseCost}`}
    </Text>
  ) : null;

  const enrollBtnTitle =
    isRecurring
      ? baseCost != null
        ? `${t('enroll')} for $${baseCost}`
        : t('enroll')
      : isMultiOccurrence
      ? t('enroll')
      : amount > 0
      ? `${t('enroll')} for $${amount}`
      : t('enroll');

  return (
    <>
    <Pressable
      disabled={isCancelled}
      onPress={() =>
        navigation.navigate('ProgramDetail' as never, {id: item.id} as never)
      }>
      <View style={{marginBottom: normalize(16)}}>
        <View style={styles.coverImg}>
          {item?.imageLinks?.files?.[0]?.link ? (
            <FastImage
              resizeMode={FastImage.resizeMode.cover}
              style={StyleSheet.absoluteFill}
              source={{uri: item.imageLinks.files[0].link}}
            />
          ) : (
            <SportPlaceholder sportId={(item as any)?.sportId} />
          )}
          {isDraft ? (
            <View style={[styles.draftBadge, isAdmin && styles.draftBadgeAdmin]}>
              {isAdmin ? (
                <EditSvg
                  width={normalize(12)}
                  height={normalize(12)}
                  color={myColors.amber700}
                />
              ) : null}
              <Text
                style={[
                  styles.draftBadgeTxt,
                  isAdmin && styles.draftBadgeTxtAdmin,
                ]}>
                {t('draft')}
              </Text>
            </View>
          ) : null}
          {isCancelled ? (
            <View style={styles.cancelledBadge}>
              <Text style={styles.cancelledBadgeTxt}>{t('cancelled')}</Text>
            </View>
          ) : null}
          {isAdmin && !isCancelled ? (
            <View style={styles.overlayActions}>
              <Pressable style={styles.overlayBtn} onPress={goManage}>
                <EditSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.primary}
                />
              </Pressable>
              <Pressable
                style={styles.overlayBtn}
                disabled={isDuplicating}
                onPress={duplicateProgram}>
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
                onPress={confirmDelete}>
                <TrashSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.error}
                />
              </Pressable>
            </View>
          ) : null}
          {isAdmin && !isCancelled ? (
            <Pressable
              style={styles.managePlayersOverlayBtn}
              onPress={goManageParticipants}>
              <Text style={styles.managePlayersOverlayBtnTxt}>
                {t('manage_players') || 'Manage Players'}
              </Text>
            </Pressable>
          ) : null}
          {isPublic || item?.facilityEventTypeName ? (
            <View style={styles.statusCon}>
              <Text style={styles.statusTxt}>
                {isPublic ? t('public') : item.facilityEventTypeName}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{marginVertical: normalize(8)}}>
          <Text style={styles.clubTxt} numberOfLines={2} ellipsizeMode="tail">
            {item.name}
          </Text>

          <View style={{marginTop: normalize(8)}}>
            <View
              style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
              <ProgramCalendarSvg />
              {dateRow}
            </View>

            {(() => {
              const courtName = getCourtName();
              return courtName ? (
                <View
                  style={[
                    styles.row,
                    {flexDirection: langStyle.flexDirection},
                  ]}>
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
              ) : null;
            })()}

            <View
              style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
              <ChartSvg />
              <Text style={styles.baseRowTxt}>
                NTRP
                {levelMinNtrp ? ` ${levelMinNtrp}` : ''}
                {levelMinNtrp && levelMaxNtrp ? ' - ' : ''}
                {!levelMinNtrp && levelMaxNtrp ? ' ' : ''}
                {levelMaxNtrp ?? ''}
              </Text>
            </View>

            {isRecurring ? (
              sessionCapacityTotal > 0 && (
                <View
                  style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                  <PeopleSvg />
                  <Text style={styles.baseRowTxt}>
                    {isAdmin
                      ? `${sessionCapacityTotal} - ${sessionCapacityTotal - sessionEnrolledTotal} Remained`
                      : `${sessionCapacityTotal - sessionEnrolledTotal} of ${sessionCapacityTotal} ${t('remained')}`}
                  </Text>
                </View>
              )
            ) : (
              item.capacity != null && (
                <View
                  style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                  <PeopleSvg />
                  <Text style={styles.baseRowTxt}>
                    {isAdmin
                      ? `${item.capacity} - ${item.capacity - item.enrolledCount} Remained`
                      : `${item.capacity - item.enrolledCount} of ${item.capacity} ${t('remained')}`}
                  </Text>
                </View>
              )
            )}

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

            {costRow && (
              <View
                style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
                <BillSvg />
                {costRow}
              </View>
            )}

          </View>

          {isAdmin ? null : hideEnroll ? null : userEvent && !isRecurring && (!isMultiOccurrence || selectedOccurrenceIds.length === 0) ? (
            <Button
              title={t('leave_program') || 'Leave program'}
              isLoading={isSubmit}
              onPress={leaveHandler}
              style={{backgroundColor: '#7C3AED'}}
            />
          ) : isFull && isOnWaitlist && (!isMultiOccurrence || selectedOccurrenceIds.length === 0) ? (
            <View style={styles.waitlistRow}>
              <View
                style={[
                  styles.waitlistBtn,
                  styles.joinedWaitlistBtn,
                  styles.waitlistBtnFlex,
                  isJoiningWaitlist && styles.waitlistBtnDisabled,
                ]}>
                {isJoiningWaitlist ? (
                  <ActivityIndicator size="small" color="#1A6B52" />
                ) : (
                  <>
                    <WaitlistIcon color="#25A486" />
                    <Text style={[styles.waitlistBtnTxt, styles.joinedWaitlistBtnTxt]}>
                      {t('joined_waitlist_button')}
                    </Text>
                  </>
                )}
              </View>
              <Pressable
                disabled={isJoiningWaitlist}
                onPress={() =>
                  SheetManager.show('leave-waitlist-sheet', {
                    payload: {
                      label: t('leave_waitlist') || 'Leave Waitlist',
                      onLeave: leaveWaitlistHandler,
                    },
                  })
                }
                style={styles.waitlistMenuBtn}>
                <MoreSvg width={normalize(16)} height={normalize(16)} />
              </Pressable>
            </View>
          ) : isFull && !hasEnded && (!isMultiOccurrence || selectedOccurrenceIds.length === 0) ? (
            <Pressable
              onPress={openWaitlistPreference}
              disabled={isJoiningWaitlist}
              style={[
                styles.waitlistBtn,
                styles.joinWaitlistBtn,
                isJoiningWaitlist && styles.waitlistBtnDisabled,
              ]}>
              {isJoiningWaitlist ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <>
                  <WaitlistIcon color={myColors.primary} />
                  <Text style={styles.waitlistBtnTxt}>{t('join_waitlist')}</Text>
                </>
              )}
            </Pressable>
          ) : isMultiOccurrence || hasEnded ? null : (
            <Button
              title={enrollBtnTitle}
              isLoading={isSubmit || waiverGate.checkingWaiver || isCheckingFamilyWaiver}
              onPress={enrollHandler}
            />
          )}

          {isMultiOccurrence ? (
            <ProgramOccurrencePicker
              ref={occurrencePickerRef}
              item={item}
              expanded={occurrenceExpanded}
              onToggle={toggleOccurrenceExpanded}
              selectedIds={selectedOccurrenceIds}
              onSelectedIdsChange={setSelectedOccurrenceIds}
              onEnrolled={setIsRefreshing}
              isAdmin={isAdmin}
              onManageParticipants={
                isAdmin ? goManageParticipantsForOccurrence : undefined
              }
              onEditOccurrence={isAdmin ? goEditOccurrence : undefined}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
    <Modal
      visible={showPayment}
      transparent
      animationType="fade"
      onRequestClose={() => setShowPayment(false)}>
      <View style={styles.paymentBackdrop}>
        <View style={styles.paymentModal}>
          <View style={styles.paymentHeader}>
            <Text style={styles.paymentTitle}>{t('payment') || 'Payment'}</Text>
            <Pressable
              onPress={() => setShowPayment(false)}
              style={styles.paymentCloseBtn}>
              <Text style={styles.paymentCloseTxt}>×</Text>
            </Pressable>
          </View>

          {allowClubCredit && !isOnBehalf ? (
            <View style={styles.creditRow}>
              <View style={styles.creditLabelGroup}>
                <Text style={styles.creditLabel}>
                  {t('club_credit') || 'Club Credit'}
                </Text>
                <Text style={styles.creditAvailable}>
                  {' '}
                  (${creditBalance.toFixed(2)} {t('credit_available') || 'available'})
                </Text>
              </View>
              <Switch
                trackColor={{false: myColors.neutral, true: myColors.primary}}
                thumbColor={myColors.white}
                ios_backgroundColor={myColors.neutral}
                onValueChange={setUseCredit}
                value={useCredit}
                disabled={isCreditLoading || creditBalance <= 0}
              />
            </View>
          ) : null}

          {!effectiveUseCredit || Math.min(creditBalance, amount) < amount ? (
            <View style={styles.cardSection}>
              <View style={styles.cardSectionHeader}>
                <Text style={styles.cardSectionTitle}>
                  {t('payment_card') || 'Payment card'}
                </Text>
                <Pressable
                  onPress={handleAddCard}
                  disabled={isAddingCard}
                  style={styles.addCardLinkRow}>
                  {isAddingCard ? (
                    <ActivityIndicator size="small" color={myColors.primary} />
                  ) : null}
                  <Text style={styles.addCardLink}>
                    {isAddingCard ? t('adding_card') || 'Adding...' : `+ ${t('add_a_card') || 'Add a card'}`}
                  </Text>
                </Pressable>
              </View>

              {isLoadingCards ? (
                <ActivityIndicator
                  size="small"
                  color={myColors.primary}
                  style={styles.cardsLoading}
                />
              ) : savedCards.length ? (
                savedCards.map((card: any) => {
                  const isSelected = selectedCard?.id === card.id;
                  return (
                    <Pressable
                      key={card.id}
                      onPress={() => setSelectedCard(isSelected ? null : card)}
                      style={[
                        styles.cardRow,
                        isSelected && styles.cardRowSelected,
                      ]}>
                      <View style={styles.radioOuter}>
                        {isSelected ? <View style={styles.radioInner} /> : null}
                      </View>
                      <Text style={styles.cardLabel}>
                        {card.label ?? `•••• ${card.last4}`}
                        {card.exp ? `  ${card.exp}` : ''}
                      </Text>
                    </Pressable>
                  );
                })
              ) : (
                <Text style={styles.noCardsText}>
                  {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                </Text>
              )}
            </View>
          ) : null}

          <Text style={styles.paymentHint}>
            {t('select_payment_method') || 'Please select your payment method.'}
          </Text>

          <Button
            title={`${t('pay') || 'Pay'} $${(effectiveUseCredit
              ? Math.max(amount - creditBalance, 0)
              : payTotal
            ).toFixed(2)}`}
            isLoading={isSubmit}
            disabled={isOnBehalf && payTotal > 0 && !selectedCard}
            onPress={() => {
              setShowPayment(false);
              doEnroll();
            }}
          />
        </View>
      </View>
    </Modal>
    {waiverGate.WaiverModal}
    {familyWaiver.FamilyWaiverModal}
    <FamilyEnrollModal
      visible={familyEnroll.showModal}
      onClose={familyEnroll.closeModal}
      membershipId={familyEnroll.ownerMembershipId}
      onContinue={familyEnroll.onContinue}
      enrolledUserIds={userEvents.map((x: any) => Number(x.userId))}
    />
    <WaitlistPreferenceModal
      visible={waitlistPrefEventId != null}
      itemName={item.name}
      preference={waitlistPreference}
      onChangePreference={setWaitlistPreference}
      isSaving={isJoiningWaitlist}
      onCancel={() => setWaitlistPrefEventId(null)}
      onSave={saveWaitlistPreference}
    />
    <LeaveOccurrenceConfirmModal
      visible={leaveConfirmVisible}
      dateLabel={item?.name ?? ''}
      clubName={clubInfo?.name ?? ''}
      amountPaid={refundableAmount}
      facilityId={clubInfo?.id}
      startDateString={(item as any)?.startDateString}
      domain="program"
      title={t('leave_this_program')}
      body={t('leave_program_confirm_body', {date: item?.name ?? ''})}
      isSubmitting={isSubmit}
      onClose={() => setLeaveConfirmVisible(false)}
      onConfirm={unenrollHandler}
    />
    <RemoveAndRefundModal
      visible={cancelProgramVisible}
      variant="cancelProgram"
      programSummary={cancelProgramSummary}
      defaultRefundSource={(item as any)?.defaultRefundSource ?? 'no_refund'}
      isPaid={hasPaidProgram(item)}
      memberName={item?.name ?? ''}
      domain="program"
      isSubmitting={isDeleting}
      onClose={() => setCancelProgramVisible(false)}
      onConfirm={cancelProgramWithRefund}
    />
    <Modal
      visible={showDeleteRecurringModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowDeleteRecurringModal(false)}>
      <View style={styles.paymentBackdrop}>
        <View style={styles.paymentModal}>
          <View style={styles.paymentHeader}>
            <Text style={styles.paymentTitle}>{t('delete') || 'Delete'}</Text>
            <Pressable
              onPress={() => setShowDeleteRecurringModal(false)}
              style={styles.paymentCloseBtn}>
              <Text style={styles.paymentCloseTxt}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.paymentHint}>
            {t('delete_event_confirm') ||
              'Are you sure you want to cancel this event? This cannot be undone.'}
          </Text>

          {isMultiOccurrence && (
            <View style={styles.creditRow}>
              <View style={styles.creditLabelGroup}>
                <Text style={styles.creditLabel}>
                  Delete all occurrences in this series
                </Text>
              </View>
              <Switch
                trackColor={{false: myColors.neutral, true: myColors.primary}}
                thumbColor={myColors.white}
                ios_backgroundColor={myColors.neutral}
                onValueChange={setDeleteAllOccurrences}
                value={deleteAllOccurrences}
              />
            </View>
          )}

          <Button
            title={t('cancel') || 'Cancel'}
            style={{backgroundColor: myColors.neutral95, marginBottom: normalize(8)}}
            textStyle={{color: myColors.neutral40}}
            onPress={() => setShowDeleteRecurringModal(false)}
          />
          <Button
            title={t('delete') || 'Delete'}
            isLoading={isDeleting}
            style={{backgroundColor: myColors.error}}
            onPress={() => runDelete(deleteAllOccurrences ? 1 : 0)}
          />
        </View>
      </View>
    </Modal>
    </>
  );
};

export default React.memo(ProgramCard);

const styles = StyleSheet.create({
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    height: normalize(184),
    borderRadius: normalize(6),
  },
  statusCon: {
    left: normalize(11),
    bottom: normalize(9),
    position: 'absolute',
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  statusTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  draftBadge: {
    left: normalize(11),
    top: normalize(9),
    position: 'absolute',
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  draftBadgeTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#fff',
  },
  draftBadgeAdmin: {
    backgroundColor: '#F0C33C',
  },
  cancelledBadge: {
    left: normalize(11),
    top: normalize(9),
    position: 'absolute',
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: '#FEE2E2',
  },
  cancelledBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: '#B91C1C',
  },
  draftBadgeTxtAdmin: {
    color: myColors.amber700,
  },
  overlayActions: {
    right: normalize(11),
    top: normalize(9),
    position: 'absolute',
    flexDirection: 'row',
    gap: normalize(8),
  },
  overlayBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayBtnDanger: {
    backgroundColor: myColors.toastErrorBg,
  },
  managePlayersOverlayBtn: {
    right: normalize(12),
    top: normalize(140),
    position: 'absolute',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  managePlayersOverlayBtnTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  waitlistBtn: {
    height: normalize(40),
    width: '100%',
    borderRadius: normalize(6),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
  },
  waitlistBtnDisabled: {
    opacity: 0.6,
  },
  joinWaitlistBtn: {
    borderWidth: normalize(1),
    borderColor: myColors.primary,
    backgroundColor: 'transparent',
  },
  waitlistBtnTxt: {
    color: myColors.primary,
    fontFamily: font[700],
    fontSize: normalize(14),
  },
  joinedWaitlistBtn: {
    backgroundColor: '#E8F5F1',
  },
  joinedWaitlistBtnTxt: {
    color: '#1A6B52',
  },
  waitlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  waitlistBtnFlex: {
    flex: 1,
    width: undefined,
  },
  waitlistMenuBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEEEFF',
  },
  clubTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral40,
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
    color: myColors.neutral40,
  },
  sessionCountTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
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
    color: myColors.neutral40,
  },
  priceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  creditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: myColors.green,
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(16),
  },
  creditLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  creditLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  creditAvailable: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  paymentBackdrop: {
    flex: 1,
    backgroundColor: '#00000070',
    alignItems: 'center',
    justifyContent: 'center',
    padding: normalize(24),
  },
  paymentModal: {
    width: '100%',
    maxWidth: normalize(360),
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(20),
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  paymentTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral30,
  },
  paymentCloseBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.gray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentCloseTxt: {
    fontSize: normalize(18),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },
  paymentHint: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(16),
  },
  cardSection: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(16),
  },
  cardSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  cardSectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  addCardLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  addCardLink: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  cardsLoading: {
    paddingVertical: normalize(8),
  },
  noCardsText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(8),
  },
  cardRowSelected: {},
  radioOuter: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(9),
    borderWidth: 1.5,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  cardLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
});
