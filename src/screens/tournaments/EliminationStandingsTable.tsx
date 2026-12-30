import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {BracketData} from '../../utils/tournamentUtils';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {BronzeMedal, GoldMedal, SilverMedal} from './StandingMedals';

interface Props {
  bracketData: BracketData | null;
  event?: any;
  userInfo?: any[];
  isLoading?: boolean;
}

interface Stat {
  id: number | string;
  name: string;
  teamNumber?: number;
  users?: any[];
  wins: number;
  losses: number;
  played: number;
}

function collectAllMatches(bracketData: any): any[] {
  const winnerRounds =
    bracketData?.winner?.roundes ?? bracketData?.roundes ?? [];
  const loserRounds = bracketData?.loser?.roundes ?? [];
  const matches: any[] = [];
  for (const round of [...winnerRounds, ...loserRounds]) {
    for (const match of round.matches ?? []) {
      matches.push(match);
    }
  }
  return matches;
}

function collectFirstRoundMatches(bracketData: any): any[] {
  const winnerRounds =
    bracketData?.winner?.roundes ?? bracketData?.roundes ?? [];
  const firstRound = winnerRounds[0];
  return firstRound?.matches ?? [];
}

const hasSubmittedScore = (m: any) => {
  const t1 = m?.scores?.team1Score;
  const t2 = m?.scores?.team2Score;
  return (
    t1 !== undefined &&
    t1 !== null &&
    t1 !== '' &&
    t2 !== undefined &&
    t2 !== null &&
    t2 !== ''
  );
};

const isCompleted = (m: any) =>
  m.winner && m.winner !== '' && (m.stage !== 'pending' || hasSubmittedScore(m));

const ROW_BG = (index: number): string =>
  index === 0
    ? '#FFFAEB'
    : index === 1
    ? '#F6F8FB'
    : index === 2
    ? '#FFF3EBB2'
    : '#fff';

function RankBadge({index}: {index: number}) {
  if (index === 0) {
    return <GoldMedal />;
  }
  if (index === 1) {
    return <SilverMedal />;
  }
  if (index === 2) {
    return <BronzeMedal />;
  }
  return (
    <View style={styles.rankBox}>
      <Text style={styles.rankBoxText}>{index + 1}</Text>
    </View>
  );
}

function Avatar({profileImage}: {profileImage?: string}) {
  return profileImage ? (
    <FastImage style={styles.avatar} source={{uri: profileImage}} />
  ) : (
    <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
  );
}

export default function EliminationStandingsTable({
  bracketData,
  event,
  userInfo = [],
  isLoading = false,
}: Props) {
  const teamSize: number = event?.teamSize || 1;
  const userEventsInfo: any[] = userInfo || event?.config?.userInfo || [];
  const isSingles = teamSize === 1;
  const userEvents: any[] = event?.userEvents || [];

  const getUserInfo = (userId: any) =>
    userEventsInfo.find((u: any) => u.id === userId) || null;

  const stats = React.useMemo<Stat[]>(() => {
    const map = new Map<string | number, Stat>();
    if (!bracketData) {
      return [];
    }

    if (isSingles) {
      for (const ue of userEvents) {
        const info = userEventsInfo.find((u: any) => u.id === ue.userId);
        if (!info) {
          continue;
        }
        const fullName =
          `${info.firstName || ''} ${info.lastName || ''}`.trim() ||
          `User ${ue.userId}`;
        map.set(ue.userId, {
          id: ue.userId,
          name: fullName,
          users: [{id: ue.userId}],
          wins: 0,
          losses: 0,
          played: 0,
        });
      }

      const teamNameToUserId = new Map<string, number>();
      for (const m of collectAllMatches(bracketData)) {
        for (const side of [0, 1] as const) {
          const teamData = m.teams?.[side];
          const name: string = side === 0 ? m.team1 : m.team2;
          if (!name || name === 'BYE' || name === 'TBD' || name.trim() === '') {
            continue;
          }
          const userId = teamData?.users?.[0]?.id;
          if (userId != null) {
            teamNameToUserId.set(name, userId);
          }
        }
      }

      for (const m of collectAllMatches(bracketData)) {
        const byeMatch = m.bye || m.stage === 'bye';
        if (byeMatch) {
          const realName =
            m.team1 && m.team1 !== 'BYE' && m.team1 !== 'TBD'
              ? m.team1
              : m.team2 && m.team2 !== 'BYE' && m.team2 !== 'TBD'
              ? m.team2
              : null;
          if (realName) {
            const uid = teamNameToUserId.get(realName);
            if (uid != null && map.has(uid)) {
              const s = map.get(uid)!;
              s.wins += 1;
              s.played += 1;
            }
          }
          continue;
        }
        if (!isCompleted(m)) {
          continue;
        }
        if (m.winner) {
          const uid = teamNameToUserId.get(m.winner);
          if (uid != null && map.has(uid)) {
            const s = map.get(uid)!;
            s.wins += 1;
            s.played += 1;
          }
        }
        if (m.loser) {
          const uid = teamNameToUserId.get(m.loser);
          if (uid != null && map.has(uid)) {
            const s = map.get(uid)!;
            s.losses += 1;
            s.played += 1;
          }
        }
      }
    } else {
      const teamNameToId = new Map<string, string | number>();
      for (const m of collectFirstRoundMatches(bracketData)) {
        for (const side of [0, 1] as const) {
          const teamData = m.teams?.[side];
          const name: string = side === 0 ? m.team1 : m.team2;
          if (!name || name === 'BYE' || name === 'TBD' || name.trim() === '') {
            continue;
          }
          const teamId = teamData?.id ?? name;
          if (!map.has(teamId)) {
            map.set(teamId, {
              id: teamId,
              name,
              teamNumber: teamData?.teamNumber,
              users: teamData?.users ?? [],
              wins: 0,
              losses: 0,
              played: 0,
            });
          }
          teamNameToId.set(name, teamId);
        }
      }

      for (const m of collectAllMatches(bracketData)) {
        const byeMatch = m.bye || m.stage === 'bye';
        if (byeMatch) {
          const realName =
            m.team1 && m.team1 !== 'BYE' && m.team1 !== 'TBD'
              ? m.team1
              : m.team2 && m.team2 !== 'BYE' && m.team2 !== 'TBD'
              ? m.team2
              : null;
          if (realName) {
            const tid = teamNameToId.get(realName);
            if (tid != null && map.has(tid)) {
              const s = map.get(tid)!;
              s.wins += 1;
              s.played += 1;
            }
          }
          continue;
        }
        if (!isCompleted(m)) {
          continue;
        }
        if (m.winner) {
          const tid = teamNameToId.get(m.winner);
          if (tid != null && map.has(tid)) {
            const s = map.get(tid)!;
            s.wins += 1;
            s.played += 1;
          }
        }
        if (m.loser) {
          const tid = teamNameToId.get(m.loser);
          if (tid != null && map.has(tid)) {
            const s = map.get(tid)!;
            s.losses += 1;
            s.played += 1;
          }
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.wins - a.wins || a.losses - b.losses,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bracketData, userEvents, userEventsInfo, isSingles]);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={myColors.primary} />
      </View>
    );
  }

  if (stats.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No Results yet</Text>
      </View>
    );
  }

  const renderRow = (s: Stat, index: number) => (
    <View key={String(s.id) + index}>
      <View style={[styles.row, {backgroundColor: ROW_BG(index)}]}>
        <View style={styles.posCell}>
          <RankBadge index={index} />
          {isSingles ? (
            <View style={styles.nameInline}>
              {(() => {
                const firstUser = s.users?.[0];
                const u = firstUser ? getUserInfo(firstUser.id) : null;
                return (
                  <>
                    <Avatar profileImage={u?.profileImage} />
                    <Text style={styles.nameText} numberOfLines={1}>
                      {u ? `${u.firstName} ${u.lastName || ''}`.trim() : s.name}
                    </Text>
                  </>
                );
              })()}
            </View>
          ) : (
            <View style={styles.doublesWrap}>
              {(s.users ?? []).length > 0 ? (
                (s.users ?? []).map((u: any, ui: number) => {
                  const info = getUserInfo(u.id);
                  return (
                    <View key={ui} style={styles.nameInline}>
                      <Avatar profileImage={info?.profileImage} />
                      <Text style={styles.nameText} numberOfLines={1}>
                        {info
                          ? `${info.firstName} ${info.lastName || ''}`.trim()
                          : u.name ?? s.name}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.nameText} numberOfLines={1}>
                  {s.name}
                </Text>
              )}
            </View>
          )}
        </View>
        <Text style={styles.statCell}>{s.played}</Text>
        <Text style={[styles.statCell, styles.winCell]}>{s.wins}</Text>
        <Text style={[styles.statCell, styles.loseCell]}>{s.losses}</Text>
      </View>
      <View style={styles.divider} />
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.headerCell, styles.posHeader]}>POS</Text>
        <Text style={styles.headerStat}>P</Text>
        <Text style={styles.headerStat}>W</Text>
        <Text style={styles.headerStat}>L</Text>
      </View>
      {stats.map((s, index) => renderRow(s, index))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: normalize(60),
  },
  emptyText: {
    fontSize: normalize(15),
    fontFamily: font[700],
    color: '#6F6E77',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBFBFC',
    height: normalize(48),
    paddingHorizontal: normalize(4),
  },
  headerCell: {
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#6F6E77',
  },
  posHeader: {
    flex: 1,
  },
  headerStat: {
    width: normalize(34),
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#6F6E77',
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: normalize(64),
    borderRadius: normalize(6),
    paddingHorizontal: normalize(4),
    paddingVertical: normalize(6),
  },
  posCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  doublesWrap: {
    flex: 1,
    marginLeft: normalize(8),
  },
  nameInline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: normalize(8),
  },
  nameText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#46454F',
    marginLeft: normalize(6),
    maxWidth: normalize(170),
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: 100,
  },
  rankBox: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankBoxText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: myColors.primary,
  },
  statCell: {
    width: normalize(34),
    fontSize: normalize(13),
    fontFamily: font[400],
    color: '#46454F',
    textAlign: 'center',
  },
  winCell: {
    fontFamily: font[700],
    color: '#1B7C64',
  },
  loseCell: {
    fontFamily: font[700],
    color: '#B3261E',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F1F4',
    marginVertical: normalize(2),
  },
});
