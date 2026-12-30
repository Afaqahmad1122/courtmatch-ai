import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  Animated,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Circle} from 'react-native-svg';
import FastImage from '@d11/react-native-fast-image';
import ImagePicker from 'react-native-image-crop-picker';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import {normalize} from '../../../utils/responsive';
import {formatFullName} from '../../../utils/functions';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import Button from '../../../components/Button';
import DropdownComponent, {
  DropdownItem,
} from '../../../components/DropdownComponent';
import DateField from '../../../components/DateField';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import Toast from 'react-native-toast-message';
import {
  addEventAction,
  editEventAction,
  getLeagueAction,
  getLeagueEventsAction,
  getLeagueTeamsAction,
  generateLeagueTeamsAction,
  generateLeagueScheduleAction,
  autoAssignLeagueTeamsAction,
  addUserToTeamAction,
  delUserFromTeamAction,
  delTeamFromLeagueAction,
  getResourcesCourtsAction,
  getLeaguePlayersScoreboardAction,
  getLeagueTeamsScoreboardAction,
  getBulkScheduleConflictsAction,
  getReservationsByGameIdsAction,
  getFacilityMembersSearchAction,
  createAdditionalWaiverAction,
  updateAdditionalWaiverAction,
  deleteAdditionalWaiverAction,
  getAdditionalWaiversAction,
  addEventImageAction,
  getEventPublishConflictsAction,
} from '../../../services/V1/actions';
import {getPublishBlockMessage} from '../../../utils/publishConflicts';
import {openReserveCourtForMatch, deleteScheduleForMatch} from '../../tournaments/scheduleReserve';
import {TextInput} from 'react-native-gesture-handler';
import {
  BackSvg,
  SearchSvg,
  ProgramCalendarSvg,
  PlusSvg,
  TrashSvg,
  EditSvg,
  PeopleSvg,
  CloseSvg,
  ChevronDownSvg,
  GallerySvg,
  CrossSvg,
} from '../../../assets/icons';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import BulkScheduleModal from '../../../components/BulkScheduleModal';
import ScoreModal from '../../tournaments/ScoreModal';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import {getGuestInitials, getGuestAvatarPalette} from '../../checkins/guestUtils';
import InfoSvg from '../../../assets/icons/info.svg';
import {isReservationOnlySport} from '../../../utils/sportRestrictions';
import {mapInstructorSearchResults} from '../../../utils/instructorRole';
import EventVisibilitySection from '../../../components/EventVisibilitySection';
import {useEventVisibilityForm} from '../../../hooks/useEventVisibilityForm';
import {
  appendVisibilityToForm,
  isVisibilityPasswordMissing,
  visibilityPayloadFields,
} from '../../../utils/eventVisibility';
import TournamentRecurrenceSection from '../../tournaments/admin/TournamentRecurrenceSection';
import NeedsReviewBanner from '../../../components/NeedsReviewBanner';
import {
  TournamentRecurrenceValue,
  appendRecurrenceToForm,
  isRecurrenceValid,
  recurrenceFromEvent,
  recurrenceJsonFields,
} from '../../../utils/tournamentRecurrence';
import Rank1Svg from '../../../assets/icons/rank-1.svg';
import Rank2Svg from '../../../assets/icons/rank-2.svg';
import Rank3Svg from '../../../assets/icons/rank-3.svg';

const RANK_MEDALS = [Rank1Svg, Rank2Svg, Rank3Svg];

type RosterPlayer = {
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  gender?: string;
  rating?: string | number;
};

type TeamPlayer = {
  userId: number;
  name: string;
  profileImage?: string | null;
};

// Web LeaguePlayersTab parity: fixed-length `players` array (length ===
// teamSize), null entries render as "Empty Spot".
type NormalizedTeam = {
  id: number;
  name: string;
  players: (TeamPlayer | null)[];
};

type StandingRow = {
  id: number;
  name: string;
  played: number;
  win: number;
  lose: number;
  total: number;
  // Doubles only — each team's players, stacked (avatar + name each) instead
  // of the single joined "Player1 / Player2" row singles use.
  players?: {userId: number; name: string; profileImage?: string | null}[];
};

// Gender + team-size matrix shared across event-create forms (mirrors web event types)
const TYPES = [
  {id: 1, name: "Men's singles", gender: 'M', size: 1},
  {id: 2, name: "Men's doubles", gender: 'M', size: 2},
  {id: 3, name: "Women's singles", gender: 'F', size: 1},
  {id: 4, name: "Women's doubles", gender: 'F', size: 2},
  {id: 5, name: 'Mixed singles', gender: 'A', size: 1},
  {id: 6, name: 'Mixed doubles', gender: 'A', size: 2},
];

const COST_RE = /^\d+(\.\d{0,2})?$/;
const MAX_CAPACITY = 9999;
const TOTAL_STEPS = 4;
const STEP_LABELS = ['Info & Rules', 'Players', 'Schedule', 'Standing'];

// Matches AddEditLadder's RENEWAL_OPTIONS.
const WAIVER_RENEWAL_OPTIONS: DropdownItem<'first_check_in' | 'per_check_in'>[] = [
  {value: 'first_check_in', label: 'First Check-In'},
  {value: 'per_check_in', label: 'Per Check-In'},
];

// Circular "current of total" progress ring shown at the top of each step
// (mirrors the ladder wizard's step badge).
const StepRing = ({current, total}: {current: number; total: number}) => {
  const size = normalize(52);
  const stroke = normalize(3);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, (current + 1) / total);
  return (
    <View style={{width: size, height: size}}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={myColors.neutral90}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={myColors.primary}
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - progress)}
          strokeLinecap="round"
          fill="none"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={ringStyles.center}>
        <Text style={ringStyles.currentTxt}>{current + 1}</Text>
        <Text style={ringStyles.ofTxt}>of {total}</Text>
      </View>
    </View>
  );
};

const ringStyles = StyleSheet.create({
  center: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
    lineHeight: normalize(16),
  },
  ofTxt: {
    fontFamily: font[700],
    fontSize: normalize(9),
    color: myColors.primary,
  },
});


const FloatingInput = ({
  label,
  value,
  onChangeText,
  prefix,
  multiline,
  style,
  ...rest
}: any) => {
  const [focused, setFocused] = useState(false);
  const filled = !!value;
  const floatUp = focused || filled;
  const anim = useRef(new Animated.Value(floatUp ? 1 : 0)).current;
  const inputRef = useRef<any>(null);

  useEffect(() => {
    Animated.timing(anim, {
      toValue: floatUp ? 1 : 0,
      duration: 150,
      useNativeDriver: false,
    }).start();
  }, [floatUp, anim]);

  const labelTop = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [multiline ? normalize(12) : normalize(16), normalize(6)],
  });
  const labelSize = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [normalize(14), normalize(12)],
  });
  const valueMarginTop = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, normalize(14)],
  });

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      style={[floatStyles.box, multiline && floatStyles.boxMultiline, style]}>
      <Animated.Text style={[floatStyles.label, {top: labelTop, fontSize: labelSize}]}>
        {label}
      </Animated.Text>
      <Animated.View style={[floatStyles.valueRow, {marginTop: valueMarginTop}]}>
        {prefix ? <Text style={floatStyles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline={multiline}
          style={[floatStyles.input, multiline && floatStyles.inputMultiline]}
          {...rest}
        />
      </Animated.View>
    </Pressable>
  );
};

const floatStyles = StyleSheet.create({
  box: {
    height: normalize(56),
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
  },
  boxMultiline: {
    height: undefined,
    minHeight: normalize(96),
    justifyContent: 'flex-start',
    paddingTop: normalize(10),
    paddingBottom: normalize(10),
  },
  label: {
    position: 'absolute',
    left: normalize(12),
    fontFamily: font[400],
    color: myColors.neutral60,
    pointerEvents: 'none',
  },
  valueRow: {flexDirection: 'row', alignItems: 'center'},
  prefix: {
    fontFamily: font[500],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginRight: normalize(4),
  },
  input: {
    flex: 1,
    padding: 0,
    fontFamily: font[500],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  inputMultiline: {
    minHeight: normalize(48),
    textAlignVertical: 'top',
  },
});

export default function AddEditLeague() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();

  const {clubInfo, sports, sportsLevel} = useAppSelector(
    state => state.clubReducer,
  );

  // activeId: the existing event object when editing, null when creating
  const activeId = route.params?.activeId ?? null;
  const onDone = route.params?.onDone;

  // League is created as a real backend draft (status "2") the first time
  // Continue is pressed from Info & Rules, so the Players step can operate
  // on a real eventId — every Players-step action then saves immediately.
  const [leagueId, setLeagueId] = useState<number | undefined>(activeId?.id);
  const [leagueStatus, setLeagueStatus] = useState<string>(
    activeId?.status != null ? String(activeId.status) : '2',
  );
  const isPublished = leagueStatus === '1';
  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [imageUri, setImageUri] = useState<string | undefined>(
    activeId?.imageLinks?.files?.[0]?.link,
  );
  const [imageFile, setImageFile] = useState<any>(undefined);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [teams, setTeams] = useState<NormalizedTeam[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsBusy, setTeamsBusy] = useState(false);

  // Schedule step (Step 3) — real games (GET /event/:id/games) + courts.
  const [games, setGames] = useState<any[]>([]);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [gamesUserInfo, setGamesUserInfo] = useState<any[]>([]);
  const [leagueEvent, setLeagueEvent] = useState<any>(null);
  const [courts, setCourts] = useState<any[]>([]);
  const [courtFilter, setCourtFilter] = useState<'all' | number>('all');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'scheduled' | 'unscheduled'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'not_completed'>('all');
  const [openFilter, setOpenFilter] = useState<'court' | 'schedule' | 'status' | null>(null);

  // Standing step (Step 4) — always live-refetched, never cached across visits.
  // Web parity: Team Standing + Individual Standing tabs, both queries fire
  // together on mount; tab switch is local state, no refetch.
  const [standingTab, setStandingTab] = useState<'team' | 'individual'>('team');
  const [teamStandings, setTeamStandings] = useState<StandingRow[]>([]);
  const [playerStandings, setPlayerStandings] = useState<StandingRow[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);

  
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [scoreGame, setScoreGame] = useState<any | null>(null);

  const [step, setStep] = useState(0);
  const [stepMenuVisible, setStepMenuVisible] = useState(false);

  const [name, setName] = useState<string>(activeId?.name ?? '');
  const [cost, setCost] = useState<string>(
    activeId?.cost != null ? String(activeId.cost) : '0',
  );
  const [capacity, setCapacity] = useState<string>(
    activeId?.capacity != null ? String(activeId.capacity) : '',
  );
  const [rules, setRules] = useState<string>(activeId?.description ?? '');
  const [courtSearch, setCourtSearch] = useState('');
  const [courtFieldFocused, setCourtFieldFocused] = useState(false);
  // resources[] items only carry resourceId (join-row), never a display
  // name — name is resolved separately once the full courts list loads.
  const [selectedCourts, setSelectedCourts] = useState<any[]>(
    (activeId?.resources ?? []).map((r: any) => ({
      id: r.resourceId ?? r.id,
    })),
  );
  const [instructorSearch, setInstructorSearch] = useState('');
  const [instructorResults, setInstructorResults] = useState<any[]>([]);
  const [instructorSearching, setInstructorSearching] = useState(false);
  const [selectedInstructors, setSelectedInstructors] = useState<any[]>(
    (activeId?.instructors ?? []).map((i: any) => ({
      id: i.instructorId ?? i.id,
      firstName: i.firstName,
      lastName: i.lastName,
      profileImage: i.profileImage,
    })),
  );
  const [courtConflicts, setCourtConflicts] = useState<any[]>([]);
  const [conflictsExpanded, setConflictsExpanded] = useState(false);
  const hasConflicts = courtConflicts.length > 0;
  const [waiver, setWaiver] = useState<any>(null);

  useEffect(() => {
    if (!activeId?.id) return;
    (async () => {
      try {
        const list = await getAdditionalWaiversAction({clubId: clubInfo?.id});
        const match = (list ?? []).find((w: any) => {
          const type = w.appliedTo?.type ?? w.appliedToType;
          const id = w.appliedTo?.id ?? w.appliedToId;
          return type === 'event' && Number(id) === Number(activeId.id);
        });
        if (match) setWaiver(match);
      } catch (e) {}
    })();
  }, [activeId?.id, clubInfo?.id]);

  const [limitEarlySignup, setLimitEarlySignup] = useState(
    !!activeId?.earlySignupLimitEnabled,
  );
  const [signupDaysBefore, setSignupDaysBefore] = useState<string>(
    activeId?.earlySignupDaysBefore != null ? String(activeId.earlySignupDaysBefore) : '',
  );
  const [signupHoursBefore, setSignupHoursBefore] = useState<string>(
    activeId?.earlySignupHoursBefore != null ? String(activeId.earlySignupHoursBefore) : '',
  );
  const daysBeforeRef = useRef<any>(null);
  const hoursBeforeRef = useRef<any>(null);
  const courtInputRef = useRef<TextInput>(null);
  const [sport, setSport] = useState<string | undefined>(
    activeId ? activeId?.sportId?.toString() : undefined,
  );
  const [type, setType] = useState<string | undefined>(
    activeId
      ? (
          TYPES.find(
            x => x.gender == activeId?.genderCode && x.size == activeId?.teamSize,
          ) ?? TYPES.find(x => x.size == activeId?.teamSize)
        )?.id?.toString()
      : undefined,
  );
  const [levelFrom, setLevelFrom] = useState<string | undefined>(
    activeId ? activeId?.levelMinId?.toString() : undefined,
  );
  const [levelTo, setLevelTo] = useState<string | undefined>(
    activeId ? activeId?.levelMaxId?.toString() : undefined,
  );

  const [startDate, setStartDate] = useState(
    activeId?.startDate ? moment.unix(activeId.startDate).format('YYYY-MM-DD') : '',
  );
  const [endDate, setEndDate] = useState(
    activeId?.endDate ? moment.unix(activeId.endDate).format('YYYY-MM-DD') : '',
  );

  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [recurrence, setRecurrence] = useState<TournamentRecurrenceValue>(() =>
    recurrenceFromEvent(activeId),
  );
  const initialRecurrenceRef = useRef(recurrence);
  const [needsReview, setNeedsReview] = useState<unknown>(activeId?.needsReview);
  const handleRecurrenceChange = useCallback(
    (next: TournamentRecurrenceValue) => {
      setRecurrence(next);
      setErrors(prev => (prev.recurrence ? {...prev, recurrence: false} : prev));
    },
    [],
  );

  const {
    visibility,
    isReady: isVisibilityReady,
    setVisibility,
    membershipTypes,
    isLoadingMembershipTypes,
    enrollmentLinkUrl,
    isGeneratingLink,
    generateLink,
    persistLink,
    hydrate: hydrateVisibility,
  } = useEventVisibilityForm(leagueId, 'league', !!activeId?.id);

  useEffect(() => {
    if (!activeId?.id) return;
    getLeagueAction(activeId.id)
      .then((r: any) => {
        const ev = r?.data?.[0] ?? r?.data ?? r;
        hydrateVisibility(ev);
        if (!ev) return;
        setNeedsReview(ev.needsReview);
        setRecurrence(prev =>
          prev === initialRecurrenceRef.current ? recurrenceFromEvent(ev) : prev,
        );
      })
      .catch(() => {});
  }, [activeId?.id, hydrateVisibility]);

  const sportOptions: DropdownItem<string>[] =
    sports
      ?.filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      ?.filter((x: any) => !isReservationOnlySport(x.id))
      ?.map((x: any) => ({value: x.id.toString(), label: x.name})) ?? [];

  const levelOptions: DropdownItem<string>[] =
    sportsLevel
      ?.filter((x: any) => x.sportId == parseInt(sport || '0', 10))
      ?.map((x: any) => ({value: x.id.toString(), label: x.name})) ?? [];

  const typeOptions: DropdownItem<string>[] = TYPES.map(x => ({
    value: x.id.toString(),
    label: x.name,
  }));

  const selectedType = TYPES.find(x => x.id === parseInt(type || '0', 10));
 
  const isDoublesType = selectedType
    ? selectedType.size === 2
    : Number(activeId?.teamSize ?? leagueEvent?.teamSize ?? 1) === 2;
  const isMixedGender = selectedType?.gender === 'A';
  const [genderBalance, setGenderBalance] = useState<'equal' | 'any'>('equal');

  // Radio row used for the Gender Balance choice (mirrors AddEditLadder).
  const plRadio = (value: 'equal' | 'any', label: string) => (
    <Pressable
      key={value}
      style={styles.plRadioRow}
      onPress={() => setGenderBalance(value)}>
      <View
        style={[
          styles.plRadioOuter,
          genderBalance === value && styles.plRadioOuterActive,
        ]}>
        {genderBalance === value && <View style={styles.plRadioInner} />}
      </View>
      <Text style={styles.plRadioLabel}>{label}</Text>
    </Pressable>
  );

  const showApiError = (e: any) => {
    const serverMsg =
      e?.response?.data?.message ||
      e?.response?.data?.errors?.error ||
      (e?.response?.data?.errors && JSON.stringify(e.response.data.errors)) ||
      e?.message;
    Toast.show({
      type: 'error',
      text2: serverMsg || t('error_occurred') || 'An error occurred',
    });
  };

  
  const buildPayload = (status: 1 | 2) => {
    const startStr = `${startDate} 00:00`;
    const endStr = `${endDate} 23:59`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endUnix = moment(endStr, 'YYYY-MM-DD HH:mm').unix();
    return {
      name: name.trim(),
      description: rules,
      private: 0,
      cost,
      capacity: parseInt(capacity, 10) || 0,
      sportId: parseInt(sport || '0', 10),
      teamSize: selectedType?.size ?? 1,
      genderCode: selectedType?.gender ?? 'A',
      levelMinId: parseInt(levelFrom || '0', 10),
      levelMaxId: parseInt(levelTo || '0', 10),
      startDate: startUnix,
      startDateString: startStr,
      endDate: endUnix,
      endDateString: endStr,
      leagueType: 'league',
      genderBalance,
      resourceIds: selectedCourts.map(c => c.id),
      instructorIds: selectedInstructors.map(i => i.id),
      status: String(status),
      earlySignupLimitEnabled: limitEarlySignup,
      earlySignupDaysBefore: signupDaysBefore !== '' ? parseInt(signupDaysBefore, 10) : null,
      earlySignupHoursBefore: signupHoursBefore !== '' ? parseInt(signupHoursBefore, 10) : null,
      ...(isVisibilityReady ? visibilityPayloadFields(visibility) : {}),
      ...recurrenceJsonFields(recurrence, startDate, endDate),
    };
  };

  // Only needed for the very first POST /event (before a leagueId exists).
  const buildFormData = (base: any) => {
    const form = new FormData();
    form.append('name', base.name);
    form.append('eventCategoryId', 6);
    form.append('leagueType', 'league');
    form.append('private', 0);
    form.append('status', base.status);
    form.append('cost', base.cost);
    form.append('capacity', base.capacity);
    form.append('sportId', base.sportId);
    form.append('levelMinId', base.levelMinId);
    form.append('levelMaxId', base.levelMaxId);
    form.append('teamSize', base.teamSize);
    form.append('genderCode', base.genderCode);
    form.append('startDate', base.startDate);
    form.append('startDateString', base.startDateString);
    form.append('endDate', base.endDate);
    form.append('endDateString', base.endDateString);
    form.append('genderBalance', base.genderBalance);
    (base.resourceIds ?? []).forEach((id: number) => form.append('resourceIds[]', id));
    (base.instructorIds ?? []).forEach((id: number) => form.append('instructorIds[]', id));
    form.append('facilityId', clubInfo?.id || '');
    if (base.description) form.append('description', base.description);
    form.append('earlySignupLimitEnabled', base.earlySignupLimitEnabled ? 1 : 0);
    if (base.earlySignupDaysBefore != null) form.append('earlySignupDaysBefore', base.earlySignupDaysBefore);
    if (base.earlySignupHoursBefore != null) form.append('earlySignupHoursBefore', base.earlySignupHoursBefore);
    if (imageFile) form.append('files', imageFile);
    appendVisibilityToForm(form, visibility);
    appendRecurrenceToForm(form, recurrence, startDate, endDate);
    return form;
  };

  const pickingImageRef = useRef(false);
  const pickImage = () => {
    if (pickingImageRef.current) return;
    pickingImageRef.current = true;
    ImagePicker.clean()
      .catch(() => {})
      .then(() =>
        ImagePicker.openPicker({
          width: 1200,
          height: 800,
          cropping: true,
          freeStyleCropEnabled: true,
        }),
      )
      .then((image: any) => {
        if (!image?.path) return;
        setImageUri(image.path);
        setImageFile({
          uri: image.path,
          type: image.mime || 'image/jpeg',
          name: image.filename || 'league.jpg',
        });
      })
      .catch(() => {})
      .finally(() => {
        pickingImageRef.current = false;
      });
  };

  // Creates the league as a draft the first time Continue leaves Info &
  // Rules (so Players-step add/remove/team calls have a real eventId).
  // No-op afterwards (edit mode already has activeId.id).
  // Matches AddEditLadder.tsx's persistWaiver — one waiver per league, tied
  // via appliedToType:"event" + appliedToId:<leagueId>.
  const persistWaiver = async (id: number) => {
    if (!waiver) return;
    const data = {
      name: waiver.name,
      content: waiver.content,
      memberWaiverRule: waiver.memberWaiverRule,
      guestWaiverRule: waiver.guestWaiverRule,
      appliedToType: 'event' as const,
      appliedToId: id,
    };
    try {
      if (waiver.id) {
        await updateAdditionalWaiverAction({
          clubId: clubInfo?.id,
          waiverId: waiver.id,
          data,
        });
      } else {
        const res: any = await createAdditionalWaiverAction({
          clubId: clubInfo?.id,
          data,
        });
        const newWaiverId = res?.id ?? res?.data?.id;
        if (newWaiverId) setWaiver((w: any) => ({...w, id: newWaiverId}));
      }
    } catch (e) {}
  };

  const removeWaiver = async () => {
    try {
      let waiverId = waiver?.id;
      const eventId = leagueId ?? activeId?.id;
      if (!waiverId && eventId) {
        const list = await getAdditionalWaiversAction({clubId: clubInfo?.id});
        waiverId = (list ?? []).find((w: any) => {
          const type = w.appliedTo?.type ?? w.appliedToType;
          const id = w.appliedTo?.id ?? w.appliedToId;
          return type === 'event' && Number(id) === Number(eventId);
        })?.id;
      }
      if (waiverId) {
        await deleteAdditionalWaiverAction({
          clubId: clubInfo?.id,
          waiverId,
        });
      }
    } catch (e) {}
    setWaiver(null);
  };

  const ensureLeagueId = async (): Promise<number | undefined> => {
    if (leagueId) return leagueId;
    setIsCreatingDraft(true);
    try {
      const base = buildPayload(2);
      const res: any = await addEventAction({
        clubId: clubInfo?.id || 0,
        data: buildFormData(base),
      });
      const newId =
        res?.data?.id ??
        res?.data?.data?.[0]?.id ??
        (Array.isArray(res?.data) ? res.data[0]?.id : undefined) ??
        res?.data?.eventId;
      if (!newId) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        return undefined;
      }
      setLeagueId(newId);
      setImageFile(undefined);
      await persistWaiver(newId);
      await persistLink(newId);
      return newId;
    } catch (e: any) {
      showApiError(e);
      return undefined;
    } finally {
      setIsCreatingDraft(false);
    }
  };

  // Persists the current form state for the step being left. Creates the
  // league on first save, otherwise PUTs the full payload — preserves
  // current published/draft status rather than forcing draft.
  const persistStep = async (): Promise<boolean> => {
    if (!leagueId) {
      const id = await ensureLeagueId();
      return !!id;
    }
    setIsCreatingDraft(true);
    try {
      const payload = buildPayload(isPublished ? 1 : 2);
      const res = await editEventAction({
        clubId: clubInfo?.id || 0,
        eventId: leagueId,
        data: payload,
      });
      if (!res) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        return false;
      }
      if (imageFile) {
        await addEventImageAction(leagueId, imageFile);
        setImageFile(undefined);
      }
      await persistWaiver(leagueId);
      await persistLink(leagueId);
      return true;
    } catch (e: any) {
      showApiError(e);
      return false;
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const loadRoster = useCallback(async () => {
    if (!leagueId) return;
    setRosterLoading(true);
    try {
      const res: any = await getLeagueAction(leagueId);
      const ev = res?.data?.[0] ?? res?.data ?? res;
      const userEvents = ev?.userEvents ?? [];
      const info = res?.config?.userInfo ?? ev?.config?.userInfo ?? [];
      const infoMap: Record<number, any> = {};
      info.forEach((u: any) => (infoMap[u.id] = u));
      setRoster(
        userEvents.map((ue: any) => {
          const u = infoMap[ue.userId] ?? {};
          return {
            userId: ue.userId,
            firstName: u.firstName ?? ue.firstName,
            lastName: u.lastName,
            profileImage: u.profileImage ?? ue.profileImage,
            gender: u.gender?.code ?? u.genderCode,
            rating: u.ntrpRating ?? u.level ?? u.skillLevel,
          };
        }),
      );
    } catch {
      // keep whatever roster we already had on a failed refresh
    } finally {
      setRosterLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    if (step === 1 || step === 2) loadRoster();
  }, [step, loadRoster]);

  // Web LeaguePlayersTab parity: teams are fetched independently of the
  // roster (GET /event/:id/teams), always fresh on step entry.
  const loadTeams = useCallback(async () => {
    if (!leagueId) return;
    const teamSize = selectedType?.size ?? 2;
    setTeamsLoading(true);
    try {
      const res: any = await getLeagueTeamsAction(leagueId);
      const rawTeams: any[] = res?.data ?? [];
      const infoMap: Record<number, any> = {};
      (res?.config?.userInfo ?? []).forEach((u: any) => (infoMap[u.id] = u));
      setTeams(
        rawTeams.map((rt: any, i: number) => {
          const rosterEntries: any[] = rt.userTeams ?? rt.users ?? rt.userEvents ?? [];
          const players: (TeamPlayer | null)[] = Array(teamSize).fill(null);
          const overflow: TeamPlayer[] = [];
          rosterEntries.forEach((re: any) => {
            const uid = re.userId ?? re.id;
            const info = infoMap[uid] ?? re;
            const player: TeamPlayer = {
              userId: uid,
              name: `${info.firstName ?? ''} ${info.lastName ?? ''}`.trim() || 'Unknown',
              profileImage: info.profileImage ?? null,
            };
            const slot = re.rosterSlot != null ? re.rosterSlot - 1 : -1;
            if (slot >= 0 && slot < teamSize && !players[slot]) players[slot] = player;
            else overflow.push(player);
          });
          let oi = 0;
          for (let s = 0; s < teamSize; s++) {
            if (!players[s] && overflow[oi]) players[s] = overflow[oi++];
          }
          return {id: rt.id, name: rt.name || `${t('team') || 'Team'} ${i + 1}`, players};
        }),
      );
    } catch {
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  }, [leagueId, selectedType?.size, t]);

  useEffect(() => {
    if ((step === 1 || step === 2) && isDoublesType) loadTeams();
  }, [step, isDoublesType, loadTeams]);

  
  const scheduleGeneratedRef = useRef(false);
  const loadGames = useCallback(async () => {
    if (!leagueId) return;
    setGamesLoading(true);
    try {
      // Needed for ScoreModal's best-of-N / tiebreaker config (maxSet,
      // finalSetTiebreaker, tiebreakerType, nonPointTiebreaker).
      getLeagueAction(leagueId).then((r: any) => {
        setLeagueEvent(r?.data?.[0] ?? r?.data ?? null);
      });
      let res: any = await getLeagueEventsAction(leagueId, 1);
      if ((res?.data ?? []).length === 0 && !scheduleGeneratedRef.current) {
        scheduleGeneratedRef.current = true;
        // Web parity: singles leagues need 1-player "teams" auto-assigned
        // before the schedule can be generated; doubles already has teams.
        if (!isDoublesType) {
          await autoAssignLeagueTeamsAction(leagueId);
        }
        await generateLeagueScheduleAction(leagueId);
        res = await getLeagueEventsAction(leagueId, 1);
      }
      setGames(res?.data ?? []);
      setGamesUserInfo(res?.config?.userInfo ?? []);
    } catch {
      setGames([]);
    } finally {
      setGamesLoading(false);
    }
  }, [leagueId, isDoublesType]);

  useEffect(() => {
    if (step === 2) loadGames();
  }, [step, loadGames]);

  // Same active-courts source the tournament schedule/reserve flow uses.
  const loadCourts = useCallback(async () => {
    try {
      const res: any = await getResourcesCourtsAction({clubId: clubInfo?.id || 0});
      setCourts((res?.data ?? []).filter((c: any) => Number(c.status) === 1));
    } catch {
      setCourts([]);
    }
  }, [clubInfo?.id]);

  useEffect(() => {
    if (step === 0 || step === 2) loadCourts();
  }, [step, loadCourts]);

  // resources[] items never carry a display name, image, or availabilities
  // (confirmed: web always resolves these via a separate courts lookup by
  // resourceId) — backfill the full court record once the courts list loads.
  useEffect(() => {
    if (!courts.length) return;
    setSelectedCourts(prev => {
      if (prev.every(c => c.name)) return prev;
      return prev.map(c => {
        if (c.name) return c;
        const match = courts.find(ct => String(ct.id) === String(c.id));
        return match ? {...c, ...match} : c;
      });
    });
  }, [courts]);

  const checkCourtConflicts = useCallback(async () => {
    if (!clubInfo?.id || !startDate || !endDate || selectedCourts.length === 0) {
      setCourtConflicts([]);
      return;
    }
    try {
      const res: any = await getBulkScheduleConflictsAction({
        facilityId: clubInfo.id,
        startDate,
        endDate,
      });
      const allItems: any[] = res?.data ?? (Array.isArray(res) ? res : []) ?? [];
      const courtIds = selectedCourts.map(c => String(c.id));

      let ownReservationIds: (number | string)[] = [];
      if (leagueId) {
        const gamesRes: any = await getLeagueEventsAction(leagueId, 1);
        const gameIds = (gamesRes?.data ?? [])
          .map((g: any) => g.id)
          .filter(Boolean);
        if (gameIds.length) {
          const ownReservations = await getReservationsByGameIdsAction(gameIds);
          ownReservationIds = (ownReservations ?? []).map((r: any) => r.id);
        }
      }

      const filtered = allItems.filter(
        (r: any) =>
          r.resourceId != null &&
          courtIds.includes(String(r.resourceId)) &&
          !ownReservationIds.includes(r.id),
      );
      setCourtConflicts(filtered);
    } catch {
      setCourtConflicts([]);
    }
  }, [clubInfo?.id, startDate, endDate, selectedCourts, leagueId]);

  useEffect(() => {
    if (step === 0) checkCourtConflicts();
  }, [step, checkCourtConflicts]);

  // Same instructor search/filter pattern as AddProgram.tsx / TournamentInfoFields.tsx.
  useEffect(() => {
    if (!instructorSearch.trim()) {
      setInstructorResults([]);
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(async () => {
      setInstructorSearching(true);
      try {
        const res: any = await getFacilityMembersSearchAction({
          clubId: clubInfo?.id || 0,
          query: instructorSearch.trim(),
          signal: controller.signal,
        });
        setInstructorResults(mapInstructorSearchResults(res));
      } catch {
        setInstructorResults([]);
      } finally {
        setInstructorSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [instructorSearch, clubInfo?.id]);

  const addInstructor = (ins: any) => {
    if (selectedInstructors.some(s => s.id === ins.id)) return;
    setSelectedInstructors(prev => [...prev, ins]);
    setInstructorSearch('');
    setInstructorResults([]);
  };

  const removeInstructor = (id: number) =>
    setSelectedInstructors(prev => prev.filter(s => s.id !== id));

  // Web parity: standings query has cacheTime/staleTime 0 and the tab fully
  // remounts on navigation — always fetch fresh on every Standing-step entry.
  // wins desc → total points desc → losses asc; rank = sorted index.
  const sortStandings = (rows: StandingRow[]) =>
    [...rows].sort((a, b) => b.win - a.win || b.total - a.total || a.lose - b.lose);

  const mapStandingRows = (res: any, isTeam: boolean): StandingRow[] => {
    const rows: any[] = res?.data ?? [];
    const infoMap: Record<number, any> = {};
    (res?.config?.userInfo ?? []).forEach((u: any) => (infoMap[u.id] = u));

    return rows.map((row: any) => {
      const played = row.played ?? row.stats?.totalGames ?? 0;
      const win = row.wins ?? row.stats?.totalWins ?? 0;
      const lose = row.losses ?? row.stats?.totalLosses ?? 0;
      const total = row.totalPoints ?? row.stats?.totalScore ?? row.stats?.totalPoints ?? 0;

      if (isTeam) {
        const users = row.users ?? row.team?.users ?? [];
        const players = users.map((u: any) => {
          const uid = u.userId ?? u.id;
          const info = infoMap[uid] ?? u;
          return {
            userId: uid,
            name: `${info.firstName ?? ''} ${info.lastName ?? ''}`.trim() || 'Unknown',
            profileImage: info.profileImage ?? null,
          };
        });
        const name = players.map((p: any) => p.name).join(' / ') || `#${row.teamId ?? row.id}`;
        return {id: row.teamId ?? row.id, name, played, win, lose, total, players};
      }
      const u = infoMap[row.userId ?? row.id] ?? {};
      const name =
        `${u.firstName ?? row.firstName ?? ''} ${u.lastName ?? row.lastName ?? ''}`.trim() ||
        `#${row.userId ?? row.id}`;
      return {id: row.userId ?? row.id, name, played, win, lose, total};
    });
  };

  const loadStandings = useCallback(async () => {
    if (!leagueId) return;
    setStandingsLoading(true);
    try {
      if (isDoublesType) {
        const [teamRes, playerRes]: any[] = await Promise.all([
          getLeagueTeamsScoreboardAction(leagueId),
          getLeaguePlayersScoreboardAction(leagueId),
        ]);
        setTeamStandings(sortStandings(mapStandingRows(teamRes, true)));
        setPlayerStandings(sortStandings(mapStandingRows(playerRes, false)));
      } else {
        const playerRes: any = await getLeaguePlayersScoreboardAction(leagueId);
        setTeamStandings([]);
        setPlayerStandings(sortStandings(mapStandingRows(playerRes, false)));
      }
    } catch {
      setTeamStandings([]);
      setPlayerStandings([]);
    } finally {
      setStandingsLoading(false);
    }
  }, [leagueId, isDoublesType]);

  useEffect(() => {
    if (step === 3) {
      setStandingTab(isDoublesType ? 'team' : 'individual');
      loadStandings();
    }
  }, [step, loadStandings, isDoublesType]);

  // ceil(capacity / teamSize), min 2 — matches web targetTeamCount.
  const targetTeamCount = useMemo(() => {
    const teamSize = Math.max(selectedType?.size ?? 2, 1);
    const cap = parseInt(capacity, 10) || 0;
    const target = cap > 0 ? cap : roster.length;
    return Math.max(2, Math.ceil(target / teamSize));
  }, [capacity, roster.length, selectedType?.size]);

  
  const canGenerateTeams = teams.length !== targetTeamCount;

  const assignedPlayerIds = useMemo(
    () => new Set(teams.flatMap(tm => tm.players.filter(Boolean).map(p => (p as TeamPlayer).userId))),
    [teams],
  );
  const unassignedPlayers = useMemo(
    () => roster.filter(p => !assignedPlayerIds.has(p.userId)),
    [roster, assignedPlayerIds],
  );


  const handleGenerateTeams = async () => {
    if (!leagueId) return;
    setTeamsBusy(true);
    try {
      if (teams.length > 0) {
        await Promise.all(teams.map(tm => delTeamFromLeagueAction(tm.id)));
      }
      const res = await generateLeagueTeamsAction(leagueId, {numberOfTeams: targetTeamCount});
      if (res) {
        Toast.show({type: 'success', text2: t('teams_generated') || 'Teams generated successfully.'});
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to generate teams'});
      }
    } catch (e: any) {
      showApiError(e);
    } finally {
      await loadTeams();
      setTeamsBusy(false);
    }
  };

 
  const handleAutoAssign = async () => {
    const teamsWithSlots = teams
      .map(tm => ({
        team: tm,
        emptySlots: tm.players.map((p, i) => (p ? -1 : i)).filter(i => i >= 0),
      }))
      .filter(tm => tm.emptySlots.length > 0);

    if (teamsWithSlots.length === 0) {
      Toast.show({type: 'info', text2: t('all_teams_full') || 'All teams are already full.'});
      return;
    }
    if (unassignedPlayers.length === 0) {
      Toast.show({type: 'info', text2: t('no_unassigned_players') || 'No unassigned players available.'});
      return;
    }

    const available = [...unassignedPlayers];
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }

    setTeamsBusy(true);
    try {
      let cursor = 0;
      outer: for (const {team: tm, emptySlots} of teamsWithSlots) {
        for (const slot of emptySlots) {
          if (cursor >= available.length) break outer;
          await addUserToTeamAction(tm.id, available[cursor].userId, slot + 1);
          cursor++;
        }
      }
      Toast.show({type: 'success', text2: t('players_auto_assigned') || 'Players auto-assigned to teams.'});
    } catch (e: any) {
      showApiError(e);
    } finally {
      await loadTeams();
      setTeamsBusy(false);
    }
  };

  const handleRemovePlayerFromTeam = async (teamId: number, userId: number) => {
    setTeamsBusy(true);
    try {
      await delUserFromTeamAction(teamId, userId);
      await loadTeams();
    } catch (e: any) {
      showApiError(e);
    } finally {
      setTeamsBusy(false);
    }
  };

  const handleDeleteTeam = async (teamId: number) => {
    setTeamsBusy(true);
    try {
      await delTeamFromLeagueAction(teamId);
      await loadTeams();
    } catch (e: any) {
      showApiError(e);
    } finally {
      setTeamsBusy(false);
    }
  };

  const syncCapacity = async () => {
    if (!leagueId) return;
    const payload = buildPayload(isPublished ? 1 : 2);
    try {
      const res = await editEventAction({
        clubId: clubInfo?.id || 0,
        eventId: leagueId,
        data: payload,
      });
      if (!res) {
        Toast.show({
          type: 'error',
          text2:
            t('capacity_sync_failed') ||
            'Could not save capacity — add player may be rejected.',
        });
      }
    } catch (e: any) {
      showApiError(e);
    }
  };

 
  const openManagePlayers = async (genderFilter?: 'M' | 'F') => {
    if (!leagueId) return;
    await syncCapacity();
    navigation.navigate('ManageLeaguePlayers', {
      eventId: leagueId,
      capacity: parseInt(capacity, 10) || 0,
      eventGenderCode: selectedType?.gender ?? 'A',
      teamSize: selectedType?.size ?? 1,
      genderFilter,
      disableGenderGate: true,
      eventName: name,
      onDone: () => {
        loadRoster();
        if (isDoublesType) loadTeams();
      },
    });
  };

  const femalePlayers = roster.filter(p => p.gender === 'F');
  const malePlayers = roster.filter(p => p.gender === 'M');

  const plFullName = (p: RosterPlayer) =>
    `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || `#${p.userId}`;

  // Real photo when present, otherwise an initials avatar (mirrors the
  // guest check-in initials pattern — web shows colored initials too).
  const plAvatarNode = (p: RosterPlayer, size = 28) => {
    const dim = normalize(size);
    if (p.profileImage) {
      return (
        <FastImage
          source={{uri: p.profileImage}}
          style={{width: dim, height: dim, borderRadius: dim / 2}}
        />
      );
    }
    const palette = getGuestAvatarPalette(p.firstName);
    return (
      <View
        style={[
          styles.plInitialsAvatar,
          {width: dim, height: dim, borderRadius: dim / 2, backgroundColor: palette.bg},
        ]}>
        <Text style={[styles.plInitialsTxt, {color: palette.text, fontSize: dim * 0.4}]}>
          {getGuestInitials(p.firstName, p.lastName)}
        </Text>
      </View>
    );
  };

  const crDivider = () => <View style={styles.crDivider} />;


  const plTableRow = (p: RosterPlayer, i: number) => (
    <View key={p.userId} style={styles.plTableRow}>
      <View style={styles.plTableRankBadge}>
        <Text style={styles.plTableRankTxt}>{i + 1}</Text>
      </View>
      {plAvatarNode(p, 32)}
      <Text style={styles.plTableName} numberOfLines={1}>
        {plFullName(p)}
      </Text>
    </View>
  );

  const plPlayerTable = (players: RosterPlayer[]) => (
    <>
      <View style={styles.plTableHeaderRow}>
        <Text style={[styles.plTableHeaderTxt, styles.plTableHashCol]}>#</Text>
        <Text style={styles.plTableHeaderTxt}>{t('player') || 'Player'}</Text>
      </View>
      {players.map((p, i) => plTableRow(p, i))}
    </>
  );

  const plGenderDivider = () =>
    femalePlayers.length > 0 && malePlayers.length > 0 ? crDivider() : null;

  const plGroupCard = (label: string, players: any[], genderFilter?: 'M' | 'F') => (
    <View key={label} style={styles.plGroupCard}>
      <View style={styles.plGroupCountBadge}>
        <Text style={styles.plGroupCountTxt}>{players.length}</Text>
      </View>
      {genderFilter ? (
        <View style={styles.plGroupChip}>
          <Text style={styles.plGroupChipTxt}>{label}</Text>
        </View>
      ) : null}
      <Text style={styles.plGroupLabel}>
        {genderFilter ? t('players_label') || 'Players:' : label}
      </Text>
      <View style={styles.plRight}>
        <View style={styles.plAvatarStack}>
          {players.slice(0, 4).map((p, i) => (
            <View key={p.userId} style={[styles.plAvatar, i > 0 && {marginLeft: -normalize(8)}]}>
              {plAvatarNode(p, 28)}
            </View>
          ))}
          {players.length > 4 ? (
            <Text style={styles.plOverflowTxt}>+{players.length - 4}</Text>
          ) : null}
        </View>
        <Pressable
          style={styles.plEditBtn}
          hitSlop={8}
          onPress={() => openManagePlayers(genderFilter)}>
          {players.length === 0 ? (
            <PlusSvg width={normalize(16)} height={normalize(16)} />
          ) : (
            <EditSvg width={normalize(16)} height={normalize(16)} />
          )}
        </Pressable>
      </View>
    </View>
  );

  const setError = (key: string, v: boolean) =>
    setErrors(prev => ({...prev, [key]: v}));

  const validateInfo = (): boolean => {
    const next: Record<string, boolean> = {};
    if (!name.trim()) next.name = true;
    if (!sport) next.sport = true;
    if (!type) next.type = true;
    if (!levelFrom) next.levelFrom = true;
    if (!levelTo) next.levelTo = true;
    if (!cost || !COST_RE.test(cost)) next.cost = true;
    if (!startDate) next.startDate = true;
    if (!endDate) next.endDate = true;
    if (startDate && endDate && moment(endDate).isBefore(moment(startDate), 'day'))
      next.endDate = true;
    if (isVisibilityPasswordMissing(visibility)) next.enrollmentLinkPassword = true;
    if (!isRecurrenceValid(recurrence, startDate, endDate)) next.recurrence = true;

    if (Object.keys(next).length) {
      setErrors(next);
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return false;
    }
    return true;
  };

  const finish = () => {
    onDone?.();
    navigation.goBack();
  };

  const hasPublishConflicts = async (id: number): Promise<boolean> => {
    setIsCreatingDraft(true);
    try {
      const blockMessage = getPublishBlockMessage(
        await getEventPublishConflictsAction(id),
      );
      if (!blockMessage) return false;
      Toast.show({type: 'error', text2: blockMessage});
      return true;
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const handleContinue = async () => {
    if (step === 0 && !validateInfo()) return;
    if (step < TOTAL_STEPS - 1) {
      if (!leagueId) {
        // Only blocking case — later steps need a real eventId to work at all.
        const id = await ensureLeagueId();
        if (!id) return;
        await persistWaiver(id);
        if (step === 0 && (await hasPublishConflicts(id))) return;
        setStep(step + 1);
        return;
      }
      if (step === 0 && !isPublished) {
        if (!(await persistStep())) return;
        if (await hasPublishConflicts(leagueId)) return;
        setStep(step + 1);
        return;
      }
      // League already exists — save best-effort and never block navigation
      // on this PUT (persistStep still surfaces its own error toast).
      persistStep();
      setStep(step + 1);
      return;
    }
    finish();
  };

  const handleDraft = async () => {
    if (step === 0 && !validateInfo()) return;
    setIsSubmitting(true);
    try {
      let id = leagueId;
      if (!id) {
        id = await ensureLeagueId();
        if (!id) return;
      } else {
        const payload = buildPayload(2);
        const res = await editEventAction({
          clubId: clubInfo?.id || 0,
          eventId: id,
          data: payload,
        });
        if (!res) {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
          return;
        }
        if (imageFile) {
          await addEventImageAction(id, imageFile);
          setImageFile(undefined);
        }
        await persistWaiver(id);
      }
      await persistWaiver(id);
      await persistLink(id);
      Toast.show({type: 'success', text2: t('draft_saved') || 'Draft saved'});
      finish();
    } catch (e: any) {
      showApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (step === 0) {
      if (!validateInfo()) return;
    } else if (!startDate || !endDate) {
      setErrors(prev => ({...prev, startDate: !startDate, endDate: !endDate}));
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      setStep(0);
      return;
    }
    if (hasConflicts) {
      Toast.show({
        type: 'error',
        text2: t('court_conflict_error') || 'Resolve court booking conflicts before publishing',
      });
      return;
    }
    setIsSubmitting(true);
    try {
      let id = leagueId;
      if (id && !isPublished) {
        const blockMessage = getPublishBlockMessage(
          await getEventPublishConflictsAction(id),
        );
        if (blockMessage) {
          Toast.show({type: 'error', text2: blockMessage});
          return;
        }
      }
      const payload = buildPayload(1);
      if (!id) {
        const res: any = await addEventAction({
          clubId: clubInfo?.id || 0,
          data: buildFormData(payload),
        });
        id = res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
        if (!id) {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
          return;
        }
        setLeagueId(id);
        setImageFile(undefined);
      } else {
        const res = await editEventAction({
          clubId: clubInfo?.id || 0,
          eventId: id,
          data: payload,
        });
        if (!res) {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
          return;
        }
        if (imageFile) {
          await addEventImageAction(id, imageFile);
          setImageFile(undefined);
        }
      }
      await persistWaiver(id);
      await persistLink(id);
      setLeagueStatus('1');
      Toast.show({type: 'success', text2: t('league_published') || 'League published'});
      finish();
    } catch (e: any) {
      showApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

 
  // Web parity: status is derived, never stored — completed once both sides
  // have a set score, scheduled once a court/time exists, else unscheduled.
  const matchStatus = (g: any): 'unscheduled' | 'scheduled' | 'completed' => {
    const s1 = g?.teams?.[0]?.scores?.[0]?.setData;
    const s2 = g?.teams?.[1]?.scores?.[0]?.setData;
    if (s1?.length && s2?.length) return 'completed';
    if (g?.startDate) return 'scheduled';
    return 'unscheduled';
  };

  const gamesUserInfoMap = useMemo(() => {
    const map: Record<number, any> = {};
    gamesUserInfo.forEach((u: any) => (map[u.id] = u));
    return map;
  }, [gamesUserInfo]);

  const gameSideUsers = (team: any) =>
    (team?.users ?? []).map((u: any) => gamesUserInfoMap[u.id ?? u.userId] ?? u);

  const gameSideName = (team: any) => {
    const names = gameSideUsers(team).map(
      (u: any) => `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || `#${u.id ?? u.userId}`,
    );
    return names.join(' / ') || t('tbd') || 'TBD';
  };

  const gameSideAvatar = (team: any) => {
    const u = gameSideUsers(team)[0];
    if (u?.profileImage) {
      return (
        <FastImage
          source={{uri: u.profileImage}}
          style={{width: normalize(36), height: normalize(36), borderRadius: normalize(18)}}
        />
      );
    }
    return <ProfilePlaceholder width={normalize(36)} height={normalize(36)} />;
  };

  // Pure client-side filtering against the already-fetched games list — web
  // parity (no fresh GET per filter change), filters ANDed together.
  const filteredGames = useMemo(() => {
    return games.filter((g: any) => {
      if (courtFilter !== 'all' && g?.resourceId !== courtFilter) return false;
      const st = matchStatus(g);
      if (scheduleFilter === 'scheduled' && st === 'unscheduled') return false;
      if (scheduleFilter === 'unscheduled' && st !== 'unscheduled') return false;
      if (statusFilter === 'completed' && st !== 'completed') return false;
      if (statusFilter === 'not_completed' && st === 'completed') return false;
      return true;
    });
  }, [games, courtFilter, scheduleFilter, statusFilter]);

  // Web parity: Round → then sub-grouped by date, "Unscheduled" bucket first.
  // "Round N" is static positional text (1st group = Round 1, 2nd = Round 2…),
  // not the raw backend round value — only used to group games together.
  const roundsGrouped = useMemo(() => {
    const roundMap = new Map<string, any[]>();
    filteredGames.forEach((g: any) => {
      const rawKey = g.roundName ?? (g.round != null ? String(g.round) : 'round');
      if (!roundMap.has(rawKey)) roundMap.set(rawKey, []);
      roundMap.get(rawKey)!.push(g);
    });
    const sortedGroups = Array.from(roundMap.entries()).sort(([, gamesA], [, gamesB]) => {
      const a = gamesA[0]?.round ?? 0;
      const b = gamesB[0]?.round ?? 0;
      return a - b;
    });
    return sortedGroups.map(([, roundGames], idx) => {
      const roundKey = `${t('round') || 'Round'} ${idx + 1}`;
      const dateMap = new Map<string, any[]>();
      roundGames.forEach((g: any) => {
        const dateKey = g.startDate
          ? moment.unix(g.startDate).format('YYYY-MM-DD')
          : t('unscheduled') || 'Unscheduled';
        if (!dateMap.has(dateKey)) dateMap.set(dateKey, []);
        dateMap.get(dateKey)!.push(g);
      });
      const unscheduledLabel = t('unscheduled') || 'Unscheduled';
      const dateGroups = Array.from(dateMap.entries()).sort(([a], [b]) => {
        if (a === unscheduledLabel) return -1;
        if (b === unscheduledLabel) return 1;
        return a.localeCompare(b);
      });
      return [roundKey, dateGroups] as [string, [string, any[]][]];
    });
  }, [filteredGames, t]);

  const courtFilterLabel =
    courtFilter === 'all'
      ? t('all') || 'All'
      : courts.find(c => c.id === courtFilter)?.name ?? (t('all') || 'All');
  const scheduleFilterLabel =
    {all: t('all') || 'All', scheduled: t('scheduled') || 'Scheduled', unscheduled: t('unscheduled') || 'Unscheduled'}[
      scheduleFilter
    ];
  const statusFilterLabel =
    {all: t('all') || 'All', completed: t('completed') || 'Completed', not_completed: t('pending') || 'Pending'}[
      statusFilter
    ];

  const handleScheduleGame = (game: any) => {
    if (!clubInfo?.id) return;
    openReserveCourtForMatch({
      navigation,
      match: game,
      userInfo: gamesUserInfo,
      clubId: clubInfo.id,
      onDone: loadGames,
      allowedResourceIds: selectedCourts.map(c => c.id),
    });
  };

  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<any | null>(null);
  const [isDeletingSchedule, setIsDeletingSchedule] = useState(false);

  const handleDeleteSchedule = (game: any) => setDeleteScheduleTarget(game);

  const confirmDeleteSchedule = async () => {
    if (!deleteScheduleTarget) return;
    setIsDeletingSchedule(true);
    try {
      await deleteScheduleForMatch({match: deleteScheduleTarget, clubId: clubInfo?.id, onDone: loadGames});
    } finally {
      setIsDeletingSchedule(false);
      setDeleteScheduleTarget(null);
    }
  };

  const openScoreModal = (game: any) => setScoreGame(game);

  // ScoreModal expects startDate/endDate in ms (tournament match convention);
  // league games store them in unix seconds like the rest of this screen.
  const scoreModalMatch = scoreGame
    ? {
        ...scoreGame,
        startDate: scoreGame.startDate ? scoreGame.startDate * 1000 : undefined,
        endDate: scoreGame.endDate ? scoreGame.endDate * 1000 : undefined,
      }
    : null;

  const eligibleBulkMatches = useMemo(
    () =>
      games.filter(
        (g: any) =>
          matchStatus(g) === 'unscheduled' &&
          (g.teams?.[0]?.users?.length ?? 0) > 0 &&
          (g.teams?.[1]?.users?.length ?? 0) > 0,
      ),
    [games],
  );

  const openBulkModal = () => setBulkModalOpen(true);

  const filterBox = (
    key: 'court' | 'schedule' | 'status',
    label: string,
    valueLabel: string,
    options: {value: any; label: string}[],
    onSelect: (v: any) => void,
  ) => (
    <View>
      <Pressable
        style={styles.filterBox}
        onPress={() => setOpenFilter(openFilter === key ? null : key)}>
        <View style={styles.filterBoxTextWrap}>
          <Text style={styles.filterBoxLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.filterBoxValue} numberOfLines={1}>
            {valueLabel}
          </Text>
        </View>
        <ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
      </Pressable>
      {openFilter === key && (
        <View style={styles.filterOptionsPanel}>
          {options.map(opt => (
            <Pressable
              key={String(opt.value)}
              style={styles.filterOptionRow}
              onPress={() => {
                onSelect(opt.value);
                setOpenFilter(null);
              }}>
              <Text style={styles.filterOptionTxt} numberOfLines={1}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  const renderScheduleStep = () => (
    <View>
      <View style={styles.section}>
        {filterBox(
          'court',
          t('court') || 'Court',
          courtFilterLabel,
          [{value: 'all', label: t('all') || 'All'}, ...courts.map(c => ({value: c.id, label: c.name}))],
          v => setCourtFilter(v),
        )}
      </View>
      <View style={styles.section}>
        {filterBox(
          'schedule',
          t('schedule') || 'Schedule',
          scheduleFilterLabel,
          [
            {value: 'all', label: t('all') || 'All'},
            {value: 'scheduled', label: t('scheduled') || 'Scheduled'},
            {value: 'unscheduled', label: t('unscheduled') || 'Unscheduled'},
          ],
          v => setScheduleFilter(v),
        )}
      </View>
      <View style={styles.section}>
        {filterBox(
          'status',
          t('status') || 'Status',
          statusFilterLabel,
          [
            {value: 'all', label: t('all') || 'All'},
            {value: 'completed', label: t('completed') || 'Completed'},
            {value: 'not_completed', label: t('pending') || 'Pending'},
          ],
          v => setStatusFilter(v),
        )}
      </View>

      <Pressable style={styles.dtGenerateBtn} onPress={openBulkModal}>
        <Text style={styles.dtGenerateBtnTxt}>{t('bulk_schedule') || 'Bulk Schedule'}</Text>
      </Pressable>

      {gamesLoading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
      ) : roundsGrouped.length === 0 ? (
        <Text style={styles.plEmptyTxt}>
          {t('add_players_to_see_schedule') || 'Add players to generate a schedule.'}
        </Text>
      ) : (
        roundsGrouped.map(([roundKey, dateGroups]) => (
          <View key={roundKey}>
            <View style={styles.roundBanner}>
              <Text style={styles.roundBannerTxt}>{roundKey.toUpperCase()}</Text>
            </View>

            {dateGroups.map(([dateKey, dateGames]) => (
              <View key={dateKey}>
                <Text style={styles.dateGroupTxt}>{dateKey}</Text>
                {dateGames.map(g => {
                  const status = matchStatus(g);
                  const scheduled = status !== 'unscheduled';
                  const t1 = g.teams?.[0];
                  const t2 = g.teams?.[1];
                  return (
                    <View key={g.id} style={styles.matchCard}>
                      <View
                        style={[
                          styles.matchCardHeader,
                          scheduled ? styles.matchCardHeaderScheduled : styles.matchCardHeaderUnscheduled,
                        ]}>
                        <View style={[styles.roundChip, scheduled && styles.roundChipScheduled]}>
                          <Text style={[styles.roundChipTxt, scheduled && styles.roundChipTxtScheduled]} numberOfLines={1}>
                            {roundKey}
                          </Text>
                        </View>
                        {scheduled ? (
                          <>
                            <Pressable style={styles.matchIconBtn} onPress={() => handleScheduleGame(g)}>
                              <EditSvg width={normalize(14)} height={normalize(14)} />
                            </Pressable>
                            <Pressable style={styles.matchIconBtnDanger} onPress={() => handleDeleteSchedule(g)}>
                              <TrashSvg width={normalize(14)} height={normalize(14)} />
                            </Pressable>
                            {g.startDate && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {moment.unix(g.startDate).format('HH:mm')}
                                  {g.endDate ? ` - ${moment.unix(g.endDate).format('HH:mm')}` : ''}
                                </Text>
                              </View>
                            )}
                            {g.resourceName && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {g.resourceName}
                                </Text>
                              </View>
                            )}
                          </>
                        ) : (
                          <Pressable style={styles.matchActionBtn} onPress={() => handleScheduleGame(g)}>
                            <Text style={styles.matchActionBtnTxt} numberOfLines={1}>
                              {t('schedule') || 'Schedule'}
                            </Text>
                          </Pressable>
                        )}
                        <Pressable style={styles.matchActionBtn} onPress={() => openScoreModal(g)}>
                          <Text style={styles.matchActionBtnTxt} numberOfLines={1}>
                            {status === 'completed' ? t('edit_score') || 'Edit Score' : t('submit_score') || 'Submit Score'}
                          </Text>
                        </Pressable>
                      </View>
                      {[t1, t2].map((team, si) => (
                        <View
                          key={si}
                          style={[styles.matchPlayerRow, si > 0 && styles.matchPlayerRowDivider]}>
                          {gameSideAvatar(team)}
                          <Text style={styles.matchPlayerName} numberOfLines={1}>
                            {gameSideName(team)}
                          </Text>
                          {status === 'completed' ? (
                            <Text style={styles.matchScoreTxt}>
                              {team?.scores?.[0]?.score ?? (team?.scores?.[0]?.setData ?? []).join('-')}
                            </Text>
                          ) : (
                            <Pressable style={styles.matchHelpBtn} hitSlop={8}>
                              <InfoSvg width={normalize(16)} height={normalize(16)} />
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ))
      )}
    </View>
  );

  // Web parity: rank/player/P/W/L, rank = client-side sort index (wins desc,
  // total points desc, losses asc). Read-only — no admin actions on web either.
  const renderStanding = () => {
    const standings = standingTab === 'team' ? teamStandings : playerStandings;
    return (
    <View>
      <Text style={styles.sectionHeading}>{t('standing') || 'Standing'}</Text>

      {isDoublesType ? (
        <View style={styles.stTabRow}>
          <Pressable
            style={[
              styles.stTabBtn,
              {borderTopLeftRadius: normalize(8), borderBottomLeftRadius: normalize(8)},
              standingTab === 'team' && styles.stTabBtnActive,
            ]}
            onPress={() => setStandingTab('team')}>
            <Text style={[styles.stTabTxt, standingTab === 'team' && styles.stTabTxtActive]}>
              {t('team_standing') || 'Team Standing'}
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.stTabBtn,
              {borderTopRightRadius: normalize(8), borderBottomRightRadius: normalize(8)},
              standingTab === 'individual' && styles.stTabBtnActive,
            ]}
            onPress={() => setStandingTab('individual')}>
            <Text
              style={[styles.stTabTxt, standingTab === 'individual' && styles.stTabTxtActive]}>
              {t('individual_standing') || 'Individual Standing'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.stHeaderRow}>
        <Text style={[styles.stHeaderTxt, styles.stRankCol]}>{t('rank') || 'Rank'}</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>P</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>W</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>L</Text>
      </View>

      {standingsLoading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
      ) : standings.length === 0 ? (
        <Text style={styles.plEmptyTxt}>{t('no_results_yet') || 'No Results yet'}</Text>
      ) : (
        standings.map((row, i) => {
          const rank = i + 1;
          return (
            <View
              key={row.id}
              style={[styles.stRow, rank === 1 && styles.stRowGold, rank === 3 && styles.stRowBronze]}>
              {RANK_MEDALS[rank - 1] ? (
                (() => {
                  const Medal = RANK_MEDALS[rank - 1];
                  return <Medal width={normalize(26)} height={normalize(26)} />;
                })()
              ) : (
                <View style={styles.stRankBadge}>
                  <Text style={styles.stRankTxt}>{rank}</Text>
                </View>
              )}
              {row.players && row.players.length > 0 ? (
                <View style={styles.stPlayersCol}>
                  {row.players.map(p => (
                    <View key={p.userId} style={styles.stPlayerLine}>
                      {p.profileImage ? (
                        <FastImage source={{uri: p.profileImage}} style={styles.stPlayerAvatar} />
                      ) : (
                        <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                      )}
                      <Text style={styles.stPlayerName} numberOfLines={1}>
                        {p.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <>
                  <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                  <Text style={styles.stPlayerName} numberOfLines={1}>
                    {row.name}
                  </Text>
                </>
              )}
              <Text style={styles.stStatVal}>{row.played}</Text>
              <Text style={[styles.stStatVal, {color: '#1E8E3E'}]}>{row.win}</Text>
              <Text style={[styles.stStatVal, {color: '#BE123C'}]}>{row.lose}</Text>
            </View>
          );
        })
      )}
    </View>
    );
  };

  const nextLabel = STEP_LABELS[step + 1];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.backRow}>
        <Pressable
          style={styles.backLink}
          onPress={() => navigation.goBack()}
          hitSlop={8}>
          <BackSvg />
          <Text style={styles.backLinkTxt}>
            {t('back_to_leagues') || 'Back to Leagues'}
          </Text>
        </Pressable>
        <Pressable
          style={styles.closeBtn}
          onPress={() => navigation.goBack()}
          hitSlop={8}>
          <CloseSvg />
        </Pressable>
      </View>

      <Pressable style={styles.stepHeaderRow} onPress={() => setStepMenuVisible(true)}>
        <StepRing current={step} total={TOTAL_STEPS} />
        <View style={{marginLeft: normalize(12)}}>
          <Text style={styles.stepHeaderTitle}>
            {t(STEP_LABELS[step]) || STEP_LABELS[step]}
          </Text>
          {nextLabel ? (
            <Text style={styles.stepHeaderNext}>
              {t('next') || 'Next'}: {t(nextLabel) || nextLabel}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.stepHeaderDivider} />

      <Modal
        transparent
        animationType="slide"
        visible={stepMenuVisible}
        onRequestClose={() => setStepMenuVisible(false)}>
        <Pressable
          style={styles.stepMenuOverlay}
          onPress={() => setStepMenuVisible(false)}>
          <Pressable style={styles.stepMenuSheet} onPress={() => {}}>
            <View style={styles.stepHeaderDivider} />
            {STEP_LABELS.map((label, index) => (
              <Pressable
                key={label + index}
                style={styles.stepMenuOption}
                onPress={() => {
                  setStep(index);
                  setStepMenuVisible(false);
                }}>
                <Text
                  style={[
                    styles.stepMenuOptionTxt,
                    step === index && styles.stepMenuOptionTxtActive,
                  ]}>
                  {index + 1}. {t(label) || label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              style={styles.stepMenuCancel}
              onPress={() => setStepMenuVisible(false)}>
              <Text style={styles.stepMenuCancelTxt}>{t('cancel') || 'Cancel'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {paddingBottom: normalize(96) + insets.bottom},
        ]}>
        {step === 0 && (
          <>
            <NeedsReviewBanner needsReview={needsReview} />
            {/* Name */}
            <View style={styles.section}>
              <FloatingInput
                label={`${t('league_name') || 'League Name'} *`}
                value={name}
                onChangeText={(v: string) => {
                  setName(v);
                  setError('name', false);
                }}
                style={errors.name && styles.inputError}
              />
              {errors.name && (
                <Text style={styles.errorText}>
                  {t('league_name_required') || 'League name is required'}
                </Text>
              )}
            </View>

            {/* Sport */}
            <View style={styles.section}>
              <DropdownComponent
                data={sportOptions}
                value={
                  sport ? sportOptions.find(x => x.value === sport) : undefined
                }
                onValueChange={item => {
                  setSport(item.value);
                  setLevelFrom(undefined);
                  setLevelTo(undefined);
                  setError('sport', false);
                }}
                disabled={false}
                placeHolder={t('sport') || 'Sport'}
                containerStyle={styles.dropdown48}
              />
              {errors.sport && (
                <Text style={styles.errorText}>
                  {t('sport_required') || 'Sport is required'}
                </Text>
              )}
            </View>

            {/* Type */}
            <View style={styles.section}>
              <DropdownComponent
                data={typeOptions}
                value={type ? typeOptions.find(x => x.value === type) : undefined}
                onValueChange={item => {
                  setType(item.value);
                  setError('type', false);
                }}
                disabled={false}
                placeHolder={t('type') || 'Type'}
                containerStyle={styles.dropdown48}
              />
              {errors.type && (
                <Text style={styles.errorText}>
                  {t('type_required') || 'Type is required'}
                </Text>
              )}
            </View>

            {/* Start date */}
            <View style={styles.section}>
              <DateField
                label={`${t('start_date') || 'Start Date'} *`}
                labelInside
                fieldStyle={{borderRadius: normalize(4)}}
                icon={
                  <ProgramCalendarSvg
                    width={normalize(18)}
                    height={normalize(18)}
                    color={myColors.neutral60}
                  />
                }
                placeholder="mm/dd/yyyy"
                value={startDate}
                onChange={d => {
                  setStartDate(d);
                  setError('startDate', false);
                }}
                minDate={moment().format('YYYY-MM-DD')}
                isInvalid={errors.startDate}
              />
              {errors.startDate && (
                <Text style={styles.errorText}>
                  {t('start_date_required') || 'Start date is required'}
                </Text>
              )}
            </View>

            {/* End date */}
            <View style={styles.section}>
              <DateField
                label={`${t('end_date') || 'End Date'} *`}
                labelInside
                fieldStyle={{borderRadius: normalize(4)}}
                icon={
                  <ProgramCalendarSvg
                    width={normalize(18)}
                    height={normalize(18)}
                    color={myColors.neutral60}
                  />
                }
                placeholder="mm/dd/yyyy"
                value={endDate}
                onChange={d => {
                  setEndDate(d);
                  setError('endDate', false);
                }}
                minDate={startDate}
                isInvalid={errors.endDate}
              />
              {errors.endDate && (
                <Text style={styles.errorText}>
                  {t('end_date_after_start') || 'End date must be after start date'}
                </Text>
              )}
            </View>

            {/* Levels */}
            <View style={styles.section}>
              <DropdownComponent
                data={levelOptions}
                value={
                  levelFrom
                    ? levelOptions.find(x => x.value === levelFrom)
                    : undefined
                }
                onValueChange={item => {
                  setLevelFrom(item.value);
                  if (levelTo && parseInt(item.value, 10) > parseInt(levelTo, 10))
                    setLevelTo(undefined);
                  setError('levelFrom', false);
                }}
                disabled={!sport}
                placeHolder={`${t('level_from') || 'From Level'} *`}
                containerStyle={styles.dropdown48}
              />
              {errors.levelFrom && (
                <Text style={styles.errorText}>
                  {t('level_from_required') || 'Level from is required'}
                </Text>
              )}
            </View>
            <View style={styles.section}>
              <DropdownComponent
                data={levelOptions.filter(
                  x => parseInt(x.value, 10) >= parseInt(levelFrom || '0', 10),
                )}
                value={
                  levelTo ? levelOptions.find(x => x.value === levelTo) : undefined
                }
                onValueChange={item => {
                  setLevelTo(item.value);
                  setError('levelTo', false);
                }}
                disabled={!sport || !levelFrom}
                placeHolder={`${t('level_to') || 'To Level'} *`}
                containerStyle={styles.dropdown48}
              />
              {errors.levelTo && (
                <Text style={styles.errorText}>
                  {t('level_to_required') || 'Level to is required'}
                </Text>
              )}
            </View>

            {/* Entry fee */}
            <View style={styles.section}>
              <FloatingInput
                label={`${t('entry_fee') || 'Entry Fee'} *`}
                prefix="$"
                value={cost}
                onChangeText={(v: string) => {
                  if (v === '' || COST_RE.test(v)) {
                    setCost(v);
                    setError('cost', false);
                  }
                }}
                keyboardType="decimal-pad"
              />
            </View>
            {errors.cost && (
              <Text style={styles.errorText}>
                {t('cost_invalid') || 'Enter a valid cost'}
              </Text>
            )}

            {/* Courts */}
            <View style={styles.section}>
              <View style={[styles.input, styles.searchWrap]}>
                <SearchSvg width={normalize(16)} height={normalize(16)} />
                <TextInput
                  ref={courtInputRef}
                  value={courtSearch}
                  onChangeText={setCourtSearch}
                  onFocus={() => setCourtFieldFocused(true)}
                  onBlur={() => setTimeout(() => setCourtFieldFocused(false), 150)}
                  placeholder={t('search_and_add_courts') || 'Search and add courts'}
                  placeholderTextColor={myColors.neutral60}
                  style={styles.searchInput}
                />
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    if (courtFieldFocused || courtSearch.trim()) {
                      courtInputRef.current?.blur();
                      setCourtSearch('');
                      setCourtFieldFocused(false);
                    } else {
                      courtInputRef.current?.focus();
                    }
                  }}>
                  <ChevronDownSvg
                    width={normalize(14)}
                    height={normalize(14)}
                    style={
                      courtFieldFocused || courtSearch.trim()
                        ? {transform: [{rotate: '180deg'}]}
                        : undefined
                    }
                  />
                </Pressable>
              </View>
              {courtFieldFocused || courtSearch.trim() ? (
                <View style={styles.courtDropdown}>
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                    style={{maxHeight: normalize(180)}}>
                    {courts
                      .filter(
                        c =>
                          c.name?.toLowerCase().includes(courtSearch.trim().toLowerCase()) &&
                          !selectedCourts.some(sc => sc.id === c.id),
                      )
                      .map(c => (
                        <Pressable
                          key={c.id}
                          style={styles.courtDropdownItem}
                          onPress={() => {
                            setSelectedCourts(prev => [...prev, c]);
                            setCourtSearch('');
                          }}>
                          <FastImage
                            source={
                              c?.imageLinks?.files?.[0]?.link
                                ? {uri: c.imageLinks.files[0].link}
                                : require('../../../assets/images/court.jpeg')
                            }
                            style={styles.courtDropdownItemImage}
                          />
                          <Text style={styles.courtDropdownItemTxt} numberOfLines={1}>
                            {c.name}
                          </Text>
                        </Pressable>
                      ))}
                    {courts.filter(
                      c =>
                        c.name?.toLowerCase().includes(courtSearch.trim().toLowerCase()) &&
                        !selectedCourts.some(sc => sc.id === c.id),
                    ).length === 0 ? (
                      <Text style={styles.courtDropdownItemTxt}>
                        {t('no_courts_found') || 'No courts found'}
                      </Text>
                    ) : null}
                  </ScrollView>
                </View>
              ) : null}
              {selectedCourts.length > 0 ? (
                <View style={styles.courtChipsRow}>
                  {selectedCourts.map(c => (
                    <View key={c.id} style={styles.selectedCourtChip}>
                      <FastImage
                        source={
                          c?.imageLinks?.files?.[0]?.link
                            ? {uri: c.imageLinks.files[0].link}
                            : require('../../../assets/images/court.jpeg')
                        }
                        style={styles.selectedCourtChipImage}
                      />
                      <Text style={styles.selectedCourtChipTxt} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Pressable
                        style={styles.selectedCourtChipRemove}
                        hitSlop={8}
                        onPress={() =>
                          setSelectedCourts(prev => prev.filter(sc => sc.id !== c.id))
                        }>
                        <CrossSvg width={normalize(14)} height={normalize(14)} color={myColors.white} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {hasConflicts ? (
                <View style={styles.conflictBox}>
                  <Pressable
                    style={styles.conflictHeaderRow}
                    onPress={() => setConflictsExpanded(prev => !prev)}>
                    <Text style={styles.conflictHeaderTxt}>
                      {t('court_conflict_warning', {count: courtConflicts.length}) ||
                        `${courtConflicts.length} court booking conflict(s) found`}
                    </Text>
                    <ChevronDownSvg
                      width={normalize(14)}
                      height={normalize(14)}
                      style={conflictsExpanded ? {transform: [{rotate: '180deg'}]} : undefined}
                    />
                  </Pressable>
                  {conflictsExpanded && (
                    <View>
                      {courtConflicts.map((c: any) => (
                        <Text key={c.id} style={styles.conflictItemTxt}>
                          {courts.find(ct => String(ct.id) === String(c.resourceId))?.name ??
                            t('court') ??
                            'Court'}{' '}
                          — {moment(c.startTime).format('MMM D, h:mm A')} -{' '}
                          {moment(c.endTime).format('h:mm A')}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              ) : null}
            </View>

            {/* Instructors */}
            <View style={styles.section}>
              <View style={[styles.input, styles.searchWrap]}>
                <SearchSvg width={normalize(16)} height={normalize(16)} />
                <TextInput
                  value={instructorSearch}
                  onChangeText={setInstructorSearch}
                  placeholder={t('add_instructors') || 'Add instructors'}
                  placeholderTextColor={myColors.neutral60}
                  style={styles.searchInput}
                />
                {instructorSearching ? (
                  <ActivityIndicator size="small" color={myColors.primary} />
                ) : null}
              </View>

              {instructorResults.length > 0 ? (
                <View style={styles.courtDropdown}>
                  {instructorResults
                    .filter(r => !selectedInstructors.some(s => s.id === r.id))
                    .map(r => (
                      <Pressable
                        key={r.id}
                        style={[styles.courtDropdownItem, styles.instructorRow]}
                        onPress={() => addInstructor(r)}>
                        {r.profileImage ? (
                          <FastImage source={{uri: r.profileImage}} style={styles.instructorAvatar} />
                        ) : (
                          <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                        )}
                        <Text style={styles.courtDropdownItemTxt}>
                          {formatFullName(r)}
                        </Text>
                      </Pressable>
                    ))}
                </View>
              ) : null}

              {selectedInstructors.length > 0 ? (
                <View style={styles.courtChipsRow}>
                  {selectedInstructors.map(ins => (
                    <View key={ins.id} style={styles.selectedCourtChip}>
                      {ins.profileImage ? (
                        <FastImage source={{uri: ins.profileImage}} style={styles.instructorAvatar} />
                      ) : (
                        <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                      )}
                      <Text style={styles.selectedCourtChipTxt} numberOfLines={1}>
                        {formatFullName(ins)}
                      </Text>
                      <Pressable
                        style={styles.selectedCourtChipRemove}
                        hitSlop={8}
                        onPress={() => removeInstructor(ins.id)}>
                        <CrossSvg width={normalize(14)} height={normalize(14)} color={myColors.white} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Rules */}
            <View style={styles.section}>
              <FloatingInput
                label={t('league_rules') || 'League Rules'}
                value={rules}
                onChangeText={setRules}
                multiline
              />
            </View>

            <Pressable style={styles.uploadBox} onPress={pickImage}>
              {imageUri ? (
                <FastImage source={{uri: imageUri}} style={styles.uploadPreview} />
              ) : (
                <>
                  <GallerySvg width={normalize(36)} height={normalize(36)} />
                  <Text style={styles.uploadTxt}>
                    {t('upload_image') || 'Upload Image'}
                  </Text>
                </>
              )}
            </Pressable>

            <TournamentRecurrenceSection
              value={recurrence}
              onChange={handleRecurrenceChange}
              startDate={startDate}
              endDate={endDate}
              error={errors.recurrence}
              entity="league"
            />

            {/* Waiver */}
            <Text style={styles.waiverHeading}>{t('waiver') || 'Waiver'}:</Text>
            {waiver ? (
              <>
                <View style={styles.waiverSavedRow}>
                  <Pressable
                    onPress={() =>
                      navigation.navigate('AddEditEventWaiver', {
                        initialWaiver: waiver,
                        onSave: (w: any) => setWaiver(w),
                      })
                    }>
                    <Text style={styles.waiverTxt}>
                      {waiver.name || t('waiver') || 'Waiver'}
                    </Text>
                  </Pressable>
                  <View style={styles.waiverSavedActions}>
                    <Pressable
                      style={styles.waiverActionBtn}
                      hitSlop={8}
                      onPress={removeWaiver}>
                      <TrashSvg width={normalize(16)} height={normalize(16)} />
                    </Pressable>
                    <Pressable
                      style={[styles.waiverActionBtn, styles.waiverEditBtn]}
                      hitSlop={8}
                      onPress={() =>
                        navigation.navigate('AddEditEventWaiver', {
                          initialWaiver: waiver,
                          onSave: (w: any) => setWaiver(w),
                        })
                      }>
                      <EditSvg width={normalize(16)} height={normalize(16)} />
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.sectionHeading}>
                  {t('waiver_rule') || 'Waiver Rule'}:
                </Text>
                <View style={styles.section}>
                  <Text style={styles.label}>
                    {t('members_family_members') || 'Members & Family Members'}
                  </Text>
                  <DropdownComponent
                    label={t('renewal') || 'Renewal'}
                    data={WAIVER_RENEWAL_OPTIONS}
                    value={WAIVER_RENEWAL_OPTIONS.find(
                      o => o.value === waiver.memberWaiverRule,
                    )}
                    onValueChange={item =>
                      setWaiver((w: any) => ({...w, memberWaiverRule: item.value}))
                    }
                    disabled={false}
                  />
                </View>
                <View style={styles.section}>
                  <Text style={styles.label}>{t('guests') || 'Guests'}</Text>
                  <DropdownComponent
                    label={t('renewal') || 'Renewal'}
                    data={WAIVER_RENEWAL_OPTIONS}
                    value={WAIVER_RENEWAL_OPTIONS.find(
                      o => o.value === waiver.guestWaiverRule,
                    )}
                    onValueChange={item =>
                      setWaiver((w: any) => ({...w, guestWaiverRule: item.value}))
                    }
                    disabled={false}
                  />
                </View>
              </>
            ) : (
              <Pressable
                style={styles.waiverRow}
                onPress={() =>
                  navigation.navigate('AddEditEventWaiver', {
                    initialWaiver: waiver,
                    onSave: (w: any) => setWaiver(w),
                  })
                }>
                <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                <Text style={styles.waiverTxt}>{t('add_a_waiver') || 'Add a Waiver'}</Text>
              </Pressable>
            )}

            {/* Limit early sign-up */}
            <View style={styles.toggleRow}>
              <View style={styles.toggleTextGroup}>
                <Text style={styles.toggleTitle}>
                  {t('limit_early_signup') || 'Limit early sign-up'}
                </Text>
                <Text style={styles.toggleDesc}>
                  {t('limit_early_signup_desc') ||
                    'Limit the time frame for registration before the event start date.'}
                </Text>
              </View>
              <Switch
                value={limitEarlySignup}
                onValueChange={setLimitEarlySignup}
                trackColor={{true: myColors.primary, false: '#C5C4CE'}}
              />
            </View>

            {limitEarlySignup && (
              <>
                <Pressable
                  onPress={() => daysBeforeRef.current?.focus()}
                  style={[styles.section, styles.fieldBoxLabeled, {marginTop: normalize(16)}]}>
                  <Text style={styles.fieldBoxLabel}>
                    {t('days_before') || 'Days Before'}
                  </Text>
                  <View style={styles.limitValueRow}>
                    <TextInput
                      ref={daysBeforeRef}
                      value={signupDaysBefore}
                      onChangeText={v => /^\d*$/.test(v) && setSignupDaysBefore(v)}
                      keyboardType="number-pad"
                      style={styles.limitValueInput}
                    />
                    <Text style={styles.limitUnitTxt}>{t('days') || 'Days'}</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => hoursBeforeRef.current?.focus()}
                  style={[styles.section, styles.fieldBoxLabeled]}>
                  <Text style={styles.fieldBoxLabel}>
                    {t('hours_before') || 'Hours Before'}
                  </Text>
                  <View style={styles.limitValueRow}>
                    <TextInput
                      ref={hoursBeforeRef}
                      value={signupHoursBefore}
                      onChangeText={v => /^\d*$/.test(v) && setSignupHoursBefore(v)}
                      keyboardType="number-pad"
                      style={styles.limitValueInput}
                    />
                    <Text style={styles.limitUnitTxt}>{t('hours') || 'Hours'}</Text>
                  </View>
                </Pressable>
              </>
            )}

            <View style={{marginTop: normalize(16)}}>
              <EventVisibilitySection
                value={visibility}
                onChange={next => {
                  setVisibility(next);
                  if (errors.enrollmentLinkPassword) {
                    setError('enrollmentLinkPassword', false);
                  }
                }}
                membershipTypes={membershipTypes}
                membershipTypesLoading={isLoadingMembershipTypes}
                canGenerateLink={!!leagueId}
                isPublished={isPublished}
                enrollmentLinkUrl={enrollmentLinkUrl}
                isGeneratingLink={isGeneratingLink}
                onGenerateLink={generateLink}
                entityLabel="league"
                disabled={!isVisibilityReady}
                passwordError={
                  errors.enrollmentLinkPassword
                    ? t('enrollment_link_password_required')
                    : undefined
                }
              />
            </View>
          </>
        )}

        {step === 1 && (
          <View>
            <Text style={styles.sectionHeading}>{t('players') || 'Players'}</Text>

            {isDoublesType ? (
              // Web LeaguePlayersTab parity: capacity + Add Players + real
              // Generate/Auto-assign teams, live team list with per-slot
              // remove and per-team delete.
              <>
                {isMixedGender && (
                  <>
                    <Text style={styles.crGroupHeading}>
                      {t('gender_balance') || 'Gender Balance'}:
                    </Text>
                    {plRadio('equal', t('equal_gender_count') || 'Equal gender count')}
                    {plRadio('any', t('any_gender_mix') || 'Any gender mix')}
                  </>
                )}

                <View style={styles.section}>
                  <FloatingInput
                    label={t('number_of_team_members') || 'Number Of Members'}
                    value={capacity}
                    onChangeText={(v: string) =>
                      /^\d*$/.test(v) &&
                      (v === '' || parseInt(v, 10) <= MAX_CAPACITY) &&
                      setCapacity(v)
                    }
                    keyboardType="number-pad"
                  />
                </View>

                <Pressable
                  style={styles.dtAddPlayersRow}
                  onPress={() => openManagePlayers()}>
                  <Text style={styles.dtAddPlayersTxt}>
                    {t('add_players') || 'Add Players'}:
                  </Text>
                  <EditSvg width={normalize(16)} height={normalize(16)} />
                </Pressable>

                <Text style={styles.dtSubHeading}>{t('teams') || 'Teams'}</Text>
                <Text style={styles.crSubtitle}>
                  {t('drag_drop_teams_seeding') ||
                    'Drag and drop teams to manually set their seeding.'}
                </Text>

                <Pressable
                  style={[
                    styles.dtGenerateBtn,
                    (teamsBusy || !canGenerateTeams) && styles.dtBtnDisabled,
                  ]}
                  disabled={teamsBusy || !canGenerateTeams}
                  onPress={handleGenerateTeams}>
                  <Text style={styles.dtGenerateBtnTxt}>
                    {t('generate_teams') || 'Generate Teams'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.dtAutoAssignBtn, teamsBusy && styles.dtBtnDisabled]}
                  disabled={teamsBusy}
                  onPress={handleAutoAssign}>
                  <Text style={styles.dtAutoAssignBtnTxt}>
                    {t('auto_assign_parings') || 'Auto-assign Parings'}
                  </Text>
                </Pressable>

                {teamsLoading ? (
                  <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
                ) : teams.length === 0 ? (
                  <View style={styles.dtEmptyState}>
                    <View style={styles.dtEmptyIconWrap}>
                      <PeopleSvg width={normalize(30)} height={normalize(30)} />
                    </View>
                    <Text style={styles.dtEmptyTitle}>
                      {t('no_teams_yet_title') || 'No Teams Yet'}
                    </Text>
                    <Text style={styles.dtEmptyDesc}>
                      {t('please_add') || 'Please add '}
                      <Text style={styles.dtEmptyBold}>{t('players') || 'Players'}</Text>
                      {t('and_generate') || ' and generate '}
                      <Text style={styles.dtEmptyBold}>{t('teams') || 'Teams'}</Text>.
                    </Text>
                  </View>
                ) : (
                  teams.map((tm, ti) => (
                    <View key={tm.id} style={styles.dtTeamRow}>
                      <View style={styles.dtTeamRowHeader}>
                        <View style={styles.dtTeamRankBadge}>
                          <Text style={styles.dtTeamRankTxt}>{ti + 1}</Text>
                        </View>
                        <Text style={styles.dtTeamName} numberOfLines={1}>
                          {tm.name}
                        </Text>
                        <Pressable
                          style={styles.dtTeamDeleteBtn}
                          hitSlop={8}
                          disabled={teamsBusy}
                          onPress={() => handleDeleteTeam(tm.id)}>
                          <TrashSvg width={normalize(16)} height={normalize(16)} />
                        </Pressable>
                      </View>
                      {tm.players.map((p, pi) =>
                        p ? (
                          <View key={p.userId} style={styles.dtTeamPlayerRow}>
                            <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                            <Text style={styles.dtTeamPlayerName} numberOfLines={1}>
                              {p.name}
                            </Text>
                            <Pressable
                              hitSlop={8}
                              disabled={teamsBusy}
                              onPress={() => handleRemovePlayerFromTeam(tm.id, p.userId)}>
                              <CloseSvg width={normalize(14)} height={normalize(14)} />
                            </Pressable>
                          </View>
                        ) : (
                          <View key={`empty-${pi}`} style={styles.dtTeamEmptySlot}>
                            <Text style={styles.dtTeamEmptySlotTxt}>
                              {t('empty_spot') || 'Empty Spot'}
                            </Text>
                          </View>
                        ),
                      )}
                    </View>
                  ))
                )}
              </>
            ) : (
              <>
                {isMixedGender && (
                  <>
                    <Text style={styles.crGroupHeading}>
                      {t('gender_balance') || 'Gender Balance'}:
                    </Text>
                    {plRadio('equal', t('equal_gender_count') || 'Equal gender count')}
                    {plRadio('any', t('any_gender_mix') || 'Any gender mix')}
                  </>
                )}

                <View style={styles.section}>
                  <FloatingInput
                    label={t('number_of_members') || 'Number Of Players'}
                    value={capacity}
                    onChangeText={(v: string) =>
                      /^\d*$/.test(v) &&
                      (v === '' || parseInt(v, 10) <= MAX_CAPACITY) &&
                      setCapacity(v)
                    }
                    keyboardType="number-pad"
                  />
                  {errors.capacity && (
                    <Text style={styles.errorText}>
                      {t('capacity_invalid') ||
                        `Capacity must be between 1 and ${MAX_CAPACITY}`}
                    </Text>
                  )}
                </View>

                {isMixedGender && genderBalance === 'equal' ? (
                  <>
                    {plGroupCard(t('female') || 'Female', femalePlayers, 'F')}
                    {plGroupCard(t('male') || 'Male', malePlayers, 'M')}
                  </>
                ) : (
                  // Web parity: "Add Players:" row with an inline avatar
                  // stack of the current roster + edit pencil.
                  <Pressable
                    style={styles.dtAddPlayersRow}
                    onPress={() => openManagePlayers()}>
                    <Text style={styles.dtAddPlayersTxt}>
                      {t('add_players') || 'Add Players'}:
                    </Text>
                    <View style={styles.plAddPlayersRight}>
                      <View style={styles.plAvatarStack}>
                        {roster.slice(0, 4).map((p, i) => (
                          <View
                            key={p.userId}
                            style={[styles.plAvatar, i > 0 && {marginLeft: -normalize(8)}]}>
                            {plAvatarNode(p, 28)}
                          </View>
                        ))}
                        {roster.length > 4 ? (
                          <Text style={styles.plOverflowTxt}>+{roster.length - 4}</Text>
                        ) : null}
                      </View>
                      <EditSvg width={normalize(16)} height={normalize(16)} />
                    </View>
                  </Pressable>
                )}

                <Text style={styles.sectionHeading}>{t('players') || 'Players'}</Text>

                {rosterLoading ? (
                  <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
                ) : roster.length === 0 ? (
                  <Text style={styles.plEmptyTxt}>
                    {t('no_players_enrolled_yet') || 'No players enrolled yet.'}
                  </Text>
                ) : isMixedGender && genderBalance === 'equal' ? (
                  <>
                    <View style={styles.plTableHeaderRow}>
                      <Text style={[styles.plTableHeaderTxt, styles.plTableHashCol]}>#</Text>
                      <Text style={styles.plTableHeaderTxt}>{t('player') || 'Player'}</Text>
                    </View>
                    {femalePlayers.length > 0 && (
                      <>
                        {femalePlayers.length > 0 && malePlayers.length > 0 && (
                          <Text style={styles.plSectionHeader}>
                            {(t('female') || 'Female').toUpperCase()}
                          </Text>
                        )}
                        {femalePlayers.map((p, i) => plTableRow(p, i))}
                      </>
                    )}
                    {plGenderDivider()}
                    {malePlayers.length > 0 && (
                      <>
                        {femalePlayers.length > 0 && malePlayers.length > 0 && (
                          <Text style={styles.plSectionHeader}>
                            {(t('male') || 'Male').toUpperCase()}
                          </Text>
                        )}
                        {malePlayers.map((p, i) => plTableRow(p, i))}
                      </>
                    )}
                  </>
                ) : (
                  plPlayerTable(roster)
                )}
              </>
            )}
          </View>
        )}

        {step === 2 && renderScheduleStep()}

        {step === 3 && renderStanding()}
      </ScrollView>

      <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, normalize(10))}]}>
        <Pressable
          onPress={() => (step > 0 ? setStep(step - 1) : navigation.goBack())}
          style={styles.backIconBtn}>
          <BackSvg />
        </Pressable>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.footerRightScroll}
          contentContainerStyle={styles.footerRightGroup}>
          <Pressable
            style={styles.draftBtn}
            disabled={isSubmitting || isCreatingDraft}
            onPress={handleDraft}>
            <Text style={styles.draftBtnTxt}>{t('draft') || 'Draft'}</Text>
          </Pressable>

          {step > 0 && (
            <Pressable
              style={[
                styles.publishBtn,
                (isSubmitting || isCreatingDraft || hasConflicts) && styles.dtBtnDisabled,
              ]}
              disabled={isSubmitting || isCreatingDraft || hasConflicts}
              onPress={handlePublish}>
              <Text style={styles.publishBtnTxt}>{t('publish') || 'Publish'}</Text>
            </Pressable>
          )}

          {step < TOTAL_STEPS - 1 && (
            <Button
              title={t('continue') || 'Continue'}
              onPress={handleContinue}
              isLoading={isSubmitting || isCreatingDraft}
              disabled={isSubmitting || isCreatingDraft}
              style={styles.continueBtn}
            />
          )}
        </ScrollView>
      </View>

      <ConfirmActionModal
        isVisible={!!deleteScheduleTarget}
        title={t('delete_schedule') || 'Delete Schedule'}
        message={
          t('delete_schedule_confirm') ||
          'This will cancel the court reservation and remove the schedule for this match. Are you sure?'
        }
        confirmLabel={t('delete') || 'Delete'}
        cancelLabel={t('cancel') || 'Cancel'}
        isLoading={isDeletingSchedule}
        onClose={() => setDeleteScheduleTarget(null)}
        onConfirm={confirmDeleteSchedule}
      />

      <ScoreModal
        visible={!!scoreGame}
        match={scoreModalMatch}
        userInfo={gamesUserInfo}
        tournamentType=""
        maxSet={leagueEvent?.maxSet ? Number(leagueEvent.maxSet) : 3}
        event={leagueEvent}
        onClose={() => setScoreGame(null)}
        onSuccess={() => {
          setScoreGame(null);
          loadGames();
        }}
      />

      <BulkScheduleModal
        visible={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        leagueStartDate={startDate}
        courts={selectedCourts}
        matches={eligibleBulkMatches}
        onScheduled={loadGames}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: myColors.white},
  content: {padding: normalize(16)},
  section: {marginBottom: normalize(20)},
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  input: {
    height: normalize(48),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: 0,
    textAlignVertical: 'center',
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  inputError: {borderColor: '#BE123C'},
  dropdown48: {
    height: normalize(48),
    paddingTop: normalize(12),
    paddingBottom: normalize(12),
  },
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(4),
  },
  fieldBoxLabeled: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingTop: normalize(8),
    paddingBottom: normalize(8),
  },
  fieldBoxLabel: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginBottom: normalize(2),
  },
  entryFeeRow: {flexDirection: 'row', alignItems: 'center'},
  entryFeePrefix: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginRight: normalize(4),
  },
  entryFeeInput: {
    flex: 1,
    padding: 0,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  searchInput: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
    padding: 0,
  },
  courtDropdown: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    marginTop: normalize(4),
    maxHeight: normalize(180),
    paddingVertical: normalize(4),
  },
  courtDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  courtDropdownItemImage: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral90,
  },
  courtDropdownItemTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  courtChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  selectedCourtChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(6),
    paddingVertical: normalize(6),
    paddingHorizontal: normalize(8),
  },
  selectedCourtChipImage: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  selectedCourtChipTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  selectedCourtChipRemove: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  instructorAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  conflictBox: {
    backgroundColor: '#FDECEC',
    borderRadius: normalize(6),
    marginTop: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  conflictHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  conflictHeaderTxt: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(13),
    color: '#BE123C',
  },
  conflictItemTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: '#BE123C',
    marginTop: normalize(8),
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: normalize(16),
    paddingTop: normalize(14),
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(16),
  },
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLinkTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.primary,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(14),
  },
  stepHeaderTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  stepHeaderNext: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  stepHeaderDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
  },
  stepMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  stepMenuSheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingBottom: normalize(16),
  },
  stepMenuOption: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(14),
  },
  stepMenuOptionTxt: {
    fontFamily: font[400],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  stepMenuOptionTxtActive: {
    fontFamily: font[700],
    color: myColors.primary,
  },
  stepMenuCancel: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(14),
    marginTop: normalize(4),
  },
  stepMenuCancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral60,
    textAlign: 'center',
  },
  comingSoon: {
    paddingVertical: normalize(48),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
  },
  comingSoonTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(10),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  backIconBtn: {
    width: normalize(44),
    height: normalize(44),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtn: {
    height: normalize(44),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  footerRightScroll: {
    flex: 1,
  },
  footerRightGroup: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: normalize(10),
  },
  continueBtn: {
    marginVertical: 0,
    marginBottom: 0,
    paddingHorizontal: normalize(24),
  },
  publishBtn: {
    height: normalize(44),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
  sectionHeading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    color: myColors.neutral30,
    marginBottom: normalize(16),
  },
  uploadBox: {
    height: normalize(120),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    marginBottom: normalize(20),
    overflow: 'hidden',
  },
  uploadPreview: {
    width: '100%',
    height: '100%',
  },
  uploadTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  waiverHeading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  waiverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: normalize(6),
    marginBottom: normalize(20),
  },
  waiverTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  waiverSavedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(20),
  },
  waiverSavedActions: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  waiverActionBtn: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE9EA',
  },
  waiverEditBtn: {
    backgroundColor: myColors.primary99,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: normalize(12),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  toggleTitle: {
    fontFamily: font[700],
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.neutral30,
    marginBottom: normalize(4),
  },
  toggleDesc: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  toggleTextGroup: {flex: 1, marginRight: normalize(12)},
  limitValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  limitValueInput: {
    minWidth: normalize(24),
    padding: 0,
    textAlign: 'left',
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  limitUnitTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral60,
  },
  crGroupHeading: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
    marginBottom: normalize(12),
  },
  crSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(20),
  },
  // Players step — Gender Balance radios, roster group cards
  plRadioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginBottom: normalize(14),
  },
  plRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plRadioOuterActive: {borderColor: myColors.primary},
  plRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  plRadioLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  plGroupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginBottom: normalize(12),
  },
  plGroupCountBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.white,
  },
  plGroupCountTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  plGroupChip: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(3),
  },
  plGroupChipTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  plGroupLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  plRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  plAvatarStack: {flexDirection: 'row', alignItems: 'center'},
  plAvatar: {
    borderRadius: normalize(16),
    borderWidth: 2,
    borderColor: myColors.white,
    overflow: 'hidden',
  },
  plOverflowTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
    marginLeft: normalize(6),
  },
  plEditBtn: {padding: normalize(4)},
  plEmptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(16),
  },
  // Doubles Players step (static, mirrors AddEditLadder)
  dtSubHeading: {
    fontFamily: font[700],
    fontSize: normalize(22),
    color: myColors.neutral60,
    marginBottom: normalize(12),
  },
  dtAddPlayersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(14),
    marginBottom: normalize(24),
  },
  dtAddPlayersTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  dtGenerateBtn: {
    height: normalize(48),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(10),
  },
  dtGenerateBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  dtAutoAssignBtn: {
    height: normalize(48),
    backgroundColor: myColors.primary99,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(24),
  },
  dtAutoAssignBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  dtBtnDisabled: {opacity: 0.5},
  dtEmptyState: {
    alignItems: 'center',
    paddingVertical: normalize(20),
  },
  dtEmptyIconWrap: {
    width: normalize(64),
    height: normalize(64),
    borderRadius: normalize(32),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(16),
  },
  dtEmptyTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(6),
  },
  dtEmptyDesc: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
    textAlign: 'center',
  },
  dtEmptyBold: {
    fontFamily: font[700],
    color: myColors.neutral30,
  },
  crDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
    marginBottom: normalize(16),
  },
  plAddPlayersRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  plInitialsAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  plInitialsTxt: {
    fontFamily: font[700],
  },
  plTableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: myColors.primary99,
    borderRadius: normalize(6),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    marginBottom: normalize(4),
  },
  plTableHeaderTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  plTableHashCol: {
    width: normalize(40),
  },
  plTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  plTableRankBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: '#C8B800',
    backgroundColor: '#FAFAD8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plTableRankTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: '#756B00',
  },
  plTableName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  plSectionHeader: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral60,
    letterSpacing: 0.5,
    marginTop: normalize(12),
    marginBottom: normalize(4),
  },
  dtTeamRow: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(12),
  },
  dtTeamRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(8),
  },
  dtTeamRankBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: '#C8B800',
    backgroundColor: '#FAFAD8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dtTeamRankTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: '#756B00',
  },
  dtTeamName: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  dtTeamDeleteBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE9EA',
  },
  dtTeamPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(6),
  },
  dtTeamPlayerName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  dtTeamEmptySlot: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderStyle: 'dashed',
    borderRadius: normalize(6),
    paddingVertical: normalize(8),
    alignItems: 'center',
    marginVertical: normalize(4),
  },
  dtTeamEmptySlotTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  // Schedule step (Step 3) — round banners and match cards
  roundBanner: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(6),
    paddingVertical: normalize(14),
    paddingHorizontal: normalize(16),
    marginTop: normalize(20),
    marginBottom: normalize(10),
  },
  roundBannerTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.primary,
    letterSpacing: 0.5,
  },
  unscheduledTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(10),
  },
  matchCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
    marginBottom: normalize(16),
  },
  matchCardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: normalize(8),
    columnGap: normalize(8),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
  },
  // Web parity: unscheduled = light blue, scheduled/completed = light green.
  matchCardHeaderUnscheduled: {
    backgroundColor: '#DEEFFF',
  },
  matchCardHeaderScheduled: {
    backgroundColor: '#F6FFE2',
  },
  dateGroupTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(8),
  },
  roundChipScheduled: {
    borderColor: '#BED788',
  },
  roundChipTxtScheduled: {
    color: '#5A7915',
  },
  matchIconBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#BED788',
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchIconBtnDanger: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#F5C2C7',
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchInfoChip: {
    borderWidth: 1,
    borderColor: '#BED788',
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(7),
  },
  matchInfoChipTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#5A7915',
  },
  roundChip: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  roundChipTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  matchActionBtn: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: normalize(96),
    backgroundColor: myColors.primary,
    borderRadius: normalize(4),
    paddingVertical: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchActionBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.white,
  },
  matchPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.white,
  },
  matchPlayerRowDivider: {
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  matchPlayerName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  matchHelpBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBox: {
    height: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
  },
  filterBoxTextWrap: {
    flex: 1,
    marginRight: normalize(8),
  },
  filterBoxLabel: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  filterBoxValue: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  filterOptionsPanel: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    marginTop: normalize(4),
    backgroundColor: myColors.white,
    overflow: 'hidden',
  },
  filterOptionRow: {
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  filterOptionTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  matchMetaRow: {
    paddingHorizontal: normalize(12),
    paddingTop: normalize(8),
    backgroundColor: myColors.white,
  },
  matchMetaTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  matchScoreTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  // Standing step (rank table)
  stTabRow: {
    flexDirection: 'row',
    marginBottom: normalize(12),
  },
  stTabBtn: {
    flex: 1,
    height: normalize(44),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  stTabBtnActive: {
    backgroundColor: myColors.primary99,
  },
  stTabTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral70,
  },
  stTabTxtActive: {
    color: myColors.primary,
  },
  stHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(6),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    marginBottom: normalize(4),
  },
  stHeaderTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  stRankCol: {flex: 1},
  stStatCol: {width: normalize(28), textAlign: 'center'},
  stRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(6),
  },
  stRowGold: {backgroundColor: '#FEF7E0'},
  stRowBronze: {backgroundColor: '#FDEEE6'},
  stRankBadge: {
    width: normalize(26),
    height: normalize(26),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stRankTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  stPlayerName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  stPlayersCol: {
    flex: 1,
    gap: normalize(6),
  },
  stPlayerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  stPlayerAvatar: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
  },
  stStatVal: {
    width: normalize(28),
    textAlign: 'center',
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
});
