import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import {
  FlatList,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import homeStyles from './style';
import commonStyles from '../profile/style';
import Button from '../../components/Button';
import Spinner from '../../components/Spinner';
import Input from '../../components/TextInput';
import MyHeader from '../../components/MyHeader';
import ScrollLayout from '../../components/ScrollLayout';
import ReserveForPicker from '../../components/ReserveForPicker';
import WeeklyCalendar from '../../components/WeeklyCalendar';
import Checkbox from '../../components/CheckBox';
import Counter from '../../components/Counter';
import AddPlayers from '../../components/AddPlayers';
import CheckOut from '../../components/CheckOut';
import PaymentMethodSelector from '../../components/PaymentMethodSelector';
import componentStyles from '../../components/style';
import ROW from '../../components/ROW';
import TitleText from '../../components/TitleText';
import Plus from '../../assets/icons/svg/Plus';
import ChevronRight from '../../assets/icons/svg/ChevronRight';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { RentalsData } from '../../constants/data';
import { ChevronDownSvg, CrossSvg, ProfilePlaceholderSvg, TrashSvg } from '../../assets/icons';
import FastImage from '@d11/react-native-fast-image';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useAppSelector } from '../../redux/hooks';
import useTaxQuote from '../../hooks/useTaxQuote';
import { hourlyItemCost, rentalPriceLabel } from '../../utils/rentalPricing';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import moment from 'moment';
import { useStripe } from '@stripe/stripe-react-native';
import {
  getResourcesRentalsAction,
  getFacilityMembersSearchAction,
  getCreditBalanceAction,
  getGendersAction,
  getFacilityAvailableLessonSlotsAction,
  getSportsAction,
  addReservationCourtAction,
  cancelReservationAction,
  initiateSplitPaymentAction,
  userClubsAction,
  createLessonWaitlistAction,
  cancelLessonWaitlistAction,
  getMyLessonWaitlistAction,
  claimLessonWaitlistAction,
  declineLessonWaitlistAction,
  getUserCardsAction,
  setupMemberCardAction,
  confirmUserCardAction,
} from '../../services/V1/actions';
import { getUserSocket } from '../../services/socket';
import {
  GetResourcesRentalsType,
  memberResType,
  SportType,
} from '../../services/V1/response';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import { convertToTimeStamp, Logger } from '../../utils/functions';
import { setIsRefreshing } from '../../redux/actions/generalActions';
import { setUserClubs } from '../../redux/actions/userActions';
import { parseCalendarColors } from '../../utils/calendarColors';
import { DEFAULT_LESSON_COLOR } from '../../constants/data';

interface GuestType {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  genderCode: string;
}

const avatarColors = ['#DDF2C4', '#CFE3FB', '#F9DDF2', '#FFE8C2'];

// Some coach records return lastName as the literal string "null" instead
// of an empty value, so a plain `?? ''` fallback doesn't catch it.
const namePart = (v?: string) => (v && v !== 'null' ? v : '');
const formatInstructorName = (p?: { firstName?: string; lastName?: string }) =>
  `${namePart(p?.firstName)} ${namePart(p?.lastName)}`.trim();

interface SelectedLessonSlot {
  date: string;
  startTime: string;
  endTime: string;
  userId: number;
  resourceId: number;
  schedulingId?: number;
  price: number;
}

const BookLesson = ({ navigation, route }: any) => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const langStyle = useLanguageStyles();
  const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();
  const { clubInfo, clubCourts } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs, userMemberships } = useAppSelector(state => state.userReducer);
  const club = userClubs.find(x => x.facilityId == clubInfo?.id);
  const { canManageReservation } = useFacilityPermission();


  const safeRefetch = () => {
    try {
      route.params?.refetch?.();
    } catch (e) {
      Logger({ data: e, code: 'book lesson refetch', toast: false });
    }
  };

  const [reserveFor, setReserveFor] = useState<memberResType | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [sports, setSports] = useState<SportType[]>([]);
  const [selectedSport, setSelectedSport] = useState<DropdownItem<string> | undefined>(undefined);
  const [lessonCustomTypeId, setLessonCustomTypeId] = useState<string | undefined>(undefined);
  const [isDate, setIsDate] = useState(true);
  const [isRentals, setIsRentals] = useState(false);
  const [isPlayers, setIsPlayers] = useState(false);
  const [isCheckout, setIsCheckout] = useState(false);
  const [isSubmit, setIsSubmit] = useState(false);

  const currentDay = new Date().toISOString().slice(0, 10);
  const [currentDate, setCurrentDate] = useState(currentDay);
  const [selectedDate, setSelectedDate] = useState(currentDay);

  const [lessonSlotGroups, setLessonSlotGroups] = useState<any[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<number, boolean>>({});
  const [selectedLessonSlot, setSelectedLessonSlot] = useState<SelectedLessonSlot | null>(null);
  const [selectedCourt, setSelectedCourt] = useState('all');
  const [selectedDuration, setSelectedDuration] = useState('60');
  const [selectedInstructor, setSelectedInstructor] = useState('all');

  // "Request a Lesson" waitlist — shown when no instructor has an open slot
  // for the selected day/court/duration/instructor combo.
  const [myLessonWaitlist, setMyLessonWaitlist] = useState<any>(null);
  const [preferredSlots, setPreferredSlots] = useState<
    { from: string; to: string; time: string }[]
  >([]);
  const [pendingRangeStart, setPendingRangeStart] = useState<{
    from: string;
    to: string;
    time: string;
  } | null>(null);
  const [selectedWindows, setSelectedWindows] = useState<
    { date: string; startTime: string; endTime: string }[]
  >([]);
  const [waitlistMode, setWaitlistMode] = useState<'autobook' | 'notify'>('autobook');
  const [waitlistSavedCards, setWaitlistSavedCards] = useState<any[]>([]);
  const [selectedWaitlistCard, setSelectedWaitlistCard] = useState<any>(null);
  const [isLoadingWaitlistCards, setIsLoadingWaitlistCards] = useState(false);
  const [isAddingWaitlistCard, setIsAddingWaitlistCard] = useState(false);
  const [checkoutCardId, setCheckoutCardId] = useState<number | string | null>(null);
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);
  const [isCancellingWaitlist, setIsCancellingWaitlist] = useState(false);
  const [isClaimingWaitlist, setIsClaimingWaitlist] = useState(false);
  const [isDecliningWaitlist, setIsDecliningWaitlist] = useState(false);

  const [rentals, setRentals] = useState<GetResourcesRentalsType[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<memberResType[]>([]);
  const [playerMembershipMap, setPlayerMembershipMap] = useState<Record<number, boolean>>({});
  const [guestsData, setGuestsData] = useState<GuestType[]>([]);
  const [genders, setGenders] = useState<{ code: string; description: string }[]>([
    { code: 'M', description: 'Male' },
    { code: 'F', description: 'Female' },
    { code: 'N', description: 'Non-binary' },
  ]);

  const paymentModelId = clubInfo?.paymentModelId ?? 0;
  const allowNonMemberBypass = paymentModelId === 2 && !!clubInfo?.allowNonMember;
  const allowClubCredit = paymentModelId !== 1 && clubInfo?.allowClubCredit !== false;
  const [paymentType, setPaymentType] = useState(paymentModelId === 1 ? 3 : 2);
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);

  const membershipInfoRaw =
    userMemberships?.find(
      x => x.membership.facilityMembership.facilityId == clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
        x => x.membership.facilityMembership.facilityId == clubInfo?.id,
      )?.membership?.facilityMembership
      : null;
  const membershipInfo = paymentModelId !== 3 ? membershipInfoRaw : null;


  const coachPricePerHour = selectedLessonSlot?.price ?? 0;
  const coachPlayerCount = 1 + selectedPlayers.length;
  const lessonSlotRange = useMemo(() => {
    if (!selectedLessonSlot) return null;
    const formats = ['HH:mm:ss', 'HH:mm', moment.ISO_8601];
    const start = moment(selectedLessonSlot.startTime, formats);
    const end = moment(selectedLessonSlot.endTime, formats);
    return start.isValid() && end.isValid() && end.isAfter(start)
      ? { start, end }
      : null;
  }, [selectedLessonSlot]);
  const lessonHours = lessonSlotRange
    ? lessonSlotRange.end.diff(lessonSlotRange.start, 'minutes') / 60
    : 0;
  const lessonFee = Number(
    (coachPricePerHour * coachPlayerCount * lessonHours).toFixed(2),
  );
  const courtTotal = useMemo(() => {
    const court = clubCourts?.find(
      (c: any) => Number(c.id) === Number(selectedLessonSlot?.resourceId),
    );
    const courtPrices = (court?.prices ?? []) as any[];
    if (!lessonSlotRange || courtPrices.length === 0) return 0;
    const cellDivisionCount = clubInfo?.cellDivisionCount ?? 2;
    const stepMinutes = 60 / cellDivisionCount;
    let sum = 0;
    const cursor = lessonSlotRange.start.clone();
    while (cursor.isBefore(lessonSlotRange.end)) {
      const next = cursor.clone().add(stepMinutes, 'minutes');
      const from = cursor.format('HH:mm:ss');
      const to = next.format('HH:mm:ss');
      const tier = courtPrices.find(p => p.startTime <= from && p.endTime >= to);
      sum += Number(tier?.price ?? 0) / cellDivisionCount;
      cursor.add(stepMinutes, 'minutes');
    }
    const discount =
      membershipInfoRaw && (paymentModelId === 1 || paymentModelId === 2)
        ? Number(membershipInfoRaw?.discountReservation ?? 0)
        : 0;
    return Number(((sum * (100 - discount)) / 100).toFixed(2));
  }, [
    clubCourts,
    clubInfo?.cellDivisionCount,
    lessonSlotRange,
    membershipInfoRaw,
    paymentModelId,
    selectedLessonSlot?.resourceId,
  ]);
  const subTotal = Number((lessonFee + courtTotal).toFixed(2));
  const visibleRentals = useMemo(() => {
    const courtId =
      selectedLessonSlot?.resourceId ??
      (selectedCourt !== 'all' ? selectedCourt : undefined);
    if (!courtId) return rentals;
    return rentals.filter(
      x => !x.linked?.length || x.linked.some(l => Number(l.id) === Number(courtId)),
    );
  }, [rentals, selectedLessonSlot?.resourceId, selectedCourt]);
  const rentalsCount = visibleRentals.reduce((total, item) => total + (item?.count || 0), 0);
  const rentalBase = useMemo(
    () =>
      visibleRentals.reduce(
        (total, item) =>
          item?.count ? total + hourlyItemCost(item, lessonHours) * item.count : total,
        0,
      ),
    [visibleRentals, lessonHours],
  );
  const rentalDiscountPct =
    membershipInfoRaw && (paymentModelId === 1 || paymentModelId === 2)
      ? Number(membershipInfoRaw?.discountRental ?? 0)
      : 0;
  const rentalTotal =
    rentalDiscountPct > 0
      ? ((100 - rentalDiscountPct) * rentalBase) / 100
      : rentalBase;

  const validateGuestEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validateGuestPhone = (phone: string) => /^\+?[\d\s\-().]{7,}$/.test(phone);
  const isCompleteGuestRow = (g: GuestType) =>
    g.firstName.trim() !== '' &&
    g.lastName.trim() !== '' &&
    validateGuestEmail(g.email) &&
    validateGuestPhone(g.phone);

  const guestTotal = membershipInfo
    ? guestsData.filter(x => isCompleteGuestRow(x)).length * (Number(membershipInfo?.guestCost) || 0)
    : guestsData?.filter(x => isCompleteGuestRow(x)).length * (clubInfo?.guestCost ?? 0);

  const {
    quote: taxQuote,
    taxAmount,
    included: taxIncluded,
  } = useTaxQuote(
    clubInfo?.id,
    paymentType === 5
      ? []
      : [
          {category: 'court_reservation', amount: courtTotal},
          {category: 'lessons', amount: lessonFee},
          {category: 'rentals', amount: rentalTotal},
        ],
  );
  const courtDiscountPct =
    membershipInfoRaw && (paymentModelId === 1 || paymentModelId === 2)
      ? Number(membershipInfoRaw?.discountReservation ?? 0)
      : 0;
  const checkoutBreakdown = useMemo(() => {
    const isFree = paymentType === 5;
    const courtGross =
      !isFree && courtDiscountPct > 0 && courtDiscountPct < 100
        ? courtTotal / ((100 - courtDiscountPct) / 100)
        : courtTotal;
    const rentalGross = isFree ? rentalTotal : rentalBase;
    return {
      court: courtGross,
      instructor: lessonFee,
      rentals: rentalGross,
      courtDiscount: Math.max(0, courtGross - courtTotal),
      rentalDiscount: Math.max(0, rentalGross - rentalTotal),
    };
  }, [courtTotal, courtDiscountPct, lessonFee, rentalTotal, rentalBase, paymentType]);
  const payableTotal =
    subTotal + guestTotal + rentalTotal + (taxIncluded ? 0 : taxAmount);
  const creditApplied =
    useCredit && paymentType === 2 && creditBalance > 0
      ? Math.min(creditBalance, payableTotal)
      : 0;

  useEffect(() => {
    if (!clubInfo?.id) return;
    getResourcesRentalsAction({ clubId: clubInfo.id }).then(res => {
      if (res?.data?.length > 0) {
        const data = res.data
          .map((item: GetResourcesRentalsType) => ({ ...item, isChecked: false, count: 0 }))
          .sort(
            (a: GetResourcesRentalsType, b: GetResourcesRentalsType) =>
              (a.order ?? 0) - (b.order ?? 0),
          );
        setRentals(data);
      }
    });
    if (allowClubCredit) {
      setIsCreditLoading(true);
      getCreditBalanceAction(clubInfo.id)
        .then(b => setCreditBalance(b))
        .finally(() => setIsCreditLoading(false));
    }
    getGendersAction().then(res => {
      if (Array.isArray(res) && res.length >= 3) {
        setGenders(res.filter((g: any) => g.code !== 'A'));
      }
    });
    getSportsAction().then(res => {
      if (Array.isArray(res)) {
        setSports(res);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id]);

  useEffect(() => {
    if (!clubInfo?.id || !selectedDate) return;
    setIsLoadingSlots(true);
    const courtSportId = clubCourts?.find(c => String(c.id) === selectedCourt)?.sportId;
    const weekStart = moment(selectedDate).startOf('week');
    const weekEnd = weekStart.clone().add(6, 'days');
    const params: Record<string, any> = {
      startDate: weekStart.format('YYYY-MM-DD'),
      endDate: weekEnd.format('YYYY-MM-DD'),
      durationMinutes: Number(selectedDuration),
    };
    if (selectedCourt !== 'all') params.resourceId = selectedCourt;
    const slotSportId = selectedSport ? Number(selectedSport.value) : courtSportId;
    if (slotSportId) params.sportId = slotSportId;
    getFacilityAvailableLessonSlotsAction(clubInfo.id, params)
      .then(res => {
        setLessonSlotGroups(Array.isArray(res) ? res : res?.data ?? []);
        setExpandedGroups({});
        setSelectedLessonSlot(null);
        setSelectedInstructor('all');
      })
      .finally(() => setIsLoadingSlots(false));
  }, [clubInfo?.id, selectedDate, selectedCourt, selectedDuration, selectedSport?.value]);

  // My currently pending "Request a Lesson" waitlist entry, if any (one
  // active request at a time — mirrors web).
  useEffect(() => {
    if (!clubInfo?.id) return;
    let cancelled = false;
    getMyLessonWaitlistAction().then((res: any) => {
      if (cancelled) return;
      const data = res?.data;
      setMyLessonWaitlist(Array.isArray(data) ? data[0] ?? null : data ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [clubInfo?.id]);

  // Real-time: backend pushes 'waitlist:spot-available' over the per-user
  // socket when an instructor opens up for a "Notify Me" request — refetch
  // to pick up the offered slot (status flips to 'claim_offered').
  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onSpotAvailable = () => {
      getMyLessonWaitlistAction().then((res: any) => {
        const data = res?.data;
        setMyLessonWaitlist(Array.isArray(data) ? data[0] ?? null : data ?? null);
      });
    };
    socket.on('waitlist:spot-available', onSpotAvailable);
    return () => {
      socket.off('waitlist:spot-available', onSpotAvailable);
    };
  }, [userInfo?.userId]);

  // "Preferred times" grid for the selected day — built from the facility's
  // open/close hours for that weekday, not from instructor availability
  // (there is none, which is why this waitlist fallback is showing).
  // Selection is scoped to the current day; switching days clears it.
  useEffect(() => {
    const dayKey = moment(selectedDate).format('dddd').toLowerCase();
    const workHours = clubInfo?.workHours?.[0];
    const rawFrom = workHours?.[`${dayKey}From`];
    const rawTo = workHours?.[`${dayKey}To`];
    // Matches web (LessonAvailabilitySection.tsx dayOpenClose): stored as
    // HH:mm:ss, reformatted to HH:mm, with a 09:00-22:00 fallback when the
    // facility has no work-hours set for this weekday.
    const dayFrom = rawFrom ? moment(rawFrom, 'HH:mm:ss').format('HH:mm') : '09:00';
    const dayTo = rawTo ? moment(rawTo, 'HH:mm:ss').format('HH:mm') : '22:00';
    // Hardcoded 30-minute step, matching web — not tied to cellDivisionCount.
    const slots: { from: string; to: string; time: string }[] = [];
    let cur = moment(`${selectedDate} ${dayFrom}`, 'YYYY-MM-DD HH:mm');
    const end = moment(`${selectedDate} ${dayTo}`, 'YYYY-MM-DD HH:mm');
    while (cur.isBefore(end)) {
      const next = cur.clone().add(30, 'minutes');
      slots.push({
        from: cur.format('HH:mm'),
        to: next.format('HH:mm'),
        time: `${cur.format('HH:mm')} - ${next.format('HH:mm')}`,
      });
      cur = next;
    }
    setPreferredSlots(slots);
    setSelectedWindows([]);
    setPendingRangeStart(null);
  }, [selectedDate, clubInfo?.workHours]);

 
  const durationSlotCount = Math.max(1, Math.round(Number(selectedDuration) / 30));

  const isSlotInSelectedWindows = (slot: { from: string }) =>
    selectedWindows.some(w => slot.from >= w.startTime && slot.from < w.endTime);

  const onPreferredSlotPress = (slot: { from: string; to: string; time: string }) => {
    if (!pendingRangeStart) {
      const windowIdx = selectedWindows.findIndex(
        w => slot.from >= w.startTime && slot.from < w.endTime,
      );
      if (windowIdx > -1) {
        setSelectedWindows(prev => prev.filter((_, i) => i !== windowIdx));
        return;
      }
      setPendingRangeStart(slot);
      return;
    }
    if (pendingRangeStart.from === slot.from) {
      setPendingRangeStart(null);
      return;
    }
    const startIdx = preferredSlots.findIndex(s => s.from === pendingRangeStart.from);
    const endIdx = preferredSlots.findIndex(s => s.from === slot.from);
    let lo = Math.min(startIdx, endIdx);
    let hi = Math.max(startIdx, endIdx);
    while (hi - lo + 1 < durationSlotCount && hi < preferredSlots.length - 1) hi++;
    while (hi - lo + 1 < durationSlotCount && lo > 0) lo--;
    const rangeStart = preferredSlots[lo];
    const rangeEnd = preferredSlots[hi];
    setSelectedWindows(prev => [
      ...prev,
      { date: selectedDate, startTime: rangeStart.from, endTime: rangeEnd.to },
    ]);
    setPendingRangeStart(null);
  };

  const shortWindowExists = selectedWindows.some(
    w =>
      moment(w.endTime, 'HH:mm').diff(moment(w.startTime, 'HH:mm'), 'minutes') <
      Number(selectedDuration),
  );
  const defaultLessonSportId = clubCourts?.find(c => c.sportId)?.sportId;

  const checkoutCard = waitlistSavedCards.find((c: any) => c.id === checkoutCardId) ?? null;

  const waitlistCardMemberId = reserveFor ? Number(reserveFor.id) : userInfo?.userId;

  const fetchWaitlistSavedCards = () => {
    if (!waitlistCardMemberId) return;
    setIsLoadingWaitlistCards(true);
    getUserCardsAction(waitlistCardMemberId)
      .then(data => {
        const list = data?.data ?? data;
        const cards = Array.isArray(list) ? list : [];
        setWaitlistSavedCards(cards);
        setSelectedWaitlistCard(prev => prev ?? cards[0] ?? null);
      })
      .finally(() => setIsLoadingWaitlistCards(false));
  };


  useEffect(() => {
    setSelectedWaitlistCard(null);
    if (waitlistMode === 'autobook' && waitlistCardMemberId) {
      fetchWaitlistSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitlistMode, waitlistCardMemberId]);

  const handleAddWaitlistCard = async () => {
    if (isAddingWaitlistCard) return;
    if (!waitlistCardMemberId) {
      Toast.show({ type: 'error', text2: t('payment_failed') });
      return;
    }
    setIsAddingWaitlistCard(true);
    try {
      const setupData = await setupMemberCardAction(waitlistCardMemberId);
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
        defaultBillingDetails: { name: userInfo?.firstName, email: userInfo?.email },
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
      const paymentMethodId = setupIntent?.paymentMethodId ?? (setupIntent as any)?.paymentMethod?.id;
      if (paymentMethodId) {
        const confirmResult = await confirmUserCardAction(waitlistCardMemberId, {
          customerId,
          paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({ type: 'error', text2: t('payment_failed') });
          return;
        }
        fetchWaitlistSavedCards();
      } else {
        Toast.show({ type: 'error', text2: t('payment_failed') });
      }
    } finally {
      setIsAddingWaitlistCard(false);
    }
  };

  const submitWaitlistRequest = async () => {
    if (!clubInfo?.id || !selectedWindows.length) return;
    if (waitlistMode === 'autobook' && !selectedWaitlistCard) {
      Toast.show({
        type: 'error',
        text2: t('saved_card_required_autobook') || 'A saved card is required to enable Auto-Book',
      });
      return;
    }
    const sportId = selectedSport
      ? Number(selectedSport.value)
      : selectedCourt !== 'all'
      ? clubCourts?.find(c => String(c.id) === selectedCourt)?.sportId
      : defaultLessonSportId;
    if (!sportId) {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      return;
    }
    setIsSubmittingWaitlist(true);
    const res = await createLessonWaitlistAction(clubInfo.id, {
      userId: reserveFor ? Number(reserveFor.id) : userInfo?.userId,
      instructorMemberId: selectedInstructor !== 'all' ? Number(selectedInstructor) : null,
      sportId,
      durationMinutes: Number(selectedDuration),
      mode: waitlistMode,
      savedCardId: waitlistMode === 'autobook' ? selectedWaitlistCard?.id ?? null : null,
      windows: selectedWindows.map(w => ({
        requestDate: w.date,
        startTime: w.startTime,
        endTime: w.endTime,
      })),
    });
    setIsSubmittingWaitlist(false);
    if (res) {
      setMyLessonWaitlist(res);
      setSelectedWindows([]);
      Toast.show({
        type: 'success',
        text2:
          t('lesson_waitlist_request_submitted') || 'Request submitted',
      });
      (navigation.navigate as any)('MyTabs', {
        screen: 'Home',
        params: { initialTab: 'lessons', initialLessonSubTab: 'requested' },
      });
    } else {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
  };

  const cancelWaitlistRequest = async () => {
    if (!myLessonWaitlist?.id) return;
    setIsCancellingWaitlist(true);
    const res = await cancelLessonWaitlistAction(myLessonWaitlist.id);
    setIsCancellingWaitlist(false);
    if (res !== null) setMyLessonWaitlist(null);
  };

  const claimWaitlistOffer = async () => {
    if (!myLessonWaitlist?.id) return;
    setIsClaimingWaitlist(true);
    const res: any = await claimLessonWaitlistAction(myLessonWaitlist.id);
    setIsClaimingWaitlist(false);
    if (res && !res.error) {
      Toast.show({ type: 'success', text2: t('spot_claimed') || "You're in! Spot claimed." });
      setMyLessonWaitlist(null);
      safeRefetch();
    } else {
      Toast.show({
        type: 'error',
        text2: res?.error || t('error_occurred') || 'An error occurred',
      });
    }
  };

  const declineWaitlistOffer = async () => {
    if (!myLessonWaitlist?.id) return;
    setIsDecliningWaitlist(true);
    const res = await declineLessonWaitlistAction(myLessonWaitlist.id);
    setIsDecliningWaitlist(false);
    if (res) {
      Toast.show({ type: 'success', text2: t('waitlist_spot_declined') || 'Spot declined' });
    } else {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
    setMyLessonWaitlist(null);
  };

  const courtDropdownData = [
    { value: 'all', label: t('all') },
    ...(clubCourts ?? [])
      .filter(c => c.sportId && (!selectedSport || Number(c.sportId) === Number(selectedSport.value)))
      .map(c => ({ value: String(c.id), label: c.name })),
  ];

  const sportDropdownData = sports.map(s => ({ value: String(s.id), label: s.name }));

  const calendarColorConfig = parseCalendarColors(clubInfo);
  const defaultLessonTypeOption: DropdownItem<string> = {
    value: 'default',
    label: t('lesson') || 'Lesson',
    color: calendarColorConfig.lesson?.color || DEFAULT_LESSON_COLOR,
  };
  const lessonTypeDropdownData: DropdownItem<string>[] = [
    defaultLessonTypeOption,
    ...(calendarColorConfig.customTypes ?? []).map(ct => ({
      value: ct.id,
      label: ct.label,
      color: ct.color,
    })),
  ];
  const selectedLessonTypeOption =
    lessonTypeDropdownData.find(o => o.value === (lessonCustomTypeId ?? 'default')) ??
    defaultLessonTypeOption;

  const durationDropdownData = [
    { value: '30', label: '30m' },
    { value: '60', label: '1h' },
    { value: '90', label: '1h 30m' },
    { value: '120', label: '2h' },
    { value: '150', label: '2h 30m' },
    { value: '180', label: '3h' },
    { value: '210', label: '3h 30m' },
    { value: '240', label: '4h' },
  ];

  const instructorDropdownData = useMemo(() => [
    { value: 'all', label: t('all') },
    ...Array.from(
      new Map(
        lessonSlotGroups
          .flatMap((group: any) => group.instructors ?? [])
          .map((instructor: any) => [
            instructor.userId,
            {
              value: String(instructor.userId),
              label: formatInstructorName(instructor),
            },
          ]),
      ).values(),
    ),
  ], [lessonSlotGroups, t]);

  const filteredSlotGroups = useMemo(() => lessonSlotGroups
    .filter(group => group.date === selectedDate)
    // Hide past-time slots for today (matches web's dayBands filter).
    .filter(
      group =>
        !moment(selectedDate).isSame(moment(), 'day') ||
        moment(group.startTime, ['HH:mm:ss', 'HH:mm', moment.ISO_8601]).isAfter(moment()),
    )
    .map(group => ({
      ...group,
      instructors: (group.instructors ?? []).filter(
        (instructor: any) =>
          selectedInstructor === 'all' || String(instructor.userId) === selectedInstructor,
      ),
    }))
    .filter(group => group.instructors.length > 0), [lessonSlotGroups, selectedDate, selectedInstructor]);

  const isWaitlistFlow = !isLoadingSlots && filteredSlotGroups.length === 0;
  const isWaitlistAction = isWaitlistFlow;

  // Time slot labels always render in 12h format for consistency with the
  // rest of the app's time-slot pickers (Add Match, Reserve Court, Book by
  // Duration), regardless of the club's configured display format.
  const timeFormatStr = 'h:mm A';
  const formatSlotTime = (startTime: string, endTime: string) =>
    `${moment(startTime, ['HH:mm:ss', 'HH:mm', moment.ISO_8601]).format(timeFormatStr)} - ${moment(
      endTime,
      ['HH:mm:ss', 'HH:mm', moment.ISO_8601],
    ).format(timeFormatStr)}`;

  const getCourtName = (resourceId: number) =>
    clubCourts?.find(c => Number(c.id) === Number(resourceId))?.name ?? '';

  const getInstructorTiers = (instructor: any) => {
    const courtSportId = clubCourts?.find(c => Number(c.id) === Number(instructor.resourceId))?.sportId;
    const sport =
      instructor.sports?.find((s: any) => Number(s.sportId) === Number(courtSportId)) ??
      instructor.sports?.[0];
    return sport?.priceTiers ?? [];
  };

  const handleAddGuest = () => {
    const maxGuests = membershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0;
    if (
      (clubInfo?.allowGuest == 1 && guestsData.length < maxGuests) ||
      (clubInfo?.allowGuest == 1 && club?.passCount > guestsData?.length)
    ) {
      setGuestsData([
        ...guestsData,
        { firstName: '', lastName: '', phone: '', email: '', genderCode: '' },
      ]);
    }
  };

  const handleDeleteGuest = (index: number) => {
    setGuestsData(guestsData.filter((_, i) => i !== index));
  };

  const handleInputChange = (index: number, field: keyof GuestType, value: string) => {
    const updatedGuestData = [...guestsData];
    updatedGuestData[index][field] = value;
    setGuestsData(updatedGuestData);
  };

  const rentalCountHandler = (item: GetResourcesRentalsType, type: 'add' | 'remove') => {
    const value = type === 'remove' ? (item?.count! > 0 ? -1 : 0) : 1;
    let newData = [...rentals];
    const index = newData.findIndex(rental => rental.id == item.id);
    if (index > -1) {
      newData[index].count = rentals[index].count! + value;
    }
    if (type === 'remove' && item.count === 0) {
      newData[index].isChecked = false;
    }
    setRentals(newData);
  };

  const selectRentalHandler = (item: GetResourcesRentalsType) => {
    let newData = [...rentals];
    const index = rentals.findIndex(rental => rental.id === item.id);
    newData[index].count = item.isChecked ? 0 : 1;
    newData[index].isChecked = !item.isChecked;
    setRentals(newData);
  };

  const renderRentalItem: ListRenderItem<GetResourcesRentalsType> = ({ item }) => (
    <View key={item.id} style={[globalStyles.rowBetween, { flex: 1, gap: normalize(6) }]}>
      <Pressable
        onPress={() => selectRentalHandler(item)}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: normalize(6) }}>
        <Checkbox label="" checked={item?.isChecked ?? false} onPress={() => selectRentalHandler(item)} />
        {RentalsData[item.type.id - 2]?.icon}
        <Text numberOfLines={1} style={[componentStyles.text14reg40, { flex: 1 }]}>
          {item.name || item.type.name}
        </Text>
      </Pressable>

      <View style={{ alignItems: 'center' }}>
        {item?.isChecked && (
          <Counter
            item={item}
            iconWidth={12}
            iconHeight={12}
            count={item.count ?? 0}
            addHandler={() => rentalCountHandler(item, 'add')}
            removeHandler={() => rentalCountHandler(item, 'remove')}
            containerStyle={{ width: normalize(89), marginStart: normalize(14), paddingVertical: normalize(4) }}
          />
        )}
      </View>

      <View style={{ minWidth: normalize(36), justifyContent: 'center', alignItems: 'flex-end' }}>
        <Text style={componentStyles.text14reg40}>{rentalPriceLabel(item, lessonHours)}</Text>
      </View>
    </View>
  );

  async function loadMembers(query: any, signal: AbortSignal) {
    if (!clubInfo?.id) return [];
    const facilityMember = await getFacilityMembersSearchAction({
      clubId: clubInfo.id,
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

  const getActiveMembershipFromData = (memberData: any) =>
    memberData?.membership?.find(
      (m: any) =>
        // eslint-disable-next-line eqeqeq
        m?.membership?.facilityMembership?.facilityId == clubInfo?.id &&
        m?.endTime > moment().unix(),
    )?.membership?.facilityMembership ?? null;

  const checkMembershipForPlayer = async (item: any): Promise<boolean> => {
    if (item.id in playerMembershipMap) return playerMembershipMap[item.id];
    const has = !!getActiveMembershipFromData(item);
    setPlayerMembershipMap(prev => ({ ...prev, [item.id]: has }));
    return has;
  };

  const onSelectPlayerHandler = async (item: memberResType) => {
    const activeMembership = getActiveMembershipFromData(item);
    setPlayerMembershipMap(prev => ({ ...prev, [item.id]: !!activeMembership }));

    if (!activeMembership) {
      if (!clubInfo?.allowGuest) {
        Toast.show({
          type: 'error',
          text1: t('cannot_add_player'),
          text2: t('no_membership_guest_limit_reached'),
        });
        return;
      }
      const maxGuests = membershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0;
      const canAddGuest =
        (clubInfo?.allowGuest === 1 && guestsData.length < maxGuests) ||
        (clubInfo?.allowGuest === 1 && club?.passCount > guestsData?.length);
      if (canAddGuest) {
        setGuestsData([
          ...guestsData,
          {
            firstName: item.firstName ?? '',
            lastName: item.lastName ?? '',
            phone: '',
            email: item.email ?? '',
            genderCode: item.gender?.code ?? '',
          },
        ]);
        Toast.show({
          type: 'info',
          text1: t('added_as_guest'),
          text2: t('no_membership_added_as_guest'),
        });
      } else {
        Toast.show({
          type: 'error',
          text1: t('cannot_add_player'),
          text2: t('no_membership_guest_limit_reached'),
        });
      }
      return;
    }

    setSelectedPlayers([...selectedPlayers, item]);
  };

  const removePlayerHandler = (item: memberResType) => {
    setSelectedPlayers(prev => prev.filter(i => i.id != item.id));
    setPlayerMembershipMap(prev => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  };

  const setup = async (customer: string | null | undefined, ephemeralKey: string | null | undefined, paymentIntent: string) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      ...(customer ? { customerId: customer } : {}),
      returnURL: 'courtmatch://payment',
      ...(ephemeralKey ? { customerEphemeralKeySecret: ephemeralKey } : {}),
      paymentIntentClientSecret: paymentIntent,
      applePay: { merchantCountryCode: 'US' },
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: { name: userInfo?.firstName, email: userInfo?.email },
    });
    if (error) {
      Logger({ data: error, code: 'book lesson payment sheet init' });
    }
  };

  const rollbackUnpaidReservation = async (reservationId?: number) => {
    if (!reservationId || !clubInfo?.id) return;
    try {
      await cancelReservationAction({ clubId: clubInfo.id, id: reservationId });
    } catch (err) {
      Logger({ data: err, code: 'rollback unpaid lesson reservation' });
    }
  };

  const reserveHandler = async (payment: number) => {
    if (!selectedLessonSlot) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('no_items') });
      return;
    }
    setIsSubmit(true);

    const total = Number((subTotal + guestTotal + rentalTotal).toFixed(2));
    if (total > 0 && total < 0.5) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('lesson_booking_failed') });
      setIsSubmit(false);
      return;
    }

    const supplements = visibleRentals
      .filter(item => item.isChecked === true)
      .map(i => ({ count: i.count!, resourceId: i.id }));

    const players = selectedPlayers.map(item => ({ userId: item.id }));
    const ownerUserId = reserveFor ? Number(reserveFor.id) : userInfo.userId;

    const startTimeFmt = moment(
      selectedLessonSlot.startTime,
      ['HH:mm:ss', 'HH:mm', moment.ISO_8601],
    ).format('HH:mm');
    const endTimeFmt = moment(
      selectedLessonSlot.endTime,
      ['HH:mm:ss', 'HH:mm', moment.ISO_8601],
    ).format('HH:mm');
    const { startTimestamp, endTimestamp } = convertToTimeStamp(
      selectedLessonSlot.date,
      startTimeFmt,
      endTimeFmt,
    );

    const isFree = payment === 5;
    const isSplitPayment = payment === 2 && useCredit && creditBalance > 0;
    const useSavedCard = payment === 2 && !isSplitPayment && !!checkoutCard;
    const body: any = {
      app: payment === 2 && !isSplitPayment && !useSavedCard,
      type: isFree || total <= 0 ? 5 : payment,
      description: '',
      players,
      startTime: startTimestamp,
      endTime: endTimestamp,
      userId: ownerUserId,
      guestPlayers: guestsData.filter(x => isCompleteGuestRow(x)).map(x => ({
        firstName: String(x.firstName).trim(),
        lastName: String(x.lastName).trim(),
        phone: String(x.phone).trim(),
        email: String(x.email).trim().toLowerCase(),
        genderCode: String(x.genderCode).trim(),
      })),
      supplements,
      resourceId: selectedLessonSlot.resourceId,
      schedulingId: selectedLessonSlot.schedulingId,
      status: 1,
      sessionId: null,
      amount: isFree ? 0 : total,
      ...(lessonCustomTypeId ? { customTypeId: lessonCustomTypeId } : {}),
      ...(useSavedCard
        ? {
            stripeCustomerId: checkoutCard.stripeCustomerId,
            stripePaymentMethodId: checkoutCard.stripePaymentMethodId,
          }
        : {}),
    };

    let res: any;
    try {
      res = await addReservationCourtAction(clubInfo?.id, body);

      if (res) {
        if (Number(total) <= 0 || payment !== 2) {
          setIsRefreshing(true);
          if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
            const clubs = await userClubsAction();
            setUserClubs(clubs);
          }
          Toast.show({ type: 'success', text1: t('success'), text2: t('lesson_booked_success') });
          safeRefetch();
          navigation.goBack();
        } else if (res?.cardPaid) {
          if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
            const clubs = await userClubsAction();
            setUserClubs(clubs);
          }
          setIsRefreshing(true);
          Toast.show({ type: 'success', text1: t('success'), text2: t('lesson_booked_success') });
          safeRefetch();
          navigation.goBack();
        } else if (isSplitPayment) {
          const creditToApply = Math.min(creditBalance, payableTotal);
          const splitRes = await initiateSplitPaymentAction({
            reservationId: res.id ?? res.data?.id,
            creditAmount: creditToApply,
            app: total > 0,
          });

          if (splitRes.fullyPaidByCredit) {
            setIsRefreshing(true);
            Toast.show({ type: 'success', text1: t('success'), text2: t('lesson_booked_success') });
            safeRefetch();
            navigation.goBack();
          } else if (splitRes.paymentIntent) {
            await setup(null, null, splitRes.paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              await rollbackUnpaidReservation(res.id ?? res.data?.id);
              Toast.show({ type: 'error', text1: t('error'), text2: error.message ?? t('payment_failed') });
            } else {
              setIsRefreshing(true);
              Toast.show({ type: 'success', text1: t('success'), text2: t('lesson_booked_success') });
              safeRefetch();
              navigation.goBack();
            }
          }
        } else {
          const { paymentIntent, ephemeralKey, customer } = res;
          await setup(customer, ephemeralKey, paymentIntent);
          const { error } = await presentPaymentSheet();
          if (error) {
            await rollbackUnpaidReservation(res.id ?? res.data?.id);
            Toast.show({ type: 'error', text1: t('error'), text2: error.message ?? t('payment_failed') });
          } else {
            setIsRefreshing(true);
            Toast.show({ type: 'success', text1: t('success'), text2: t('lesson_booked_success') });
            safeRefetch();
            navigation.goBack();
          }
        }
      } else {
        Toast.show({ type: 'error', text1: t('error'), text2: t('lesson_booking_failed') });
      }
    } catch (e: any) {
      await rollbackUnpaidReservation(res?.id ?? res?.data?.id);
      const raw = e?.message ?? e?.error ?? (typeof e === 'string' ? e : null);
      const message = Array.isArray(raw) ? raw.join(', ') : raw;
      Toast.show({ type: 'error', text1: t('error'), text2: message || t('lesson_booking_failed') });
    } finally {
      setIsSubmit(false);
    }
  };

  const titleSectionData = [
    { id: 1, title: 'reserve_date', onPress: () => setIsDate(!isDate), isOpen: isDate },
    { id: 2, title: 'rentals', onPress: () => setIsRentals(!isRentals), isOpen: isRentals, count: rentalsCount },
    { id: 3, title: 'players', onPress: () => setIsPlayers(!isPlayers), isOpen: isPlayers },
    { id: 4, title: 'checkout', onPress: () => setIsCheckout(!isCheckout), isOpen: isCheckout },
  ];

  const titleSection = (item: (typeof titleSectionData)[number]) => (
    <Pressable
      onPress={item.onPress}
      style={[homeStyles.pressContainer, { flexDirection: langStyle.flexDirection }]}>
      <View style={homeStyles.numContainer}>
        <Text style={homeStyles.num}>{item.id}</Text>
      </View>
      <Text style={[homeStyles.title, { flex: 0 }]}>{t(item.title)}</Text>
      <View style={styles.dashedLine} />
      {!!item.count && (
        <View style={homeStyles.countBadge}>
          <Text style={homeStyles.countBadgeText}>{item.count}</Text>
        </View>
      )}
      <ChevronDownSvg style={{ transform: item.isOpen ? [{ rotate: '180deg' }] : [] }} />
    </Pressable>
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={t('add_new_lesson')}
        rightNode={
          <Pressable
            style={{ paddingEnd: normalize(16) }}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
            <CrossSvg />
          </Pressable>
        }
      />

      <ScrollLayout>
        <View style={{ paddingHorizontal: normalize(16), marginBottom: normalize(70) }}>
          {canManageReservation && (
            <View style={{ marginTop: normalize(16), zIndex: 30 }}>
              <ReserveForPicker
                selected={reserveFor}
                onSelect={setReserveFor}
                onClear={() => setReserveFor(null)}
                search={loadMembers}
                label={t('book_for') || 'Book For'}
              />
              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: myColors.neutral90,
                  marginHorizontal: -normalize(16),
                }}
              />
            </View>
          )}

          <View style={{ marginTop: normalize(16), gap: normalize(12) }}>
            {!!club?.admin && (
              <Input
                value={lessonTitle}
                onChangeText={setLessonTitle}
                placeholder={t('lesson_title_optional') || 'Title (Optional)'}
              />
            )}
            <DropdownComponent
              labelInside
              disabled={false}
              data={sportDropdownData}
              value={selectedSport}
              onValueChange={opt => {
                setSelectedSport(opt);
                setSelectedCourt('all');
              }}
              label={t('sport')}
              placeHolder={t('sport')}
            />
            {!!club?.admin && (
              <DropdownComponent
                labelInside
                disabled={false}
                data={lessonTypeDropdownData}
                value={selectedLessonTypeOption}
                onValueChange={opt =>
                  setLessonCustomTypeId(opt.value === 'default' ? undefined : opt.value)
                }
                label={t('lesson_type') || 'Lesson Type'}
                placeHolder={t('lesson_type') || 'Lesson Type'}
              />
            )}
          </View>

          {titleSection(titleSectionData[0])}
          {isDate ? (
            <View style={{ marginTop: normalize(16) }}>
              <WeeklyCalendar
                disabled={false}
                currentDate={currentDate}
                selectedDate={selectedDate}
                setCurrentDate={setCurrentDate}
                setSelectedDate={setSelectedDate}
              />

              <View style={{ marginTop: normalize(16), gap: normalize(12) }}>
                <DropdownComponent
                  disabled={false}
                  data={courtDropdownData}
                  value={courtDropdownData.find(x => x.value === selectedCourt)}
                  onValueChange={item => setSelectedCourt(item.value)}
                  label={t('court')}
                  placeHolder={t('court')}
                />
                <DropdownComponent
                  disabled={false}
                  data={durationDropdownData}
                  value={durationDropdownData.find(x => x.value === selectedDuration)}
                  onValueChange={item => setSelectedDuration(item.value)}
                  label={t('duration')}
                  placeHolder={t('duration')}
                />
                <DropdownComponent
                  disabled={false}
                  data={instructorDropdownData}
                  value={instructorDropdownData.find(x => x.value === selectedInstructor)}
                  onValueChange={item => setSelectedInstructor(item.value)}
                  label={t('instructor')}
                  placeHolder={t('instructor')}
                />
              </View>

              <Text style={styles.availableSlotsLabel}>{t('available_slots')}</Text>

              {isLoadingSlots ? (
                <Text style={styles.timeLabel}>{t('loading')}</Text>
              ) : (
                <>
                  {filteredSlotGroups.length === 0 ? (
                    <Text style={styles.timeLabel}>
                      {t('no_lesson_availability_day') || 'No lesson availability for this day.'}
                    </Text>
                  ) : null}
                  {filteredSlotGroups.length > 0 ? (
                <>
                  {filteredSlotGroups.map((group, groupIndex) => {
                    const isExpanded = !!expandedGroups[groupIndex];
                    const visibleInstructors = isExpanded
                      ? group.instructors
                      : group.instructors?.slice(0, 2) ?? [];
                    const hiddenCount =
                      (group.instructors?.length ?? 0) - visibleInstructors.length;

                    return (
                      <View
                        key={`${group.date}-${group.startTime}`}
                        style={{ marginTop: normalize(16) }}>
                        <Text style={styles.timeLabel}>
                          {formatSlotTime(group.startTime, group.endTime)}
                        </Text>

                        {visibleInstructors.map((instructor: any, i: number) => {
                          const isSelected =
                            selectedLessonSlot?.userId === instructor.userId &&
                            selectedLessonSlot?.startTime === group.startTime &&
                            selectedLessonSlot?.date === group.date;
                          const tiers = getInstructorTiers(instructor);
                          const hasTiers = tiers.length > 1;
                          const lowestTierPrice = hasTiers
                            ? Math.min(...tiers.map((tr: any) => Number(tr.price)))
                            : null;
                          const name = formatInstructorName(instructor);
                          const initials =
                            `${namePart(instructor.firstName)[0] ?? ''}${namePart(instructor.lastName)[0] ?? ''}`.toUpperCase();

                          return (
                            <Pressable
                              key={instructor.userId}
                              onPress={() =>
                                setSelectedLessonSlot({
                                  date: group.date,
                                  startTime: group.startTime,
                                  endTime: group.endTime,
                                  userId: instructor.userId,
                                  resourceId: instructor.resourceId,
                                  schedulingId: instructor.schedulingId,
                                  price: Number(instructor.price),
                                })
                              }
                              style={[styles.slotCard, isSelected && styles.slotCardSelected]}>
                              <View style={styles.slotTopRow}>
                                <View
                                  style={[
                                    styles.radioOuter,
                                    isSelected && styles.radioOuterSelected,
                                  ]}>
                                  {isSelected ? <View style={styles.radioInner} /> : null}
                                </View>

                                {instructor.profileImage ? (
                                  <FastImage
                                    source={{ uri: instructor.profileImage }}
                                    style={styles.avatarCircle}
                                  />
                                ) : (
                                  <View
                                    style={[
                                      styles.avatarCircle,
                                      { backgroundColor: avatarColors[i % avatarColors.length] },
                                    ]}>
                                    <Text style={styles.avatarInitials}>{initials}</Text>
                                  </View>
                                )}

                                <View style={{ flex: 1 }}>
                                  <Text style={styles.slotName}>{name}</Text>
                                  <Text style={styles.slotCourt}>
                                    {t('court')}: {getCourtName(instructor.resourceId)}
                                  </Text>
                                </View>

                                <Text style={styles.slotPrice}>
                                  {hasTiers ? `From $${lowestTierPrice}/h` : `$${instructor.price}/h`}
                                </Text>
                              </View>

                              {hasTiers &&
                                tiers.map((tier: any) => (
                                  <View
                                    key={`${tier.playerCountFrom}-${tier.playerCountTo}`}
                                    style={styles.tierRow}>
                                    <Text style={styles.tierLabel}>
                                      {tier.playerCountFrom} - {tier.playerCountTo}{' '}
                                      {t('number_of_players')}
                                    </Text>
                                    <Text style={styles.tierPrice}>${tier.price}/h</Text>
                                  </View>
                                ))}
                            </Pressable>
                          );
                        })}

                        {hiddenCount > 0 ? (
                          <Pressable
                            style={{ marginTop: normalize(4) }}
                            onPress={() =>
                              setExpandedGroups(prev => ({ ...prev, [groupIndex]: true }))
                            }>
                            <Text style={styles.moreInstructors}>
                              + {hiddenCount} {t('instructors')}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}
                </>
                  ) : null}

                  {filteredSlotGroups.length === 0 ? (
                    <View style={{ marginTop: filteredSlotGroups.length > 0 ? normalize(20) : normalize(8) }}>
                      {myLessonWaitlist ? (
                        <View style={styles.waitlistPendingCard}>
                          <Text style={styles.waitlistPendingStatus}>
                            {myLessonWaitlist.status === 'claim_offered'
                              ? t('lesson_waitlist_claim_ready') ||
                                'A slot opened up — claim it below before it expires!'
                              : `${t('lesson_waitlist_waiting') ||
                                  'Waiting for a matching lesson slot across'} ${myLessonWaitlist
                                  .windows?.length ?? 0} ${t('requested_times') ||
                                  'requested time(s)'} (${
                                  myLessonWaitlist.mode === 'autobook'
                                    ? t('auto_book') || 'Auto-Book'
                                    : t('notify_me') || 'Notify Me'
                                }).`}
                          </Text>
                          <View style={styles.waitlistChipsRow}>
                            {(myLessonWaitlist.windows ?? []).map((w: any, i: number) => (
                              <View key={i} style={styles.waitlistChip}>
                                <Text style={styles.waitlistChipText}>
                                  {moment(w.requestDate).format('ddd, MMM D')} · {w.startTime} -{' '}
                                  {w.endTime}
                                </Text>
                              </View>
                            ))}
                          </View>
                          {myLessonWaitlist.status === 'claim_offered' ? (
                            <View style={styles.waitlistOfferActionsRow}>
                              <Button
                                title={t('decline') || 'Decline'}
                                onPress={declineWaitlistOffer}
                                isLoading={isDecliningWaitlist}
                                disabled={isDecliningWaitlist || isClaimingWaitlist}
                                style={styles.waitlistDeclineBtn}
                                textStyle={styles.waitlistDeclineBtnTxt}
                                loadingColor={myColors.error40}
                              />
                              <Button
                                title={t('claim') || 'Claim'}
                                onPress={claimWaitlistOffer}
                                isLoading={isClaimingWaitlist}
                                disabled={isClaimingWaitlist || isDecliningWaitlist}
                                style={styles.waitlistClaimBtn}
                              />
                            </View>
                          ) : (
                            <Button
                              title={t('cancel_request') || 'Cancel request'}
                              onPress={cancelWaitlistRequest}
                              isLoading={isCancellingWaitlist}
                              disabled={isCancellingWaitlist}
                              style={{ marginTop: normalize(8) }}
                            />
                          )}
                        </View>
                      ) : (
                        <>
                          {filteredSlotGroups.length > 0 ? (
                            <Text style={styles.preferredTimesLabel}>
                              {t('request_a_lesson') || 'Request a Lesson'}
                            </Text>
                          ) : null}
                          <Text style={styles.waitlistHelperText}>
                            {filteredSlotGroups.length > 0
                              ? t('lesson_waitlist_helper_admin') ||
                                "Don't see a time that works? Pick preferred times below and we'll match the first opening."
                              : t('lesson_waitlist_helper') ||
                                "No Instructor is available in your selected times. Select every day and time that works. We'll match the first opening across all of them"}
                          </Text>

                          <Text style={styles.preferredTimesLabel}>
                            {t('preferred_times') || 'Preferred times'}
                          </Text>
                          <Text style={styles.preferredTimesHint}>
                            {t('preferred_times_hint') ||
                              'Click a start time, then an end time to select a range — or click a single slot to toggle it.'}
                          </Text>

                          {preferredSlots.length ? (
                            <View style={styles.lessonSlotGrid}>
                              {preferredSlots.map(slot => {
                                const inWindow = isSlotInSelectedWindows(slot);
                                const isPending = pendingRangeStart?.from === slot.from;
                                return (
                                  <Pressable
                                    key={slot.from}
                                    onPress={() => onPreferredSlotPress(slot)}
                                    style={[
                                      styles.timeBox,
                                      isPending && styles.timeBoxPending,
                                      inWindow && styles.timeBoxSelected,
                                    ]}>
                                    <Text
                                      style={[
                                        styles.timeTxt,
                                        inWindow && styles.timeTxtSelected,
                                      ]}>
                                      {slot.time}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          ) : (
                            <Text style={styles.timeLabel}>{t('no_work_hours')}</Text>
                          )}

                          {selectedWindows.length > 0 ? (
                            <>
                              <View style={styles.windowsSummaryBox}>
                                <Text style={styles.windowsSummaryHeader}>
                                  {selectedWindows.length}{' '}
                                  {t('time_windows_selected') || 'Time Windows Selected'}:
                                </Text>
                                <View style={styles.windowsSummaryRow}>
                                  {selectedWindows.map((w, i) => (
                                    <React.Fragment key={i}>
                                      <Text style={styles.windowsSummaryText}>
                                        {moment(w.date).format('ddd, MMM D')} - {w.startTime} to{' '}
                                        {w.endTime}
                                      </Text>
                                      {i < selectedWindows.length - 1 ? (
                                        <View style={styles.windowsSummaryDot} />
                                      ) : null}
                                    </React.Fragment>
                                  ))}
                                </View>
                              </View>
                              {shortWindowExists ? (
                                <Text style={styles.windowWarningText}>
                                  {`${t('window_too_short_warning') ||
                                    'None of your selected windows are long enough for a'} ${
                                    durationDropdownData.find(d => d.value === selectedDuration)
                                      ?.label
                                  } ${t('lesson_pick_shorter') ||
                                    'lesson — pick a shorter duration or widen a window.'}`}
                                </Text>
                              ) : null}
                            </>
                          ) : null}

                          <View style={{ marginTop: normalize(12), gap: normalize(10) }}>
                            <Pressable
                              onPress={() => setWaitlistMode('autobook')}
                              style={[
                                styles.lessonOptionCard,
                                waitlistMode === 'autobook' && styles.lessonOptionCardSelected,
                              ]}>
                              <View style={styles.lessonOptionHeaderRow}>
                                <View
                                  style={[
                                    styles.radioOuter,
                                    waitlistMode === 'autobook' && styles.radioOuterSelected,
                                  ]}>
                                  {waitlistMode === 'autobook' ? (
                                    <View style={styles.radioInner} />
                                  ) : null}
                                </View>
                                <Text style={styles.lessonOptionTitle}>
                                  {t('auto_book') || 'Auto-Book'}
                                </Text>
                                <View style={styles.lessonOptionBadge}>
                                  <Text style={styles.lessonOptionBadgeText}>
                                    {t('recommended') || 'Recommended'}
                                  </Text>
                                </View>
                              </View>
                              <Text style={styles.lessonOptionSubtitle}>
                                {t('auto_book_subtitle') || 'Book it the moment it opens'}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setWaitlistMode('notify')}
                              style={[
                                styles.lessonOptionCard,
                                waitlistMode === 'notify' && styles.lessonOptionCardSelected,
                              ]}>
                              <View style={styles.lessonOptionHeaderRow}>
                                <View
                                  style={[
                                    styles.radioOuter,
                                    waitlistMode === 'notify' && styles.radioOuterSelected,
                                  ]}>
                                  {waitlistMode === 'notify' ? (
                                    <View style={styles.radioInner} />
                                  ) : null}
                                </View>
                                <Text style={styles.lessonOptionTitle}>
                                  {t('notify_me') || 'Notify Me'}
                                </Text>
                              </View>
                              <Text style={styles.lessonOptionSubtitle}>
                                {t('notify_me_subtitle') || 'Ping me if a pick opens up'}
                              </Text>
                            </Pressable>
                          </View>

                          {waitlistMode === 'autobook' ? (
                            <View style={{ marginTop: normalize(12) }}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={styles.instructorSectionTitle}>
                                  {t('payment_card') || 'Payment card'}
                                </Text>
                                <Pressable
                                  onPress={handleAddWaitlistCard}
                                  disabled={isAddingWaitlistCard}
                                  style={styles.addNewCardBtn}>
                                  <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                                  <Text style={styles.addNewCardText}>{t('add_new') || 'Add new'}</Text>
                                </Pressable>
                              </View>

                              {isLoadingWaitlistCards || isAddingWaitlistCard ? (
                                <Text style={styles.timeLabel}>{t('loading')}</Text>
                              ) : waitlistSavedCards.length ? (
                                waitlistSavedCards.map((card: any) => {
                                  const isSelected = selectedWaitlistCard?.id === card.id;
                                  return (
                                    <Pressable
                                      key={card.id}
                                      onPress={() => setSelectedWaitlistCard(isSelected ? null : card)}
                                      style={[
                                        styles.matchLinkRow,
                                        isSelected && styles.matchLinkRowSelected,
                                      ]}>
                                      <View style={styles.matchRadioOuter}>
                                        {isSelected ? <View style={styles.matchRadioInner} /> : null}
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
                                })
                              ) : (
                                <Text style={styles.instructorEmptyText}>
                                  {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                                </Text>
                              )}
                            </View>
                          ) : null}
                        </>
                      )}
                    </View>
                  ) : null}
                </>
              )}
            </View>
          ) : null}

          {titleSection(titleSectionData[1])}
          {isRentals ? (
            <FlatList
              data={visibleRentals}
              scrollEnabled={false}
              renderItem={renderRentalItem}
              keyExtractor={item => item.id.toString()}
              contentContainerStyle={{ marginTop: normalize(8), marginBottom: normalize(24) }}
              ListHeaderComponent={() => (
                <Text style={[componentStyles.text14reg40, { marginBottom: 5 }]}>{t('rentals_title')}</Text>
              )}
            />
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {titleSection(titleSectionData[2])}
          {isPlayers ? (
            <>
              <AddPlayers
                selectedItems={selectedPlayers}
                onPressRemove={removePlayerHandler}
                onSelect={onSelectPlayerHandler}
                search={loadMembers}
                checkMembership={checkMembershipForPlayer}
              />

              {clubInfo?.allowGuest ? (
                <>
                  {clubInfo?.allowGuest == 1 ? (
                    <ROW mt={24} row style={{ gap: 14 }} aligncenter justifybetween>
                      <ROW
                        flex
                        h={32}
                        aligncenter
                        justifycenter
                        br={4}
                        row
                        bg={
                          club?.passCount - guestsData?.length > 0
                            ? myColors['success95']
                            : myColors['error95']
                        }>
                        <TitleText
                          size={14}
                          weight={500}
                          color={
                            club?.passCount - guestsData?.length > 0
                              ? myColors['success30']
                              : myColors['error40']
                          }>
                          Guest Passes:{' '}
                        </TitleText>
                        <TitleText
                          size={14}
                          weight={700}
                          color={
                            club?.passCount - guestsData?.length > 0
                              ? myColors['success30']
                              : myColors['error40']
                          }>
                          {club?.passCount - guestsData?.length}
                        </TitleText>
                      </ROW>
                      <Pressable
                        style={{ flexDirection: 'row', flex: 1 }}
                        onPress={() => navigation.navigate('GuestPass')}>
                        <ROW row bg={'#EBF9FF'} aligncenter justifycenter br={4} h={32} flex>
                          <TitleText size={14} weight={600} color={myColors['primary']}>
                            Buy pass
                          </TitleText>
                          <ChevronRight color={myColors['primary']} />
                        </ROW>
                      </Pressable>
                    </ROW>
                  ) : null}
                  <Pressable
                    disabled={
                      (clubInfo?.allowGuest == 1 &&
                        guestsData.length >= (membershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0)) ||
                      (clubInfo?.allowGuest == 1 && club?.passCount < guestsData?.length)
                    }
                    onPress={handleAddGuest}
                    style={[
                      commonStyles.addContainer,
                      { flexDirection: langStyle.flexDirection, height: normalize(48), marginTop: 0 },
                    ]}>
                    {(() => {
                      const guestLimit = membershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0;
                      const canAdd =
                        (clubInfo?.allowGuest == 1 && guestsData.length < guestLimit) ||
                        (clubInfo?.allowGuest == 1 && club?.passCount > guestsData?.length);
                      return (
                        <>
                          <Plus
                            color={canAdd ? myColors.primary : myColors.neutral70}
                            style={{ marginStart: normalize(8) }}
                          />
                          <Text
                            style={[
                              commonStyles.addTxt,
                              { fontSize: normalize(14), color: canAdd ? myColors.primary : myColors.neutral70 },
                            ]}>
                            {t('add_guest')}
                          </Text>
                        </>
                      );
                    })()}
                  </Pressable>

                  <FlatList
                    data={guestsData}
                    scrollEnabled={false}
                    showsVerticalScrollIndicator={false}
                    keyExtractor={(item, index) => index?.toString()}
                    contentContainerStyle={{ gap: 16, marginBottom: normalize(24) }}
                    renderItem={({ item, index }) => (
                      <View key={index} style={{ gap: normalize(8) }}>
                        <Input
                          value={item.firstName}
                          placeholder={t('first_name')}
                          onChangeText={val => handleInputChange(index, 'firstName', val)}
                        />
                        <Input
                          value={item.lastName}
                          placeholder={t('last_name')}
                          onChangeText={val => handleInputChange(index, 'lastName', val)}
                        />
                        <DropdownComponent
                          disabled={false}
                          data={genders.map(g => ({ value: g.code, label: g.description }))}
                          value={
                            item.genderCode
                              ? {
                                value: item.genderCode,
                                label: genders.find(g => g.code === item.genderCode)?.description ?? item.genderCode,
                              }
                              : undefined
                          }
                          onValueChange={selected => handleInputChange(index, 'genderCode', selected.value)}
                          label={t('gender')}
                          placeHolder={t('gender')}
                        />
                        <Input
                          value={item.phone}
                          keyboardType="numeric"
                          placeholder={t('phone_number')}
                          containerStyle={{ marginTop: normalize(8) }}
                          onChangeText={val => handleInputChange(index, 'phone', val)}
                        />
                        {item.phone !== '' && !validateGuestPhone(item.phone) && (
                          <Text style={{ color: myColors.error, fontSize: normalize(12) }}>
                            {t('invalid_inputs')}
                          </Text>
                        )}
                        <Input
                          value={item.email}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          placeholder={t('email')}
                          onChangeText={val => handleInputChange(index, 'email', val)}
                        />
                        {item.email !== '' && !validateGuestEmail(item.email) && (
                          <Text style={{ color: myColors.error, fontSize: normalize(12) }}>
                            {t('email_not_valid')}
                          </Text>
                        )}
                        <View style={[styles.dueContainer, { flexDirection: langStyle.flexDirection }]}>
                          <Text style={componentStyles.text14reg40}>
                            {t('due')}: ${membershipInfo?.guestCost ?? clubInfo?.guestCost ?? 0}
                          </Text>
                          <Pressable style={styles.trashCon} onPress={() => handleDeleteGuest(index)}>
                            <TrashSvg />
                          </Pressable>
                        </View>
                      </View>
                    )}
                  />
                </>
              ) : null}
            </>
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {titleSection(titleSectionData[3])}
          {isCheckout ? (
            <>
              <CheckOut
                subTotal={subTotal}
                rentalTotal={rentalTotal}
                rentalsCount={rentalsCount}
                guestTotal={guestTotal}
                coachPricePerHour={coachPricePerHour}
                coachPlayerCount={coachPlayerCount}
                isCourt
                taxAmount={taxAmount}
                taxIncluded={taxIncluded}
                taxQuote={taxQuote}
                breakdown={checkoutBreakdown}
                creditApplied={creditApplied}
              />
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
                showFree={canManageReservation}
                isAdmin={!!club?.admin}
              />
              {allowClubCredit && !isCreditLoading && creditBalance <= 0 ? (
                <View style={styles.zeroCreditRow}>
                  <Text style={styles.paymentCardLabel}>
                    {t('club_credit')}{' '}
                    <Text style={styles.paymentCardExpiry}>
                      {`($0.00 ${t('credit_available')})`}
                    </Text>
                  </Text>
                  <Switch value={false} disabled />
                </View>
              ) : null}
              {paymentType === 2 &&
              payableTotal > 0 &&
              !(useCredit && creditBalance >= payableTotal) ? (
                <View style={styles.checkoutCardSection}>
                  <View style={styles.checkoutCardHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.instructorSectionTitle}>{t('payment_card')}</Text>
                      <Text style={styles.paymentCardExpiry}>{t('payment_card_subtitle')}</Text>
                    </View>
                    <Pressable
                      onPress={handleAddWaitlistCard}
                      disabled={isAddingWaitlistCard}
                      style={styles.addNewCardBtn}>
                      <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                      <Text style={styles.addNewCardText}>{t('add_new')}</Text>
                    </Pressable>
                  </View>
                  {isLoadingWaitlistCards || isAddingWaitlistCard ? (
                    <Spinner color={myColors.primary} />
                  ) : waitlistSavedCards.length ? (
                    <>
                      {waitlistSavedCards.map((card: any) => {
                        const isSelected = checkoutCardId === card.id;
                        return (
                          <Pressable
                            key={card.id}
                            onPress={() => setCheckoutCardId(isSelected ? null : card.id)}
                            style={[styles.matchLinkRow, isSelected && styles.matchLinkRowSelected]}>
                            <View style={styles.matchRadioOuter}>
                              {isSelected ? <View style={styles.matchRadioInner} /> : null}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.paymentCardLabel}>
                                {card.label ?? `•••• ${card.last4}`}
                              </Text>
                              {card.exp ? (
                                <Text style={styles.paymentCardExpiry}>
                                  {t('expires')} {card.exp}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>
                        );
                      })}
                      {checkoutCard ? (
                        <View style={styles.cardConfirmRow}>
                          <Text style={styles.cardConfirmText}>✓ {t('card_selected_confirm')}</Text>
                          <Pressable onPress={() => setCheckoutCardId(null)}>
                            <Text style={styles.useFormInsteadText}>{t('use_form_instead')}</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Text style={styles.instructorEmptyText}>{t('no_saved_cards')}</Text>
                      <Button
                        title={t('add_a_card')}
                        onPress={handleAddWaitlistCard}
                        disabled={isAddingWaitlistCard}
                        style={{ marginTop: normalize(12) }}
                      />
                    </>
                  )}
                </View>
              ) : null}
            </>
          ) : (
            <View style={{ height: normalize(24) }} />
          )}
        </View>
      </ScrollLayout>

      <View style={homeStyles.footer}>
        <View style={{ flexDirection: 'row', gap: normalize(12), paddingVertical: normalize(10) }}>
          <Button
            title={t('cancel')}
            style={[styles.cancelBtn, { paddingHorizontal: normalize(16) }]}
            textStyle={{ color: myColors.primary }}
            onPress={() => navigation.goBack()}
          />
          {isWaitlistAction && myLessonWaitlist ? null : (
            <Button
              title={
                isWaitlistAction
                  ? t('submit_lesson_request') || 'Submit Lesson Request'
                  : t('book')
              }
              style={{ flex: 1, paddingHorizontal: normalize(6) }}
              textStyle={{ fontSize: normalize(14) }}
              numberOfLines={1}
              adjustsFontSizeToFit
              isLoading={isWaitlistAction ? isSubmittingWaitlist : isSubmit}
              disabled={
                (canManageReservation && !reserveFor) ||
                (isWaitlistAction
                  ? isSubmittingWaitlist ||
                    !selectedWindows.length ||
                    shortWindowExists ||
                    (waitlistMode === 'autobook' && !selectedWaitlistCard)
                  : !selectedLessonSlot ||
                    isSubmit ||
                    (paymentType !== 5 &&
                      paymentType !== 1 &&
                      paymentModelId !== 3 &&
                      paymentModelId !== 0 &&
                      !membershipInfo &&
                      !allowNonMemberBypass) ||
                    (payableTotal > 0 && payableTotal < 0.5 && paymentType === 2))
              }
              onPress={isWaitlistAction ? submitWaitlistRequest : () => reserveHandler(paymentType)}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default BookLesson;

const styles = StyleSheet.create({
  dashedLine: {
    flex: 1,
    height: 0,
    marginHorizontal: normalize(8),
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: myColors.neutral90,
  },
  availableSlotsLabel: {
    marginTop: normalize(16),
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  timeLabel: {
    marginBottom: normalize(8),
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  slotCard: {
    borderWidth: 1,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(8),
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
  },
  slotCardSelected: {
    borderColor: myColors.primary,
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 2,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: myColors.primary,
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  avatarCircle: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(18),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
    overflow: 'hidden',
  },
  avatarInitials: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  slotName: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  slotCourt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  slotPrice: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  tierRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: normalize(8),
    paddingLeft: normalize(46),
  },
  tierLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  tierPrice: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  moreInstructors: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  cancelBtn: {
    backgroundColor: myColors.white,
  },
  trashCon: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
  },
  dueContainer: {
    gap: normalize(16),
    alignItems: 'center',
    marginTop: normalize(12),
    justifyContent: 'flex-end',
  },
  waitlistHelperText: {
    marginTop: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  preferredTimesLabel: {
    marginTop: normalize(16),
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  preferredTimesHint: {
    marginTop: normalize(2),
    marginBottom: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  lessonSlotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  timeBox: {
    width: '31%',
    height: normalize(48),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral95,
    backgroundColor: myColors.gray10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeBoxPending: {
    borderColor: myColors.primary,
  },
  timeBoxSelected: {
    backgroundColor: myColors.primary60,
    borderColor: myColors.primary60,
  },
  timeTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  timeTxtSelected: {
    color: myColors.white,
  },
  windowsSummaryBox: {
    marginTop: normalize(12),
    padding: normalize(16),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    gap: normalize(8),
  },
  windowsSummaryHeader: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  windowsSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(6),
  },
  windowsSummaryDot: {
    width: normalize(4),
    height: normalize(4),
    borderRadius: normalize(2),
    backgroundColor: myColors.neutral,
  },
  windowsSummaryText: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  windowWarningText: {
    marginTop: normalize(6),
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.error40,
  },
  lessonOptionCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    backgroundColor: myColors.white,
    gap: normalize(6),
  },
  lessonOptionCardSelected: {
    borderColor: myColors.primary,
    backgroundColor: '#EDECFF',
  },
  lessonOptionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  lessonOptionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  lessonOptionBadge: {
    backgroundColor: myColors.primary90,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  lessonOptionBadgeText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  lessonOptionSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginLeft: normalize(28),
  },
  waitlistPendingCard: {
    marginTop: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(8),
    padding: normalize(12),
    backgroundColor: '#EDECFF',
    gap: normalize(8),
  },
  waitlistPendingStatus: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  waitlistOfferActionsRow: {
    flexDirection: 'row',
    gap: normalize(10),
    marginTop: normalize(8),
  },
  waitlistDeclineBtn: {
    flex: 1,
    marginVertical: 0,
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.error40,
  },
  waitlistDeclineBtnTxt: {
    color: myColors.error40,
  },
  waitlistClaimBtn: {
    flex: 1,
    marginVertical: 0,
    backgroundColor: myColors.success30,
  },
  waitlistChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
  },
  waitlistChip: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
  },
  waitlistChipText: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  instructorSectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  instructorEmptyText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral40,
    marginTop: normalize(6),
  },
  addNewCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  addNewCardText: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  matchLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(10),
    marginTop: normalize(8),
    backgroundColor: myColors.white,
  },
  matchLinkRowSelected: {
    borderColor: myColors.primary,
    backgroundColor: '#EDECFF',
  },
  matchRadioOuter: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(9),
    borderWidth: 1.5,
    borderColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchRadioInner: {
    width: normalize(9),
    height: normalize(9),
    borderRadius: normalize(4.5),
    backgroundColor: myColors.primary,
  },
  paymentCardLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  paymentCardExpiry: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  zeroCreditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
  },
  checkoutCardSection: {
    marginTop: normalize(8),
    paddingHorizontal: normalize(16),
    gap: normalize(8),
  },
  checkoutCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: normalize(8),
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
});
