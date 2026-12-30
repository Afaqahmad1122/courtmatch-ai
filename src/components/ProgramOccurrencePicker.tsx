import moment from 'moment';
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from 'react';
import {useTranslation} from 'react-i18next';
import {useNavigation} from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  initPaymentSheet,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {useAppSelector} from '../redux/hooks';
import {BillSvg, ChevronDownSvg, ChevronRightSvg, ClockLinearSvg, MoreSvg} from '../assets/icons';
import ClockIcon from '../assets/icons/svg/ClockIcon';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';
import Plus from '../assets/icons/svg/Plus';
import Checkbox from './CheckBox';
import Button from './Button';
import Spinner from './Spinner';
import RemoveAndRefundModal from './RemoveAndRefundModal';
import {getErrorMessage} from '../utils/functions';
import {hasPaidProgram} from '../utils/programCancelSummary';
import {hasPaidEntry} from '../utils/refundTracking';
import WaitlistPreferenceModal from './WaitlistPreferenceModal';
import LeaveOccurrenceConfirmModal, {
  LeaveRefundPreview,
  getLeaveRefundToast,
} from './LeaveOccurrenceConfirmModal';
import {getProgramPaymentSheetParams} from '../utils/programPaymentIntent';
import {getEnrollSuccessToast} from '../utils/enrollmentToast';
import {
  addUserToProgramAction,
  cancelEventWithRefundAction,
  CancelEventReason,
  CancellationRefundSource,
  checkinClubAction,
  confirmUserCardAction,
  getCreditBalanceAction,
  getLeagueAction,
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
import {
  ProgramDiscount,
  calculateOccurrenceDiscount,
} from '../utils/programDiscounts';

const PAGE_SIZE = 20;
const RECURRING_CATEGORY_ID = 8;

const getOccurrenceMoment = (dateString?: string, unix?: number) =>
  dateString ? moment(dateString) : unix ? moment.unix(unix) : moment.invalid();

interface Props {
  item: any;
  expanded: boolean;
  onToggle: () => void;
  selectedIds: number[];
  onSelectedIdsChange: (ids: number[]) => void;
  onEnrolled: () => void;

  isAdmin?: boolean;
  onManageParticipants?: (occurrence: any) => void;
  onEditOccurrence?: (occurrence: any) => void;
}

export interface ProgramOccurrencePickerHandle {
  enroll: () => Promise<void>;
}


const ProgramOccurrencePicker = forwardRef<ProgramOccurrencePickerHandle, Props>(({
  item,
  expanded,
  onToggle,
  selectedIds,
  onSelectedIdsChange,
  onEnrolled,
  isAdmin = false,
  onManageParticipants,
  onEditOccurrence,
}, ref) => {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userInfo} = useAppSelector(state => state.userReducer);
  const timeFormat = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [waitlistBusyId, setWaitlistBusyId] = useState<number | null>(null);
  const [waitlistedIds, setWaitlistedIds] = useState<number[]>([]);
  const [cancelBusyId, setCancelBusyId] = useState<number | null>(null);
  const [checkInBusyId, setCheckInBusyId] = useState<number | null>(null);
  const [leaveConfirmOccurrence, setLeaveConfirmOccurrence] = useState<any>(null);

  const allowClubCredit =
    (clubInfo?.paymentModelId ?? 0) !== 1 && clubInfo?.allowClubCredit !== false;
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);

  useEffect(() => {
    if (!allowClubCredit || !clubInfo?.id) {
      return;
    }
    setIsCreditLoading(true);
    getCreditBalanceAction(clubInfo.id)
      .then(b => setCreditBalance(b))
      .finally(() => setIsCreditLoading(false));
  }, [clubInfo?.id, allowClubCredit]);

  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const fetchSavedCards = () => {
    if (!userInfo?.userId) {
      return;
    }
    setIsLoadingCards(true);
    getUserCardsAction(userInfo.userId)
      .then(data => {
        const list = data?.data ?? data;
        setSavedCards(Array.isArray(list) ? list : []);
      })
      .finally(() => setIsLoadingCards(false));
  };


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
        const confirmResult = await confirmUserCardAction(userInfo.userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({type: 'error', text2: t('payment_failed')});
          return;
        }
        fetchSavedCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const isRecurringProgram = item?.recurring === 2;
  // recurring===1 ("Recurring" schedule type) is just a set of standalone
  // weekly occurrences of the same program — individualRegistration is a
  // Sessions/camp-type (recurring===2) concept and isn't set for these, so
  // don't gate per-occurrence selection on it here.
  const isPlainRecurringProgram = item?.recurring === 1;
  const sessions = (item?.sessions ?? []).filter((s: any) =>
    isRecurringProgram
      ? s.eventCategoryId === RECURRING_CATEGORY_ID
      : s.parentId == item?.id,
  );
  const now = moment();
  const occurrences = (isRecurringProgram ? sessions : [item, ...sessions])
    .filter(Boolean)
    .filter((o: any) => isAdmin || Number(o.status) !== 0)
    .filter((o: any) => !o.endDateString || moment(o.endDateString).isAfter(now))
    .sort((a: any, b: any) =>
      moment(a.startDateString).diff(moment(b.startDateString)),
    );

  useEffect(() => {
    setWaitlistedIds(
      occurrences
        .filter(
          (o: any) =>
            Array.isArray(o.userWaitlist) &&
            o.userWaitlist.some((u: any) => u.userId === userInfo?.userId),
        )
        .map((o: any) => o.id),
    );
  }, [item, userInfo?.userId]);

  const isRowEnrolled = (o: any) =>
    Array.isArray(o.userEvents) &&
    o.userEvents.some((u: any) => u.userId === userInfo?.userId);

  const isRowCheckedIn = (o: any) =>
    Array.isArray(o.userEvents) &&
    o.userEvents.some(
      (u: any) => u.userId === userInfo?.userId && !!(u.isCheckedIn ?? u.checkedIn),
    );

  const isRowToday = (o: any) => moment(o.startDateString).isSame(moment(), 'day');

  const getRowRemaining = (o: any) => (o.capacity ?? 0) - (o.enrolledCount ?? 0);

  const isRowSignupOpen = (o: any) => {
    if (!item?.earlySignupLimitEnabled) {
      return true;
    }
    const opensAt = moment(o.startDateString)
      .subtract(item.earlySignupDaysBefore || 0, 'days')
      .subtract(item.earlySignupHoursBefore || 0, 'hours');
    return moment().isSameOrAfter(opensAt);
  };

  const isRowSelectable = (o: any) =>
    getRowRemaining(o) > 0 && !isRowEnrolled(o) && isRowSignupOpen(o);

  const getRowCost = (o: any) => {
    const tiers = item?.priceTiers ?? [];
    return tiers.length > 0 ? Number(tiers[0]?.price) : Number(o.cost ?? 0);
  };

  const getRowDiscount = (o: any) =>
    calculateOccurrenceDiscount(
      {id: o.id, startDateString: o.startDateString, cost: getRowCost(o)},
      (item?.discounts ?? []) as ProgramDiscount[],
    );

 
  const weekIndexed = occurrences.some((o: any) => o.weekIndex != null);
  const weekRows = weekIndexed ? occurrences.filter((o: any) => o.weekIndex != null) : [];
  const flatRows = weekIndexed
    ? occurrences.filter((o: any) => o.weekIndex == null && o.id !== item?.id)
    : occurrences;

  const weekGroups = weekIndexed
    ? Array.from(
        weekRows
          .reduce((map: Map<number, any[]>, o: any) => {
            const idx = Number(o.weekIndex);
            if (!map.has(idx)) map.set(idx, []);
            map.get(idx)!.push(o);
            return map;
          }, new Map<number, any[]>())
          .entries(),
      )
        .sort((a, b) => a[0] - b[0])
        .map(([weekIndex, rows]) => ({
          weekIndex,
          weekName: rows[0]?.weekName || `Week ${weekIndex + 1}`,
          rows: rows
            .slice()
            .sort((a: any, b: any) => moment(a.startDateString).diff(moment(b.startDateString))),
        }))
    : [];

  // List item's registration flags aren't reliable; refetch full detail on expand (recurring===1 only).
  const [detailFlags, setDetailFlags] = useState<{
    individualRegistration?: number;
    individualWeekRegistration?: number;
    partialDayRegistration?: number;
  } | null>(null);

  useEffect(() => {
    if (isAdmin || !expanded || detailFlags || !item?.id || isRecurringProgram) {
      return;
    }
    let cancelled = false;
    getLeagueAction(item.id)
      .then((res: any) => {
        if (cancelled) return;
        const ev = res?.data?.[0] ?? res?.data ?? res;
        if (ev) {
          setDetailFlags({
            individualRegistration: ev.individualRegistration,
            individualWeekRegistration: ev.individualWeekRegistration,
            partialDayRegistration: ev.partialDayRegistration,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin, expanded, item?.id, detailFlags]);

  const flagOn = (v: any) => v == null || Number(v) === 1;
  const individualWeekRegistrationFlag = flagOn(
    detailFlags?.individualWeekRegistration ?? item?.individualWeekRegistration,
  );
  // Matches web (SelectSessionsModal.tsx / program.tsx): gate strictly on the
  // raw value, partial-day is allowed whenever individual-day is allowed too.
  const individualDayRegistrationFlag = !!(
    detailFlags?.individualRegistration ?? item?.individualRegistration
  );
  const partialDayRegistrationFlag =
    individualDayRegistrationFlag ||
    !!(detailFlags?.partialDayRegistration ?? item?.partialDayRegistration);

  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({});
  const toggleWeekExpanded = (weekIndex: number) =>
    setExpandedWeeks(prev => ({...prev, [weekIndex]: !prev[weekIndex]}));

  const visibleOccurrences = flatRows.slice(0, visibleCount);
  const remainingCount = flatRows.length - visibleOccurrences.length;

  const enrolledCount = occurrences.filter(isRowEnrolled).length;
  const totalSelected = enrolledCount + selectedIds.length;

  const selectableIds = visibleOccurrences.filter(isRowSelectable).map(o => o.id);
  const allSelectableSelected =
    selectableIds.length > 0 &&
    selectableIds.every(id => selectedIds.includes(id));

  const toggleSelectAll = () => {
    onSelectedIdsChange(
      allSelectableSelected
        ? selectedIds.filter(id => !selectableIds.includes(id))
        : Array.from(new Set([...selectedIds, ...selectableIds])),
    );
  };

  const allProgramSelectableIds = occurrences.filter(isRowSelectable).map(o => o.id);
  const isWholeProgramSelected =
    allProgramSelectableIds.length > 0 &&
    allProgramSelectableIds.every(id => selectedIds.includes(id));
  const toggleWholeProgram = () => {
    onSelectedIdsChange(
      isWholeProgramSelected
        ? selectedIds.filter(id => !allProgramSelectableIds.includes(id))
        : Array.from(new Set([...selectedIds, ...allProgramSelectableIds])),
    );
  };

  const weekSelectableIds = (weekIndex: number) =>
    (weekGroups.find(w => w.weekIndex === weekIndex)?.rows ?? [])
      .filter(isRowSelectable)
      .map((o: any) => o.id);
  const isWeekChecked = (weekIndex: number) => {
    const ids = weekSelectableIds(weekIndex);
    return ids.length > 0 && ids.every(id => selectedIds.includes(id));
  };
  const toggleWeekSelection = (weekIndex: number) => {
    if (!individualWeekRegistrationFlag) {
      toggleWholeProgram();
      return;
    }
    const ids = weekSelectableIds(weekIndex);
    const allSelected = ids.length > 0 && ids.every(id => selectedIds.includes(id));
    onSelectedIdsChange(
      allSelected
        ? selectedIds.filter(id => !ids.includes(id))
        : Array.from(new Set([...selectedIds, ...ids])),
    );
  };


  const toggleRow = (o: any) => {
    if (!isRowSelectable(o)) {
      return;
    }
    if (!individualDayRegistrationFlag && !isPlainRecurringProgram) {
      toggleSelectAll();
      return;
    }
    onSelectedIdsChange(
      selectedIds.includes(o.id)
        ? selectedIds.filter(id => id !== o.id)
        : [...selectedIds, o.id],
    );
  };

  const selectedOccurrences = occurrences.filter(o => selectedIds.includes(o.id));
  const subtotal = selectedOccurrences.reduce((sum, o) => sum + getRowCost(o), 0);
  const discountAmount = Number(
    selectedOccurrences
      .reduce((sum, o) => {
        const {originalCost, discountPercent} = getRowDiscount(o);
        return sum + (originalCost * discountPercent) / 100;
      }, 0)
      .toFixed(2),
  );
  const total = Math.max(0, subtotal - discountAmount);
  const needsCardSelection =
    total > 0 &&
    !(useCredit && creditBalance > 0) &&
    savedCards.length > 0 &&
    !selectedCard;

  useEffect(() => {
    setSelectedCard(null);
    if (total > 0 && userInfo?.userId && clubInfo?.id) {
      fetchSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total > 0, userInfo?.userId, clubInfo?.id]);

  const [waitlistPrefOccurrenceId, setWaitlistPrefOccurrenceId] =
    useState<number | null>(null);
  const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto');


  const requestJoinWaitlist = (occurrenceId: number) => {
    setWaitlistPreference('auto');
    setWaitlistPrefOccurrenceId(occurrenceId);
  };

  const saveWaitlistPreference = async () => {
    const occurrenceId = waitlistPrefOccurrenceId;
    if (!userInfo?.userId || occurrenceId == null) {
      return;
    }
    setWaitlistBusyId(occurrenceId);
    try {
      const res = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: occurrenceId,
        autoBook: waitlistPreference === 'auto',
      });
      if (res && !(res as any).error) {
        setWaitlistedIds(prev => [...prev, occurrenceId]);
        setWaitlistPrefOccurrenceId(null);
      } else {
        const msg = (res as any)?.error || t('error_occurred');
        if (String(msg).toLowerCase().includes('waitlist')) {
          setWaitlistedIds(prev => [...prev, occurrenceId]);
          setWaitlistPrefOccurrenceId(null);
        } else {
          Toast.show({type: 'error', text2: msg});
        }
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };

  const handleLeaveWaitlist = async (occurrenceId: number) => {
    if (!userInfo?.userId) {
      return;
    }
    setWaitlistBusyId(occurrenceId);
    try {
      const res = await leaveEventWaitlistAction(occurrenceId);
      if (res && !(res as any).error) {
        setWaitlistedIds(prev => prev.filter(id => id !== occurrenceId));
      } else {
        Toast.show({
          type: 'error',
          text2: (res as any)?.error || t('error_occurred'),
        });
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };

  const handleCancelOccurrence = async (
    occurrenceId: number,
    paidAmount: number,
    preview: LeaveRefundPreview | null,
  ) => {
    if (!userInfo?.userId) {
      return;
    }
    setCancelBusyId(occurrenceId);
    try {
      const res = await removeUserFromProgramAction({
        userIds: [userInfo.userId],
        eventId: occurrenceId,
      });
      if (!res) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to leave program'});
        return;
      }
      Toast.show({type: 'success', text2: getLeaveRefundToast(t, paidAmount, preview)});
      onEnrolled();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to leave program'),
      });
    } finally {
      setCancelBusyId(null);
    }
  };

  const handleCheckIn = async (occurrenceId: number) => {
    if (!userInfo?.userId || !clubInfo?.id) {
      return;
    }
    setCheckInBusyId(occurrenceId);
    try {
      const res = await checkinClubAction({
        clubId: clubInfo.id,
        userId: userInfo.userId,
        guests: null,
        eventId: occurrenceId,
      });
      if (res) {
        Toast.show({type: 'success', text2: t('checked_in_successfully')});
        onEnrolled();
      }
    } catch (err: any) {
      const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      Toast.show({type: 'error', text2: raw || t('error_occurred')});
    } finally {
      setCheckInBusyId(null);
    }
  };

  const openLeaveSheet = (o: any) => {
    const start = getOccurrenceMoment(o.startDateString, o.startDate);
    const end = getOccurrenceMoment(o.endDateString, o.endDate);
    SheetManager.show('leave-occurrence-sheet', {
      payload: {
        label: `${start.format('MMM D')} - ${start.format(timeFormat)} to ${end.format(timeFormat)}`,
        onLeave: () => setLeaveConfirmOccurrence(o),
      },
    });
  };

  const [adminCancelBusyId, setAdminCancelBusyId] = useState<number | null>(null);

  const [adminCancelOccurrence, setAdminCancelOccurrence] = useState<any>(null);

  const handleAdminCancelOccurrence = (occurrence: any) => {
    setAdminCancelOccurrence(occurrence);
  };

  const confirmAdminCancelOccurrence = async ({
    waiveFee,
    refundSource,
    reason,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
  }) => {
    if (!adminCancelOccurrence || !reason) {
      return;
    }
    const cancelled = adminCancelOccurrence;
    setAdminCancelBusyId(cancelled.id);
    try {
      const res = await cancelEventWithRefundAction(cancelled.id, {
        deleteRecurring: 0,
        reason,
        waiveFee,
        refundSource,
      });
      setAdminCancelOccurrence(null);
      if (res) {
        Toast.show({
          type: 'success',
          text2:
            refundSource === 'cash' || refundSource === 'external_billing'
              ? t('event_cancelled_refunds_pending')
              : t('occurrence_cancelled') || 'Occurrence cancelled',
        });
        onEnrolled();
        if (refundSource !== 'no_refund') {
          navigation.navigate('ReservationRefundTracking', {
            eventId: cancelled.id,
            eventName: item?.name,
            startDateString: cancelled.startDateString,
            endDateString: cancelled.endDateString,
            includeSeries: false,
          });
        }
      } else {
        Toast.show({type: 'error', text2: t('error_occurred')});
      }
    } catch (err: any) {
      setAdminCancelOccurrence(null);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Something went wrong'),
      });
    } finally {
      setAdminCancelBusyId(null);
    }
  };

  const setupPaymentSheet = async (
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

  const submitEnrollment = async (ids?: number[]) => {
    if (!userInfo?.userId) {
      return;
    }
    const enrollIds = ids ?? [userInfo.userId];
    const onBehalf = enrollIds.length !== 1 || enrollIds[0] !== userInfo.userId;
    const payload: any = {
      userIds: enrollIds,
      eventId: item.id,
      selectedSessionIds: selectedIds,
    };

    const isSplitPayment = !onBehalf && useCredit && creditBalance > 0 && total > 0;
    const useSavedCard = !isSplitPayment && total > 0 && !!selectedCard;

    setIsSubmitting(true);
    try {
      if (onBehalf && total > 0) {
        payload.eventType = 'PROGRAM';
        payload.amount = total;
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
        if (data === true || data?.cardPaid) {
          Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
          onSelectedIdsChange([]);
          onEnrolled();
        } else if (data?.paymentIntent) {
          await setupPaymentSheet(
            data.customer ?? null,
            data.ephemeralKey ?? null,
            data.paymentIntent,
          );
          const {error} = await presentPaymentSheet();
          if (error) {
            Toast.show({
              type: 'error',
              text2: error.message ?? t('payment_failed'),
            });
          } else {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            onSelectedIdsChange([]);
            onEnrolled();
          }
        } else {
          Toast.show({type: 'error', text2: t('payment_failed')});
        }
      } else if (useSavedCard) {
        payload.eventType = 'PROGRAM';
        payload.amount = total;
        payload.stripeCustomerId = selectedCard.stripeCustomerId;
        payload.stripePaymentMethodId = selectedCard.stripePaymentMethodId;

        const res = await updatePaymentAction({
          payload: {...payload, clubId: clubInfo?.id},
          clubId: clubInfo?.id,
        });
        const cardPaid = (res as any)?.data?.cardPaid;
        if (cardPaid) {
          Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
          onSelectedIdsChange([]);
          onEnrolled();
        } else {
          Toast.show({type: 'error', text2: t('payment_failed')});
        }
      } else if (isSplitPayment) {
        payload.eventType = 'PROGRAM';
        payload.amount = total;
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

        const creditToApply = Math.min(creditBalance, total);
        const splitRes = await initiateSplitPaymentAction({
          paymentId: pendingId,
          eventId: item.id,
          creditAmount: creditToApply,
          app: total > 0,
          selectedSessionIds: selectedIds,
        });
        if (splitRes.fullyPaidByCredit) {
          Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
          onSelectedIdsChange([]);
          onEnrolled();
        } else if (splitRes.paymentIntent) {
          await setupPaymentSheet(null, null, splitRes.paymentIntent);
          const {error} = await presentPaymentSheet();
          if (error) {
            Toast.show({
              type: 'error',
              text2: error.message ?? t('payment_failed'),
            });
          } else {
            Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
            onSelectedIdsChange([]);
            onEnrolled();
          }
        }
      } else if (total > 0) {
        payload.sessionId = null;
        payload.eventType = 'PROGRAM';
        payload.amount = total;
        payload.app = true;

        const res = await updatePaymentAction({
          payload: {...payload, clubId: clubInfo?.id},
          clubId: clubInfo?.id,
        });
        const sheet = getProgramPaymentSheetParams(res);
        if (!sheet) {
          Toast.show({type: 'error', text2: t('payment_failed')});
          return;
        }
        await setupPaymentSheet(sheet.customer, sheet.ephemeralKey, sheet.paymentIntent);
        const {error} = await presentPaymentSheet();
        if (error) {
          Toast.show({
            type: 'error',
            text2: error.message ?? t('payment_failed'),
          });
        } else {
          Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
          onSelectedIdsChange([]);
          onEnrolled();
        }
      } else {
        const res = await addUserToProgramAction(payload);
        if (res) {
          Toast.show({type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length)});
          onSelectedIdsChange([]);
          onEnrolled();
        }
      }
    } catch (err: any) {
      const raw =
        err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      Toast.show({type: 'error', text2: raw || t('payment_failed')});
    } finally {
      setIsSubmitting(false);
    }
  };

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
    onProceed: () => submitEnrollment(),
  });

  const familyWaiver = useFamilyWaiverGate();
  const [isCheckingFamilyWaiver, setIsCheckingFamilyWaiver] = useState(false);

  const enrollUsers = async (userIds: number[], people?: FamilyPeopleById) => {
    if (userIds.length === 1 && userIds[0] === userInfo?.userId) {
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
    await submitEnrollment(userIds);
  };

  const familyEnroll = useFamilyEnroll(enrollUsers);

  const handleEnroll = async () => {
    if (!userInfo?.userId || selectedIds.length === 0) {
      return;
    }
    familyEnroll.start();
  };

  const familyModals = (
    <>
      {familyWaiver.FamilyWaiverModal}
      <FamilyEnrollModal
        visible={familyEnroll.showModal}
        onClose={familyEnroll.closeModal}
        membershipId={familyEnroll.ownerMembershipId}
        onContinue={familyEnroll.onContinue}
        enrolledUserIds={(item?.userEvents ?? []).map((x: any) => Number(x.userId))}
      />
    </>
  );

  useImperativeHandle(ref, () => ({enroll: handleEnroll}));

  const renderStatusPill = (o: any) => {
    const enrolled = isRowEnrolled(o);
    const onWaitlist = waitlistedIds.includes(o.id);
    const remaining = getRowRemaining(o);
    const isFull = remaining <= 0;
    const isOpen = isRowSignupOpen(o);
    const busy = waitlistBusyId === o.id;

    if (onWaitlist) {
      return (
        <Pressable
          disabled={busy}
          onPress={() => handleLeaveWaitlist(o.id)}
          style={[styles.pill, styles.pillGreen]}>
          {busy ? (
            <ActivityIndicator size="small" color={myColors.success30} />
          ) : (
            <WaitlistIcon width={14} height={14} color={myColors.success30} />
          )}
          <Text style={[styles.pillTxt, {color: myColors.success30}]}>
            {t('joined_waitlist_button')}
          </Text>
        </Pressable>
      );
    }
    if (isFull && !enrolled) {
      return (
        <Pressable
          disabled={busy}
          onPress={() => requestJoinWaitlist(o.id)}
          style={[styles.pill, styles.pillOutline]}>
          {busy ? (
            <ActivityIndicator size="small" color={myColors.primary} />
          ) : (
            <WaitlistIcon width={14} height={14} color={myColors.primary} />
          )}
          <Text style={[styles.pillTxt, {color: myColors.primary}]}>
            {t('join_waitlist')}
          </Text>
        </Pressable>
      );
    }
    if (!enrolled && !isOpen) {
      const opensAt = moment(o.startDateString)
        .subtract(item?.earlySignupDaysBefore || 0, 'days')
        .subtract(item?.earlySignupHoursBefore || 0, 'hours');
      return (
        <View style={[styles.pill, styles.pillGray]}>
          <ClockIcon width={14} height={14} />
          <Text style={[styles.pillTxt, {color: myColors.neutral60}]}>
            {t('opens_on', {date: opensAt.format('MMM DD')})}
          </Text>
        </View>
      );
    }
    if (!enrolled) {
      return (
        <View style={[styles.pill, styles.pillOpen]}>
          <Text style={[styles.pillTxt, {color: myColors.success30}]}>
            {t('open')}
          </Text>
        </View>
      );
    }
    const hoursUntilStart = moment(o.startDateString).diff(moment(), 'hours');
    if (hoursUntilStart >= 0 && hoursUntilStart < 24) {
      return (
        <View style={[styles.pill, styles.pillOrange]}>
          <Text style={[styles.pillTxt, {color: '#B45309'}]}>
            {t('starts_in_hours', {count: Math.max(1, hoursUntilStart)})}
          </Text>
        </View>
      );
    }
    return (
      <View style={[styles.pill, styles.pillBlue]}>
        <Text style={[styles.pillTxt, {color: '#0369A1'}]}>
          {t('upcoming')}
        </Text>
      </View>
    );
  };

  const CLASSIFICATION_LABELS: Record<string, string> = {
    morning: 'Morning',
    afternoon: 'Afternoon',
    fullDay: 'Full day',
  };

  const renderOccurrenceRow = (o: any, showCheckbox: boolean = true) => {
    const start = getOccurrenceMoment(o.startDateString, o.startDate);
    const end = getOccurrenceMoment(o.endDateString, o.endDate);
    const remaining = getRowRemaining(o);
    const enrolled = isRowEnrolled(o);
    const selectable = isRowSelectable(o);
    const classificationLabel = o.classification
      ? CLASSIFICATION_LABELS[o.classification] + (o.lunchIncluded ? ' + Lunch' : '')
      : null;

    const checkedIn = isRowCheckedIn(o);

    return (
      <View key={o.id} style={styles.occurrenceWrapper}>
        <View style={[styles.row, styles.rowNoBorder, styles.rowAlignTop]}>
          {showCheckbox ? (
            <Checkbox
              label=""
              checked={enrolled || selectedIds.includes(o.id)}
              onPress={() => toggleRow(o)}
              style={[
                styles.checkboxWrap,
                !selectable && styles.checkboxDisabled,
              ]}
            />
          ) : (
            <View style={styles.checkboxSpacer} />
          )}
          <View style={styles.rowInfo}>
            <View style={styles.rowDateLine}>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1}}>
                {start.isValid() && end.isValid() ? (
                  <Text style={styles.rowDate}>
                    {start.format('ddd, MMM D')} . {start.format(timeFormat)} to{' '}
                    {end.format(timeFormat)}
                  </Text>
                ) : null}
                {classificationLabel ? (
                  <View style={styles.classificationBadge}>
                    <Text style={styles.classificationBadgeTxt}>{classificationLabel}</Text>
                  </View>
                ) : null}
              </View>
              {enrolled ? (
                <Pressable
                  style={styles.kebabBtn}
                  hitSlop={{top: 6, bottom: 6, left: 6, right: 6}}
                  onPress={() => openLeaveSheet(o)}>
                  <MoreSvg width={normalize(16)} height={normalize(16)} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.rowCapacity}>
              {o.capacity ?? 0} - {remaining} {t('remaining')}
            </Text>
            <View style={styles.rowMetaLine}>
              {renderStatusPill(o)}
              {(() => {
                const {originalCost, discountPercent, discountedCost} = getRowDiscount(o);
                const shouldShowDiscount = discountPercent > 0 && !enrolled;
                return (
                  <View style={styles.rowPrice}>
                    <BillSvg width={16} height={16} />
                    {shouldShowDiscount ? (
                      <>
                        <Text style={styles.rowCostOriginal}>${originalCost.toFixed(2)}</Text>
                        <Text style={styles.rowCostDiscounted}>${discountedCost.toFixed(2)}</Text>
                        <Text style={styles.discountBadgeTxt}>{discountPercent}% off</Text>
                      </>
                    ) : (
                      <Text style={styles.rowCost}>${originalCost.toFixed(2)}</Text>
                    )}
                  </View>
                );
              })()}
            </View>
          </View>
        </View>
        {enrolled ? (
          <Button
            title={checkedIn ? t('checked_in') : t('check_in')}
            disabled={checkedIn || !isRowToday(o)}
            isLoading={checkInBusyId === o.id}
            onPress={() => handleCheckIn(o.id)}
            style={styles.checkInBtn}
          />
        ) : null}
      </View>
    );
  };

  const [openAdminOccurrenceId, setOpenAdminOccurrenceId] = useState<number | null>(null);

  const openAdminMenu = (o: any) => {
    if (openAdminOccurrenceId === o.id) {
      SheetManager.hide('admin-occurrence-menu-sheet');
      setOpenAdminOccurrenceId(null);
      return;
    }
    setOpenAdminOccurrenceId(o.id);
    SheetManager.show('admin-occurrence-menu-sheet', {
      payload: {
        onEdit: onEditOccurrence ? () => onEditOccurrence(o) : undefined,
        onCancel: () => handleAdminCancelOccurrence(o),
        cancelLabel: `${t('cancel_occurrence') || 'Cancel Occurrence'} ${moment(
          o.startDateString,
        ).format('MMM D')} . ${moment(o.startDateString).format(timeFormat)}`,
      },
      onClose: () => {
        setOpenAdminOccurrenceId(current => (current === o.id ? null : current));
      },
    });
  };

  const renderAdminOccurrenceRow = (o: any) => {
    const start = getOccurrenceMoment(o.startDateString, o.startDate);
    const end = getOccurrenceMoment(o.endDateString, o.endDate);
    const remaining = getRowRemaining(o);
    const busy = adminCancelBusyId === o.id;
    const isCancelled = Number(o.status) === 0;

    return (
      <View key={o.id} style={styles.row}>
        <View style={styles.rowInfo}>
          {start.isValid() && end.isValid() ? (
            <Text style={styles.rowDate}>
              {start.format('ddd, MMM D')} . {start.format(timeFormat)} to{' '}
              {end.format(timeFormat)}
            </Text>
          ) : null}
          <Text style={styles.rowCapacity}>
            {o.capacity ?? 0} - {remaining} {t('remaining')}
          </Text>
          {isCancelled ? (
            <View style={styles.cancelledRow}>
              <View style={styles.cancelledPill}>
                <Text style={styles.cancelledPillTxt}>{t('cancelled')}</Text>
              </View>
              {Number(o.enrolledCount) !== 0 ? (
              <Pressable
                hitSlop={8}
                style={styles.trackRefundsPill}
                onPress={() =>
                  navigation.navigate('ReservationRefundTracking', {
                    eventId: o.id,
                    eventName: item?.name,
                    startDateString: o.startDateString,
                    endDateString: o.endDateString,
                    includeSeries: false,
                  })
                }>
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
            </View>
          ) : null}
        </View>

        {isCancelled ? null : (
        <View style={styles.adminKebabWrap}>
          <Pressable
            disabled={busy}
            hitSlop={{top: 6, bottom: 6, left: 6, right: 6}}
            style={styles.adminKebabBtn}
            onPress={() => openAdminMenu(o)}>
            {busy ? (
              <ActivityIndicator size="small" color={myColors.primary} />
            ) : (
              <View style={styles.adminKebabDots}>
                <View style={styles.adminKebabDot} />
                <View style={styles.adminKebabDot} />
                <View style={styles.adminKebabDot} />
              </View>
            )}
          </Pressable>
        </View>
        )}

        <View style={styles.rowPrice}>
          <BillSvg width={16} height={16} />
          <Text style={styles.rowCost}>${getRowCost(o).toFixed(2)}</Text>
        </View>
      </View>
    );
  };

  const cancelModal = (
    <RemoveAndRefundModal
      visible={!!adminCancelOccurrence}
      variant="cancelProgram"
      programSummary={{
        occurrenceLabel: adminCancelOccurrence
          ? moment(adminCancelOccurrence.startDateString).format('MMM D, YYYY')
          : '',
        activePlayers: adminCancelOccurrence?.enrolledCount ?? 0,
      }}
      defaultRefundSource={(item as any)?.defaultRefundSource ?? 'no_refund'}
      isPaid={hasPaidProgram(item) || hasPaidEntry(adminCancelOccurrence ?? {})}
      memberName={item?.name ?? ''}
      domain="program"
      isSubmitting={adminCancelBusyId === adminCancelOccurrence?.id}
      onClose={() => setAdminCancelOccurrence(null)}
      onConfirm={confirmAdminCancelOccurrence}
    />
  );

  if (isAdmin) {
    if (
      occurrences.length === 0 ||
      (occurrences.length === 1 &&
        !occurrences[0]?.startDateString &&
        !occurrences[0]?.startDate)
    ) {
      return null;
    }
    const adminRows = flatRows.slice(0, visibleCount);
    const adminRemainingCount = flatRows.length - adminRows.length;

    return (
      <View>
        <Pressable style={styles.headerBar} onPress={onToggle}>
          <Text style={styles.headerTitle}>
            {t('view_all_occurrences', {count: occurrences.length}) ||
              `View All ${occurrences.length} Occurrences`}
          </Text>
          <ChevronDownSvg
            color={myColors.primary}
            style={expanded ? {transform: [{rotate: '180deg'}]} : undefined}
          />
        </Pressable>
        {expanded ? (
          <View style={styles.panel}>
            {adminRows.map(o => renderAdminOccurrenceRow(o))}
            {adminRemainingCount > 0 ? (
              <Pressable
                style={styles.showMoreBtn}
                onPress={() => setVisibleCount(v => v + PAGE_SIZE)}>
                <Text style={styles.showMoreTxt}>
                  {t('show_more_remaining', {count: adminRemainingCount})}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {cancelModal}
      </View>
    );
  }

  if (!expanded) {
    return (
      <>
        <Pressable style={styles.headerBar} onPress={onToggle}>
          <Text style={styles.headerTitle}>{t('choose_occurrence')}</Text>
          <ChevronDownSvg color={myColors.primary} />
          <Text style={styles.headerCounter}>
            {t('selected_of_total', {
              selected: totalSelected,
              total: occurrences.length,
            })}
          </Text>
        </Pressable>
        {waiverGate.WaiverModal}
        {familyModals}
      </>
    );
  }

  return (
    <>
    <View>
      <Pressable style={styles.headerBar} onPress={onToggle}>
        <Text style={styles.headerTitle}>{t('choose_occurrence')}</Text>
        <ChevronDownSvg
          color={myColors.primary}
          style={{transform: [{rotate: '180deg'}]}}
        />
        <Text style={styles.headerCounter}>
          {t('selected_of_total', {
            selected: totalSelected,
            total: occurrences.length,
          })}
        </Text>
      </Pressable>

      <View style={styles.panel}>
        {weekIndexed && !individualWeekRegistrationFlag && (
          <View style={styles.selectAllRow}>
            <Checkbox
              label="Select entire program"
              checked={isWholeProgramSelected}
              onPress={toggleWholeProgram}
            />
          </View>
        )}

        {weekIndexed &&
          weekGroups.map(week => {
            const weekExpanded = !!expandedWeeks[week.weekIndex];
            const weekStart = moment(week.rows[0]?.startDateString);
            const weekEnd = moment(week.rows[week.rows.length - 1]?.startDateString);
            const weekdays = Array.from(
              new Set(week.rows.map((r: any) => moment(r.startDateString).format('ddd'))),
            );
            return (
              <View key={week.weekIndex} style={styles.weekGroupCard}>
                <Pressable
                  style={styles.weekGroupHeader}
                  onPress={() => toggleWeekExpanded(week.weekIndex)}>
                  <Checkbox
                    label=""
                    checked={isWeekChecked(week.weekIndex)}
                    onPress={() => toggleWeekSelection(week.weekIndex)}
                    style={styles.checkboxWrap}
                  />
                  <View style={{flex: 1}}>
                    <Text style={styles.weekGroupTitle}>{week.weekName}</Text>
                    <Text style={styles.weekGroupSubtitle}>
                      {weekStart.format('MMM D')} - {weekEnd.format('MMM D, YYYY')} ·{' '}
                      {weekdays.join(', ')}
                    </Text>
                  </View>
                  <ChevronDownSvg
                    color={myColors.primary}
                    style={weekExpanded ? {transform: [{rotate: '180deg'}]} : undefined}
                  />
                </Pressable>
                {weekExpanded && (
                  <View style={styles.weekGroupBody}>
                    {week.rows.map((o: any) => renderOccurrenceRow(o, partialDayRegistrationFlag))}
                  </View>
                )}
              </View>
            );
          })}

        {flatRows.length > 0 && (
          <View style={styles.selectAllRow}>
            <Checkbox
              label={t('select_all_available')}
              checked={allSelectableSelected}
              onPress={toggleSelectAll}
            />
          </View>
        )}

        {visibleOccurrences.map(o => renderOccurrenceRow(o))}

        {remainingCount > 0 ? (
          <Pressable
            style={styles.showMoreBtn}
            onPress={() => setVisibleCount(v => v + PAGE_SIZE)}>
            <Text style={styles.showMoreTxt}>
              {t('show_more_remaining', {count: remainingCount})}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.totalsBlock}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>{t('subtotal')}</Text>
            <Text style={styles.totalsValue}>${subtotal.toFixed(2)}</Text>
          </View>
          {discountAmount > 0 ? (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>{t('discount')}</Text>
              <Text style={[styles.totalsValue, {color: myColors.primary}]}>
                -${discountAmount.toFixed(2)}
              </Text>
            </View>
          ) : null}
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabelBold}>{t('total')}</Text>
            <Text style={styles.totalsValueBold}>${total.toFixed(2)}</Text>
          </View>

          {allowClubCredit && creditBalance > 0 && total > 0 ? (
            <View style={styles.creditRow}>
              <View style={styles.creditLabelGroup}>
                <Text style={styles.creditLabel}>{t('club_credit')}</Text>
                <Text style={styles.creditAvailable}>
                  {' '}(${creditBalance.toFixed(2)} {t('credit_available')})
                </Text>
              </View>
              <Switch
                trackColor={{false: myColors.neutral, true: myColors.primary}}
                thumbColor={myColors.white}
                ios_backgroundColor={myColors.neutral}
                onValueChange={setUseCredit}
                value={useCredit}
                disabled={isCreditLoading}
              />
            </View>
          ) : null}
          {useCredit && creditBalance > 0 && total > 0 ? (
            <Text style={styles.creditBreakdown}>
              {Math.min(creditBalance, total) >= total
                ? t('fully_covered_by_credit')
                : `${t('using_credit', {amount: Math.min(creditBalance, total).toFixed(2)})} — ${t('remaining_to_pay', {amount: (total - Math.min(creditBalance, total)).toFixed(2)})}`}
            </Text>
          ) : null}

          {total > 0 && !(useCredit && creditBalance >= total) ? (
            <View style={styles.cardSection}>
              <View style={styles.paymentCardHeaderRow}>
                <View style={{flex: 1}}>
                  <Text style={styles.instructorSectionTitle}>
                    {t('payment_card') || 'Payment card'}
                  </Text>
                  <Text style={styles.paymentCardSubtitle}>
                    {t('payment_card_subtitle') ||
                      'Use a saved card or pay with the form below.'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleAddCard}
                  disabled={isAddingCard}
                  style={styles.addNewCardBtn}>
                  <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                  <Text style={styles.addNewCardText}>{t('add_new') || 'Add new'}</Text>
                </Pressable>
              </View>

              {isLoadingCards || isAddingCard ? (
                <Spinner color={myColors.primary} />
              ) : savedCards.length ? (
                <>
                  {savedCards.map((card: any) => {
                    const isSelected = selectedCard?.id === card.id;
                    return (
                      <Pressable
                        key={card.id}
                        onPress={() => setSelectedCard(isSelected ? null : card)}
                        style={[
                          styles.matchLinkRow,
                          isSelected && styles.matchLinkRowSelected,
                        ]}>
                        <View style={styles.matchRadioOuter}>
                          {isSelected ? <View style={styles.matchRadioInner} /> : null}
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.paymentCardLabel}>
                            {card.label ?? `•••• ${card.last4}`}
                          </Text>
                          {card.exp ? (
                            <Text style={styles.paymentCardExpiry}>
                              {t('expires') || 'Expires'} {card.exp}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                  {selectedCard ? (
                    <View style={styles.cardConfirmRow}>
                      <Text style={styles.cardConfirmText}>
                        ✓{' '}
                        {t('card_selected_confirm_enroll') ||
                          'Card selected — will be charged on Enroll.'}
                      </Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={styles.instructorEmptyText}>
                  {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                </Text>
              )}
            </View>
          ) : null}

          {allProgramSelectableIds.length > 0 ? (
            <Button
              title={
                total > 0 ? `${t('enroll')} for $${total.toFixed(2)}` : t('enroll')
              }
              isLoading={isSubmitting || waiverGate.checkingWaiver || isCheckingFamilyWaiver}
              disabled={selectedIds.length === 0 || needsCardSelection}
              onPress={handleEnroll}
            />
          ) : null}
        </View>
      </View>
    </View>
    {waiverGate.WaiverModal}
    {familyModals}
    <WaitlistPreferenceModal
      visible={waitlistPrefOccurrenceId != null}
      preference={waitlistPreference}
      onChangePreference={setWaitlistPreference}
      isSaving={waitlistBusyId === waitlistPrefOccurrenceId}
      onCancel={() => setWaitlistPrefOccurrenceId(null)}
      onSave={saveWaitlistPreference}
    />
    <LeaveOccurrenceConfirmModal
      visible={!!leaveConfirmOccurrence}
      dateLabel={
        leaveConfirmOccurrence
          ? moment(leaveConfirmOccurrence.startDateString).format('MMM D')
          : ''
      }
      clubName={clubInfo?.name ?? ''}
      amountPaid={leaveConfirmOccurrence ? getRowCost(leaveConfirmOccurrence) : 0}
      facilityId={clubInfo?.id}
      startDateString={leaveConfirmOccurrence?.startDateString}
      isSubmitting={cancelBusyId === leaveConfirmOccurrence?.id}
      onClose={() => setLeaveConfirmOccurrence(null)}
      onConfirm={preview => {
        const occurrenceId = leaveConfirmOccurrence?.id;
        const paidAmount = leaveConfirmOccurrence ? getRowCost(leaveConfirmOccurrence) : 0;
        setLeaveConfirmOccurrence(null);
        if (occurrenceId) {
          handleCancelOccurrence(occurrenceId, paidAmount, preview);
        }
      }}
    />
    </>
  );
});

ProgramOccurrencePicker.displayName = 'ProgramOccurrencePicker';

export default React.memo(ProgramOccurrencePicker);

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: myColors.primary99,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginTop: normalize(8),
  },
  headerTitle: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  headerCounter: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  panel: {
    marginTop: normalize(4),
  },
  selectAllRow: {
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    paddingBottom: normalize(4),
  },
  listContent: {
    paddingBottom: normalize(8),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    gap: normalize(8),
    zIndex: 0,
  },
  checkboxWrap: {
    marginVertical: 0,
  },
  checkboxDisabled: {
    opacity: 0.4,
  },
  checkboxSpacer: {
    width: 20,
  },
  adminKebabWrap: {
    position: 'relative',
  },
  adminKebabBtn: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminKebabDots: {
    flexDirection: 'row',
    gap: normalize(3),
  },
  adminKebabDot: {
    width: normalize(4),
    height: normalize(4),
    borderRadius: normalize(2),
    backgroundColor: myColors.primary,
  },
  classificationBadge: {
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(3),
    borderRadius: normalize(20),
    backgroundColor: myColors.primary95,
  },
  classificationBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  weekGroupCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    marginBottom: normalize(10),
    overflow: 'hidden',
  },
  weekGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    padding: normalize(10),
  },
  weekGroupTitle: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  weekGroupSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  weekGroupBody: {
    paddingHorizontal: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  occurrenceWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  rowNoBorder: {
    borderBottomWidth: 0,
  },
  rowAlignTop: {
    alignItems: 'flex-start',
  },
  rowInfo: {
    flex: 1,
  },
  rowMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(6),
  },
  rowDateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowDate: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  cancelledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(6),
  },
  cancelledPill: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
  },
  cancelledPillTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.error40,
  },
  trackRefundsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.warning,
  },
  trackRefundsPillTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.warningDark,
  },
  rowCapacity: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  kebabBtn: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(4),
    padding: normalize(6),
    marginLeft: normalize(8),
  },
  checkInBtn: {
    marginTop: normalize(4),
    marginBottom: normalize(12),
    height: normalize(40),
  },
  rowPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  rowCost: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  rowCostOriginal: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    textDecorationLine: 'line-through',
  },
  rowCostDiscounted: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.success30,
  },
  discountBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.success30,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(5),
    borderRadius: normalize(20),
  },
  pillOpen: {
    backgroundColor: '#E7F6F1',
  },
  pillGray: {
    backgroundColor: myColors.neutral90,
  },
  pillOrange: {
    backgroundColor: '#FEF3E2',
  },
  pillBlue: {
    backgroundColor: '#E6F4FB',
  },
  pillGreen: {
    backgroundColor: '#E7F6F1',
  },
  pillOutline: {
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  pillTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
  },
  showMoreBtn: {
    alignItems: 'center',
    paddingVertical: normalize(12),
  },
  showMoreTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  totalsBlock: {
    paddingTop: normalize(8),
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: normalize(4),
  },
  totalsLabel: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  totalsValue: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  totalsLabelBold: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral,
  },
  totalsValueBold: {
    fontFamily: font[800],
    fontSize: normalize(15),
    color: myColors.neutral,
  },
  creditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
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
  creditBreakdown: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.primary,
    marginBottom: normalize(8),
  },
  cardSection: {
    marginBottom: normalize(12),
    gap: normalize(8),
  },
  instructorSectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(4),
  },
  instructorEmptyText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  paymentCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  paymentCardSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  addNewCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingTop: normalize(2),
  },
  addNewCardText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  paymentCardLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  paymentCardExpiry: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  cardConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(2),
  },
  cardConfirmText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.success40,
    flexShrink: 1,
  },
  useFormInsteadText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral30,
    textDecorationLine: 'underline',
  },
  matchLinkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: normalize(10),
  },
  matchLinkRowSelected: {
    backgroundColor: '#EDECFF',
    borderColor: myColors.primary,
  },
  matchRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(2),
  },
  matchRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: 100,
    backgroundColor: myColors.primary,
  },
});
