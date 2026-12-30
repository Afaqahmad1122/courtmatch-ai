import moment from 'moment';
import homeStyles from './style';
import commonStyles from '../profile/style';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Counter from '../../components/Counter';
import Input from '../../components/TextInput';
import Spinner from '../../components/Spinner';
import {
  filterLessonOverlaySlots,
  isLessonOverlayFilterActive,
  LessonWindow,
} from './lessonOverlaySlots';
import { pickSlotRange, slotIndexAtPoint } from './slotRange';
import Toast from 'react-native-toast-message';
import MyHeader from '../../components/MyHeader';
import { myColors } from '../../constants/theme';
import Checkbox from '../../components/CheckBox';
import CheckOut from '../../components/CheckOut';
import PaymentMethodSelector from '../../components/PaymentMethodSelector';
import {
  RentalsData,
  matchTypes,
  DEFAULT_LESSON_COLOR,
  DEFAULT_RESERVATION_COLOR,
} from '../../constants/data';
import { parseCalendarColors } from '../../utils/calendarColors';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalize } from '../../utils/responsive';
import { hourlyItemCost, rentalPriceLabel } from '../../utils/rentalPricing';
import { useClubInstructors } from '../../hooks/useClubInstructors';
import {
  filterRentalsForCourt,
  findEditInstructor,
  planEditPayment,
  shouldShowGatedSlots,
  withoutInstructorPlayer,
} from './reservationEditHelpers';
import { isReservationOnlySport } from '../../utils/sportRestrictions';
import { useAppSelector } from '../../redux/hooks';
import useTaxQuote from '../../hooks/useTaxQuote';
import { ScreenProp } from '../../navigation/types';
import componentStyles from '../../components/style';
import AddPlayers from '../../components/AddPlayers';
import ReserveForPicker from '../../components/ReserveForPicker';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import FastImage from '@d11/react-native-fast-image';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import ScrollLayout from '../../components/ScrollLayout';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useNavigation } from '@react-navigation/native';
import WeeklyCalendar from '../../components/WeeklyCalendar';
import GatedTimeSportSection from '../../components/GatedTimeSportSection';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import LoadingOverlay from '../../components/loading/LoadingOverlay';
import {
  ArrowRightSvg,
  CalendarSvg,
  ChevronDownSvg,
  CourtSvg,
  CrossSvg,
  PlusSvg,
  TrashSvg,
} from '../../assets/icons';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import {
  setIsLoading,
  setIsRefreshing,
} from '../../redux/actions/generalActions';
import DropdownComponent, {
  DropdownItem,
} from '../../components/DropdownComponent';
import {
  FlatList,
  LayoutChangeEvent,
  ListRenderItem,
  Pressable,

  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  getCourtTimesResType,
  GetResourcesRentalsType,
  GetSingleReservationResType,
  memberResType,
} from '../../services/V1/response';
import {
  addReservationCourtAction,
  cancelReservationAction,
  ensureGameForEventAction,
  addUserToEventAction,
  getCreditBalanceAction,
  confirmUserCardAction,
  getCoachesAvailableForSlotAction,
  getFacilityAvailableLessonSlotsAction,
  getFacilityAction,
  getFacilityCoachAction,
  getInstructorRankingAction,
  getUserCardsAction,
  setupMemberCardAction,
  setupSelfCardAction,
  getFacilityMembersAction,
  getFacilityMembersSearchAction,
  getGendersAction,
  getMyMatchesWithoutReservationAction,
  getReservationInfoAction,
  getReservedCourtTimesAction,
  getResourcesCourtsAction,
  getResourcesRentalsAction,
  getUserInvolvedReservationsAction,
  initiateSplitPaymentAction,
  initiateReservationEditSplitPaymentAction,
  previewReservationEditAction,
  checkEmailAvailabilityAction,
  updateReservationCourtAction,
  userClubsAction,
} from '../../services/V1/actions';
import {
  convertToTimeStamp,
  generateCourtTime,
  generateCourtTime2,
  getStartAndEndTimes,
  goBackHandler,
  isTodayNull,
  Logger,
  maxReserveToNumber,
  mergeAvailabilityWindows,
  formatFullName,
} from '../../utils/functions';
import GuestFormModal, { GuestFormValues } from '../../components/GuestFormModal';
import {
  FACILITY_MEMBER_EMAIL_MESSAGE,
  getGuestEmailConflict,
  isReservationGuestComplete,
  normalizeGuestEmail,
  upsertAt,
} from '../checkins/guestUtils';
import { initStripe, useStripe } from '@stripe/stripe-react-native';
import API from '../../services/V1/axios';
import { setUserClubs } from '../../redux/actions/userActions';
import { setClubInfo } from '../../redux/actions/clubActions';
import TitleText from '../../components/TitleText';
import ROW from '../../components/ROW';
import ChevronRight from '../../assets/icons/svg/ChevronRight';
import Plus from '../../assets/icons/svg/Plus';

export interface TimesItemType {
  id: number;
  time: string;
  from: string;
  to: string;
  available: boolean;
  reserved: boolean;
}

interface GuestType {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  genderCode: string;
}

/**
 * Helper function to extract reservation data from API response
 * API returns [userInfo[], reservationData]
 */
type CoachAvailabilitySlot = {
  from: string;
  to: string;
  schedulingId?: number;
  resourceId?: number;
  sportId?: number;
};

const buildCoachAvailabilityByDay = (
  coachData: any,
): Record<number, CoachAvailabilitySlot[]> => {
  const byDay: Record<number, CoachAvailabilitySlot[]> = {};
  (coachData?.availability ?? []).forEach((a: any) => {
    const slots: CoachAvailabilitySlot[] = (a.timeSlots ?? [])
      .filter((s: any) => !s.isSpecificDate)
      .map((s: any) => {
        const fromRaw = String(s.startTime || s.from || '');
        const toRaw = String(s.endTime || s.to || '');
        const from = moment(fromRaw, ['HH:mm:ss', 'HH:mm', 'H:mm']).format('HH:mm');
        const to = moment(toRaw, ['HH:mm:ss', 'HH:mm', 'H:mm']).format('HH:mm');
        return {
          from: from === 'Invalid date' ? fromRaw.slice(0, 5) : from,
          to: to === 'Invalid date' ? toRaw.slice(0, 5) : to,
          schedulingId: s.schedulingId != null ? Number(s.schedulingId) : undefined,
          resourceId:
            s.resource?.id != null
              ? Number(s.resource.id)
              : s.resourceId != null
                ? Number(s.resourceId)
                : undefined,
          sportId:
            s.resource?.sportId != null ? Number(s.resource.sportId) : undefined,
        };
      })
      .filter((s: CoachAvailabilitySlot) => s.from && s.to && s.from < s.to);
    if (slots.length) byDay[Number(a.dayOfWeek)] = slots;
  });
  return byDay;
};

const extractReservationFromResponse = (res: any) => {
  if (Array.isArray(res)) {
    return res[1]; // Return the reservation data from the array
  }
  if (res?.data && Array.isArray(res.data)) {
    return res.data[1]; // Handle wrapped response
  }
  return res?.data ?? res; // Fallback
};

// The users[] array on the reservation itself is thin ({id, userId, confirmed, ...}) —
// full profile fields (firstName, lastName, profileImage) live in this side-list instead.
const extractUserInfoListFromResponse = (res: any) => {
  if (Array.isArray(res)) return res[0] ?? [];
  if (res?.data && Array.isArray(res.data)) return res.data[0] ?? [];
  return [];
};

const ReserveCourt = ({ route }: any) => {
  const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();
  const {
    courtsDropdown,
    item = null,
    isLesson = false,
    bookAsInstructor = false,
    selectedDate = null,
    selectedTime: time = null,
    selectedEndTime = null,
    selectedCourt: court = null,
    refetch = () => { },
    schedulingId = undefined,
    schedulingItem = undefined,
    onReserved = undefined,
    challengeTeams = null,
    challengeUserInfos = [],
    challengeGameId = undefined,
    hideLessonTab = false,
    hideCourtPicker = false,
    fromOverlay = false,
    instructorWindows = null,
  } = route.params;
  const navigation = useNavigation<ScreenProp>();
  const isChallenge = Array.isArray(challengeTeams) && challengeTeams.length > 0;

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const { clubInfo, clubCourts, sports, sportsLevel } = useAppSelector(
    state => state.clubReducer,
  );
  const { userInfo, userClubs, userMemberships } = useAppSelector(
    state => state.userReducer,
  );

  const club = userClubs.find(x => x.facilityId == clubInfo.id);
  const isInstructor = Number(club?.roleId) === 9;
  const isReservationAdmin = Number(club?.admin) === 1;
  const { canManageReservation } = useFacilityPermission();

  const showReserveFor =
    (canManageReservation || bookAsInstructor || isInstructor) &&
    !item &&
    !isChallenge;
  const [reserveFor, setReserveFor] = useState<memberResType | null>(null);
  const [reserveForIsNew, setReserveForIsNew] = useState(false);
  const [reserveForIsGuest, setReserveForIsGuest] = useState(false);
  const [reserveForMembershipLabel, setReserveForMembershipLabel] = useState<
    string | undefined
  >(undefined);
  
  const [instructorScheduling, setInstructorScheduling] = useState<any>(null);
  // Separate from instructorAvailByDay, which is only built for the
  // instructor's own "Add New Lesson" flow and also drives its date picker.
  const [pickedInstructorAvailByDay, setPickedInstructorAvailByDay] = useState<
    Record<number, CoachAvailabilitySlot[]>
  >({});
  const [instructorAvailByDay, setInstructorAvailByDay] = useState<
    Record<
      number,
      {
        from: string;
        to: string;
        schedulingId?: number;
        resourceId?: number;
        sportId?: number;
      }[]
    >
  >({});
  const didInitInstructorDate = useRef(false);
 
  const [scheduleLockActive, setScheduleLockActive] = useState(
    !!schedulingItem && !bookAsInstructor,
  );
  const activeScheduling =
    (scheduleLockActive ? schedulingItem : null) ?? instructorScheduling;
  const activeSchedulingId =
    (scheduleLockActive ? schedulingId : null) ?? instructorScheduling?.id;
  const instructorAvailableDays = Object.keys(instructorAvailByDay).map(Number);
  const { isLoading } = useAppSelector(state => state.generalReducer);
  const currentDay = moment().format('YYYY-MM-DD');

  const paymentModelId = clubInfo?.paymentModelId ?? 0;
  const allowNonMemberBypass =
    paymentModelId === 2 && !!(clubInfo?.allowNonMember);
  const allowClubCredit =
    paymentModelId !== 1 && clubInfo?.allowClubCredit !== false;

  const [endTime, setEndTime] = useState(0);
  const [isDate, setIsDate] = useState(true);

  const [reservationTab, setReservationTab] = useState<'court' | 'lesson'>(() =>
    schedulingItem || fromOverlay ? 'lesson' : 'court',
  );
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState(0);
  const [isSubmit, setIsSubmit] = useState(false);
  const [showGuestErrors, setShowGuestErrors] = useState(false);
  const [guestModalIndex, setGuestModalIndex] = useState<number | null>(null);
  const [isRentals, setIsRentals] = useState(false);
  const [isPlayers, setIsPlayers] = useState(isChallenge);
  const [isCheckout, setIsCheckout] = useState(true);
  const [isWorkHours, setIsWorkHours] = useState(false);
  const [paymentType, setPaymentType] = useState(
    paymentModelId === 1 ? 3 : 2,
  );
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);
  const [currentDate, setCurrentDate] = useState(selectedDate ?? currentDay);
  const [rentalsCost, setRentalsCost] = useState<string>('0');

 
  // Re-verified against a fresh court fetch below, in case the admin hid this
  // court after courtsDropdown/clubCourts were loaded.
  const [selectedCourtActive, setSelectedCourtActive] = useState(true);
  const [matchesWithoutReservation, setMatchesWithoutReservation] = useState<
    any[]
  >([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [linkedMatch, setLinkedMatch] = useState<any>(null);
  const [linkedGameId, setLinkedGameId] = useState<number | null>(null);
  const [isLinkingMatch, setIsLinkingMatch] = useState(false);
  const [linkedMatchPlayerIds, setLinkedMatchPlayerIds] = useState<number[]>(
    [],
  );

  const [playerMembershipMap, setPlayerMembershipMap] = useState<
    Record<number, boolean>
  >({});
  const [genders, setGenders] = useState<{ code: string; description: string }[]>(
    [
      { code: 'M', description: 'Male' },
      { code: 'F', description: 'Female' },
      { code: 'N', description: 'Non-binary' },
    ],
  );

  const [guestsData, setGuestsData] = useState<GuestType[]>(
    item
      ? (item?.guests ?? []).map((x: any) => {
        const u = x.guestUser;
        const legacyFirst = x.name?.split?.(/\s+/)?.[0] ?? '';
        const legacyRest =
          x.name && x.name.includes(' ')
            ? x.name.split(/\s+/).slice(1).join(' ')
            : '';
        return {
          firstName: x.firstName ?? u?.firstName ?? legacyFirst,
          lastName: x.lastName ?? u?.lastName ?? legacyRest,
          phone: x.phone ?? u?.phone ?? '',
          email: x.email ?? u?.email ?? '',
          genderCode: x.genderCode ?? u?.gender?.code ?? '',
        };
      })
      : [],
  );
  const [courtTimes, setCourtTimes] = useState<TimesItemType[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(
    item
      ? moment(item.startTime).format('YYYY-MM-DD')
      : selectedDate ?? currentDay,
  );
  const [rentals, setRentals] = useState<GetResourcesRentalsType[]>(
    item?.supplements ?? [],
  );
  const slotTimeFormat = clubInfo?.timeFormat == 24 ? 24 : 12;
  const format = slotTimeFormat === 24 ? 'HH:mm' : 'h:mm A';

  const [selectedTimes, setSelectedTimes] = useState<TimesItemType[]>(
    item
      ? [
        {
          available: true,
          from: moment(item.startTime).format('HH:mm'),
          time: `${moment(item.startTime).format(format)} - ${moment(
            item.endTime,
          ).format(format)}`,
          to: moment(item.endTime).format('HH:mm'),
        },
      ]
      : schedulingItem
        ? []
        : time
          ? [
            {
              available: true,
              from: time,
              time: `${moment(selectedDay + ' ' + time).format(
                format,
              )} - ${moment(selectedDay + ' ' + time)
                .add(30, 'minutes')
                .format(format)}`,
              to: moment(selectedDay + ' ' + time)
                .add(30, 'minutes')
                .format('HH:mm'),
            },
          ]
          : [],
  );
  const [CourtsItems, setCourtsItems] = useState<DropdownItem<string>[]>([]);
  const [selectedCourt, setSelectedCourt] = useState<DropdownItem<string>>();
  const userPickedCourtRef = useRef(false);
  const slotGridWidthRef = useRef(0);
  const dragAnchorRef = useRef<TimesItemType | null>(null);
  const dragContextRef = useRef<{
    slots: TimesItemType[];
    max?: number | null;
  }>({slots: [], max: null});
  const onSlotGridLayout = useCallback((e: LayoutChangeEvent) => {
    slotGridWidthRef.current = e.nativeEvent.layout.width;
  }, []);
  const slotDragGesture = useMemo(() => {
    const slotAt = (x: number, y: number) => {
      const {slots} = dragContextRef.current;
      const index = slotIndexAtPoint(
        x,
        y,
        slotGridWidthRef.current,
        normalize(40),
        8,
        2,
        slots.length,
      );
      return index >= 0 ? slots[index] : null;
    };
    return Gesture.Pan()
      .runOnJS(true)
      .activateAfterLongPress(250)
      .onStart(e => {
        const slot = slotAt(e.x, e.y);
        dragAnchorRef.current = slot?.available ? slot : null;
        if (dragAnchorRef.current) setSelectedTimes([dragAnchorRef.current]);
      })
      .onUpdate(e => {
        const anchor = dragAnchorRef.current;
        const slot = slotAt(e.x, e.y);
        if (!anchor || !slot) return;
        const range = pickSlotRange(
          dragContextRef.current.slots,
          [anchor],
          slot,
          dragContextRef.current.max,
        );
        if (!range) return;
        setSelectedTimes(prev =>
          prev.length === range.length &&
          prev[0]?.from === range[0].from &&
          prev[prev.length - 1]?.from === range[range.length - 1].from
            ? prev
            : range,
        );
      })
      .onFinalize(() => {
        dragAnchorRef.current = null;
      });
  }, []);
  const showMatchLinkSection =
    !item &&
    !isChallenge &&
    !bookAsInstructor &&
    !hideCourtPicker &&
    selectedCourtActive &&
    !isReservationOnlySport(selectedCourt?.sportId);
  const showAdminReservationFields =
    isReservationAdmin && !isChallenge && !bookAsInstructor && !hideCourtPicker;
  const [reservationTitle, setReservationTitle] = useState(item?.title ?? '');
  const [reservationSportFilter, setReservationSportFilter] = useState<
    DropdownItem<string> | undefined
  >(() => {
    const sportId = item?.resource?.sportId;
    if (sportId == null) return undefined;
    const s = sports?.find((sp: any) => Number(sp.id) === Number(sportId));
    return s ? { value: String(s.id), id: s.id, label: s.name } : undefined;
  });
  const [reservationCustomTypeId, setReservationCustomTypeId] = useState<
    string | undefined
  >(item?.customTypeId != null ? String(item.customTypeId) : undefined);
  const [reservationEventTypeId, setReservationEventTypeId] = useState<
    number | undefined
  >(item?.eventTypeId ?? undefined);

  // Defends against a hidden (status: 0) court still being reachable here via a
  // stale courtsDropdown/clubCourts list — re-check the live status directly.
  useEffect(() => {
    if (!selectedCourt?.id || !clubInfo?.id) {
      setSelectedCourtActive(true);
      return;
    }
    let cancelled = false;
    getResourcesCourtsAction({ clubId: clubInfo.id }).then(res => {
      if (cancelled) return;
      const list = res?.data ?? (Array.isArray(res) ? res : []);
      const match = Array.isArray(list)
        ? list.find((c: any) => Number(c.id) === Number(selectedCourt.id))
        : null;
      setSelectedCourtActive(match ? match.status === 1 : true);
    }).catch(() => {
      if (!cancelled) setSelectedCourtActive(true);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedCourt?.id, clubInfo?.id]);
  // Set by GatedTimeSportSection (hideCourtPicker flow) when the member picks
  // a slot — reconciled into selectedTimes the same way the selectedEndTime
  // nav param is, once courtTimes loads for the newly assigned court.
  const [gatedPickedRange, setGatedPickedRange] = useState<
    { start: string; end: string } | null
  >(null);

  const clubInstructors = useClubInstructors(clubInfo?.id);
  const editInstructor = useMemo(
    () => findEditInstructor({ item, isLesson, clubInstructors }),
    [item, isLesson, clubInstructors],
  );
  const [selectedPlayers, setSelectedPlayers] = useState<memberResType[]>(
    (item?.users ?? [])
      .filter((x: any) => x.userId != userInfo.userId)
      .map((x: any) => ({ ...x, id: x.userId })),
  );

  useEffect(() => {
    const next = withoutInstructorPlayer(selectedPlayers, editInstructor);
    if (next !== selectedPlayers) setSelectedPlayers(next);
  }, [editInstructor, selectedPlayers]);

  const membershipRow = userMemberships?.find(
    x => x.membership.facilityMembership.facilityId == clubInfo?.id,
  );
  const membershipInfoRaw =
    membershipRow?.endTime > moment().unix()
      ? membershipRow?.membership?.facilityMembership
      : null;
  // Mode 3 (CardOnly) has no membership pricing
  let membershipInfo = paymentModelId !== 3 ? membershipInfoRaw : null;
  const isFamilyMember =
    membershipInfo?.membershipType === 'family' && membershipRow?.master !== 1;

  const resolveSportOverride = (
    raw: any,
    sportId: number | string | null | undefined,
  ) => {
    if (!raw || sportId == null) return undefined;
    const overrides = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return overrides?.[String(sportId)]?.[isFamilyMember ? 'family' : 'primary'];
  };


  const calcReservationInAdvance = () => {
    const withAddOnWindow = (days: number) => {
      const addOnDays = membershipInfo?.reservationInAdvanceAddOn;
      const allowed =
        addOnDays != null ? Math.max(days, Number(addOnDays)) : days;
      return moment().add(allowed, 'day').format('YYYY-MM-DD');
    };
    const sportOverride =
      resolveSportOverride(
        membershipInfo?.reservationInAdvanceOverrides,
        selectedCourt?.sportId,
      ) ??
      resolveSportOverride(
        clubInfo?.reservationInAdvanceOverrides,
        selectedCourt?.sportId,
      );
    if (sportOverride !== undefined && sportOverride !== null) {
      return withAddOnWindow(Number(sportOverride));
    }
    const mr = membershipInfo?.reservationInAdvance;
    const cr = clubInfo?.reservationInAdvance;
    const values = [mr, cr].filter(v => v !== null && v !== undefined);
    if (values.length === 0) return null;
    return withAddOnWindow(Math.min(...values.map(Number)));
  };
  const reservationMaxDate =
    !canManageReservation && !scheduleLockActive ? calcReservationInAdvance() : null;

  // Correct an out-of-range date that arrived via nav params (e.g. browsed further
  // ahead on the Home calendar) once the cutoff is known.
  useEffect(() => {
    if (item || schedulingItem || !reservationMaxDate) return;
    if (moment(selectedDay).isAfter(moment(reservationMaxDate))) {
      setSelectedDay(reservationMaxDate);
      setCurrentDate(reservationMaxDate);
      setSelectedTimes([]);
    }
  }, [reservationMaxDate]);



  useEffect(() => {
    if (!clubInfo?.id) return;
    (async () => {
      const clubs = await userClubsAction();
      if (clubs) setUserClubs(clubs);
    })();
  }, [clubInfo?.id]);

  
  useEffect(() => {
    if (!clubInfo?.id) return;
    (async () => {
      const facility = await getFacilityAction(clubInfo.id);
      if (facility) setClubInfo({ ...clubInfo, ...facility });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id]);


  useEffect(() => {
    if (!isChallenge || item) {
      return;
    }
    const participants = (challengeTeams as any[])
      .flat()
      .map((p: any) => {
        const info =
          p.user ??
          challengeUserInfos.find(
            (u: any) => Number(u.id ?? u.userId) === Number(p.userId),
          ) ??
          {};
        return { ...info, id: p.userId, userId: p.userId };
      });
    // The first challenge player (challenger) is the reservation owner; the
    // rest are added as players. The admin booking it is not added at all.
    setSelectedPlayers(participants.slice(1) as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Flattened, deduped challenge participants (the match's players).
  const challengeParticipants = useMemo(() => {
    if (!isChallenge) return [] as any[];
    const seen = new Set<number>();
    const out: any[] = [];
    (challengeTeams as any[]).flat().forEach((p: any) => {
      const id = Number(p.userId ?? p.id);
      if (!id || seen.has(id)) return;
      seen.add(id);
      const info =
        p.user ??
        challengeUserInfos.find(
          (u: any) => Number(u.id ?? u.userId) === id,
        ) ??
        {};
      out.push({
        id,
        userId: id,
        firstName: info.firstName,
        lastName: info.lastName,
        profileImage: info.profileImage,
      });
    });
    return out;
  }, [isChallenge, challengeTeams, challengeUserInfos]);

  // Reservation owner for a challenge/tournament booking: staff (canManage) pick
  // it from the players list; a player booking is always their own owner.
  const [challengeOwnerId, setChallengeOwnerId] = useState<number | null>(null);
  useEffect(() => {
    if (!isChallenge || challengeParticipants.length === 0) return;
    if (canManageReservation) {
      setChallengeOwnerId(prev => prev ?? Number(challengeParticipants[0].userId));
    } else {
      const meId = Number(userInfo?.userId);
      const isParticipant = challengeParticipants.some(
        (p: any) => Number(p.userId) === meId,
      );
      setChallengeOwnerId(
        isParticipant ? meId : Number(challengeParticipants[0].userId),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isChallenge, challengeParticipants, canManageReservation]);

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

  useEffect(() => {
    if (!item?.id) return;
    (async () => {
      try {
        const res = await getReservationInfoAction(item.id);
        const detail = extractReservationFromResponse(res);
        if (!detail?.id) return;
        const fmt = format;
        setGuestsData(
          (detail.guests ?? []).map((x: any) => {
            const u = x.guestUser;
            const legacyFirst = x.name?.split?.(/\s+/)?.[0] ?? '';
            const legacyRest =
              x.name && x.name.includes(' ')
                ? x.name.split(/\s+/).slice(1).join(' ')
                : '';
            return {
              firstName: x.firstName ?? u?.firstName ?? legacyFirst,
              lastName: x.lastName ?? u?.lastName ?? legacyRest,
              phone: x.phone ?? u?.phone ?? '',
              email: x.email ?? u?.email ?? '',
              genderCode: x.genderCode ?? u?.gender?.code ?? '',
            };
          }),
        );
        const userInfoList = extractUserInfoListFromResponse(res);
        setSelectedPlayers(
          (detail.users ?? [])
            .filter((x: any) => x.userId != userInfo?.userId)
            .map((x: any) => {
              const profile = userInfoList.find(
                (u: any) => u.id == x.userId,
              );
              return { ...profile, ...x, id: x.userId };
            }),
        );
        setSelectedTimes([
          {
            available: true,
            from: moment(detail.startTime).format('HH:mm'),
            time: `${moment(detail.startTime).format(fmt)} - ${moment(
              detail.endTime,
            ).format(fmt)}`,
            to: moment(detail.endTime).format('HH:mm'),
          },
        ]);
        setSelectedDay(moment(detail.startTime).format('YYYY-MM-DD'));
        setDescription(detail.description ?? '');
      } catch (_) { }
    })();
  }, [item?.id]);

  const fetchPaymentSheetParams = async () => {
    const response = await API.post(
      `/payment/stripe/payment-sheet`,
      {
        amount: (guestTotal + rentalTotal + subTotal).toFixed(2) * 100,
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

  const setup = async (customer, ephemeralKey, paymentIntent) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      ...(customer ? { customerId: customer } : {}),
      returnURL: 'courtmatch://payment',
      ...(ephemeralKey ? { customerEphemeralKeySecret: ephemeralKey } : {}),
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



  const checkout = async () => {
    await setup();
    const { error, paymentOption } = await presentPaymentSheet();

    if (error) {
      console.log('error', paymentOption);
      console.log('error', error);

      // handle error
    } else {
      console.log('success', paymentOption);

      console.log('success');

      // success
    }
  };

  const [subTotal, setSubTotal] = useState(0);
  const [guestTotal, setGuestTotal] = useState(0);
  const [rentalTotal, setRentalTotal] = useState(0);
  const [coachFeeTotal, setCoachFeeTotal] = useState(0);
  const {
    quote: taxQuote,
    taxAmount,
    included: taxIncluded,
  } = useTaxQuote(
    clubInfo?.id,
    paymentType === 5
      ? []
      : [
          {
            category: 'court_reservation',
            amount: Number(subTotal) - Number(coachFeeTotal),
          },
          {category: 'lessons', amount: Number(coachFeeTotal)},
          {category: 'rentals', amount: Number(rentalTotal)},
        ],
  );
  const courtDiscountPct = Number(membershipInfo?.discountReservation ?? 0);
  const rentalDiscountPct = Number(membershipInfo?.discountRental ?? 0);
  const checkoutBreakdown = useMemo(() => {
    const grossOf = (net: number, pct: number) =>
      pct > 0 && pct < 100 ? net / ((100 - pct) / 100) : net;
    const courtNet = Number(subTotal) - Number(coachFeeTotal);
    const rentalNet = Number(rentalTotal);
    const isFree = paymentType === 5;
    const courtGross = isFree ? courtNet : grossOf(courtNet, courtDiscountPct);
    const rentalGross = isFree
      ? rentalNet
      : grossOf(rentalNet, rentalDiscountPct);
    return {
      court: courtGross,
      instructor: Number(coachFeeTotal),
      rentals: rentalGross,
      courtDiscount: Math.max(0, courtGross - courtNet),
      rentalDiscount: Math.max(0, rentalGross - rentalNet),
    };
  }, [
    subTotal,
    coachFeeTotal,
    rentalTotal,
    courtDiscountPct,
    rentalDiscountPct,
    paymentType,
  ]);
  const payableTotal =
    subTotal + guestTotal + rentalTotal + (taxIncluded ? 0 : taxAmount);
  const [coachPricePerHour, setCoachPricePerHour] = useState(0);
  const [coachPlayerCount, setCoachPlayerCount] = useState(0);
  const [coachSports, setCoachSports] = useState<any[]>([]);
  const [isNoPriceTier, setIsNoPriceTier] = useState(false);
  const [isLimitReached, setIsLimitReached] = useState(false);
  // Reservation-limit lookups are keyed by week-start date so switching days
  // within an already-fetched week (or re-checking on submit) reuses the result
  // instead of refetching the same reservations.
  const weekReservationsCacheRef = useRef<Map<string, Promise<any[]>>>(new Map());
  const getWeekReservationsCached = (weekStart: moment.Moment) => {
    const key = weekStart.format('YYYY-MM-DD');
    let cached = weekReservationsCacheRef.current.get(key);
    if (!cached) {
      const lowerBound = moment
        .min(moment(), weekStart)
        .format('YYYY-MM-DD HH:mm:ss');
      cached = getUserInvolvedReservationsAction({
        userId: userInfo.userId,
        startTime: lowerBound,
        facilityId: clubInfo.id,
      }).then(result => result?.data ?? []);
      weekReservationsCacheRef.current.set(key, cached);
    }
    return cached;
  };

  const getReservationLimitConfig = (info: any) => {
    const maxPerDay = Number(info?.maxReservationPerDay);
    const maxPerWeek = Number(info?.maxReservationPerWeek);
    const hasPerDayLimit =
      info?.maxReservationPerDay != null &&
      !Number.isNaN(maxPerDay) &&
      maxPerDay > 0;
    const hasPerWeekLimit =
      info?.maxReservationPerWeek != null &&
      !Number.isNaN(maxPerWeek) &&
      maxPerWeek > 0;
    return { maxPerDay, maxPerWeek, hasPerDayLimit, hasPerWeekLimit };
  };
  const [availableInstructors, setAvailableInstructors] = useState<any[]>([]);
  const [selectedInstructor, setSelectedInstructor] = useState<any>(null);
  const [isLoadingInstructors, setIsLoadingInstructors] = useState(false);
  const [instructorRanking, setInstructorRanking] = useState<any[]>([]);
  const [lessonHintSlots, setLessonHintSlots] = useState<Set<string>>(new Set());
  const showLessonOption = (clubInfo as any)?.showLessonOption !== false;
  const showInstructorPicker = (clubInfo as any)?.showInstructorPicker !== false;
  const canSeeLessonTabs = showLessonOption || canManageReservation;
  const canSeeInstructorPicker = showInstructorPicker || canManageReservation;
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [editPreview, setEditPreview] = useState<{
    previous: number;
    newTotal: number;
    delta: number;
  } | null>(null);
  const editAmountDue =
    item && editPreview && editPreview.delta > 0.01 ? editPreview.delta : 0;
  const dueTotal = item ? editAmountDue : payableTotal;

  const activeCoachSportIds = new Set(
    (coachSports ?? [])
      .filter(
        (s: any) =>
          Array.isArray(s.priceTiers) &&
          s.priceTiers.some(
            (t: any) =>
              t != null && Number(t.price) >= 0 && !isNaN(Number(t.price)),
          ),
      )
      .map((s: any) => Number(s.sportId)),
  );
  const getCourtSportId = (courtId?: number | null) => {
    if (courtId == null) return undefined;
    return clubCourts?.find(c => Number(c.id) === Number(courtId))?.sportId;
  };


  const hasPreAttachedCoach = !!activeScheduling;

  const hasLessonAvailability = availableInstructors.length > 0;
  const showTabsBar =
    !hideLessonTab &&
    !item &&
    !bookAsInstructor &&
    (hasPreAttachedCoach ||
      (canSeeLessonTabs && (hasLessonAvailability || fromOverlay)));
  const isLessonTab = reservationTab === 'lesson' && showTabsBar;
  const overlayCourtId = court?.resourceId ?? court?.id ?? null;
  const overlayWindowsForSelectedCourt: LessonWindow[] | null =
    Array.isArray(instructorWindows) &&
    overlayCourtId != null &&
    Number(selectedCourt?.id) === Number(overlayCourtId)
      ? instructorWindows
      : null;

  // The backend classifies a reservation as a lesson purely by
  // schedulingId/segmentId - instructorMemberId alone is only used for pricing.
  // Without this the booking is created with both columns NULL and drops out of
  // the Lessons list entirely, so resolve the instructor's availability window
  // covering the picked slot and send its schedulingId.
  const resolveInstructorSchedulingId = useCallback(() => {
    if (!isLessonTab || !selectedInstructor || !selectedDay) return undefined;
    if (!selectedTimes?.length) return undefined;
    const dayOfWeek = moment(selectedDay).day();
    const slots = [
      ...(pickedInstructorAvailByDay[dayOfWeek] ?? []),
      ...(instructorAvailByDay[dayOfWeek] ?? []),
    ];
    if (!slots.length) return undefined;
    const sorted = [...selectedTimes].sort((a, b) => a.from.localeCompare(b.from));
    const from = sorted[0].from;
    const to = sorted[sorted.length - 1].to;
    return slots.find(
      slot => slot.schedulingId != null && slot.from <= from && slot.to >= to,
    )?.schedulingId;
  }, [
    isLessonTab,
    selectedInstructor,
    selectedDay,
    selectedTimes,
    pickedInstructorAvailByDay,
    instructorAvailByDay,
  ]);

  useEffect(() => {
    const pickedUserId = selectedInstructor?.userId;
    if (!isLessonTab || !pickedUserId || bookAsInstructor || schedulingItem) {
      setPickedInstructorAvailByDay({});
      return;
    }
    let cancelled = false;
    getFacilityCoachAction(pickedUserId)
      .then(data => {
        if (cancelled) return;
        setPickedInstructorAvailByDay(
          buildCoachAvailabilityByDay(data?.data ?? data),
        );
      })
      .catch(error =>
        Logger({ data: error, code: 'getFacilityCoachAction', toast: false }),
      );
    return () => {
      cancelled = true;
    };
  }, [isLessonTab, selectedInstructor?.userId, bookAsInstructor, schedulingItem]);

  useEffect(() => {
    
    const coachUserId = bookAsInstructor
      ? userInfo?.userId
      : schedulingItem?.memberId;
    if (!coachUserId) return;

    let cancelled = false;
    getFacilityCoachAction(coachUserId).then(data => {
      if (cancelled) return;
      const coachData = data?.data ?? data;
      setCoachSports(coachData?.sports ?? []);

      if (!bookAsInstructor) return;

      const byDay = buildCoachAvailabilityByDay(coachData);
      setInstructorAvailByDay(byDay);

      // Only auto-jump to first available day once — never reset user's date pick.
      if (didInitInstructorDate.current) return;
      didInitInstructorDate.current = true;

      const availableDays = Object.keys(byDay).map(Number);
      if (!availableDays.length) return;

      // Keep current selection if it's already an available weekday.
      if (availableDays.includes(moment(selectedDay).day())) return;

      let d = moment();
      for (let i = 0; i < 21; i++) {
        if (availableDays.includes(d.day())) {
          const dateStr = d.format('YYYY-MM-DD');
          setSelectedDay(dateStr);
          setCurrentDate(dateStr);
          break;
        }
        d = d.clone().add(1, 'day');
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookAsInstructor, userInfo?.userId, schedulingItem?.memberId]);


  useEffect(() => {
    if (
      item ||
      bookAsInstructor ||
      (!canSeeLessonTabs && !hasPreAttachedCoach) ||
      !selectedCourt?.id ||
      !selectedDay ||
      !selectedTimes?.length
    ) {
      setSelectedInstructor(null);
      setAvailableInstructors([]);
      return;
    }
    const { startTime, endTime } = getStartAndEndTimes(selectedTimes);
    if (!startTime || !endTime) return;

    let cancelled = false;
    setIsLoadingInstructors(true);
    getCoachesAvailableForSlotAction(clubInfo?.id, {
      date: selectedDay,
      startTime,
      endTime,
      sportId: getCourtSportId(selectedCourt?.id),
      resourceId: selectedCourt?.id,
    })
      .then(data => {
        if (cancelled) return;
        const list = data?.data ?? data;
        const arr = Array.isArray(list) ? list : [];
        setAvailableInstructors(arr);
        
        setSelectedInstructor((prev: any) =>
          prev ? (arr.find((c: any) => c.userId === prev.userId) ?? null) : null,
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingInstructors(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    item,
    bookAsInstructor,
    canSeeLessonTabs,
    hasPreAttachedCoach,
    selectedCourt?.id,
    selectedDay,
    selectedTimes,
    clubInfo?.id,
  ]);

  useEffect(() => {
    if (!selectedInstructor) {
      if (isLessonTab) setCoachSports([]);
      return;
    }
    setCoachSports(selectedInstructor?.sports ?? []);
  }, [selectedInstructor, isLessonTab]);

 
  useEffect(() => {
    if (!isLessonTab || canSeeInstructorPicker || !clubInfo?.id) return;
    let cancelled = false;
    getInstructorRankingAction(clubInfo.id).then(data => {
      if (cancelled) return;
      const list = data?.data ?? data;
      setInstructorRanking(Array.isArray(list) ? list : []);
    });
    return () => {
      cancelled = true;
    };
  }, [isLessonTab, canSeeInstructorPicker, clubInfo?.id]);

  useEffect(() => {
    if (!isLessonTab || selectedInstructor || !availableInstructors.length) {
      return;
    }
    const sportId = getCourtSportId(selectedCourt?.id);
    const rankOf = (userId: number) =>
      instructorRanking.find((r: any) => Number(r.userId) === Number(userId))
        ?.sports?.find((s: any) => Number(s.sportId) === Number(sportId))
        ?.rank ?? Infinity;
    const sorted = [...availableInstructors].sort(
      (a, b) => rankOf(a.userId) - rankOf(b.userId),
    );
    setSelectedInstructor(sorted[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLessonTab, canSeeInstructorPicker, availableInstructors, instructorRanking]);

 
  useEffect(() => {
    setLessonHintSlots(new Set());
    if (
      item ||
      bookAsInstructor ||
      (!canSeeLessonTabs && !hasPreAttachedCoach) ||
      !selectedCourt?.id ||
      !selectedDay ||
      !clubInfo?.id
    ) {
      return;
    }
    let cancelled = false;
    const durationMinutes = 60 / (clubInfo?.cellDivisionCount ?? 2);
    getFacilityAvailableLessonSlotsAction(clubInfo.id, {
      startDate: selectedDay,
      endDate: selectedDay,
      durationMinutes,
      sportId: getCourtSportId(selectedCourt?.id),
      resourceId: selectedCourt?.id,
    }).then(data => {
      if (cancelled) return;
      const list = data?.data ?? data;
      const keys = (Array.isArray(list) ? list : [])
        .filter((slot: any) => slot?.instructors?.length)
        .map((slot: any) => slot.startTime);
      setLessonHintSlots(new Set(keys));
    });
    return () => {
      cancelled = true;
    };
  }, [
    item,
    bookAsInstructor,
    canSeeLessonTabs,
    hasPreAttachedCoach,
    selectedCourt?.id,
    selectedDay,
    clubInfo?.id,
  ]);

  useEffect(() => {
    // Only reset when tabs can never show for structural reasons (item/
    // bookAsInstructor/no permission), not when showTabsBar dips false
    // transiently while lesson availability is being refetched after a
    // court/date change — that shouldn't discard the Court + Lesson choice.
    const structurallyNoTabs =
      !!item || bookAsInstructor || (!canSeeLessonTabs && !hasPreAttachedCoach);
    if (structurallyNoTabs && reservationTab === 'lesson') {
      setReservationTab('court');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, bookAsInstructor, canSeeLessonTabs, hasPreAttachedCoach]);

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
    if ((!item || editAmountDue > 0) && paymentType === 2 && cardMemberId) {
      fetchSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentType, cardMemberId, editAmountDue > 0]);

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

  const calcSubTotal = () => {
    let prices: (any | undefined)[] = [];
    selectedTimes?.map(x => {
      const st = moment(x?.from, 'HH:mm').format('HH:mm:ss');
      const et = moment(x?.to, 'HH:mm').format('HH:mm:ss');
      prices.push(
        selectedCourt?.prices?.find(y => y.startTime <= st && y.endTime >= et),
      );
    });

    const cellDivisionCount = clubInfo?.cellDivisionCount ?? 2;
    let s = prices?.reduce((total, i) => total + Number(i?.price ?? 0) / cellDivisionCount, 0);

    const slotMinutes = 60 / cellDivisionCount;
    const totalHours = (selectedTimes.length * slotMinutes) / 60;
    let coachFee = 0;
    if (
      (activeScheduling || bookAsInstructor || (isLessonTab && selectedInstructor)) &&
      coachSports.length > 0 &&
      totalHours > 0
    ) {
      const sportId =
        getCourtSportId(selectedCourt?.id) ??
        activeScheduling?.resource?.sportId ??
        activeScheduling?.sportId;
      const coachSport =
        sportId != null
          ? coachSports.find(
            (cs: any) =>
              Number(cs.sportId) === Number(sportId) &&
              Array.isArray(cs.priceTiers) &&
              cs.priceTiers.length > 0,
          )
          : null;
      // No priced sport for this court → no coach fee / block as no tier.
      if (!coachSport) {
        setIsNoPriceTier(true);
        setCoachPricePerHour(0);
        setCoachPlayerCount(0);
      } else {
        const priceTiers = coachSport?.priceTiers ?? [];
        const validGuestsCount = guestsData.filter(x =>
          isCompleteGuestRow(x),
        ).length;
        const playerCount = 1 + selectedPlayers.length + validGuestsCount;
        const matchedTier = priceTiers.find(
          (t: any) =>
            playerCount >= (t.playerCountFrom ?? 0) &&
            playerCount <= (t.playerCountTo ?? 999),
        );
        const noTier = priceTiers.length === 0 || matchedTier == null;
        setIsNoPriceTier(noTier);
        const pricePerHour =
          matchedTier != null ? Number(matchedTier.price ?? 0) : 0;
        coachFee = Number(
          (pricePerHour * Math.max(1, playerCount) * totalHours).toFixed(2),
        );
        setCoachPricePerHour(pricePerHour);
        setCoachPlayerCount(playerCount);
      }
    } else {
      setIsNoPriceTier(false);
      setCoachPricePerHour(0);
      setCoachPlayerCount(0);
    }

    setCoachFeeTotal(coachFee);
    if (membershipInfo) {
      setSubTotal(
        Number(
          (
            ((100 - (membershipInfo?.discountReservation ?? 0)) * s) / 100 +
            coachFee
          ).toFixed(2),
        ),
      );
    } else {
      setSubTotal(Number((s + coachFee).toFixed(2)));
    }

    const rentalBase = rentals.reduce(
      (sum, r) =>
        r.isChecked && r.count
          ? sum + hourlyItemCost(r, totalHours) * r.count
          : sum,
      0,
    );
    let rentalCostTotal = membershipInfo
      ? ((100 - (membershipInfo?.discountRental ?? 0)) * rentalBase) / 100
      : rentalBase;
    setRentalTotal(rentalCostTotal);

    let guestCostTotal = membershipInfo
      ? (guestsData?.filter(x => isCompleteGuestRow(x)).length ?? 0) *
      (Number(membershipInfo?.guestCost) || 0)
      : guestsCostHandler();
    setGuestTotal(guestCostTotal || 0);
  };

  useEffect(() => {
    calcSubTotal();
  }, [
    selectedTimes,
    selectedCourt,
    rentalsCost,
    rentals,
    guestsData,
    coachSports,
    selectedPlayers,
    isLessonTab,
    selectedInstructor,
  ]);

  const rentalHours =
    (selectedTimes.length * (60 / (clubInfo?.cellDivisionCount ?? 2))) / 60;

  const visibleRentals = useMemo(
    () => filterRentalsForCourt(rentals, selectedCourt?.id),
    [rentals, selectedCourt?.id],
  );

  useEffect(() => {
    if (item || !rentals.some(r => r.isChecked && !visibleRentals.includes(r))) return;
    setRentals(prev =>
      prev.map(r =>
        r.isChecked && !visibleRentals.includes(r)
          ? { ...r, isChecked: false, count: 0 }
          : r,
      ),
    );
  }, [visibleRentals]);

  const rentalsCount = rentals.reduce(
    (total, item) => total + (item?.count || 0),
    0,
  );

  const titleSectionData = [
    {
      id: 1,
      title: 'reserve_date',
      onPress: () => setIsDate(!isDate),
      isOpen: isDate,
    },
    {
      id: 2,
      title: 'players',
      onPress: () => setIsPlayers(!isPlayers),
      isOpen: isPlayers,
      count: selectedPlayers.length,
    },
    {
      id: 3,
      title: 'rentals',
      onPress: () => setIsRentals(!isRentals),
      isOpen: isRentals,
      count: rentalsCount,
    },
    {
      id: 4,
      title: 'checkout',
      onPress: () => setIsCheckout(!isCheckout),
      isOpen: isCheckout,
    },
  ];

  const getData = async () => {
    if (clubInfo) {
      const resourcesRentals = getResourcesRentalsAction({
        clubId: clubInfo?.id,
      });
      const facilityMember = getFacilityMembersAction({ clubId: clubInfo.id });
      const gendersRes = getGendersAction();
      const values = await Promise.all([
        resourcesRentals,
        facilityMember,
        gendersRes,
      ]);

      if (values[0]?.data && values[0].data?.length > 0) {
        const existingSupplements = item?.supplements ?? [];
        const data = values[0].data
          .map((rental: GetResourcesRentalsType) => {
            const existing = existingSupplements.find(
              (s: any) => s.resourceId === rental.id,
            );
            return {
              ...rental,
              isChecked: !!existing,
              count: existing?.count ?? 0,
            };
          })
          .sort(
            (a: GetResourcesRentalsType, b: GetResourcesRentalsType) =>
              (a.order ?? 0) - (b.order ?? 0),
          );
        data && setRentals(data);
      }
      if (values[2] && Array.isArray(values[2]) && values[2].length >= 3) {
        setGenders(values[2].filter((g: any) => g.code !== 'A'));
      }
    }
  };

  const handleValueChange = (item: DropdownItem<string>) => {
    userPickedCourtRef.current = true;
    setSelectedCourt(item);
    setInstructorScheduling(null);
    setSelectedTimes([]);
    setScheduleLockActive(false);
  };

  const getTime = async (
    startTime,
    endTime,
    workHoursSource?: Record<string, any>,
  ) => {
    if (clubInfo && selectedCourt?.id && startTime && endTime) {
      // Avoid global loading overlay loop while resolving instructor slots.
      if (!bookAsInstructor) {
        setIsLoading(true);
      }
      const allItems =
        (await getReservedCourtTimesAction({
          startTime,
          endTime,
        })) ?? [];

      if (allItems || bookAsInstructor) {
        const resourceIds = [
          selectedCourt.id,
          ...(selectedCourt.linked?.map((y: any) => y.id) ?? []),
        ].map(String);

        const dayStr = moment(selectedDay).format('YYYY-MM-DD');
        const dayOfWeek = moment(selectedDay).day();

        // Separate item types (same logic as web)
        const reservations: any[] = [];
        const schedulings: any[] = [];
        const programs: any[] = [];
        const tournamentGames: any[] = [];

        (Array.isArray(allItems) ? allItems : []).forEach((i: any) => {
          if (
            i.type !== undefined &&
            (i.type === 1 || i.type === 2 || i.type === 3) &&
            i.facilityId !== undefined &&
            i.title !== undefined
          ) {
            schedulings.push(i);
          } else if (
            i.teams !== undefined &&
            (Array.isArray(i.teams) || typeof i.teams === 'object')
          ) {
            tournamentGames.push(i);
          } else if (
            i.startTime &&
            i.endTime &&
            !i.startDate &&
            !i.endDate &&
            (i.users !== undefined || i.userId !== undefined)
          ) {
            reservations.push(i);
          } else if (
            i.eventCategoryId !== undefined &&
            i.startDate !== undefined &&
            typeof i.startDate === 'number'
          ) {
            programs.push(i);
          }
        });

        // Instructor "Add New Lesson": build slots ONLY from this instructor's
        // availability windows for the selected day + court (not facility hours).
        if (bookAsInstructor && !schedulingItem) {
          const courtSportId = getCourtSportId(selectedCourt?.id);
          if (
            courtSportId == null ||
            !activeCoachSportIds.has(Number(courtSportId))
          ) {
            setInstructorScheduling(prev => (prev == null ? prev : null));
            setCourtTimes([]);
            if (!bookAsInstructor) setIsLoading(false);
            return;
          }

          const dayWindows = (instructorAvailByDay[dayOfWeek] ?? []).filter(
            w => {
              // Court-specific window → only that court
              if (w.resourceId != null) {
                return Number(w.resourceId) === Number(selectedCourt?.id);
              }
              // Sport-scoped window → courts of that sport
              if (w.sportId != null) {
                return Number(w.sportId) === Number(courtSportId);
              }
              // Open instructor availability → any court of their priced sports
              return true;
            },
          );

          if (!dayWindows.length) {
            setInstructorScheduling(prev => (prev == null ? prev : null));
            setCourtTimes([]);
            if (!bookAsInstructor) setIsLoading(false);
            return;
          }

          // Prefer a matching scheduling id for lesson linking / pricing.
          const preferred =
            dayWindows.find(w => w.schedulingId != null) ?? dayWindows[0];
          const matchedSched =
            preferred?.schedulingId != null
              ? schedulings.find(
                (s: any) => Number(s.id) === Number(preferred.schedulingId),
              ) ?? {
                id: preferred.schedulingId,
                memberId: userInfo?.userId,
                startTime: preferred.from,
                endTime: preferred.to,
                resourceId: preferred.resourceId ?? selectedCourt?.id,
                resource: { sportId: courtSportId },
              }
              : null;
          setInstructorScheduling(prev => {
            const nextId = matchedSched?.id ?? null;
            const prevId = prev?.id ?? null;
            if (nextId === prevId) return prev;
            return matchedSched;
          });

          // Existing bookings on this court block slots.
          const reservedLabels = new Set<string>();
          reservations
            .filter(r => {
              if (!resourceIds.includes(String(r.resourceId))) return false;
              if (moment(r.startTime).format('YYYY-MM-DD') !== dayStr)
                return false;
              return true;
            })
            .forEach(r => {
              generateCourtTime2(
                r.startTime,
                r.endTime,
                slotTimeFormat,
                clubInfo?.cellDivisionCount ?? 2,
              ).forEach(label => reservedLabels.add(label));
            });

          const cellDivisionCount = clubInfo?.cellDivisionCount ?? 2;
          const slotMinutes = 60 / cellDivisionCount;
          const timeFormatString = format;
          const hours: TimesItemType[] = [];
          let slotId = 1;

          dayWindows.forEach(w => {
            let cursor = moment(w.from, 'HH:mm');
            const windowEnd = moment(w.to, 'HH:mm');
            while (
              cursor
                .clone()
                .add(slotMinutes, 'minutes')
                .isSameOrBefore(windowEnd)
            ) {
              const next = cursor.clone().add(slotMinutes, 'minutes');
              const from = cursor.format('HH:mm');
              const to = next.format('HH:mm');
              const timeLabel = `${cursor.format(timeFormatString)} - ${next.format(
                timeFormatString,
              )}`;
              const reserved = reservedLabels.has(timeLabel);
              const available =
                !reserved &&
                ((moment().isSame(moment(selectedDay), 'day') &&
                  moment().isBefore(next)) ||
                  !moment().isSame(moment(selectedDay), 'day'));
              hours.push({
                from,
                to,
                id: slotId++,
                time: timeLabel,
                reserved,
                available,
              });
              cursor = next;
            }
          });

          // Dedupe overlapping windows
          const seen = new Set<string>();
          setCourtTimes(
            hours.filter(h => {
              const key = `${h.from}-${h.to}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            }),
          );
          return;
        }

        let tempTimes: string[] = [];
        let resolvedScheduling = activeScheduling;

        reservations
          .filter(r => {
            if (!resourceIds.includes(String(r.resourceId))) return false;
            if (moment(r.startTime).format('YYYY-MM-DD') !== dayStr)
              return false;
            if (item && r.id === item.id) {
              return false;
            }
           
            return true;
          })
          .forEach(r => {
            tempTimes.push(
              ...generateCourtTime2(
                r.startTime,
                r.endTime,
                slotTimeFormat,
                clubInfo?.cellDivisionCount ?? 2,
              ),
            );
          });

        // Schedulings — skip when inside a scheduling (only linked reservations are reserved)
        if (!resolvedScheduling) {
          schedulings
            .filter(s => {
              if (s.status !== 1 || !s.resourceId) return false;
              if (!resourceIds.includes(String(s.resourceId))) return false;
              if (s.type === 1 && s.dayOfWeek?.includes(dayOfWeek)) return true;
              if (s.type === 2 && s.specificDate === dayStr) return true;
              return false;
            })
            .forEach(s => {
              const start = moment(
                `${dayStr} ${s.startTime}`,
                'YYYY-MM-DD HH:mm:ss',
              ).valueOf();
              const end = moment(
                `${dayStr} ${s.endTime}`,
                'YYYY-MM-DD HH:mm:ss',
              ).valueOf();
              tempTimes.push(
                ...generateCourtTime2(
                  start,
                  end,
                  slotTimeFormat,
                  clubInfo?.cellDivisionCount ?? 2,
                ),
              );
            });
        }

        // Programs
        programs
          .filter(p => {
            if (!p.resourceId || !resourceIds.includes(String(p.resourceId)))
              return false;
            const pStart = p.startDateString
              ? moment(p.startDateString).format('YYYY-MM-DD')
              : null;
            const pEnd = p.endDateString
              ? moment(p.endDateString).format('YYYY-MM-DD')
              : null;
            return pStart && pEnd && dayStr >= pStart && dayStr <= pEnd;
          })
          .forEach(p => {
            tempTimes.push(
              ...generateCourtTime2(
                moment(p.startDateString).valueOf(),
                moment(p.endDateString).valueOf(),
                slotTimeFormat,
                clubInfo?.cellDivisionCount ?? 2,
              ),
            );
          });

        // Tournament games
        tournamentGames
          .filter(g => {
            if (!g.resourceId || !resourceIds.includes(String(g.resourceId)))
              return false;
            const gStart = g.startDateString
              ? moment(g.startDateString).format('YYYY-MM-DD')
              : null;
            const gEnd = g.endDateString
              ? moment(g.endDateString).format('YYYY-MM-DD')
              : null;
            return gStart && gEnd && dayStr >= gStart && dayStr <= gEnd;
          })
          .forEach(g => {
            tempTimes.push(
              ...generateCourtTime2(
                moment(g.startDateString).valueOf(),
                moment(g.endDateString).valueOf(),
                slotTimeFormat,
                clubInfo?.cellDivisionCount ?? 2,
              ),
            );
          });

        const times = generateCourtTime(
          moment(selectedDay, 'YYYY-MM-DD').format('dddd').toLowerCase(),
          workHoursSource ??
          selectedCourt.availabilities ??
          mergeAvailabilityWindows(clubInfo?.workHours) ??
          {},
          slotTimeFormat,
          clubInfo?.cellDivisionCount ?? 2,
        ).formattedTimes;

        const schedStart = resolvedScheduling
          ? moment(resolvedScheduling.startTime, 'HH:mm:ss').format('HH:mm')
          : null;
        const schedEnd = resolvedScheduling
          ? moment(resolvedScheduling.endTime, 'HH:mm:ss').format('HH:mm')
          : null;

        const hours = times
          .filter(slot => {
            if (!schedStart || !schedEnd) {
              return true;
            }
            return slot.from >= schedStart && slot.to <= schedEnd;
          })
          .map((slot, index) => ({
            from: slot.from,
            to: slot.to,
            id: index + 1,
            time: slot.time,
            reserved: tempTimes.includes(slot.time),
            available:
              !tempTimes.includes(slot.time) &&
              ((moment().isSame(moment(selectedDay), 'day') &&
                moment().isBefore(moment(slot.to, 'HH:mm'))) ||
                !moment().isSame(moment(selectedDay), 'day')),
          }));

        setCourtTimes(hours);
        // A slot kept selected from before a date change may no longer be
        // valid/available on the new day — drop it instead of leaving a
        // stale, now-invalid selection highlighted.
        setSelectedTimes(prev =>
          prev.filter(
            p =>
              p && hours.some(h => h.time === p.time && !h.reserved && h.available),
          ),
        );
      }
      if (!bookAsInstructor) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    async function fetchData() {
      if (bookAsInstructor) {
        await getData();
        return;
      }
      setIsLoading(true);
      await getData();
      setIsLoading(false);
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id]);

  useEffect(() => {
    if (courtTimes.length === 0) {
      return;
    }
    if (item) {
      const itemFrom = moment(item.startTime).format('HH:mm');
      const itemTo = moment(item.endTime).format('HH:mm');
      const slots = courtTimes.filter(
        s => s.from >= itemFrom && s.to <= itemTo,
      );
      if (slots.length > 0) {
        setSelectedTimes(slots);
      }
    } else if (gatedPickedRange) {
      const slots = courtTimes.filter(
        s => s.from >= gatedPickedRange.start && s.to <= gatedPickedRange.end,
      );
      if (slots.length > 0) {
        setSelectedTimes(slots);
      } else {
        
        setSelectedTimes([
          {
            id: 0,
            from: gatedPickedRange.start,
            to: gatedPickedRange.end,
            time: `${moment(gatedPickedRange.start, 'HH:mm').format(format)} - ${moment(
              gatedPickedRange.end,
              'HH:mm',
            ).format(format)}`,
            available: true,
            reserved: false,
          },
        ]);
      }
    } else if (time) {
      if (selectedEndTime) {
        // Pre-select the whole booked range (e.g. rescheduling a game).
        const slots = courtTimes.filter(
          s => s.from >= time && s.to <= selectedEndTime,
        );
        if (slots.length > 0) {
          setSelectedTimes(slots);
        }
      } else {
        const slot = courtTimes.find(s => s.from === time);
        if (slot && slot.available) {
          setSelectedTimes([slot]);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courtTimes, gatedPickedRange]);

  useEffect(() => {
    let temp =
      courtsDropdown
        ?.filter((item: any) => item.label !== 'All')
        ?.map((c: any) => ({
          ...c,
          sportId:
            c.sportId ??
            clubCourts?.find(cc => Number(cc.id) === Number(c.id))?.sportId,
        })) ?? [];

    // Instructor lesson: only courts for sports they teach with price tiers.
    if (bookAsInstructor) {
      if (activeCoachSportIds.size > 0) {
        temp = temp.filter((c: any) =>
          activeCoachSportIds.has(Number(c.sportId)),
        );
      } else if (coachSports.length > 0) {
        temp = [];
      }
    }

    setCourtsItems(temp);
    if (item) {
      setSelectedCourt(temp?.find((x: any) => x.id == item?.resourceId));
    } else if (court && !userPickedCourtRef.current) {
      setSelectedCourt(temp?.find((x: any) => x.id == court?.resourceId));
    } else if (bookAsInstructor && !userPickedCourtRef.current) {
      setSelectedCourt(prev => {
        if (prev && temp.some((c: any) => c.id === prev.id)) return prev;
        return temp[0];
      });
    }

    return () => {
      setIsRefreshing(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courtsDropdown, bookAsInstructor, coachSports]);

  useEffect(() => {
    if (!selectedCourt?.id || !selectedDay) return;

    const availDaysKey = Object.keys(instructorAvailByDay).sort().join(',');
    // Instructor lesson: wait until availability is loaded, then build from it.
    if (bookAsInstructor && !availDaysKey) {
      return;
    }

    const newDate = moment(selectedDay);
    const start = newDate.clone().startOf('day').format('YYYY-MM-DD 00:00:00');
    const end = newDate.clone().endOf('day').format('YYYY-MM-DD 23:59:59');

    let cancelled = false;
    const run = async () => {
      if (cancelled) return;
      if (bookAsInstructor) {
        setIsWorkHours(true);
        await getTime(start, end);
        return;
      }

      const dayKey = `${moment(selectedDay).format('dddd').toLowerCase()}From`;
      const courtAvailabilities = selectedCourt?.availabilities;
      const hasCourtDayData =
        courtAvailabilities && courtAvailabilities[dayKey] !== undefined;
      const workHoursToUse = hasCourtDayData
        ? courtAvailabilities
        : mergeAvailabilityWindows(clubInfo?.workHours);
      if (workHoursToUse) {
        setCourtTimes([]);
        const isNull = isTodayNull(workHoursToUse, selectedDay);
        if (isNull) {
          setIsWorkHours(false);
        } else {
          await getTime(start, end, workHoursToUse);
          setIsWorkHours(true);
        }
      }
    };
    run();

    return () => {
      cancelled = true;
    };
    // Use avail day keys (stable string) instead of the object reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedCourt?.id,
    selectedDay,
    bookAsInstructor,
    Object.keys(instructorAvailByDay).sort().join(','),
  ]);

  useEffect(() => {
    if (selectedDay) {
      const newDate = moment(selectedDay);
      const start = newDate.startOf('day').format('YYYY-MM-DD 00:00:00');
      const end = newDate.endOf('day').format('YYYY-MM-DD 23:59:59');
      setStartTime(start);
      setEndTime(end);
    }
  }, [selectedDay]);

  useEffect(() => {
    
    if (item || !membershipInfo || showReserveFor) {
      setIsLimitReached(false);
      return;
    }
    const { maxPerDay, maxPerWeek, hasPerDayLimit, hasPerWeekLimit } =
      getReservationLimitConfig(membershipInfo);
    if (!hasPerDayLimit && !hasPerWeekLimit) {
      setIsLimitReached(false);
      return;
    }
    (async () => {
      const weekStart = moment(selectedDay).startOf('week');
      const allReservations = await getWeekReservationsCached(weekStart);
    
      const reservations = allReservations.filter(
        (r: any) => r.status !== -1 && r.status !== 0,
      );
      const weekStartM = weekStart;
      const weekEndM = moment(selectedDay).endOf('week');
      const perDayCount = reservations.filter(
        r => moment(r.startTime).format('YYYY-MM-DD') === selectedDay,
      ).length;
      const perWeekCount = reservations.filter(r => {
        const s = moment(r.startTime);
        return s.isSameOrAfter(weekStartM) && s.isSameOrBefore(weekEndM);
      }).length;
      if (
        (hasPerDayLimit && perDayCount >= maxPerDay) ||
        (hasPerWeekLimit && perWeekCount >= maxPerWeek)
      ) {
        setIsLimitReached(true);
      } else {
        setIsLimitReached(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay]);

  useEffect(() => {
    const totalCost = rentals.reduce((total, item) => {
      return total + parseFloat(item.cost) * (item?.count || 0);
    }, 0);
    setRentalsCost(totalCost);
  }, [rentals]);

  // *----------------------------------- rental count ----------------------------------- */

  const getRentalMaxCount = (rental: GetResourcesRentalsType) => {
    const limits = [rental.maxReservation, rental.capacity]
      .map(v => (v == null || v === '' ? NaN : Number(v)))
      .filter(v => Number.isFinite(v) && v > 0);
    return limits.length ? Math.min(...limits) : Infinity;
  };

  const rentalCountHandler = (
    item: GetResourcesRentalsType,
    type: 'add' | 'remove',
  ) => {
    const maxCount = getRentalMaxCount(item);
    const value = type === 'remove' ? (item?.count! > 0 ? -1 : 0) : 1;
    let newData = [...rentals];
    const index = newData.findIndex(
      (rental: GetResourcesRentalsType) => rental.id == item.id,
    );
    if (index > -1) {
      const next = rentals[index].count! + value;
      newData[index].count = type === 'add' ? Math.min(next, maxCount) : next;
    }
    if (type === 'remove' && item.count === 0) {
      newData[index].isChecked = false;
    }
    setRentals(newData);
  };

  // *----------------------------------- on submit action ----------------------------------- */
  const rollbackUnpaidReservation = async (reservationId?: number) => {
    if (!reservationId || !clubInfo?.id) return;
    try {
      await cancelReservationAction({ clubId: clubInfo.id, id: reservationId });
    } catch (err) {
      Logger({ data: err, code: 'rollback unpaid reservation' });
    }
  };

  const buildEditChangeFields = () => {
    const sorted = [...selectedTimes].sort((a, b) => a.from.localeCompare(b.from));
    return {
      resourceId: selectedCourt?.id,
      supplements: rentals
        .filter(r => r.isChecked === true)
        .map(r => ({ count: r.count!, resourceId: r.id })),
      guestPlayers: guestsData
        .filter(x => isCompleteGuestRow(x))
        .map(x => ({
          firstName: String(x.firstName).trim(),
          lastName: String(x.lastName).trim(),
          phone: String(x.phone).trim(),
          email: String(x.email).trim().toLowerCase(),
          genderCode: String(x.genderCode).trim(),
        })),
      players: selectedPlayers.map(p => ({ userId: p.id })),
      startTime: `${selectedDay} ${sorted[0]?.from}`,
      endTime: `${selectedDay} ${sorted[sorted.length - 1]?.to}`,
    };
  };

  useEffect(() => {
    if (!item?.id || !clubInfo?.id || !selectedCourt?.id || selectedTimes.length <= 0) {
      return;
    }
    let cancelled = false;
    const handle = setTimeout(async () => {
      try {
        const res = await previewReservationEditAction(
          clubInfo.id,
          item.id,
          buildEditChangeFields(),
        );
        if (cancelled) return;
        setEditPreview(
          res
            ? {
                previous: Number(res.amountPaid ?? 0),
                newTotal: Number(res.newTotalAmount ?? 0),
                delta: Number(res.delta ?? 0),
              }
            : null,
        );
      } catch {
        if (!cancelled) setEditPreview(null);
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, clubInfo?.id, selectedCourt?.id, selectedTimes, rentals, guestsData, selectedPlayers, selectedDay]);

  const reserveHandler = async (payment: number) => {
    setIsSubmit(true);
    let totalAmount =
      Number(subTotal) + Number(guestTotal) + Number(rentalTotal);

    if (totalAmount > 0 && totalAmount < 0.5) {
      setIsSubmit(false);
      return;
    }

    if (selectedTimes.length <= 0) {
      setIsSubmit(false);
      return;
    }

    if (guestsData.some(g => !isCompleteGuestRow(g))) {
      setShowGuestErrors(true);
      Toast.show({
        type: 'error',
        text1: t('error'),
        text2: t('invalid_inputs'),
      });
      setIsSubmit(false);
      return;
    }

    if (
      !item &&
      moment().isSame(moment(selectedDay), 'day') &&
      selectedTimes.some(s => moment().isAfter(moment(`${selectedDay} ${s.to}`, 'YYYY-MM-DD HH:mm')))
    ) {
      Toast.show({
        type: 'error',
        text1: t('error'),
        text2: t('time_slot_passed') || 'This time slot has already passed.',
      });
      setIsSubmit(false);
      return;
    }

    if (bookAsInstructor && !reserveFor) {
      Toast.show({
        type: 'error',
        text1: t('error'),
        text2: t('reserve_for_required'),
      });
      setIsSubmit(false);
      return;
    }

   
    if (!item && membershipInfo && !showReserveFor) {
      const { maxPerDay, maxPerWeek, hasPerDayLimit, hasPerWeekLimit } =
        getReservationLimitConfig(membershipInfo);

      if (hasPerDayLimit || hasPerWeekLimit) {
        const weekStart = moment(selectedDay).startOf('week');
        const reservations = await getWeekReservationsCached(weekStart);
        const dayStr = selectedDay;
        const weekStartM = moment(selectedDay).startOf('week');
        const weekEndM = moment(selectedDay).endOf('week');

        const perDayCount = reservations.filter(
          r => moment(r.startTime).format('YYYY-MM-DD') === dayStr,
        ).length;

        const perWeekCount = reservations.filter(r => {
          const s = moment(r.startTime);
          return s.isSameOrAfter(weekStartM) && s.isSameOrBefore(weekEndM);
        }).length;

        if (hasPerDayLimit && perDayCount >= maxPerDay) {
          Toast.show({
            type: 'error',
            text1: t('reservation_limit_reached'),
            text2: t('max_reservations_per_day', { count: maxPerDay }),
          });
          setIsSubmit(false);
          return;
        }

        if (hasPerWeekLimit && perWeekCount >= maxPerWeek) {
          Toast.show({
            type: 'error',
            text1: t('reservation_limit_reached'),
            text2: t('max_reservations_per_week', { count: maxPerWeek }),
          });
          setIsSubmit(false);
          return;
        }
      }
    }

    const supplements = rentals
      .filter(item => item.isChecked === true)
      .map(i => {
        return {
          count: i.count!,
          resourceId: i.id,
        };
      });

    // Reservation owner + players.
    // - Challenge/tournament: staff pick the owner from the players list; a
    //   player booking is their own owner. The owner is excluded from players.
    // - Otherwise: the selected "Reserve for" member (staff), else current user.
    let ownerUserId: number;
    let players: { userId: number }[];
    if (isChallenge) {
      const participantIds = challengeParticipants.map((p: any) =>
        Number(p.userId),
      );
      ownerUserId =
        Number(challengeOwnerId) || participantIds[0] || userInfo.userId;
      players = participantIds
        .filter((id: number) => id !== ownerUserId)
        .map((id: number) => ({ userId: id }));
    } else {
      players = selectedPlayers.map(item => ({ userId: item.id }));
      ownerUserId = reserveFor ? Number(reserveFor.id) : userInfo.userId;
    }
    let startTimestamp = '';
    let endTimestamp = '';
    let startDateEpoch: number | undefined;
    let endDateEpoch: number | undefined;
    if (!item) {
      const { startTime, endTime } = getStartAndEndTimes(selectedTimes);

      const times = convertToTimeStamp(selectedDay, startTime, endTime);
      if (new Date(times.startTimestamp) < new Date(times.endTimestamp)) {
        startTimestamp = times.startTimestamp;
        endTimestamp = times.endTimestamp;
      } else {
        startTimestamp = times.endTimestamp;
        endTimestamp = times.startTimestamp;
      }
      // Send the exact moment alongside the local text, same as AddMatch,
      // so the server doesn't have to re-derive it from an ambiguous local string.
      startDateEpoch = moment(startTimestamp, 'YYYY-MM-DD HH:mm').unix();
      endDateEpoch = moment(endTimestamp, 'YYYY-MM-DD HH:mm').unix();
    }

    if (
      item ||
      (!item &&
        selectedCourt?.id &&
        clubInfo?.id &&
        userInfo?.userId &&
        selectedDay &&
        selectedTimes)
    ) {
      setIsSubmit(true);

      let total = (
        Number(subTotal) +
        Number(guestTotal) +
        Number(rentalTotal)
      ).toFixed(2);
      // Path C (split): skip upfront paymentIntent; Path A/B: app:true triggers server PI creation.
      // A selected saved card charges off-session server-side — no upfront PI needed either.
      const lessonSchedulingId =
        activeSchedulingId ?? resolveInstructorSchedulingId();
      const isFree = payment === 5;
      const isSplitPayment = payment === 2 && useCredit && creditBalance > 0;
      const useSavedCard = payment === 2 && !isSplitPayment && !!selectedCard;
      const body: any = {
        app: payment === 2 && !isSplitPayment && !useSavedCard,
        type: isFree || Number(total) <= 0 ? 5 : payment,
        description: isLessonTab ? description.trim() : '',
        players: players,
        endTime: endTimestamp,
        ...(startDateEpoch !== undefined ? { startDate: startDateEpoch } : {}),
        ...(endDateEpoch !== undefined ? { endDate: endDateEpoch } : {}),
        userId: ownerUserId,
        guestPlayers: guestsData.filter(x => isCompleteGuestRow(x)).map(x => ({
          firstName: String(x.firstName).trim(),
          lastName: String(x.lastName).trim(),
          phone: String(x.phone).trim(),
          email: String(x.email).trim().toLowerCase(),
          genderCode: String(x.genderCode).trim(),
        })),
        supplements: supplements,
        startTime: startTimestamp,
        resourceId: selectedCourt.id,
        status: 1,
        sessionId: null,
        amount: isFree ? 0 : total,
        ...(lessonSchedulingId ? { schedulingId: lessonSchedulingId } : {}),
        ...(linkedGameId ?? challengeGameId
          ? { gameId: linkedGameId ?? challengeGameId }
          : {}),
        ...(isLessonTab && selectedInstructor?.userId
          ? { instructorMemberId: selectedInstructor.userId }
          : {}),
        ...(useSavedCard
          ? {
            stripeCustomerId: selectedCard.stripeCustomerId,
            stripePaymentMethodId: selectedCard.stripePaymentMethodId,
          }
          : {}),
        ...(reservationTitle.trim() ? { title: reservationTitle.trim() } : {}),
        ...(reservationCustomTypeId ? { customTypeId: reservationCustomTypeId } : {}),
        ...(showCompetitionType && selectedCompetitionTypeOption.value
          ? { eventTypeId: Number(selectedCompetitionTypeOption.value) }
          : {}),
      };
      let res: any;
      let editDelta = 0;
      try {
        if (item) {
          const sorted = [...selectedTimes].sort((a, b) =>
            a.from.localeCompare(b.from),
          );
          const changeFields = buildEditChangeFields();
          const preview = await previewReservationEditAction(
            clubInfo.id,
            item.id,
            changeFields,
          );
          editDelta = Number(preview?.delta ?? 0);
          const editPlan = planEditPayment({
            payment,
            delta: editDelta,
            selectedCard,
            useCredit,
            creditBalance,
          });
          const editPaymentFields: Record<string, any> = { ...editPlan.fields };
          if (editPlan.mode === 'split') {
            const splitRes = await initiateReservationEditSplitPaymentAction(
              clubInfo.id,
              item.id,
              { ...changeFields, creditAmount: creditBalance },
            );
            if (splitRes?.paymentId && splitRes?.paymentIntent) {
              await setup(null, null, splitRes.paymentIntent);
              const { error } = await presentPaymentSheet();
              if (error) {
                if (error.code !== 'Canceled') {
                  Toast.show({
                    type: 'error',
                    text2: error.message ?? t('payment_failed'),
                  });
                }
                return;
              }
              editPaymentFields.splitPaymentId = splitRes.paymentId;
            } else if (splitRes?.fullyPaidByCredit) {
              editPaymentFields.useCredit = true;
            } else {
              Toast.show({ type: 'error', text2: t('payment_failed') });
              return;
            }
          } else if (editPlan.mode === 'interactive') {
            if (!preview?.paymentIntent) {
              Toast.show({ type: 'error', text2: t('payment_failed') });
              return;
            }
            await setup(null, null, preview.paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              if (error.code !== 'Canceled') {
                Toast.show({
                  type: 'error',
                  text2: error.message ?? t('payment_failed'),
                });
              }
              return;
            }
            editPaymentFields.sessionId =
              preview.sessionId ??
              String(preview.paymentIntent).split('_secret_')[0];
          }
          const editBody = {
            ...editPaymentFields,
            id: item.id,
            resourceId: selectedCourt?.id,
            supplements,
            guestPlayers: guestsData.filter(x => isCompleteGuestRow(x)).map(x => ({
              firstName: String(x.firstName).trim(),
              lastName: String(x.lastName).trim(),
              phone: String(x.phone).trim(),
              email: String(x.email).trim().toLowerCase(),
              genderCode: String(x.genderCode).trim(),
            })),
            players,
            startTime: `${selectedDay} ${sorted[0].from}`,
            endTime: `${selectedDay} ${sorted[sorted.length - 1].to}`,
            amount: isFree ? 0 : total,
            description: description.trim(),
            ...(reservationTitle.trim() ? { title: reservationTitle.trim() } : {}),
            ...(reservationCustomTypeId ? { customTypeId: reservationCustomTypeId } : {}),
            ...(showCompetitionType && selectedCompetitionTypeOption?.value
              ? { eventTypeId: Number(selectedCompetitionTypeOption.value) }
              : {}),
          };

          res = await updateReservationCourtAction(
            clubInfo?.id,
            editBody as any,
          );
        } else {
          res = await addReservationCourtAction(clubInfo?.id, body);
        }

        if (res) {
          if (item) {
            setIsRefreshing(true);
            refetch();
            if (editDelta < -0.01) {
              Toast.show({
                type: 'success',
                text2: t('res_edit_updated_refund', { amount: Math.abs(editDelta).toFixed(2) }),
              });
            } else if (editDelta > 0.01) {
              Toast.show({
                type: 'success',
                text2: t('res_edit_updated_charged', { amount: editDelta.toFixed(2) }),
              });
            }
            navigation.goBack();
            return;
          }

        
          if (linkedMatch?.id) {
            const newPlayerIds = selectedPlayers
              .map(p => p.id)
              .filter(id => !linkedMatchPlayerIds.includes(id));
            if (newPlayerIds.length > 0) {
              await addUserToEventAction({
                userIds: newPlayerIds,
                eventId: linkedMatch.id,
              });
            }
          }

          // Hand the booked slot back to the caller (e.g. ladder challenge →
          // scheduleChallengeAction) so it can be linked to this reservation.
          if (onReserved) {
            onReserved({
              resourceId: selectedCourt.id,
              startTime: startTimestamp,
              endTime: endTimestamp,
              reservationId: res.id ?? res.data?.id,
            });
          }

          if (Number(total) <= 0 || payment !== 2) {
            // Path A: free / membership — no Stripe needed
            setIsRefreshing(true);
            refetch();
            if (clubInfo?.allowGuest == 2 && guestsData?.length > 0) {
              const clubs = await userClubsAction();
              setUserClubs(clubs);
            }
            Toast.show({ type: 'success', text2: t('court_reserved') });
            navigation.goBack();
          } else if (res?.cardPaid) {
            // Saved card: backend already charged off-session, no Stripe UI needed.
            setIsRefreshing(true);
            refetch();
            if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
              const clubs = await userClubsAction();
              setUserClubs(clubs);
            }
            Toast.show({ type: 'success', text2: t('court_reserved') });
            navigation.goBack();
          } else if (isSplitPayment) {
            // Path C: credit + optional Stripe for remainder
            const creditToApply = Math.min(creditBalance, payableTotal);
            const splitRes = await initiateSplitPaymentAction({
              reservationId: res.id ?? res.data?.id,
              creditAmount: creditToApply,
              app: true,
            });

            if (splitRes.fullyPaidByCredit) {
              setIsRefreshing(true);
              refetch();
              if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
                const clubs = await userClubsAction();
                setUserClubs(clubs);
              }
              Toast.show({ type: 'success', text2: t('court_reserved') });
              navigation.goBack();
            } else if (splitRes.paymentIntent) {
              await setup(null, null, splitRes.paymentIntent);
              const { error } = await presentPaymentSheet();
              if (error) {
                await rollbackUnpaidReservation(res.id ?? res.data?.id);
                Toast.show({
                  type: 'error',
                  text2: error.message ?? t('payment_failed'),
                });
              } else {
                setIsRefreshing(true);
                refetch();
                if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
                  const clubs = await userClubsAction();
                  setUserClubs(clubs);
                }
                Toast.show({ type: 'success', text2: t('court_reserved') });
                navigation.goBack();
              }
            }
          } else {
            // Path B: full Stripe payment
            const paymentIntent = res?.paymentIntent;
            const ephemeralKey = res?.ephemeralKey;
            const customer = res?.customer;

            await setup(customer, ephemeralKey, paymentIntent);
            const { error } = await presentPaymentSheet();

            if (error) {
              await rollbackUnpaidReservation(res.id ?? res.data?.id);
              Toast.show({
                type: 'error',
                text2: error.message ?? t('payment_failed'),
              });
            } else {
              setIsRefreshing(true);
              refetch();
              if (clubInfo?.allowGuest == 1 && guestsData?.length > 0) {
                const clubs = await userClubsAction();
                setUserClubs(clubs);
              }
              Toast.show({ type: 'success', text2: t('court_reserved') });
              navigation.goBack();
            }
          }
        }
      } catch (e: any) {
        // A reservation was already created server-side (new booking, not an
        // edit) before this step threw — don't leave it unpaid on the books.
        if (!item) {
          await rollbackUnpaidReservation(res?.id ?? res?.data?.id);
        }
        const raw =
          e?.message ?? e?.error ?? (typeof e === 'string' ? e : null);
        const message = Array.isArray(raw) ? raw.join(', ') : raw;
        Toast.show({
          type: 'error',
          text2: message || t('payment_failed') || 'Payment failed',
        });
      } finally {
        setIsSubmit(false);
      }
    } else {
      Toast.show({
        type: 'error',
        text2: 'Fill all parts please!',
      });
      setIsSubmit(false);
    }
  };

  // Fetch the user's upcoming matches that don't have a court reservation yet
  // for the "Reserving for a Match?" link section.
  useEffect(() => {
    if (!showMatchLinkSection || !clubInfo?.id) return;
    setIsLoadingMatches(true);
    getMyMatchesWithoutReservationAction(userInfo?.userId)
      .then(res => {
        const list = res?.data ?? (Array.isArray(res) ? res : []);
        const clubMatches = (Array.isArray(list) ? list : []).filter(
          (m: any) => m?.facilityId === clubInfo?.id,
        );
        setMatchesWithoutReservation(clubMatches);
      })
      .finally(() => setIsLoadingMatches(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMatchLinkSection, clubInfo?.id]);

  // *----------------------------------- match link functions ----------------------------------- */

  const getMatchDisplayInfo = (match: any) => {
    const sportName = sports?.find(
      (s: any) => Number(s.id) === Number(match.sportId),
    )?.name;
    const typeName = matchTypes.find(
      x => x.gender === match.genderCode && x.size === match.teamSize,
    )?.name;
    const levelFromName = sportsLevel?.find(
      (l: any) => Number(l.id) === Number(match.levelMinId),
    )?.name;
    const levelToName = sportsLevel?.find(
      (l: any) => Number(l.id) === Number(match.levelMaxId),
    )?.name;
    const levelLabel =
      levelFromName && levelToName ? `${levelFromName} - ${levelToName}` : null;
  
    const creatorAvatar =
      Number(match.createdBy) === Number(userInfo?.userId)
        ? userInfo?.profileImage
        : (match.users ?? []).find((u: any) => u.userId === match.createdBy)
          ?.profileImage;
    return { sportName, typeName, levelLabel, creatorAvatar };
  };

  const unlinkMatchHandler = () => {
    setSelectedPlayers(prev =>
      prev.filter(p => !linkedMatchPlayerIds.includes(p.id)),
    );
    setLinkedMatch(null);
    setLinkedGameId(null);
    setLinkedMatchPlayerIds([]);
  };

  const linkMatchHandler = async (match: any) => {
    if (linkedMatch?.id === match?.id) {
      unlinkMatchHandler();
      return;
    }
    if (linkedMatch) {
      unlinkMatchHandler();
    }
    setIsLinkingMatch(true);
    try {
      const game = await ensureGameForEventAction(match.id);
      const gameId = (game as any)?.id;
      if (!gameId) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
        return;
      }
      const matchPlayerIds = (match.userEvents ?? [])
        .map((u: any) => u.userId)
        .filter((id: number) => id != null && id !== userInfo?.userId);

      setSelectedPlayers(prev => {
        const existingIds = new Set(prev.map(p => p.id));
        const newPlayers = matchPlayerIds
          .filter((id: number) => !existingIds.has(id))
          .map((id: number) => {
            const info = (match.users ?? match.userEvents ?? []).find(
              (u: any) => u.userId === id,
            );
            return {
              id,
              userId: id,
              firstName: info?.firstName,
              profileImage: info?.profileImage,
            } as any;
          });
        return [...prev, ...newPlayers];
      });
      setLinkedMatchPlayerIds(matchPlayerIds);
      setLinkedMatch(match);
      setLinkedGameId(gameId);
      setMatchesWithoutReservation(prev =>
        prev.some(m => m.id === match.id) ? prev : [...prev, match],
      );
    } finally {
      setIsLinkingMatch(false);
    }
  };

  // *----------------------------------- players functions----------------------------------- */

  const getActiveMembershipFromData = (memberData: any) =>
    memberData?.membership?.find(
      (m: any) =>
        // eslint-disable-next-line eqeqeq
        m?.membership?.facilityMembership?.facilityId == clubInfo?.id &&
        m?.endTime > moment().unix(),
    )?.membership?.facilityMembership ?? null;

  const guestPassCount = reserveFor
    ? Number((reserveFor as any).passCount ?? 0)
    : club?.passCount;
  const guestMembershipInfo = reserveFor
    ? getActiveMembershipFromData(reserveFor)
    : membershipInfo;
  const staffCanAddGuest =
    clubInfo?.allowGuest == 1 &&
    (guestMembershipInfo?.maxGuest == null ||
      guestsData.length < Number(guestMembershipInfo.maxGuest)) &&
    guestPassCount > guestsData.length;

  const checkMembershipForPlayer = async (item: any): Promise<boolean> => {
    if (item.id in playerMembershipMap) return playerMembershipMap[item.id];
    const has = !!getActiveMembershipFromData(item);
    setPlayerMembershipMap(prev => ({ ...prev, [item.id]: has }));
    return has;
  };

  const onSelectPlayerHandler = async (item: memberResType) => {
    const index = selectedPlayers.findIndex(i => i.id === item.id);

    if (index > -1) {
      const newData = [...selectedPlayers];
      newData.splice(index, 1);
      setSelectedPlayers(newData);
      setPlayerMembershipMap(prev => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }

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
      const maxGuests =
        guestMembershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0;
      const canAddGuest =
        (clubInfo?.allowGuest === 1 && guestsData.length < maxGuests) ||
        (clubInfo?.allowGuest === 1 && guestPassCount > guestsData?.length);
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
    const filterd = selectedPlayers.filter(i => i.id != item.id);
    setSelectedPlayers(filterd);
  };

  const handleAddGuest = () => {
    const maxGuests = guestMembershipInfo?.maxGuest ?? clubInfo?.guestMaxLimit ?? 0;
    const canAdd = showReserveFor
      ? staffCanAddGuest
      : (clubInfo?.allowGuest == 1 && guestsData.length < maxGuests) ||
        (clubInfo?.allowGuest == 1 && guestPassCount > guestsData?.length);
    if (canAdd) setGuestModalIndex(-1);
  };

  const handleDeleteGuest = (index: number) => {
    setGuestsData(guestsData.filter((_, i) => i !== index));
  };

  const closeGuestModal = () => setGuestModalIndex(null);

  const submitGuest = (values: GuestFormValues) => {
    const index = guestModalIndex !== null && guestModalIndex >= 0 ? guestModalIndex : null;
    setGuestsData(prev => upsertAt(prev, index, values));
    setGuestModalIndex(null);
  };

  const validateGuestEmail = async (email: string) => {
    const editingIndex = guestModalIndex !== null && guestModalIndex >= 0 ? guestModalIndex : -1;
    const conflict = getGuestEmailConflict(
      { id: 'candidate', email },
      guestsData
        .map((g, i) => ({ id: String(i), email: g.email }))
        .filter(g => Number(g.id) !== editingIndex),
      userInfo?.email,
    );
    if (conflict) return conflict;
    const status = await checkEmailAvailabilityAction(
      normalizeGuestEmail(email),
      clubInfo?.id,
    );
    return status === 1 ? FACILITY_MEMBER_EMAIL_MESSAGE : undefined;
  };

  const isCompleteGuestRow = (g: GuestType) => isReservationGuestComplete(g);

  function guestsCostHandler() {
    return (
      (guestsData?.filter(x => isCompleteGuestRow(x)).length ?? 0) *
      (Number(clubInfo?.guestCost) || 0)
    );
  }

  // *----------------------------------- title section ----------------------------------- */

  const handleGatedSlotSelected = ({
    courtId,
    date,
    start,
    end,
  }: {
    courtId: number;
    date: string;
    start: string;
    end: string;
  }) => {
    userPickedCourtRef.current = true;
    setSelectedDay(date);
    setCurrentDate(date);
  
    setSelectedTimes([]);
    const matched = CourtsItems.find((c: any) => Number(c.id) === Number(courtId));
    if (matched) {
      setSelectedCourt(matched);
    }
    setGatedPickedRange({ start, end });
  };

  const titleSection = (item: {
    id: number;
    title: string;
    onPress: () => void;
    isOpen: boolean;
    count?: number;
  }) => {
    return (
      <Pressable
        onPress={item.onPress}
        style={[
          homeStyles.pressContainer,
          { flexDirection: langStyle.flexDirection },
        ]}>
        <View style={homeStyles.numContainer}>
          <Text style={homeStyles.num}>{item.id}</Text>
        </View>

        <Text style={[homeStyles.title, { flex: 1 }]}>{t(item.title)}</Text>

        {!!item.count && (
          <View style={homeStyles.countBadge}>
            <Text style={homeStyles.countBadgeText}>{item.count}</Text>
          </View>
        )}

        <ChevronDownSvg
          style={{ transform: item.isOpen ? [{ rotate: '180deg' }] : [] }}
        />
      </Pressable>
    );
  };

  // *-------------------------------------- render items ----------------------------------------- */

  const getVisibleCourtTimes = (): TimesItemType[] => {
    const baseCourtTimes =
      courtTimes?.filter(x => {
        const isEditedSlot =
          !!item && selectedTimes.some(s => s.from === x.from);
        if (
          !isEditedSlot &&
          moment().isSame(moment(selectedDay), 'day') &&
          !moment().isBefore(moment(x.to, 'HH:mm'))
        ) {
          return false;
        }
        return x.available || x.reserved || isEditedSlot;
      }) ?? [];
    return isLessonOverlayFilterActive(fromOverlay, isLessonTab, !!item)
      ? filterLessonOverlaySlots(
          baseCourtTimes,
          overlayWindowsForSelectedCourt,
          selectedTimes.map(s => s.from),
        )
      : baseCourtTimes;
  };

  const handleSelectItem = (item: TimesItemType) => {
    const max = maxReserveToNumber(selectedCourt?.maxReservation, clubInfo?.cellDivisionCount ?? 2);
    const index = selectedTimes.findIndex(i => i.from === item.from);
    if (index >= 0) {
      let temp = [...selectedTimes];
      const res = temp.slice(0, index);
      setSelectedTimes(res);
    } else {
      const range = pickSlotRange(
        getVisibleCourtTimes(),
        selectedTimes,
        item,
        max,
      );
      if (range) setSelectedTimes(range);
    }
  };

  const selectRentalHandler = (item: GetResourcesRentalsType) => {
    let newData = [...rentals];
    const index = rentals.findIndex(
      (rental: GetResourcesRentalsType) => rental.id === item.id,
    );
    if (item.isChecked) {
      newData[index].count = 0;
    } else {
      newData[index].count = 1;
    }
    newData[index].isChecked = !item.isChecked;
    setRentals(newData);
  };

  const renderRentalItem: ListRenderItem<GetResourcesRentalsType> = ({
    item,
  }) => (
    <View
      key={item.id}
      style={[globalStyles.rowBetween, { flex: 1, gap: normalize(6) }]}>
      <Pressable
        onPress={() => selectRentalHandler(item)}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: normalize(6),
        }}>
        <Checkbox
          label=""
          checked={item?.isChecked ?? false}
          onPress={() => selectRentalHandler(item)}
        />

        {RentalsData[item.type.id - 2]?.icon}

        <Text
          numberOfLines={1}
          style={[componentStyles.text14reg40, { flex: 1 }]}>
          {item.name || item.type.name}
        </Text>
      </Pressable>

      <View style={{ alignItems: 'center' }}>
        {item?.isChecked && (
          <>
            <Counter
              item={item}
              iconWidth={12}
              iconHeight={12}
              count={item.count ?? 0}
              addHandler={() => rentalCountHandler(item, 'add')}
              removeHandler={() => rentalCountHandler(item, 'remove')}
              containerStyle={{
                width: normalize(89),
                marginStart: normalize(14),
                paddingVertical: normalize(4),
              }}
            />
            {(() => {
              const maxCount = getRentalMaxCount(item);
              return Number.isFinite(maxCount) && (item.count ?? 0) >= maxCount ? (
                <Text style={{ color: myColors.error, fontSize: normalize(11), marginTop: normalize(2) }}>
                  {t('max_is', { count: maxCount })}
                </Text>
              ) : null;
            })()}
          </>
        )}
      </View>

      <View
        style={{
          minWidth: normalize(36),
          justifyContent: 'center',
          alignItems: 'flex-end',
        }}>
        <Text style={componentStyles.text14reg40}>
          {rentalPriceLabel(item, rentalHours)}
        </Text>
      </View>
    </View>
  );
  async function loadMembers(query: any, signal) {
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

  const resolveMembershipLabel = (item: any): string | undefined => {
    const entries: any[] = item?.membership;
    if (!Array.isArray(entries) || !entries.length) return undefined;
    const now = moment().unix();
    const active =
      entries.find((e: any) => !e?.endTime || Number(e.endTime) > now) ??
      entries[0];
    return active?.membership?.facilityMembership?.name;
  };

  const renderItemHandler: ListRenderItem<TimesItemType> = ({
    item: timeItem,
  }) => {
    const isSelected = selectedTimes.find(x => x?.from == timeItem?.from);
    const isLessonHint =
      isLessonTab && timeItem.available && lessonHintSlots.has(timeItem.from);
    return (
      <Pressable
        disabled={!timeItem.available}
        onPress={() => {
          handleSelectItem(timeItem);
        }}
        style={[
          styles.timeBox,
          {
            width: '49%',
            borderColor: timeItem.available
              ? myColors.neutral95
              : timeItem.reserved
                ? myColors.error80
                : myColors.gray60,
            backgroundColor: isSelected
              ? myColors.primary60
              : isLessonHint
                ? myColors.warning
                : timeItem.available
                  ? myColors.gray10
                  : timeItem.reserved
                    ? myColors.error95
                    : myColors.gray60,
          },
        ]}>
        <Text
          style={[
            styles.timeTxt,
            {
              color: isSelected
                ? myColors.white
                : timeItem.available
                  ? myColors.neutral
                  : timeItem.reserved
                    ? myColors.error40
                    : '#9a9a9a',
            },
          ]}>
          {timeItem.time}
        </Text>
      </Pressable>
    );
  };
  // *-------------------------------------------------------------------------------- */

  const calendarColorConfig = parseCalendarColors(clubInfo);
  const defaultReservationTypeOption: DropdownItem<string> =
    isLessonTab || hasPreAttachedCoach
      ? {
          value: 'default',
          label: t('lesson') || 'Lesson',
          color: calendarColorConfig.lesson?.color || DEFAULT_LESSON_COLOR,
        }
      : {
          value: 'default',
          label: t('admin_created_reservation') || 'Admin Created Reservation',
          color: calendarColorConfig.reservation?.color || DEFAULT_RESERVATION_COLOR,
        };
  const reservationTypeOptions: DropdownItem<string>[] = [
    defaultReservationTypeOption,
    ...(calendarColorConfig.customTypes ?? []).map(ct => ({
      value: ct.id,
      label: ct.label,
      color: ct.color,
    })),
  ];
  const selectedReservationTypeOption =
    reservationTypeOptions.find(
      o => o.value === (reservationCustomTypeId ?? 'default'),
    ) ?? defaultReservationTypeOption;

  const facilitySportOptions: DropdownItem<string>[] =
    sports
      ?.filter((s: any) => clubInfo?.sports?.some((fs: any) => fs.sportId == s.id))
      ?.map((s: any) => ({ value: String(s.id), id: s.id, label: s.name })) ?? [];
  const selectedFacilitySportOption = facilitySportOptions.find(
    o => o.value === reservationSportFilter?.value,
  );

  const competitionSportId =
    reservationSportFilter?.id ?? selectedCourt?.sportId;
  const showCompetitionType = !isReservationOnlySport(competitionSportId);

  const validGuestsForType = guestsData.filter(x => isCompleteGuestRow(x));
  const competitionHeadcount = 1 + selectedPlayers.length + validGuestsForType.length;
  const competitionGenders = Array.from(
    new Set(
      [
        reserveFor?.gender?.code ?? userInfo?.gender?.code,
        ...selectedPlayers.map((p: any) => p?.gender?.code),
        ...validGuestsForType.map(g => g.genderCode),
      ].filter(Boolean),
    ),
  );
  const allowedCompetitionSizes =
    competitionHeadcount > 2 ? [2] : competitionHeadcount === 2 ? [1] : [1, 2];
  const allowedCompetitionGenders =
    competitionGenders.length === 0
      ? ['M', 'F', 'A']
      : competitionGenders.length === 1
        ? [competitionGenders[0], 'A']
        : ['A'];
  const competitionTypeOptions: DropdownItem<string>[] = [
    { value: '', label: t('no_restriction') || 'No Restriction' },
    ...matchTypes
      .filter(
        mt =>
          allowedCompetitionSizes.includes(mt.size) &&
          allowedCompetitionGenders.includes(mt.gender),
      )
      .map(mt => ({ value: String(mt.id), label: mt.name })),
  ];
  const selectedCompetitionTypeOption =
    competitionTypeOptions.find(
      o => o.value === (reservationEventTypeId != null ? String(reservationEventTypeId) : ''),
    ) ?? competitionTypeOptions[0];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      {/* <LoadingOverlay visible={isSubmit} /> */}

      <MyHeader
        title={
          item && isLesson
            ? t('edit_lesson')
            : item || (isChallenge && court)
              ? t('edit_reserve')
              : bookAsInstructor
                ? t('add_new_lesson')
                : hideCourtPicker
                  ? t('new_reservation')
                  : t('reserve_court')
        }
        rightNode={
          <Pressable
            style={{ paddingEnd: normalize(16) }}
            onPress={() => goBackHandler(navigation)}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
            <CrossSvg />
          </Pressable>
        }
      />

      <ScrollLayout>
        <View
          style={{
            paddingHorizontal: normalize(16),
            marginBottom: normalize(70),
          }}>
          {showReserveFor ? (
            <View style={{ marginTop: normalize(16), zIndex: 30 }}>
              <ReserveForPicker
                selected={reserveFor}
                onSelect={item => {
                  setReserveFor(item);
                  setReserveForIsNew(false);
                  setReserveForIsGuest(false);
                  setReserveForMembershipLabel(resolveMembershipLabel(item));
                }}
                onClear={() => {
                  setReserveFor(null);
                  setReserveForIsNew(false);
                  setReserveForIsGuest(false);
                  setReserveForMembershipLabel(undefined);
                }}
                search={loadMembers}
                isNewMember={reserveForIsNew}
                isGuest={reserveForIsGuest}
                membershipLabel={reserveForMembershipLabel}
                onAddNew={() =>
                  navigation.navigate('AddNewMemberGuest', {
                    onCreated: member => {
                      if (!member?.id) return;
                      setReserveFor(member);
                      setReserveForIsNew(!!member.isNew);
                      setReserveForIsGuest(!!member.isGuest);
                      setReserveForMembershipLabel(member.membershipLabel);
                    },
                  })
                }
              />
            </View>
          ) : null}
          {showAdminReservationFields ? (
            <>
              <View style={{ marginTop: normalize(16) }}>
                <Input
                  value={reservationTitle}
                  placeholder={t('reservation_title') || 'Title'}
                  onChangeText={setReservationTitle}
                />
              </View>
              <View style={{ marginTop: normalize(16) }}>
                <DropdownComponent
                  disabled={false}
                  label={t('reservation_type') || 'Reservation Type'}
                  data={reservationTypeOptions}
                  value={selectedReservationTypeOption}
                  onValueChange={opt =>
                    setReservationCustomTypeId(
                      opt.value === 'default' ? undefined : opt.value,
                    )
                  }
                />
              </View>
              <View style={{ marginTop: normalize(16) }}>
                <DropdownComponent
                  disabled={false}
                  label={t('sport') || 'Sport'}
                  data={facilitySportOptions}
                  value={selectedFacilitySportOption}
                  onValueChange={opt => {
                    setReservationSportFilter(opt.value ? opt : undefined);
                    if (opt.id != null) {
                      setSelectedCourt(undefined);
                      setSelectedTimes([]);
                    }
                  }}
                />
              </View>
              {showCompetitionType ? (
                <View style={{ marginTop: normalize(16) }}>
                  <DropdownComponent
                    disabled={false}
                    label={t('competition_type') || 'Competition Type'}
                    data={competitionTypeOptions}
                    value={selectedCompetitionTypeOption}
                    onValueChange={opt =>
                      setReservationEventTypeId(
                        opt.value ? Number(opt.value) : undefined,
                      )
                    }
                  />
                </View>
              ) : null}
            </>
          ) : null}
          {showTabsBar ? (
            <View
              style={[
                styles.reservationTabsRow,
                { marginTop: showAdminReservationFields ? normalize(16) : 0 },
              ]}>
              <Pressable
                style={[
                  styles.reservationTab,
                  reservationTab === 'court' && styles.reservationTabActive,
                ]}
                onPress={() => setReservationTab('court')}>
                <CourtSvg
                  width={normalize(18)}
                  height={normalize(18)}
                  color={
                    reservationTab === 'court'
                      ? myColors.primary
                      : myColors.neutral40
                  }
                />
                <Text
                  style={[
                    styles.reservationTabText,
                    reservationTab === 'court' &&
                      styles.reservationTabTextActive,
                  ]}>
                  {t('court_only') || 'Court Only'}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.reservationTab,
                  reservationTab === 'lesson' && styles.reservationTabActive,
                ]}
                onPress={() => setReservationTab('lesson')}>
                <CalendarSvg
                  width={normalize(18)}
                  height={normalize(18)}
                  color={
                    reservationTab === 'lesson'
                      ? myColors.primary
                      : myColors.neutral40
                  }
                />
                <Text
                  style={[
                    styles.reservationTabText,
                    reservationTab === 'lesson' &&
                      styles.reservationTabTextActive,
                  ]}>
                  {t('court_plus_lesson') || 'Court + Lesson'}
                </Text>
              </Pressable>
            </View>
          ) : null}
          <View
            style={{
              marginTop:
                showAdminReservationFields || showTabsBar || showReserveFor
                  ? normalize(16)
                  : 0,
            }}>
            {titleSection(titleSectionData[0])}
          </View>
          {isDate ? (
            <View style={{ marginTop: normalize(16) }}>
              {shouldShowGatedSlots({ hideCourtPicker, item, isLesson }) ? (
                <>
                  <GatedTimeSportSection onSlotSelected={handleGatedSlotSelected} />
                  {isLimitReached && (
                    <View
                      style={{
                        backgroundColor: myColors.error95,
                        borderRadius: normalize(8),
                        paddingHorizontal: normalize(12),
                        paddingVertical: normalize(8),
                        marginTop: normalize(8),
                      }}>
                      <Text
                        style={{ color: myColors.error40, fontSize: normalize(13) }}>
                        {t('reservation_limit_reached')}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <>
              {bookAsInstructor &&
                (() => {
                  const dayWindows = (
                    instructorAvailByDay[moment(selectedDay).day()] ?? []
                  ).filter(w => {
                    const courtSportId = getCourtSportId(selectedCourt?.id);
                    if (w.resourceId != null) {
                      return Number(w.resourceId) === Number(selectedCourt?.id);
                    }
                    if (w.sportId != null && courtSportId != null) {
                      return Number(w.sportId) === Number(courtSportId);
                    }
                    return true;
                  });
                  if (!dayWindows.length) return null;
                  return (
                    <View style={styles.schedulingBanner}>
                      <Text style={styles.schedulingBannerTitle}>
                        {t('availability') || 'Availability'}
                      </Text>
                      <Text style={styles.schedulingBannerTime}>
                        {dayWindows
                          .map(
                            w =>
                              `${moment(w.from, 'HH:mm').format('HH:mm')} – ${moment(
                                w.to,
                                'HH:mm',
                              ).format('HH:mm')}`,
                          )
                          .join('  ·  ')}
                      </Text>
                    </View>
                  );
                })()}
              <WeeklyCalendar
                disabled={!!item}
                currentDate={currentDate}
                selectedDate={selectedDay}
                maxDate={reservationMaxDate}
                clubAvailabilities={clubInfo?.workHours}
                availableDaysOfWeek={
                  bookAsInstructor ? instructorAvailableDays : undefined
                }
                setCurrentDate={c => setCurrentDate(c)}
                setSelectedDate={t => {
                  setSelectedDay(t);
                  setCurrentDate(t);
                  setInstructorScheduling(null);
                  setScheduleLockActive(false);
                  // Keep the previously picked time selected across a date
                  // change (matches web) — getTime() reconciles it against
                  // the new day's availability once loaded.
                }}
              />

              {isLimitReached && (
                <View
                  style={{
                    backgroundColor: myColors.error95,
                    borderRadius: normalize(8),
                    paddingHorizontal: normalize(12),
                    paddingVertical: normalize(8),
                    marginTop: normalize(8),
                  }}>
                  <Text
                    style={{ color: myColors.error40, fontSize: normalize(13) }}>
                    {t('reservation_limit_reached')}
                  </Text>
                </View>
              )}

              {hideCourtPicker ? null : (
              <DropdownComponent
                disabled={false}
                data={
                  (() => {
                    const activeSportFilterId =
                      reservationSportFilter?.id ??
                      (item ? getCourtSportId(item.resourceId) : undefined);
                    return activeSportFilterId != null
                      ? CourtsItems.filter(
                          c => Number(c.sportId) === Number(activeSportFilterId),
                        )
                      : CourtsItems;
                  })()
                }
                placeHolder="Courts"
                emptyText={t('no_courts_found') || 'No courts found'}
                value={selectedCourt}
                onValueChange={handleValueChange}
                containerStyle={{ marginTop: normalize(16) }}
              />
              )}

              <Text style={styles.maxTxt}>
                {selectedCourt?.maxReservation && isWorkHours
                  ? `Max: ${selectedCourt?.maxReservation}`
                  : ''}
              </Text>

              {selectedCourt?.id ? (
                isWorkHours ? (
                  (() => {
                    const filteredCourtTimes = getVisibleCourtTimes();
                    if (!isLoading && filteredCourtTimes.length === 0) {
                      return (
                        <View style={{ marginBottom: normalize(4) }}>
                          <Text style={styles.instructorEmptyText}>
                            {t('no_time_slots_available') ||
                              'No time slots available for this day.'}
                          </Text>
                        </View>
                      );
                    }
                    dragContextRef.current = {
                      slots: filteredCourtTimes,
                      max: maxReserveToNumber(
                        selectedCourt?.maxReservation,
                        clubInfo?.cellDivisionCount ?? 2,
                      ),
                    };
                    return (
                      <GestureDetector gesture={slotDragGesture}>
                        <View onLayout={onSlotGridLayout}>
                          <FlatList
                            data={filteredCourtTimes}
                            scrollEnabled={false}
                            showsVerticalScrollIndicator={false}
                            keyExtractor={item => item.id.toString()}
                            columnWrapperStyle={{ gap: isDate ? 8 : 0 }}
                            numColumns={2}
                            renderItem={isLoading ? () => null : renderItemHandler}
                            contentContainerStyle={{
                              gap: 8,
                              marginBottom: normalize(24),
                            }}
                          />
                        </View>
                      </GestureDetector>
                    );
                  })()
                ) : (
                  <View
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: normalize(20),
                    }}>
                    <Text>{t('no_work_hours')}</Text>
                  </View>
                )
              ) : null}

              {isLoading && (
                <Spinner color={myColors.primary} style={{ marginBottom: 30 }} />
              )}

              {(isLessonTab || item) && selectedCourt?.id && selectedTimes?.length > 0 ? (
                <Input
                  value={description}
                  placeholder={t('description') || 'Description'}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                  containerStyle={{
                    marginTop: normalize(16),
                    minHeight: normalize(90),
                    paddingTop: normalize(12),
                  }}
                />
              ) : null}

              {isLessonTab && selectedCourt?.id && !selectedTimes?.length ? (
                <View style={styles.instructorSection}>
                  <Text style={styles.instructorEmptyText}>
                    {t('select_lesson_slot') ||
                      'Select a time slot to see available instructors.'}
                  </Text>
                </View>
              ) : null}

              {isLessonTab && selectedCourt?.id && selectedTimes?.length > 0 && !canSeeInstructorPicker ? (
                <View style={styles.instructorSection}>
                  <Text style={styles.instructorSectionTitle}>
                    {selectedInstructor
                      ? `${t('instructor') || 'Instructor'}: ${formatFullName(selectedInstructor)}`
                      : t('no_instructor_available') ||
                        'No Instructor is available for this slot'}
                  </Text>
                </View>
              ) : null}

              {isLessonTab && selectedCourt?.id && selectedTimes?.length > 0 && canSeeInstructorPicker ? (
                <View style={styles.instructorSection}>
                  <Text style={styles.instructorSectionTitle}>
                    {isLoadingInstructors
                      ? t('select_instructor') || 'Select Instructor'
                      : `${availableInstructors.length} ${t('instructor_available') || 'Instructor available'}:`}
                  </Text>
                  {isLoadingInstructors ? (
                    <Spinner color={myColors.primary} />
                  ) : availableInstructors.length ? (
                    availableInstructors.map((coach: any) => {
                      const isSelected =
                        selectedInstructor?.userId === coach.userId;
                      const coachSport = (coach.sports ?? []).find(
                        (s: any) =>
                          Number(s.sportId) ===
                          Number(getCourtSportId(selectedCourt?.id)),
                      );
                      const sportName = sports?.find(
                        (s: any) => Number(s.id) === Number(coachSport?.sportId),
                      )?.name;
                      const levelLabel =
                        coachSport?.levelFrom != null && coachSport?.levelTo != null
                          ? `${coachSport.levelFrom} - ${coachSport.levelTo}`
                          : '';
                      const lowestTierPrice = (coachSport?.priceTiers ?? [])
                        .map((t2: any) => Number(t2.price ?? 0))
                        .sort((a: number, b: number) => a - b)[0] ?? 0;
                      return (
                        <Pressable
                          key={coach.userId}
                          onPress={() =>
                            setSelectedInstructor(isSelected ? null : coach)
                          }
                          style={[
                            styles.matchLinkRow,
                            { alignItems: 'center' },
                            isSelected && styles.matchLinkRowSelected,
                          ]}>
                          <View style={styles.matchRadioOuter}>
                            {isSelected ? (
                              <View style={styles.matchRadioInner} />
                            ) : null}
                          </View>
                          {coach.profileImage ? (
                            <FastImage
                              source={{ uri: coach.profileImage }}
                              style={styles.instructorAvatar}
                            />
                          ) : (
                            <ProfilePlaceholder
                              width={normalize(36)}
                              height={normalize(36)}
                            />
                          )}
                          <View style={{ flex: 1, gap: normalize(6) }}>
                            <Text
                              style={styles.matchLinkName}
                              numberOfLines={1}
                              ellipsizeMode="tail">
                              {formatFullName(coach)}
                            </Text>
                            {sportName ? (
                              <View style={styles.matchLinkBadge}>
                                <Text
                                  style={styles.matchLinkBadgeText}
                                  numberOfLines={1}
                                  ellipsizeMode="tail">
                                  {sportName}
                                  {levelLabel ? ` ${levelLabel}` : ''}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.instructorPrice}>
                            ${lowestTierPrice}/h
                          </Text>
                        </Pressable>
                      );
                    })
                  ) : (
                    <>
                      <Text style={styles.instructorEmptyText}>
                        {t('no_instructor_available') ||
                          'No Instructor is available for this slot'}
                      </Text>
                      <Button
                        title={t('request_a_lesson') || 'Request a Lesson'}
                        onPress={() =>
                          navigation.navigate('BookLesson', {
                            courtsDropdown,
                            refetch,
                          })
                        }
                        isLoading={isSubmit}
                        disabled={isSubmit}
                        style={{ marginTop: normalize(4) }}
                      />
                    </>
                  )}
                </View>
              ) : null}
                </>
              )}
            </View>
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {showMatchLinkSection ? (
            <View style={styles.matchLinkSection}>
              <Text style={styles.matchLinkTitle}>
                {t('reserving_for_a_match') || 'Reserving for a Match?'}
              </Text>
              {isLoadingMatches ? (
                <Spinner color={myColors.primary} />
              ) : (
                <>
                  {matchesWithoutReservation.map((match: any) => {
                    const isSelected = linkedMatch?.id === match.id;
                    const { sportName, typeName, levelLabel, creatorAvatar } =
                      getMatchDisplayInfo(match);
                    return (
                      <Pressable
                        key={match.id}
                        onPress={() => linkMatchHandler(match)}
                        disabled={isLinkingMatch}
                        style={[
                          styles.matchLinkRow,
                          isSelected && styles.matchLinkRowSelected,
                        ]}>
                        <View style={styles.matchRadioOuter}>
                          {isSelected ? (
                            <View style={styles.matchRadioInner} />
                          ) : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.matchLinkName} numberOfLines={1}>
                            {moment
                              .unix(match.startDate)
                              .format('dddd MMM D')}
                            {'  '}
                            {moment.unix(match.startDate).format(format)} -{' '}
                            {moment.unix(match.endDate).format(format)}
                          </Text>
                          <View style={styles.matchLinkBadgeRow}>
                            {sportName ? (
                              <View style={styles.matchLinkBadge}>
                                <Text style={styles.matchLinkBadgeText}>
                                  {sportName}
                                </Text>
                              </View>
                            ) : null}
                            {typeName ? (
                              <View style={styles.matchLinkBadge}>
                                <Text style={styles.matchLinkBadgeText}>
                                  {typeName}
                                </Text>
                              </View>
                            ) : null}
                            {levelLabel ? (
                              <View style={styles.matchLinkBadge}>
                                <Text style={styles.matchLinkBadgeText}>
                                  {levelLabel}
                                </Text>
                              </View>
                            ) : null}
                            {creatorAvatar ? (
                              <FastImage
                                source={{ uri: creatorAvatar }}
                                style={styles.matchLinkAvatar}
                              />
                            ) : (
                              <ProfilePlaceholder
                                width={normalize(20)}
                                height={normalize(20)}
                              />
                            )}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    style={styles.createMatchRow}
                    onPress={() =>
                      (navigation as any).navigate('AddMatch', {
                        onMatchCreated: (match: any) => {
                          setMatchesWithoutReservation(prev => {
                            const exists = prev.some(m => m.id === match?.id);
                            return exists ? prev : [match, ...prev];
                          });
                          linkMatchHandler(match);
                        },
                      })
                    }>
                    <Text style={styles.createMatchText}>
                      {t('create_new_match') || '+ Create New Match'}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : null}

          {titleSection(titleSectionData[1])}
          {!isChallenge &&
            !membershipInfo &&
            paymentModelId > 0 &&
            !allowNonMemberBypass ? (
            <View
              style={{
                backgroundColor: '#EBF9FF',
                borderRadius: normalize(8),
                paddingHorizontal: normalize(12),
                paddingVertical: normalize(8),
                marginBottom: normalize(12),
              }}>
              <Text style={{ color: '#3F7796', fontSize: normalize(13) }}>
                {t('membership_expired_warning')}
              </Text>
            </View>
          ) : null}
          {isChallenge && isPlayers ? (
            <View style={styles.vsWrap}>
              {[0, 1].map(side => {
                const teamPlayers = (challengeTeams as any[])[side] ?? [];
                return (
                  <React.Fragment key={side}>
                    <View style={styles.vsTeam}>
                      {teamPlayers.map((p: any, i: number) => {
                        const info =
                          p.user ??
                          challengeUserInfos.find(
                            (u: any) =>
                              Number(u.id ?? u.userId) === Number(p.userId),
                          ) ??
                          {};
                        const isYou =
                          Number(p.userId) === Number(userInfo?.userId);
                        const name = isYou
                          ? t('you') || 'You'
                          : `${info.firstName ?? ''} ${info.lastName ?? ''}`.trim() ||
                          `Player ${p.userId}`;
                        return (
                          <View key={i} style={styles.vsPlayer}>
                            {info.profileImage ? (
                              <FastImage
                                source={{ uri: info.profileImage }}
                                style={styles.vsAvatar}
                              />
                            ) : (
                              <ProfilePlaceholder
                                width={normalize(40)}
                                height={normalize(40)}
                              />
                            )}
                            <Text style={styles.vsName} numberOfLines={1}>
                              {name}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    {side === 0 && <Text style={styles.vsLabel}>VS</Text>}
                  </React.Fragment>
                );
              })}
            </View>
          ) : null}
          {!isChallenge && isPlayers ? (
            <>
              <AddPlayers
                selectedItems={selectedPlayers}
                onPressRemove={removePlayerHandler}
                onSelect={onSelectPlayerHandler}
                search={loadMembers}
                checkMembership={checkMembershipForPlayer}
                lockedInstructor={
                  editInstructor
                    ? {
                        name: [editInstructor.firstName, editInstructor.lastName]
                          .filter(Boolean)
                          .join(' '),
                        profileImage: editInstructor.profileImage,
                      }
                    : null
                }
              />

              {clubInfo?.allowGuest ? (
                <>
                  {clubInfo?.allowGuest == 1 ? (
                    <ROW
                      mt={24}
                      row
                      style={{ gap: 14 }}
                      aligncenter
                      justifybetween>
                      <ROW
                        flex
                        h={32}
                        aligncenter
                        justifycenter
                        br={4}
                        row
                        bg={
                          guestPassCount - guestsData?.length > 0
                            ? myColors['success95']
                            : myColors['error95']
                        }>
                        <TitleText
                          size={14}
                          weight={500}
                          color={
                            guestPassCount - guestsData?.length > 0
                              ? myColors['success30']
                              : myColors['error40']
                          }>
                          Guest Passes:{' '}
                        </TitleText>
                        <TitleText
                          size={14}
                          weight={700}
                          color={
                            guestPassCount - guestsData?.length > 0
                              ? myColors['success30']
                              : myColors['error40']
                          }>
                          {guestPassCount - guestsData?.length}
                        </TitleText>
                      </ROW>
                      <Pressable
                        style={{
                          flexDirection: 'row',
                          flex: 1,
                        }}
                        onPress={() => {
                          navigation.navigate('GuestPass');
                        }}>
                        <ROW
                          row
                          bg={'#EBF9FF'}
                          aligncenter
                          justifycenter
                          br={4}
                          h={32}
                          flex>
                          <TitleText
                            size={14}
                            weight={600}
                            color={myColors['primary']}>
                            Buy pass
                          </TitleText>
                          <ChevronRight color={myColors['primary']} />
                        </ROW>
                      </Pressable>
                    </ROW>
                  ) : null}
                  <Pressable
                    disabled={
                      showReserveFor
                        ? !staffCanAddGuest
                        : (clubInfo?.allowGuest == 1 &&
                        guestsData.length >=
                        (guestMembershipInfo?.maxGuest ??
                          clubInfo?.guestMaxLimit ??
                          0)) ||
                      (clubInfo?.allowGuest == 1 &&
                        guestPassCount < guestsData?.length)
                    }
                    onPress={handleAddGuest}
                    style={[
                      commonStyles.addContainer,
                      {
                        flexDirection: langStyle.flexDirection,
                        height: normalize(48),
                        marginTop: 0,
                      },
                    ]}>
                    {(() => {
                      const guestLimit =
                        guestMembershipInfo?.maxGuest ??
                        clubInfo?.guestMaxLimit ??
                        0;
                      const canAdd = showReserveFor
                        ? staffCanAddGuest
                        : (clubInfo?.allowGuest == 1 &&
                          guestsData.length < guestLimit) ||
                        (clubInfo?.allowGuest == 1 &&
                          guestPassCount > guestsData?.length);
                      return (
                        <>
                          <Plus
                            color={
                              canAdd ? myColors.primary : myColors.neutral70
                            }
                            style={{ marginStart: normalize(8) }}
                          />
                          <Text
                            style={[
                              commonStyles.addTxt,
                              {
                                fontSize: normalize(14),
                                color: canAdd
                                  ? myColors.primary
                                  : myColors.neutral70,
                              },
                            ]}>
                            {t('add_guest')}
                          </Text>
                        </>
                      );
                    })()}
                  </Pressable>

                  <View style={{ gap: normalize(12), marginBottom: normalize(24) }}>
                    {guestsData.map((guest, index) => {
                      const isIncomplete = showGuestErrors && !isCompleteGuestRow(guest);
                      const details = [guest.email, guest.phone].filter(Boolean).join(' · ');
                      return (
                        <View
                          key={index}
                          style={[
                            styles.guestRow,
                            isIncomplete && styles.guestRowError,
                          ]}>
                          <Pressable
                            style={{ flex: 1, gap: normalize(2) }}
                            onPress={() => setGuestModalIndex(index)}>
                            <Text
                              numberOfLines={1}
                              style={[componentStyles.text14reg40, styles.guestName]}>
                              {`${guest.firstName} ${guest.lastName}`.trim() || t('add_guest')}
                            </Text>
                            {details ? (
                              <Text numberOfLines={1} style={componentStyles.text14reg40}>
                                {details}
                              </Text>
                            ) : null}
                            {isIncomplete ? (
                              <Text
                                style={{
                                  color: myColors.error,
                                  fontSize: normalize(12),
                                }}>
                                {t('invalid_inputs')}
                              </Text>
                            ) : null}
                          </Pressable>
                          {clubInfo?.allowGuest === 1 ? (
                            <Text style={componentStyles.text14reg40}>
                              {t('due')}: $
                              {membershipInfo?.guestCost ?? clubInfo?.guestCost ?? 0}
                            </Text>
                          ) : null}
                          <Pressable
                            style={styles.trashCon}
                            onPress={() => handleDeleteGuest(index)}>
                            <TrashSvg />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </>
              ) : (
                <View style={{ height: normalize(24) }} />
              )}
            </>
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {titleSection(titleSectionData[2])}
          {isRentals ? (
            <FlatList
              data={visibleRentals}
              scrollEnabled={false}
              renderItem={renderRentalItem}
              keyExtractor={item => item.id.toString()}
              contentContainerStyle={{
                marginTop: normalize(8),
                marginBottom: normalize(24),
              }}
              ListHeaderComponent={() => {
                return (
                  <Text
                    style={[componentStyles.text14reg40, { marginBottom: 5 }]}>
                    {t('rentals_title')}
                  </Text>
                );
              }}
            />
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {titleSection(titleSectionData[3])}
          {isNoPriceTier && (activeScheduling || bookAsInstructor) && coachPlayerCount > 0 && (
            <View style={styles.noPriceTierBanner}>
              <Text style={styles.noPriceTierText}>
                Price tier not set for {coachPlayerCount} player
                {coachPlayerCount !== 1 ? 's' : ''}. Add a matching price tier
                for this lesson.
              </Text>
            </View>
          )}
          {isCheckout && item ? (
            editPreview ? (
              <View style={{ marginTop: normalize(16) }}>
                <View style={globalStyles.rowBetween}>
                  <Text style={componentStyles.text14reg40}>
                    {t('res_edit_previous_total')}:
                  </Text>
                  <Text style={componentStyles.text14reg40}>
                    ${editPreview.previous.toFixed(2)}
                  </Text>
                </View>
                <View style={globalStyles.rowBetween}>
                  <Text style={componentStyles.text14reg40}>
                    {t('res_edit_new_total')}:
                  </Text>
                  <Text style={componentStyles.text14reg40}>
                    ${editPreview.newTotal.toFixed(2)}
                  </Text>
                </View>
                <View style={globalStyles.rowBetween}>
                  <Text style={styles.editSummaryBold}>
                    {editPreview.delta > 0.01
                      ? t('res_edit_additional_due')
                      : editPreview.delta < -0.01
                        ? t('res_edit_refund_due')
                        : t('res_edit_change')}
                    :
                  </Text>
                  <Text
                    style={
                      editPreview.delta > 0.01 || editPreview.delta < -0.01
                        ? [styles.editSummaryBold, styles.editSummaryAmount]
                        : styles.editSummaryBold
                    }>
                    {editPreview.delta > 0.01 || editPreview.delta < -0.01
                      ? `$${Math.abs(editPreview.delta).toFixed(2)}`
                      : t('res_edit_no_price_change')}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ height: normalize(24) }} />
            )
          ) : isCheckout ? (
            <CheckOut
              subTotal={subTotal ?? 0}
              rentalTotal={rentalTotal ?? 0}
              rentalsCount={rentalsCount}
              guestTotal={guestTotal ?? 0}
              coachPricePerHour={coachPricePerHour}
              coachPlayerCount={coachPlayerCount}
              isCourt={true}
              taxAmount={taxAmount}
              taxIncluded={taxIncluded}
              taxQuote={taxQuote}
              breakdown={checkoutBreakdown}
            />
          ) : (
            <View style={{ height: normalize(24) }} />
          )}

          {(item ? editAmountDue > 0 : subTotal + guestTotal + rentalTotal > 0) && (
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
              total={dueTotal}
              isLoading={isCreditLoading}
              showFree={canManageReservation}
              isAdmin={!!club?.admin}
            />
          )}

          {(!item || editAmountDue > 0) &&
            paymentType === 2 &&
            !canManageReservation &&
            !(useCredit && creditBalance >= dueTotal) && (
            <View style={styles.cardSection}>
              <View style={styles.paymentCardHeaderRow}>
                <View style={{ flex: 1 }}>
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
                        onPress={() =>
                          setSelectedCard(isSelected ? null : card)
                        }
                        style={[
                          styles.matchLinkRow,
                          isSelected && styles.matchLinkRowSelected,
                        ]}>
                        <View style={styles.matchRadioOuter}>
                          {isSelected ? (
                            <View style={styles.matchRadioInner} />
                          ) : null}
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
                <Text style={styles.instructorEmptyText}>
                  {t('no_saved_cards') ||
                    'No saved cards. Add a card to continue.'}
                </Text>
              )}
            </View>
          )}
        </View>
      </ScrollLayout>

      <View style={[homeStyles.footer, { paddingBottom: insets.bottom }]}>
        {item ? (
          <Button
            isLoading={isSubmit}
            title={t('update_reserve')}
            disabled={isSubmit || selectedTimes.length <= 0}
            onPress={() => reserveHandler(paymentType)}
            style={{ flex: 1, height: normalize(48) }}
          />
        ) : (() => {
          const noCourt = !selectedCourt?.id;
          const noTimes = selectedTimes.length <= 0;
          const needsMembershipOrCard =
            paymentType !== 5 &&
            paymentType !== 1 &&
            paymentModelId !== 3 &&
            paymentModelId !== 0 &&
            !membershipInfo &&
            !allowNonMemberBypass;
          const belowStripeMinimum =
            payableTotal > 0 && payableTotal < 0.5 && paymentType === 2;
          const isReserveDisabled =
            noCourt ||
            noTimes ||
            isSubmit ||
            isLimitReached ||
            needsMembershipOrCard ||
            belowStripeMinimum;
          return (
            <Button
              isLoading={isSubmit}
              title={t('reserve')}
              disabled={isReserveDisabled}
              onPress={() => reserveHandler(paymentType)}
              style={{ flex: 1, height: normalize(48) }}
            />
          );
        })()}
      </View>
      <GuestFormModal
        visible={guestModalIndex !== null}
        initialValues={
          guestModalIndex !== null && guestModalIndex >= 0
            ? guestsData[guestModalIndex]
            : undefined
        }
        genders={genders}
        onClose={closeGuestModal}
        onSubmit={submitGuest}
        validateEmail={validateGuestEmail}
      />
    </SafeAreaView>
  );
};

export default ReserveCourt;

const styles = StyleSheet.create({
  reservationTabsRow: {
    flexDirection: 'row',
    gap: normalize(6),
    marginTop: normalize(16),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(12),
    padding: normalize(4),
  },
  reservationTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    paddingVertical: normalize(10),
    borderRadius: normalize(10),
    backgroundColor: 'transparent',
  },
  reservationTabActive: {
    backgroundColor: myColors.primary20,
  },
  reservationTabText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  reservationTabTextActive: {
    color: myColors.primary,
  },
  instructorSection: {
    marginTop: normalize(16),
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
  instructorAvatar: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: 100,
  },
  instructorPrice: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    flexShrink: 0,
    marginLeft: normalize(6),
  },
  editSummaryBold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
  },
  editSummaryAmount: {
    color: myColors.success40,
  },
  cardSection: {
    marginTop: normalize(8),
    paddingHorizontal: normalize(16),
    gap: normalize(8),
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
    fontFamily: font[700],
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
  matchLinkSection: {
    backgroundColor: myColors.white,
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    padding: normalize(12),
    marginTop: normalize(12),
    marginBottom: normalize(16),
    gap: normalize(8),
  },
  matchLinkTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(4),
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
  matchLinkName: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  matchLinkBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(6),
    marginTop: normalize(6),
  },
  matchLinkBadge: {
    backgroundColor: myColors.success95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    alignSelf: 'flex-start',
  },
  matchLinkBadgeText: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.darkGreen,
  },
  matchLinkAvatar: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
  },
  createMatchRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: myColors.neutral80,
  },
  createMatchText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  vsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginTop: normalize(4),
    marginBottom: normalize(16),
  },
  vsTeam: {
    flex: 1,
    backgroundColor: myColors.white,
    borderRadius: normalize(8),
    padding: normalize(12),
    gap: normalize(10),
    shadowColor: '#5D558E',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  vsPlayer: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  vsAvatar: { width: normalize(40), height: normalize(40), borderRadius: 100 },
  vsName: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  vsLabel: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  paymentItem: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  radio: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderColor: myColors.primary,
    borderWidth: 1,
  },
  activeRadio: {
    width: normalize(12),
    height: normalize(12),
    borderRadius: 100,
    backgroundColor: myColors.primary,
  },
  arrowContainer: {
    alignItems: 'center',
    width: normalize(40),
    height: normalize(40),
    justifyContent: 'center',
    borderRadius: normalize(8),
    backgroundColor: myColors.gray5,
  },
  trashCon: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
  },
  guestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    padding: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.gray5,
  },
  guestRowError: {
    borderWidth: normalize(1),
    borderColor: myColors.error,
  },
  guestName: {
    fontWeight: '700',
    color: myColors.neutral30,
  },
  dueContainer: {
    gap: normalize(16),
    alignItems: 'center',
    marginTop: normalize(12),
    justifyContent: 'flex-end',
  },
  timeBox: {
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
  row: {
    gap: normalize(8),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  playerImg: {
    borderRadius: 90,
    width: normalize(36),
    height: normalize(36),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  selectedRow: {
    width: '49%',
    marginTop: normalize(6),
    borderRadius: normalize(4),
    marginBottom: normalize(0),
    height: normalize(40),
    alignItems: 'center',
    paddingHorizontal: normalize(8),
    backgroundColor: myColors.primary40,
  },
  remove: {
    borderRadius: 90,
    alignItems: 'center',
    width: normalize(20),
    height: normalize(20),
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  selectedPlayerImg: {
    borderRadius: 90,
    width: normalize(28),
    height: normalize(28),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    paddingVertical: 20,
    paddingHorizontal: normalize(16),
  },
  heading: {
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 10,
  },
  itemContainer: {
    backgroundColor: '#fff',
    padding: 10,
    marginVertical: 5,
    borderRadius: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  itemText: {
    fontSize: 16,
    color: '#333',
  },
  maxTxt: {
    paddingTop: 4,
    fontSize: normalize(12),
    color: myColors.neutral,
    marginBottom: normalize(16),
  },
  schedulingBanner: {
    backgroundColor: '#EBF9FF',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginBottom: normalize(12),
    gap: normalize(4),
  },
  schedulingBannerTitle: {
    color: '#1565C0',
    fontFamily: font[600],
    fontSize: normalize(13),
  },
  schedulingBannerTime: {
    color: '#38616E',
    fontSize: normalize(12),
  },
  noPriceTierBanner: {
    backgroundColor: '#FFF3E0',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginBottom: normalize(12),
  },
  noPriceTierText: {
    color: '#E65100',
    fontFamily: font[500],
    fontSize: normalize(13),
  },
});
