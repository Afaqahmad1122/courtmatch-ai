import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Path} from 'react-native-svg';
import Modal from 'react-native-modal';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import {TextInput} from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import Button from '../../../components/Button';
import {CloseSvg} from '../../../assets/icons';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import {
  addEventAction,
  addEventImageAction,
  deleteGameScoreAction,
  editEventAction,
  fillRoundRobinRotateTeamsAction,
  fillTournamentBracketAction,
  getCalcuttaTournamentAction,
  getDoubleEliminationTournamentAction,
  getLeagueAction,
  getLeagueTeamsAction,
  getPlayOffTournamentAction,
  getRoundRobinRotateTournamentAction,
  getRoundRobinTournamentAction,
  getSingleEliminationTournamentAction,
  getTournamentGamesAction,
  updateTournamentSettingsAction,
  updateTournamentTypeAction,
} from '../../../services/V1/actions';
import {mapTournamentDataToBracket} from '../../../utils/tournamentUtils';
import {COST_RE, EVENT_TYPES, TOURNAMENT_FORMATS} from './tournamentConstants';
import TournamentInfoFields, {
  TournamentInfoState,
} from './TournamentInfoFields';
import {
  appendRecurrenceToForm,
  isRecurrenceValid,
  recurrenceFromEvent,
  recurrenceJsonFields,
} from '../../../utils/tournamentRecurrence';
import {
  appendVisibilityToForm,
  isVisibilityPasswordMissing,
  persistEventAccessLink,
  readEventVisibility,
  visibilityPayloadFields,
  DEFAULT_EVENT_VISIBILITY,
} from '../../../utils/eventVisibility';
import TournamentStepper from './TournamentStepper';
import TournamentWaiverSection from './TournamentWaiverSection';
import {useEventWaiver} from '../../../hooks/useEventWaiver';
import {maxReachableStepIndex} from '../../../utils/tournamentSteps';
import TournamentFormatIcon from './TournamentFormatIcon';
import TournamentTeams from './teams/TournamentTeams';
import TournamentStandingTab from '../TournamentStandingTab';
import TournamentRoundsTab from '../TournamentRoundsTab';
import CalcuttaPlayoffs from '../CalcuttaPlayoffs';
import TournamentSchedule from '../TournamentSchedule';
import MatchDetailModal from '../MatchDetailModal';
import ScoreModal from '../ScoreModal';
import {deleteScheduleForMatch, openReserveCourtForMatch} from '../scheduleReserve';

type StepKey =
  | 'format'
  | 'info'
  | 'teams'
  | 'rounds'
  | 'bracket'
  | 'playoffs'
  | 'schedule'
  | 'standings';

interface StepDef {
  key: StepKey;
  label: string;
}

const BASE_STEPS: {key: StepKey; label: string}[] = [
  {key: 'format', label: 'Format'},
  {key: 'info', label: 'Info & Rules'},
  {key: 'teams', label: 'Teams'},
  {key: 'rounds', label: 'Rounds'},
  {key: 'schedule', label: 'Schedule'},
  {key: 'standings', label: 'Standing'},
];

function buildSteps(tournamentType: string, teamSize?: number): StepDef[] {
  const isElimination =
    tournamentType === 'single_elimination' ||
    tournamentType === 'double_elimination';
  const isRotate = tournamentType === 'round_robin_rotate';
  const isRoundRobinPlayoff =
    tournamentType === 'round_robin_single' ||
    tournamentType === 'round_robin_double';
  const isCalcutta = tournamentType === 'calcutta';

  const base = BASE_STEPS.map(s => {
    if (s.key === 'teams') {
      return {...s, label: teamSize == 1 || isRotate ? 'Players' : 'Teams'};
    }
    if (s.key === 'rounds') {
      return {...s, label: isElimination ? 'Bracket' : 'Rounds'};
    }
    return s;
  });

  const withBracket = isRoundRobinPlayoff
    ? base.flatMap(s =>
        s.key === 'rounds'
          ? [s, {key: 'bracket' as StepKey, label: 'Bracket'}]
          : [s],
      )
    : base;

  return isCalcutta
    ? withBracket.flatMap(s =>
        s.key === 'schedule'
          ? [{key: 'playoffs' as StepKey, label: 'Playoffs'}, s]
          : [s],
      )
    : withBracket;
}

const fetchTournamentData = async (eventId: number, type: string) => {
  switch (type) {
    case 'single_elimination':
      return getSingleEliminationTournamentAction(eventId);
    case 'double_elimination':
      return getDoubleEliminationTournamentAction(eventId);
    case 'round_robin':
      return getRoundRobinTournamentAction(eventId);
    case 'round_robin_rotate':
      return getRoundRobinRotateTournamentAction(eventId);
    case 'round_robin_single':
    case 'round_robin_double':
      return getPlayOffTournamentAction(eventId);
    case 'calcutta':
      return getCalcuttaTournamentAction(eventId);
    default:
      return getSingleEliminationTournamentAction(eventId);
  }
};

const ChevronLeft = () => (
  <Svg width={normalize(24)} height={normalize(24)} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15 6l-6 6 6 6"
      stroke={myColors.primary}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function TournamentManage() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();
  const clubInfo = useAppSelector(s => s.clubReducer.clubInfo);
  const me = useAppSelector(s => s.userReducer.userInfo);

  const routeEventId: number | undefined =
    route.params?.eventId ?? route.params?.id;
  const onDone = route.params?.onDone;

  const [createdId, setCreatedId] = useState<number | undefined>();
  const eventId = routeEventId ?? createdId;
  const isCreate = !routeEventId;

  const {waiver, setWaiver, persistWaiver, removeWaiver, removing, dirty: waiverDirty} =
    useEventWaiver({eventId, clubId: clubInfo?.id});

  const [stepIndex, setStepIndex] = useState(0);
  const [stepMenuVisible, setStepMenuVisible] = useState(false);
  const waiverSaveFailedRef = useRef(false);
  const teamsFlushRef = useRef<(() => Promise<boolean>) | null>(null);
  const registerTeamsFlush = useCallback((fn: (() => Promise<boolean>) | null) => {
    teamsFlushRef.current = fn;
  }, []);

  const [event, setEvent] = useState<any>(null);
  const [tournamentData, setTournamentData] = useState<any>(null);
  const [bracketData, setBracketData] = useState<any>(null);
  const [games, setGames] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);

  const [loading, setLoading] = useState(!isCreate);
  const [loadingBracket, setLoadingBracket] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const [info, setInfo] = useState<TournamentInfoState>({
    name: '',
    cost: '0',
    rules: '',
    maxSet: '3',
    startDate: moment().format('YYYY-MM-DD'),
    endDate: '',
  });
  // Snapshot of the last loaded/saved info form, to detect unsaved edits.
  const savedInfoRef = useRef<TournamentInfoState | null>(null);
  const withoutLinkToken = ({
    enrollmentLinkToken: _token,
    ...rest
  }: TournamentInfoState) => rest;
  const infoFormDirty =
    savedInfoRef.current != null &&
    JSON.stringify(withoutLinkToken(info)) !==
      JSON.stringify(withoutLinkToken(savedInfoRef.current));
  const infoDirty = infoFormDirty || waiverDirty;
  const [format, setFormat] = useState<string>('');
  const [teamCount, setTeamCount] = useState('');
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const [detailMatch, setDetailMatch] = useState<any>(null);
  const [scoreMatch, setScoreMatch] = useState<any>(null);

  const tournamentType = event?.tournamentType || format || '';
  const isCalcutta = tournamentType === 'calcutta';
  const isRotate = tournamentType === 'round_robin_rotate';
  const clearError = (k: string) => setErrors(p => ({...p, [k]: false}));

  const userInfo: any[] = tournamentData?.config?.userInfo ?? [];
  const currentUserId: number = me?.userId;

  const handleSchedule = (match: any) =>
    openReserveCourtForMatch({
      navigation,
      match,
      userInfo,
      clubId: clubInfo?.id,
      onDone: onRefresh,
    });

  const handleDeleteSchedule = (match: any) => {
    Alert.alert(
      'Delete Schedule',
      'This will cancel the court reservation and remove the schedule for this match. Are you sure?',
      [
        {text: t('cancel') || 'Cancel', style: 'cancel'},
        {
          text: t('delete') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteScheduleForMatch({
                match,
                clubId: clubInfo?.id,
                onDone: onRefresh,
              });
              Toast.show({
                type: 'success',
                text1: 'Schedule deleted successfully',
              });
            } catch (e) {
              Toast.show({
                type: 'error',
                text1: 'Failed to delete schedule',
              });
            }
          },
        },
      ],
    );
  };

  const teamSize = useMemo(
    () =>
      event?.teamSize ??
      EVENT_TYPES.find(x => x.id == parseInt(info.type || '0', 10))?.size,
    [event?.teamSize, info.type],
  );

  // Jump to a requested step on open (e.g. "Manage Players" → Teams), once.
  const initialTab: StepKey | undefined = route.params?.initialTab;
  const appliedInitialTab = useRef(false);

  const steps = useMemo(
    () => buildSteps(tournamentType, teamSize),
    [tournamentType, teamSize],
  );
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const activeTab = steps[safeIndex]?.key ?? 'format';
  const nextLabel = steps[safeIndex + 1]?.label;
  const maxReachableIndex = maxReachableStepIndex({
    stepCount: steps.length,
    currentIndex: safeIndex,
    hasEvent: !!eventId,
    isCreate: !eventId,
    formatChosen: !!format,
    formatChanged: !!event?.tournamentType && event.tournamentType !== format,
  });

  useEffect(() => {
    if (appliedInitialTab.current || !initialTab || steps.length === 0) {
      return;
    }
    const idx = steps.findIndex(s => s.key === initialTab);
    if (idx >= 0) {
      setStepIndex(idx);
      appliedInitialTab.current = true;
    }
  }, [initialTab, steps]);

  /* ----------------------------- loaders ----------------------------- */

  const populateInfo = useCallback((ev: any) => {
    const typeId = EVENT_TYPES.find(
      x => x.gender == ev.genderCode && x.size == ev.teamSize,
    )?.id;
    const next: TournamentInfoState = {
      name: ev.name ?? '',
      sport: ev.sportId?.toString(),
      type: typeId?.toString(),
      levelFrom: ev.levelMinId?.toString(),
      levelTo: ev.levelMaxId?.toString(),
      cost: ev.cost != null ? String(ev.cost) : '0',
      rules: ev.description ?? '',
      maxSet: ev.maxSet ? String(ev.maxSet) : '3',
      startDate: ev.startDate
        ? moment.unix(ev.startDate).format('YYYY-MM-DD')
        : moment().format('YYYY-MM-DD'),
      endDate: ev.endDate ? moment.unix(ev.endDate).format('YYYY-MM-DD') : '',
      instructorIds: (ev.instructors ?? [])
        .map((i: any) => i.instructorId ?? i.id)
        .filter(Boolean),
      finalSetTiebreaker: !!ev.finalSetTiebreaker,
      tiebreakerType: ev.tiebreakerType ?? '10',
      nonPointTiebreaker: !!ev.nonPointTiebreaker,
      imageUri: ev.imageLinks?.files?.[0]?.link,
      ...readEventVisibility(ev),
      recurrence: recurrenceFromEvent(ev),
    };
    setInfo(next);
    savedInfoRef.current = next;
    setFormat(ev.tournamentType ?? '');
    if (ev.tournamentTeamCount) setTeamCount(String(ev.tournamentTeamCount));
  }, []);

  const loadEvent = useCallback(
    async (id: number) => {
      const res = await getLeagueAction(id);
      const ev = res?.data?.[0] ?? res?.data ?? res;
      if (ev) {
        // keep event-level config (enrolled players' userInfo incl. gender)
        const withConfig = res?.config ? {...ev, config: res.config} : ev;
        setEvent(withConfig);
        populateInfo(ev);
      }
      return ev;
    },
    [populateInfo],
  );

  const loadBracket = useCallback(async (id: number, type: string) => {
    if (!type) return;
    setLoadingBracket(true);
    try {
      const [bracketRes, gamesRes, teamsRes] = await Promise.all([
        fetchTournamentData(id, type),
        getTournamentGamesAction(id),
        getLeagueTeamsAction(id),
      ]);
      if (bracketRes) {
        setTournamentData(bracketRes);
        setBracketData(mapTournamentDataToBracket(bracketRes));
      }
      setGames(gamesRes?.data ?? (Array.isArray(gamesRes) ? gamesRes : []));
      const list = Array.isArray(teamsRes)
        ? teamsRes
        : teamsRes?.teams ?? teamsRes?.data ?? [];
      setTeams(list);
    } finally {
      setLoadingBracket(false);
    }
  }, []);

  useEffect(() => {
    if (isCreate) return;
    (async () => {
      setLoading(true);
      const ev = await loadEvent(routeEventId as number);
      setLoading(false);
      if (ev?.tournamentType) {
        await loadBracket(routeEventId as number, ev.tournamentType);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = useCallback(async () => {
    if (!eventId) return;
    setRefreshing(true);
    const ev = await loadEvent(eventId);
    if (ev?.tournamentType) await loadBracket(eventId, ev.tournamentType);
    setRefreshing(false);
  }, [eventId, loadEvent, loadBracket]);

  const handleDeleteScore = useCallback(
    (match: any) => {
      if (!match?.id) return;
      Alert.alert(
        t('delete_score') || 'Delete Score',
        t('delete_score_confirm') ||
          'Are you sure you want to delete this score?',
        [
          {text: t('cancel') || 'Cancel', style: 'cancel'},
          {
            text: t('delete') || 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteGameScoreAction(match.id);
                Toast.show({
                  type: 'success',
                  text1: t('score_deleted') || 'Score deleted successfully',
                });
                await onRefresh();
              } catch (e) {
                Toast.show({
                  type: 'error',
                  text1: t('failed_delete_score') || 'Failed to delete score',
                });
              }
            },
          },
        ],
      );
    },
    [t, onRefresh],
  );

  /* ----------------------------- mutations ----------------------------- */

  const validateInfo = () => {
    const next: Record<string, boolean> = {};
    if (!info.name.trim()) next.name = true;
    if (!info.sport) next.sport = true;
    if (!info.type) next.type = true;
    if (!info.levelFrom) next.levelFrom = true;
    if (!info.levelTo) next.levelTo = true;
    if (!info.cost || !COST_RE.test(info.cost)) next.cost = true;
    if (isVisibilityPasswordMissing(info.visibility)) {
      next.enrollmentLinkPassword = true;
    }
    if (
      info.recurrence &&
      !isRecurrenceValid(info.recurrence, info.startDate, info.endDate)
    ) {
      next.recurrence = true;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildEventForm = (status?: number) => {
    const typeData = EVENT_TYPES.find(
      x => x.id == parseInt(info.type || '0', 10),
    );
    const startStr = `${info.startDate} 00:00`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endStr = info.endDate ? `${info.endDate} 23:59` : undefined;
    const endUnix = endStr ? moment(endStr, 'YYYY-MM-DD HH:mm').unix() : undefined;

    const form = new FormData();
    form.append('name', info.name.trim());
    form.append('eventCategoryId', 6 as any);
    form.append('leagueType', 'tournament');
    form.append('tournamentType', format);
    form.append('private', 0 as any);
    form.append('cost', info.cost);
    form.append('capacity', 0 as any);
    form.append('sportId', (info.sport || '') as any);
    form.append('levelMinId', (info.levelFrom || '') as any);
    form.append('levelMaxId', (info.levelTo || '') as any);
    form.append('teamSize', (typeData?.size ?? 1) as any);
    form.append('genderCode', typeData?.gender ?? 'A');
    const maxSet = parseInt(info.maxSet, 10) || 1;
    form.append('maxSet', maxSet as any);
    form.append(
      'finalSetTiebreaker',
      (maxSet === 1 || isCalcutta ? false : !!info.finalSetTiebreaker) as any,
    );
    form.append(
      'tiebreakerType',
      !isCalcutta ? 'none' : info.tiebreakerType || '10',
    );
    form.append(
      'nonPointTiebreaker',
      (maxSet === 1 && isCalcutta ? !!info.nonPointTiebreaker : false) as any,
    );
    form.append('startDate', startUnix as any);
    form.append('startDateString', startStr);
    if (endUnix) {
      form.append('endDate', endUnix as any);
      form.append('endDateString', endStr as string);
    }
    form.append('facilityId', (clubInfo?.id || '') as any);
    if (info.rules) form.append('description', info.rules);
    (info.instructorIds ?? []).forEach(id =>
      form.append('instructorIds[]', id as any),
    );
    if (info.imageFile) form.append('files', info.imageFile as any);
    appendVisibilityToForm(form, info.visibility);
    appendRecurrenceToForm(form, info.recurrence, info.startDate, info.endDate);
    if (status != null) form.append('status', status as any);
    return form;
  };

  // create the event (create mode) and return its id
  const createEvent = async (status?: number): Promise<number | undefined> => {
    const res: any = await addEventAction({
      clubId: clubInfo?.id || 0,
      data: buildEventForm(status),
    });
    const newId = res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
    if (newId) {
      setCreatedId(newId);
      waiverSaveFailedRef.current = !(await persistWaiver(newId));
      await persistEventAccessLink(
        newId,
        info.visibility,
        t('enrollment_link_save_failed'),
      );
      await loadEvent(newId);
    }
    return newId;
  };

  const saveInfoEdit = async () => {
    if (!eventId) return false;
    const typeData = EVENT_TYPES.find(
      x => x.id == parseInt(info.type || '0', 10),
    );
    const startStr = `${info.startDate} 00:00`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endStr = info.endDate ? `${info.endDate} 23:59` : undefined;
    const endUnix = endStr ? moment(endStr, 'YYYY-MM-DD HH:mm').unix() : undefined;
    const maxSet = parseInt(info.maxSet, 10) || 1;
    const payload: any = {
      name: info.name.trim(),
      private: 0,
      cost: info.cost,
      sportId: parseInt(info.sport || '0', 10),
      teamSize: typeData?.size ?? 1,
      genderCode: typeData?.gender ?? 'A',
      levelMinId: parseInt(info.levelFrom || '0', 10),
      levelMaxId: parseInt(info.levelTo || '0', 10),
      startDate: startUnix,
      startDateString: startStr,
      description: info.rules,
      leagueType: 'tournament',
      tournamentType,
      instructorIds: info.instructorIds ?? [],
      maxSet,
      finalSetTiebreaker:
        maxSet === 1 || isCalcutta ? false : !!info.finalSetTiebreaker,
      tiebreakerType: !isCalcutta ? 'none' : info.tiebreakerType || '10',
      nonPointTiebreaker:
        maxSet === 1 && isCalcutta ? !!info.nonPointTiebreaker : false,
      ...visibilityPayloadFields(info.visibility ?? DEFAULT_EVENT_VISIBILITY),
      ...recurrenceJsonFields(info.recurrence, info.startDate, info.endDate),
    };
    if (endUnix) {
      payload.endDate = endUnix;
      payload.endDateString = endStr;
    }
    const res = await editEventAction({
      clubId: clubInfo?.id || 0,
      eventId,
      data: payload,
    });
    if (res) {
      if (info.imageFile) {
        await addEventImageAction(eventId, info.imageFile);
      }
      await persistEventAccessLink(
        eventId,
        info.visibility,
        t('enrollment_link_save_failed'),
      );
      waiverSaveFailedRef.current = !(await persistWaiver(eventId));
      await loadEvent(eventId);
    }
    return !!res;
  };

  const generateBracket = async () => {
    if (!eventId) return;
    const count = parseInt(teamCount || '0', 10);
    if (count <= 1) {
      Toast.show({
        type: 'error',
        text2: t('invalid_team_count') || 'Enter a valid team count',
      });
      return;
    }
    setGenerating(true);
    try {
      await updateTournamentSettingsAction(eventId, {tournamentTeamCount: count});
      await fillTournamentBracketAction(eventId, tournamentType);
      Toast.show({
        type: 'success',
        text2: t('bracket_generated') || 'Bracket generated',
      });
      const ev = await loadEvent(eventId);
      if (ev?.tournamentType) await loadBracket(eventId, ev.tournamentType);
      onDone?.();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setGenerating(false);
    }
  };

  const autoAssign = async () => {
    if (!eventId) return;
    setAssigning(true);
    try {
      if (isRotate) await fillRoundRobinRotateTeamsAction(eventId);
      else await fillTournamentBracketAction(eventId, tournamentType);
      Toast.show({
        type: 'success',
        text2: t('players_assigned') || 'Players assigned',
      });
      await loadBracket(eventId, tournamentType);
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setAssigning(false);
    }
  };

  /* ----------------------------- footer nav ----------------------------- */

  const close = () => {
    onDone?.();
    navigation.goBack();
  };

  const goBack = () => {
    if (safeIndex === 0) close();
    else setStepIndex(safeIndex - 1);
  };

  const saveDraft = async () => {
    if (!format) {
      Toast.show({type: 'error', text2: t('select_format') || 'Select a format'});
      return;
    }
    if (!validateInfo()) {
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      setStepIndex(steps.findIndex(s => s.key === 'info'));
      return;
    }
    setBusy(true);
    try {
      const id = eventId ? eventId : await createEvent(2);
      if (!eventId && id) {
        Toast.show({type: 'success', text2: t('draft_saved') || 'Draft saved'});
      }
      onDone?.();
      navigation.goBack();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setBusy(false);
    }
  };

  const advance = () => {
    if (safeIndex >= steps.length - 1) close();
    else setStepIndex(safeIndex + 1);
  };

  // Info step Save — persists without advancing (creates the event in create mode).
  const saveInfo = async (): Promise<boolean> => {
    if (!validateInfo()) {
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return false;
    }
    setSaving(true);
    try {
      if (!eventId) {
        const id = await createEvent();
        if (!id) {
          Toast.show({
            type: 'error',
            text2: t('error_occurred') || 'Could not create tournament',
          });
          return false;
        }
      } else {
        await saveInfoEdit();
      }
      // createEvent / saveInfoEdit both reload the event → populateInfo refreshes
      // the saved snapshot, so the form is no longer dirty.
      Toast.show({type: 'success', text2: t('saved') || 'Saved'});
      onDone?.();
      return true;
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      return false;
    } finally {
      setSaving(false);
    }
  };

  // When the info form has unsaved edits, prompt before navigating away.
  const guardUnsavedInfo = (proceed: () => void) => {
    if (activeTab !== 'info' || !infoDirty) {
      proceed();
      return;
    }
    Alert.alert(
      t('unsaved_changes') || 'Unsaved changes',
      t('unsaved_changes_msg') ||
        'You have unsaved changes. Do you want to save them?',
      [
        {text: t('cancel') || 'Cancel', style: 'cancel'},
        {
          text: t('discard') || 'Discard',
          style: 'destructive',
          onPress: proceed,
        },
        {
          text: t('save') || 'Save',
          onPress: async () => {
            const ok = await saveInfo();
            if (ok) {
              proceed();
            }
          },
        },
      ],
    );
  };

  // Publish (status 1) / Unpublish → save as draft (status 2). Mirrors web
  // publishEvent / saveEventAsDraft.
  const setPublishStatus = async (status: number) => {
    if (!eventId) {
      return;
    }
    setBusy(true);
    try {
      const res = await editEventAction({
        clubId: clubInfo?.id || 0,
        eventId,
        // status is validated against EventStatusEnum ('0'|'1'|'2') with no
        // transform pipe — must be sent as a string or IsIn rejects it (400).
        data: {status: String(status)},
      });
      if (res) {
        await loadEvent(eventId);
        Toast.show({
          type: 'success',
          text2:
            status === 1
              ? t('tournament_published') || 'Tournament published'
              : t('tournament_unpublished') || 'Tournament unpublished',
        });
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: t('error_occurred') || 'An error occurred',
      });
    } finally {
      setBusy(false);
    }
  };

  const runContinue = async () => {
    if (activeTab === 'format') {
      if (!format) {
        Toast.show({
          type: 'error',
          text2: t('select_format') || 'Select a format',
        });
        return;
      }
      if (
        eventId &&
        event?.tournamentType &&
        event.tournamentType !== format
      ) {
        setBusy(true);
        try {
          const updated = await updateTournamentTypeAction(eventId, format);
          if (!updated) {
            Toast.show({
              type: 'error',
              text2: t('error_occurred') || 'An error occurred',
            });
            return;
          }
          await loadEvent(eventId);
          onDone?.();
        } catch (e) {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
          return;
        } finally {
          setBusy(false);
        }
      }
      advance();
      return;
    }

    // Info step: create the event (create mode) — or persist edits — then move
    // on to the rest of the wizard in edit mode, mirroring the web flow.
    if (activeTab === 'info') {
      if (!validateInfo()) {
        Toast.show({
          type: 'error',
          text2: t('please_fill_all_fields') || 'Please fill all required fields',
        });
        return;
      }
      setBusy(true);
      try {
        waiverSaveFailedRef.current = false;
        if (!eventId) {
          // Create unpublished (draft, status 2) — admin publishes later.
          const id = await createEvent(2);
          if (!id) {
            Toast.show({
              type: 'error',
              text2: t('error_occurred') || 'Could not create tournament',
            });
            return;
          }
          onDone?.();
          Toast.show({
            type: 'success',
            text2: t('tournament_created') || 'Tournament created',
          });
        } else if (infoDirty) {
          const saved = await saveInfoEdit();
          if (!saved) {
            Toast.show({
              type: 'error',
              text2: t('error_occurred') || 'An error occurred',
            });
            return;
          }
          onDone?.();
        }
        if (waiverSaveFailedRef.current) return;
        advance();
      } catch (e) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      } finally {
        setBusy(false);
      }
      return;
    }

    if (activeTab === 'teams') {
      setBusy(true);
      try {
        const saved = (await teamsFlushRef.current?.()) ?? true;
        if (!saved) return;
      } finally {
        setBusy(false);
      }
    }

    advance();
  };

  const continuingRef = useRef(false);
  const onContinue = async () => {
    if (continuingRef.current) return;
    continuingRef.current = true;
    try {
      await runContinue();
    } finally {
      continuingRef.current = false;
    }
  };

  /* ----------------------------- content ----------------------------- */

  const renderContent = () => {
    switch (activeTab) {
      case 'format':
        return (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.padded}>
            {TOURNAMENT_FORMATS.map(f => {
              const selected = format === f.key;
              return (
                <Pressable
                  key={f.key}
                  style={[styles.formatCard, selected && styles.formatCardActive]}
                  onPress={() => setFormat(f.key)}>
                  <View style={styles.formatHeader}>
                    <TournamentFormatIcon formatKey={f.key} />
                    <Text style={styles.formatTitle}>{f.label}</Text>
                    {selected ? (
                      <View style={styles.checkCircle}>
                        <Text style={styles.checkTxt}>✓</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.formatDesc}>{f.desc}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        );

      case 'info':
        return (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.padded}>
            <TournamentInfoFields
              state={info}
              setState={setInfo}
              errors={errors}
              clearError={clearError}
              tournamentType={tournamentType}
              event={event}
              eventId={eventId}
              isPublished={isPublished}
              showRecurrence
            />
            <TournamentWaiverSection
              waiver={waiver}
              removing={removing}
              onChange={updater => setWaiver(updater)}
              onRemove={removeWaiver}
              onOpenEditor={() =>
                navigation.navigate('AddEditEventWaiver', {
                  initialWaiver: waiver,
                  onSave: (w: any) => setWaiver(w),
                })
              }
            />
          </ScrollView>
        );

      case 'teams':
        return (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.padded}>
            <TournamentTeams
              event={event}
              tournamentData={tournamentData}
              onChanged={onRefresh}
              registerFlush={registerTeamsFlush}
              onManagePlayers={() =>
                navigation.navigate('ManageLeaguePlayers', {
                  eventId: eventId as number,
                  onDone: onRefresh,
                  capacity: event?.capacity,
                  eventGenderCode: event?.genderCode,
                  teamSize: event?.teamSize,
                  tournamentType: event?.tournamentType,
                  eventName: event?.name,
                })
              }
            />
          </ScrollView>
        );

      case 'playoffs':
        return (
          <ScrollView
            style={styles.fill}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={myColors.primary}
              />
            }>
            <CalcuttaPlayoffs
              event={event}
              tournamentData={tournamentData}
              games={games}
              userInfo={userInfo}
              eventId={eventId}
              clubId={clubInfo?.id}
              admin
              isLoading={loadingBracket}
              onRefresh={onRefresh}
            />
          </ScrollView>
        );

      case 'rounds':
      case 'bracket':
        return (
          <ScrollView
            style={styles.fill}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={myColors.primary}
              />
            }>
            <TournamentRoundsTab
              bracketData={bracketData}
              tournamentType={tournamentType}
              userInfo={userInfo}
              isLoading={loadingBracket}
              view={activeTab === 'bracket' ? 'bracket' : 'rounds'}
              maxSet={event?.maxSet}
              teamSize={teamSize}
              onMatchPress={setDetailMatch}
            />
          </ScrollView>
        );

      case 'schedule':
        return (
          <TournamentSchedule
            games={games}
            userInfo={userInfo}
            isLoading={loadingBracket}
            tournamentType={tournamentType}
            event={event}
            bracketData={bracketData}
            isAdmin
            onRefresh={onRefresh}
          />
        );

      case 'standings':
      default:
        return (
          <ScrollView
            style={styles.fill}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={myColors.primary}
              />
            }>
            <TournamentStandingTab
              bracketData={bracketData}
              tournamentData={tournamentData}
              tournamentType={tournamentType}
              event={event}
              userInfo={userInfo}
              isLoading={loadingBracket}
            />
          </ScrollView>
        );
    }
  };

  // Draft only before the tournament is saved (new, not yet created). Once it
  // exists, publish/unpublish replaces it.
  const showDraft = !eventId && (activeTab === 'format' || activeTab === 'info');
  const showPublishToggle = !!eventId;
  const isPublished = String(event?.status) === '1';
  const isLastStep = safeIndex >= steps.length - 1;

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {isCreate
            ? t('add_new_tournament') || 'Add a New Tournament'
            : event?.name || t('tournament') || 'Tournament'}
        </Text>
        <Pressable
          onPress={close}
          style={styles.closeBtn}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <CloseSvg />
        </Pressable>
      </View>

      <Pressable
        disabled={loading}
        onPress={() => setStepMenuVisible(true)}
        accessibilityRole="button"
        accessibilityLabel="Steps">
        <TournamentStepper
          current={safeIndex + 1}
          total={steps.length}
          currentLabel={steps[safeIndex]?.label}
          nextLabel={nextLabel}
        />
      </Pressable>

      <View style={styles.divider} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      ) : (
        <View style={styles.content}>{renderContent()}</View>
      )}

      {/* Footer */}
      <View style={[styles.footer, {paddingBottom: insets.bottom || normalize(8)}]}>
        <Pressable
          onPress={() => guardUnsavedInfo(goBack)}
          style={styles.backBtn}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <ChevronLeft />
        </Pressable>
        <View style={{flex: 1}} />
        {showDraft && (
          <Pressable
            style={[styles.draftBtn, (busy || saving) && {opacity: 0.6}]}
            disabled={busy || saving}
            onPress={saveDraft}>
            <Text style={styles.draftTxt}>{t('draft') || 'Draft'}</Text>
          </Pressable>
        )}
        {activeTab === 'info' && (
          <Pressable
            style={[styles.draftBtn, (busy || saving) && {opacity: 0.6}]}
            disabled={busy || saving}
            onPress={saveInfo}>
            {saving ? (
              <ActivityIndicator size="small" color={myColors.primary} />
            ) : (
              <Text style={styles.draftTxt}>{t('save') || 'Save'}</Text>
            )}
          </Pressable>
        )}
        {showPublishToggle &&
          (isPublished ? (
            <Pressable
              style={[styles.draftBtn, (busy || saving) && {opacity: 0.6}]}
              disabled={busy || saving}
              onPress={() => guardUnsavedInfo(() => setPublishStatus(2))}>
              {busy ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text style={styles.draftTxt}>
                  {t('unpublish') || 'Unpublish'}
                </Text>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={[styles.continueBtn, (busy || saving) && {opacity: 0.6}]}
              disabled={busy || saving}
              onPress={() => guardUnsavedInfo(() => setPublishStatus(1))}>
              {busy ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.continueTxt}>
                  {t('publish') || 'Publish'}
                </Text>
              )}
            </Pressable>
          ))}
        <Pressable
          style={[styles.continueBtn, (busy || saving) && {opacity: 0.6}]}
          disabled={busy || saving}
          onPress={() =>
            activeTab === 'info' ? onContinue() : guardUnsavedInfo(onContinue)
          }>
          <Text style={styles.continueTxt}>
            {isLastStep ? t('done') || 'Done' : t('continue') || 'Continue'}
          </Text>
        </Pressable>
      </View>

      <MatchDetailModal
        visible={!!detailMatch}
        match={detailMatch}
        userInfo={userInfo}
        currentUserId={currentUserId}
        tournamentType={tournamentType}
        event={event}
        bracketData={bracketData}
        isAdmin
        onClose={() => setDetailMatch(null)}
        onSchedule={handleSchedule}
        onScore={m => setScoreMatch(m)}
        onDeleteScore={m => {
          setDetailMatch(null);
          handleDeleteScore(m);
        }}
        onDeleteSchedule={handleDeleteSchedule}
      />
      <ScoreModal
        visible={!!scoreMatch}
        match={scoreMatch}
        userInfo={userInfo}
        tournamentType={tournamentType}
        maxSet={event?.maxSet ?? 3}
        event={event}
        onClose={() => setScoreMatch(null)}
        onSuccess={() => {
          setScoreMatch(null);
          onRefresh();
        }}
      />
      <Modal
        useNativeDriver
        animationIn="slideInUp"
        animationOut="slideOutDown"
        isVisible={stepMenuVisible}
        onBackdropPress={() => setStepMenuVisible(false)}
        onBackButtonPress={() => setStepMenuVisible(false)}
        style={styles.stepMenuWrapper}>
        <View style={[styles.stepMenuContainer, {paddingBottom: normalize(16) + insets.bottom}]}>
          <View style={styles.stepMenuHeader}>
            <Text style={styles.stepMenuTitle}>Steps</Text>
            <Pressable onPress={() => setStepMenuVisible(false)} hitSlop={8}>
              <CloseSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
          </View>
          {steps.map((step, index) => {
            const locked = index > maxReachableIndex;
            return (
              <Pressable
                key={step.key}
                disabled={locked}
                style={styles.stepMenuOption}
                onPress={() => {
                  setStepMenuVisible(false);
                  if (index !== safeIndex) guardUnsavedInfo(() => setStepIndex(index));
                }}>
                <Text
                  style={[
                    styles.stepMenuOptionTxt,
                    safeIndex === index && styles.stepMenuOptionTxtActive,
                    locked && styles.stepMenuOptionTxtLocked,
                  ]}>
                  {index + 1}. {step.label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable style={styles.stepMenuCancel} onPress={() => setStepMenuVisible(false)}>
            <Text style={styles.stepMenuCancelTxt}>{t('cancel') || 'Cancel'}</Text>
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(40),
  },
  content: {flex: 1, backgroundColor: myColors.white},
  padded: {padding: normalize(16), paddingBottom: normalize(32)},

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
    paddingBottom: normalize(8),
  },
  headerTitle: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(22),
    color: myColors.neutral40,
  },
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: normalize(8),
  },

  divider: {height: 1, backgroundColor: myColors.neutral90, width: '100%'},
  stepMenuWrapper: {justifyContent: 'flex-end', margin: 0},
  stepMenuContainer: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingTop: normalize(16),
    paddingHorizontal: normalize(20),
  },
  stepMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  stepMenuTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
    flex: 1,
    marginRight: normalize(12),
  },
  stepMenuOption: {
    paddingVertical: normalize(14),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
  },
  stepMenuOptionTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  stepMenuOptionTxtActive: {color: myColors.primary},
  stepMenuOptionTxtLocked: {opacity: 0.4},
  stepMenuCancel: {
    paddingVertical: normalize(14),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
    alignItems: 'center',
    marginTop: normalize(4),
  },
  stepMenuCancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },

  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  hint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginVertical: normalize(8),
  },
  input: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  outlineBtn: {
    marginTop: normalize(4),
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },

  formatCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(12),
    padding: normalize(14),
    marginBottom: normalize(12),
  },
  formatCardActive: {
    borderColor: myColors.primary,
    borderWidth: 1.5,
  },
  formatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  formatTitle: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  checkCircle: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkTxt: {color: '#fff', fontFamily: font[700], fontSize: normalize(13)},
  formatDesc: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    marginTop: normalize(10),
    lineHeight: normalize(20),
  },
  teamRow: {
    paddingVertical: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  teamName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: normalize(8),
    rowGap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    backgroundColor: myColors.white,
  },
  backBtn: {
    width: normalize(40),
    height: normalize(44),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  draftBtn: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(8),
    borderRadius: 4,
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  continueBtn: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    borderRadius: 4,
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: '#fff',
  },
});
