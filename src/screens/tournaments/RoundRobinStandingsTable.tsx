import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  tournamentType?: string;
  isLoading?: boolean;
}

interface Stat {
  id: number | string;
  name: string;
  teamNumber?: number;
  users?: any[];
  wins: number;
  losses: number;
  draws: number;
  played: number;
  totalScore: number;
  poolNumber: number;
}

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

export default function RoundRobinStandingsTable({
  bracketData,
  event,
  userInfo = [],
  tournamentType = '',
  isLoading = false,
}: Props) {
  const teamSize: number = event?.teamSize || 1;
  const type: string = tournamentType || event?.tournamentType || '';
  const isRotate = type === 'round_robin_rotate';
  const isSingles = teamSize === 1 || isRotate;
  const userEventsInfo: any[] = userInfo || event?.config?.userInfo || [];

  const getUserInfo = (userId: any) =>
    userEventsInfo.find((u: any) => u.id === userId) || null;

  const stats = React.useMemo<Stat[]>(() => {
    const poolKeys = Object.keys(bracketData || {})
      .filter(k => k.startsWith('pool_'))
      .sort();
    const allStats: Stat[] = [];

    for (const poolKey of poolKeys) {
      const poolNumber = parseInt(poolKey.replace('pool_', ''), 10);
      const poolData = (bracketData as any)[poolKey];
      const map = new Map<string | number, Stat>();

      const ensurePlayer = (user: any, poolNum: number) => {
        if (!user?.id) {
          return;
        }
        if (map.has(user.id)) {
          return;
        }
        const info = getUserInfo(user.id);
        map.set(user.id, {
          id: user.id,
          name: info
            ? `${info.firstName} ${info.lastName || ''}`.trim()
            : user.name || String(user.id),
          users: [user],
          wins: 0,
          losses: 0,
          draws: 0,
          played: 0,
          totalScore: 0,
          poolNumber: poolNum,
        });
      };

      const rounds = poolData?.roundes ?? [];
      for (const round of rounds) {
        for (const match of round.matches ?? []) {
          if (match.isBye || match.team2 === 'BYE' || match.team1 === 'BYE') {
            continue;
          }
          const t1 = match.teams?.[0];
          const t2 = match.teams?.[1];

          if (isRotate) {
            for (const u of t1?.users ?? []) {
              ensurePlayer(u, poolNumber);
            }
            for (const u of t2?.users ?? []) {
              ensurePlayer(u, poolNumber);
            }
            const hasScore = match.teams?.some((x: any) =>
              x.scores?.some(
                (y: any) =>
                  y.score !== undefined && y.score !== null && y.score !== '',
              ),
            );
            if (!hasScore) {
              continue;
            }
            const score1 = Number(t1?.scores?.[0]?.score) || 0;
            const score2 = Number(t2?.scores?.[0]?.score) || 0;
            for (const u of t1?.users ?? []) {
              const s = map.get(u.id);
              if (!s) {
                continue;
              }
              s.played++;
              s.totalScore += score1;
              if (score1 > score2) {
                s.wins++;
              } else if (score2 > score1) {
                s.losses++;
              } else {
                s.draws++;
              }
            }
            for (const u of t2?.users ?? []) {
              const s = map.get(u.id);
              if (!s) {
                continue;
              }
              s.played++;
              s.totalScore += score2;
              if (score2 > score1) {
                s.wins++;
              } else if (score1 > score2) {
                s.losses++;
              } else {
                s.draws++;
              }
            }
          } else {
            const ensure = (teamData: any, name: string) => {
              if (
                !name ||
                name === 'BYE' ||
                name === 'TBD' ||
                name.trim() === ''
              ) {
                return;
              }
              const key = teamData?.id ?? name;
              if (!map.has(key)) {
                map.set(key, {
                  id: key,
                  name,
                  teamNumber: teamData?.teamNumber,
                  users: teamData?.users ?? [],
                  wins: 0,
                  losses: 0,
                  draws: 0,
                  played: 0,
                  totalScore: 0,
                  poolNumber,
                });
              }
            };

            if (t1) {
              ensure(t1, match.team1);
            }
            if (t2) {
              ensure(t2, match.team2);
            }

            const hasScore = match.teams?.some((x: any) =>
              x.scores?.some(
                (y: any) =>
                  y.score !== undefined && y.score !== null && y.score !== '',
              ),
            );
            if (!hasScore) {
              continue;
            }
            const score1 = Number(t1?.scores?.[0]?.score) || 0;
            const score2 = Number(t2?.scores?.[0]?.score) || 0;
            const key1 = t1?.id ?? match.team1;
            const key2 = t2?.id ?? match.team2;
            const s1 = map.get(key1);
            const s2 = map.get(key2);
            if (s1) {
              s1.played++;
              s1.totalScore += score1;
              if (score1 > score2) {
                s1.wins++;
              } else if (score2 > score1) {
                s1.losses++;
              } else {
                s1.draws++;
              }
            }
            if (s2) {
              s2.played++;
              s2.totalScore += score2;
              if (score2 > score1) {
                s2.wins++;
              } else if (score1 > score2) {
                s2.losses++;
              } else {
                s2.draws++;
              }
            }
          }
        }
      }

      const sorted = Array.from(map.values()).sort(
        (a, b) =>
          b.totalScore - a.totalScore || b.wins - a.wins || a.losses - b.losses,
      );
      allStats.push(...sorted);
    }

    return allStats;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bracketData, isRotate]);

  const poolKeys = Object.keys(bracketData || {})
    .filter(k => k.startsWith('pool_'))
    .sort();
  const multiPool = poolKeys.length > 1;
  const groups: {label: string; items: Stat[]}[] = multiPool
    ? poolKeys.map(pk => {
        const pn = parseInt(pk.replace('pool_', ''), 10);
        return {
          label: `Pool ${String.fromCharCode(64 + pn)}`,
          items: stats.filter(s => s.poolNumber === pn),
        };
      })
    : [{label: '', items: stats}];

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
                      {u
                        ? `${u.firstName} ${u.lastName || ''}`.trim()
                        : s.name}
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
                        {info?.firstName ?? s.name}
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
        <Text style={styles.statCell}>{s.draws}</Text>
        <Text style={[styles.statCell, styles.scoreCell]}>{s.totalScore}</Text>
      </View>
      <View style={styles.divider} />
    </View>
  );

  return (
    <View style={styles.container}>
      {groups.map((group, gi) => (
        <View key={gi} style={gi > 0 ? styles.groupGap : undefined}>
          {multiPool && <Text style={styles.poolLabel}>{group.label}</Text>}
          <View style={styles.header}>
            <Text style={[styles.headerCell, styles.posHeader]}>POS</Text>
            <Text style={styles.headerStat}>P</Text>
            <Text style={styles.headerStat}>W</Text>
            <Text style={styles.headerStat}>L</Text>
            <Text style={styles.headerStat}>D</Text>
            <Text style={styles.headerStat}>S</Text>
          </View>
          {group.items.length === 0 ? (
            <Text style={styles.poolEmpty}>No results for this pool yet</Text>
          ) : (
            group.items.map((s, index) => renderRow(s, index))
          )}
        </View>
      ))}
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
  groupGap: {
    marginTop: normalize(24),
  },
  poolLabel: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#46454F',
    marginVertical: normalize(10),
  },
  poolEmpty: {
    fontSize: normalize(13),
    fontFamily: font[400],
    color: '#6F6E77',
    textAlign: 'center',
    paddingVertical: normalize(30),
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
    maxWidth: normalize(150),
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
  scoreCell: {
    fontFamily: font[700],
    color: '#46454F',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F1F4',
    marginVertical: normalize(2),
  },
});
