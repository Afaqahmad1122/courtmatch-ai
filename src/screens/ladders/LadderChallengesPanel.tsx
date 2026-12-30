import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {TextInput} from 'react-native-gesture-handler';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import Button from '../../components/Button';
import {useNavigation} from '@react-navigation/native';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {useAppSelector} from '../../redux/hooks';
import ScoreModal from '../tournaments/ScoreModal';
import {challengeToMatch} from './challengeUtils';
import {PlusSvg, CloseSvg, ChevronDownSvg} from '../../assets/icons';
import {
  createLadderChallengeAction,
  deleteGameAction,
  forfeitChallengeAction,
  getLadderAttendeesAction,
  getLadderChallengesAction,
  getLadderMatchHistoryAction,
  getLadderScoreboardAction,
  getLeagueAction,
  getResourcesCourtsAction,
  respondToChallengeAction,
  scheduleChallengeAction,
} from '../../services/V1/actions';
import {
  evaluateLadderChallengeRules,
  getRankForUsers,
} from '../../utils/ladderChallengeRules';

/* Challenges tab mirrors web: all statuses except forfeited (forfeited stays Match-History-only). */
const MY_CHALLENGE_STATUSES = [
  'pending',
  'accepted',
  'denied',
  'scheduled',
  'completed',
  'forfeited',
];

const STATUS_STYLES: Record<
  string,
  {dot: string; bg: string; text: string}
> = {
  pending: {dot: '#FF9500', bg: '#FFF6E8', text: '#8A5A12'},
  accepted: {dot: '#34C76F', bg: '#E1F8F2', text: '#2F6F61'},
  denied: {dot: '#EF4444', bg: '#FCEEEE', text: '#9E2D2D'},
  scheduled: {dot: '#39B9E6', bg: '#EBF9FF', text: '#3F7796'},
  forfeited: {dot: '#EF4444', bg: '#FCEEEE', text: '#9E2D2D'},
  completed: {dot: '#34C76F', bg: '#E1F8F2', text: '#2F6F61'},
};

const titleCase = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;

const userName = (u: any): string => {
  if (!u) {
    return '';
  }
  if (u.name) {
    return u.name;
  }
  return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
};

export interface LadderChallengesPanelProps {
  eventId: number;
  teamSize?: number;
  /** Admins manage every challenge; participants act on their own. */
  isAdmin?: boolean;
  /** Opens the Issue Challenge sheet immediately (e.g. from a standings row). */
  issuePreset?: {challengerUserId?: number; challengedUserId?: number} | null;
  onConsumedIssuePreset?: () => void;
  /** Fired when a challenge result changes (score submit) so the parent can
   * refetch standings, which live outside this panel. */
  onChallengeResolved?: () => void;
  /** Parent (LadderDetail) already fetches these for Standings — pass them
   * down to skip a duplicate event/scoreboard/match-history request when the
   * Challenges tab opens. Falls back to fetching locally when omitted (e.g.
   * the standalone admin LadderChallenges screen). */
  sharedEvent?: any;
  sharedScoreboard?: any;
  sharedMatchHistory?: any[];
  sharedChallenges?: any[];
}

export default function LadderChallengesPanel({
  eventId,
  teamSize = 1,
  isAdmin = false,
  issuePreset,
  onConsumedIssuePreset,
  onChallengeResolved,
  sharedEvent,
  sharedScoreboard,
  sharedMatchHistory,
  sharedChallenges,
}: LadderChallengesPanelProps) {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const me = useAppSelector(s => s.userReducer.userInfo);
  const {clubInfo} = useAppSelector(s => s.clubReducer);
  const currentUserId: number | undefined = me?.userId;
  const isDoubles = teamSize >= 2;

  const [fetchedEvent, setFetchedEvent] = useState<any>(null);
  const [challenges, setChallenges] = useState<any[]>(sharedChallenges ?? []);
  const [attendees, setAttendees] = useState<any[]>([]);
  const [fetchedScoreboard, setFetchedScoreboard] = useState<any>(null);
  const [fetchedMatchHistory, setFetchedMatchHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(!sharedChallenges);
  const event = sharedEvent ?? fetchedEvent;
  const scoreboard = sharedScoreboard ?? fetchedScoreboard;
  const matchHistory = sharedMatchHistory ?? fetchedMatchHistory;
  const [busyId, setBusyId] = useState<number | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);

  const [showIssue, setShowIssue] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [scoreTarget, setScoreTarget] = useState<any>(null);

  // `silent` skips the full-panel spinner for background refreshes after an
  // action (respond/forfeit/delete/schedule/create/score) so the list
  // doesn't flash blank — only the very first mount shows full loading.
  const load = useCallback(async (opts?: {silent?: boolean}) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    const [ev, ch, att, sb, mh] = await Promise.all([
      sharedEvent ? Promise.resolve(null) : getLeagueAction(eventId),
      getLadderChallengesAction(eventId),
      getLadderAttendeesAction(eventId),
      sharedScoreboard ? Promise.resolve(null) : getLadderScoreboardAction(eventId),
      sharedMatchHistory ? Promise.resolve(null) : getLadderMatchHistoryAction(eventId),
    ]);
    if (!sharedEvent) {
      setFetchedEvent(ev?.data?.[0] ?? ev?.data ?? ev);
    }
    if (ch != null) {
      setChallenges(Array.isArray(ch) ? ch : ch?.data ?? ch?.challenges ?? []);
    }
    setAttendees(Array.isArray(att) ? att : att?.data ?? []);
    if (!sharedScoreboard) {
      setFetchedScoreboard(sb ?? null);
    }
    if (!sharedMatchHistory) {
      setFetchedMatchHistory(Array.isArray(mh) ? mh : mh?.data ?? []);
    }
    if (!opts?.silent) {
      setLoading(false);
    }
  }, [eventId, sharedEvent, sharedScoreboard, sharedMatchHistory]);

  // Lightest refresh after respond/forfeit/delete — only the challenges
  // list actually changed, no need to re-fetch event/attendees/scoreboard.
  const refreshChallenges = useCallback(async () => {
    const ch = await getLadderChallengesAction(eventId);
    if (ch != null) {
      setChallenges(Array.isArray(ch) ? ch : ch?.data ?? ch?.challenges ?? []);
    }
  }, [eventId]);

  useEffect(() => {
    load({silent: !!sharedChallenges});
  }, [load]);

  // Auto-open Issue sheet when a preset (challenge-from-standings) arrives.
  useEffect(() => {
    if (issuePreset) {
      setShowIssue(true);
    }
  }, [issuePreset]);

  const deadlineDays = Number(event?.challengeAcceptDeadlineDays) || 0;

  // Combined user directory (scoreboard userInfo + attendees) for name/avatar lookup.
  const userInfo: any[] = useMemo(() => {
    const sbUsers = scoreboard?.config?.userInfo ?? [];
    const seen = new Set(sbUsers.map((u: any) => Number(u.id ?? u.userId)));
    const extra = (attendees ?? []).filter(
      (u: any) => !seen.has(Number(u.userId ?? u.id)),
    );
    return [...sbUsers, ...extra];
  }, [scoreboard, attendees]);

  const resolveUser = (ut: any) =>
    userInfo.find(
      (u: any) => Number(u.id ?? u.userId) === Number(ut?.userId),
    ) ?? ut?.user;

  const scoreboardRows: any[] = scoreboard?.data ?? [];
  const teamRank = (team: any): number => {
    const uid = team?.userTeams?.[0]?.userId ?? team?.users?.[0]?.id;
    if (uid == null) {
      return 0;
    }
    const idx = scoreboardRows.findIndex((row: any) => {
      if (
        Number(row.userId) === Number(uid) ||
        Number(row.partnerUserId) === Number(uid)
      ) {
        return true;
      }
      const ids = row.userIds ?? (row.users ?? []).map((u: any) => u.id ?? u.userId);
      return (ids ?? []).map(Number).includes(Number(uid));
    });
    if (idx < 0) {
      return 0;
    }
    const row = scoreboardRows[idx];
    return Number(row.position ?? row.rank ?? idx + 1);
  };

  const sides = (c: any) => {
    const teams = c.teams ?? [];
    const challenger =
      teams.find((tm: any) => tm.id === c.challengerTeamId) ?? teams[0];
    const opponent =
      teams.find((tm: any) => tm.id !== c.challengerTeamId) ?? teams[1];
    return {challenger, opponent};
  };

  const teamMembers = (team: any): any[] => {
    if (!team) {
      return [];
    }
    if (Array.isArray(team.userTeams)) {
      return team.userTeams.map((ut: any) => resolveUser(ut) ?? ut.user ?? ut);
    }
    if (Array.isArray(team.users)) {
      return team.users.map((u: any) => resolveUser({userId: u.id ?? u.userId}) ?? u);
    }
    return [];
  };

  const isMineChallenge = (c: any) => {
    if (currentUserId == null) {
      return false;
    }
    return (c.teams ?? []).some((tm: any) =>
      (tm.userTeams ?? []).some(
        (ut: any) => Number(ut.userId) === Number(currentUserId),
      ),
    );
  };

  const isPendingOpponent = (c: any) => {
    const status = (c.status ?? '').toLowerCase();
    if (status !== 'pending' || currentUserId == null) {
      return false;
    }
    const myTeam = (c.teams ?? []).find((tm: any) =>
      (tm.userTeams ?? []).some(
        (ut: any) => Number(ut.userId) === Number(currentUserId),
      ),
    );
    return !!myTeam && myTeam.id !== c.challengerTeamId;
  };

  const isAcceptExpired = (c: any) => {
    if (!deadlineDays || !c.createdAt) {
      return false;
    }
    const deadline = moment(c.createdAt).add(deadlineDays, 'days');
    return moment().isAfter(deadline);
  };

  const detailText = (c: any): string => {
    const status = (c.status ?? '').toLowerCase();
    if (status === 'pending') {
      if (isAcceptExpired(c)) {
        return t('accept_deadline_expired') || 'Accept deadline expired';
      }
      if (deadlineDays && c.createdAt) {
        return `${t('forfeit_on') || 'Forfeit on'}: ${moment(c.createdAt)
          .add(deadlineDays, 'days')
          .format('MMM D, YYYY h A')}`;
      }
      return '';
    }
    const when = c.startDateString ?? c.startDate;
    return when ? moment(when, 'YYYY-MM-DD HH:mm').format('ddd, MMM D, h:mm A') : '';
  };

  const respond = async (c: any, response: 'accepted' | 'denied') => {
    setBusyId(c.id);
    const res = await respondToChallengeAction(c.id, response);
    setBusyId(null);
    if (res) {
      Toast.show({type: 'success', text2: t('updated') || 'Updated'});
      refreshChallenges();
    } else {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    }
  };

  const forfeit = async (c: any) => {
    const teamId = c.teams?.[0]?.id ?? c.challengerTeamId;
    setBusyId(c.id);
    const res = await forfeitChallengeAction(c.id, teamId);
    setBusyId(null);
    if (res) {
      Toast.show({type: 'success', text2: t('forfeited') || 'Forfeited'});
      // Forfeiting resolves the match (affects standings/history too), not
      // just the challenge list, so this needs the fuller silent refresh.
      load({silent: true});
    } else {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    }
  };

  // "Reserve a Court" — open the full booking screen (web ReserveComponent
  // parity). On a successful booking, link the challenge to the reserved slot.
  const reserveCourtForChallenge = async (c: any) => {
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
    // Build the challenger/opponent teams so the booking screen shows a VS card
    // of the participants instead of the normal player picker (web parity).
    const teamPlayers = (team: any): {userId: number; user?: any}[] =>
      (team?.userTeams ?? []).map((ut: any) => ({
        userId: Number(ut.userId),
        user: resolveUser(ut) ?? ut.user,
      }));
    const {challenger, opponent} = sides(c);
    const challengeTeamsPayload = [teamPlayers(challenger), teamPlayers(opponent)];
    navigation.navigate('ReserveCourt', {
      courtsDropdown,
      refetch: load,
      challengeTeams: challengeTeamsPayload,
      challengeUserInfos: userInfo,
      challengeGameId: c.id,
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

  // Tapping the scheduled date/time — go straight to the existing booking on
  // the Home calendar (web parity), not the "create a new reservation" flow.
  const goToReservation = (c: any) => {
    if (!c.startDateString || !c.resourceId) {
      return;
    }
    (navigation.navigate as any)('MyTabs', {
      screen: 'Home',
      params: {
        focusDate: moment(c.startDateString, 'YYYY-MM-DD HH:mm:ss').format('YYYY-MM-DD'),
        focusResourceId: c.resourceId,
        focusStartTime: c.startDateString,
      },
    });
  };

  const confirmDelete = (c: any) => {
    setMenuId(null);
    Alert.alert(
      t('delete') || 'Delete',
      t('delete_challenge_msg') || 'Delete this challenge?',
      [
        {text: t('cancel') || 'Cancel', style: 'cancel'},
        {
          text: t('delete') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteGameAction(c.id);
            if (res !== false) {
              Toast.show({type: 'success', text2: t('deleted') || 'Deleted'});
              refreshChallenges();
            } else {
              Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
            }
          },
        },
      ],
    );
  };

  const PlayerCell = ({members}: {members: any[]}) => {
    const m1 = members[0];
    const m2 = members[1];
    const Avatar = ({u, style}: {u: any; style?: any}) =>
      u?.profileImage || u?.profilePic ? (
        <FastImage
          style={[styles.cAvatar, style]}
          source={{uri: u.profileImage ?? u.profilePic}}
        />
      ) : (
        <View style={[styles.cAvatar, style]}>
          <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
        </View>
      );
    if (isDoubles) {
      return (
        <View style={styles.cellDoubles}>
          <View style={styles.stackAvatars}>
            <Avatar u={m1} />
            <Avatar u={m2} style={styles.stackSecond} />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.cName} numberOfLines={1}>
              {userName(m1) || '—'}
            </Text>
            <Text style={styles.cName} numberOfLines={1}>
              {userName(m2) || '—'}
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.cell}>
        <Avatar u={m1} />
        <Text style={styles.cName} numberOfLines={1}>
          {userName(m1) || '—'}
        </Text>
      </View>
    );
  };

  const StatusBadge = ({status}: {status: string}) => {
    const s = STATUS_STYLES[status.toLowerCase()] ?? STATUS_STYLES.pending;
    return (
      <View style={[styles.badge, {backgroundColor: s.bg}]}>
        <View style={[styles.badgeDot, {backgroundColor: s.dot}]} />
        <Text style={[styles.badgeTxt, {color: s.text}]}>
          {titleCase(status)}
        </Text>
      </View>
    );
  };

  const renderChallenge = ({item: c}: {item: any}) => {
    const status = (c.status ?? '').toLowerCase();
    const {challenger, opponent} = sides(c);
    const detail = detailText(c);
    const pendingOpp = isPendingOpponent(c);
    const expired = isAcceptExpired(c);
    const showMenu = isAdmin && !pendingOpp;
    return (
      <View style={styles.card}>
        <View style={[styles.sideRow, styles.sideRowHi]}>
          <Text style={styles.sideLabel}>{t('challenger') || 'Challenger'}:</Text>
          <Text style={styles.rankTag}>#{teamRank(challenger)}</Text>
          <PlayerCell members={teamMembers(challenger)} />
        </View>
        <View style={styles.sideRow}>
          <Text style={styles.sideLabel}>{t('opponent') || 'Opponent'}:</Text>
          <Text style={styles.rankTag}>#{teamRank(opponent)}</Text>
          <PlayerCell members={teamMembers(opponent)} />
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.cardFooterTop}>
            <StatusBadge status={status} />

              <View style={styles.actions}>
                {pendingOpp && (
                  <>
                    <Pressable
                      style={[styles.act, styles.actDanger]}
                      disabled={busyId === c.id}
                      onPress={() => respond(c, 'denied')}>
                      <Text style={styles.actDangerTxt}>{t('deny') || 'Deny'}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.act, styles.actAccept, expired && styles.actOff]}
                      disabled={busyId === c.id || expired}
                      onPress={() => respond(c, 'accepted')}>
                      <Text style={styles.actAcceptTxt}>{t('accept') || 'Accept'}</Text>
                    </Pressable>
                  </>
                )}
                {status === 'accepted' && (
                  <Pressable
                    style={[styles.act, styles.actOutline]}
                    onPress={() => reserveCourtForChallenge(c)}>
                    <Text style={styles.actTxt}>
                      {t('reserve_a_court') || 'Reserve a Court'}
                    </Text>
                  </Pressable>
                )}
                {status === 'scheduled' && (
                  <Pressable
                    style={[styles.act, styles.actFilled]}
                    onPress={() => setScoreTarget(c)}>
                    <Text style={styles.actFilledTxt}>
                      {t('submit_score') || 'Submit Score'}
                    </Text>
                  </Pressable>
                )}
                {status === 'completed' && (
                  <Pressable
                    style={[styles.act, styles.actFilled]}
                    onPress={() => setScoreTarget(c)}>
                    <Text style={styles.actFilledTxt}>
                      {t('edit_score') || 'Edit Score'}
                    </Text>
                  </Pressable>
                )}
                {showMenu && (
                  <View style={{position: 'relative'}}>
                    <Pressable
                      style={styles.menuBtn}
                      onPress={() => setMenuId(menuId === c.id ? null : c.id)}>
                      <Text style={styles.menuDots}>⋮</Text>
                    </Pressable>
                    {menuId === c.id && (
                      <View style={styles.menu}>
                        <Pressable
                          style={styles.menuItem}
                          onPress={() => {
                            setMenuId(null);
                            setEditTarget(c);
                          }}>
                          <Text style={styles.menuItemTxt}>{t('edit') || 'Edit'}</Text>
                        </Pressable>
                        <Pressable
                          style={styles.menuItem}
                          onPress={() => confirmDelete(c)}>
                          <Text style={[styles.menuItemTxt, {color: '#EF4444'}]}>
                            {t('delete') || 'Delete'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                )}
              </View>
          </View>

          {detail ? (
            status === 'scheduled' ? (
              <Pressable onPress={() => goToReservation(c)}>
                <Text style={[styles.detail, styles.detailHi]} numberOfLines={1}>
                  {detail}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.detail} numberOfLines={1}>
                {detail}
              </Text>
            )
          ) : null}
        </View>
      </View>
    );
  };

  const visibleChallenges = challenges
    .filter(c => MY_CHALLENGE_STATUSES.includes((c.status ?? '').toLowerCase()))
    .filter(c => isAdmin || isMineChallenge(c))
    .sort((a, b) => {
      const byDate =
        moment(b.createdAt).valueOf() - moment(a.createdAt).valueOf();
      return byDate !== 0 ? byDate : (b.id ?? 0) - (a.id ?? 0);
    });

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: 24}} />
      ) : (
        <FlatList
          data={visibleChallenges}
          keyExtractor={(c, i) => String(c.id ?? i)}
          renderItem={renderChallenge}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {t('no_challenges') || 'No challenges yet'}
            </Text>
          }
          contentContainerStyle={{paddingBottom: normalize(80)}}
        />
      )}
      {isAdmin && (
        <Button
          title={t('issue_challenge') || 'Issue a Challenge'}
          onPress={() => setShowIssue(true)}
        />
      )}

      <IssueChallengeModal
        visible={showIssue || !!editTarget}
        attendees={attendees}
        scoreboard={scoreboard}
        userInfo={userInfo}
        eventData={event}
        challengesData={challenges}
        matchHistoryData={matchHistory}
        isDoubles={isDoubles}
        isAdmin={isAdmin}
        eventId={eventId}
        preset={issuePreset}
        editTarget={editTarget}
        onClose={() => {
          setShowIssue(false);
          setEditTarget(null);
          onConsumedIssuePreset?.();
        }}
        onSuccess={() => {
          setShowIssue(false);
          setEditTarget(null);
          onConsumedIssuePreset?.();
          load({silent: true});
        }}
        onReserve={reserveCourtForChallenge}
      />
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
          onChallengeResolved?.();
        }}
      />
    </View>
  );
}

/* -------------------- Issue / Edit challenge -------------------- */
function IssueChallengeModal({
  visible,
  attendees,
  scoreboard,
  userInfo,
  eventData,
  challengesData,
  matchHistoryData,
  isDoubles,
  isAdmin,
  eventId,
  preset,
  editTarget,
  onClose,
  onSuccess,
  onReserve,
}: {
  visible: boolean;
  attendees: any[];
  scoreboard: any;
  userInfo: any[];
  eventData?: any;
  challengesData?: any;
  matchHistoryData?: any;
  isDoubles: boolean;
  isAdmin: boolean;
  eventId: number;
  preset?: {challengerUserId?: number; challengedUserId?: number} | null;
  editTarget?: any;
  onClose: () => void;
  onSuccess: () => void;
  onReserve: (challenge: any) => void;
}) {
  const {t} = useTranslation();
  const isEdit = !!editTarget;
  const need = isDoubles ? 2 : 1;

  const [challenger, setChallenger] = useState<number[]>([]);
  const [challenged, setChallenged] = useState<number[]>([]);
  const [status, setStatus] = useState<'pending' | 'accepted' | 'denied' | ''>(
    '',
  );
  const [active, setActive] = useState<'challenger' | 'challenged' | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  // Player option list (id, name, avatar, gender)
  const options = useMemo(
    () =>
      (attendees ?? []).map((a: any) => ({
        id: a.userId ?? a.id,
        name: userName(a) || `#${a.userId ?? a.id}`,
        avatar: a.profileImage ?? a.profilePic,
        gender: a.gender,
      })),
    [attendees],
  );
  const optById = (id: number) =>
    options.find(o => o.id === id) ?? {
      id,
      name:
        userName(userInfo.find((u: any) => Number(u.id ?? u.userId) === id)) ||
        `#${id}`,
      avatar: undefined,
      gender: undefined,
    };

  // Pre-formed teams from the scoreboard (doubles)
  const teamOptions = useMemo(() => {
    if (!isDoubles) {
      return [] as {ids: number[]; rank: number | null}[];
    }
    const rows: any[] = scoreboard?.data ?? [];
    return rows
      .map((row: any) => {
        const ids: number[] = (
          Array.isArray(row.userIds) && row.userIds.length >= 2
            ? row.userIds
            : [row.userId, row.partnerUserId].filter(Boolean)
        ).map(Number);
        if (ids.length < 2) {
          return null;
        }
        return {
          ids,
          rank: row.position != null ? Number(row.position) : row.rank ?? null,
        };
      })
      .filter(Boolean) as {ids: number[]; rank: number | null}[];
  }, [isDoubles, scoreboard]);

  useEffect(() => {
    if (!visible) {
      setChallenger([]);
      setChallenged([]);
      setStatus('');
      setActive(null);
      setSearch('');
      return;
    }
    if (editTarget) {
      const teams = editTarget.teams ?? [];
      const cTeam =
        teams.find((tm: any) => tm.id === editTarget.challengerTeamId) ??
        teams[0];
      const oTeam =
        teams.find((tm: any) => tm.id !== editTarget.challengerTeamId) ??
        teams[1];
      const ids = (tm: any) =>
        (tm?.userTeams ?? []).map((ut: any) => Number(ut.userId));
      setChallenger(ids(cTeam));
      setChallenged(ids(oTeam));
      const st = (editTarget.status ?? '').toLowerCase();
      setStatus(['pending', 'accepted', 'denied'].includes(st) ? st : '');
    } else if (preset) {
      setChallenger(preset.challengerUserId ? [preset.challengerUserId] : []);
      setChallenged(preset.challengedUserId ? [preset.challengedUserId] : []);
    }
  }, [visible, editTarget, preset]);

  const sel = active === 'challenger' ? challenger : challenged;
  const setSel = active === 'challenger' ? setChallenger : setChallenged;
  const otherSel = active === 'challenger' ? challenged : challenger;

  // Challenger's current rank (singles: lone player; doubles: both together).
  const challengerRank = useMemo(() => {
    if (challenger.length < need) {
      return null;
    }
    return getRankForUsers(scoreboard, challenger);
  }, [challenger, scoreboard, need]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qWords = q.split(/\s+/).filter(Boolean);
    let list = options.filter(
      o => !otherSel.includes(o.id) && (!qWords.length || qWords.every(w => o.name.toLowerCase().includes(w))),
    );
    // Opponent picker: restrict to the challengeable rank range (web parity).
    if (active === 'challenged' && challengerRank !== null) {
      const upRanks = Number.isFinite(Number(eventData?.challengeUpRanks))
        ? Number(eventData.challengeUpRanks)
        : null;
      const downSpots = Number.isFinite(Number(eventData?.challengeDownSpots))
        ? Number(eventData.challengeDownSpots)
        : null;
      list = list.filter(o => {
        const r = getRankForUsers(scoreboard, [o.id]);
        if (r === null) {
          return true;
        }
        if (r === challengerRank) {
          return false;
        }
        if (r < challengerRank) {
          return upRanks === null || challengerRank - r <= upRanks;
        }
        return downSpots === null || r - challengerRank <= downSpots;
      });
      // Singles: also drop opponents that would violate the full rule set
      // (duplicate active, re-challenge window) — validate live, not on submit.
      if (need === 1 && challenger.length === need) {
        list = list.filter(
          o =>
            evaluateLadderChallengeRules({
              challengerUserIds: challenger,
              challengedUserIds: [o.id],
              eventData,
              scoreboard,
              challengesData,
              matchHistoryData,
            }).valid,
        );
      }
    }
    return list;
  }, [
    search,
    options,
    otherSel,
    active,
    challengerRank,
    scoreboard,
    eventData,
    challenger,
    need,
    challengesData,
    matchHistoryData,
  ]);

  // Doubles: web parity — the picker offers pre-formed teams (from the
  // ladder's Teams step), not individual players. Tapping a team fills both
  // roster slots at once. Same rank-eligibility range as singles, applied
  // per team instead of per player.
  const filteredTeams = useMemo(() => {
    if (!isDoubles) {
      return [] as {ids: number[]; rank: number | null}[];
    }
    const q = search.trim().toLowerCase();
    let list = teamOptions.filter(tm => !tm.ids.some(id => otherSel.includes(id)));
    if (q) {
      list = list.filter(tm =>
        tm.ids.some(id => optById(id).name.toLowerCase().includes(q)),
      );
    }
    if (active === 'challenged' && challengerRank !== null) {
      const upRanks = Number.isFinite(Number(eventData?.challengeUpRanks))
        ? Number(eventData.challengeUpRanks)
        : null;
      const downSpots = Number.isFinite(Number(eventData?.challengeDownSpots))
        ? Number(eventData.challengeDownSpots)
        : null;
      list = list.filter(tm => {
        const r = tm.rank;
        if (r === null) return true;
        if (r === challengerRank) return false;
        if (r < challengerRank) return upRanks === null || challengerRank - r <= upRanks;
        return downSpots === null || r - challengerRank <= downSpots;
      });
    }
    return [...list].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  }, [isDoubles, teamOptions, search, otherSel, active, challengerRank, eventData]);

  // Live validation of the current selection — surfaced immediately, not on submit.
  const liveRuleResult = useMemo(() => {
    if (challenger.length !== need || challenged.length !== need) {
      return null;
    }
    return evaluateLadderChallengeRules({
      challengerUserIds: challenger,
      challengedUserIds: challenged,
      eventData,
      scoreboard,
      challengesData,
      matchHistoryData,
    });
  }, [
    challenger,
    challenged,
    need,
    eventData,
    scoreboard,
    challengesData,
    matchHistoryData,
  ]);

  // Challenger-level block (max active / per-period) shown while picking an
  // opponent, even before the opponent is chosen.
  const challengerLimitReason = useMemo(() => {
    if (challenger.length !== need) {
      return null;
    }
    const probe = options.find(o => !challenger.includes(o.id));
    if (!probe) {
      return null;
    }
    const r = evaluateLadderChallengeRules({
      challengerUserIds: challenger,
      challengedUserIds: [probe.id],
      eventData,
      scoreboard,
      challengesData,
      matchHistoryData,
    });
    // Only report opponent-independent rules here.
    if (!r.valid && /active challenge|this week|this month/i.test(r.reason ?? '')) {
      return r.reason ?? null;
    }
    return null;
  }, [
    challenger,
    options,
    need,
    eventData,
    scoreboard,
    challengesData,
    matchHistoryData,
  ]);

  const liveError =
    challengerLimitReason ??
    (liveRuleResult && !liveRuleResult.valid ? liveRuleResult.reason : null);

  const pick = (id: number) => {
    if (sel.includes(id)) {
      setSel(sel.filter(x => x !== id));
    } else if (sel.length < need) {
      setSel([...sel, id]);
    }
    setSearch('');
    if (sel.length + 1 >= need) {
      setActive(null);
    }
  };

  const pickTeam = (tm: {ids: number[]; rank: number | null}) => {
    setSel(tm.ids);
    setSearch('');
    setActive(null);
  };

  // Shared create path for both "Create" and "Continue to Reserve" — returns
  // the created challenge record (or null on validation/API failure).
  const createChallenge = async (): Promise<any | null> => {
    if (challenger.length !== need || challenged.length !== need) {
      Toast.show({
        type: 'error',
        text2: t('select_both_sides') || 'Select both sides',
      });
      return null;
    }
    // Enforce ladder challenge rules (web parity).
    const ruleCheck = evaluateLadderChallengeRules({
      challengerUserIds: challenger,
      challengedUserIds: challenged,
      eventData,
      scoreboard,
      challengesData,
      matchHistoryData,
    });
    if (!ruleCheck.valid) {
      Toast.show({
        type: 'error',
        text2: ruleCheck.reason || t('challenge_not_allowed') || 'Challenge not allowed',
      });
      return null;
    }
    const body: any = isDoubles
      ? {challengerUserIds: challenger, challengedUserIds: challenged}
      : {challengerUserId: challenger[0], challengedUserId: challenged[0]};
    if (status) {
      body.status = status;
    }
    const res = await createLadderChallengeAction(eventId, body);
    if (!res) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    }
    return res || null;
  };

  const submit = async () => {
    if (isEdit) {
      if (status === 'accepted' || status === 'denied') {
        setBusy(true);
        const res = await respondToChallengeAction(editTarget.id, status);
        setBusy(false);
        if (res) {
          Toast.show({type: 'success', text2: t('updated') || 'Updated'});
          onSuccess();
        } else {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        }
      } else {
        onSuccess();
      }
      return;
    }
    setBusy(true);
    const res = await createChallenge();
    setBusy(false);
    if (res) {
      Toast.show({type: 'success', text2: t('challenge_created') || 'Created'});
      onSuccess();
    }
  };

  // "Continue to Reserve" — create the challenge, then jump straight into the
  // court booking flow instead of just closing (web parity).
  const submitAndReserve = async () => {
    setBusy(true);
    const res = await createChallenge();
    setBusy(false);
    if (res) {
      onSuccess();
      onReserve(res);
    }
  };

  const Field = ({
    side,
    label,
  }: {
    side: 'challenger' | 'challenged';
    label: string;
  }) => {
    const ids = side === 'challenger' ? challenger : challenged;
    return (
      <View style={{marginBottom: normalize(8)}}>
        <Pressable
          style={mStyles.fieldCard}
          onPress={() => {
            setActive(active === side ? null : side);
            setSearch('');
          }}>
          <View style={[mStyles.fieldPill, ids.length > 0 && mStyles.fieldPillFilled]}>
            {ids.length > 0 ? (
              <View style={mStyles.chips}>
                {ids.map(id => {
                  const o = optById(id);
                  return (
                    <View key={id} style={mStyles.chip}>
                      {o.avatar ? (
                        <FastImage
                          style={mStyles.chipAvatar}
                          source={{uri: o.avatar}}
                        />
                      ) : (
                        <ProfilePlaceholder
                          width={normalize(22)}
                          height={normalize(22)}
                        />
                      )}
                      <Text style={mStyles.chipTxt} numberOfLines={1}>
                        {o.name}
                      </Text>
                      <Pressable
                        onPress={() =>
                          (side === 'challenger'
                            ? setChallenger
                            : setChallenged)(ids.filter(x => x !== id))
                        }>
                        <Text style={mStyles.chipX}>×</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={mStyles.fieldEmptyLeft}>
                {need > 1 ? (
                  <View style={mStyles.fieldEmptyIconStack}>
                    <ProfilePlaceholder width={normalize(18)} height={normalize(18)} />
                    <ProfilePlaceholder
                      width={normalize(18)}
                      height={normalize(18)}
                      style={{marginTop: -normalize(4)}}
                    />
                  </View>
                ) : (
                  <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                )}
                <Text style={mStyles.fieldPlaceholder}>{label}</Text>
              </View>
            )}
            {ids.length < need ? (
              <PlusSvg width={normalize(20)} height={normalize(20)} />
            ) : null}
          </View>
        </Pressable>
        {active === side && ids.length < need && (
          <View style={mStyles.dropdown}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('search') || 'Search'}
              placeholderTextColor={myColors.neutral60}
              style={mStyles.searchInput}
            />
            <ScrollView style={{maxHeight: normalize(220)}} keyboardShouldPersistTaps="handled">
              {isDoubles ? (
                filteredTeams.length === 0 ? (
                  <Text style={mStyles.noOpt}>
                    {t('no_teams_found') || 'No teams found'}
                  </Text>
                ) : (
                  filteredTeams.map(tm => (
                    <Pressable
                      key={tm.ids.join('-')}
                      style={mStyles.teamOpt}
                      onPress={() => pickTeam(tm)}>
                      <View style={mStyles.teamOptAvatars}>
                        {tm.ids.map((id, i) => {
                          const o = optById(id);
                          return o.avatar ? (
                            <FastImage
                              key={id}
                              style={[
                                mStyles.teamOptAvatar,
                                i > 0 && {marginTop: -normalize(8)},
                              ]}
                              source={{uri: o.avatar}}
                            />
                          ) : (
                            <ProfilePlaceholder
                              key={id}
                              width={normalize(24)}
                              height={normalize(24)}
                              style={i > 0 && {marginTop: -normalize(8)}}
                            />
                          );
                        })}
                      </View>
                      <View style={mStyles.teamOptNames}>
                        {tm.ids.map(id => (
                          <Text key={id} style={mStyles.optTxt} numberOfLines={1}>
                            {optById(id).name}
                          </Text>
                        ))}
                      </View>
                      {tm.rank != null ? (
                        <Text style={mStyles.teamOptRank}>#{tm.rank}</Text>
                      ) : null}
                    </Pressable>
                  ))
                )
              ) : filtered.length === 0 ? (
                <Text style={mStyles.noOpt}>
                  {t('no_players_found') || 'No players found'}
                </Text>
              ) : (
                filtered.map(o => (
                  <Pressable
                    key={o.id}
                    style={mStyles.opt}
                    onPress={() => pick(o.id)}>
                    {o.avatar ? (
                      <FastImage
                        style={mStyles.optAvatar}
                        source={{uri: o.avatar}}
                      />
                    ) : (
                      <ProfilePlaceholder
                        width={normalize(34)}
                        height={normalize(34)}
                      />
                    )}
                    <Text style={mStyles.optTxt} numberOfLines={1}>
                      {o.name}
                    </Text>
                    {o.gender ? (
                      <View style={mStyles.genderBadge}>
                        <Text style={mStyles.genderTxt}>{o.gender}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };

  const statusOpts: ('pending' | 'accepted' | 'denied')[] = isEdit
    ? ['denied', 'accepted']
    : ['pending', 'accepted'];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={mStyles.backdrop}>
        <View style={mStyles.sheet}>
          <View style={mStyles.headerRow}>
            <Text style={mStyles.title}>
              {isEdit
                ? t('edit_challenge') || 'Edit Challenge'
                : t('issue_challenge') || 'Issue a Challenge'}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CloseSvg />
            </Pressable>
          </View>

          {Field({
            side: 'challenger',
            label: isDoubles
              ? t('challenger_team') || 'Challenger Team'
              : t('challenger') || 'Challenger',
          })}
          <Text style={mStyles.vsTxt}>{(t('vs') || 'vs').toUpperCase()}</Text>
          {Field({
            side: 'challenged',
            label: isDoubles
              ? t('opponent_team') || 'Opponent Team'
              : t('opponent') || 'Opponent',
          })}

          {!isEdit && liveError ? (
            <View style={mStyles.ruleError}>
              <Text style={mStyles.ruleErrorTxt}>{liveError}</Text>
            </View>
          ) : null}

          {isAdmin && (
            <View style={{marginBottom: normalize(16)}}>
              <Pressable
                style={mStyles.statusField}
                onPress={() => setStatusOpen(v => !v)}>
                <Text style={mStyles.statusFieldTxt}>
                  {status ? titleCase(status) : t('status') || 'Status'}
                </Text>
                <ChevronDownSvg width={normalize(16)} height={normalize(16)} />
              </Pressable>
              {statusOpen ? (
                <View style={mStyles.statusDropdown}>
                  {statusOpts.map(o => (
                    <Pressable
                      key={o}
                      style={mStyles.statusOpt}
                      onPress={() => {
                        setStatus(o);
                        setStatusOpen(false);
                      }}>
                      <Text
                        style={[
                          mStyles.statusOptTxt,
                          status === o && {
                            color: myColors.primary,
                            fontFamily: font[700],
                          },
                        ]}>
                        {titleCase(o)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          )}

          <View style={mStyles.row}>
            {!isEdit ? (
              <Pressable
                style={[
                  mStyles.reserveBtn,
                  (busy ||
                    status !== 'accepted' ||
                    (!!liveRuleResult && !liveRuleResult.valid)) &&
                    mStyles.reserveBtnDisabled,
                ]}
                disabled={
                  busy ||
                  status !== 'accepted' ||
                  (!!liveRuleResult && !liveRuleResult.valid)
                }
                onPress={submitAndReserve}>
                <Text style={mStyles.reserveBtnTxt}>
                  {t('continue_to_reserve') || 'Continue to Reserve'}
                </Text>
              </Pressable>
            ) : null}
            <View style={isEdit ? {flex: 1} : undefined}>
              <Button
                title={isEdit ? t('save') || 'Save' : t('create') || 'Create'}
                onPress={submit}
                isLoading={busy}
                disabled={
                  busy ||
                  (isEdit && !status) ||
                  (!isEdit && !!liveRuleResult && !liveRuleResult.valid)
                }
                style={{marginVertical: 0, minWidth: normalize(96)}}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: normalize(16)},
  card: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(10),
    padding: normalize(8),
    marginBottom: normalize(12),
  },
  detail: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
    flexShrink: 1,
  },
  detailHi: {
    fontFamily: font[700],
    color: myColors.primary,
    textDecorationLine: 'underline',
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    borderRadius: normalize(6),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  sideRowHi: {backgroundColor: myColors.primary99},
  sideLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  rankTag: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginLeft: normalize(8),
  },
  cardFooter: {
    gap: normalize(8),
    marginTop: normalize(4),
    paddingHorizontal: normalize(4),
  },
  cardFooterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  cell: {flexDirection: 'row', alignItems: 'center', gap: normalize(8), flex: 1},
  cellDoubles: {flexDirection: 'row', alignItems: 'center', gap: normalize(10), flex: 1},
  cAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: 100,
    overflow: 'hidden',
    backgroundColor: myColors.neutral95,
  },
  stackAvatars: {width: normalize(28), height: normalize(52)},
  stackSecond: {position: 'absolute', bottom: 0},
  cName: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(10),
    height: normalize(28),
    borderRadius: normalize(5),
  },
  badgeDot: {width: normalize(7), height: normalize(7), borderRadius: 100},
  badgeTxt: {fontFamily: font[500], fontSize: normalize(12)},
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  act: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(9),
    borderRadius: normalize(6),
  },
  actTxt: {fontFamily: font[700], fontSize: normalize(12), color: myColors.primary},
  actOutline: {borderWidth: 1, borderColor: myColors.primary},
  actFilled: {backgroundColor: myColors.primary},
  actFilledTxt: {fontFamily: font[700], fontSize: normalize(12), color: '#fff'},
  actAccept: {backgroundColor: '#D9F4EE'},
  actAcceptTxt: {fontFamily: font[700], fontSize: normalize(12), color: '#155846'},
  actOff: {opacity: 0.5},
  actDanger: {backgroundColor: '#FCE1E1'},
  actDangerTxt: {fontFamily: font[700], fontSize: normalize(12), color: '#B3261E'},
  menuBtn: {paddingHorizontal: normalize(8), paddingVertical: normalize(4)},
  menuDots: {fontSize: normalize(20), color: myColors.primary},
  menu: {
    position: 'absolute',
    right: 0,
    top: normalize(30),
    minWidth: normalize(130),
    backgroundColor: '#fff',
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral95,
    paddingVertical: normalize(4),
    zIndex: 50,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 4},
  },
  menuItem: {paddingHorizontal: normalize(14), paddingVertical: normalize(10)},
  menuItemTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  empty: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(24),
  },
});

const mStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(64,67,91,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    padding: normalize(16),
    maxHeight: '90%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral,
  },
  vsTxt: {
    fontFamily: font[800],
    fontStyle: 'italic',
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginBottom: normalize(8),
    textAlign: 'center',
  },
  fieldCard: {
    minHeight: normalize(56),
    borderRadius: normalize(6),
    backgroundColor: myColors.white,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderColor: '#EDEDFF',
    padding: normalize(8),
    justifyContent: 'center',
  },
  fieldPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    paddingLeft: normalize(16),
    paddingRight: normalize(12),
    paddingVertical: normalize(6),
  },
  fieldPillFilled: {backgroundColor: myColors.primary99},
  fieldEmptyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  fieldEmptyIconStack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldPlaceholder: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: normalize(8), paddingVertical: normalize(6)},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: '#fff',
    borderRadius: normalize(20),
    paddingLeft: normalize(4),
    paddingRight: normalize(10),
    paddingVertical: normalize(3),
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  chipAvatar: {width: normalize(22), height: normalize(22), borderRadius: 100},
  chipTxt: {fontFamily: font[500], fontSize: normalize(12), color: myColors.neutral30, maxWidth: normalize(120)},
  chipX: {fontSize: normalize(16), color: myColors.neutral60, paddingHorizontal: normalize(2)},
  dropdown: {
    marginTop: normalize(6),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral95,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  searchInput: {
    height: normalize(42),
    paddingHorizontal: normalize(12),
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  noOpt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    padding: normalize(16),
  },
  ruleError: {
    backgroundColor: '#FCEEEE',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    marginBottom: normalize(12),
  },
  ruleErrorTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: '#B3261E',
  },
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
  },
  optAvatar: {width: normalize(34), height: normalize(34), borderRadius: 100},
  optTxt: {flex: 1, fontFamily: font[500], fontSize: normalize(13), color: myColors.neutral30},
  teamOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  teamOptAvatars: {alignItems: 'center'},
  teamOptAvatar: {width: normalize(24), height: normalize(24), borderRadius: 100},
  teamOptNames: {flex: 1, gap: normalize(2)},
  teamOptRank: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  genderBadge: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderTxt: {fontFamily: font[600], fontSize: normalize(11), color: myColors.neutral40},
  statusField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    paddingHorizontal: normalize(12),
  },
  statusFieldTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  statusDropdown: {
    marginTop: normalize(6),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral95,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  statusOpt: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(12),
  },
  statusOptTxt: {fontFamily: font[500], fontSize: normalize(14), color: myColors.neutral40},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  reserveBtn: {
    flex: 1,
    height: normalize(48),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(12),
  },
  reserveBtnDisabled: {opacity: 0.5},
  reserveBtnTxt: {fontFamily: font[700], fontSize: normalize(14), color: myColors.primary},
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(12),
    marginBottom: normalize(10),
  },
  setInput: {
    width: normalize(64),
    height: normalize(48),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    textAlign: 'center',
    fontFamily: font[600],
    fontSize: normalize(16),
    color: myColors.neutral40,
    backgroundColor: myColors.neutral95,
  },
  dash: {fontFamily: font[700], fontSize: normalize(18), color: myColors.neutral60},
});
