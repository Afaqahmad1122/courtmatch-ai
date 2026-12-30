import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import {ShadowedView} from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import DropdownComponent, {DropdownItem} from '../../components/DropdownComponent';
import {EditSvg, TrashSvg} from '../../assets/icons';
import {
  calcuttaMatchHasTempUsers,
  canDeleteScore,
  canEditScore,
  getMatchStatus,
  isCalcuttaTournament,
  isCalcuttaType,
  isTempUser,
  resolveWinner,
  TournamentMatch,
} from '../../utils/tournamentUtils';
import {useNavigation} from '@react-navigation/native';
import {
  deleteGameScoreAction,
  getResourcesCourtsAction,
} from '../../services/V1/actions';
import {useAppSelector} from '../../redux/hooks';
import {ScreenProp} from '../../navigation/types';
import {deleteScheduleForMatch, openReserveCourtForMatch} from './scheduleReserve';
import ScoreModal from './ScoreModal';

interface Props {
  games?: any[];
  userInfo?: any[];
  isLoading?: boolean;
  tournamentType?: string;
  event?: any;
  bracketData?: any;
  isAdmin?: boolean;
  onRefresh?: () => void;
}

type FlatMatch = any;

// ── Web parity: tag/panel colors keyed by match status ──
const STATUS_PANEL_BG: Record<string, string> = {
  unscheduled: '#DEEFFF',
  scheduled: '#F6FFE2',
  completed: '#F6FFE2',
};
const TAG_COLORS: Record<string, {border: string; text: string}> = {
  unscheduled: {border: '#8BBFEF', text: '#2E6EAA'},
  scheduled: {border: '#BED788', text: '#5A7915'},
  completed: {border: '#BED788', text: '#5A7915'},
};

// Mirror web roundName labelling.
function roundLabel(roundName: string, calcutta: boolean): string {
  if (roundName === 'Round 100') {
    return 'Play off';
  }
  if (roundName === 'Round 0' && calcutta) {
    return 'Playoffs';
  }
  return roundName || 'Round N/A';
}

// Flatten bracketData → matches with roundName, exactly like web useTournamentMatches.
function flattenMatches(bracketData: any, tournamentType?: string): FlatMatch[] {
  const matches: FlatMatch[] = [];
  if (!bracketData) {
    return matches;
  }
  const isRotate = tournamentType === 'round_robin_rotate';

  const pushFrom = (
    section: any,
    bracketType: string,
    roundNameFn: (round: any) => string,
    keepBye = false,
  ) => {
    section?.roundes?.forEach((round: any) => {
      round.matches?.forEach((m: any) => {
        if (!keepBye && (m.isBye || m.bye)) {
          return;
        }
        const hasTeam1Users = !!m.teams?.[0]?.users?.length;
        const hasTeam2Users = !!m.teams?.[1]?.users?.length;
        if (
          m.team1 &&
          m.team2 &&
          String(m.team1).trim() !== '' &&
          String(m.team2).trim() !== ''
        ) {
          matches.push({
            ...m,
            bracketType,
            roundName: roundNameFn(round),
            hasUsers: hasTeam1Users && hasTeam2Users,
          });
        }
      });
    });
  };

  if (bracketData.calcutta) {
    pushFrom(bracketData.pool_1, 'Calcutta', r => r.roundName);
    return matches;
  }

  pushFrom(bracketData.winner, 'Winner', r => r.roundName);
  pushFrom(bracketData.loser, 'Loser', r => r.roundName);
  pushFrom(bracketData.championship, 'Championship', r => r.roundName);

  Object.keys(bracketData).forEach(key => {
    if (key.startsWith('pool_') && bracketData[key]?.roundes) {
      const poolNumber = key.replace('pool_', '');
      pushFrom(bracketData[key], isRotate ? 'Round Robin' : `Pool ${poolNumber}`, r =>
        isRotate ? r.roundName : `${r.roundName} - Pool ${poolNumber}`,
      );
    }
  });

  return matches;
}

function getUserOf(userInfo: any[], userId: number) {
  return (
    userInfo?.find(u => u.id === userId || u.userId === userId) || {
      id: userId,
      firstName: 'Unknown',
      lastName: 'User',
      profileImage: '',
    }
  );
}

const WinnerArrow = () => (
  <View style={styles.winnerArrow}>
    <View style={styles.triangle} />
  </View>
);

function TeamRow({
  match,
  teamIndex,
  userInfo,
  event,
  tournamentType,
  showTbPoints,
  status,
}: {
  match: any;
  teamIndex: 0 | 1;
  userInfo: any[];
  event: any;
  tournamentType: string;
  showTbPoints: boolean;
  status: string;
}) {
  const team = match.teams?.[teamIndex];
  const teamName: string = teamIndex === 0 ? match.team1 : match.team2;
  const isSingles = event?.teamSize === 1;
  const isRotate = tournamentType === 'round_robin_rotate';
  const calcutta = isCalcuttaTournament(event);
  const winnerSide = resolveWinner(match, tournamentType);
  const isWinner =
    (teamIndex === 0 && winnerSide === 'team1') ||
    (teamIndex === 1 && winnerSide === 'team2');

  const singleUser = isSingles
    ? getUserOf(userInfo, team?.users?.[0]?.id)
    : null;

  const scores = match.scores || {};
  const mainScore = teamIndex === 0 ? scores.team1Score : scores.team2Score;
  const tbData: (number | null)[] =
    team?.scores?.[0]?.tiebreakerData ?? [];

  // doubles bracketed player names
  const allUsers: any[] = team?.users ?? [];
  const visibleUsers = calcutta
    ? allUsers.filter((u: any) => !isTempUser(u.id))
    : allUsers;
  const pairingLabel = team?.pairingLabel;
  let bracketText = '';
  if (visibleUsers.length > 0) {
    bracketText =
      '[' +
      visibleUsers
        .map((u: any, i: number) => {
          const info = getUserOf(userInfo, u.id);
          const nm = `${info.firstName} ${info.lastName || ''}`.trim();
          return i === 0 ? `${nm} :` : nm;
        })
        .join(' ') +
      ' ]';
  }

  return (
    <View style={styles.teamRow}>
      {isWinner && <WinnerArrow />}
      {/* Avatar */}
      <View style={styles.avatarCircle}>
        {isSingles && singleUser?.profileImage ? (
          <FastImage style={styles.avatarImg} source={{uri: singleUser.profileImage}} />
        ) : isSingles ? (
          <ProfilePlaceholder width={normalize(40)} height={normalize(40)} />
        ) : (
          <Text style={styles.avatarInitial}>
            {(teamName || '?').charAt(0)}
          </Text>
        )}
      </View>

      {/* Names */}
      <View style={styles.nameWrap}>
        {isSingles ? (
          <Text style={styles.teamNameText} numberOfLines={2}>
            {singleUser
              ? `${singleUser.firstName} ${singleUser.lastName || ''}`.trim()
              : teamName}
          </Text>
        ) : (
          <>
            {!isRotate && (
              <Text style={styles.teamNameText} numberOfLines={1}>
                {teamName}
              </Text>
            )}
            {visibleUsers.length > 0 ? (
              <Text style={styles.playersText} numberOfLines={2}>
                {bracketText}
              </Text>
            ) : pairingLabel ? (
              <View style={styles.pairingChip}>
                <Text style={styles.pairingChipText}>{pairingLabel}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>

      {/* Score */}
      <View style={styles.scoreWrap}>
        {status === 'completed' && match.scores ? (
          <View style={styles.scoreRow}>
            {showTbPoints &&
              teamIndex === 0 &&
              tbData.some(t => t != null) && (
                <Text style={styles.tbLabel}>TB</Text>
              )}
            <View style={styles.scoreBox}>
              <Text style={styles.scoreBoxText}>
                {mainScore !== '' && mainScore != null ? String(mainScore) : ''}
              </Text>
            </View>
            {showTbPoints &&
              tbData.map((tb, i) =>
                tb != null ? (
                  <View key={String(i)} style={styles.tbBox}>
                    <Text style={styles.tbBoxText}>{tb}</Text>
                  </View>
                ) : null,
              )}
          </View>
        ) : (
          <View style={styles.qBox}>
            <Text style={styles.qBoxText}>?</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function MatchCard({
  match,
  userInfo,
  event,
  tournamentType,
  bracketData,
  currentUserId,
  isAdmin,
  resourceMap,
  showTbPoints,
  onSchedule,
  onScore,
  onDelete,
  onDeleteSchedule,
}: {
  match: any;
  userInfo: any[];
  event: any;
  tournamentType: string;
  bracketData: any;
  currentUserId: number;
  isAdmin: boolean;
  resourceMap: Record<string, string>;
  showTbPoints: boolean;
  onSchedule: (m: any) => void;
  onScore: (m: any) => void;
  onDelete: (m: any) => void;
  onDeleteSchedule: (m: any) => void;
}) {
  const asMatch: TournamentMatch = {
    ...match,
    bye: match.isBye || match.bye || false,
  } as any;
  const status = getMatchStatus(asMatch);
  const panelBg = STATUS_PANEL_BG[status] || '#F9FAFB';
  const tag = TAG_COLORS[status] || TAG_COLORS.unscheduled;
  const tagStyle = {borderColor: tag.border};

  const s1 = match.scores?.team1Score ?? '';
  const hasScore = s1 !== '';
  const hasCourt = !!match.court;
  const hasUsers = !!match.hasUsers;
  const tempUsers = calcuttaMatchHasTempUsers(match, event);

  const allMatchUsers = [
    ...(match.teams?.[0]?.users ?? []),
    ...(match.teams?.[1]?.users ?? []),
  ];
  const userIsInMatch =
    isAdmin || allMatchUsers.some(u => (u.id ?? u.userId) === currentUserId);
  const canEdit = canEditScore(match, bracketData, event);
  const canDelete = canDeleteScore(match, bracketData, event);

  const courtName = match.court
    ? resourceMap[String(match.court)] || String(match.court)
    : '';

  return (
    <ShadowedView style={styles.cardShadow}>
      <View style={styles.card}>
        {/* Colored panel: tags + actions */}
        <View style={[styles.panel, {backgroundColor: panelBg}]}>
          <View style={styles.tagsWrap}>
            <View style={[styles.tag, tagStyle]}>
              <Text style={[styles.tagText, {color: tag.text}]}>
                {match.roundName === 'Round 100'
                  ? 'Play off'
                  : match.roundName || 'Round N/A'}
              </Text>
            </View>

            {hasCourt && hasUsers && userIsInMatch && (
              <TouchableOpacity
                style={[styles.iconTag, tagStyle]}
                onPress={() => onSchedule(match)}>
                <EditSvg width={normalize(14)} height={normalize(14)} />
              </TouchableOpacity>
            )}

            {hasCourt && hasUsers && isAdmin && (
              <TouchableOpacity
                style={[styles.iconTag, {borderColor: '#E5484D'}]}
                onPress={() => onDeleteSchedule(match)}>
                <TrashSvg
                  width={normalize(14)}
                  height={normalize(14)}
                  color="#E5484D"
                />
              </TouchableOpacity>
            )}

            {match.startDateString ? (
              <View style={[styles.tag, tagStyle]}>
                <Text style={[styles.tagText, {color: tag.text}]}>
                  {moment(match.startDateString).format('HH:mm')} -{' '}
                  {moment(match.endDateString).format('HH:mm')}
                </Text>
              </View>
            ) : null}

            {hasCourt ? (
              <View style={[styles.tag, tagStyle]}>
                <Text style={[styles.tagText, {color: tag.text}]}>
                  {courtName}
                </Text>
              </View>
            ) : null}

            {/* Action buttons */}
            {!hasCourt && hasUsers && !tempUsers && userIsInMatch && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onSchedule(match)}>
                <Text style={styles.primaryBtnText}>Schedule</Text>
              </TouchableOpacity>
            )}

            {hasUsers && !hasScore && !tempUsers && userIsInMatch && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onScore(match)}>
                <Text style={styles.primaryBtnText}>Submit Score</Text>
              </TouchableOpacity>
            )}

            {hasScore && userIsInMatch && (
              <>
                <TouchableOpacity
                  disabled={!canEdit}
                  style={[styles.outlineBtn, !canEdit && styles.disabledBtn]}
                  onPress={() => onScore(match)}>
                  <Text style={styles.outlineBtnText}>Edit Score</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={!canDelete}
                  style={[styles.dangerBtn, !canDelete && styles.disabledBtn]}
                  onPress={() => onDelete(match)}>
                  <Text style={styles.dangerBtnText}>Delete Score</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* White panel: team rows */}
        <View style={styles.teamsPanel}>
          <TeamRow
            match={match}
            teamIndex={0}
            userInfo={userInfo}
            event={event}
            tournamentType={tournamentType}
            showTbPoints={showTbPoints}
            status={status}
          />
          <TeamRow
            match={match}
            teamIndex={1}
            userInfo={userInfo}
            event={event}
            tournamentType={tournamentType}
            showTbPoints={showTbPoints}
            status={status}
          />
        </View>
      </View>
    </ShadowedView>
  );
}

export default function TournamentSchedule({
  userInfo = [],
  isLoading = false,
  tournamentType = '',
  event,
  bracketData,
  isAdmin = false,
  onRefresh,
}: Props) {
  const navigation = useNavigation<ScreenProp>();
  const {userInfo: currentUser} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const currentUserId: number = currentUser?.userId;
  const calcutta = isCalcuttaType(tournamentType);
  const showTbPoints = calcutta && Number(event?.maxSet) === 1;

  const [resources, setResources] = useState<any[]>([]);
  const [selectedRound, setSelectedRound] = useState<string>('all');
  const [selectedCourt, setSelectedCourt] = useState<string>('all');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [scoreMatch, setScoreMatch] = useState<any>(null);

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
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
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
                text2: 'Schedule deleted successfully',
              });
            } catch (e) {
              Toast.show({
                type: 'error',
                text2: 'Failed to delete schedule',
              });
            }
          },
        },
      ],
    );
  };

  useEffect(() => {
    (async () => {
      if (!clubInfo?.id) {
        return;
      }
      const res = await getResourcesCourtsAction({clubId: clubInfo.id});
      if (res?.data) {
        setResources(res.data);
      } else if (Array.isArray(res)) {
        setResources(res);
      }
    })();
  }, [clubInfo?.id]);

  const resourceMap = useMemo(() => {
    const map: Record<string, string> = {};
    resources.forEach((r: any) => {
      map[String(r.id)] = r.name;
    });
    return map;
  }, [resources]);

  // The backend denormalises each game's court/time from its active reservation
  // (and clears it otherwise), so the bracket data is the source of truth — no
  // extra reservation fetch is needed, which also keeps it working for public
  // (non-admin) viewers who can't hit the by-games endpoint.
  const allMatches = useMemo(
    () => flattenMatches(bracketData, tournamentType),
    [bracketData, tournamentType],
  );

  const availableRounds = useMemo(() => {
    const set = new Set<string>();
    allMatches.forEach(m => set.add(m.roundName));
    return Array.from(set);
  }, [allMatches]);

  const availableCourts = useMemo(() => {
    const set = new Set<string>();
    allMatches.forEach(m => {
      if (m.court) {
        set.add(String(m.court));
      }
    });
    return Array.from(set);
  }, [allMatches]);

  const filteredMatches = useMemo(() => {
    return allMatches.filter(m => {
      const roundOk = selectedRound === 'all' || m.roundName === selectedRound;
      const courtOk = selectedCourt === 'all' || String(m.court) === selectedCourt;
      const scheduled = !!m.startDateString;
      const scheduleOk =
        selectedSchedule === 'all' ||
        (selectedSchedule === 'scheduled' && scheduled) ||
        (selectedSchedule === 'unscheduled' && !scheduled);
      const completed = !!m.completed;
      const statusOk =
        selectedStatus === 'all' ||
        (selectedStatus === 'completed' && completed) ||
        (selectedStatus === 'not_completed' && !completed);
      return roundOk && courtOk && scheduleOk && statusOk;
    });
  }, [
    allMatches,
    selectedRound,
    selectedCourt,
    selectedSchedule,
    selectedStatus,
  ]);

  // Group by round → date (web parity).
  const grouped = useMemo(() => {
    const byRound = new Map<string, Map<string, FlatMatch[]>>();
    filteredMatches.forEach(m => {
      const rn = m.roundName || 'Unknown Round';
      const dateKey = m.startDateString
        ? m.startDateString.split(' ')[0]
        : 'Unscheduled';
      if (!byRound.has(rn)) {
        byRound.set(rn, new Map());
      }
      const dateMap = byRound.get(rn)!;
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, []);
      }
      dateMap.get(dateKey)!.push(m);
    });
    return Array.from(byRound.entries()).map(([rn, dateMap]) => {
      const dates = Array.from(dateMap.entries()).sort(([a], [b]) => {
        if (a === 'Unscheduled') {
          return -1;
        }
        if (b === 'Unscheduled') {
          return 1;
        }
        return a.localeCompare(b);
      });
      return {roundName: rn, dates};
    });
  }, [filteredMatches]);

  const handleDelete = (match: any) => {
    if (!match?.id) {
      return;
    }
    Alert.alert(
      'Delete Score',
      'Are you sure you want to delete this score?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteGameScoreAction(match.id);
            if (res !== false) {
              Toast.show({type: 'success', text2: 'Score deleted successfully'});
              onRefresh?.();
            } else {
              Toast.show({type: 'error', text2: 'Failed to delete score'});
            }
          },
        },
      ],
    );
  };

  const roundItems: DropdownItem<string>[] = [
    {label: 'All Rounds', value: 'all'},
    ...availableRounds.map(r => ({label: roundLabel(r, calcutta), value: r})),
  ];
  const courtItems: DropdownItem<string>[] = [
    {label: 'All Courts', value: 'all'},
    ...availableCourts.map(c => ({label: resourceMap[c] || c, value: c})),
  ];
  const scheduleItems: DropdownItem<string>[] = [
    {label: 'All Schedule', value: 'all'},
    {label: 'Scheduled', value: 'scheduled'},
    {label: 'Not Scheduled', value: 'unscheduled'},
  ];
  const statusItems: DropdownItem<string>[] = [
    {label: 'All Status', value: 'all'},
    {label: 'Completed', value: 'completed'},
    {label: 'Not Completed', value: 'not_completed'},
  ];
  const findItem = (items: DropdownItem<string>[], v: string) =>
    items.find(i => i.value === v);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={myColors.primary} />
        <Text style={styles.loadingText}>Loading tournament data...</Text>
      </View>
    );
  }

  if (allMatches.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No matches found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filters */}
      <View style={styles.filtersRow}>
        <View style={styles.filterCell}>
          <DropdownComponent
            data={roundItems}
            value={findItem(roundItems, selectedRound) as any}
            onValueChange={i => setSelectedRound(i.value)}
            disabled={false}
          />
        </View>
        <View style={styles.filterCell}>
          <DropdownComponent
            data={courtItems}
            value={findItem(courtItems, selectedCourt) as any}
            onValueChange={i => setSelectedCourt(i.value)}
            disabled={false}
          />
        </View>
        <View style={styles.filterCell}>
          <DropdownComponent
            data={scheduleItems}
            value={findItem(scheduleItems, selectedSchedule) as any}
            onValueChange={i => setSelectedSchedule(i.value)}
            disabled={false}
          />
        </View>
        <View style={styles.filterCell}>
          <DropdownComponent
            data={statusItems}
            value={findItem(statusItems, selectedStatus) as any}
            onValueChange={i => setSelectedStatus(i.value)}
            disabled={false}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}>
        {grouped.map(({roundName, dates}) => (
          <View key={roundName} style={styles.roundGroup}>
            <View style={styles.roundHeader}>
              <Text style={styles.roundHeaderText}>
                {roundLabel(roundName, calcutta).toUpperCase()}
              </Text>
            </View>
            {dates.map(([date, matches]) => (
              <View key={date} style={styles.dateGroup}>
                <Text style={styles.dateHeader}>{date}</Text>
                <View style={styles.matchesGap}>
                  {matches.map((m, i) => (
                    <MatchCard
                      key={m.id ?? i}
                      match={m}
                      userInfo={userInfo}
                      event={event}
                      tournamentType={tournamentType}
                      bracketData={bracketData}
                      currentUserId={currentUserId}
                      isAdmin={isAdmin}
                      resourceMap={resourceMap}
                      showTbPoints={showTbPoints}
                      onSchedule={handleSchedule}
                      onScore={setScoreMatch}
                      onDelete={handleDelete}
                      onDeleteSchedule={handleDeleteSchedule}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>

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
          onRefresh?.();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: normalize(40),
  },
  loadingText: {
    marginTop: normalize(12),
    fontFamily: font[500],
    color: '#6B7280',
    fontSize: normalize(13),
  },
  emptyText: {
    fontFamily: font[500],
    color: '#9CA3AF',
    fontSize: normalize(14),
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: normalize(12),
    paddingTop: normalize(12),
  },
  filterCell: {
    width: '50%',
    paddingHorizontal: normalize(4),
    marginBottom: normalize(4),
  },
  listContent: {
    paddingHorizontal: normalize(12),
    paddingBottom: normalize(24),
    paddingTop: normalize(8),
  },
  roundGroup: {
    marginBottom: normalize(20),
  },
  roundHeader: {
    backgroundColor: '#EEF0FF',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(14),
    marginBottom: normalize(14),
  },
  roundHeaderText: {
    fontSize: normalize(16),
    fontFamily: font[700],
    letterSpacing: 2,
    color: '#4B5EFF',
  },
  dateGroup: {
    marginBottom: normalize(16),
  },
  dateHeader: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: '#46454F',
    marginBottom: normalize(10),
  },
  matchesGap: {
    gap: normalize(10),
  },
  // Card
  cardShadow: {
    shadowRadius: 28,
    shadowOpacity: 0.08,
    shadowColor: '#5D558E',
    shadowOffset: {width: 0, height: 7},
    borderRadius: normalize(4),
    marginBottom: normalize(10),
  },
  card: {
    borderRadius: normalize(4),
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  panel: {
    padding: normalize(14),
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(8),
  },
  tag: {
    height: normalize(28),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    borderWidth: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagText: {
    fontSize: normalize(12),
    fontFamily: font[500],
  },
  iconTag: {
    height: normalize(28),
    width: normalize(32),
    borderRadius: normalize(4),
    borderWidth: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtn: {
    height: normalize(28),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: '#fff',
  },
  outlineBtn: {
    height: normalize(28),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.primary,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  outlineBtnText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.primary,
  },
  dangerBtn: {
    height: normalize(28),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: '#E5484D',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dangerBtnText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: '#E5484D',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  // Teams panel
  teamsPanel: {
    backgroundColor: '#fff',
    padding: normalize(14),
    gap: normalize(14),
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  winnerArrow: {
    position: 'absolute',
    left: normalize(-10),
    zIndex: 10,
  },
  triangle: {
    width: 0,
    height: 0,
    borderTopWidth: normalize(5),
    borderBottomWidth: normalize(5),
    borderLeftWidth: normalize(7),
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#24A685',
  },
  avatarCircle: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: 100,
    backgroundColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: 100,
  },
  avatarInitial: {
    fontSize: normalize(13),
    fontFamily: font[500],
    color: '#4B5563',
  },
  nameWrap: {
    flex: 1,
    marginLeft: normalize(8),
  },
  teamNameText: {
    fontSize: normalize(12),
    fontFamily: font[500],
    color: '#302F37',
  },
  playersText: {
    fontSize: normalize(11),
    fontFamily: font[400],
    color: '#46454F',
    marginTop: normalize(2),
  },
  pairingChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
    borderRadius: normalize(4),
    marginTop: normalize(2),
  },
  pairingChipText: {
    fontSize: normalize(11),
    fontFamily: font[600],
    color: '#2563EB',
  },
  scoreWrap: {
    marginLeft: normalize(8),
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  tbLabel: {
    fontSize: normalize(10),
    fontFamily: font[700],
    color: '#46454F',
  },
  scoreBox: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(5),
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreBoxText: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#1F2937',
  },
  tbBox: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(5),
    backgroundColor: '#0EA5E91A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tbBoxText: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#46454F',
  },
  qBox: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qBoxText: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#9CA3AF',
  },
});
