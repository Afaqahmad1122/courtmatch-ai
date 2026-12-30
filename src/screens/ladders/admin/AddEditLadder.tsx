import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Switch,
  Animated,
  Modal,
} from 'react-native';
import Svg, {Circle} from 'react-native-svg';
import ImagePicker from 'react-native-image-crop-picker';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../../utils/responsive';
import {isReservationOnlySport} from '../../../utils/sportRestrictions';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Button from '../../../components/Button';
import DropdownComponent, {
  DropdownItem,
} from '../../../components/DropdownComponent';
import DateField from '../../../components/DateField';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import RemoveAndRefundModal, {
  getRemoveRefundToast,
} from '../../../components/RemoveAndRefundModal';
import {SearchSvg, CloseSvg, BackSvg, GallerySvg, PlusSvg, ProgramCalendarSvg, EditSvg, TrashSvg, PeopleSvg} from '../../../assets/icons';
import InfoSvg from '../../../assets/icons/info.svg';
import Rank1Svg from '../../../assets/icons/rank-1.svg';
import Rank2Svg from '../../../assets/icons/rank-2.svg';
import Rank3Svg from '../../../assets/icons/rank-3.svg';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import {
  addEventAction,
  addEventImageAction,
  editLadderAction,
  getFacilityMembersSearchAction,
  getLeagueAction,
  getLeaguePlayersScoreboardAction,
  getLeagueTeamsScoreboardAction,
  removeUserFromLeagueWithRefundAction,
  CancellationRefundSource,
  getLeagueTeamsAction,
  generateLeagueTeamsAction,
  addUserToTeamAction,
  delUserFromTeamAction,
  delTeamFromLeagueAction,
  createAdditionalWaiverAction,
  updateAdditionalWaiverAction,
  deleteAdditionalWaiverAction,
  getAdditionalWaiversAction,
} from '../../../services/V1/actions';
import {openRefundTrackingIfAny} from '../../../utils/refundTracking';
import {
  compareLevelLabels,
  isLevelBefore,
  levelOptionsAtOrAfter,
} from '../../../utils/levelOptions';
import Toast from 'react-native-toast-message';
import {TextInput} from 'react-native-gesture-handler';
import EventVisibilitySection from '../../../components/EventVisibilitySection';
import {useEventVisibilityForm} from '../../../hooks/useEventVisibilityForm';
import {
  appendVisibilityToForm,
  isVisibilityPasswordMissing,
  visibilityPayloadFields,
} from '../../../utils/eventVisibility';
import TournamentRecurrenceSection from '../../tournaments/admin/TournamentRecurrenceSection';
import NeedsReviewBanner from '../../../components/NeedsReviewBanner';
import {mapInstructorSearchResults} from '../../../utils/instructorRole';
import {
  TournamentRecurrenceValue,
  appendRecurrenceToForm,
  isRecurrenceValid,
  recurrenceFromEvent,
  recurrenceJsonFields,
} from '../../../utils/tournamentRecurrence';

const RANK_MEDALS = [Rank1Svg, Rank2Svg, Rank3Svg];

const PERIOD_OPTIONS: DropdownItem<'week' | 'month'>[] = [
  {value: 'week', label: 'Week'},
  {value: 'month', label: 'Month'},
];

// Matches AddEditEventWaiver's RENEWAL_OPTIONS — used here to display the
// already-saved waiver's rules in read-only dropdowns.
const WAIVER_RENEWAL_OPTIONS: DropdownItem<'first_check_in' | 'per_check_in'>[] = [
  {value: 'first_check_in', label: 'First Check-In'},
  {value: 'per_check_in', label: 'Per Check-In'},
];

type RosterPlayer = {
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  gender?: string;
  rating?: string | number;
  paidAmount?: number;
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
  // Doubles only — each team's two players, stacked (avatar + name each)
  // instead of the single joined "Player1 / Player2" row singles use.
  players?: {userId: number; name: string; profileImage?: string | null}[];
};

const TYPES = [
  {id: 1, name: "Men's singles", gender: 'M', size: 1},
  {id: 2, name: "Men's doubles", gender: 'M', size: 2},
  {id: 3, name: "Women's singles", gender: 'F', size: 1},
  {id: 4, name: "Women's doubles", gender: 'F', size: 2},
  {id: 5, name: 'Mixed singles', gender: 'A', size: 1},
  {id: 6, name: 'Mixed doubles', gender: 'A', size: 2},
];

const COST_RE = /^\d+(\.\d{0,2})?$/;
const TOTAL_STEPS = 4;
const STEP_LABELS = ['Basic Info', 'Challenge Rules', 'Players', 'Standing'];

// Circular "current of total" progress ring shown at the top of each step
// (mirrors the web ladder wizard's step badge).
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

// Text field whose label sits centered as a placeholder when empty/unfocused,
// and animates up into a small caption once focused or filled (mirrors the
// web wizard's floating-label inputs).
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

// Challenge-rule numeric fields with sensible defaults (mirror web LadderRulesStep)
const CHALLENGE_FIELDS: {key: string; label: string; def: string}[] = [
  {key: 'maxActiveChallenges', label: 'Max active challenges', def: '2'},
  {key: 'challengeUpRanks', label: 'Challenge up ranks', def: '3'},
  {key: 'challengeDownSpots', label: 'Challenge down spots', def: '1'},
  {key: 'challengeWindowDays', label: 'Rechallenge window (days)', def: '14'},
  {key: 'challengesPerPeriod', label: 'Challenges per period', def: '2'},
  {key: 'challengeAcceptDeadlineDays', label: 'Accept deadline (days)', def: '3'},
  {key: 'declineDropSpots', label: 'Decline drop spots', def: '1'},
  {key: 'inactivityDays', label: 'Inactivity days', def: '30'},
  {key: 'inactivityDropSpots', label: 'Inactivity drop spots', def: '2'},
];


const POINTS_FIELDS: {key: string; label: string; def: string}[] = [
  {key: 'played', label: 'Played', def: '1'},
  {key: 'winMatch', label: 'Win match', def: '1'},
  {key: 'loseMatch', label: 'Lose match', def: '1'},
  {key: 'winGame', label: 'Win game', def: '1'},
  {key: 'winSet', label: 'Win set', def: '1'},
  {key: 'winSetAtGames', label: 'Win set at games', def: '6'},
  {key: 'winSetByGames', label: 'Win set by games', def: '2'},
];

export default function AddEditLadder() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();

  const {clubInfo, sports, sportsLevel} = useAppSelector(
    state => state.clubReducer,
  );

  const activeId = route.params?.activeId ?? null;
  const onDone = route.params?.onDone;
  const isEdit = !!activeId;

  const [ladderId, setLadderId] = useState<number | undefined>(activeId?.id);
 
  const [ladderStatus, setLadderStatus] = useState<string>(
    activeId?.status != null ? String(activeId.status) : '1',
  );
  const isPublished = ladderStatus === '1';
  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [teams, setTeams] = useState<NormalizedTeam[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsBusy, setTeamsBusy] = useState(false);

  const [step, setStep] = useState(0); 
  
  const [maxStep, setMaxStep] = useState(isEdit ? 2 : 0);
  const [stepMenuVisible, setStepMenuVisible] = useState(false);
  const goToStep = (i: number) => {
    setStep(i);
    setMaxStep(m => Math.max(m, i));
  };

  const [name, setName] = useState<string>(activeId?.name ?? '');
  const [cost, setCost] = useState<string>(
    activeId?.cost != null ? String(activeId.cost) : '0',
  );
  // Set via "Number Of Players" on the Players step (removed from Basic Info UI).
  const [capacity, setCapacity] = useState<string>(
    activeId?.capacity != null ? String(activeId.capacity) : '1',
  );
  // Submit-time gate only (validated in handleSubmit) — never restricts
  // who can be added while the add-player screen is open.
  const [genderBalance, setGenderBalance] = useState<'equal' | 'any'>('any');
  const [rules, setRules] = useState<string>(activeId?.description ?? '');
  const [sport, setSport] = useState<string | undefined>(
    activeId ? activeId?.sportId?.toString() : undefined,
  );
  const [type, setType] = useState<string | undefined>(
    activeId
      ? TYPES.find(
          x => x.gender == activeId?.genderCode && x.size == activeId?.teamSize,
        )?.id?.toString()
      : undefined,
  );
  const [levelFrom, setLevelFrom] = useState<string | undefined>(
    activeId ? activeId?.levelMinId?.toString() : undefined,
  );
  const [levelTo, setLevelTo] = useState<string | undefined>(
    activeId ? activeId?.levelMaxId?.toString() : undefined,
  );
  const [period, setPeriod] = useState<'week' | 'month'>(
    activeId?.challengePeriod ?? 'week',
  );
  const typeData = useMemo(
    () => TYPES.find(x => x.id == parseInt(type || '0', 10)),
    [type],
  );
  const isMixedGender = typeData?.gender === 'A';
  const isDoublesType = (typeData?.size ?? 1) >= 2;
  const [limitEarlySignup, setLimitEarlySignup] = useState(
    !!activeId?.earlySignupLimitEnabled,
  );
  const [signupDaysBefore, setSignupDaysBefore] = useState<string>(
    activeId?.earlySignupDaysBefore != null ? String(activeId.earlySignupDaysBefore) : '',
  );
  const [signupHoursBefore, setSignupHoursBefore] = useState<string>(
    activeId?.earlySignupHoursBefore != null ? String(activeId.earlySignupHoursBefore) : '',
  );
  const [imageUri, setImageUri] = useState<string | undefined>(
    activeId?.imageLinks?.files?.[0]?.link,
  );
  const [imageFile, setImageFile] = useState<any>(undefined);
  const daysBeforeRef = useRef<any>(null);
  const hoursBeforeRef = useRef<any>(null);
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
          name: image.filename || 'ladder.jpg',
        });
      })
      .catch(() => {})
      .finally(() => {
        pickingImageRef.current = false;
      });
  };

  // Instructors (mirrors web LadderSettings + mobile TournamentInfoFields)
  const seedUserInfo: any[] = activeId?.config?.userInfo ?? [];
  const [selectedInstructors, setSelectedInstructors] = useState<any[]>(
    (activeId?.instructors ?? []).map((i: any) => ({
      id: i.instructorId ?? i.id,
      firstName:
        i.firstName ??
        seedUserInfo.find((u: any) => u.id === (i.instructorId ?? i.id))
          ?.firstName,
      profileImage:
        i.profileImage ??
        seedUserInfo.find((u: any) => u.id === (i.instructorId ?? i.id))
          ?.profileImage,
    })),
  );
  const [instructorSearch, setInstructorSearch] = useState('');
  const [instructorResults, setInstructorResults] = useState<any[]>([]);
  const [instructorSearching, setInstructorSearching] = useState(false);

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
        const mapped = mapInstructorSearchResults(res);
        setInstructorResults(mapped);
      } catch (e) {
        setInstructorResults([]);
      } finally {
        setInstructorSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instructorSearch]);

  const addInstructor = (ins: any) => {
    if (selectedInstructors.some(s => s.id === ins.id)) {
      return;
    }
    setSelectedInstructors([...selectedInstructors, ins]);
    setInstructorSearch('');
    setInstructorResults([]);
  };
  const removeInstructor = (id: number) =>
    setSelectedInstructors(selectedInstructors.filter(s => s.id !== id));

  const [startDate, setStartDate] = useState(
    activeId?.startDate
      ? moment.unix(activeId.startDate).format('YYYY-MM-DD')
      : moment().format('YYYY-MM-DD'),
  );
  const [endDate, setEndDate] = useState(
    activeId?.endDate
      ? moment.unix(activeId.endDate).format('YYYY-MM-DD')
      : '',
  );

  const initNumeric = (fields: {key: string; def: string}[]) => {
    const o: Record<string, string> = {};
    fields.forEach(f => {
      const fromEdit =
        activeId?.[f.key] ?? activeId?.pointsConfig?.[f.key];
      o[f.key] = fromEdit != null ? String(fromEdit) : f.def;
    });
    return o;
  };
  const [challenge, setChallenge] = useState<Record<string, string>>(
    initNumeric(CHALLENGE_FIELDS),
  );
  // No step UI for now (see renderPlayers comment) — submits with defaults.
  const [points] = useState<Record<string, string>>(initNumeric(POINTS_FIELDS));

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
  } = useEventVisibilityForm(ladderId, 'ladder', !!activeId?.id);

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
      ?.map((x: any) => ({value: x.id.toString(), label: x.name}))
      ?.sort(compareLevelLabels) ?? [];
  const typeOptions: DropdownItem<string>[] = TYPES.map(x => ({
    value: x.id.toString(),
    label: x.name,
  }));

  const setError = (k: string, v: boolean) =>
    setErrors(prev => ({...prev, [k]: v}));

  const validateBasic = () => {
    const next: Record<string, boolean> = {};
    if (!name.trim()) next.name = true;
    if (!sport) next.sport = true;
    if (!type) next.type = true;
    if (!levelFrom) next.levelFrom = true;
    if (!levelTo) next.levelTo = true;
    if (!cost || !COST_RE.test(cost)) next.cost = true;
    if (endDate && moment(endDate).isBefore(moment(startDate), 'day'))
      next.endDate = true;
    if (isVisibilityPasswordMissing(visibility)) next.enrollmentLinkPassword = true;
    if (!isRecurrenceValid(recurrence, startDate, endDate)) next.recurrence = true;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const toNum = (o: Record<string, string>) => {
    const r: Record<string, number> = {};
    Object.keys(o).forEach(k => (r[k] = parseInt(o[k] || '0', 10) || 0));
    return r;
  };

  // Shared create/update payload (Basic Info + Challenge Rules + Points).
  // status: 1 = active/create, 2 = draft (mirrors web's PUT /event/:id body).
  const buildPayload = (status: 1 | 2) => {
    const startStr = `${startDate} 00:00`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endStr = endDate ? `${endDate} 23:59` : undefined;
    const endUnix = endDate ? moment(endStr, 'YYYY-MM-DD HH:mm').unix() : undefined;

    const c = toNum(challenge);
    const pointsConfig = {...toNum(points), forfeit: 1};

    const base: any = {
      name: name.trim(),
      description: rules,
      sportId: parseInt(sport || '0', 10),
      capacity: parseInt(capacity, 10) || 0,
      cost,
      teamSize: typeData?.size ?? 1,
      genderCode: typeData?.gender ?? 'A',
      levelMinId: parseInt(levelFrom || '0', 10),
      levelMaxId: parseInt(levelTo || '0', 10),
      leagueType: 'ladder',
      ladderType: isDoublesType ? 'doubles' : 'singles',
      ladderRankingMode: 'position',
      startDate: startUnix,
      startDateString: startStr,
      ...c,
      challengePeriod: period,
      pointsConfig,
      instructorIds: selectedInstructors.map(s => s.id),
      genderBalance,

      status: String(status),
      earlySignupLimitEnabled: limitEarlySignup,
      earlySignupDaysBefore: signupDaysBefore !== '' ? parseInt(signupDaysBefore, 10) : null,
      earlySignupHoursBefore: signupHoursBefore !== '' ? parseInt(signupHoursBefore, 10) : null,
      ...(isVisibilityReady ? visibilityPayloadFields(visibility) : {}),
      ...recurrenceJsonFields(recurrence, startDate, endDate),
    };
    if (endUnix) {
      base.endDate = endUnix;
      base.endDateString = endStr;
    }
    return base;
  };

  // Only needed for the very first POST /event (before a ladderId exists).
  const buildFormData = (base: any) => {
    const form = new FormData();
    form.append('name', base.name);
    form.append('eventCategoryId', 6);
    form.append('leagueType', 'ladder');
    form.append('ladderType', base.ladderType);
    form.append('ladderRankingMode', base.ladderRankingMode);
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
    if (base.endDate) {
      form.append('endDate', base.endDate);
      form.append('endDateString', base.endDateString);
    }
    form.append('challengePeriod', base.challengePeriod);
    Object.entries(base.pointsConfig as Record<string, number>).forEach(
      ([k, v]) => form.append(`pointsConfig[${k}]`, v),
    );
    CHALLENGE_FIELDS.forEach(f => form.append(f.key, (base[f.key] as number) ?? 0));
    (base.instructorIds ?? []).forEach((id: number) =>
      form.append('instructorIds[]', id),
    );
    form.append('genderBalance', base.genderBalance);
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

  // Creates the ladder as a draft the first time the Players step is
  // reached (so real roster add/remove calls have a real eventId), and is
  // a no-op afterwards (edit mode already has activeId.id).
  const ensureLadderId = async (): Promise<number | undefined> => {
    if (ladderId) return ladderId;
    if (!validateBasic()) {
      setStep(0);
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return undefined;
    }
    setIsCreatingDraft(true);
    try {
      const base = buildPayload(2);
      const res: any = await addEventAction({
        clubId: clubInfo?.id || 0,
        data: buildFormData(base),
      });
      const newId =
        res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
      if (!newId) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
        return undefined;
      }
      setLadderId(newId);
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
  // ladder on first save (ensureLadderId), otherwise PUTs the full payload —
  // preserves current published/draft status rather than forcing draft.
  const persistStep = async (): Promise<boolean> => {
    if (!ladderId) {
      const id = await ensureLadderId();
      return !!id;
    }
    setIsCreatingDraft(true);
    try {
      const payload = buildPayload(isPublished ? 1 : 2);
      const res = await editLadderAction(ladderId, payload);
      if (!res) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
        return false;
      }
      if (imageFile) {
        const imageOk = await addEventImageAction(ladderId, imageFile);
        if (imageOk) {
          setImageFile(undefined);
        } else {
          Toast.show({
            type: 'error',
            text2: t('image_upload_failed') || 'Saved, but image upload failed',
          });
        }
      }
      await persistWaiver(ladderId);
      await persistLink(ladderId);
      return true;
    } catch (e: any) {
      showApiError(e);
      return false;
    } finally {
      setIsCreatingDraft(false);
    }
  };


  const loadRoster = useCallback(async () => {
    if (!ladderId) return;
    setRosterLoading(true);
    try {
      const res: any = await getLeagueAction(ladderId);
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
            paidAmount: ue.paidAmount != null ? Number(ue.paidAmount) || 0 : undefined,
          };
        }),
      );
    } catch (e) {
      // keep whatever roster we already had on a failed refresh
    } finally {
      setRosterLoading(false);
    }
  }, [ladderId]);

  useEffect(() => {
    if (step === 2) loadRoster();
  }, [step, loadRoster]);

  // Web LeaguePlayersTab parity: teams are fetched independently of the
  // roster (GET /event/:id/teams), staleTime 0 — always fresh on step entry.
  const loadTeams = useCallback(async () => {
    if (!ladderId) return;
    const teamSize = typeData?.size ?? 2;
    setTeamsLoading(true);
    try {
      const res: any = await getLeagueTeamsAction(ladderId);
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
    } catch (e) {
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  }, [ladderId, typeData?.size]);

  useEffect(() => {
    if (step === 2 && isDoublesType) loadTeams();
  }, [step, isDoublesType, loadTeams]);

  // ceil(capacity / teamSize), min 2 — matches web targetTeamCount.
  const targetTeamCount = useMemo(() => {
    const teamSize = Math.max(typeData?.size ?? 2, 1);
    const cap = parseInt(capacity, 10) || 0;
    const target = cap > 0 ? cap : roster.length;
    return Math.max(2, Math.ceil(target / teamSize));
  }, [capacity, roster.length, typeData?.size]);

  // Web parity: Generate Teams disables once existing team count already
  // matches the target — editing Number Of Players changes targetTeamCount
  // and re-enables it.
  const canGenerateTeams = teams.length !== targetTeamCount;

  const assignedPlayerIds = useMemo(
    () => new Set(teams.flatMap(t => t.players.filter(Boolean).map(p => (p as TeamPlayer).userId))),
    [teams],
  );
  const unassignedPlayers = useMemo(
    () => roster.filter(p => !assignedPlayerIds.has(p.userId)),
    [roster, assignedPlayerIds],
  );

  // Web parity: full wipe + recreate team shells (POST .../teams/generate),
  // no player list sent — backend just creates empty slots. No confirm
  // dialog on web either.
  const handleGenerateTeams = async () => {
    if (!ladderId) return;
    setTeamsBusy(true);
    try {
      if (teams.length > 0) {
        await Promise.all(teams.map(tm => delTeamFromLeagueAction(tm.id)));
      }
      const res = await generateLeagueTeamsAction(ladderId, {numberOfTeams: targetTeamCount});
      if (res) {
        Toast.show({type: 'success', text2: t('teams_generated') || 'Teams generated successfully.'});
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to generate teams'});
      }
      await loadTeams();
    } catch (e: any) {
      showApiError(e);
    } finally {
      setTeamsBusy(false);
    }
  };

  // Web parity: pure client-side Fisher-Yates shuffle + sequential
  // POST /event/team/:teamId/user/:userId per empty slot. Deliberately does
  // NOT call POST /event/:id/teams/auto-assign (unused/unreliable on web).
  const handleAutoAssign = async () => {
    const teamsWithSlots = teams
      .map(tm => ({
        team: tm,
        emptySlots: tm.players
          .map((p, i) => (p ? -1 : i))
          .filter(i => i >= 0),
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

  // Standing step — always live-refetched (no cache), never derived from the
  // roster/earlier steps. Web: getLeaguePlayersScoreboard / TeamsScoreboard.
  const loadStandings = useCallback(async () => {
    if (!ladderId) return;
    setStandingsLoading(true);
    try {
      const res: any = isDoublesType
        ? await getLeagueTeamsScoreboardAction(ladderId)
        : await getLeaguePlayersScoreboardAction(ladderId);
      const rows: any[] = res?.data ?? [];
      const infoMap: Record<number, any> = {};
      (res?.config?.userInfo ?? []).forEach((u: any) => (infoMap[u.id] = u));

      const mapped: StandingRow[] = rows.map((row: any) => {
        const played = row.played ?? row.stats?.totalGames ?? 0;
        const win = row.wins ?? row.stats?.totalWins ?? 0;
        const lose = row.losses ?? row.stats?.totalLosses ?? 0;
        const total =
          row.totalPoints ?? row.stats?.totalScore ?? row.stats?.totalPoints ?? 0;

        if (isDoublesType) {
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
          const name = players.map(p => p.name).join(' / ') || `#${row.teamId ?? row.id}`;
          return {id: row.teamId ?? row.id, name, played, win, lose, total, players};
        }
        const u = infoMap[row.userId ?? row.id] ?? {};
        const name =
          `${u.firstName ?? row.firstName ?? ''} ${u.lastName ?? row.lastName ?? ''}`.trim() ||
          `#${row.userId ?? row.id}`;
        return {id: row.userId ?? row.id, name, played, win, lose, total};
      });

      // wins desc → total points desc → losses asc; rank = sorted index.
      mapped.sort((a, b) => b.win - a.win || b.total - a.total || a.lose - b.lose);
      setStandings(mapped);
    } catch (e) {
      setStandings([]);
    } finally {
      setStandingsLoading(false);
    }
  }, [ladderId, isDoublesType]);

  useEffect(() => {
    if (step === 3) loadStandings();
  }, [step, loadStandings]);

  const femalePlayers = roster.filter(p => p.gender === 'F');
  const malePlayers = roster.filter(p => p.gender === 'M');

  const [pendingRemovePlayer, setPendingRemovePlayer] = useState<RosterPlayer | null>(null);
  const [removingPlayer, setRemovingPlayer] = useState(false);
  const removeAmount = pendingRemovePlayer?.paidAmount ?? (Number(cost) || 0);

  const confirmRemovePlayerWithRefund = async ({
    waiveFee,
    refundSource,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  }) => {
    if (!ladderId || !pendingRemovePlayer) return;
    setRemovingPlayer(true);
    try {
      const res = await removeUserFromLeagueWithRefundAction({
        userIds: [pendingRemovePlayer.userId],
        eventId: ladderId,
        waiveFee,
        refundSource,
      });
      if (!res) {
        Toast.show({type: 'error', text2: t('error_occurred')});
        return;
      }
      Toast.show({type: 'success', text2: getRemoveRefundToast(t, refundSource)});
      setPendingRemovePlayer(null);
      loadRoster();
      if (refundSource !== 'no_refund') {
        openRefundTrackingIfAny(navigation, {eventId: ladderId, eventName: name});
      }
    } catch (e: any) {
      showApiError(e);
    } finally {
      setRemovingPlayer(false);
    }
  };

 
  const syncCapacity = async () => {
    if (!ladderId) return;
    const payload = buildPayload(2);
    console.log('[syncCapacity] PUT /event/league/' + ladderId, payload);
    try {
      const res = await editLadderAction(ladderId, payload);
      console.log('[syncCapacity] result:', res);
      if (!res) {
        Toast.show({
          type: 'error',
          text2:
            t('capacity_sync_failed') ||
            'Could not save capacity — add player may be rejected.',
        });
      }
    } catch (e: any) {
      if (__DEV__) {
        console.log('[syncCapacity] threw:', e?.message, e?.statusCode ?? e?.status);
      }
      showApiError(e);
    }
  };

  
  const openManagePlayers = async (genderFilter?: 'M' | 'F') => {
    if (!ladderId) return;
    await syncCapacity();
    (navigation as any).navigate('ManageLeaguePlayers', {
      eventId: ladderId,
      waiverKind: 'ladder',
      capacity: parseInt(capacity, 10) || 0,
      eventGenderCode: typeData?.gender ?? 'A',
      teamSize: typeData?.size ?? 1,
      genderFilter,
      disableGenderGate: true,
      eventName: name,
      // Doubles: a removed player may still be seated on a team (web
      // auto-vacates their slot server-side) — refresh teams too so a
      // stale roster entry doesn't linger in the UI.
      onDone: () => {
        loadRoster();
        if (isDoublesType) loadTeams();
      },
    });
  };

  const validatePlayersStep = (): boolean => {
    if (isMixedGender && genderBalance === 'equal' && femalePlayers.length !== malePlayers.length) {
      Toast.show({
        type: 'error',
        text2:
          t('gender_counts_must_be_equal') ||
          'Male and female player counts must be equal when Equal gender count is selected.',
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateBasic()) {
      setStep(0);
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const id = ladderId ?? (await ensureLadderId());
      if (!id) return;
      const base = buildPayload(1);
      const res = await editLadderAction(id, base);
      if (res) {
        if (ladderId) {
          if (imageFile) {
            const imageOk = await addEventImageAction(id, imageFile);
            if (imageOk) {
              setImageFile(undefined);
            } else {
              Toast.show({
                type: 'error',
                text2: t('image_upload_failed') || 'Saved, but image upload failed',
              });
            }
          }
          await persistWaiver(id);
        }
        await persistLink(id);
        Toast.show({
          type: 'success',
          text2: isEdit
            ? t('ladder_updated') || 'Ladder updated'
            : t('ladder_created') || 'Ladder created',
        });
        onDone?.();
        navigation.goBack();
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e: any) {
      showApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Publish/Unpublish toggle for edit mode — quick status flip that stays on
  // the wizard (unlike Save as Draft/Publish which navigate back).
  const togglePublish = async () => {
    if (!ladderId) return;
    const target: 1 | 2 = isPublished ? 2 : 1;
    setIsSubmitting(true);
    try {
      const base = buildPayload(target);
      const res = await editLadderAction(ladderId, base);
      if (res) {
        setLadderStatus(String(target));
        Toast.show({
          type: 'success',
          text2:
            target === 1
              ? t('ladder_published') || 'Ladder published'
              : t('ladder_unpublished') || 'Ladder unpublished',
        });
        onDone?.();
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e: any) {
      showApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Draft skips the equal-gender-count validation (mirrors web).
  const handleSaveDraft = async () => {
    setIsSubmitting(true);
    try {
      const id = ladderId ?? (await ensureLadderId());
      if (!id) return;
      const base = buildPayload(2);
      const res = await editLadderAction(id, base);
      if (res) {
        if (ladderId) {
          if (imageFile) {
            const imageOk = await addEventImageAction(id, imageFile);
            if (imageOk) {
              setImageFile(undefined);
            } else {
              Toast.show({
                type: 'error',
                text2: t('image_upload_failed') || 'Saved, but image upload failed',
              });
            }
          }
          await persistWaiver(id);
        }
        await persistLink(id);
        Toast.show({type: 'success', text2: t('draft_saved') || 'Draft saved'});
        onDone?.();
        navigation.goBack();
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e: any) {
      showApiError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Inline numeric input used inside the Challenge Rules field cards.
  const numInput = (key: string) => (
    <TextInput
      value={challenge[key]}
      onChangeText={v => {
        if (/^\d*$/.test(v)) {
          setChallenge(prev => ({...prev, [key]: v}));
        }
      }}
      keyboardType="number-pad"
      style={styles.crBox}
    />
  );

  // Radio row used for the Gender Balance choice.
  const plRadio = (value: 'equal' | 'any', label: string) => (
    <Pressable style={styles.plRadioRow} onPress={() => setGenderBalance(value)}>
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

  const plFullName = (p: RosterPlayer) =>
    `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || `#${p.userId}`;

  const getInitials = (name?: string) => {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  };

  const renderPlayerAvatar = (
    uri: string | null | undefined,
    name: string | undefined,
    size: number,
  ) =>
    uri ? (
      <FastImage
        source={{uri}}
        style={{
          width: normalize(size),
          height: normalize(size),
          borderRadius: normalize(size / 2),
        }}
      />
    ) : (
      <View
        style={[
          styles.avatarInitials,
          {
            width: normalize(size),
            height: normalize(size),
            borderRadius: normalize(size / 2),
          },
        ]}>
        <Text style={styles.avatarInitialsTxt}>{getInitials(name) || '?'}</Text>
      </View>
    );

  // One Female/Male (or single, non-mixed) roster summary card.
  const plGroupCard = (label: string, players: RosterPlayer[], genderFilter?: 'M' | 'F') => (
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
            <View
              key={p.userId}
              style={[styles.plAvatar, i > 0 && {marginLeft: -normalize(8)}]}>
              {renderPlayerAvatar(p.profileImage, plFullName(p), 28)}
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

  const plPlayerRow = (p: RosterPlayer) => (
    <View style={styles.plPlayerRow}>
      {renderPlayerAvatar(p.profileImage, plFullName(p), 36)}
      <Text style={styles.plPlayerName}>{plFullName(p)}</Text>
      {p.rating != null ? (
        <View style={styles.plRatingChip}>
          <Text style={styles.plRatingTxt}>{p.rating}</Text>
        </View>
      ) : null}
      <Pressable
        style={styles.plTrashBtn}
        hitSlop={8}
        onPress={() => setPendingRemovePlayer(p)}>
        <TrashSvg width={normalize(16)} height={normalize(16)} />
      </Pressable>
    </View>
  );

  const plPlayerList = (players: RosterPlayer[]) =>
    players.map((p, i) => (
      <React.Fragment key={p.userId}>
        {plPlayerRow(p)}
        {i < players.length - 1 && crDivider()}
      </React.Fragment>
    ));

  // Web LadderPlayersStep parity: gender balance, member count, roster
  // (singles). Doubles branch below mirrors web's LeaguePlayersTab instead.
  const renderPlayers = () => (
    <View>
      <Text style={styles.sectionHeading}>{t('players') || 'Players'}</Text>

      {isDoublesType ? (
        // Web LeaguePlayersTab parity (doubles ladders delegate Step 3 to
        // this component on web). Not wired: per-slot "tap Empty Spot to
        // assign" picker and drag-to-reorder ranking — Generate/Auto-assign
        // already cover bulk team building, which is the primary flow.
        <>
          <Text style={styles.dtSubHeading}>{t('players') || 'Players'}</Text>

          <View style={styles.section}>
            <FloatingInput
              label={t('number_of_members') || 'Number Of Players'}
              value={capacity}
              onChangeText={(v: string) => /^\d*$/.test(v) && setCapacity(v)}
              keyboardType="number-pad"
            />
          </View>

          <Pressable style={styles.dtAddPlayersRow} onPress={() => openManagePlayers()}>
            <Text style={styles.dtAddPlayersTxt}>{t('add_players') || 'Add Players'}:</Text>
            <EditSvg width={normalize(16)} height={normalize(16)} />
          </Pressable>

          <Text style={styles.dtSubHeading}>{t('teams') || 'Teams'}</Text>

          <Pressable
            style={[styles.dtGenerateBtn, (teamsBusy || !canGenerateTeams) && styles.dtBtnDisabled]}
            disabled={teamsBusy || !canGenerateTeams}
            onPress={handleGenerateTeams}>
            <Text style={styles.dtGenerateBtnTxt}>{t('generate_teams') || 'Generate Teams'}</Text>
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
              <Text style={styles.dtEmptyTitle}>{t('no_teams_yet_title') || 'No Teams Yet'}</Text>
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
                      {renderPlayerAvatar(p.profileImage, p.name, 28)}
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
              onChangeText={(v: string) => /^\d*$/.test(v) && setCapacity(v)}
              keyboardType="number-pad"
            />
          </View>

          {isMixedGender && genderBalance === 'equal'
            ? [
                plGroupCard(t('female') || 'Female', femalePlayers, 'F'),
                plGroupCard(t('male') || 'Male', malePlayers, 'M'),
              ]
            : plGroupCard(t('players_label') || 'Players:', roster)}

          {rosterLoading ? (
            <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
          ) : isMixedGender && genderBalance === 'equal' ? (
            <>
              {femalePlayers.length > 0 && (
                <>
                  {femalePlayers.length > 0 && malePlayers.length > 0 && (
                    <Text style={styles.plSectionHeader}>
                      {(t('female') || 'Female').toUpperCase()}
                    </Text>
                  )}
                  {plPlayerList(femalePlayers)}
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
                  {plPlayerList(malePlayers)}
                </>
              )}
            </>
          ) : (
            plPlayerList(roster)
          )}
        </>
      )}
    </View>
  );

  // Divider between the Female and Male sections when both are non-empty.
  const plGenderDivider = () =>
    femalePlayers.length > 0 && malePlayers.length > 0 ? crDivider() : null;

  // Web LeagueStandingTab parity: rank/player/P/W/L, rank = client-side sort
  // index (wins desc, total points desc, losses asc). Read-only — no row
  // interactions on web either.
  const renderStanding = () => (
    <View>
      <Text style={styles.sectionHeading}>{t('standing') || 'Standing'}</Text>

      <View style={styles.stHeaderRow}>
        <Text style={[styles.stHeaderTxt, styles.stRankCol]}>{t('rank') || 'Rank'}</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>P</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>W</Text>
        <Text style={[styles.stHeaderTxt, styles.stStatCol]}>L</Text>
      </View>

      {standingsLoading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
      ) : standings.length === 0 ? (
        <Text style={styles.plEmptyTxt}>{t('no_results_yet') || 'No results yet'}</Text>
      ) : (
        standings.map((row, i) => {
          const rank = i + 1;
          return (
            <View
              key={row.id}
              style={[
                styles.stRow,
                rank === 1 && styles.stRowGold,
                rank === 3 && styles.stRowBronze,
              ]}>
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
                  <Text style={styles.stPlayerName}>{row.name}</Text>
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

  // Info icon shown at the right edge of each field label (web tooltip trigger parity).
  const crInfoBadge = () => <InfoSvg width={normalize(18)} height={normalize(18)} />;

  // Single hairline separator rendered once after each field/group.
  const crDivider = () => <View style={styles.crDivider} />;

  // Labeled compact input used inside the Challenge Rules field cards.
  const crField = (label: string, key: string, suffix?: string) => (
    <>
      <View style={styles.crField}>
        <View style={styles.crLabelRow}>
          <Text style={styles.crLabel}>{label}</Text>
          {crInfoBadge()}
        </View>
        <View style={styles.crInputRow}>
          {numInput(key)}
          {suffix ? <Text style={styles.crSuffix}>{suffix}</Text> : null}
        </View>
      </View>
      {crDivider()}
    </>
  );

  const renderChallengeRules = () => (
    <View>
      <Text style={styles.sectionHeading}>
        {t('challenge_rules') || 'Challenge Rules'}
      </Text>
      <Text style={styles.crSubtitle}>
        {t('challenge_rules_subtitle') ||
          'Set how players can challenge each other and how the ladder is managed.'}
      </Text>

      <Text style={styles.crGroupHeading}>
        {t('challenge_limits') || 'Challenge Limits'}
      </Text>
      {crField(
        t('active_challenges_per_player') || 'Active challenges per player',
        'maxActiveChallenges',
      )}
      <View style={styles.crField}>
        <View style={styles.crLabelRow}>
          <Text style={styles.crLabel}>
            {t('can_challenge_up_to') || 'Can challenge up to'}
          </Text>
          {crInfoBadge()}
        </View>
        <View style={styles.crInputRow}>
          {numInput('challengeUpRanks')}
          <Text style={styles.crSuffix}>{t('ranks_above') || 'ranks above'}</Text>
        </View>
      </View>
      {crDivider()}
      <View style={styles.crField}>
        <View style={styles.crLabelRow}>
          <Text style={styles.crLabel}>
            {t('can_challenge_down_to') || 'Can challenge down to'}
          </Text>
          {crInfoBadge()}
        </View>
        <View style={styles.crInputRow}>
          {numInput('challengeDownSpots')}
          <Text style={styles.crSuffix}>{t('ranks_below') || 'ranks Below'}</Text>
        </View>
      </View>
      {crDivider()}
      <View style={styles.crField}>
        <View style={styles.crLabelRow}>
          <Text style={styles.crLabel}>
            {t('challenges_per_period') || 'Challenges per period'}
          </Text>
          {crInfoBadge()}
        </View>
        <View style={styles.crInputRow}>
          {numInput('challengesPerPeriod')}
          <Text style={styles.crSuffix}>{t('per') || 'per'}</Text>
          <DropdownComponent
            data={PERIOD_OPTIONS}
            value={PERIOD_OPTIONS.find(x => x.value === period)}
            onValueChange={item => setPeriod(item.value as 'week' | 'month')}
            disabled={false}
            containerStyle={styles.crPeriodDropdown}
          />
        </View>
      </View>
      {crDivider()}

      <Text style={styles.crGroupHeading}>{t('timing') || 'Timing'}</Text>
      {crField(
        t('re_challenge_cooldown') || 'Re-challenge cooldown',
        'challengeWindowDays',
        t('days') || 'Days',
      )}
      {crField(
        t('accept_deadline') || 'Accept deadline',
        'challengeAcceptDeadlineDays',
        t('days') || 'Days',
      )}

      <Text style={styles.crGroupHeading}>{t('penalties') || 'Penalties'}</Text>
      {crField(
        t('drop_for_not_accepting') || 'Drop for not accepting',
        'declineDropSpots',
      )}
      <View style={styles.crField}>
        <View style={styles.crLabelRow}>
          <Text style={styles.crLabel}>
            {t('drop_for_inactivity') || 'Drop for inactivity'}
          </Text>
          {crInfoBadge()}
        </View>
        <View style={styles.crInputRow}>
          <Text style={styles.crSuffix}>{t('after') || 'After'}</Text>
          {numInput('inactivityDays')}
          <Text style={styles.crSuffix}>{t('days') || 'days'}</Text>
          {numInput('inactivityDropSpots')}
          <Text style={styles.crSuffix}>{t('spots') || 'Spots'}</Text>
        </View>
      </View>
    </View>
  );

  const nextLabel = STEP_LABELS[step + 1];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={
          isEdit
            ? t('edit_ladder') || 'Edit Ladder'
            : t('add_ladder') || 'Add Ladder'
        }
        icon="back"
        rightNode={
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={8}
            style={styles.headerCloseBtn}>
            <CloseSvg />
          </Pressable>
        }
      />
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
            {STEP_LABELS.map((label, index) => {
              const reachable = isEdit || index <= maxStep;
              return (
                <Pressable
                  key={label}
                  style={[styles.stepMenuOption, !reachable && styles.stepMenuOptionDisabled]}
                  disabled={!reachable}
                  onPress={() => {
                    goToStep(index);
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
              );
            })}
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
            <Text style={styles.sectionHeading}>
              {t('basic_info') || 'Basic Info'}
            </Text>

            <NeedsReviewBanner needsReview={needsReview} />

            <View style={styles.section}>
              <FloatingInput
                label={t('ladder_name') || 'Ladder Name'}
                value={name}
                onChangeText={(v: string) => {
                  setName(v);
                  setError('name', false);
                }}
                style={errors.name && styles.inputError}
              />
            </View>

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

            <View style={styles.section}>
              <DropdownComponent
                data={typeOptions}
                value={
                  type ? typeOptions.find(x => x.value === type) : undefined
                }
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

            <View style={styles.section}>
              <DateField
                label={t('start_date') || 'Start Date'}
                labelInside
                fieldStyle={{borderRadius: normalize(4)}}
                icon={<ProgramCalendarSvg width={normalize(18)} height={normalize(18)} color={myColors.neutral60} />}
                placeholder="mm/dd/yyyy"
                value={startDate}
                onChange={setStartDate}
              />
            </View>
            <View style={styles.section}>
              <DateField
                label={`${t('end_date') || 'End Date'} (${
                  t('optional') || 'Optional'
                })`}
                labelInside
                fieldStyle={{borderRadius: normalize(4)}}
                icon={<ProgramCalendarSvg width={normalize(18)} height={normalize(18)} color={myColors.neutral60} />}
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
                  {t('end_date_after_start') ||
                    'End date must be after start date'}
                </Text>
              )}
            </View>

            {sport && (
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
                    if (isLevelBefore(levelOptions, levelTo, item.value))
                      setLevelTo(undefined);
                    setError('levelFrom', false);
                  }}
                  disabled={false}
                  placeHolder={t('level_from') || 'From Level'}
                  containerStyle={styles.dropdown48}
                />
                {errors.levelFrom && (
                  <Text style={styles.errorText}>
                    {t('level_from_required') || 'Level from is required'}
                  </Text>
                )}
              </View>
            )}
            {sport && levelFrom && (
              <View style={styles.section}>
                <DropdownComponent
                  data={levelOptionsAtOrAfter(levelOptions, levelFrom)}
                  value={
                    levelTo
                      ? levelOptions.find(x => x.value === levelTo)
                      : undefined
                  }
                  onValueChange={item => {
                    setLevelTo(item.value);
                    setError('levelTo', false);
                  }}
                  disabled={false}
                  placeHolder={t('level_to') || 'To Level'}
                  containerStyle={styles.dropdown48}
                />
                {errors.levelTo && (
                  <Text style={styles.errorText}>
                    {t('level_to_required') || 'Level to is required'}
                  </Text>
                )}
              </View>
            )}

            <View style={styles.section}>
              <FloatingInput
                label={t('entry_fee') || 'Entry Fee'}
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
              <Text style={[styles.errorText, {marginTop: -normalize(14)}]}>
                {t('cost_invalid') || 'Enter a valid cost'}
              </Text>
            )}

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
              {instructorResults.length > 0 && (
                <View style={styles.dropdown}>
                  {instructorResults
                    .filter(
                      r => !selectedInstructors.some(s => s.id === r.id),
                    )
                    .map(r => (
                      <Pressable
                        key={r.id}
                        style={styles.dropdownRow}
                        onPress={() => addInstructor(r)}>
                        {r.profileImage ? (
                          <FastImage
                            source={{uri: r.profileImage}}
                            style={styles.insAvatar}
                          />
                        ) : (
                          <ProfilePlaceholder
                            width={normalize(28)}
                            height={normalize(28)}
                          />
                        )}
                        <View style={{flex: 1}}>
                          <Text style={styles.dropdownName}>
                            {r.firstName} {r.lastName ?? ''}
                          </Text>
                          {r.email ? (
                            <Text style={styles.dropdownEmail}>{r.email}</Text>
                          ) : null}
                        </View>
                      </Pressable>
                    ))}
                </View>
              )}
              {selectedInstructors.length > 0 && (
                <View style={styles.chips}>
                  {selectedInstructors.map(ins => (
                    <View key={ins.id} style={styles.chip}>
                      {ins.profileImage ? (
                        <FastImage
                          source={{uri: ins.profileImage}}
                          style={styles.chipAvatar}
                        />
                      ) : (
                        <ProfilePlaceholder
                          width={normalize(22)}
                          height={normalize(22)}
                        />
                      )}
                      <Text style={styles.chipTxt}>{ins.firstName}</Text>
                      <Pressable
                        onPress={() => removeInstructor(ins.id)}
                        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                        <CloseSvg width={normalize(14)} height={normalize(14)} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.section}>
              <FloatingInput
                label={t('ladder_rules') || 'Ladder Rules'}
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
              entity="ladder"
            />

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
                    <Text style={styles.waiverTxt}>{waiver.name || t('waiver') || 'Waiver'}</Text>
                  </Pressable>
                  <View style={styles.waiverSavedActions}>
                    <Pressable
                      style={styles.waiverActionBtn}
                      hitSlop={8}
                      onPress={async () => {
                        if (waiver?.id) {
                          try {
                            await deleteAdditionalWaiverAction({
                              clubId: clubInfo?.id,
                              waiverId: waiver.id,
                            });
                          } catch (e) {}
                        }
                        setWaiver(null);
                      }}>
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

                <Text style={styles.sectionHeading}>{t('waiver_rule') || 'Waiver Rule'}:</Text>
                <View style={styles.section}>
                  <Text style={styles.label}>
                    {t('members_family_members') || 'Members & Family Members'}
                  </Text>
                  <DropdownComponent
                    label={t('renewal') || 'Renewal'}
                    data={WAIVER_RENEWAL_OPTIONS}
                    value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.memberWaiverRule)}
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
                    value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.guestWaiverRule)}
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

            <View style={styles.toggleRow}>
              <View style={{flex: 1, marginRight: normalize(12)}}>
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
                canGenerateLink={!!ladderId}
                isPublished={isEdit && isPublished}
                enrollmentLinkUrl={enrollmentLinkUrl}
                isGeneratingLink={isGeneratingLink}
                onGenerateLink={generateLink}
                entityLabel="ladder"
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

        {step === 1 && renderChallengeRules()}

        {step === 2 && renderPlayers()}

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
            onPress={handleSaveDraft}>
            <Text style={styles.draftBtnTxt}>{t('draft') || 'Draft'}</Text>
          </Pressable>

          {isEdit && step === 3 && (
            <Pressable
              style={styles.draftBtn}
              disabled={isSubmitting || isCreatingDraft}
              onPress={togglePublish}>
              <Text style={styles.draftBtnTxt}>
                {isPublished
                  ? t('unpublish') || 'Unpublish'
                  : t('publish') || 'Publish'}
              </Text>
            </Pressable>
          )}

          {step < 3 ? (
            <Button
              title={t('continue') || 'Continue'}
              onPress={async () => {
                if (step === 0 && !validateBasic()) {
                  Toast.show({
                    type: 'error',
                    text2:
                      t('please_fill_all_fields') ||
                      'Please fill all required fields',
                  });
                  return;
                }
                if (step === 2 && !validatePlayersStep()) return;
                const saved = await persistStep();
                if (!saved) return;
                goToStep(step + 1);
              }}
              isLoading={isCreatingDraft}
              disabled={isCreatingDraft}
              style={styles.continueBtn}
            />
          ) : !isEdit ? (
            <Button
              title={t('publish') || 'Publish'}
              onPress={handleSubmit}
              isLoading={isSubmitting}
              disabled={isSubmitting}
              style={styles.continueBtn}
            />
          ) : null}
        </ScrollView>
      </View>

      <RemoveAndRefundModal
        visible={!!pendingRemovePlayer}
        memberName={pendingRemovePlayer ? plFullName(pendingRemovePlayer) : ''}
        genderLetter={
          pendingRemovePlayer?.gender === 'M' || pendingRemovePlayer?.gender === 'F'
            ? pendingRemovePlayer.gender
            : undefined
        }
        domain="ladder"
        facilityId={clubInfo?.id}
        startTime={startDate}
        entryFee={removeAmount}
        isPaid={removeAmount > 0}
        isSubmitting={removingPlayer}
        onClose={() => (removingPlayer ? null : setPendingRemovePlayer(null))}
        onConfirm={confirmRemovePlayerWithRefund}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: myColors.white},
  content: {padding: normalize(16)},
  section: {marginBottom: normalize(20)},
  rowGap: {flexDirection: 'row', gap: normalize(12)},
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {width: '48%', marginBottom: normalize(16)},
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
  sectionHeading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    color: myColors.neutral30,
    marginBottom: normalize(16),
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
  toggleDesc: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  headerCloseBtn: {marginRight: normalize(16)},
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
  stepMenuOptionDisabled: {
    opacity: 0.4,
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
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(4),
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
    gap: normalize(8),
  },
  tab: {
    flex: 1,
    paddingVertical: normalize(8),
    borderBottomWidth: 2,
    borderBottomColor: myColors.neutral90,
    alignItems: 'center',
  },
  tabActive: {borderBottomColor: myColors.primary},
  tabTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  tabTxtActive: {color: myColors.primary, fontFamily: font[700]},
  segment: {flexDirection: 'row', gap: normalize(8)},
  segBtn: {
    flex: 1,
    paddingVertical: normalize(10),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
  },
  segBtnActive: {borderColor: myColors.primary, backgroundColor: myColors.primary99},
  segTxt: {fontFamily: font[500], fontSize: normalize(13), color: myColors.neutral60},
  segTxtActive: {color: myColors.primary, fontFamily: font[700]},
  // Instructor picker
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
  dropdown: {
    marginTop: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  dropdownName: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  dropdownEmail: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  insAvatar: {width: normalize(28), height: normalize(28), borderRadius: 100},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(10),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: myColors.primary99,
    borderRadius: normalize(20),
    paddingLeft: normalize(4),
    paddingRight: normalize(10),
    paddingVertical: normalize(3),
  },
  chipAvatar: {width: normalize(22), height: normalize(22), borderRadius: 100},
  chipTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  // Challenge Rules field cards (Challenge Limits / Timing / Penalties)
  crSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(20),
  },
  crGroupHeading: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
    marginBottom: normalize(12),
  },
  crField: {
    marginBottom: normalize(16),
  },
  crDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
    marginBottom: normalize(16),
  },
  crLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  crLabel: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  crInputRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(8),
  },
  crBox: {
    minWidth: normalize(64),
    height: normalize(44),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  crSuffix: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  crPeriodDropdown: {
    width: normalize(110),
    height: normalize(44),
    paddingTop: normalize(10),
    paddingBottom: normalize(10),
  },
  // Players step (Gender Balance radios, roster preview)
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
  avatarInitials: {
    backgroundColor: myColors.primary30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.white,
  },
  plOverflowTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
    marginLeft: normalize(6),
  },
  plEditBtn: {padding: normalize(4)},
  plPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
  },
  plPlayerName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  plRatingChip: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
  },
  plRatingTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  plTrashBtn: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(6),
    padding: normalize(8),
  },
  plSectionHeader: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral60,
    letterSpacing: 0.5,
    marginTop: normalize(12),
    marginBottom: normalize(4),
  },
  plEmptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(16),
  },
  plManageTeamsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
    borderRadius: normalize(8),
    paddingVertical: normalize(12),
    marginBottom: normalize(12),
  },
  plManageTeamsTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  // Doubles Players step (static, web LadderPlayersStep parity)
  dtSubHeading: {
    fontFamily: font[700],
    fontSize: normalize(22),
    color: myColors.neutral60,
    marginBottom: normalize(12),
  },
  dtCountValue: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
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
  dtBtnDisabled: {
    opacity: 0.5,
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
  // Standing step (rank table)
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
});
