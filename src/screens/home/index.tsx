import moment from 'moment';
import { isProgramPast } from '../../utils/programTabs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HomeListView, { HomeListHeader } from './HomeListView';
import HomeCalendarView from './HomeCalendarView';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import MyHeader from '../../components/MyHeader';
import FamilyRequestsBanner from '../../components/FamilyRequestsBanner';
import { myColors } from '../../constants/theme';
import { Calendar } from 'react-native-calendars';
import { normalize } from '../../utils/responsive';
import { useAppSelector, useAppDispatch } from '../../redux/hooks';
import { apiSlice } from '../../services/V1/apiSlice';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import { ScreenProp } from '../../navigation/types';
import RentalCard from '../../components/RentalCard';
import FabBtn from '../../components/FloatingButton';
import HeaderRight from '../../components/HeaderRight';
import BookingCard from '../../components/BookingCard';
import ProgramCard from '../../components/ProgramCard';
import LeagueCard from '../../components/LeagueCard';
import MatchCard from '../../components/MatchCard';
import StatusButton from '../../components/StatusButton';
import NoCourtModal from '../../components/NoCourtModal';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useNavigation, useFocusEffect,useRoute } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenView from '../../components/ScreenView';
import { reservationStatus, StatusType } from '../../constants/data';
import CancelReservationModal from '../../components/CancelReservationModal';
import BottomSheetModalLayout from '../../components/BottomSheetModalLayout';
import {
  setIsLoading,
  setIsRefreshing,
  setLocationStatus,
} from '../../redux/actions/generalActions';
import { SetDetailParams } from '../../components/BookingCalendar';
import DropdownComponent, {
  DropdownItem,
} from '../../components/DropdownComponent';
import {
  setClubCourts,
  setClubInfo,
  setReservationRentals,
} from '../../redux/actions/clubActions';
import {

  View,
  Text,
  StyleSheet,
  Image,
  Platform,
  Alert,
  Linking,
  Pressable,
} from 'react-native';
import {
  AmenityType,
  GetClubsResType,
  GetReservationResType,
  GetResourcesCourtsType,
} from '../../services/V1/response';
import {
  ChevronDownSvg,
  ChevronRightSvg,
  FabRentalSvg,
  FabLessonSvg,
  FabCourtSvg,
} from '../../assets/icons';
import {
  addInstructorProfileImageToData,
  addOrSubtractDays,
  addProfileImageToData,
  addUserProfileImageToData,
  getTodayStartTimestamp,
  isTodayNull,
  Logger,
  mergeAvailabilityWindows,
} from '../../utils/functions';
import {
  cancelReservationAction,
  cancelReservationWithRefundAction,
  checkinReservationAction,
  getAmenitiesAction,
  getCourtMaterialsAction,
  getFacilityAction,
  getAllReservationDataAction,
  getReservationAction,
  getReservationRentalsAction,
  getReservationCountsAction,
  getResourcesCourtsAction,
  getUserFacilitiesAction,
  getProgramsAction,
  getLeaguesAction,
  getMatchesAction,
  getMembershipMembersAction,
  refundPaymentAction,
  getResourcesRentalsAction,
  getMyLessonWaitlistHistoryAction,
  CancellationRefundSource,
  CancelEventReason,
} from '../../services/V1/actions';

import Geolocation from '@react-native-community/geolocation';
import LoadingOverlay from '../../components/loading/LoadingOverlay';
import { setUserInfo } from '../../redux/actions/userActions';
import { locationStatusFromError } from '../../utils/locationStatus';
import {
  useGetCourtsQuery,
  useGetReservationsQuery,
  useLazyGetReservationsQuery,
  useGetReservationTimelineCountQuery,
} from '../../services/V1/apiSlice';
import { Background } from '@react-navigation/elements';
import Scan from '../../assets/icons/svg/Scan';
import Scanner from '../../assets/icons/svg/Scanner';
import ChatsIcon from '../../assets/icons/svg/ChatsIcon';
import CancelRentalModal from '../../components/CancelRentalModal';
import RemoveAndRefundModal from '../../components/RemoveAndRefundModal';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import ROW from '../../components/ROW';
//import * as Sentry from '@sentry/react-native';
import { AuthorizationStatus, getMessaging, getToken, onTokenRefresh, requestPermission } from '@react-native-firebase/messaging';
import { cancelEventWithRefundAction, registerPushAction } from '../../services/V1/actions';
import { buildProgramCancelSummary, hasPaidProgram } from '../../utils/programCancelSummary';
import { atom, useAtom } from 'jotai'
import { SheetManager } from 'react-native-actions-sheet';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import { fetchBookingsPage } from './bookingsRequest';
import { getUserSocket } from '../../services/socket';
import CreateEventFab from '../../components/CreateEventFab';
import {
  buildMemberLessonTabParams,
  buildInstructorLessonParams,
  filterOwnInstructorLessons,
  isPastReservation,
  isUpcomingReservation,
  splitMemberLessons,
  normalizeLessonWaitlistHistory,
} from './lessonTabUtils';

const currentDate = moment().format('YYYY-MM-DD');

const isFilterAtom = atom(false)


const countUpcomingBookings = (data: any[]) => {
  const now = Date.now();
  return (data ?? []).filter(item => isUpcomingReservation(item, now)).length;
};
const countPastBookings = (data: any[]) => {
  const now = Date.now();
  return (data ?? []).filter(item => isPastReservation(item, now)).length;
};

const EMPTY_TIMELINE_MORE = { data: [] as any[], userInfo: [] as any[], page: 0, lastCount: null as number | null, loading: false };

const mergeTimelineMore = (base: any, more: typeof EMPTY_TIMELINE_MORE) => {
  if (!base || !more.data.length) return base;
  return {
    ...base,
    data: [...(base.data ?? []), ...more.data],
    config: {
      ...base.config,
      userInfo: [...(base.config?.userInfo ?? []), ...more.userInfo],
    },
  };
};

function HomeScreen() {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const langStyle = useLanguageStyles();
  const abortSignal = useAbortOnUnmount();

  const dispatch = useAppDispatch();
  const { userInfo, userClubs, userMemberships, familyLogin } = useAppSelector(state => state.userReducer);
  const { isLoading, isRefreshing } = useAppSelector(
    state => state.generalReducer,
  );
  const { clubInfo, clubCourts, reservationRentalsData, sports, sportsLevel } = useAppSelector(
    state => state.clubReducer,
  );

  
  const selfMembershipRow = userMemberships?.find(
    (m: any) => m.membership?.facilityMembership?.facilityId === clubInfo?.id,
  );
  const isFamilyPlan =
    selfMembershipRow?.membership?.facilityMembership?.membershipType === 'family';
  // "Check-in Family Members" is an owner-only action — dependents on the same
  // family plan (master !== 1) must not see it, only the master row does.
  const isFamilyPlanOwner = isFamilyPlan && selfMembershipRow?.master === 1;
  const masterMembershipId = selfMembershipRow
    ? selfMembershipRow.master === 1
      ? selfMembershipRow.id
      : selfMembershipRow.master
    : undefined;

  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  useEffect(() => {
    if (!isFamilyPlan || !masterMembershipId) {
      setFamilyMembers([]);
      return;
    }
    getMembershipMembersAction({ membershipId: masterMembershipId, signal: abortSignal })
      .then((res: any) => {
        const rows = res?.data ?? [];
        const infoById = new Map((res?.config?.userInfo ?? []).map((u: any) => [u.id, u]));
        setFamilyMembers(
          rows
            .map((r: any) => infoById.get(r.userId))
            .filter((u: any) => u && u.id !== userInfo?.userId),
        );
      })
      .catch(() => setFamilyMembers([]));
  }, [isFamilyPlan, masterMembershipId, userInfo?.userId]);
  async function requestUserPermission() {
    const authStatus = await requestPermission(getMessaging());
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    if (!enabled) {
      Alert.alert(
        t('notifications_disabled') || 'Notifications disabled',
        t('notifications_disabled_message') ||
        'Enable notifications in Settings to get booking updates and reminders.',
        [
          { text: t('cancel') || 'Cancel', style: 'cancel' },
          {
            text: t('open_settings') || 'Open Settings',
            onPress: () => Linking.openSettings(),
          },
        ],
      );
    }
  }
  useEffect(() => {
    requestUserPermission()
  }, [])

  /* amenities lookup (used to resolve the "Lights" filter's amenityId) */
  useEffect(() => {
    getAmenitiesAction().then(res => {
      if (res) setAmenities(res);
    });
  }, []);
  /* court material lookup (populates the "Court Material" filter options) */
  useEffect(() => {
    getCourtMaterialsAction().then(res => {
      if (res) setCourtMaterials(res);
    });
  }, []);
  /* refresh firebase token */
  useEffect(() => {
    if (!userInfo?.userId) return;

    const refreshFirebaseToken = async () => {
      try {
        const token = await getToken(getMessaging());
        if (token) {
          console.log('FCM token refreshed:', token);
          await registerPushAction({
            userId: userInfo.userId,
            token,
            platform: Platform.OS === 'ios' ? 'ios' : 'android',
          });
        }
      } catch (error) {
        console.error('Failed to refresh FCM token:', error);
      }
    };

    refreshFirebaseToken();

    const unsubscribe = onTokenRefresh(getMessaging(), async newToken => {
      try {
        console.log('FCM token rotated:', newToken);
        await registerPushAction({
          userId: userInfo.userId,
          token: newToken,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
        });
      } catch (error) {
        console.error('Failed to register rotated FCM token:', error);
      }
    });

    return unsubscribe;
  }, [userInfo?.userId]);

  const [isFilter, setIsFilter] = useAtom(isFilterAtom);
  const [isNoCourt, setIsNoCourt] = useState(false);
  const [isListView, setIsListView] = useState(true);

  const [isWorkHours, setIsWorkHours] = useState(false);
  const [isResDetail, setIsResDetail] = useState(false);
  const [isResDetailRental, setIsResDetailRental] = useState(false);
  const [selectedDate, setSelectedDate] = useState();
  const [selectedRes, setSelectedRes] = useState<SetDetailParams>();
  const [selectedResRental, setSelectedResRental] = useState<SetDetailParams>();
  const [isProgramDetail, setIsProgramDetail] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<any>();
  const [isCancelReservation, setIsCancelReservation] = useState(false);
  const [isCancelReservationRental, setIsCancelReservationRental] =
    useState(false);
  const [isSubmittingCancelReservation, setIsSubmittingCancelReservation] =
    useState(false);
  const [cancelProgramVisible, setCancelProgramVisible] = useState(false);
  const [isCancellingProgram, setIsCancellingProgram] = useState(false);
  const [isLoadingCheckin, setIsLoadingCheckin] = useState(false);
  const [reserveStatus, setReserveStatus] = useState<keyof StatusType>('all');
  const [selectedCourtId, setSelectedCourtId] = useState<number | undefined>();
  const [selectedSportId, setSelectedSportId] = useState<number | undefined>();
  const [selectedCourtTypeId, setSelectedCourtTypeId] = useState<
    number | undefined
  >();
  const [selectedCourtMaterialId, setSelectedCourtMaterialId] = useState<
    number | undefined
  >();
  const [selectedLightsId, setSelectedLightsId] = useState<
    number | undefined
  >();
  const [amenities, setAmenities] = useState<AmenityType[] | undefined>();
  const [courtMaterials, setCourtMaterials] = useState<any[]>([]);
  const [overlayInstructorAvailability, setOverlayInstructorAvailability] =
    useState(false);
  const [myBookings, setMyBookings] = useState<GetReservationResType['data']>(
    [],
  );
  const [myBookingsPage, setMyBookingsPage] = useState(0);
  const [myBookingsTotal, setMyBookingsTotal] = useState(0);
  
  const [myBookingsUpcomingCount, setMyBookingsUpcomingCount] = useState(0);
  const [myBookingsPastCount, setMyBookingsPastCount] = useState(0);
  const [isLoadingMoreBookings, setIsLoadingMoreBookings] = useState(false);
  const MY_BOOKINGS_LIMIT = 50;
  const [courtsDropdown, setCourtsDropdown] = useState<DropdownItem<string>[]>(
    [{ id: 0, label: 'All', value: 'All' } as any],
  );
  const [rentalsDropdown, setRentalsDropdown] = useState<DropdownItem<string>[]>(
    [{ id: 0, label: 'All', value: 'All' } as any],
  );
  const [selectedLevelId, setSelectedLevelId] = useState<number | undefined>();
  const [selectedMatchTypeId, setSelectedMatchTypeId] = useState<number | undefined>();
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!clubInfo?.id) return;
    getResourcesRentalsAction({ clubId: clubInfo.id }).then((res: any) => {
      if (res?.data) {
        setRentalsDropdown([
          { id: 0, label: 'All', value: 'All' } as any,
          ...res.data.map((r: any) => ({ id: r.id, value: r.name, label: r.name })),
        ]);
      }
    });
  }, [clubInfo?.id]);

  const sportsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sports ?? [])
      .filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      .map((x: any) => ({id: x.id, value: x.name, label: x.name}));
    return [{id: 0, label: 'All', value: 'All'}, ...options];
  }, [sports, clubInfo?.sports]);


  const levelDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sportsLevel ?? [])
      .filter((x: any) => x.sportId == selectedSportId)
      .map((x: any) => ({id: x.id, value: x.name, label: x.name}));
    return [{id: 0, label: 'All', value: 'All'}, ...options];
  }, [sportsLevel, selectedSportId]);

  const matchTypeDropdown: DropdownItem<string>[] = useMemo(() => [
    {id: 0, label: 'All', value: 'All'},
    {id: 1, label: "Men's singles", value: "Men's singles"},
    {id: 2, label: "Men's doubles", value: "Men's doubles"},
    {id: 3, label: "Women's singles", value: "Women's singles"},
    {id: 4, label: "Women's doubles", value: "Women's doubles"},
    {id: 5, label: 'Mixed singles', value: 'Mixed singles'},
    {id: 6, label: 'Mixed doubles', value: 'Mixed doubles'},
  ], []);

  const courtTypesDropdown: DropdownItem<string>[] = useMemo(
    () => [
      {id: 0, label: 'All', value: 'All'},
      {id: 1, label: t('indoor'), value: 'indoor'},
      {id: 2, label: t('outdoor'), value: 'outdoor'},
    ],
    [t],
  );

  const courtMaterialsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (courtMaterials ?? []).map((m: any) => ({
      id: m.id,
      value: m.name,
      label: m.name,
    }));
    return [{id: 0, label: 'All', value: 'All'}, ...options];
  }, [courtMaterials]);

  const indoorAmenityId = useMemo(
    () => (amenities ?? []).find((a: any) => /indoor/i.test(a?.name))?.id ?? null,
    [amenities],
  );
  const lightAmenityId = useMemo(
    () => (amenities ?? []).find((a: any) => /light/i.test(a?.name))?.id ?? null,
    [amenities],
  );

  const lightsDropdown: DropdownItem<string>[] = useMemo(
    () => [
      {id: 0, label: 'All', value: 'All'},
      {id: 1, label: t('lights'), value: 'lights'},
      {id: 2, label: t('no_light'), value: 'none'},
    ],
    [t],
  );

  const courtHasIndoorAmenity = (court: any) =>
    indoorAmenityId != null &&
    (court?.amenities || []).some((a: any) => Number(a.amenityId) === Number(indoorAmenityId));

  const courtHasLightAmenity = (court: any) =>
    lightAmenityId != null &&
    (court?.amenities || []).some((a: any) => Number(a.amenityId) === Number(lightAmenityId));

  const filteredCourtsDropdown: DropdownItem<string>[] = useMemo(
    () =>
      courtsDropdown.filter(
        (c: any) =>
          c.id === 0 ||
          ((!selectedSportId || c.sportId == selectedSportId) &&
            (!selectedCourtTypeId ||
              (selectedCourtTypeId === 1
                ? courtHasIndoorAmenity(c)
                : !courtHasIndoorAmenity(c))) &&
            (!selectedCourtMaterialId ||
              c.courtMaterialId == selectedCourtMaterialId) &&
            (!selectedLightsId ||
              (selectedLightsId === 1
                ? courtHasLightAmenity(c)
                : !courtHasLightAmenity(c)))),
      ),
    [
      courtsDropdown,
      selectedSportId,
      selectedCourtTypeId,
      selectedCourtMaterialId,
      selectedLightsId,
      indoorAmenityId,
      lightAmenityId,
    ],
  );

  const filteredClubCourts = useMemo(
    () =>
      (clubCourts ?? []).filter(
        (c: any) =>
          (!selectedCourtId || c.id == selectedCourtId) &&
          (!selectedSportId || c.sportId == selectedSportId) &&
          (!selectedCourtTypeId ||
            (selectedCourtTypeId === 1
              ? courtHasIndoorAmenity(c)
              : !courtHasIndoorAmenity(c))) &&
          (!selectedCourtMaterialId ||
            c.courtMaterialId == selectedCourtMaterialId) &&
          (!selectedLightsId ||
            (selectedLightsId === 1
              ? courtHasLightAmenity(c)
              : !courtHasLightAmenity(c))),
      ),
    [
      clubCourts,
      selectedCourtId,
      selectedSportId,
      selectedCourtTypeId,
      selectedCourtMaterialId,
      selectedLightsId,
      indoorAmenityId,
      lightAmenityId,
    ],
  );
  const [activeTab, setActiveTab] = useState<'bookings' | 'lessons' | 'rentals' | 'matches' | 'programs' | 'leagues' | 'schedulings'>('bookings');

  useEffect(() => {
    setSearchQuery('');
  }, [activeTab]);

  const [myMatches, setMyMatches] = useState<any[]>([]);
  const [myPrograms, setMyPrograms] = useState<any[]>([]);
  const [myLeagues, setMyLeagues] = useState<any[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState(false);
  const [isLoadingLeagues, setIsLoadingLeagues] = useState(false);

  // Instructor "Schedulings" top-tab: content where the user is set as instructor/coach.
  const [schedulingSubTab, setSchedulingSubTab] = useState<'all' | 'lessons' | 'programs' | 'leagues'>('all');
  const [lessonSubTab, setLessonSubTab] = useState<'upcoming' | 'requested' | 'past'>('upcoming');
  // "Requested" lessons = member's own lesson-waitlist entries (waiting for a slot),
  // not fetched via useGetReservationsQuery since it's a separate endpoint.
  const [lessonWaitlist, setLessonWaitlist] = useState<any[]>([]);
  const [isLoadingLessonWaitlist, setIsLoadingLessonWaitlist] = useState(false);
  const [rentalSubTab, setRentalSubTab] = useState<'upcoming' | 'past'>('upcoming');
  // Member-only "My Court Reservations" upcoming/past split (admin's "Courts" tab has no sub-tabs).
  const [bookingSubTab, setBookingSubTab] = useState<'upcoming' | 'past'>('upcoming');
  const [leagueSubTab, setLeagueSubTab] = useState<'upcoming' | 'past'>('upcoming');
  const [programSubTab, setProgramSubTab] = useState<'upcoming' | 'past'>('upcoming');
  const [instructorLessons, setInstructorLessons] = useState<any[]>([]);
  const [instructorPrograms, setInstructorPrograms] = useState<any[]>([]);
  const [instructorLeagues, setInstructorLeagues] = useState<any[]>([]);
  const [isLoadingInstructorLessons, setIsLoadingInstructorLessons] = useState(false);
  const [isLoadingInstructorPrograms, setIsLoadingInstructorPrograms] = useState(false);
  const [isLoadingInstructorLeagues, setIsLoadingInstructorLeagues] = useState(false);
  // Top-tab counts (Courts/Lessons/Rentals) — true facility totals, like the web
  // ReservationTabBar, rather than the length of a possibly-capped fetched page.
  const [reservationCounts, setReservationCounts] = useState<{ courts: number; lessons: number; rentals: number } | undefined>();
  // All-time, all-status counterpart (date/status scope lifted) used to derive
  // admin's "Past" pill count as (all-time - upcoming) — see bookingSubTabCounts.
  // Needed because myBookings only ever holds one capped page (MY_BOOKINGS_LIMIT),
  // so counting upcoming/past off it directly is wrong once a facility has more
  // reservations than that page size.
  const [reservationCountsAllTime, setReservationCountsAllTime] = useState<{ courts: number; lessons: number; rentals: number } | undefined>();
  const [allReservation, setAllReservation] = useState<
    GetReservationResType['data']
  >([]);
  const [calendarSchedulings, setCalendarSchedulings] = useState<any[]>([]);
  const [calendarPrograms, setCalendarPrograms] = useState<any[]>([]);
  const [calendarTournamentGames, setCalendarTournamentGames] = useState<any[]>([]);
  const [calendarUserInfos, setCalendarUserInfos] = useState<any[]>([]);

  const [allReservationInfo, setAllReservationInfo] = useState<
    GetReservationResType['config']
  >([]);

  const [isLoadingCalendarReservation, setIsLoadingCalendarReservation] =
    useState(false);

  const [isLoadingReservation, setIsLoadingReservation] = useState(false);


  const bookingsRequestIdRef = useRef(0);
  const fetchMyBookings = async (
    page = 0,
    append = false,
    dateFilter: string | null | undefined = selectedDate,
    courtIdFilter: number | null | undefined = selectedCourtId,
  ) => {
    if (!clubInfo?.id) return;
    const requestId = page === 0 ? ++bookingsRequestIdRef.current : bookingsRequestIdRef.current;
    if (page === 0) setIsLoadingReservation(true);
    else setIsLoadingMoreBookings(true);
    const usingAdminPath = canManageReservation && !isInstructor;
    try {
      const res = await fetchBookingsPage({
        adminPath: usingAdminPath,
        clubId: clubInfo.id,
        courtId: courtIdFilter,
        date: dateFilter,
        page,
        limit: MY_BOOKINGS_LIMIT,
        past: bookingSubTab === 'past',
        signal: abortSignal,
      });
      if (requestId !== bookingsRequestIdRef.current) return;
      if (res?.data) {
        const newData = addProfileImageToData(res) as any[];
        setMyBookingsTotal(res.data.length);
        if (page === 0) {
          // `date`/`courtId` scope page 0 identically regardless of which
          // subtab is active (the backend has no concept of "past" - it's a
          // purely client-side split, see countUpcomingBookings/countPastBookings
          // above), so a single fetch already contains both buckets - no need
          // for a second background request to count the inactive subtab.
          setMyBookingsPastCount(countPastBookings(res.data));
          setMyBookingsUpcomingCount(countUpcomingBookings(res.data));
        }
        if (append) {
          setMyBookings(prev => [...prev, ...newData] as any);
        } else {
          setMyBookings(newData as any);
        }
      }
    } finally {
      if (requestId === bookingsRequestIdRef.current) {
        setIsLoadingReservation(false);
        setIsLoadingMoreBookings(false);
      }
    }
  };

  const refetch = () => {
    setMyBookingsPage(0);

    const usingAdminPath = canManageReservation && !isInstructor;
    fetchMyBookings(0, false, usingAdminPath ? selectedDate : null);
  };

  const handleBookingSubTabChange = (t: 'upcoming' | 'past') => {
    setMyBookings([]);
    setIsLoadingReservation(true);
    setBookingSubTab(t);
  };

  const programsRequestIdRef = useRef(0);
  const fetchMyPrograms = async (
    dateFilter: string | null | undefined = selectedDate,
  ) => {
    if (!clubInfo?.id) return;
    const requestId = ++programsRequestIdRef.current;
    setIsLoadingPrograms(true);
    try {
      const dateFromToday = dateFilter ?? (isAdmin ? moment() : moment().subtract(1, 'year')).format('YYYY-MM-DD');
      const res = await getProgramsAction(clubInfo.id, undefined, undefined, dateFromToday, abortSignal);
      if (requestId !== programsRequestIdRef.current) return;
      if (res?.data) {
        const myUserId = userInfo?.userId ?? userInfo?.id;
        const newData = addInstructorProfileImageToData(res) as any[];

        const hasUserEvent = (userEvents: any) =>
          Array.isArray(userEvents) &&
          userEvents.some((ue: any) => Number(ue?.userId) === Number(myUserId));

        // A member can be enrolled at the program level (the "anchor" record,
        // always keyed to the top-level program id) or only on one of its
        // occurrences/sessions (e.g. enrolled in occurrence #3 of a multi-
        // occurrence program, or a single daily session of a recurring
        // session program) — either one must surface the program here.
        const myPrograms = (newData as any[]).filter(
          (program: any) =>
            hasUserEvent(program?.userEvents) ||
            (program?.sessions ?? []).some((s: any) => hasUserEvent(s?.userEvents)),
        );
        setMyPrograms(myPrograms);
      }
    } catch (error: any) {
      const isCanceled = error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
      if (!isCanceled) {
        console.error('Error fetching programs:', error);
      }
    } finally {
      if (requestId === programsRequestIdRef.current) setIsLoadingPrograms(false);
    }
  };

  const leaguesRequestIdRef = useRef(0);
  const fetchMyLeagues = async (
    dateFilter: string | null | undefined = selectedDate,
  ) => {
    if (!clubInfo?.id) return;
    const requestId = ++leaguesRequestIdRef.current;
    setIsLoadingLeagues(true);
    try {
      const dateFromToday = dateFilter ?? moment().subtract(1, 'year').format('YYYY-MM-DD');
      const res = await getLeaguesAction(clubInfo.id, 0, dateFromToday, false, abortSignal);
      if (requestId !== leaguesRequestIdRef.current) return;
      if (res?.data) {
        const myUserId = userInfo?.userId ?? userInfo?.id;
        const myLeagues = (res.data as any[]).filter((league: any) =>
          (league?.userEvents ?? []).some(
            (ue: any) => Number(ue?.userId) === Number(myUserId)
          )
        );
        setMyLeagues(myLeagues);
      }
    } catch (error: any) {
      const isCanceled = error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
      if (!isCanceled) {
        console.error('Error fetching leagues:', error);
      }
    } finally {
      if (requestId === leaguesRequestIdRef.current) setIsLoadingLeagues(false);
    }
  };

  const matchesRequestIdRef = useRef(0);
  const fetchMyMatches = async (
    dateFilter: string | null | undefined = selectedDate,
    sportFilter: number | null | undefined = selectedSportId,
    levelFilter: number | null | undefined = selectedLevelId,
    typeFilter: number | null | undefined = selectedMatchTypeId,
  ) => {
    if (!clubInfo?.id) return;
    const requestId = ++matchesRequestIdRef.current;
    setIsLoadingMatches(true);
    try {
      const pageSize = 100;
      const maxPages = 20;
      let res: any = null;
      let allRows: any[] = [];
      for (let page = 0; page < maxPages; page++) {
        const pageRes = await getMatchesAction(
          clubInfo.id,
          dateFilter ?? undefined,
          sportFilter ?? undefined,
          // A single "Level" filter (like web) means: events whose level range
          // includes this level — so the same id is passed as both bounds.
          levelFilter ?? undefined,
          levelFilter ?? undefined,
          typeFilter ?? undefined,
          page,
          pageSize,
          abortSignal,
          !!dateFilter,
        );
        if (requestId !== matchesRequestIdRef.current) return;
        if (!pageRes?.data) break;
        res = pageRes;
        allRows = allRows.concat(pageRes.data);
        if (pageRes.data.length < pageSize) break;
      }
      if (res?.data) {
        res = { ...res, data: allRows };
        const myUserId = userInfo?.userId ?? userInfo?.id;
        const newData = addUserProfileImageToData(res) as any[];

        const myMatches = (newData as any[]).filter((match: any) =>
          (match?.userEvents ?? []).some(
            (ue: any) => Number(ue?.userId) === Number(myUserId)
          )
        );

    
        const todayStart = moment().startOf('day');
        const groupOf = (match: any) => {
          const dayDiff = moment.unix(match.startDate).startOf('day').diff(todayStart, 'days');
          return dayDiff > 0 ? 0 : dayDiff === 0 ? 1 : 2;
        };
        const sortedMatches = [...myMatches].sort((a: any, b: any) => {
          const groupA = groupOf(a);
          const groupB = groupOf(b);
          if (groupA !== groupB) return groupA - groupB;
          return groupA === 2 ? b.startDate - a.startDate : a.startDate - b.startDate;
        });

        setMyMatches(sortedMatches);
      }
    } catch (error: any) {
      const isCanceled = error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
      if (!isCanceled) {
        console.error('Error fetching matches:', error);
      }
    } finally {
      if (requestId === matchesRequestIdRef.current) setIsLoadingMatches(false);
    }
  };

  // --- Instructor "Schedulings" fetchers (content where user is the instructor/coach) ---
  const fetchInstructorLessons = async () => {
    if (!clubInfo?.id) return;
    const myUserId = userInfo?.userId ?? userInfo?.id;
    if (!myUserId) return;
    setIsLoadingInstructorLessons(true);
    try {
      // Coaching sessions are reservations linked to a scheduling I coach. The
      // reservation itself has NO memberId — the coach lives on the linked
      // scheduling (reservation.schedulingId / segmentId → scheduling.memberId).
      // Pull a wide window (today → +1yr) so all upcoming lessons show.
      const result = await getAllReservationDataAction({
        startDate: moment().startOf('day').format('YYYY-MM-DD 00:00:00'),
        endDate: moment().add(1, 'year').endOf('day').format('YYYY-MM-DD 23:59:59'),
        signal: abortSignal,
      });
      if (result) {
        const items = result.items ?? [];
        // Scheduling records I coach (memberId === me) → collect their ids so the
        // linked lesson reservations can be matched by schedulingId / segmentId.
        const mySchedulingIds = new Set<any>();
        const mySegmentIds = new Set<any>();
        items.forEach((it: any) => {
          const isScheduling =
            it?.type !== undefined &&
            [1, 2, 3].includes(it.type) &&
            it?.facilityId !== undefined &&
            it?.title !== undefined;
          if (
            isScheduling &&
            it?.memberId != null &&
            Number(it.memberId) === Number(myUserId)
          ) {
            if (it?.id != null) mySchedulingIds.add(it.id);
            if (it?.segmentId != null) mySegmentIds.add(it.segmentId);
          }
        });

        const lessons = items.filter((item: any) => {
          const isReservation =
            item?.startTime &&
            item?.endTime &&
            !item?.startDate &&
            !item?.endDate &&
            (item?.users !== undefined || item?.userId !== undefined);
          if (!isReservation) return false;
          return (
            (item?.schedulingId != null && mySchedulingIds.has(item.schedulingId)) ||
            (item?.segmentId != null && mySegmentIds.has(item.segmentId))
          );
        });
        setInstructorLessons(
          addProfileImageToData({
            data: lessons,
            config: { userInfo: result.userInfos },
          } as any) as any,
        );
      }
    } catch (error) {
      console.error('Error fetching instructor lessons:', error);
    } finally {
      setIsLoadingInstructorLessons(false);
    }
  };

  const fetchInstructorPrograms = async () => {
    if (!clubInfo?.id) return;
    const myUserId = userInfo?.userId ?? userInfo?.id;
    setIsLoadingInstructorPrograms(true);
    try {
      const dateFromToday = moment().format('YYYY-MM-DD');
      const res = await getProgramsAction(clubInfo.id, undefined, undefined, dateFromToday, abortSignal);
      if (res?.data) {
        const newData = addInstructorProfileImageToData(res) as any[];
        const filtered = (newData as any[]).filter((program: any) =>
          (program?.instructors ?? []).some(
            (i: any) => Number(i?.instructorId) === Number(myUserId),
          ),
        );
        setInstructorPrograms(filtered);
      }
    } catch (error) {
      console.error('Error fetching instructor programs:', error);
    } finally {
      setIsLoadingInstructorPrograms(false);
    }
  };

  const fetchInstructorLeagues = async () => {
    if (!clubInfo?.id) return;
    const myUserId = userInfo?.userId ?? userInfo?.id;
    setIsLoadingInstructorLeagues(true);
    try {
      const dateFromToday = moment().format('YYYY-MM-DD');
      const res = await getLeaguesAction(clubInfo.id, 0, dateFromToday, false, abortSignal);
      if (res?.data) {
        const newData = addInstructorProfileImageToData(res) as any[];
        const filtered = (newData as any[]).filter((league: any) =>
          (league?.instructors ?? []).some(
            (i: any) => Number(i?.instructorId) === Number(myUserId),
          ),
        );
        setInstructorLeagues(filtered);
      }
    } catch (error) {
      console.error('Error fetching instructor leagues:', error);
    } finally {
      setIsLoadingInstructorLeagues(false);
    }
  };

 
  const { canManageCheckin, canManageReservation, canManageProgram } = useFacilityPermission();
  const isAdmin = canManageCheckin;

  // Instructor (roleId 9) at the current facility gets the "Schedulings" top-tab.
  const isInstructor =
    Number(userClubs?.find((x: any) => x.facilityId == clubInfo?.id)?.roleId) === 9;

  const isReservationAdmin = canManageReservation && !isInstructor;

  const isCourtSelectionGated = !!clubInfo?.hideCourtSelection && !isAdmin && !isInstructor;

  const handleSetIsListView = useCallback(
    (v: boolean) => {
      if (isCourtSelectionGated) return;
      setIsListView(v);
    },
    [isCourtSelectionGated],
  );

  useEffect(() => {
    if (isCourtSelectionGated && !isListView) {
      setIsListView(true);
    }
  }, [isCourtSelectionGated, isListView]);

  // Shared filters for rental reservations; `past` is applied per-query so
  // upcoming/past counts can be fetched independently of the active sub-tab.
  const rentalBaseParams = useMemo(() => ({
    p: 0,
    t: 50,
    sb: 'res.facilityId',
    so: 'eq',
    s: clubInfo?.id,
    sb1: 'res.id',
    s1: selectedCourtId, // court filter
    sb2: 'reserve.startTime',
    so2: 'gt',
    s2: selectedDate ? moment(selectedDate).format('YYYY-MM-DD 00:00') : '',
    sb6: 'reserve.startTime',
    so6: 'lt',
    s6: selectedDate ? moment(selectedDate).format('YYYY-MM-DD 23:59') : '',
    sb3: 'res.typeId',
    so3: 'ne',
    s3: 1,
    // Admins (ManageReservation) see every facility rental, like the "Courts" tab;
    // regular members and instructors only see their own bookings.
    ...(canManageReservation && !isInstructor
      ? {}
      : {
        sb4: 'reserve.userId',
        so4: 'eq',
        s4: userInfo?.userId,
      }),
    sb5: 'reserve.status',
    so5: reservationStatus[reserveStatus] ? 'eq' : 'ne',
    s5: reservationStatus[reserveStatus] ?? 0,
    // Default 'all' filter only excludes Failed (s5=0) — Canceled rentals
    // still come back and render with a "Canceled" badge, matching web.
    ob: 'reserve.startTime',
    o: 'd',
  }), [clubInfo?.id, selectedCourtId, selectedDate, canManageReservation, isInstructor, userInfo?.userId, reserveStatus]);

  const rentalTabArgs = (tab: 'upcoming' | 'past') =>
    isReservationAdmin
      ? { ...rentalBaseParams, tab }
      : tab === 'past'
        ? { ...rentalBaseParams, past: 1 }
        : rentalBaseParams;

  const {
    data: rentalsData,
    currentData: rentalsCurrentData,
    isFetching: isLoadingRentals,
    error: errorRentals,
    refetch: refetchRentals,
  } = useGetReservationsQuery(
    rentalTabArgs(rentalSubTab),
    { skip: activeTab !== 'rentals', refetchOnMountOrArgChange: isReservationAdmin },
  );
  const rentals = isReservationAdmin ? rentalsCurrentData : rentalsData;


  const { data: upcomingRentalsBadge } = useGetReservationsQuery(
    rentalTabArgs('upcoming'),
    { skip: activeTab !== 'rentals' || isReservationAdmin },
  );
  const { data: pastRentalsBadge } = useGetReservationsQuery(
    rentalTabArgs('past'),
    { skip: activeTab !== 'rentals' || isReservationAdmin },
  );
  const { data: upcomingRentalsCount, refetch: refetchUpcomingRentalsCount } = useGetReservationTimelineCountQuery(
    rentalTabArgs('upcoming'),
    { skip: activeTab !== 'rentals' || !isReservationAdmin, refetchOnMountOrArgChange: true },
  );
  const { data: pastRentalsCount, refetch: refetchPastRentalsCount } = useGetReservationTimelineCountQuery(
    rentalTabArgs('past'),
    { skip: activeTab !== 'rentals' || !isReservationAdmin, refetchOnMountOrArgChange: true },
  );

 
  const rentalsSplitByEndTime = useMemo(() => {
    if (!rentals?.data) return rentals;
    if (isReservationAdmin) return rentals;
    const now = Date.now();
    const data = rentals.data.filter((item: any) =>
      rentalSubTab === 'past' ? isPastReservation(item, now) : isUpcomingReservation(item, now),
    );
    return { ...rentals, data };
  }, [rentals, rentalSubTab, isReservationAdmin]);

 
  const bookingSubTabCounts = useMemo(() => {
    const usingAdminPath = canManageReservation && !isInstructor;
    if (!usingAdminPath) {
      return { upcoming: myBookingsUpcomingCount, past: myBookingsPastCount };
    }
   
    const upcoming = reservationCounts?.courts ?? 0;
    const past = Math.max(0, (reservationCountsAllTime?.courts ?? 0) - upcoming);
    return { upcoming, past };
  }, [reservationCounts, reservationCountsAllTime, canManageReservation, isInstructor, myBookingsUpcomingCount, myBookingsPastCount]);

  const leagueSubTabCounts = useMemo(() => {
    const now = moment().unix();
    const upcoming = (myLeagues ?? []).filter((item: any) => (item?.endDate ?? item?.startDate) >= now).length;
    const past = (myLeagues ?? []).filter((item: any) => (item?.endDate ?? item?.startDate) < now).length;
    return { upcoming, past };
  }, [myLeagues]);

  const programSubTabCounts = useMemo(() => {
    const now = moment().unix();
    const myUserId = Number(userInfo?.userId ?? userInfo?.id);
    const past = (myPrograms ?? []).filter((item: any) => isProgramPast(item, now, myUserId)).length;
    return { upcoming: (myPrograms ?? []).length - past, past };
  }, [myPrograms, userInfo?.userId, userInfo?.id]);

  // Shared filters for lesson reservations; see rentalBaseParams above.
  const lessonBaseParams = useMemo(() => ({
    p: 0,
    t: 50,
    sb: 'res.facilityId',
    so: 'eq',
    s: clubInfo?.id,
    sb1: 'res.id',
    s1: selectedCourtId, // court filter
    sb2: 'reserve.startTime',
    so2: 'gt',
    s2: selectedDate ? moment(selectedDate).format('YYYY-MM-DD 00:00') : '',
    sb6: 'reserve.startTime',
    so6: 'lt',
    s6: selectedDate ? moment(selectedDate).format('YYYY-MM-DD 23:59') : '',
    sb3: 'res.typeId',
    so3: 'eq',
    s3: 1,
   
    ...(canManageReservation && !isInstructor
      ? {}
      : {
        sb4: 'reserve.userId',
        so4: 'eq',
        s4: userInfo?.userId,
      }),
    sb5: 'reserve.status',
    so5: reservationStatus[reserveStatus] ? 'eq' : 'ne',
    s5: reservationStatus[reserveStatus] ?? 0,
    sb7: 'reserve.type',
    so7: 'eq',
    s7: 1,

    ...(reserveStatus === 'all' ? { sb8: 'reserve.status', so8: 'ne', s8: -1 } : {}),
    lessonsOnly: 1,
    ob: 'reserve.startTime',
    o: 'd',
  }), [clubInfo?.id, selectedCourtId, selectedDate, canManageReservation, isInstructor, userInfo?.userId, reserveStatus]);

  const lessonTabArgs = (tab: 'upcoming' | 'past') =>
    isReservationAdmin
      ? { ...lessonBaseParams, tab, o: tab === 'past' ? 'd' : 'a' }
      : buildMemberLessonTabParams(
          isInstructor ? buildInstructorLessonParams(lessonBaseParams) : lessonBaseParams,
          tab,
        );
  const hasLessonCounts = isReservationAdmin || isInstructor;
  const lessonOrder = isInstructor ? 'created' : 'start';

  const {
    currentData: lessonsCurrentData,
    isFetching: isLoadingLessons,
    error: errorLessons,
    refetch: refetchLessons,
  } = useGetReservationsQuery(
    lessonTabArgs(lessonSubTab === 'past' ? 'past' : 'upcoming'),
    { skip: activeTab !== 'lessons' || lessonSubTab === 'requested', refetchOnMountOrArgChange: isReservationAdmin },
  );

 
  const { data: upcomingLessonsBadge } = useGetReservationsQuery(
    lessonTabArgs('upcoming'),
    { skip: activeTab !== 'lessons' || isReservationAdmin },
  );
  const { data: pastLessonsBadge } = useGetReservationsQuery(
    lessonTabArgs('past'),
    { skip: activeTab !== 'lessons' || isReservationAdmin },
  );
  const lessons = useMemo(
    () =>
      isReservationAdmin
        ? lessonsCurrentData
        : splitMemberLessons(
            upcomingLessonsBadge,
            pastLessonsBadge,
            lessonSubTab === 'past' ? 'past' : 'upcoming',
            Date.now(),
            lessonOrder,
          ),
    [isReservationAdmin, lessonsCurrentData, upcomingLessonsBadge, pastLessonsBadge, lessonSubTab, lessonOrder],
  );
  const lessonMemberCounts = useMemo(
    () => ({
      upcoming: splitMemberLessons(upcomingLessonsBadge, pastLessonsBadge, 'upcoming')?.data?.length ?? 0,
      past: splitMemberLessons(upcomingLessonsBadge, pastLessonsBadge, 'past')?.data?.length ?? 0,
    }),
    [upcomingLessonsBadge, pastLessonsBadge],
  );

  const { data: upcomingLessonsCount, refetch: refetchUpcomingLessonsCount } = useGetReservationTimelineCountQuery(
    lessonTabArgs('upcoming'),
    { skip: activeTab !== 'lessons' || !hasLessonCounts, refetchOnMountOrArgChange: true },
  );
  const { data: pastLessonsCount, refetch: refetchPastLessonsCount } = useGetReservationTimelineCountQuery(
    lessonTabArgs('past'),
    { skip: activeTab !== 'lessons' || !hasLessonCounts, refetchOnMountOrArgChange: true },
  );

  const fetchLessonWaitlist = useCallback(async () => {
    setIsLoadingLessonWaitlist(true);
    try {
      const res: any = await getMyLessonWaitlistHistoryAction();
      setLessonWaitlist(normalizeLessonWaitlistHistory(res, clubInfo?.id));
    } finally {
      setIsLoadingLessonWaitlist(false);
    }
  }, [clubInfo?.id]);

  useEffect(() => {
    if (activeTab === 'lessons') fetchLessonWaitlist();
  }, [activeTab, lessonSubTab, fetchLessonWaitlist]);

 
  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onSpotAvailable = () => fetchLessonWaitlist();
    socket.on('waitlist:spot-available', onSpotAvailable);
    return () => {
      socket.off('waitlist:spot-available', onSpotAvailable);
    };
  }, [userInfo?.userId, fetchLessonWaitlist]);

  const [fetchReservationsPage] = useLazyGetReservationsQuery();
  const [timelineMore, setTimelineMore] = useState<{
    data: any[];
    userInfo: any[];
    page: number;
    lastCount: number | null;
    loading: boolean;
  }>(EMPTY_TIMELINE_MORE);
  const resetTimelineMore = useCallback(
    () => setTimelineMore(prev => (prev === EMPTY_TIMELINE_MORE ? prev : EMPTY_TIMELINE_MORE)),
    [],
  );

  const refetchLessonsWithCounts = useCallback(() => {
    resetTimelineMore();
    refetchLessons();
    if (hasLessonCounts) {
      refetchUpcomingLessonsCount();
      refetchPastLessonsCount();
    }
  }, [refetchLessons, refetchUpcomingLessonsCount, refetchPastLessonsCount, hasLessonCounts, resetTimelineMore]);
  const refetchRentalsWithCounts = useCallback(() => {
    resetTimelineMore();
    refetchRentals();
    if (isReservationAdmin) {
      refetchUpcomingRentalsCount();
      refetchPastRentalsCount();
    }
  }, [refetchRentals, refetchUpcomingRentalsCount, refetchPastRentalsCount, isReservationAdmin, resetTimelineMore]);


  const timelineBase = activeTab === 'lessons' ? lessons : activeTab === 'rentals' ? rentals : undefined;
  const timelineArgs = useMemo(
    () =>
      !isReservationAdmin && !(isInstructor && activeTab === 'lessons')
        ? null
        : activeTab === 'lessons'
          ? lessonTabArgs(lessonSubTab === 'past' ? 'past' : 'upcoming')
          : activeTab === 'rentals'
            ? rentalTabArgs(rentalSubTab)
            : null,
    [isReservationAdmin, isInstructor, activeTab, lessonSubTab, rentalSubTab, lessonBaseParams, rentalBaseParams],
  );
  const timelineKey = useMemo(() => (timelineArgs ? JSON.stringify(timelineArgs) : ''), [timelineArgs]);
  const timelineKeyRef = useRef(timelineKey);
  timelineKeyRef.current = timelineKey;

  useEffect(() => {
    resetTimelineMore();
  }, [timelineKey, timelineBase, resetTimelineMore]);

  const timelineLastCount = timelineMore.lastCount ?? timelineBase?.data?.length ?? 0;

  const onLoadMoreTimeline = async () => {
    if (!timelineArgs || timelineMore.loading || timelineLastCount < (timelineArgs as any).t) return;
    const key = timelineKey;
    const nextPage = timelineMore.page + 1;
    setTimelineMore(prev => ({ ...prev, loading: true }));
    try {
      const res = await fetchReservationsPage({ ...timelineArgs, p: nextPage }).unwrap();
      if (timelineKeyRef.current !== key) return;
      const rows = res?.data ?? [];
      setTimelineMore(prev => ({
        data: [...prev.data, ...rows],
        userInfo: [...prev.userInfo, ...((res as any)?.config?.userInfo ?? [])],
        page: nextPage,
        lastCount: rows.length,
        loading: false,
      }));
    } catch (error) {
      if (timelineKeyRef.current === key) setTimelineMore(prev => ({ ...prev, loading: false }));
    }
  };

  const rentalsWithMore = useMemo(
    () => (activeTab === 'rentals' ? mergeTimelineMore(rentalsSplitByEndTime, timelineMore) : rentalsSplitByEndTime),
    [rentalsSplitByEndTime, timelineMore, activeTab],
  );

  const lessonsWithImages = useMemo(() => {
    if (!lessons) return lessons;
    const merged = activeTab === 'lessons' ? mergeTimelineMore(lessons, timelineMore) : lessons;
    const scoped = isInstructor ? filterOwnInstructorLessons(merged as any, userInfo?.userId) : merged;
    return { ...scoped, data: addProfileImageToData(scoped as any) } as any;
  }, [lessons, timelineMore, activeTab, isInstructor, userInfo?.userId]);

  const {
    data: resources,
    isLoading: isLoadingResources,
    error: erorrResources,
    refetch: refetchResource,
  } = useGetCourtsQuery({
    sb: 'res.facilityId',
    so: 'eq',
    s: clubInfo?.id,
    sb1: 'res.typeId',
    so1: 'eq',
    s1: 1,
    sb2: 'res.status',
    so2: 'eq',
    s2: 1, // Active only
    ob: 'res.order',
    o: 'a',
  });


  const isInitialListViewMount = useRef(true);
  
  const skipListViewDateResetRef = useRef(false);
  useEffect(() => {
    if (isInitialListViewMount.current) {
      isInitialListViewMount.current = false;
      return;
    }
    if (!isListView) {
      if (skipListViewDateResetRef.current) {
        skipListViewDateResetRef.current = false;
      } else {
        setSelectedDate(moment().format('YYYY-MM-DD'));
      }
    } else {
      setSelectedDate(undefined);
      if (activeTab === 'lessons' && lessonSubTab !== 'requested') refetchLessons();
      else if (activeTab === 'rentals') refetchRentals();
      else if (activeTab === 'matches') fetchMyMatches();
      else if (activeTab === 'programs') fetchMyPrograms();
      else if (activeTab === 'leagues') fetchMyLeagues();
      else {
        setMyBookingsPage(0);
        fetchMyBookings(0, false, null);
      }
    }
  }, [isListView]);

  
  const focusParams = route.params as
    | {
        focusDate?: string;
        focusResourceId?: number;
        focusStartTime?: string;
        initialTab?: 'bookings' | 'lessons' | 'rentals' | 'matches' | 'programs' | 'leagues' | 'schedulings';
        initialLessonSubTab?: 'upcoming' | 'requested' | 'past';
      }
    | undefined;


  useEffect(() => {
    if (!focusParams?.initialTab) {
      return;
    }
    setActiveTab(focusParams.initialTab);
    navigation.setParams({ initialTab: undefined } as any);
  }, [focusParams?.initialTab]);

 
  useEffect(() => {
    if (!focusParams?.initialLessonSubTab) {
      return;
    }
    setLessonSubTab(focusParams.initialLessonSubTab);
    navigation.setParams({ initialLessonSubTab: undefined } as any);
  }, [focusParams?.initialLessonSubTab]);

  useEffect(() => {
    if (!focusParams?.focusDate || isCourtSelectionGated) {
      return;
    }
    skipListViewDateResetRef.current = true;
    setIsListView(false);
    setSelectedDate(focusParams.focusDate as any);
  }, [focusParams?.focusDate, isCourtSelectionGated]);

  useEffect(() => {
    if (
      !focusParams?.focusResourceId ||
      !focusParams?.focusStartTime ||
      isLoadingCalendarReservation ||
      selectedDate !== focusParams.focusDate
    ) {
      return;
    }
    const match = (allReservation ?? []).find(
      (r: any) =>
        Number(r.resourceId) === Number(focusParams.focusResourceId) &&
        moment(r.startTime).isSame(
          moment(focusParams.focusStartTime, 'YYYY-MM-DD HH:mm:ss'),
        ),
    );
    if (match) {
      setSelectedRes({
        item: match,
        colors: { bgColor: myColors.loghtBlue, textColor: myColors.primary },
        canEdit: match.userId === userInfo?.userId || canManageReservation,
      });
      setIsResDetail(true);
      navigation.setParams({
        focusDate: undefined,
        focusResourceId: undefined,
        focusStartTime: undefined,
      } as any);
    }
  }, [allReservation, isLoadingCalendarReservation, selectedDate, focusParams]);

  useEffect(() => {
    if (rentals?.data && activeTab === 'rentals') {
      console.log('rentals fetch');
    }
  }, [rentals, activeTab]);

  // Same as above: skip the first run so mount doesn't duplicate the
  // clubInfo?.id-driven initial fetch below.
  const isInitialTabMount = useRef(true);
  useEffect(() => {
    if (isInitialTabMount.current) {
      isInitialTabMount.current = false;
      return;
    }
   
    if (activeTab === 'lessons' && lessonSubTab !== 'requested') {
      refetchLessons();
    } else if (activeTab === 'rentals') {
      refetchRentals();
    } else if (activeTab === 'bookings') {
      refetch();
    }
   
  }, [activeTab, bookingSubTab]);

  useEffect(() => {
    if (resources?.data) {
      const activeCourts = resources?.data ?? [];
      let courts: any = [
        {
          id: 0,
          label: 'All',
          value: 'All',
          availabilities: {},
          prices: [],
          linked: [],
        },
      ];
      for (let i = 0; i < activeCourts.length; i++) {
        courts.push({
          id: activeCourts[i].id,
          cost: activeCourts[i].cost,
          label: activeCourts[i].name,
          value: activeCourts[i].name,
          sportId: activeCourts[i].sportId,
          typeId: activeCourts[i].typeId,
          courtMaterialId: activeCourts[i].courtMaterialId,
          maxReservation: activeCourts[i].maxReservation,
          availabilities: mergeAvailabilityWindows(activeCourts[i].availabilities),
          prices: activeCourts[i].prices,
          linked: activeCourts[i].linked,
          amenities: activeCourts[i].amenities,
        });
      }
      setCourtsDropdown(courts);
      setClubCourts(activeCourts);
    }
  }, [resources, clubInfo?.id]);

  async function getData(txt?: string) {
    if (!clubInfo?.id || !userInfo?.userId) return;

    try {
      const reservationRes = getReservationAction({
        clubId: clubInfo?.id,
      });

      const myBookingsRes = getReservationAction({
        clubId: clubInfo?.id,
        userId: userInfo?.userId,
      });
      const rentalsRes = getReservationRentalsAction({
        clubId: clubInfo?.id,
        // Admin sees every rental in the facility (matches the web admin
        // rental table); a non-admin only sees their own.
        userId: isAdmin ? undefined : userInfo?.userId,
        timestamp: getTodayStartTimestamp(),
        endTimestamp: moment(getTodayStartTimestamp()).endOf('day'),
      });
      const clubCourts = getResourcesCourtsAction({ clubId: clubInfo?.id });

      // Waiting for all promises to resolve
      const values = await Promise.all([
        reservationRes,
        rentalsRes,
        clubCourts,
        myBookingsRes,
      ]);
      if (values[0]?.data) {
        const newData = addProfileImageToData(values[0]);
        setAllReservation(newData);
      }

      if (values[1]?.data) {
        setReservationRentals(values[1].data);
      }

      if (values[2]?.data) {
        const data = values[2].data as GetResourcesCourtsType['data'];
        const activeCourts = data.filter(i => i.status === 1);
        let courts: any = [
          {
            id: 0,
            label: 'All',
            value: 'All',
            availabilities: {},
            prices: [],
            linked: [],
          },
        ];
        for (let i = 0; i < activeCourts.length; i++) {
          courts.push({
            id: activeCourts[i].id,
            cost: activeCourts[i].cost,
            label: activeCourts[i].name,
            value: activeCourts[i].name,
            sportId: activeCourts[i].sportId,
            courtMaterialId: activeCourts[i].courtMaterialId,
            maxReservation: activeCourts[i].maxReservation,
            availabilities: mergeAvailabilityWindows(activeCourts[i].availabilities),
            prices: activeCourts[i].prices,
            linked: activeCourts[i].linked,
            amenities: activeCourts[i].amenities,
          });
        }
        setCourtsDropdown(courts);
        setClubCourts(activeCourts);
      }

      if (values[3]?.data) {
        const newData = addProfileImageToData(values[3]);

        setMyBookings(newData);
      }
    } catch (error) {
      console.error(error);
    }
  }

  const fetchReservationCounts = async () => {
    if (!clubInfo?.id || !canManageReservation) return;
    const [res, resAllTime] = await Promise.all([
      getReservationCountsAction({ clubId: clubInfo.id }),
      getReservationCountsAction({
        clubId: clubInfo.id,
        dateScope: 'all',
        statusScope: 'all',
      }),
    ]);
    if (res) {
      setReservationCounts(res);
    }
    if (resAllTime) {
      setReservationCountsAllTime(resAllTime);
    }
  };

  // Facility-configured calendar colors (calendarColors) can change any time
  // from the web admin — refresh clubInfo on mount/pull-to-refresh so the
  // calendar never shows a stale color scheme.
  const refreshFacilityColors = async () => {
    if (!clubInfo?.id) return;
    try {
      const facility = await getFacilityAction(clubInfo.id);
      if (facility) {
        setClubInfo(facility);
      }
    } catch (error) {
      Logger({ data: error, code: 'refreshFacilityColors', toast: false });
    }
  };

  useEffect(() => {
    refetchResource();
    fetchData();
    fetchReservationCounts();
    refreshFacilityColors();
  }, [clubInfo?.id, isRefreshing]);

  const hasHomeFocusedBeforeRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      fetchReservationCounts();
      if (!hasHomeFocusedBeforeRef.current) {
        hasHomeFocusedBeforeRef.current = true;
        return;
      }
   
      if (focusParams?.focusDate) {
     
        if (activeTab === 'programs') fetchMyPrograms();
        else if (activeTab === 'leagues') fetchMyLeagues();
        else if (activeTab === 'matches') fetchMyMatches();
        return;
      }

      onFilterResetPress(false);
      if (!isListView) {

        setSelectedDate(moment().format('YYYY-MM-DD') as any);
      }
    }, [clubInfo?.id, isListView, focusParams?.focusDate, activeTab, bookingSubTab]),
  );

  const loadCalendarData = async (date: string) => {
    if (!date) return;
    setIsLoadingCalendarReservation(true);
    let result;
    try {
      result = await getAllReservationDataAction({
        startDate: moment(date).format('YYYY-MM-DD 00:00:00'),
        endDate: moment(date).format('YYYY-MM-DD 23:59:59'),
        signal: abortSignal,
      });
    } catch (error: any) {
      const isCanceled =
        error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
      if (!isCanceled) {
        console.error('Error fetching calendar data:', error);
      }
      setIsLoadingCalendarReservation(false);
      return;
    }
    if (result) {
      const reservations: any[] = [];
      const schedulings: any[] = [];
      const programs: any[] = [];
      const tournamentGames: any[] = [];

      result.items.forEach((item: any) => {
        if (
          item.eventId !== undefined &&
          (item.round !== undefined ||
            item.bracket !== undefined ||
            item.stage !== undefined ||
            item.pool !== undefined ||
            (item.teams !== undefined &&
              (Array.isArray(item.teams) || typeof item.teams === 'object')))
        ) {
          tournamentGames.push(item);
        } else if (
          item.type !== undefined &&
          (item.type === 1 || item.type === 2 || item.type === 3) &&
          item.facilityId !== undefined &&
          item.title !== undefined
        ) {
          schedulings.push(item);
        } else if (
          item.startTime &&
          item.endTime &&
          (item.users !== undefined || item.userId !== undefined)
        ) {
          reservations.push(item);
        } else if (
          item.eventCategoryId !== undefined &&
          item.startDate !== undefined &&
          typeof item.startDate === 'number'
        ) {
          programs.push(item);
        } else {
          Logger({ data: item, code: 'calendar item unmatched shape' });
        }
      });

      setAllReservation(addProfileImageToData({ data: reservations, config: { userInfo: result.userInfos } }));
      setCalendarSchedulings(schedulings);
      setCalendarPrograms(programs);
      setCalendarTournamentGames(tournamentGames);
      setCalendarUserInfos(result.userInfos);
    }
    setIsLoadingCalendarReservation(false);
  };

  const refetchData = () => {
    if (!isListView) {
      loadCalendarData(selectedDate);
    } else {
      if (activeTab === 'lessons' && lessonSubTab !== 'requested') {
        refetchLessons();
      } else if (activeTab === 'rentals') {
        refetchRentals();
      } else if (activeTab !== 'lessons') {
        refetch();
      }
    }
  };

  async function fetchData() {
    /* if (!isListView) {
      refetchCalendarReservations();
    } else {
      refetch();
    } */
    refetchData();

    /* setIsLoading(true);
    await getData();

    setIsLoading(false);
    setIsRefreshing(false); */
  }

  useEffect(() => {
    if (clubInfo?.workHours && selectedDate) {
      const isNull = isTodayNull(clubInfo?.workHours[0], selectedDate);
      if (isNull) {
        setIsWorkHours(false);
      } else {
        fetchData();
        setIsWorkHours(true);
      }
    }
  }, [selectedDate]);

  const actionsDayHandler = (day: -1 | 1) => {
    const res = addOrSubtractDays(day, selectedDate);
    setSelectedDate(res);
  };

  const onCancelReservationRental = async () => {
    setIsCancelReservationRental(false);
    if (selectedResRental?.item?.id) {
      setIsLoading(true);
      // Attempt refund before cancellation (mirrors web playerRental.tsx)
      const payment = (selectedResRental.item as any).payments?.[0];
      const refundableTypes = [1, 2, 3, 4];
      const totalCharged = Number(payment?.amount ?? 0);
      let refundToastShown = false;
      if (
        payment?.id &&
        payment?.paid === 1 &&
        refundableTypes.includes(payment.type) &&
        totalCharged > 0
      ) {
        await refundPaymentAction(payment.id, {
          amount: totalCharged,
          reason: 'cancelled',
          facilityId: clubInfo?.id!,
        });
        if (payment.type === 1) {
          Toast.show({ type: 'info', text2: t('refund_cash_pending') });
        } else {
          Toast.show({
            type: 'success',
            text2: t('refund_processed', { amount: totalCharged.toFixed(2) }),
          });
        }
        refundToastShown = true;
      }
      const res = await cancelReservationAction({
        clubId: clubInfo?.id!,
        id: selectedResRental.item.id,
      });
      if (res && !refundToastShown) {
        Toast.show({ type: 'success', text2: t('success_cancel') });
      }
      if (res) {
        // Mark the item Canceled in the cached rentals lists instead of
        // refetching — it stays visible with a "Canceled" badge (matches
        // web) and the rest of the list doesn't flash a full reload.
        const canceledId = selectedResRental.item.id;
        [
          rentalTabArgs(rentalSubTab),
          rentalTabArgs('upcoming'),
          rentalTabArgs('past'),
        ].forEach(args => {
          dispatch(
            apiSlice.util.updateQueryData('getReservations', args, draft => {
              const item = draft?.data?.find((item: any) => item.id === canceledId);
              if (item) item.status = -1;
            }),
          );
        });
        setTimelineMore(prev =>
          prev.data.length
            ? { ...prev, data: prev.data.map((row: any) => (row.id === canceledId ? { ...row, status: -1 } : row)) }
            : prev,
        );
        fetchReservationCounts();
      }
      setIsLoading(false);
    }
  };

  // Patches the reservation to Canceled in every cache the list/calendar views
  // read from, so the status badge updates immediately instead of waiting on
  // fetchData()'s network round trip (mirrors onCancelReservationRental's cache
  // patch for the Rentals tab).
  const markReservationCanceledLocally = (reservationId: number) => {
    setMyBookings(prev =>
      (prev ?? []).map((item: any) =>
        item.id === reservationId ? { ...item, status: -1 } : item,
      ) as any,
    );
    setAllReservation(prev =>
      (prev ?? []).map((item: any) =>
        item.id === reservationId ? { ...item, status: -1 } : item,
      ) as any,
    );
  };

  const onCancelReservation = async () => {
    setIsCancelReservation(false);
    if (selectedRes?.item?.id) {
      setIsLoading(true);
      const reservationId = selectedRes.item.id;
      const res = await cancelReservationAction({
        clubId: clubInfo?.id!,
        id: reservationId,
      });
      if (res) {
        const paidAmount = Number((selectedRes.item as any).payments?.[0]?.amount ?? 0);
        Toast.show({
          type: 'success',
          text2: paidAmount > 0 ? t('cancel_refund_notice') : t('success_cancel'),
        });
        markReservationCanceledLocally(reservationId);
        fetchData();
        fetchReservationCounts();
      }
      setIsLoading(false);
    }
  };

  // Admin-only override (mirrors web's Cancel Reservation modal): lets the admin
  // pick a cancellation reason, waive the policy fee, and choose the refund
  // destination, instead of the automatic policy-computed refund plain
  // cancelReservationAction triggers.
  const onConfirmCancelReservationWithRefund = async (opts: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
  }) => {
    if (!selectedRes?.item?.id || !opts.reason) return;
    const reservationId = selectedRes.item.id;
    setIsSubmittingCancelReservation(true);
    try {
      const res = await cancelReservationWithRefundAction(reservationId, {
        reason: opts.reason,
        waiveFee: opts.waiveFee,
        refundSource: opts.refundSource,
      });
      if (res) {
        Toast.show({
          type: 'success',
          text2:
            opts.refundSource === 'no_refund'
              ? t('success_cancel')
              : t('cancel_refund_notice'),
        });
        setIsCancelReservation(false);
        markReservationCanceledLocally(reservationId);
        // Mirrors the web admin flow: once a refund destination is chosen,
        // land on Track Refunds so the admin can see/settle it immediately.
        if (opts.refundSource !== 'no_refund') {
          (navigation.navigate as any)('ReservationRefundTracking', { reservationId });
        }
        fetchData();
        fetchReservationCounts();
      }
    } catch (err) {
      Logger({ data: err, code: 'confirm cancel reservation with refund' });
    } finally {
      setIsSubmittingCancelReservation(false);
    }
  };

  const onConfirmCancelProgramWithRefund = async (opts: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
    deleteRecurring?: 0 | 1;
  }) => {
    if (!selectedProgram?.id || !opts.reason) return;
    setIsCancellingProgram(true);
    try {
      const res = await cancelEventWithRefundAction(selectedProgram.id, {
        deleteRecurring: opts.deleteRecurring ?? 0,
        reason: opts.reason,
        waiveFee: opts.waiveFee,
        refundSource: opts.refundSource,
      });
      setCancelProgramVisible(false);
      if (res) {
        Toast.show({
          type: 'success',
          text2:
            opts.refundSource === 'cash' || opts.refundSource === 'external_billing'
              ? t('event_cancelled_refunds_pending')
              : t('event_cancelled') || 'Event cancelled',
        });
        refetchData();
        if (opts.refundSource !== 'no_refund') {
          (navigation.navigate as any)('ReservationRefundTracking', {
            eventId: selectedProgram.id,
            eventName: selectedProgram.name,
            startDateString: selectedProgram.startDateString,
            endDateString: selectedProgram.endDateString,
            includeSeries: opts.deleteRecurring === 1,
          });
        }
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch (err) {
      setCancelProgramVisible(false);
      Logger({ data: err, code: 'confirm cancel program with refund' });
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setIsCancellingProgram(false);
    }
  };

  // `overrides` carries the value the sheet control just set, since applyChange
  // fires this in the same tick as the setState call — reading selectedDate/
  // selectedCourtId/selectedSportId here would still see the pre-click value.
  const onFilterPress = async (overrides?: {
    date?: string;
    courtId?: number;
    sportId?: number;
    levelId?: number;
    matchTypeId?: number;
  }) => {
    if (activeTab === 'matches') {
      await fetchMyMatches(
        overrides && 'date' in overrides ? overrides.date : selectedDate,
        overrides && 'sportId' in overrides ? overrides.sportId : selectedSportId,
        overrides && 'levelId' in overrides ? overrides.levelId : selectedLevelId,
        overrides && 'matchTypeId' in overrides ? overrides.matchTypeId : selectedMatchTypeId,
      );
      return;
    }
    if (activeTab === 'rentals' || activeTab === 'lessons') {
      // Both are RTK Query hooks keyed on selectedDate/selectedCourtId — the
      // setState call in applyChange already triggers their refetch.
      return;
    }
    if (activeTab === 'programs') {
      await fetchMyPrograms(overrides && 'date' in overrides ? overrides.date : selectedDate);
      return;
    }
    if (activeTab === 'leagues') {
      await fetchMyLeagues(overrides && 'date' in overrides ? overrides.date : selectedDate);
      return;
    }
    setMyBookingsPage(0);
    await fetchMyBookings(
      0,
      false,
      overrides && 'date' in overrides ? overrides.date : selectedDate,
      overrides && 'courtId' in overrides ? overrides.courtId : selectedCourtId,
    );
  };

  const onFilterResetPress = async (resetOverlay: boolean = true) => {
    SheetManager.hide('reservation-filter-sheet')
    setSelectedDate(undefined);
    setSelectedCourtId(undefined);
    setSelectedSportId(undefined);
    setSelectedCourtTypeId(undefined);
    setSelectedCourtMaterialId(undefined);
    setSelectedLightsId(undefined);
    if (resetOverlay) {
      setOverlayInstructorAvailability(false);
    }
    setSelectedLevelId(undefined);
    setSelectedMatchTypeId(undefined);
    setSearchQuery('');
    if (activeTab === 'matches') {
      // Explicit null, not undefined — a plain `undefined` argument re-triggers
      // fetchMyMatches's own default params, which would still read the stale,
      // pre-reset closure values instead of actually clearing them.
      await fetchMyMatches(null, null, null, null);
      return;
    }
    if (activeTab === 'programs') {
      await fetchMyPrograms(null);
      return;
    }
    if (activeTab === 'leagues') {
      await fetchMyLeagues(null);
      return;
    }
    if (activeTab !== 'bookings') {
      // Rentals/Lessons refetch automatically (RTK Query, keyed on the state
      // just cleared above) — falling through to the getMyReservationsAction
      // call below would incorrectly overwrite myBookings instead.
      return;
    }
    setMyBookingsPage(0);
    await fetchMyBookings(0, false, null, null);
  };

  const onLoadMoreBookings = async () => {
    if (isLoadingMoreBookings || myBookingsTotal < MY_BOOKINGS_LIMIT) return;
    const nextPage = myBookingsPage + 1;
    setMyBookingsPage(nextPage);
    await fetchMyBookings(nextPage, true);
  };
  const [data, setData] = useState<GetClubsResType[]>([]);

  async function getDataClub(searchText = '') {
    try {
      const response = await getUserFacilitiesAction();
      if (response) {
        const filteredData = response.filter((item: GetClubsResType) => {
          const user = userClubs?.find(x => x.facilityId == item.id);

          const { admin, confirmed } = user || {};
          return confirmed === 1;
        });
        setData(filteredData);
      }
    } catch (error) {
      console.error('Failed to fetch user facilities:', error);
    }
  }

  // Instructors land on the Schedulings tab by default (first tab).
  const didDefaultToSchedulings = useRef(false);
  useEffect(() => {
    if (isInstructor && !didDefaultToSchedulings.current) {
      didDefaultToSchedulings.current = true;
      setActiveTab('schedulings');
    }
  }, [isInstructor]);

  // Load instructor content when the Schedulings tab / its sub-tab changes.
  useEffect(() => {
    if (activeTab !== 'schedulings') return;
    if (schedulingSubTab === 'lessons' || schedulingSubTab === 'all') fetchInstructorLessons();
    if (schedulingSubTab === 'programs' || schedulingSubTab === 'all') fetchInstructorPrograms();
    if (schedulingSubTab === 'leagues' || schedulingSubTab === 'all') fetchInstructorLeagues();
  }, [activeTab, schedulingSubTab, clubInfo?.id]);

  const userInfoRef = useRef(userInfo);
  useEffect(() => {
    userInfoRef.current = userInfo;
  }, [userInfo]);


  useFocusEffect(
    useCallback(() => {
      const watchId = Geolocation.watchPosition(
        position => {
          setUserInfo({
            ...userInfoRef.current,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setLocationStatus('granted');
        },
        error => setLocationStatus(locationStatusFromError(error?.code)),
        { enableHighAccuracy: true, distanceFilter: 20 },
      );
      return () => Geolocation.clearWatch(watchId);
    }, []),
  );

  useEffect(() => {
    async function fetchDataClub() {
      //setIsLoading(true);
      await getDataClub();
      //setIsLoading(false);
    }
    fetchDataClub();
  }, []);


  useEffect(() => {
    if (isResDetail && selectedRes) {
      SheetManager.show('reservation-detail-sheet', {
        payload: {
          detail: selectedRes,
          timeFormat: clubInfo?.timeFormat ?? 12,
          facilityId: clubInfo?.id,
          hideCourtSelection: clubInfo?.hideCourtSelection,
          courtVisibilityTiming: clubInfo?.courtVisibilityTiming,
          allowPrivateToggle: clubInfo?.autoJoin === 1,
          onConfirm: () => {
            setIsResDetail(false);
            navigation.navigate('ReserveCourt', {
              courtsDropdown,
              item: selectedRes.item,
              isLesson: selectedRes.isLesson,
              hideCourtPicker: isCourtSelectionGated,
              refetch: () => refetchData(),
            });
          },
          onCancel: () => {
            setIsResDetail(false);
            setIsCancelReservation(true);
          },
          onClose: () => setIsResDetail(false),
        },
      });
    } else {
      SheetManager.hide('reservation-detail-sheet');
    }
  }, [isResDetail, selectedRes]);

  useEffect(() => {
    if (isResDetailRental && selectedResRental) {
      SheetManager.show('rental-detail-sheet', {
        payload: {
          detail: selectedResRental,
          timeFormat: clubInfo?.timeFormat ?? 12,
          canManage:
            selectedResRental?.item?.userId === userInfo?.userId ||
            canManageReservation,
          onConfirm: async () => {
            setIsResDetailRental(false);
            const rental: any = selectedResRental.item;
            const resourceId = rental?.resourceId ?? rental?.resource?.id;
            try {
              const res = await getResourcesRentalsAction({ clubId: clubInfo?.id! });
              const resource = res?.data?.find((r: any) => r.id === resourceId);
              if (!resource) {
                Toast.show({ type: 'error', text2: t('rental_not_available') });
                return;
              }
              (navigation.navigate as any)('ReserveRentalDetail', {
                item: resource,
                mitem: rental,
                refetch: refetchRentalsWithCounts,
              });
            } catch {
              Toast.show({ type: 'error', text2: t('rental_not_available') });
            }
          },
          onCancel: () => {
            setIsResDetailRental(false);
            setIsCancelReservationRental(true);
          },
          onClose: () => setIsResDetailRental(false),
        },
      });
    } else {
      SheetManager.hide('rental-detail-sheet');
    }
  }, [isResDetailRental, selectedResRental]);

  useEffect(() => {
    if (isProgramDetail && selectedProgram) {
      SheetManager.show('program-detail-sheet', {
        payload: {
          program: selectedProgram,
          facilityId: clubInfo?.id,
          timeFormat: clubInfo?.timeFormat ?? 12,
          canManage: canManageProgram,
          onClose: () => setIsProgramDetail(false),
          onOpenChat: (chatId: string) => {
            setIsProgramDetail(false);
            (navigation.navigate as any)('MessageIndex', {id: chatId});
          },
          onEdit: () => {
            setIsProgramDetail(false);
            (navigation.navigate as any)('AddProgram', {
              activeId: selectedProgram,
              onDone: refetchData,
            });
          },
          onCancel: () => {
            setIsProgramDetail(false);
            setCancelProgramVisible(true);
          },
        },
      });
    } else {
      SheetManager.hide('program-detail-sheet');
    }
  }, [isProgramDetail, selectedProgram]);

  const myHeader = (
    <MyHeader
      containerStyle={{ backgroundColor: '#fff' }}
      leftNode={
        <HeaderRight
          style={{ width: 200 }}
          iconRight={familyLogin?.facilityId ? undefined : <ChevronDownSvg color={'#000'} />}
          textStyle={{ color: '#000' }}
          onPress={() => {
            if (familyLogin?.facilityId) return;
            SheetManager.show('switch-club-sheet', {
              payload: {
                data,
                isLoading,
                clubInfoId: clubInfo?.id,
                onSelectClub: async (item: any) => {
                  const facility = await getFacilityAction(item?.id);
                  if (!facility) throw new Error('facility_not_found');
                  setClubInfo(facility);
                },
                onAddNewClub: () => navigation.navigate('FindClub'),
              },
            });
          }}
          title={clubInfo?.name}
        />
      }
      profile
    />
  );

  return (
    <ScreenView>
      <View style={{ flex: 1 }}>
        <NoCourtModal
          isVisible={isNoCourt}
          onClose={() => {
            setIsNoCourt(false);
          }}
        />

        {canManageReservation ? (
          <RemoveAndRefundModal
            variant="cancelReservation"
            visible={isCancelReservation}
            domain={selectedRes?.isLesson ? 'lesson' : 'reservation'}
            memberName={selectedRes?.item?.resource?.name || t('court_not_assigned')}
            dateTimeLabel={
              selectedRes?.item?.startTime
                ? moment(selectedRes.item.startTime).format('MMM D, YYYY h:mm A')
                : undefined
            }
            facilityId={clubInfo?.id}
            startTime={selectedRes?.item?.startTime}
            entryFee={Number((selectedRes?.item as any)?.payments?.[0]?.amount ?? 0)}
            isSubmitting={isSubmittingCancelReservation}
            onClose={() => setIsCancelReservation(false)}
            onConfirm={onConfirmCancelReservationWithRefund}
          />
        ) : (
          <CancelReservationModal
            onCancel={onCancelReservation}
            isVisible={isCancelReservation}
            facilityId={clubInfo?.id}
            domain={selectedRes?.isLesson ? 'lesson' : 'reservation'}
            startTime={selectedRes?.item?.startTime}
            paymentAmount={(selectedRes?.item as any)?.payments?.[0]?.amount}
            subject={
              selectedRes?.item?.startTime
                ? [
                    moment(selectedRes.item.startTime).format('MMM D'),
                    selectedRes.item.resource?.name,
                  ]
                    .filter(Boolean)
                    .join(', ')
                : undefined
            }
            onClose={() => {
              setIsCancelReservation(false);
            }}
          />
        )}

        <RemoveAndRefundModal
          visible={cancelProgramVisible}
          variant="cancelProgram"
          programSummary={buildProgramCancelSummary(selectedProgram, clubInfo?.timeFormat)}
          defaultRefundSource={selectedProgram?.defaultRefundSource ?? 'no_refund'}
          isPaid={hasPaidProgram(selectedProgram)}
          memberName={selectedProgram?.name ?? ''}
          domain="program"
          isSubmitting={isCancellingProgram}
          onClose={() => setCancelProgramVisible(false)}
          onConfirm={onConfirmCancelProgramWithRefund}
        />

        <CancelRentalModal
          onCancel={onCancelReservationRental}
          isVisible={isCancelReservationRental}
          onClose={() => {
            setIsCancelReservationRental(false);
          }}
        />

        {isListView ? (
          <HomeListView
            isAdmin={isAdmin}
            activeTab={activeTab}
            myBookings={myBookings}
            lessons={lessonsWithImages}
            rentals={rentalsWithMore}
            myMatches={myMatches}
            myPrograms={myPrograms}
            myLeagues={myLeagues}
            myBookingsTotal={
              activeTab === 'bookings'
                ? myBookingsTotal
                : isReservationAdmin && (activeTab === 'lessons' || activeTab === 'rentals')
                  ? timelineLastCount
                  : 0
            }
            isLoadingReservation={isLoadingReservation}
            isLoadingLessons={isLoadingLessons}
            isLoadingRentals={isLoadingRentals}
            isLoading={isLoading}
            isLoadingMatches={isLoadingMatches}
            isLoadingPrograms={isLoadingPrograms}
            isLoadingLeagues={isLoadingLeagues}
            fetchData={fetchData}
            fetchMyMatches={fetchMyMatches}
            fetchMyPrograms={fetchMyPrograms}
            fetchMyLeagues={fetchMyLeagues}
            refetchLessons={lessonSubTab === 'requested' ? fetchLessonWaitlist : refetchLessonsWithCounts}
            refetchRentals={refetchRentalsWithCounts}
            setIsResDetail={setIsResDetail}
            setSelectedRes={setSelectedRes}
            setIsResDetailRental={setIsResDetailRental}
            setSelectedResRental={setSelectedResRental}
            setIsCancelReservationRental={setIsCancelReservationRental}
            onLoadMoreBookings={activeTab === 'bookings' ? onLoadMoreBookings : onLoadMoreTimeline}
            isLoadingMoreBookings={activeTab === 'bookings' ? isLoadingMoreBookings : timelineMore.loading}
            schedulingSubTab={schedulingSubTab}
            instructorLessons={instructorLessons}
            instructorPrograms={instructorPrograms}
            instructorLeagues={instructorLeagues}
            isLoadingInstructorLessons={isLoadingInstructorLessons}
            isLoadingInstructorPrograms={isLoadingInstructorPrograms}
            isLoadingInstructorLeagues={isLoadingInstructorLeagues}
            fetchInstructorLessons={fetchInstructorLessons}
            fetchInstructorPrograms={fetchInstructorPrograms}
            fetchInstructorLeagues={fetchInstructorLeagues}
            searchQuery={searchQuery}
            lessonSubTab={lessonSubTab}
            lessonWaitlist={lessonWaitlist}
            isLoadingLessonWaitlist={isLoadingLessonWaitlist}
            bookingSubTab={bookingSubTab}
            leagueSubTab={leagueSubTab}
            programSubTab={programSubTab}
            myUserId={Number(userInfo?.userId ?? userInfo?.id)}
            listHeader={
              <>
                {myHeader}
                <FamilyRequestsBanner enabled={isFamilyPlanOwner} />
                <HomeListHeader
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  myBookings={myBookings}
                  lessons={lessons}
                  rentals={rentals}
                  myMatches={myMatches}
                  myPrograms={myPrograms}
                  myLeagues={myLeagues}
                  isLoadingMatches={isLoadingMatches}
                  isLoadingPrograms={isLoadingPrograms}
                  isLoadingLeagues={isLoadingLeagues}
                  fetchMyMatches={fetchMyMatches}
                  fetchMyPrograms={fetchMyPrograms}
                  fetchMyLeagues={fetchMyLeagues}
                  isInstructor={isInstructor}
                  schedulingSubTab={schedulingSubTab}
                  setSchedulingSubTab={setSchedulingSubTab}
                  lessonSubTab={lessonSubTab}
                  setLessonSubTab={setLessonSubTab}
                  lessonSubTabCounts={{
                    upcoming: hasLessonCounts ? (upcomingLessonsCount?.count ?? 0) : lessonMemberCounts.upcoming,
                    past: hasLessonCounts ? (pastLessonsCount?.count ?? 0) : lessonMemberCounts.past,
                    requested: lessonWaitlist.length,
                  }}
                  rentalSubTab={rentalSubTab}
                  setRentalSubTab={setRentalSubTab}
                  rentalSubTabCounts={isReservationAdmin ? {
                    upcoming: upcomingRentalsCount?.count ?? 0,
                    past: pastRentalsCount?.count ?? 0,
                  } : {
                    upcoming: (upcomingRentalsBadge?.data ?? []).filter((item: any) => isUpcomingReservation(item)).length,
                    past: (pastRentalsBadge?.data ?? []).filter((item: any) => isPastReservation(item)).length,
                  }}
                  bookingSubTab={bookingSubTab}
                  setBookingSubTab={handleBookingSubTabChange}
                  bookingSubTabCounts={bookingSubTabCounts}
                  leagueSubTab={leagueSubTab}
                  setLeagueSubTab={setLeagueSubTab}
                  leagueSubTabCounts={leagueSubTabCounts}
                  programSubTab={programSubTab}
                  setProgramSubTab={setProgramSubTab}
                  programSubTabCounts={programSubTabCounts}
                  instructorLessons={instructorLessons}
                  instructorPrograms={instructorPrograms}
                  instructorLeagues={instructorLeagues}
                  reservationCounts={reservationCounts}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  courtsDropdown={filteredCourtsDropdown}
                  selectedCourtId={selectedCourtId}
                  setSelectedCourtId={setSelectedCourtId}
                  sportsDropdown={sportsDropdown}
                  selectedSportId={selectedSportId}
                  setSelectedSportId={setSelectedSportId}
                  courtTypesDropdown={courtTypesDropdown}
                  selectedCourtTypeId={selectedCourtTypeId}
                  setSelectedCourtTypeId={setSelectedCourtTypeId}
                  courtMaterialsDropdown={courtMaterialsDropdown}
                  selectedCourtMaterialId={selectedCourtMaterialId}
                  setSelectedCourtMaterialId={setSelectedCourtMaterialId}
                  lightsDropdown={lightsDropdown}
                  selectedLightsId={selectedLightsId}
                  setSelectedLightsId={setSelectedLightsId}
                  overlayInstructorAvailability={overlayInstructorAvailability}
                  setOverlayInstructorAvailability={setOverlayInstructorAvailability}
                  reserveStatus={reserveStatus}
                  setReserveStatus={setReserveStatus}
                  onFilterResetPress={onFilterResetPress}
                  onFilterPress={onFilterPress}
                  rentalsDropdown={rentalsDropdown}
                  levelDropdown={levelDropdown}
                  selectedLevelId={selectedLevelId}
                  setSelectedLevelId={setSelectedLevelId}
                  matchTypeDropdown={matchTypeDropdown}
                  selectedMatchTypeId={selectedMatchTypeId}
                  setSelectedMatchTypeId={setSelectedMatchTypeId}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  isListView={isListView}
                  setIsListView={handleSetIsListView}
                  isAdmin={isAdmin}
                  canManageReservation={canManageReservation}
                  clubInfo={clubInfo}
                  isFamilyPlan={isFamilyPlanOwner}
                  familyMembers={familyMembers}
                  onFamilyCheckinPress={() => navigation.navigate('ClubCheckinFamily' as never)}
                  onClubCheckinPress={() => navigation.navigate('ClubCheckin' as never)}
                />
              </>
            }
          />
        ) : (
          <>
            {myHeader}
            <FamilyRequestsBanner enabled={isFamilyPlanOwner} />
            <HomeCalendarView
              isAdmin={isAdmin}
              isLoading={isLoading}
              isLoadingCalendarReservation={isLoadingCalendarReservation}
              setSelectedDate={setSelectedDate}
              selectedDate={selectedDate}
              courtsDropdown={filteredCourtsDropdown}
              setSelectedCourtId={setSelectedCourtId}
              selectedCourtId={selectedCourtId}
              sportsDropdown={sportsDropdown}
              selectedSportId={selectedSportId}
              setSelectedSportId={setSelectedSportId}
              courtTypesDropdown={courtTypesDropdown}
              selectedCourtTypeId={selectedCourtTypeId}
              setSelectedCourtTypeId={setSelectedCourtTypeId}
              courtMaterialsDropdown={courtMaterialsDropdown}
              selectedCourtMaterialId={selectedCourtMaterialId}
              setSelectedCourtMaterialId={setSelectedCourtMaterialId}
              lightsDropdown={lightsDropdown}
              selectedLightsId={selectedLightsId}
              setSelectedLightsId={setSelectedLightsId}
              overlayInstructorAvailability={overlayInstructorAvailability}
              setOverlayInstructorAvailability={setOverlayInstructorAvailability}
              reserveStatus={reserveStatus}
              setReserveStatus={setReserveStatus}
              onFilterResetPress={onFilterResetPress}
              onFilterPress={onFilterPress}
              isWorkHours={isWorkHours}
              isListView={isListView}
              setIsListView={handleSetIsListView}
              setIsFilter={setIsFilter}
              clubInfo={clubInfo}
              clubCourts={filteredClubCourts}
              sports={sports}
              allReservation={allReservation}
              calendarSchedulings={calendarSchedulings}
              calendarPrograms={calendarPrograms}
              calendarTournamentGames={calendarTournamentGames}
              refetchData={refetchData}
              setIsResDetail={setIsResDetail}
              setSelectedRes={setSelectedRes}
              setIsProgramDetail={setIsProgramDetail}
              setSelectedProgram={setSelectedProgram}
              actionsDayHandler={actionsDayHandler}
            />
          </>
        )}
      </View>

      {activeTab === 'matches' && (selectedDate || selectedSportId) && (
        <Pressable style={styles.clearFilterBtn} onPress={() => onFilterResetPress()}>
          <Text style={styles.clearFilterTxt}>Clear Filter</Text>
        </Pressable>
      )}

      {!isLoading &&
        isListView &&
        ((activeTab !== 'programs' &&
          activeTab !== 'leagues' &&
          activeTab !== 'schedulings') ||
          (activeTab === 'schedulings' && isInstructor)) && (
          <CreateEventFab
            onPressSingleAction={
              activeTab === 'matches'
                ? () => navigation.navigate('AddMatch' as never)
                : activeTab === 'rentals'
                  ? () => navigation.navigate('ReserveRental')
                  : activeTab === 'schedulings' && isInstructor
                    ? () =>
                      navigation.navigate('ReserveCourt', {
                        courtsDropdown,
                        bookAsInstructor: true,
                        refetch: () => {
                          refetchData();
                          fetchInstructorLessons();
                        },
                      })
                    : undefined
            }
            options={[
              ...(rentalsDropdown.length > 1
                ? [{
                  key: 'rental',
                  label: t('rental'),
                  icon: <FabRentalSvg />,
                  onPress: () =>
                    navigation.navigate('ReserveRental')
                }]
                : []),
              {
                key: 'lesson',
                label: t('lesson'),
                icon: <FabLessonSvg />,
                onPress: () =>
                  navigation.navigate('BookLesson', {
                    courtsDropdown,

                    refetch: () => {
                      fetchData();
                    },
                  }),
              },
              {
                key: 'court',
                label: t('court'),
                icon: <FabCourtSvg />,
                onPress: () =>
                  navigation.navigate('ReserveCourt', {
                    courtsDropdown,
                    hideLessonTab: true,
                    hideCourtPicker: isCourtSelectionGated,
                    refetch: () => {
                      refetchData();
                    },
                  }),
              },
            ]}
          />

        )}

      {/* <FabBtn
        onPressSingleAction={
          activeTab === 'matches'
            ? () => navigation.navigate('AddMatch' as never)
            : activeTab === 'schedulings' && isInstructor
              ? () =>
                navigation.navigate('ReserveCourt', {
                  courtsDropdown,
                  bookAsInstructor: true,
                  refetch: () => {
                    refetchData();
                    fetchInstructorLessons();
                  },
                })
              : undefined
        }
        onPressCourt={() => {
          navigation.navigate('ReserveCourt', {
            courtsDropdown,
            refetch: () => {
              refetchData();
            },
          });
        }}
        onPressRental={() => {
          navigation.navigate('ReserveRental');
        }}
      /> */}
      <BottomSheetModalLayout
        /* isBottomSheetOpen={isFilter}
        onDismiss={() => setIsFilter(false)} */>
        <ROW p={16}>
          <Calendar
            minDate={moment().format('YYYY-MM-DD')}
            onDayPress={(day: any) => {
              setSelectedDate(day.dateString);
            }}
            markedDates={{
              [selectedDate]: {
                selected: true,
                disableTouchEvent: true,
                // selectedDotColor: 'orange',
              },
            }}
            theme={{
              'stylesheet.day.basic': {
                selected: {
                  borderRadius: 4,
                  backgroundColor: myColors.primary60,
                },
              },
              borderRadius: 0,
              todayTextColor: myColors.primary60,
            }}
            renderArrow={(direction: 'left' | 'right') => {
              return direction === 'left' ? (
                <ChevronRightSvg style={{ transform: [{ rotate: '180deg' }] }} />
              ) : (
                <ChevronRightSvg />
              );
            }}
          />

          <Text style={styles.titleTxt}>{t('courts')}</Text>

          <DropdownComponent
            data={courtsDropdown}
            dropdownPosition="top"
            onValueChange={item =>
              setSelectedCourtId(item.id === 0 ? undefined : item.id)
            }
          />

          <Text style={styles.titleTxt}>{t('status')}</Text>

          <View style={styles.btnContainer}>
            <StatusButton
              title={t('all')}
              isActive={reserveStatus === 'all'}
              onPress={() => setReserveStatus('all')}
            />
            <StatusButton
              title={t('confirmed')}
              isActive={reserveStatus === 'confirmed'}
              onPress={() => setReserveStatus('confirmed')}
            />
            <StatusButton
              title={t('canceled')}
              isActive={reserveStatus === 'canceled'}
              onPress={() => setReserveStatus('canceled')}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={[{ paddingBottom: insets.bottom, flex: 1 }]}>
              <Button title={t('confirm')} onPress={() => onFilterPress()} />
            </View>
            <View style={[{ paddingBottom: insets.bottom, flex: 1 }]}>
              <Button
                title={t('reset')}
                style={{ backgroundColor: '#fff' }}
                textStyle={{ color: myColors.primary }}
                onPress={onFilterResetPress}
              />
            </View>
          </View>
        </ROW>
      </BottomSheetModalLayout>
    </ScreenView>
  );
}

const styles = StyleSheet.create({
  clearFilterBtn: {
    position: 'absolute',
    bottom: normalize(16),
    alignSelf: 'center',
    backgroundColor: myColors.primary,
    borderRadius: normalize(24),
    paddingHorizontal: normalize(20),
    paddingVertical: normalize(12),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  clearFilterTxt: {
    color: '#fff',
    fontFamily: font[600],
    fontSize: normalize(14),
  },
  filterContainer: {
    borderBottomWidth: 1,
    height: normalize(56),
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    borderBottomColor: myColors.neutral90,
    flexDirection: 'row',
  },
  claledarFilterContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
    height: normalize(56),
    justifyContent: 'space-between',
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
  flatListContainer: {
    flex: 1,
  },
  contentContainer: {
    gap: 5,
    minHeight: 10,
    alignItems: 'center',
  },
  titleTxt: {
    fontFamily: font[700],
    color: myColors.neutral,
    marginTop: normalize(24),
    marginBottom: normalize(8),
    textAlignVertical: 'center',
  },
  btnContainer: {
    gap: 12,
    flexDirection: 'row',
    paddingTop: normalize(8),
    paddingBottom: normalize(20),
  },
});

export default HomeScreen;
