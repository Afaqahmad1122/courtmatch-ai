import moment from 'moment';
import homeStyles from './style';
import Button from '../../components/Button';
import ConfirmModal from '../../components/ConfirmModal';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Quantity from '../../components/Quantity';
import { myColors } from '../../constants/theme';
import CheckOut from '../../components/CheckOut';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import useTaxQuote from '../../hooks/useTaxQuote';
import { ScreenProp } from '../../navigation/types';
import ScrollLayout from '../../components/ScrollLayout';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import DateRangePill from '../../components/DateRangePill';
import WeeklyCalendar from '../../components/WeeklyCalendar';
import ReserveForPicker from '../../components/ReserveForPicker';
import FreeSessionCard, {
  FreeSessionNotice,
  FreeSessionStatus,
  formatFreeSessionMax,
} from '../../components/FreeSessionCard';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { GetResourcesRentalsType, memberResType } from '../../services/V1/response';
import { RentalsData } from '../../constants/data';
import {
  hourlyItemCost,
  parseRentalPriceTiers,
  rentalPriceRange,
  rentalTierLabels,
} from '../../utils/rentalPricing';
import { ChevronDownSvg, ClockLinearSvg, CloseSvg, ProgramCalendarSvg } from '../../assets/icons';
import { setReservationRentals } from '../../redux/actions/clubActions';
import {
  getTodayStartTimestamp,
  getDayOfWeek,
  generateCourtTime,
  itemSize,
} from '../../utils/functions';
import {
  FlatList,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { TimesItemType } from './ReserveCourt';
import {
  addReservationRentalAction,
  confirmUserCardAction,
  getCreditBalanceAction,
  getFacilityMembersSearchAction,
  getRentalFreeSessionStatusAction,
  getReservationRentalsAction,
  getResourcesRentalsAction,
  getUserCardsAction,
  initiateSplitPaymentAction,
  previewReservationEditAction,
  setupMemberCardAction,
  setupSelfCardAction,
  updateReservationCourtAction,
} from '../../services/V1/actions';
import PaymentMethodSelector from '../../components/PaymentMethodSelector';
import { isPlatformPaySupported, useStripe } from '@stripe/stripe-react-native';
import API from '../../services/V1/axios';
import Toast from 'react-native-toast-message';
import Spinner from '../../components/Spinner';
import Plus from '../../assets/icons/svg/Plus';

const viewSize = itemSize(3, 8, 32);

const ReserveRentalDetail = ({
  route,
}: {
  route: {
    params: {
      item: GetResourcesRentalsType;
      mitem?: any;
      refetch?: () => void;
    };
  };
}) => {
  const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();
  const { item, mitem, refetch } = route.params;
  const isEdit = !!mitem?.id;
  const editStart = useMemo(
    () => (isEdit && mitem?.startTime && moment(mitem.startTime).isValid() ? moment(mitem.startTime) : null),
    [isEdit, mitem?.startTime],
  );
  const editEnd = useMemo(
    () => (isEdit && mitem?.endTime && moment(mitem.endTime).isValid() ? moment(mitem.endTime) : null),
    [isEdit, mitem?.endTime],
  );
  const isMultiDayEdit =
    !!editStart &&
    !!editEnd &&
    editEnd.clone().startOf('day').diff(editStart.clone().startOf('day'), 'days') >= 1;
  const [paymentType, setPaymentType] = useState(2);
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { userInfo, userMemberships, userClubs } = useAppSelector(
    state => state.userReducer,
  );
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const club = userClubs.find(x => x.facilityId == clubInfo?.id);

  const { canManageReservation } = useFacilityPermission();
  const showReserveFor = canManageReservation;
  const [reserveFor, setReserveFor] = useState<memberResType | null>(null);

  async function loadMembers(query: any, signal: AbortSignal) {
    const facilityMember = await getFacilityMembersSearchAction({
      clubId: clubInfo?.id,
      query,
      signal,
    });
    if (facilityMember?.config) {
      const userInfoMap: Record<number, any> = {};
      (facilityMember.config.userInfo ?? []).forEach((u: any) => {
        userInfoMap[u.id] = u;
      });
      return (facilityMember.data ?? [])
        .filter((x: any) => (x.userId ?? x.id) !== userInfo?.userId)
        .map((x: any) => {
          const uid = x.userId ?? x.id;
          const display = userInfoMap[uid] ?? {};
          return { ...display, ...x, id: uid };
        });
    }
    return [];
  }

  const paymentModelId = clubInfo?.paymentModelId ?? 0;
  const allowNonMemberBypass = paymentModelId === 2 && !!(clubInfo?.allowNonMember);
  const allowClubCredit = paymentModelId !== 1 && clubInfo?.allowClubCredit !== false;

  const membershipInfoRaw =
    userMemberships?.find(
      (x: { membership: { facilityMembership: { facilityId: number }; endTime?: number } }) =>
        x.membership.facilityMembership.facilityId == clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
        (x: { membership: { facilityMembership: { facilityId: number } } }) =>
          x.membership.facilityMembership.facilityId == clubInfo?.id,
      )?.membership?.facilityMembership
      : null;
  const membershipInfo = paymentModelId !== 3 ? membershipInfoRaw : null;

  useEffect(() => {
    (async function () {
      console.log('apple pay', await isPlatformPaySupported());
    })();
  }, [isPlatformPaySupported]);

  useEffect(() => {
    setPaymentType(paymentModelId === 1 ? 3 : 2);
  }, [paymentModelId]);

  useEffect(() => {
    if (!allowClubCredit || !clubInfo?.id) return;
    setIsCreditLoading(true);
    getCreditBalanceAction(clubInfo.id)
      .then(b => setCreditBalance(b))
      .finally(() => setIsCreditLoading(false));
  }, [clubInfo?.id, allowClubCredit]);

  useEffect(() => {
    if (paymentType !== 2) setUseCredit(false);
  }, [paymentType]);

  const fetchPaymentSheetParams = async () => {
    console.log(totalPrice.toFixed(2));

    const response = await API.post(
      `/payment/stripe/payment-sheet`,
      {
        amount: Math.round(totalPrice * 100),
        currency: 'usd',
      },
      {
        'Content-Type': 'application/json',
      },
    );
    const { sessionId, paymentIntent, ephemeralKey, customer } =
      await response?.data;

    return {
      sessionId,
      paymentIntent,
      ephemeralKey,
      customer,
    };
  };

  const setup = async (
    customer: string | null,
    ephemeralKey: string | null,
    paymentIntent: string,
  ) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      ...(customer ? {customerId: customer} : {}),
      returnURL: 'courtmatch://payment',
      ...(ephemeralKey ? {customerEphemeralKeySecret: ephemeralKey} : {}),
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

  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const cardMemberId = reserveFor ? Number(reserveFor.id) : userInfo?.userId;
  const isSelfCard = !reserveFor;

  const cardsRequestId = useRef(0);

  const fetchSavedCards = () => {
    if (!cardMemberId) return;
    const requestId = ++cardsRequestId.current;
    setIsLoadingCards(true);
    getUserCardsAction(cardMemberId)
      .then(data => {
        if (requestId !== cardsRequestId.current) return;
        const list = data?.data ?? data;
        setSavedCards(Array.isArray(list) ? list : []);
      })
      .finally(() => {
        if (requestId === cardsRequestId.current) setIsLoadingCards(false);
      });
  };

  useEffect(() => {
    setSelectedCard(null);
    if (paymentType === 2 && cardMemberId) {
      fetchSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentType, cardMemberId]);

  const addingCardRef = useRef(false);

  const handleAddCard = async () => {
    if (!cardMemberId || addingCardRef.current) return;
    addingCardRef.current = true;
    setIsAddingCard(true);
    try {
      const setupData = isSelfCard
        ? await setupSelfCardAction()
        : await setupMemberCardAction(cardMemberId);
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
      const paymentMethodId =
        setupIntent?.paymentMethodId ?? (setupIntent as any)?.paymentMethod?.id;
      if (!paymentMethodId) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }
      const confirmResult = await confirmUserCardAction(cardMemberId, {
        customerId,
        paymentMethodId,
      });
      if (!confirmResult) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }
      fetchSavedCards();
    } finally {
      addingCardRef.current = false;
      setIsAddingCard(false);
    }
  };

  const [cvv, setCvv] = useState('');
  const [count, setCount] = useState(
    isEdit ? Number(mitem?.count) || 1 : item.capacity > 0 ? 1 : 0,
  );
  // route.params.item.capacity can be stale by the time this screen opens
  // (e.g. after cancelling a rental elsewhere) - refresh it on mount so the
  // quantity stepper and "Available" count reflect the live value.
  const [liveCapacity, setLiveCapacity] = useState<number>(item.capacity);
  const [isDate, setIsDate] = useState(true);
  const [cardDate, setCardDate] = useState('');
  const [isSubmit, setIsSubmit] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [nameOnCourt, setNameOnCourt] = useState('');
  const [isCheckout, setIsCheckout] = useState(true);
  const [endDate, setEndDate] = useState<string | null>(
    editEnd ? editEnd.format('YYYY-MM-DD') : null,
  );
  const [numberOfDays, setNumberOfDays] = useState<number>(0);
  const [startDate, setStartDate] = useState<string | null>(
    editStart ? editStart.format('YYYY-MM-DD') : null,
  );

  // Hourly vs daily reservation (when rental has both cost and costPerDay)
  const [reservationType, setReservationType] = useState<'hourly' | 'daily'>(
    item?.costPerDay && item?.cost ? (isMultiDayEdit ? 'daily' : 'hourly') : 'daily',
  );
  const isHourlyMode =
    (!item?.costPerDay && item?.cost) ||
    (item?.costPerDay && item?.cost && reservationType === 'hourly');
  const isDailyMode =
    (item?.costPerDay && (!item?.cost || reservationType === 'daily')) ||
    (!item?.cost && !item?.costPerDay);
  const [hourlyDate, setHourlyDate] = useState<string>(
    (editStart ?? moment()).format('YYYY-MM-DD'),
  );
  const [currentDate, setCurrentDate] = useState<string>(hourlyDate);
  const [selectedSlots, setSelectedSlots] = useState<TimesItemType[]>([]);
  const fromTime = selectedSlots[0]?.from ?? null;
  const toTime = selectedSlots[selectedSlots.length - 1]?.to ?? null;
  const [dailyStartTime, setDailyStartTime] = useState<string | null>(null);
  
  const [dayBookings, setDayBookings] = useState<{ startTime: number; endTime: number; count: number }[]>([]);

  useEffect(() => {
    if (!clubInfo?.id) return;
    getResourcesRentalsAction({ clubId: clubInfo.id }).then(res => {
      const fresh = res?.data?.find((r: any) => r.id === item.id);
      if (fresh?.capacity != null) setLiveCapacity(fresh.capacity);
    });
  }, [clubInfo?.id, item.id]);

  useEffect(() => {
    setCount(prev => Math.min(prev, liveCapacity));
  }, [liveCapacity]);

  const freeEligible =
    !isEdit && !!isHourlyMode && Number(item?.freeSessionsEnabled) === 1;
  const [useFreeSession, setUseFreeSession] = useState(false);
  const [freeStatus, setFreeStatus] = useState<FreeSessionStatus | null>(null);
  const freeActive =
    freeEligible && useFreeSession && !!freeStatus?.enabled && Number(freeStatus?.remaining) > 0;

  useEffect(() => {
    if (!freeEligible || !clubInfo?.id || !hourlyDate) {
      setFreeStatus(null);
      return;
    }
    let cancelled = false;
    getRentalFreeSessionStatusAction({
      clubId: clubInfo.id,
      resourceId: item.id,
      date: hourlyDate,
      userId: reserveFor ? Number(reserveFor.id) : undefined,
    }).then(res => {
      if (!cancelled) setFreeStatus(res ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [clubInfo?.id, item.id, hourlyDate, reserveFor?.id, freeEligible]);

  const freeBlockedWindows = useMemo(() => {
    if (!freeActive || !freeStatus) return [];
    const gap = freeStatus.backToBack ? 0 : Number(freeStatus.incrementMinutes) || 0;
    return freeStatus.sessions.map(sess => ({
      start: moment(sess.startTime, 'YYYY-MM-DD HH:mm').subtract(gap, 'minutes'),
      end: moment(sess.endTime, 'YYYY-MM-DD HH:mm').add(gap, 'minutes'),
    }));
  }, [freeActive, freeStatus]);

  useEffect(() => {
    if (!clubInfo?.id || !isHourlyMode || !hourlyDate) return;
    let cancelled = false;
    const dayStart = moment(hourlyDate, 'YYYY-MM-DD').startOf('day');
    const dayEnd = moment(hourlyDate, 'YYYY-MM-DD').endOf('day');
    getReservationRentalsAction({
      clubId: clubInfo.id,
      timestamp: dayStart.unix(),
      endTimestamp: dayEnd.unix(),
    }).then(res => {
      if (cancelled || !res?.data) return;
      setDayBookings(
        res.data
          .filter((r: any) => r.resourceId === item.id && r.status > 0 && r.id !== mitem?.id)
          .map((r: any) => ({ startTime: r.startTime, endTime: r.endTime, count: r.count })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [clubInfo?.id, item.id, hourlyDate, isHourlyMode]);

  const bookedCountForSlot = (from: string, to: string) => {
    const slotStart = moment(`${hourlyDate} ${from}`, 'YYYY-MM-DD HH:mm');
    const slotEnd = moment(`${hourlyDate} ${to}`, 'YYYY-MM-DD HH:mm');
    return dayBookings.reduce((sum, b) => {
      const bStart = moment(b.startTime);
      const bEnd = moment(b.endTime);
      return bStart.isBefore(slotEnd) && bEnd.isAfter(slotStart) ? sum + (b.count || 0) : sum;
    }, 0);
  };

  const selectionRemainingCapacity = useMemo(() => {
    if (!isHourlyMode || selectedSlots.length === 0) return liveCapacity;
    return Math.min(
      ...selectedSlots.map(s => liveCapacity - bookedCountForSlot(s.from, s.to)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHourlyMode, selectedSlots, liveCapacity, dayBookings, hourlyDate]);

  useEffect(() => {
    setCount(prev => Math.min(prev, Math.max(selectionRemainingCapacity, 0)));
  }, [selectionRemainingCapacity]);

  const timeFormat = clubInfo?.timeFormat ?? 24;
  const workHours = clubInfo?.workHours?.[0] ?? {};

  const hourlySlots = useMemo((): TimesItemType[] => {
    if (!isHourlyMode) return [];
    const day = getDayOfWeek(hourlyDate).toLowerCase();
    const { formattedTimes } = generateCourtTime(day, workHours, timeFormat);
    const isToday = moment().isSame(moment(hourlyDate), 'day');
    const now = moment();
    return formattedTimes.map((ft, index) => {
      const spare = liveCapacity - bookedCountForSlot(ft.from, ft.to);
      let blocked = false;
      if (freeBlockedWindows.length) {
        const slotStart = moment(`${hourlyDate} ${ft.from}`, 'YYYY-MM-DD HH:mm');
        const slotEnd = moment(`${hourlyDate} ${ft.to}`, 'YYYY-MM-DD HH:mm');
        blocked = freeBlockedWindows.some(w => slotStart.isBefore(w.end) && slotEnd.isAfter(w.start));
      }
      return {
        id: index + 1,
        from: ft.from,
        to: ft.to,
        time: ft.time,
        reserved: spare <= 0,
        available: (!isToday || now.isBefore(moment(ft.to, 'HH:mm'))) && spare > 0 && !blocked,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hourlyDate, workHours, timeFormat, isHourlyMode, liveCapacity, dayBookings, freeBlockedWindows]);

  useEffect(() => {
    setSelectedSlots([]);
  }, [hourlyDate, reservationType]);

  useEffect(() => {
    setDailyStartTime(null);
  }, [startDate, reservationType]);

  const editPrefilled = useRef(false);
  useEffect(() => {
    if (!editStart || !editEnd || editPrefilled.current) return;
    if (isHourlyMode) {
      if (!hourlySlots.length) return;
      editPrefilled.current = true;
      setSelectedSlots(
        hourlySlots.filter(slot => {
          const slotStart = moment(`${hourlyDate} ${slot.from}`, 'YYYY-MM-DD HH:mm');
          return !slotStart.isBefore(editStart, 'minute') && slotStart.isBefore(editEnd);
        }),
      );
    } else if (isDailyMode) {
      editPrefilled.current = true;
      setDailyStartTime(editStart.format('HH:mm'));
    }
  }, [editStart, editEnd, isHourlyMode, isDailyMode, hourlySlots, hourlyDate]);

  // Other members' active bookings of this item overlapping [startDate, endDate]
  // - used to check availability across the whole requested rental period.
  const [periodBookings, setPeriodBookings] = useState<{ startTime: number; endTime: number; count: number }[]>([]);

  useEffect(() => {
    if (!clubInfo?.id || !isDailyMode || !startDate || !endDate) return;
    let cancelled = false;
    const rangeStart = moment(startDate, 'YYYY-MM-DD').startOf('day');
    const rangeEnd = moment(endDate, 'YYYY-MM-DD').endOf('day');
    getReservationRentalsAction({
      clubId: clubInfo.id,
      timestamp: rangeStart.unix(),
      endTimestamp: rangeEnd.unix(),
    }).then(res => {
      if (cancelled || !res?.data) return;
      setPeriodBookings(
        res.data
          .filter((r: any) => r.resourceId === item.id && r.status > 0 && r.id !== mitem?.id)
          .map((r: any) => ({ startTime: r.startTime, endTime: r.endTime, count: r.count })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [clubInfo?.id, item.id, startDate, endDate, isDailyMode]);

  // A booking "blocks" a requested start time if it overlaps the requested
  // [start, endDate 23:59:59] period and there isn't enough spare capacity
  // for it plus the requested quantity.
  const dailyBlockersForStart = (startTimeStr: string) => {
    if (!startDate || !endDate) return [];
    const start = moment(`${startDate} ${startTimeStr}`, 'YYYY-MM-DD HH:mm');
    const end = moment(endDate, 'YYYY-MM-DD').endOf('day');
    return periodBookings.filter(
      b =>
        moment(b.startTime).isBefore(end) &&
        moment(b.endTime).isAfter(start) &&
        b.count + count > liveCapacity,
    );
  };

  const dailyStartSlots = useMemo((): TimesItemType[] => {
    if (!isDailyMode || !startDate) return [];
    const day = getDayOfWeek(startDate).toLowerCase();
    const { formattedTimes } = generateCourtTime(day, workHours, timeFormat);
    return formattedTimes.map((ft, index) => ({
      id: index + 1,
      from: ft.from,
      to: ft.to,
      time: ft.time,
      reserved: false,
      available:
        (!moment().isSame(moment(startDate), 'day') ||
          moment().isBefore(moment(ft.from, 'HH:mm'))) &&
        dailyBlockersForStart(ft.from).length === 0,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDailyMode, startDate, endDate, workHours, timeFormat, periodBookings, count, liveCapacity]);

  // Conflict info for the currently-selected start time, with a suggested
  // next-available start (right after the blocking reservation ends).
  const dailyConflict = useMemo(() => {
    if (!isDailyMode || !startDate || !endDate || !dailyStartTime) return null;
    const blockers = dailyBlockersForStart(dailyStartTime);
    if (blockers.length === 0) return null;
    const latestBlocker = blockers.reduce((a, b) =>
      moment(a.endTime).isAfter(b.endTime) ? a : b,
    );
    return { suggestedStart: moment(latestBlocker.endTime) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDailyMode, startDate, endDate, dailyStartTime, periodBookings, count, liveCapacity]);

  const applySuggestedStartTime = () => {
    if (!dailyConflict) return;
    const { suggestedStart } = dailyConflict;
    if (suggestedStart.format('YYYY-MM-DD') === startDate) {
      setDailyStartTime(suggestedStart.format('HH:mm'));
    }
  };

  const renderDailyStartSlot: ListRenderItem<TimesItemType> = ({ item: slot }) => {
    const isSelected = dailyStartTime === slot.from;
    return (
      <Pressable
        disabled={!slot.available}
        onPress={() => setDailyStartTime(slot.from)}
        style={[
          styles.timeBox,
          {
            width: timeFormat === 24 ? viewSize : '49%',
            borderColor: slot.available ? myColors.neutral95 : myColors.gray60,
            backgroundColor: isSelected
              ? myColors.primary60
              : slot.available
                ? myColors.gray10
                : myColors.gray60,
          },
        ]}>
        <Text
          style={[
            styles.timeTxt,
            {
              color: isSelected
                ? myColors.white
                : slot.available
                  ? myColors.neutral
                  : '#9a9a9a',
            },
          ]}>
          {slot.time}
        </Text>
      </Pressable>
    );
  };

  // Each slot is a 30-minute block; hours -> "HH:mm" to match the web toast
  // (e.g. maxReservation 4 -> "04:00").
  const formatMaxReservationTime = (hours: number) => {
    const totalMinutes = Math.round(hours * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const handleSelectSlot = (slot: TimesItemType) => {
    const index = selectedSlots.findIndex(s => s.from === slot.from);
    if (index >= 0) {
      setSelectedSlots(selectedSlots.slice(0, index));
      return;
    }
    const last = selectedSlots[selectedSlots.length - 1];
    const canExtend = selectedSlots.length === 0 || last?.to === slot.from;
    if (!canExtend) return;

    const nextDurationHours = (selectedSlots.length + 1) * 0.5;
    if (freeActive && Number(freeStatus?.maxMinutes) > 0 && nextDurationHours * 60 > Number(freeStatus?.maxMinutes)) {
      Toast.show({
        type: 'error',
        text2: t('free_session_max_error', {
          time: formatFreeSessionMax(Number(freeStatus?.maxMinutes)),
        }),
      });
      return;
    }
    if (item?.maxReservation && nextDurationHours > item.maxReservation) {
      Toast.show({
        type: 'error',
        text2: t('max_reservation_time_error', {
          time: formatMaxReservationTime(item.maxReservation),
        }),
      });
      return;
    }

    setSelectedSlots([...selectedSlots, slot]);
  };

  const renderSlotItem: ListRenderItem<TimesItemType> = ({ item: slot }) => {
    const selectedIndex = selectedSlots.findIndex(s => s.from === slot.from);
    const isSelected = selectedIndex >= 0;
    if (Number(item?.freeSessionsEnabled) === 1) {
      const isFirst = selectedIndex === 0;
      const isLast = selectedIndex === selectedSlots.length - 1;
      const isEdge = isFirst || isLast;
      const isBooked = !slot.available && slot.reserved;
      const pill = normalize(50);
      return (
        <Pressable
          disabled={!slot.available}
          onPress={() => handleSelectSlot(slot)}
          style={[
            styles.timeBox,
            {
              width: timeFormat === 24 ? viewSize : '49%',
              borderColor: isSelected
                ? isEdge
                  ? myColors.primary60
                  : myColors.primary99
                : isBooked
                  ? myColors.error80
                  : myColors.neutral95,
              backgroundColor: isSelected
                ? isEdge
                  ? myColors.primary60
                  : myColors.primary99
                : isBooked
                  ? myColors.error95
                  : myColors.gray10,
            },
            isSelected && {
              borderTopLeftRadius: isFirst ? pill : normalize(4),
              borderBottomLeftRadius: isFirst ? pill : normalize(4),
              borderTopRightRadius: isLast ? pill : normalize(4),
              borderBottomRightRadius: isLast ? pill : normalize(4),
            },
          ]}>
          <Text
            style={[
              styles.timeTxt,
              {
                color: isSelected
                  ? isEdge
                    ? myColors.white
                    : myColors.primary
                  : isBooked
                    ? myColors.error40
                    : slot.available
                      ? myColors.neutral30
                      : myColors.neutral70,
              },
              isSelected && { fontFamily: font[500] },
            ]}>
            {slot.time}
          </Text>
        </Pressable>
      );
    }
    return (
      <Pressable
        disabled={!slot.available}
        onPress={() => handleSelectSlot(slot)}
        style={[
          styles.timeBox,
          {
            width: timeFormat === 24 ? viewSize : '49%',
            borderColor: slot.available ? myColors.neutral95 : myColors.gray60,
            backgroundColor: isSelected
              ? myColors.primary60
              : slot.available
                ? myColors.gray10
                : myColors.gray60,
          },
        ]}>
        <Text
          style={[
            styles.timeTxt,
            {
              color: isSelected
                ? myColors.white
                : slot.available
                  ? myColors.neutral
                  : '#9a9a9a',
            },
          ]}>
          {slot.time}
        </Text>
      </Pressable>
    );
  };

  const totalHoursForHourly = useMemo(() => {
    if (!fromTime || !toTime || !hourlyDate) return 0;
    const start = moment(`${hourlyDate} ${fromTime}`, 'YYYY-MM-DD HH:mm');
    let end = moment(`${hourlyDate} ${toTime}`, 'YYYY-MM-DD HH:mm');
    if (end.isSameOrBefore(start)) end = end.add(1, 'day');
    return moment.duration(end.diff(start)).asHours();
  }, [hourlyDate, fromTime, toTime]);

  const baseTotalPrice = useMemo(() => {
    if (freeActive) return 0;
    const costPerDayNum = parseFloat(item?.costPerDay || '0') || 0;

    if (isHourlyMode) {
      return hourlyItemCost(item, totalHoursForHourly) * count;
    }
    if (isDailyMode && startDate && endDate && numberOfDays > 0) {
      const totalHoursValue = numberOfDays * 24;
      if (totalHoursValue >= 24 && costPerDayNum > 0) {
        const days = Math.floor(totalHoursValue / 24);
        const remainingHours = totalHoursValue % 24;
        const dayCost = costPerDayNum * days * count;
        const hourCost =
          remainingHours > 0 ? hourlyItemCost(item, remainingHours) * count : 0;
        return dayCost + hourCost;
      }
      return hourlyItemCost(item, totalHoursValue) * count;
    }
    return 0;
  }, [
    item,
    isHourlyMode,
    isDailyMode,
    totalHoursForHourly,
    count,
    startDate,
    endDate,
    numberOfDays,
    freeActive,
  ]);

  const discountFactor = membershipInfo
    ? (100 - (membershipInfo?.discountRental ?? 0)) / 100
    : 1;

  const totalPrice = baseTotalPrice * discountFactor;
  const discountAmount = baseTotalPrice - totalPrice;

  const {taxAmount, included: taxIncluded} = useTaxQuote(
    clubInfo?.id,
    freeActive || paymentType === 5
      ? []
      : [{category: 'rentals', amount: totalPrice}],
  );
  const payableTotal = totalPrice + (taxIncluded ? 0 : taxAmount);

  const subtotalQuantity = `x${count}`;
  const subtotalDuration = isHourlyMode
    ? `${totalHoursForHourly}h`
    : isDailyMode
      ? `${numberOfDays}d`
      : undefined;

  const priceTiers = useMemo(() => parseRentalPriceTiers(item?.priceTiers), [item?.priceTiers]);
  const pricingRows = useMemo(() => {
    if (!priceTiers.length) return [];
    const labels = rentalTierLabels(priceTiers, t);
    const lastMax = priceTiers[priceTiers.length - 1].maxHours;
    const hourly = parseFloat(item?.cost);
    return [
      ...priceTiers.map((x, i) => ({ label: labels[i], price: x.price, suffix: '' })),
      ...(hourly > 0
        ? [{ label: t('rental_over_hours', { hours: lastMax }), price: hourly, suffix: t('rental_per_hour_suffix') }]
        : []),
      ...(item?.costPerDay
        ? [{ label: t('rental_per_day'), price: parseFloat(item.costPerDay), suffix: '' }]
        : []),
    ];
  }, [priceTiers, item?.cost, item?.costPerDay, t]);

  const refreshRentals = async () => {
    const res = await getReservationRentalsAction({
      clubId: clubInfo?.id!,
      userId: userInfo?.userId!,
      timestamp: moment(getTodayStartTimestamp()).unix(),
    });
    if (res.data) {
      setReservationRentals(res.data);
      (navigation.navigate as any)('MyTabs', {
        screen: 'Home',
        params: { initialTab: 'rentals' },
      });
    }
  };

 
  const revalidateAvailability = async (): Promise<boolean> => {
    if (!clubInfo?.id) return true;

    const freshRes = await getResourcesRentalsAction({ clubId: clubInfo.id });
    const freshItem = freshRes?.data?.find((r: any) => r.id === item.id);
    if (!freshItem || freshItem.status !== 1) {
      Toast.show({ type: 'error', text2: t('reservation_conflict_error') });
      return false;
    }
    const freshCapacity = freshItem.capacity ?? liveCapacity;
    if (freshCapacity !== liveCapacity) setLiveCapacity(freshCapacity);
    if (count > freshCapacity) {
      Toast.show({ type: 'error', text2: t('reservation_conflict_error') });
      return false;
    }

    if (isHourlyMode) {
      if (!hourlyDate || selectedSlots.length === 0) return true;
      const dayStart = moment(hourlyDate, 'YYYY-MM-DD').startOf('day');
      const dayEnd = moment(hourlyDate, 'YYYY-MM-DD').endOf('day');
      const res = await getReservationRentalsAction({
        clubId: clubInfo.id,
        timestamp: dayStart.unix(),
        endTimestamp: dayEnd.unix(),
      });
      const fresh = (res?.data ?? [])
        .filter((r: any) => r.resourceId === item.id && r.status > 0 && r.id !== mitem?.id)
        .map((r: any) => ({ startTime: r.startTime, endTime: r.endTime, count: r.count }));
      setDayBookings(fresh);
      const stillAvailable = selectedSlots.every(s => {
        const slotStart = moment(`${hourlyDate} ${s.from}`, 'YYYY-MM-DD HH:mm');
        const slotEnd = moment(`${hourlyDate} ${s.to}`, 'YYYY-MM-DD HH:mm');
        const booked = fresh.reduce((sum, b) => {
          const bStart = moment(b.startTime);
          const bEnd = moment(b.endTime);
          return bStart.isBefore(slotEnd) && bEnd.isAfter(slotStart) ? sum + (b.count || 0) : sum;
        }, 0);
        return freshCapacity - booked >= count;
      });
      if (!stillAvailable) {
        Toast.show({ type: 'error', text2: t('reservation_conflict_error') });
        return false;
      }
      return true;
    }

    if (isDailyMode) {
      if (!startDate || !endDate || !dailyStartTime) return true;
      const rangeStart = moment(startDate, 'YYYY-MM-DD').startOf('day');
      const rangeEnd = moment(endDate, 'YYYY-MM-DD').endOf('day');
      const res = await getReservationRentalsAction({
        clubId: clubInfo.id,
        timestamp: rangeStart.unix(),
        endTimestamp: rangeEnd.unix(),
      });
      const fresh = (res?.data ?? [])
        .filter((r: any) => r.resourceId === item.id && r.status > 0 && r.id !== mitem?.id)
        .map((r: any) => ({ startTime: r.startTime, endTime: r.endTime, count: r.count }));
      setPeriodBookings(fresh);
      const start = moment(`${startDate} ${dailyStartTime}`, 'YYYY-MM-DD HH:mm');
      const end = moment(endDate, 'YYYY-MM-DD').endOf('day');
      const conflict = fresh.some(
        b =>
          moment(b.startTime).isBefore(end) &&
          moment(b.endTime).isAfter(start) &&
          b.count + count > freshCapacity,
      );
      if (conflict) {
        Toast.show({ type: 'error', text2: t('reservation_conflict_error') });
        return false;
      }
      return true;
    }

    return true;
  };

  const onSubmit = async (payment: number) => {
    setIsSubmit(true);

    if (payment === 2 && totalPrice > 0 && totalPrice < 0.5) {
      setIsSubmit(false);
      return;
    }

    if (count <= 0) {
      setIsSubmit(false);
      return;
    }

    const isStillAvailable = await revalidateAvailability();
    if (!isStillAvailable) {
      setIsSubmit(false);
      return;
    }

    let startDateTime: string;
    let endDateTime: string;

    if (isHourlyMode) {
      if (!fromTime || !toTime || !hourlyDate) {
        Toast.show({ text1: t('select_from_to_time'), type: 'error' });
        setIsSubmit(false);
        return;
      }
      const start = moment(`${hourlyDate} ${fromTime}`, 'YYYY-MM-DD HH:mm');
      let end = moment(`${hourlyDate} ${toTime}`, 'YYYY-MM-DD HH:mm');
      if (end.isSameOrBefore(start)) end = end.add(1, 'day');
      startDateTime = start.format('YYYY-MM-DD HH:mm');
      endDateTime = end.format('YYYY-MM-DD HH:mm');
    } else {
      if (!startDate || !endDate || numberOfDays <= 0 || !dailyStartTime) {
        setIsSubmit(false);
        return;
      }
      startDateTime = moment(`${startDate} ${dailyStartTime}`, 'YYYY-MM-DD HH:mm').format(
        'YYYY-MM-DD HH:mm:ss',
      );
      endDateTime = moment(endDate).format('YYYY-MM-DD 23:59:59');
    }

    const isSplitPayment = !freeActive && payment === 2 && useCredit && creditBalance > 0;
    const useSavedCard = !freeActive && payment === 2 && !isSplitPayment && !!selectedCard;
    const body = {
      app: !freeActive && payment === 2 && !isSplitPayment && !useSavedCard,
      type: freeActive ? 5 : totalPrice <= 0 ? 1 : payment,
      description: '',
      userId: reserveFor ? Number(reserveFor.id) : userInfo.userId,
      endTime: endDateTime,
      startTime: startDateTime,
      clubId: clubInfo?.id!,
      resourceId: item.id,
      status: 1,
      count,
      sessionId: null,
      amount: totalPrice.toFixed(2),
      ...(freeActive ? { useFreeSession: true } : {}),
      ...(useSavedCard
        ? {
          stripeCustomerId: selectedCard.stripeCustomerId,
          stripePaymentMethodId: selectedCard.stripePaymentMethodId,
        }
        : {}),
    };

    try {
      const res = await addReservationRentalAction(clubInfo?.id, body);

      if (res) {
        if (totalPrice <= 0 || payment !== 2) {
          // Path A: free / membership
          await refreshRentals();
        } else if (isSplitPayment) {
          // Path C: credit + optional Stripe for remainder
          const creditToApply = Math.min(creditBalance, payableTotal);
          const splitPayload = {
            reservationId: res.id ?? res.data?.id,
            creditAmount: creditToApply,
            app: totalPrice > 0,
          };
          if (__DEV__) {
            console.log('[RentalSplitPayment] request', {
              ...splitPayload,
              creditBalance,
              totalPrice,
            });
          }
          const splitRes = await initiateSplitPaymentAction(splitPayload);
          if (__DEV__) {
            console.log('[RentalSplitPayment] response', splitRes);
          }
          if (splitRes.fullyPaidByCredit) {
            await refreshRentals();
          } else if (splitRes.paymentIntent) {
            await setup(null, null, splitRes.paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
            } else {
              await refreshRentals();
            }
          }
        } else if (res?.cardPaid) {
          // Saved card: backend already charged off-session, no Stripe UI needed.
          await refreshRentals();
        } else {
          // Path B: full Stripe
          await setup(res?.customer, res?.ephemeralKey, res?.paymentIntent);
          const { error } = await presentPaymentSheet();
          if (error) {
            Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
          } else {
            await refreshRentals();
          }
        }
      }
    } catch (e: any) {
      const raw =
        e?.response?.data?.message ?? e?.message ?? e?.error ?? (typeof e === 'string' ? e : null);
      const message = (Array.isArray(raw) ? raw.join(', ') : raw) ?? '';
      const statusCode = e?.response?.status ?? e?.statusCode ?? e?.status;
      const isConflict =
        statusCode === 409 ||
        /conflict|overlap|already\s*(booked|reserved)/i.test(message);
      Toast.show({
        type: 'error',
        text2: isConflict
          ? t('reservation_conflict_error')
          : message || t('payment_failed') || 'Payment failed',
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const editRange = useMemo(() => {
    if (!isEdit) return null;
    if (isHourlyMode) {
      if (!fromTime || !toTime || !hourlyDate) return null;
      const start = moment(`${hourlyDate} ${fromTime}`, 'YYYY-MM-DD HH:mm');
      let end = moment(`${hourlyDate} ${toTime}`, 'YYYY-MM-DD HH:mm');
      if (end.isSameOrBefore(start)) end = end.add(1, 'day');
      return {
        startTime: start.format('YYYY-MM-DD HH:mm'),
        endTime: end.format('YYYY-MM-DD HH:mm'),
      };
    }
    if (!startDate || !endDate || numberOfDays <= 0 || !dailyStartTime) return null;
    return {
      startTime: moment(`${startDate} ${dailyStartTime}`, 'YYYY-MM-DD HH:mm').format(
        'YYYY-MM-DD HH:mm:ss',
      ),
      endTime: moment(endDate).format('YYYY-MM-DD 23:59:59'),
    };
  }, [isEdit, isHourlyMode, fromTime, toTime, hourlyDate, startDate, endDate, numberOfDays, dailyStartTime]);

  const hasEditChanges =
    !!editRange &&
    (!moment(editRange.startTime).isSame(editStart, 'minute') ||
      !moment(editRange.endTime).isSame(editEnd, 'minute') ||
      count !== (Number(mitem?.count) || 1));

  const [editConfirm, setEditConfirm] = useState<{
    message: string;
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  const confirmEditChange = (delta: number) =>
    new Promise<boolean>(resolve => {
      setEditConfirm({
        message:
          delta < -0.01
            ? t('rental_edit_refund_confirm', { amount: Math.abs(delta).toFixed(2) })
            : t('rental_edit_no_price_change'),
        resolve,
      });
    });

  const settleEditConfirm = (confirmed: boolean) => {
    editConfirm?.resolve(confirmed);
    setEditConfirm(null);
  };

  const editInFlight = useRef(false);
  const onEditSubmit = async () => {
    if (editInFlight.current || isSubmit || !editRange || !hasEditChanges || count <= 0 || !clubInfo?.id) return;
    editInFlight.current = true;
    setIsSubmit(true);
    try {
      if (!(await revalidateAvailability())) return;

      const preview = await previewReservationEditAction(clubInfo.id, mitem.id, {
        ...editRange,
        count,
      });
      const delta = Number(preview?.delta ?? 0);
      let sessionId: string | undefined;

      if (delta > 0.01) {
        if (!preview?.paymentIntent) {
          Toast.show({ type: 'error', text2: t('payment_failed') });
          return;
        }
        await setup(null, null, preview.paymentIntent);
        const { error } = await presentPaymentSheet();
        if (error) {
          if (error.code !== 'Canceled') {
            Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
          }
          return;
        }
        sessionId = preview.sessionId ?? String(preview.paymentIntent).split('_secret_')[0];
      } else if (!(await confirmEditChange(delta))) {
        return;
      }

      const res = await updateReservationCourtAction(clubInfo.id, {
        id: mitem.id,
        ...editRange,
        count,
        ...(sessionId ? { sessionId } : {}),
      } as any);
      if (!res) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }
      Toast.show({
        type: 'success',
        text2:
          delta < -0.01
            ? t('rental_updated_refund', { amount: Math.abs(delta).toFixed(2) })
            : t('rental_updated'),
      });
      refetch?.();
      navigation.goBack();
    } catch (e: any) {
      const raw =
        e?.response?.data?.message ?? e?.message ?? e?.error ?? (typeof e === 'string' ? e : null);
      const message = (Array.isArray(raw) ? raw.join(', ') : raw) ?? '';
      const statusCode = e?.response?.status ?? e?.statusCode ?? e?.status;
      const isConflict =
        statusCode === 409 || /conflict|overlap|already\s*(booked|reserved)/i.test(message);
      Toast.show({
        type: 'error',
        text2: isConflict ? t('reservation_conflict_error') : message || t('payment_failed'),
      });
    } finally {
      editInFlight.current = false;
      setIsSubmit(false);
    }
  };

  useEffect(() => {
    if (startDate && endDate) {
      const start = moment(startDate, 'YYYY-MM-DD');
      const end = moment(endDate, 'YYYY-MM-DD');
      const daysDiff = end.diff(start, 'days');
      setNumberOfDays(daysDiff + 1);
    }
  }, [startDate, endDate]);

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View
        style={[
          styles.header,
          { flexDirection: langStyle.flexDirection },
        ]}>
        {(item?.cost || item?.costPerDay) && (
          <View
            style={[
              styles.rentalCostRow,
              { flexDirection: langStyle.flexDirection, flex: 1 },
            ]}>
            <View style={styles.rentalIconBox}>
              {RentalsData[item.type.id - 2]?.icon}
            </View>
            <View style={styles.rentalCostLeft}>
              <Text style={styles.rentalName}>{item.name}</Text>
              <Text style={styles.rentalCostTxt}>
                {priceTiers.length > 0
                  ? `${rentalPriceRange(item)} (${t('rental_tiered')})${item?.costPerDay ? ` - $${Number(item.costPerDay).toFixed(2)}/day` : ''}`
                  : item?.cost && item?.costPerDay
                  ? `$${Number(item.cost).toFixed(2)}/hour - $${Number(item.costPerDay).toFixed(2)}/day`
                  : item?.cost
                    ? `$${Number(item.cost).toFixed(2)}/hour`
                    : item?.costPerDay
                      ? `$${Number(item.costPerDay).toFixed(2)}/day`
                      : ''}
              </Text>
            </View>
          </View>
        )}

        <Pressable
          hitSlop={10}
          onPress={() => navigation.goBack()}>
          <CloseSvg />
        </Pressable>
      </View>

      <ScrollLayout>
        <View
          style={{
            paddingHorizontal: normalize(16),
            marginBottom: normalize(80),
          }}>
          {pricingRows.length > 0 && (
            <View style={styles.pricingBox}>
              <Text style={styles.pricingTitle}>{t('rental_pricing')}</Text>
              {pricingRows.map(r => (
                <View
                  key={r.label}
                  style={[styles.pricingRow, { flexDirection: langStyle.flexDirection }]}>
                  <Text style={styles.pricingLabel}>{r.label}</Text>
                  <Text style={styles.pricingPrice}>
                    ${Number(r.price.toFixed(2))}
                    {r.suffix}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {showReserveFor && !isEdit ? (
            <View style={{ marginTop: normalize(16), zIndex: 30 }}>
              <ReserveForPicker
                selected={reserveFor}
                onSelect={setReserveFor}
                onClear={() => setReserveFor(null)}
                search={loadMembers}
              />
            </View>
          ) : null}

          <Pressable
            onPress={() => setIsDate(!isDate)}
            style={[
              homeStyles.pressContainer,
              { flexDirection: langStyle.flexDirection },
            ]}>
            <View style={homeStyles.numContainer}>
              <Text style={homeStyles.num}>1</Text>
            </View>

            <Text style={homeStyles.title}>{t('time_quantity')}</Text>

            <ChevronDownSvg
              style={{ transform: isDate ? [{ rotate: '180deg' }] : [] }}
            />
          </Pressable>

          {isDate && (
            <View
              style={{
                marginTop: normalize(24),
                marginBottom: normalize(16),
                gap: normalize(28),
              }}>
              {/* Hourly / Daily toggle - only when both pricing modes are available */}
              {!!item?.cost && !!item?.costPerDay && (
                <View style={[styles.toggleContainer, { flexDirection: langStyle.flexDirection }]}>
                  <Pressable
                    onPress={() => setReservationType('hourly')}
                    style={[
                      styles.toggleBtn,
                      { flexDirection: langStyle.flexDirection },
                      reservationType === 'hourly' && styles.toggleBtnActive,
                    ]}>
                    <ClockLinearSvg
                      width={normalize(20)}
                      height={normalize(20)}
                      color={reservationType === 'hourly' ? myColors.primary : myColors.neutral}
                    />
                    <Text
                      style={[
                        styles.toggleTxt,
                        { color: reservationType === 'hourly' ? myColors.primary : myColors.neutral },
                      ]}>
                      {t('hours')}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setReservationType('daily')}
                    style={[
                      styles.toggleBtn,
                      { flexDirection: langStyle.flexDirection },
                      reservationType === 'daily' && styles.toggleBtnActive,
                    ]}>
                    <ProgramCalendarSvg
                      width={normalize(20)}
                      height={normalize(20)}
                      color={reservationType === 'daily' ? myColors.primary : myColors.neutral}
                    />
                    <Text
                      style={[
                        styles.toggleTxt,
                        { color: reservationType === 'daily' ? myColors.primary : myColors.neutral },
                      ]}>
                      {t('days')}
                    </Text>
                  </Pressable>
                </View>
              )}

              <Quantity
                count={count}
                capacity={Math.max(selectionRemainingCapacity, 0)}
                setCount={val => setCount(val)}
                maxReservation={item.maxReservation}
                available={Math.max(selectionRemainingCapacity, 0)}
              />

              {/* Hourly: max reservation time, week calendar, from/to summary + time slot grid */}
              {isHourlyMode && (
                <>
                  {!!item?.maxReservation && (
                    <View style={[styles.maxResRow, { flexDirection: langStyle.flexDirection }]}>
                      <Text style={styles.maxResLabel}>{t('max_reservation_time')}:</Text>
                      <View style={[styles.maxResBadge, { flexDirection: langStyle.flexDirection }]}>
                        <ClockLinearSvg color={myColors.neutral30} />
                        <Text style={styles.maxResValue}>{item.maxReservation}h</Text>
                      </View>
                    </View>
                  )}

                  <WeeklyCalendar
                    disabled={false}
                    currentDate={currentDate}
                    selectedDate={hourlyDate}
                    clubAvailabilities={clubInfo?.workHours}
                    setCurrentDate={setCurrentDate}
                    setSelectedDate={d => setHourlyDate(d)}
                  />

                  {freeEligible && !!freeStatus?.enabled && (
                    <FreeSessionCard
                      status={freeStatus}
                      checked={useFreeSession}
                      isToday={moment(hourlyDate).isSame(moment(), 'day')}
                      onToggle={() => {
                        setUseFreeSession(prev => !prev);
                        setSelectedSlots([]);
                      }}
                    />
                  )}

                  <FlatList
                    data={hourlySlots}
                    scrollEnabled={false}
                    showsVerticalScrollIndicator={false}
                    keyExtractor={s => s.id.toString()}
                    numColumns={timeFormat === 24 ? 3 : 2}
                    columnWrapperStyle={{ gap: normalize(8) }}
                    contentContainerStyle={{ gap: normalize(8) }}
                    renderItem={renderSlotItem}
                  />

                  {freeActive &&
                    !freeStatus?.backToBack &&
                    (freeStatus?.sessions?.length ?? 0) > 0 && (
                      <FreeSessionNotice
                        message={t('free_session_existing_notice', {
                          times: freeStatus!.sessions
                            .map(
                              x =>
                                `${moment(x.startTime).format(timeFormat === 24 ? 'HH:mm' : 'h:mm A')} - ${moment(x.endTime).format(timeFormat === 24 ? 'HH:mm' : 'h:mm A')}`,
                            )
                            .join(', '),
                        })}
                      />
                    )}
                </>
              )}

              {/* Daily: range calendar */}
              {isDailyMode && (
                <View style={{ gap: normalize(16) }}>
                  <DateRangePill
                    label="from"
                    date={startDate}
                    onPress={() =>
                      navigation.navigate('Dates', {
                        startDate,
                        endDate,
                        onConfirm: (s, e) => {
                          setStartDate(s);
                          setEndDate(e);
                        },
                      })
                    }
                  />

                  <DateRangePill
                    label="to"
                    date={endDate}
                    onPress={() =>
                      navigation.navigate('Dates', {
                        startDate,
                        endDate,
                        onConfirm: (s, e) => {
                          setStartDate(s);
                          setEndDate(e);
                        },
                      })
                    }
                  />

                  {!!startDate && (
                    <>
                      <Text style={styles.maxResLabel}>{t('start_time')}</Text>
                      <FlatList
                        data={dailyStartSlots}
                        scrollEnabled={false}
                        showsVerticalScrollIndicator={false}
                        keyExtractor={s => s.id.toString()}
                        numColumns={timeFormat === 24 ? 3 : 2}
                        columnWrapperStyle={{ gap: normalize(8) }}
                        contentContainerStyle={{ gap: normalize(8) }}
                        renderItem={renderDailyStartSlot}
                      />
                    </>
                  )}

                  {dailyConflict && (
                    <View style={styles.conflictBanner}>
                      <Text style={styles.conflictText}>
                        {t('reservation_conflict_error')}
                      </Text>
                      {dailyConflict.suggestedStart.format('YYYY-MM-DD') === startDate && (
                        <Pressable onPress={applySuggestedStartTime}>
                          <Text style={styles.conflictSuggestion}>
                            {t('try_this_time', {
                              time: dailyConflict.suggestedStart.format('h:mm A'),
                            })}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          <Pressable
            onPress={() => setIsCheckout(!isCheckout)}
            style={[
              homeStyles.pressContainer,
              {
                flexDirection: langStyle.flexDirection,
                marginTop: normalize(40),
              },
            ]}>
            <View style={homeStyles.numContainer}>
              <Text style={homeStyles.num}>2</Text>
            </View>

            <Text style={homeStyles.title}>{t('checkout')}</Text>

            <ChevronDownSvg
              style={{ transform: isCheckout ? [{ rotate: '180deg' }] : [] }}
            />
          </Pressable>

          {isCheckout && (
            <CheckOut
              isCourt={false}
              subTotal={baseTotalPrice}
              rentalTotal={0}
              guestTotal={0}
              discount={discountAmount}
              subtotalQuantity={subtotalQuantity}
              subtotalDuration={subtotalDuration}
              taxAmount={taxAmount}
              taxIncluded={taxIncluded}
            />
          )}

          {!isEdit && (
            <PaymentMethodSelector
              paymentModelId={paymentModelId}
              hasMembership={!!membershipInfo}
              allowNonMember={allowNonMemberBypass}
              allowClubCredit={allowClubCredit}
              creditBalance={creditBalance}
              useCredit={useCredit}
              onUseCreditChange={setUseCredit}
              selectedPaymentType={paymentType}
              onSelect={setPaymentType}
              total={payableTotal}
              isLoading={isCreditLoading}
              isAdmin={!!club?.admin}
            />
          )}

          {!isEdit && paymentType === 2 && !freeActive && !(useCredit && creditBalance >= payableTotal) && (
            <View style={styles.cardSection}>
              <View style={styles.paymentCardHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardSectionTitle}>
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
                          styles.cardRow,
                          isSelected && styles.cardRowSelected,
                        ]}>
                        <View style={styles.cardRadioOuter}>
                          {isSelected ? <View style={styles.cardRadioInner} /> : null}
                        </View>
                        <View style={{ flex: 1 }}>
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
                        {t('card_selected_confirm') ||
                          'Card selected — will be charged on Reserve.'}
                      </Text>
                      <Pressable onPress={() => setSelectedCard(null)}>
                        <Text style={styles.useFormInsteadText}>
                          {t('use_form_instead') || 'Use form instead'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={styles.cardEmptyText}>
                  {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                </Text>
              )}
            </View>
          )}
        </View>
      </ScrollLayout>

      <View style={[homeStyles.footer, { paddingBottom: insets.bottom }]}>
        {(() => {
          const hourlyValid = isHourlyMode && hourlyDate && fromTime && toTime && count > 0;
          const dailyValid =
            isDailyMode && startDate && endDate && numberOfDays > 0 && count > 0 && !!dailyStartTime;
          const canSubmit = isHourlyMode ? hourlyValid : dailyValid;
          return (
            <Button
              isLoading={isSubmit}
              title={isEdit ? t('update') : t('reserve')}
              disabled={
                !canSubmit ||
                isSubmit ||
                (isEdit
                  ? !hasEditChanges
                  : (paymentModelId !== 3 &&
                      paymentModelId !== 0 &&
                      !membershipInfo &&
                      !allowNonMemberBypass) ||
                    (payableTotal > 0 && payableTotal < 0.5 && paymentType === 2))
              }
              onPress={() => (isEdit ? onEditSubmit() : onSubmit(paymentType))}
              style={{ flex: 1, height: normalize(48) }}
            />
          );
        })()}
      </View>

      <ConfirmModal
        visible={!!editConfirm}
        title={t('confirm_change')}
        message={editConfirm?.message ?? ''}
        cancelLabel={t('cancel')}
        confirmLabel={t('confirm')}
        onCancel={() => settleEditConfirm(false)}
        onConfirm={() => settleEditConfirm(true)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  cardSection: {
    marginTop: normalize(8),
    gap: normalize(8),
  },
  cardSectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(4),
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
  cardEmptyText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  cardRow: {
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
  cardRowSelected: {
    backgroundColor: '#EDECFF',
    borderColor: myColors.primary,
  },
  cardRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(2),
  },
  cardRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: 100,
    backgroundColor: myColors.primary,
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
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(8),
  },
  rentalCostRow: {
    alignItems: 'center',
    gap: normalize(12),
  },
  rentalIconBox: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  pricingBox: {
    gap: normalize(4),
    marginTop: normalize(8),
  },
  pricingTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  pricingRow: {
    justifyContent: 'space-between',
  },
  pricingLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  pricingPrice: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  rentalCostLeft: {
    gap: normalize(2),
    alignItems: 'flex-start',
  },
  rentalName: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  rentalCostTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  toggleContainer: {
    gap: normalize(12),
    alignItems: 'center',
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  toggleBtn: {
    flex: 1,
    gap: normalize(6),
    height: normalize(40),
    alignItems: 'center',
    borderRadius: normalize(4),
    justifyContent: 'center',
    paddingHorizontal: normalize(12),
  },
  toggleBtnActive: {
    borderWidth: normalize(1),
    borderColor: '#9692FF',
    backgroundColor: myColors.primary95,
  },
  toggleTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
  },
  maxResRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  maxResLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  maxResBadge: {
    gap: normalize(4),
    alignItems: 'center',
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    height: normalize(25),
  },
  maxResValue: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  conflictBanner: {
    gap: normalize(6),
    padding: normalize(12),
    borderRadius: normalize(8),
    backgroundColor: myColors.error95,
  },
  conflictText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.error40,
  },
  conflictSuggestion: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.error,
    textDecorationLine: 'underline',
  },
  timeBox: {
    width: viewSize,
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    borderWidth: normalize(1),
    borderRadius: normalize(4),
  },
  timeTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
  },
});

export default ReserveRentalDetail;
