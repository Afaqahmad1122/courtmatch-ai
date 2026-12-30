import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {ShadowedView} from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {
  isTempUser,
  resolveWinner,
  TournamentMatch,
} from '../../utils/tournamentUtils';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';

const resolveUserId = (u: any) => u?.id ?? u?.userId ?? u?.user_id;

// Derive parent team display name from a sub-team name: "Team 1A" → "Team 1".
const parentNameFromSubName = (subName: string): string =>
  subName?.replace(/\s*[A-Z]$/i, '').trim() || subName;

// Player-name line: real assigned names; pairing label only when every user
// is a temp/unassigned slot; "TBD" when there are no users at all.
const getPlayerNames = (
  users: any[],
  userInfoList: any[],
  pairingLabel?: string | null,
): string => {
  if (!users?.length) {
    return 'TBD';
  }
  const allTemp = users.every(u => isTempUser(resolveUserId(u)));
  if (allTemp) {
    return pairingLabel || 'TBD';
  }
  return users
    .filter(u => !isTempUser(resolveUserId(u)))
    .map(u => {
      const info = userInfoList?.find((x: any) => x.id === resolveUserId(u));
      return info?.firstName && info?.lastName
        ? `${info.firstName} ${info.lastName}`
        : info?.firstName || u.name || `Player ${resolveUserId(u)}`;
    })
    .join(' & ');
};

interface Props {
  match: TournamentMatch;
  userInfo?: any[];
  showRound?: boolean;
  tournamentType?: string;
  showTb?: boolean;
  onPress?: (match: TournamentMatch) => void;
}

const getUserInfo = (users: any[], userInfoList: any[]) => {
  if (!users || users.length === 0) {
    return [];
  }
  return users.map(u => {
    const uid = u?.id ?? u?.userId;
    const info = userInfoList?.find((x: any) => x.id === uid);
    return info || u;
  });
};

const PlayerRow = ({
  team,
  teamName,
  score,
  tbScore,
  showTb,
  isWinner,
  isBye,
  hideTeamName,
  userInfo,
}: {
  team: any;
  teamName?: string;
  score: string | number;
  tbScore?: string | number;
  showTb?: boolean;
  isWinner: boolean;
  isBye?: boolean;
  hideTeamName?: boolean;
  userInfo?: any[];
}) => {
  const users = team?.users || [];
  const resolvedUsers = getUserInfo(users, userInfo || []);
  const hasScore = score !== '' && score !== undefined && score !== null;
  const hasTb =
    showTb && tbScore !== '' && tbScore !== undefined && tbScore !== null;

  // Line 1: assigned player names (pairing label only when all slots are temp).
  const playerLine = users.length
    ? getPlayerNames(users, userInfo || [], team?.pairingLabel)
    : 'TBD';
  // Line 2: parent team name — the mapper already resolves match.team1/team2
  // to the parent team's name; fall back to the sub-team name.
  const teamLine =
    teamName ||
    (team?.parentTeamId != null
      ? parentNameFromSubName(team?.name || '')
      : team?.name || '');
  const showTeamLine = !hideTeamName && !!teamLine && teamLine !== playerLine;

  return (
    <View style={styles.playerRow}>
      <View style={styles.avatarStack}>
        {resolvedUsers.slice(0, 2).map((u: any, i: number) =>
          u?.profileImage ? (
            <FastImage
              key={i}
              source={{uri: u.profileImage}}
              style={[styles.avatar, i === 1 && styles.avatarOverlap]}
            />
          ) : (
            <View
              key={i}
              style={[styles.avatarPlaceholder, i === 1 && styles.avatarOverlap]}>
              <ProfilePlaceholder width={28} height={28} />
            </View>
          ),
        )}
        {resolvedUsers.length === 0 && (
          <View style={styles.avatarStack}>
            <View style={styles.avatarPlaceholder}>
              <ProfilePlaceholder width={28} height={28} />
            </View>
            <View style={[styles.avatarPlaceholder, styles.avatarOverlap]}>
              <ProfilePlaceholder width={28} height={28} />
            </View>
          </View>
        )}
      </View>

      <View style={styles.nameWrap}>
        <View style={styles.nameCol}>
          <Text
            style={[styles.playerName, isWinner && styles.winnerName]}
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

      {isBye ? (
        <View style={styles.byeBadge}>
          <Text style={styles.byeText}>BYE</Text>
        </View>
      ) : (
        <View style={styles.scoreCluster}>
          <View style={[styles.scoreBadge, isWinner && styles.scoreBadgeWinner]}>
            <Text style={[styles.scoreText, isWinner && styles.scoreTextWinner]}>
              {hasScore ? String(score) : '?'}
            </Text>
          </View>
          {hasTb && (
            <View style={styles.tbBadge}>
              <Text style={styles.tbBadgeText}>{String(tbScore)}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

export default function TournamentMatchCard({
  match,
  userInfo = [],
  showRound = false,
  tournamentType,
  showTb = false,
  onPress,
}: Props) {
  const team1 = match.teams?.[0];
  const team2 = match.teams?.[1];
  const s1 = match.scores?.team1Score;
  const s2 = match.scores?.team2Score;
  const tb1 = match.scores?.team1TbScore;
  const tb2 = match.scores?.team2TbScore;

  const winnerSide = resolveWinner(match, tournamentType);
  const team1Won = winnerSide === 'team1';
  const team2Won = winnerSide === 'team2';

  // Rotate partner: partnerships are ad-hoc each round, so the placeholder
  // "team" name carries no meaning — show players only.
  const hideTeamName = tournamentType === 'round_robin_rotate';

  return (
    <ShadowedView style={styles.cardShadow}>
      <Pressable
        onPress={onPress ? () => onPress(match) : undefined}
        style={styles.card}>
        {showRound && match.round != null && (
          <Text style={styles.roundLabel}>Round {match.round}</Text>
        )}
        {match.bye ? (
          <PlayerRow
            team={team1}
            teamName={match.team1}
            score=""
            isWinner={true}
            isBye={true}
            hideTeamName={hideTeamName}
            userInfo={userInfo}
          />
        ) : (
          <>
            <PlayerRow
              team={team1}
              teamName={match.team1}
              score={s1 ?? ''}
              tbScore={tb1}
              showTb={showTb}
              isWinner={team1Won}
              hideTeamName={hideTeamName}
              userInfo={userInfo}
            />
            <View style={styles.divider} />
            <PlayerRow
              team={team2}
              teamName={match.team2}
              score={s2 ?? ''}
              tbScore={tb2}
              showTb={showTb}
              isWinner={team2Won}
              hideTeamName={hideTeamName}
              userInfo={userInfo}
            />
          </>
        )}
      </Pressable>
    </ShadowedView>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    borderRadius: normalize(8),
    marginBottom: normalize(12),
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 4},
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(10),
  },
  roundLabel: {
    fontSize: normalize(11),
    fontFamily: font[600],
    color: '#908F99',
    marginBottom: normalize(6),
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: normalize(36),
  },
  avatarStack: {
    flexDirection: 'row',
    marginRight: normalize(14),
  },
  avatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: 1,
    borderColor: '#fff',
  },
  avatarOverlap: {
    marginLeft: -normalize(10),
  },
  avatarPlaceholder: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: '#F0F0F5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fff',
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
  playerName: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#505050',
    lineHeight: normalize(18),
  },
  teamNameLine: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#908F99',
    lineHeight: normalize(16),
  },
  winnerName: {
    fontFamily: font[700],
    color: '#1A1A1A',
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
  scoreBadge: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreBadgeWinner: {
    backgroundColor: '#EEEEFF',
  },
  scoreText: {
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#717171',
  },
  scoreTextWinner: {
    color: '#504AFF',
  },
  tbBadge: {
    minWidth: normalize(22),
    height: normalize(22),
    paddingHorizontal: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: '#0EA5E91A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tbBadgeText: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: '#0F172A',
  },
  byeBadge: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(3),
    borderRadius: normalize(5),
    backgroundColor: '#F0F0F0',
  },
  byeText: {
    fontSize: normalize(11),
    fontFamily: font[600],
    color: '#AAAAAA',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: normalize(4),
  },
});
