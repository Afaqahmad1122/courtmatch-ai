import React, {useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {CloseSvg, EditSvg, TrashSvg} from '../../assets/icons';
import {useAppSelector} from '../../redux/hooks';
import {getResourcesCourtsAction} from '../../services/V1/actions';
import {
  calcuttaMatchHasTempUsers,
  canDeleteScore,
  canEditScore,
  getMatchStatus,
  isTempUser,
  resolveWinner,
  TournamentMatch,
} from '../../utils/tournamentUtils';

interface Props {
  visible: boolean;
  match: any;
  userInfo: any[];
  currentUserId: number;
  tournamentType?: string;
  event?: any;
  bracketData?: any;
  isAdmin?: boolean;
  onClose: () => void;
  onSchedule: (match: any) => void;
  onScore: (match: any) => void;
  onDeleteScore?: (match: any) => void;
  onDeleteSchedule?: (match: any) => void;
}

function getUserInfo(userInfo: any[], userId: number) {
  return userInfo?.find(u => u.id === userId || u.userId === userId);
}

function TeamRow({
  team,
  teamName,
  userInfo,
  isWinner,
  showTb,
}: {
  team: any;
  teamName?: string;
  userInfo: any[];
  isWinner?: boolean;
  showTb?: boolean;
}) {
  const users: any[] = team?.users ?? [];
  const score = team?.scores?.[0]?.score;
  const hasScore = score !== '' && score !== undefined && score !== null;
  const tbScore = team?.scores?.[0]?.tiebreakerData?.[0];
  const hasTb = showTb && tbScore != null && tbScore !== '';

  const resolveId = (u: any) => u?.id ?? u?.userId ?? u?.user_id;
  const allTemp =
    users.length > 0 && users.every(u => isTempUser(resolveId(u)));
  // Line 1: assigned player names; pairing label only when all slots are temp.
  const playerLine = !users.length
    ? 'TBD'
    : allTemp
    ? team?.pairingLabel || 'TBD'
    : users
        .filter(u => !isTempUser(resolveId(u)))
        .map(u => {
          const info = getUserInfo(userInfo, resolveId(u));
          return info?.firstName && info?.lastName
            ? `${info.firstName} ${info.lastName}`
            : info?.firstName ?? u.name ?? '';
        })
        .filter(Boolean)
        .join(' & ');
  // Line 2: parent team name (resolved by the mapper into match.team1/team2).
  const rawTeamName: string = team?.name || '';
  const teamLine =
    teamName ||
    (team?.parentTeamId != null
      ? rawTeamName.replace(/\s*[A-Z]$/i, '').trim() || rawTeamName
      : rawTeamName);
  const showTeamLine = !!teamLine && teamLine !== playerLine;

  return (
    <View style={styles.teamRow}>
      <View style={styles.teamAvatars}>
        {users.length > 0 ? (
          users.slice(0, 2).map((u: any, i: number) => {
            const info = getUserInfo(userInfo, u.id ?? u.userId);
            return (
              <View
                key={i}
                style={[styles.avatarWrap, i > 0 && styles.avatarOverlap]}>
                {info?.profileImage ? (
                  <FastImage
                    style={styles.avatar}
                    source={{uri: info.profileImage}}
                  />
                ) : (
                  <ProfilePlaceholder
                    width={normalize(32)}
                    height={normalize(32)}
                  />
                )}
              </View>
            );
          })
        ) : (
          <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
        )}
      </View>
      <View style={styles.nameWrap}>
        {isWinner && <Text style={styles.winnerArrow}>▸</Text>}
        <View style={styles.nameCol}>
          <Text
            style={[styles.teamName, isWinner && styles.teamNameWinner]}
            numberOfLines={1}>
            {playerLine}
          </Text>
          {showTeamLine && (
            <Text style={styles.teamNameLine} numberOfLines={1}>
              {teamLine}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.scoreCluster}>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>
            {hasScore ? String(score) : '?'}
          </Text>
        </View>
        {hasScore && hasTb && (
          <View style={styles.tbBadge}>
            <Text style={styles.tbBadgeText}>{String(tbScore)}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function MatchDetailModal({
  visible,
  match,
  userInfo,
  currentUserId,
  tournamentType,
  event,
  bracketData,
  isAdmin,
  onClose,
  onSchedule,
  onScore,
  onDeleteScore,
  onDeleteSchedule,
}: Props) {
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  // Court name lookup for the game's scheduled resource.
  const [resources, setResources] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!clubInfo?.id) {
        return;
      }
      const res = await getResourcesCourtsAction({clubId: clubInfo.id});
      const list = res?.data ?? (Array.isArray(res) ? res : []);
      if (!cancelled) {
        setResources(list ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clubInfo?.id]);

  if (!match) {
    return null;
  }

  const team1 = match.teams?.[0];
  const team2 = match.teams?.[1];
  const s1 = team1?.scores?.[0]?.score ?? '';
  const s2 = team2?.scores?.[0]?.score ?? '';
  const tb1 = team1?.scores?.[0]?.tiebreakerData?.[0] ?? '';
  const tb2 = team2?.scores?.[0]?.tiebreakerData?.[0] ?? '';

  const asMatch: TournamentMatch = {
    team1: team1?.name || '',
    team2: team2?.name || '',
    winner: '',
    loser: '',
    bye: match.isBye || false,
    scores: {
      team1Score: s1,
      team2Score: s2,
      team1TbScore: tb1,
      team2TbScore: tb2,
    },
    startDate: match.startDate,
    endDate: match.endDate,
  };

  const status = getMatchStatus(asMatch);
  const winnerSide = resolveWinner(asMatch, tournamentType);
  const hasScore = s1 !== '' && s2 !== '';

  const allMatchUsers = [
    ...(team1?.users ?? []),
    ...(team2?.users ?? []),
  ];
  const isParticipant = allMatchUsers.some(
    u => (u.id ?? u.userId) === currentUserId,
  );
  const userIsInMatch = isAdmin || isParticipant;
  // The game's scheduled court/time, kept in sync with the reservation by editGame.
  const scheduledCourtId = match.court ?? match.resourceId;
  const hasCourt = !!scheduledCourtId;
  const hasUsers =
    (team1?.users?.length ?? 0) > 0 && (team2?.users?.length ?? 0) > 0;
  const tempUsers = calcuttaMatchHasTempUsers(match, event);
  const canEdit = canEditScore(match, bracketData, event);
  const canDelete = canDeleteScore(match, bracketData, event);
  // Per-set tiebreaker points only show for Calcutta best-of-1 (web parity).
  const showTb =
    tournamentType === 'calcutta' && Number(event?.maxSet) === 1;

  const roundLabel =
    match.round != null
      ? `R${match.round}`
      : status === 'completed'
      ? 'Completed'
      : 'Match';
  const courtName = scheduledCourtId
    ? resources.find((r: any) => String(r.id) === String(scheduledCourtId))
        ?.name ?? String(scheduledCourtId)
    : '';
  const timeLabel =
    match.startDateString && match.endDateString
      ? `${moment(match.startDateString).format('MMM D, HH:mm')} - ${moment(
          match.endDateString,
        ).format('HH:mm')}`
      : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Match Details</Text>
            <Pressable
              onPress={onClose}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg width={normalize(34)} height={normalize(34)} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Blue action panel */}
            <View style={styles.panel}>
              <View style={styles.panelTags}>
                <View style={styles.roundBadge}>
                  <Text style={styles.roundBadgeText}>{roundLabel}</Text>
                </View>

                {!match.isBye && hasCourt && hasUsers && userIsInMatch && (
                  <Pressable
                    style={styles.editIconBtn}
                    onPress={() => {
                      onClose();
                      onSchedule(match);
                    }}>
                    <EditSvg
                      width={normalize(16)}
                      height={normalize(16)}
                      color="#3B5BDB"
                    />
                  </Pressable>
                )}

                {!match.isBye && hasCourt && hasUsers && isAdmin && (
                  <Pressable
                    style={[styles.editIconBtn, {borderColor: '#E5484D'}]}
                    onPress={() => {
                      onClose();
                      onDeleteSchedule?.(match);
                    }}>
                    <TrashSvg
                      width={normalize(16)}
                      height={normalize(16)}
                      color="#E5484D"
                    />
                  </Pressable>
                )}

                {timeLabel ? (
                  <View style={styles.infoBadge}>
                    <Text style={styles.infoBadgeText}>{timeLabel}</Text>
                  </View>
                ) : null}
                {courtName ? (
                  <View style={styles.infoBadge}>
                    <Text style={styles.infoBadgeText}>{courtName}</Text>
                  </View>
                ) : null}
              </View>

              {/* Action buttons */}
              {!match.isBye && userIsInMatch && (
                <View style={styles.actionRow}>
                  {!hasCourt && hasUsers && !tempUsers && (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => {
                        onClose();
                        onSchedule(match);
                      }}>
                      <Text style={styles.actionBtnText}>Schedule</Text>
                    </TouchableOpacity>
                  )}

                  {hasUsers && !hasScore && !tempUsers && (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => {
                        onClose();
                        onScore(match);
                      }}>
                      <Text style={styles.actionBtnText}>Submit Score</Text>
                    </TouchableOpacity>
                  )}

                  {hasScore && (
                    <>
                      <TouchableOpacity
                        disabled={!canEdit}
                        style={[
                          styles.actionBtnOutline,
                          !canEdit && styles.disabledBtn,
                        ]}
                        onPress={() => {
                          onClose();
                          onScore(match);
                        }}>
                        <Text style={styles.actionBtnOutlineText}>
                          Edit Score
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={!canDelete}
                        style={[
                          styles.dangerBtn,
                          !canDelete && styles.disabledBtn,
                        ]}
                        onPress={() => onDeleteScore?.(match)}>
                        <Text style={styles.dangerBtnText}>Delete Score</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}
            </View>

            {/* Teams */}
            <View style={styles.teamsWrap}>
              {match.isBye ? (
                <View style={styles.byeRow}>
                  <Text style={styles.byeText}>BYE</Text>
                </View>
              ) : (
                <>
                  <TeamRow
                    team={team1}
                    teamName={match.team1}
                    userInfo={userInfo}
                    isWinner={winnerSide === 'team1'}
                    showTb={showTb}
                  />
                  <View style={styles.divider} />
                  <TeamRow
                    team={team2}
                    teamName={match.team2}
                    userInfo={userInfo}
                    isWinner={winnerSide === 'team2'}
                    showTb={showTb}
                  />
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000060',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(40),
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: normalize(20),
    paddingBottom: normalize(16),
  },
  headerTitle: {
    fontSize: normalize(22),
    fontFamily: font[700],
    color: '#46454F',
  },
  panel: {
    backgroundColor: '#EAF1FC',
    borderRadius: normalize(10),
    padding: normalize(16),
    marginBottom: normalize(16),
    gap: normalize(14),
  },
  panelTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(8),
  },
  roundBadge: {
    paddingHorizontal: normalize(12),
    height: normalize(34),
    justifyContent: 'center',
    borderRadius: normalize(8),
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#C9D6F2',
  },
  roundBadgeText: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#3B5BDB',
  },
  editIconBtn: {
    width: normalize(38),
    height: normalize(34),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(8),
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#C9D6F2',
  },
  infoBadge: {
    paddingHorizontal: normalize(12),
    height: normalize(34),
    justifyContent: 'center',
    borderRadius: normalize(8),
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#C9D6F2',
  },
  infoBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: '#3B5BDB',
  },
  teamsWrap: {
    marginBottom: normalize(8),
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(6),
  },
  teamAvatars: {
    flexDirection: 'row',
    marginRight: normalize(14),
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 100,
  },
  avatarOverlap: {
    marginLeft: normalize(-8),
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: 100,
  },
  nameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  nameCol: {
    flex: 1,
    minWidth: 0,
  },
  winnerArrow: {
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#24A685',
  },
  teamName: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#1A1A1A',
    lineHeight: normalize(18),
  },
  teamNameLine: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#908F99',
    lineHeight: normalize(16),
  },
  teamNameWinner: {
    fontFamily: font[700],
  },
  pairingBadge: {
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    borderRadius: normalize(4),
    backgroundColor: '#EEF1FF',
  },
  pairingBadgeText: {
    fontSize: normalize(10),
    fontFamily: font[700],
    color: '#504AFF',
  },
  scoreCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  tbBadge: {
    minWidth: normalize(24),
    height: normalize(24),
    paddingHorizontal: normalize(4),
    borderRadius: normalize(5),
    backgroundColor: '#0EA5E91A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tbBadgeText: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: '#0F172A',
  },
  scoreBadge: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(8),
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: normalize(15),
    fontFamily: font[700],
    color: '#717171',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: normalize(8),
  },
  byeRow: {
    alignItems: 'center',
    paddingVertical: normalize(8),
  },
  byeText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#908F99',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(10),
  },
  actionBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(8),
    paddingVertical: normalize(11),
    paddingHorizontal: normalize(22),
    alignItems: 'center',
  },
  dangerBtn: {
    borderRadius: normalize(8),
    paddingVertical: normalize(11),
    paddingHorizontal: normalize(18),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5484D',
    backgroundColor: '#fff',
  },
  dangerBtnText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#E5484D',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  actionBtnText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#fff',
  },
  actionBtnOutline: {
    borderRadius: normalize(8),
    paddingVertical: normalize(11),
    paddingHorizontal: normalize(18),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: myColors.primary,
    backgroundColor: '#fff',
  },
  actionBtnOutlineText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: myColors.primary,
  },
});
