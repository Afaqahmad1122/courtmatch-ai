import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import MyHeader from '../../components/MyHeader';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import InitialsAvatar from '../../components/InitialsAvatar';
import ROW from '../../components/ROW';
import TitleText from '../../components/TitleText';
import Button from '../../components/Button';
import SportPlaceholder from '../../components/SportPlaceholder';
import {
  CatSvg,
  ChartSvg,
  CloseSvg,
  EditSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  RulesSvg,
  WaitlistSvg,
  ChatBubbleSvg,
  RankDownSvg,
  RankUpSvg,
} from '../../assets/icons';
import ManageWaitlistModal from '../../components/ManageWaitlistModal';
import {createChat} from '../../services/V1/Chat';
import {useGlobalStyles} from '../../constants/golobalStyle';
import {useAppSelector} from '../../redux/hooks';
import {
  createLadderChallengeAction,
  getAdditionalWaiversAction,
  getLadderChallengesAction,
  getLadderMatchHistoryAction,
  getLadderScoreboardAction,
  getLeagueAction,
} from '../../services/V1/actions';
import {evaluateLadderChallengeRules} from '../../utils/ladderChallengeRules';
import HtmlText from '../../components/HtmlText';
import {Svg, Path} from 'react-native-svg';
import {BronzeMedal, GoldMedal, SilverMedal} from '../tournaments/StandingMedals';
import LadderChallengesPanel from './LadderChallengesPanel';
import ScoreModal from '../tournaments/ScoreModal';
import {challengeToMatch} from './challengeUtils';
import EventLinkPasswordGate from '../../components/EventLinkPasswordGate';
import { useEventLinkAccessGate } from '../../hooks/useEventLinkAccessGate';
import {
  getResourcesCourtsAction,
  scheduleChallengeAction,
} from '../../services/V1/actions';

type Tab = 'standings' | 'challenges' | 'history';

const ROW_BG: Record<number, string> = {
  1: '#FFFAEB',
  2: '#F6F8FB',
  3: '#FFF3EB',
};

function RankBadge({pos}: {pos: number; hasActivity: boolean}) {
  if (pos === 1) {
    return <GoldMedal width={32} height={32} />;
  }
  if (pos === 2) {
    return <SilverMedal width={32} height={32} />;
  }
  if (pos === 3) {
    return <BronzeMedal width={32} height={32} />;
  }
  return (
    <View style={styles.rankBox}>
      <Text style={styles.rankTxt}>{pos}</Text>
    </View>
  );
}

function LadderDetailContent() {
  const {t} = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const globalStyles = useGlobalStyles();
  const me = useAppSelector(s => s.userReducer.userInfo);
  const {clubInfo, sports, sportsLevel} = useAppSelector(s => s.clubReducer);
  const currentUserId: number = me?.userId;

  const eventId: number = route.params?.id ?? route.params?.eventId;
  const isAdmin: boolean = !!route.params?.isAdmin;

  const [tab, setTab] = useState<Tab>('standings');
  const [event, setEvent] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [userInfo, setUserInfo] = useState<any[]>([]);
  const [eventUserInfo, setEventUserInfo] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [challengingKey, setChallengingKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [issuePreset, setIssuePreset] = useState<{
    challengerUserId?: number;
    challengedUserId?: number;
  } | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [scoreTarget, setScoreTarget] = useState<any>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [ladderWaiver, setLadderWaiver] = useState<any>(null);
  const [showWaiver, setShowWaiver] = useState(false);
  const [waitlistVisible, setWaitlistVisible] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);

  const sportName = sports?.find((x: any) => x.id == event?.sportId)?.name || '';
  const levelMin = sportsLevel?.find(
    (x: any) => x.sportId == event?.sportId && x.id == event?.levelMinId,
  );
  const levelMax = sportsLevel?.find(
    (x: any) => x.sportId == event?.sportId && x.id == event?.levelMaxId,
  );
  const levelText = levelMin && levelMax ? `${levelMin.name} - ${levelMax.name}` : '';
  const genderLabel =
    event?.genderCode === 'M'
      ? `Men's ${event?.teamSize === 1 ? 'Singles' : 'Doubles'}`
      : event?.genderCode === 'F'
      ? `Women's ${event?.teamSize === 1 ? 'Singles' : 'Doubles'}`
      : event?.genderCode === 'A'
      ? `Mixed ${event?.teamSize === 1 ? 'Singles' : 'Doubles'}`
      : '';

  const teamSize: number = event?.teamSize ?? route.params?.teamSize ?? 1;
  const [scoreboardCfg, setScoreboardCfg] = useState<any>(null);
  const rankingMode: 'position' | 'points' =
    scoreboardCfg?.rankingMode ?? event?.ladderRankingMode ?? 'position';
  const isPointsMode = rankingMode === 'points';

  // `silent` skips the full-screen spinner for background refreshes after an
  // action (issuing a challenge, scheduling, scoring) so the list doesn't
  // flash blank — only the very first mount shows the full loading state.
  const load = useCallback(async (opts?: {silent?: boolean}) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    const [ev, sb, mh, ch] = await Promise.all([
      getLeagueAction(eventId),
      getLadderScoreboardAction(eventId),
      getLadderMatchHistoryAction(eventId),
      getLadderChallengesAction(eventId),
    ]);
    setEvent(ev?.data?.[0] ?? ev?.data ?? ev);
    const sbRows = Array.isArray(sb) ? sb : sb?.data ?? [];
    setRows(sbRows);
    setScoreboardCfg(sb?.config ?? null);
    setUserInfo(sb?.config?.userInfo ?? ev?.config?.userInfo ?? []);
    setEventUserInfo(ev?.config?.userInfo ?? []);
    setHistory(Array.isArray(mh) ? mh : mh?.data ?? []);
    setChallenges(Array.isArray(ch) ? ch : ch?.data ?? ch?.challenges ?? []);
    if (!opts?.silent) {
      setLoading(false);
    }
  }, [eventId]);

  // Lightest possible refresh after issuing a challenge — only the
  // challenges list actually changed, no need to re-fetch event/scoreboard/
  // match history too.
  const refreshChallenges = useCallback(async () => {
    const ch = await getLadderChallengesAction(eventId);
    setChallenges(Array.isArray(ch) ? ch : ch?.data ?? ch?.challenges ?? []);
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  // Fetched once (not part of the silent-refresh cycle) — the ladder's
  // attached waiver rarely changes, no need to re-fetch on every action.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const waivers = (await getAdditionalWaiversAction({clubId: clubInfo?.id})) ?? [];
        const match = waivers.find((w: any) => {
          const type = w.appliedTo?.type ?? w.appliedToType;
          const id = w.appliedTo?.id ?? w.appliedToId;
          return type === 'event' && Number(id) === Number(eventId);
        });
        if (active) {
          setLadderWaiver(match ?? null);
        }
      } catch (e) {}
    })();
    return () => {
      active = false;
    };
  }, [eventId, clubInfo?.id]);

  const getUser = (id: any) =>
    userInfo.find((u: any) => u.id === id || u.userId === id);

  const instructors = useMemo(
    () =>
      (event?.instructors ?? []).map((i: any) => {
        const id = i.instructorId ?? i.id;
        const u =
          eventUserInfo.find((x: any) => x.id == id) ?? getUser(id);
        return {
          id,
          firstName: i.firstName ?? u?.firstName ?? '',
          lastName: i.lastName ?? u?.lastName ?? '',
          profileImage: i.profileImage ?? u?.profileImage,
        };
      }),
    [event?.instructors, userInfo, eventUserInfo],
  );

  const rowUserIds = (r: any): number[] =>
    r.userIds ?? (r.userId != null ? [r.userId] : []);

  
  const standingsRows = useMemo(() => {
    const seen = new Set<string>();
    return rows.filter(r => {
      const key = String(r.id ?? r.teamId ?? rowUserIds(r).join('-'));
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }, [rows]);

  const currentUserHasTeam = useMemo(() => {
    if (teamSize <= 1 || currentUserId == null) {
      return true;
    }
    return standingsRows.some(r => rowUserIds(r).includes(currentUserId));
  }, [standingsRows, teamSize, currentUserId]);

  // The rule engine needs the challenger's full team (not just the tapping
  // user) so doubles rank/cooldown checks compare team vs team correctly.
  const myTeamIds = useMemo(() => {
    if (currentUserId == null) {
      return [];
    }
    const row = standingsRows.find(r => rowUserIds(r).includes(currentUserId));
    return row ? rowUserIds(row) : [currentUserId];
  }, [standingsRows, currentUserId]);

  const showJoinTeamBanner =
    teamSize > 1 && !isAdmin && currentUserId != null && !currentUserHasTeam;

  const rowName = (r: any): string => {
    const ids = rowUserIds(r);
    if (ids.length === 0) {
      return r.name ?? r.teamName ?? '—';
    }
    return ids
      .map(id => {
        const u = getUser(id);
        return u
          ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim()
          : `#${id}`;
      })
      .join(' & ');
  };

  // Already fetched here for Standings — reuse in the Challenges tab instead
  // of letting it re-request event/scoreboard/match-history on tab switch.
  const sharedScoreboard = useMemo(
    () => (rows.length || scoreboardCfg ? {data: rows, config: scoreboardCfg} : null),
    [rows, scoreboardCfg],
  );

  // Web parity: tapping "Challenge" on a Standing row fires the challenge
  // immediately (no form/navigation) — the rule check is re-run defensively
  // right before the call since it already gated the button being enabled.
  const challengeRow = async (r: any) => {
    const ids = rowUserIds(r);
    const key = ids.join('-');
    if (challengingKey) {
      return;
    }
    const ruleCheck = evaluateLadderChallengeRules({
      challengerUserIds: myTeamIds,
      challengedUserIds: ids,
      eventData: event,
      scoreboard: {data: rows, config: scoreboardCfg},
      challengesData: challenges,
      matchHistoryData: history,
    });
    if (!ruleCheck.valid) {
      Toast.show({
        type: 'error',
        text2: ruleCheck.reason || t('challenge_not_allowed') || 'Challenge not allowed',
      });
      return;
    }
    const body =
      teamSize > 1
        ? {challengerUserIds: myTeamIds, challengedUserIds: ids}
        : {challengerUserId: myTeamIds[0], challengedUserId: ids[0]};
    setChallengingKey(key);
    try {
      const res = await createLadderChallengeAction(eventId, body);
      if (res) {
        Toast.show({type: 'success', text2: t('challenge_sent') || 'Challenge sent!'});
        await refreshChallenges();
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } finally {
      setChallengingKey(null);
    }
  };

  const startChat = async (userIds: number[]) => {
    if (creatingChat || userIds.length === 0) return;
    setCreatingChat(true);
    try {
      const participants = userIds.map(id => ({userId: id}));
      const res: any = await createChat({
        participants,
        facilityId: clubInfo?.id,
        eventId,
      });
      if (res?.status?.toString().startsWith('2') && res?.data?._id) {
        (navigation as any).navigate('MessageIndex', {id: res.data._id});
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setCreatingChat(false);
    }
  };

  const handleGroupChat = async () => {
    await startChat(userInfo.map((u: any) => u.id ?? u.userId));
  };

  const renderStandingRow = ({item, index}: {item: any; index: number}) => {
    const ids = rowUserIds(item);
    const firstU = getUser(ids[0]);
    const isDoublesRow = ids.length > 1;
    const isSelf = ids.includes(currentUserId);
    const baseEligible =
      !isAdmin &&
      !isSelf &&
      currentUserId != null &&
      ids.length > 0 &&
      currentUserHasTeam;
    const ruleCheck = baseEligible
      ? evaluateLadderChallengeRules({
          challengerUserIds: myTeamIds,
          challengedUserIds: ids,
          eventData: event,
          scoreboard: {data: rows, config: scoreboardCfg},
          challengesData: challenges,
          matchHistoryData: history,
        })
      : {valid: false, reason: undefined};
    const canChallenge = baseEligible && ruleCheck.valid;
    const played = item.played ?? item.stats?.totalGames ?? 0;
    const wins = item.wins ?? item.stats?.totalWins ?? 0;
    const losses = item.losses ?? item.stats?.totalLosses ?? 0;
    const totalPoints = item.totalPoints ?? item.points ?? 0;
    const pos = index + 1;
    const hasActivity =
      Number(played) > 0 ||
      Number(wins) > 0 ||
      Number(losses) > 0 ||
      Number(totalPoints) > 0;
    const rowBg = ROW_BG[pos] ?? '#fff';
    const rowKey = ids.join('-');
    const isChallenging = challengingKey === rowKey;
    const challengeDisabledByOther = challengingKey != null && !isChallenging;
    return (
      <View style={[styles.card, {backgroundColor: rowBg}]}>
        <RankBadge pos={pos} hasActivity={hasActivity} />
        <View style={styles.cardBody}>
          {isDoublesRow ? (
            ids.map(id => {
              const u = getUser(id);
              const label =
                u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || `#${id}` : `#${id}`;
              return (
                <View key={id} style={styles.playerLine}>
                  {u?.profileImage ? (
                    <FastImage style={styles.avatarSmall} source={{uri: u.profileImage}} />
                  ) : (
                    <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                  )}
                  <Text style={styles.nameSmall} numberOfLines={1}>
                    {label}
                  </Text>
                </View>
              );
            })
          ) : (
            <View style={styles.playerLine}>
              {firstU?.profileImage ? (
                <FastImage style={styles.avatar} source={{uri: firstU.profileImage}} />
              ) : (
                <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
              )}
              <Text style={styles.name} numberOfLines={1}>
                {rowName(item)}
              </Text>
            </View>
          )}
          <Text style={styles.statsLine} numberOfLines={1}>
            {t('played') || 'Played'}: {played}
            {'   '}
            {t('w_short') || 'W'}: {wins}
            {'   '}
            {t('l_short') || 'L'}: {losses}
          </Text>
        </View>
        {canChallenge ? (
          <Pressable
            style={[
              styles.challengeBtn,
              challengeDisabledByOther && styles.challengeBtnDimmed,
            ]}
            disabled={isChallenging || challengeDisabledByOther}
            onPress={() => challengeRow(item)}>
            {isChallenging ? (
              <ActivityIndicator color={myColors.primary} size="small" />
            ) : (
              <Text style={styles.challengeTxt}>{t('challenge') || 'Challenge'}</Text>
            )}
          </Pressable>
        ) : (
          <Pressable
            style={styles.challengeBtnDisabled}
            onPress={() => {
              if (baseEligible && ruleCheck.reason) {
                Toast.show({type: 'info', text2: ruleCheck.reason});
              }
            }}>
            <Text style={styles.challengeTxtDisabled}>{t('challenge') || 'Challenge'}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  /* ---------------- Match History (web-faithful) ---------------- */
  const HIST_STATUS: Record<string, {dot: string; bg: string; text: string; panel: string}> = {
    pending: {dot: '#FF9500', bg: '#FFF6E8', text: '#8A5A12', panel: '#FAFAFA'},
    accepted: {dot: '#34C76F', bg: '#E1F8F2', text: '#2F6F61', panel: '#DEEFFF'},
    denied: {dot: '#EF4444', bg: '#FCEEEE', text: '#9E2D2D', panel: '#FAFAFA'},
    scheduled: {dot: '#39B9E6', bg: '#EBF9FF', text: '#3F7796', panel: '#F6FFE2'},
    forfeited: {dot: '#EF4444', bg: '#FCEEEE', text: '#9E2D2D', panel: '#FAFAFA'},
    completed: {dot: '#34C76F', bg: '#E1F8F2', text: '#2F6F61', panel: '#F6FFE2'},
  };

  const histTitle = (s: string) =>
    s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;

  const sideTeam = (c: any, side: 'challenger' | 'opponent') => {
    const teams = c.teams ?? [];
    const team =
      side === 'challenger'
        ? teams.find((tm: any) => tm.id === c.challengerTeamId) ?? teams[0]
        : teams.find((tm: any) => tm.id !== c.challengerTeamId) ?? teams[1];
    if (team) {
      return team;
    }
    const src = side === 'challenger' ? c.challenger : c.opponent;
    const ids = src?.userIds ?? (src?.userId ? [src.userId] : []);
    return {
      id: src?.teamId ?? 0,
      userTeams: ids.map((userId: number) => ({userId})),
      scores: src?.score != null ? [{score: src.score}] : [],
    };
  };

  const playerOf = (team: any, idx: number) => {
    const ut = team?.userTeams?.[idx];
    if (!ut) {
      return null;
    }
    return getUser(ut.userId) ?? ut.user ?? {userId: ut.userId};
  };

  const isMineMatch = (c: any) => {
    if (currentUserId == null) {
      return false;
    }
    return (c.teams ?? []).some((tm: any) =>
      (tm.userTeams ?? []).some(
        (ut: any) => Number(ut.userId) === Number(currentUserId),
      ),
    );
  };

  // "Reserve a Court" — open the full booking screen (same flow as the
  // challenges tab) and link the challenge to the reserved slot on success.
  // `editing` (Match History pen icon) pre-fills the already-scheduled
  // date/court/time so it opens as "Edit reserve" instead of a blank booking.
  const reserveCourtForChallenge = async (c: any, editing = false) => {
    const res = await getResourcesCourtsAction({clubId: clubInfo?.id});
    const data = (res?.data ?? res ?? []).filter((i: any) => i.status === 1);
    const courtsDropdown: any[] = [
      {id: 0, label: 'All', value: 'All', availabilities: {}, prices: [], linked: []},
      ...data.map((court: any) => ({
        id: court.id,
        cost: court.cost,
        label: court.name,
        value: court.name,
        maxReservation: court.maxReservation,
        availabilities: court.availabilities?.[0],
        prices: court.prices,
        linked: court.linked,
      })),
    ];
    const teamPlayers = (team: any): {userId: number; user?: any}[] =>
      (team?.userTeams ?? []).map((ut: any) => ({
        userId: Number(ut.userId),
        user: getUser(ut.userId) ?? ut.user,
      }));
    navigation.navigate('ReserveCourt', {
      courtsDropdown,
      refetch: load,
      challengeTeams: [
        teamPlayers(sideTeam(c, 'challenger')),
        teamPlayers(sideTeam(c, 'opponent')),
      ],
      challengeUserInfos: userInfo,
      challengeGameId: c.id,
      ...(editing && c.startDateString
        ? {
            selectedDate: moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format(
              'YYYY-MM-DD',
            ),
            selectedTime: moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format(
              'HH:mm',
            ),
            selectedEndTime: c.endDateString
              ? moment(c.endDateString, 'YYYY-MM-DD HH:mm:ss').format('HH:mm')
              : undefined,
            selectedCourt: c.resourceId ? {resourceId: c.resourceId} : undefined,
          }
        : {}),
      onReserved: async (d: {
        resourceId: number;
        startTime: string;
        endTime: string;
      }) => {
        const res = await scheduleChallengeAction(c.id, {
          resourceId: d.resourceId,
          startDate: moment(d.startTime).valueOf(),
          startDateString: d.startTime,
          endDate: moment(d.endTime).valueOf(),
          endDateString: d.endTime,
        });
        if (res) {
          Toast.show({type: 'success', text2: t('updated') || 'Updated'});
          load({silent: true});
        } else {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        }
      },
    });
  };

  const TeamRow = ({
    team,
    role,
    score,
    isWinner,
    positionChange,
  }: {
    team: any;
    role: string;
    score: number | null;
    isWinner: boolean;
    positionChange?: number | null;
  }) => {
    const m1 = playerOf(team, 0);
    const m2 = teamSize > 1 ? playerOf(team, 1) : null;
    const name = m2
      ? `${rowName({userIds: [m1?.userId ?? m1?.id, m2?.userId ?? m2?.id]})}`
      : rowName({userIds: m1 ? [m1.userId ?? m1.id] : []});
    const Av = ({u, style}: {u: any; style?: any}) =>
      u?.profileImage ? (
        <FastImage style={[styles.histAvatar, style]} source={{uri: u.profileImage}} />
      ) : (
        <View style={[styles.histAvatar, style]}>
          <ProfilePlaceholder width={normalize(34)} height={normalize(34)} />
        </View>
      );
    return (
      <View style={styles.teamRow}>
        {isWinner ? (
          <Svg width={7} height={10} viewBox="0 0 7 10" fill="none">
            <Path
              d="M6.14723 4.19999C6.5996 4.59818 6.5996 5.30306 6.14723 5.70125L1.66072 9.65037C1.01476 10.219 0 9.76029 0 8.89974L0 1.0015C0 0.140945 1.01477 -0.317718 1.66072 0.250867L6.14723 4.19999Z"
              fill="#24A685"
            />
          </Svg>
        ) : (
          <View style={{width: 7}} />
        )}
        <View style={styles.histAvatars}>
          <Av u={m1} />
          {m2 ? <Av u={m2} style={styles.histAvatar2} /> : null}
        </View>
        <View style={{flex: 1, marginLeft: m2 ? normalize(6) : normalize(2)}}>
          <Text style={styles.teamName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.teamRole}>{role}</Text>
        </View>
        {positionChange ? (
          <View style={styles.rankMoveRow}>
            {positionChange > 0 ? (
              <RankUpSvg width={normalize(15)} height={normalize(16)} />
            ) : (
              <RankDownSvg width={normalize(20)} height={normalize(20)} />
            )}
            <Text
              style={[
                styles.rankMoveTxt,
                positionChange > 0 ? styles.rankMoveUp : styles.rankMoveDown,
              ]}>
              {Math.abs(positionChange)}{' '}
              {positionChange > 0 ? t('up') || 'up' : t('down') || 'Down'}
            </Text>
          </View>
        ) : null}
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreTxt}>{score != null ? score : '?'}</Text>
        </View>
      </View>
    );
  };

  const renderMatchCard = (c: any, dateHeader: string | null) => {
    const status = (c.status ?? '').toLowerCase();
    const completed = status === 'completed';
    const st = HIST_STATUS[status] ?? HIST_STATUS.pending;
    const hideBadge = ['accepted', 'scheduled', 'completed'].includes(status);
    const cTeam = sideTeam(c, 'challenger');
    const oTeam = sideTeam(c, 'opponent');
    const cScore = c.challenger?.score ?? cTeam?.scores?.[0]?.score ?? null;
    const oScore = c.opponent?.score ?? oTeam?.scores?.[0]?.score ?? null;
    const court =
      c.resourceName ?? (c.resourceId ? `Court ${c.resourceId}` : undefined);
    const time =
      c.startDateString && c.endDateString
        ? `${moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format(
            'h:mma',
          )} - ${moment(c.endDateString, 'YYYY-MM-DD HH:mm:ss').format('h:mma')}`
        : c.startDateString
        ? moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format('h:mma')
        : undefined;
    const participant = isMineMatch(c);
    const showEditScore = completed && (isAdmin || participant);
    return (
      <View key={c.id}>
        {dateHeader ? <Text style={styles.dateHeader}>{dateHeader}</Text> : null}
        <View style={styles.matchCard}>
          <View style={[styles.matchLeft, {backgroundColor: st.panel}]}>
            {!hideBadge ? (
              <View style={[styles.histBadge, {backgroundColor: st.bg}]}>
                <View style={[styles.histDot, {backgroundColor: st.dot}]} />
                <Text style={[styles.histBadgeTxt, {color: st.text}]}>
                  {histTitle(status)}
                </Text>
              </View>
            ) : null}
            {time ? <Text style={styles.chip}>{time}</Text> : null}
            {court ? <Text style={styles.chip}>{court}</Text> : null}
            {status === 'accepted' && (
              <Pressable
                style={styles.leftBtn}
                onPress={() => reserveCourtForChallenge(c)}>
                <Text style={styles.leftBtnTxt}>
                  {t('reserve_a_court') || 'Reserve a Court'}
                </Text>
              </Pressable>
            )}
            {status === 'scheduled' && (
              <Pressable
                style={styles.leftBtn}
                onPress={() => setScoreTarget(c)}>
                <Text style={styles.leftBtnTxt}>
                  {t('submit_score') || 'Submit Score'}
                </Text>
              </Pressable>
            )}
            {showEditScore && (
              <View style={styles.editScoreRow}>
                <Pressable
                  style={styles.leftBtn}
                  onPress={() => setScoreTarget(c)}>
                  <Text style={styles.leftBtnTxt}>
                    {t('edit_score') || 'Edit Score'}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.leftBtnIcon}
                  hitSlop={8}
                  onPress={() => reserveCourtForChallenge(c, true)}>
                  <EditSvg width={normalize(16)} height={normalize(16)} />
                </Pressable>
              </View>
            )}
          </View>
          <View style={styles.matchRight}>
            <TeamRow
              team={cTeam}
              role={t('challenger') || 'Challenger'}
              score={completed ? cScore : null}
              isWinner={
                completed && cScore != null && oScore != null && cScore > oScore
              }
              positionChange={c.challenger?.positionChange}
            />
            <TeamRow
              team={oTeam}
              role={t('opponent') || 'Opponent'}
              score={completed ? oScore : null}
              isWinner={
                completed && oScore != null && cScore != null && oScore > cScore
              }
              positionChange={c.opponent?.positionChange}
            />
          </View>
        </View>
      </View>
    );
  };

  const renderMatchHistory = () => {
    const all = onlyMine && !isAdmin ? history.filter(isMineMatch) : history;
    const top = all.filter(c => (c.status ?? '').toLowerCase() === 'accepted');
    const middle = all
      .filter(c => !['accepted', 'denied'].includes((c.status ?? '').toLowerCase()))
      .sort((a, b) => {
        if (!a.startDateString && !b.startDateString) return 0;
        if (!a.startDateString) return 1;
        if (!b.startDateString) return -1;
        return String(b.startDateString).localeCompare(String(a.startDateString));
      });
    const denied = all.filter(c => (c.status ?? '').toLowerCase() === 'denied');
    let lastDate = '';
    return (
      <ScrollView contentContainerStyle={styles.listContent}>
        {!isAdmin && (
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>
              {t('only_show_my_matches') || 'Only show my matches'}
            </Text>
            <Switch
              value={onlyMine}
              onValueChange={setOnlyMine}
              trackColor={{true: myColors.primary, false: '#C5C4CE'}}
            />
          </View>
        )}
        {all.length === 0 ? (
          <Text style={styles.empty}>{t('no_matches_yet') || 'No matches yet'}</Text>
        ) : (
          <>
            {top.map(c => renderMatchCard(c, null))}
            {middle.map(c => {
              let header: string | null = null;
              if (c.startDateString) {
                const d = moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format(
                  'MMM D, YYYY',
                );
                if (d !== lastDate) {
                  lastDate = d;
                  header = d;
                }
              }
              return renderMatchCard(c, header);
            })}
            {denied.map(c => renderMatchCard(c, null))}
          </>
        )}
      </ScrollView>
    );
  };

  const isEnrolledInLadder =
    currentUserId != null && standingsRows.some(r => rowUserIds(r).includes(currentUserId));

  // Badge count = pending challenges where I'm the challenged side (action
  // needed from me) — mirrors web's "My Challenges" tab badge.
  const pendingChallengeCount = useMemo(() => {
    if (currentUserId == null) {
      return 0;
    }
    return challenges.filter((c: any) => {
      if ((c.status ?? '').toLowerCase() !== 'pending') {
        return false;
      }
      const myTeam = (c.teams ?? []).find((tm: any) =>
        (tm.userTeams ?? []).some(
          (ut: any) => Number(ut.userId) === Number(currentUserId),
        ),
      );
      return !!myTeam && myTeam.id !== c.challengerTeamId;
    }).length;
  }, [challenges, currentUserId]);

  const TABS: {key: Tab; label: string; badge?: number}[] = [
    {key: 'standings', label: t('standings') || 'Standings'},
    {
      key: 'challenges',
      label: isEnrolledInLadder
        ? t('my_challenges') || 'My Challenges'
        : t('challenges') || 'Challenges',
      badge: isEnrolledInLadder ? pendingChallengeCount : 0,
    },
    {key: 'history', label: t('match_history') || 'Match History'},
  ];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={event?.name || t('ladder') || 'Ladder'} icon="back" />

      {showInfo && (
        <>
          <Pressable
            style={styles.backdrop}
            onPress={() => setShowInfo(false)}
          />
          <View
            style={[
              styles.drawer,
              {paddingTop: Platform.OS === 'ios' ? 48 : 16},
            ]}>
            <Pressable onPress={() => setShowInfo(false)}>
              <View style={styles.drawerHeader}>
                <TitleText style={styles.drawerTitle} numberOfLines={1}>
                  {event?.name}
                </TitleText>
                <CloseSvg />
              </View>
            </Pressable>

            {event?.imageLinks?.files?.length > 0 ? (
              <FastImage
                style={styles.drawerImage}
                source={{uri: event.imageLinks.files[0].link}}
              />
            ) : (
              <ROW w={'100%'} style={styles.drawerImage} br={6}>
                <SportPlaceholder sportId={event?.sportId} />
              </ROW>
            )}

            <ScrollView style={styles.drawerInfo}>
              <TitleText style={styles.drawerName} numberOfLines={2}>
                {event?.name}
              </TitleText>

              <View style={styles.badgeRow}>
                {sportName ? (
                  <View style={styles.sportBadge}>
                    <Text style={styles.sportBadgeText}>{sportName}</Text>
                  </View>
                ) : null}
                <View style={styles.formatBadge}>
                  <Text style={styles.formatBadgeText}>
                    {t('ladder') || 'Ladder'}
                  </Text>
                </View>
                {genderLabel ? (
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>{genderLabel}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.drawerRows}>
                {levelText ? (
                  <View style={styles.infoRow}>
                    <ChartSvg />
                    <TitleText style={styles.infoRowText}>{levelText}</TitleText>
                  </View>
                ) : null}

                {event?.startDate ? (
                  <View style={styles.infoRow}>
                    <ProgramCalendarSvg />
                    <TitleText style={styles.infoRowText}>
                      {moment.unix(event.startDate).format('MMM DD, YYYY')}
                      {event?.endDate ? (
                        <>
                          {' – '}
                          {moment.unix(event.endDate).format('MMM DD, YYYY')}
                        </>
                      ) : null}
                    </TitleText>
                  </View>
                ) : null}

                {event?.capacity != null ? (
                  <View style={styles.infoRow}>
                    <PeopleSvg />
                    <TitleText style={styles.infoRowText}>
                      {event.capacity} {t('players_count_label') || 'Players'}
                    </TitleText>
                  </View>
                ) : null}

                <Pressable
                  style={styles.infoRow}
                  onPress={() => setShowRules(true)}>
                  <RulesSvg />
                  <TitleText style={styles.infoLinkText}>
                    {t('ladder_rules') || 'Ladder Rules'}
                  </TitleText>
                </Pressable>

                {ladderWaiver ? (
                  <Pressable
                    style={styles.infoRow}
                    onPress={() => setShowWaiver(true)}>
                    <RulesSvg />
                    <TitleText style={styles.infoLinkText}>
                      {ladderWaiver.name}
                    </TitleText>
                  </Pressable>
                ) : null}

                {isAdmin ? (
                  <Pressable
                    style={styles.infoRow}
                    onPress={() =>
                      (navigation as any).navigate('AddEditLadder', {
                        activeId: event,
                        onDone: load,
                      })
                    }>
                    <EditSvg />
                    <TitleText style={styles.infoLinkText}>
                      {t('edit_ladder') || 'Edit Ladder'}
                    </TitleText>
                  </Pressable>
                ) : null}
              </View>

              {instructors.length > 0 ? (
                <View style={styles.playersSection}>
                  <TitleText style={styles.playersLabel}>
                    {t('instructors') || 'Instructors'}:
                  </TitleText>
                  {instructors.map((ins: any) => (
                    <View key={ins.id} style={styles.instructorRow}>
                      <View style={styles.instructorInfo}>
                        {ins.profileImage ? (
                          <FastImage
                            style={styles.instructorAvatar}
                            source={{uri: ins.profileImage}}
                          />
                        ) : (
                          <InitialsAvatar
                            userId={ins.id}
                            firstName={ins.firstName}
                            lastName={ins.lastName}
                            size={normalize(32)}
                          />
                        )}
                        <TitleText style={styles.instructorName} numberOfLines={1}>
                          {ins.firstName} {ins.lastName}
                        </TitleText>
                      </View>
                      <Pressable
                        onPress={() => startChat([ins.id])}
                        disabled={creatingChat}
                        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                        <ChatBubbleSvg />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              {userInfo.length > 0 ? (
                <View style={styles.playersSection}>
                  <TitleText style={styles.playersLabel}>
                    {t('players_label') || 'Players:'}
                  </TitleText>
                  <View style={styles.playersRow}>
                    <View style={styles.avatarStack}>
                      {userInfo.slice(0, 4).map((u: any, i: number) => (
                        <View
                          key={u.id ?? u.userId ?? i}
                          style={[styles.stackAvatarWrap, i > 0 && styles.stackAvatarOverlap]}>
                          {u.profileImage ? (
                            <FastImage
                              style={styles.stackAvatar}
                              source={{uri: u.profileImage}}
                            />
                          ) : (
                            <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                          )}
                        </View>
                      ))}
                      {userInfo.length > 4 ? (
                        <View style={[styles.stackAvatarWrap, styles.stackAvatarOverlap]}>
                          <Text style={styles.overflowTxt}>+{userInfo.length - 4}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.playersActions}>
                      {isAdmin ? (
                        <Pressable
                          onPress={() =>
                            teamSize >= 2
                              ? (navigation as any).navigate('LadderManageTeams', {
                                  eventId,
                                  teamSize,
                                  capacity: event?.capacity,
                                  eventGenderCode: event?.genderCode,
                                  onDone: load,
                                })
                              : (navigation as any).navigate('ManageLeaguePlayers', {
                                  eventId,
                                  waiverKind: 'ladder',
                                  teamSize,
                                  capacity: event?.capacity,
                                  eventGenderCode: event?.genderCode,
                                  disableGenderGate: true,
                                  eventName: event?.name,
                                  onDone: load,
                                })
                          }
                          hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                          <EditSvg />
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={handleGroupChat}
                        disabled={creatingChat}
                        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                        {creatingChat ? (
                          <ActivityIndicator color={myColors.primary} size="small" />
                        ) : (
                          <ChatBubbleSvg />
                        )}
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}

              {isAdmin ? (
                <Pressable
                  style={styles.infoRow}
                  onPress={() => setWaitlistVisible(true)}>
                  <WaitlistSvg />
                  <TitleText style={styles.infoLinkText}>
                    {t('manage_waitlist') || 'Manage Waitlist'}
                  </TitleText>
                </Pressable>
              ) : null}

            </ScrollView>
          </View>
        </>
      )}

      <Modal
        visible={showRules}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRules(false)}>
        <SafeAreaView style={styles.rulesModalContainer}>
          <View style={styles.rulesModalHeader}>
            <TitleText style={styles.rulesModalTitle}>
              {t('ladder_rules') || 'Ladder Rules'}
            </TitleText>
            <Pressable onPress={() => setShowRules(false)}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView style={styles.rulesModalBody}>
            <Text style={styles.drawerRulesText}>
              {event?.description || t('no_rules_yet') || 'No rules added yet.'}
            </Text>
          </ScrollView>
          <View style={styles.rulesModalFooter}>
            <Button
              title={t('close') || 'Close'}
              onPress={() => setShowRules(false)}
            />
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={showWaiver}
        transparent
        animationType="slide"
        onRequestClose={() => setShowWaiver(false)}>
        <SafeAreaView style={styles.rulesModalContainer}>
          <View style={styles.rulesModalHeader}>
            <TitleText style={styles.rulesModalTitle} numberOfLines={1}>
              {ladderWaiver?.name || t('waiver') || 'Waiver'}
            </TitleText>
            <Pressable onPress={() => setShowWaiver(false)}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView style={styles.rulesModalBody}>
            {ladderWaiver?.content ? (
              <HtmlText html={ladderWaiver.content} />
            ) : (
              <Text style={styles.drawerRulesText}>
                {t('no_rules_yet') || 'No content added yet.'}
              </Text>
            )}
          </ScrollView>
          <View style={styles.rulesModalFooter}>
            <Button
              title={t('close') || 'Close'}
              onPress={() => setShowWaiver(false)}
            />
          </View>
        </SafeAreaView>
      </Modal>

      <ManageWaitlistModal
        visible={waitlistVisible}
        eventId={eventId}
        onClose={() => setWaitlistVisible(false)}
        onChanged={load}
      />

      <ROW row justifybetween aligncenter ph={16}>
        <Pressable onPress={() => setShowInfo(true)}>
          <View style={styles.infoTrigger}>
            <CatSvg />
            <TitleText numberOfLines={1} style={styles.infoTriggerText}>
              {event?.name || t('ladder') || 'Ladder'}
            </TitleText>
          </View>
        </Pressable>
        <Pressable
          onPress={handleGroupChat}
          disabled={creatingChat}
          hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
          {creatingChat ? (
            <ActivityIndicator color={myColors.primary} size="small" />
          ) : (
            <ChatBubbleSvg />
          )}
        </Pressable>
      </ROW>

      <View style={styles.tabBar}>
        {TABS.map(tb => (
          <Pressable
            key={tb.key}
            style={[styles.tab, tab === tb.key && styles.tabActive]}
            onPress={() => setTab(tb.key)}>
            <View style={styles.tabTxtRow}>
              <Text style={[styles.tabTxt, tab === tb.key && styles.tabTxtActive]}>
                {tb.label}
              </Text>
              {!!tb.badge && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeTxt}>{tb.badge}</Text>
                </View>
              )}
            </View>
          </Pressable>
        ))}
      </View>

      {loading && tab !== 'challenges' ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: 24}} />
      ) : tab === 'standings' ? (
        <FlatList
          data={standingsRows}
          keyExtractor={(r, i) => String(r.id ?? r.userId ?? i)}
          renderItem={renderStandingRow}
          ListHeaderComponent={
            showJoinTeamBanner ? (
              <View style={styles.joinBanner}>
                <View style={styles.joinBannerIconBox}>
                  <Text style={styles.joinBannerIconTxt}>!</Text>
                </View>
                <View style={styles.joinBannerTextWrap}>
                  <Text style={styles.joinBannerTitle}>
                    {t('join_team_to_get_ranked') || 'Join a Team to Get Ranked'}
                  </Text>
                  <Text style={styles.joinBannerBody}>
                    {t('join_team_banner_body_1') || 'Find a teammate or '}
                    <Text style={styles.joinBannerBodyBold}>
                      {t('accept_a_team_invite') || 'accept a team invite'}
                    </Text>
                    {t('join_team_banner_body_2') ||
                      ' to appear on the leaderboard and start earning ranking points.'}
                  </Text>
                </View>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <Text style={styles.empty}>{t('no_results_yet') || 'No results yet'}</Text>
          }
          contentContainerStyle={styles.listContent}
        />
      ) : tab === 'history' ? (
        renderMatchHistory()
      ) : (
        <LadderChallengesPanel
          eventId={eventId}
          teamSize={teamSize}
          isAdmin={isAdmin}
          issuePreset={issuePreset}
          onConsumedIssuePreset={() => setIssuePreset(null)}
          onChallengeResolved={load}
          sharedEvent={event}
          sharedScoreboard={sharedScoreboard}
          sharedMatchHistory={history}
          sharedChallenges={challenges}
        />
      )}

      <ScoreModal
        visible={!!scoreTarget}
        match={challengeToMatch(scoreTarget, userInfo)}
        userInfo={userInfo}
        tournamentType=""
        maxSet={event?.maxSet ? Number(event.maxSet) : 1}
        event={event}
        onClose={() => setScoreTarget(null)}
        onSuccess={() => {
          setScoreTarget(null);
          load({silent: true});
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Info drawer
  backdrop: {
    backgroundColor: '#00000070',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    zIndex: 99998,
  },
  drawer: {
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(24),
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#fff',
    zIndex: 99999,
    width: '80%',
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(16),
  },
  drawerTitle: {
    flex: 1,
    marginRight: normalize(8),
    fontSize: normalize(16),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  drawerImage: {
    width: '100%',
    aspectRatio: 3 / 2,
    borderRadius: normalize(6),
    overflow: 'hidden',
    position: 'relative',
  },
  drawerInfo: {
    marginTop: normalize(12),
    width: '100%',
  },
  drawerName: {
    fontSize: normalize(20),
    fontFamily: font[700],
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
  },
  sportBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: '#10B9811A',
    marginBottom: normalize(6),
  },
  sportBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: '#047857',
  },
  formatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: '#EEEEFF',
    marginBottom: normalize(6),
  },
  formatBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.primary,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    marginBottom: normalize(6),
  },
  typeBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.primary,
  },
  drawerRows: {
    marginTop: normalize(8),
    gap: normalize(8),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  infoRowText: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
    flex: 1,
  },
  infoLinkText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.primary,
    flex: 1,
  },
  playersSection: {
    marginTop: normalize(4),
    marginBottom: normalize(12),
  },
  playersLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(6),
  },
  playersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(10),
  },
  instructorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: normalize(8),
  },
  instructorAvatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: 100,
  },
  instructorName: {
    marginLeft: normalize(8),
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
    flexShrink: 1,
  },
  playersActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(16),
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stackAvatarWrap: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: 2,
    borderColor: myColors.white,
    backgroundColor: '#EAEAEB',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stackAvatarOverlap: {
    marginLeft: -normalize(8),
  },
  stackAvatar: {
    width: '100%',
    height: '100%',
  },
  overflowTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  drawerRulesText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },
  rulesModalContainer: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  rulesModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEB',
  },
  rulesModalTitle: {
    fontSize: normalize(18),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  rulesModalBody: {
    flex: 1,
    padding: normalize(16),
  },
  rulesModalFooter: {
    padding: normalize(16),
  },
  infoTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(8),
  },
  infoTriggerText: {
    fontSize: normalize(14),
    fontFamily: font[500],
    color: myColors.neutral40,
    maxWidth: '85%',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: normalize(12),
    paddingTop: normalize(8),
    gap: normalize(6),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  tab: {
    flex: 1,
    paddingVertical: normalize(10),
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {borderBottomColor: myColors.primary},
  tabTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  tabTxtActive: {color: myColors.primary, fontFamily: font[700]},
  tabTxtRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(6)},
  tabBadge: {
    minWidth: normalize(18),
    height: normalize(18),
    paddingHorizontal: normalize(4),
    borderRadius: normalize(9),
    backgroundColor: '#D92D20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.white,
  },
  listContent: {padding: normalize(16), paddingBottom: normalize(40)},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
  },
  headerCell: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  headerStat: {
    width: normalize(34),
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
    borderBottomWidth: 1,
    borderBottomColor: '#F1F1F4',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: normalize(12),
    padding: normalize(12),
    marginBottom: normalize(10),
    gap: normalize(10),
  },
  cardBody: {
    flex: 1,
    gap: normalize(4),
  },
  playerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  statsLine: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
    marginTop: normalize(2),
  },
  challengeBtnDisabled: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(8),
    backgroundColor: myColors.gray5,
  },
  challengeTxtDisabled: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  joinBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: myColors.warning,
    borderWidth: 1,
    borderColor: '#FDE9C2',
    borderRadius: normalize(10),
    padding: normalize(12),
    marginBottom: normalize(12),
    gap: normalize(10),
  },
  joinBannerIconBox: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(8),
    backgroundColor: '#FF9807',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBannerIconTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.white,
  },
  joinBannerTextWrap: {
    flex: 1,
  },
  joinBannerTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginBottom: normalize(2),
  },
  joinBannerBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: myColors.warningDark,
  },
  joinBannerBodyBold: {
    fontFamily: font[700],
  },
  rankBox: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankTxt: {fontFamily: font[600], fontSize: normalize(13), color: myColors.primary},
  avatar: {width: normalize(32), height: normalize(32), borderRadius: 100},
  name: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  playersRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: normalize(10),
    gap: normalize(8),
  },
  playerPair: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  avatarSmall: {width: normalize(24), height: normalize(24), borderRadius: 100},
  nameSmall: {
    flexShrink: 1,
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  stat: {
    width: normalize(34),
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  win: {fontFamily: font[700], color: '#1B7C64'},
  lose: {fontFamily: font[700], color: '#B3261E'},
  challengeBtn: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(7),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    minWidth: normalize(72),
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeBtnDimmed: {
    opacity: 0.4,
  },
  challengeTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  empty: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(40),
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  toggleLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: '#4B4A55',
  },
  dateHeader: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(8),
    marginBottom: normalize(6),
  },
  matchCard: {
    borderRadius: normalize(6),
    overflow: 'hidden',
    marginBottom: normalize(12),
    backgroundColor: '#fff',
    shadowColor: '#5D558E',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: {width: 0, height: 7},
    elevation: 3,
  },
  matchLeft: {
    padding: normalize(12),
    gap: normalize(8),
    alignItems: 'flex-start',
  },
  histBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(10),
    height: normalize(28),
    borderRadius: normalize(5),
  },
  histDot: {width: normalize(7), height: normalize(7), borderRadius: 100},
  histBadgeTxt: {fontFamily: font[500], fontSize: normalize(12)},
  chip: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral40,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(6),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(5),
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  editScoreRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(8)},
  leftBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(6),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(7),
  },
  leftBtnTxt: {fontFamily: font[700], fontSize: normalize(12), color: '#fff'},
  leftBtnIcon: {
    width: normalize(30),
    height: normalize(30),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchRight: {padding: normalize(12), gap: normalize(14)},
  teamRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(8)},
  histAvatars: {flexDirection: 'row', alignItems: 'center'},
  histAvatar: {
    width: normalize(34),
    height: normalize(34),
    borderRadius: 100,
    overflow: 'hidden',
    backgroundColor: myColors.neutral95,
    borderWidth: 2,
    borderColor: '#fff',
  },
  histAvatar2: {marginLeft: normalize(-12)},
  teamName: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  teamRole: {fontFamily: font[400], fontSize: normalize(11), color: myColors.neutral60},
  scoreBadge: {
    width: normalize(34),
    height: normalize(34),
    borderRadius: normalize(6),
    backgroundColor: '#F4F4F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreTxt: {fontFamily: font[700], fontSize: normalize(15), color: '#6B6B7B'},
  rankMoveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  rankMoveTxt: {fontFamily: font[700], fontSize: normalize(13)},
  rankMoveUp: {color: '#24A685'},
  rankMoveDown: {color: '#DC362E'},
});

export default function LadderDetail() {
  const route = useRoute<any>();
  const gate = useEventLinkAccessGate(route.params?.linkToken ?? route.params?.token);

  if (gate.status === 'locked' || gate.status === 'invalid') {
    return (
      <EventLinkPasswordGate
        password={gate.password}
        onChangePassword={gate.onChangePassword}
        isVerifying={gate.isVerifying}
        verifyError={gate.verifyError}
        onSubmit={gate.verify}
      />
    );
  }

  return <LadderDetailContent />;
}
