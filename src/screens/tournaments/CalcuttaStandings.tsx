import React, {useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {BronzeMedal, GoldMedal} from './StandingMedals';

interface Props {
  rawData: any[];
  config?: any;
  event?: any;
  isLoading?: boolean;
}

interface SlotMatch {
  p1: string;
  p2: string;
  s1: number;
  s2: number;
  a1: string[];
  a2: string[];
}

interface SlotAggregate {
  team1Name: string;
  team2Name: string;
  team1Total: number;
  team2Total: number;
  matches: SlotMatch[];
}

// Aggregate per-rank playoff games (1st / 3rd place) into one match per slot.
// Mirrors web CalcuttaTournamentComponent playoff sub-tab.
const buildSlotAggregate = (
  slotGames: any[],
  config: any,
): SlotAggregate | null => {
  if (slotGames.length === 0) {
    return null;
  }
  const userInfo: any[] = config?.userInfo ?? [];
  const parentNameMap = new Map<number, string>(
    (config?.parentTeams ?? []).map((p: any) => [p.id, p.name as string]),
  );
  const resolveUserId = (u: any) => u?.id ?? u?.userId ?? u?.user_id;
  const isTemp = (uid: any) => typeof uid === 'number' && uid < 0;

  const teamPlayerNames = (team: any): string => {
    const real = (team?.users ?? []).filter(
      (u: any) => !isTemp(resolveUserId(u)),
    );
    if (real.length === 0) {
      return team?.pairingLabel || team?.name || 'TBD';
    }
    return real
      .map((u: any) => {
        const info = userInfo.find((x: any) => x.id === resolveUserId(u));
        return info?.firstName && info?.lastName
          ? `${info.firstName} ${info.lastName}`
          : info?.firstName || u.name || `Player ${resolveUserId(u)}`;
      })
      .join(' & ');
  };
  const teamAvatars = (team: any): string[] => {
    const real = (team?.users ?? []).filter(
      (u: any) => !isTemp(resolveUserId(u)),
    );
    return real.map((u: any) => {
      const info = userInfo.find((x: any) => x.id === resolveUserId(u));
      return info?.profileImage || '';
    });
  };
  const slotParentName = (team: any): string =>
    (team?.parentTeamId != null && parentNameMap.get(team.parentTeamId)) ||
    team?.pairingLabel ||
    team?.name ||
    'TBD';

  const team1Name = slotParentName(slotGames[0]?.teams?.[0]);
  const team2Name = slotParentName(slotGames[0]?.teams?.[1]);
  let team1Total = 0;
  let team2Total = 0;
  const matches: SlotMatch[] = [];
  for (const g of slotGames) {
    const s1 = Number(
      g.teams?.[0]?.scores?.[0]?.score ?? g.scores?.team1Score ?? 0,
    );
    const s2 = Number(
      g.teams?.[1]?.scores?.[0]?.score ?? g.scores?.team2Score ?? 0,
    );
    team1Total += s1;
    team2Total += s2;
    matches.push({
      p1: teamPlayerNames(g.teams?.[0]),
      p2: teamPlayerNames(g.teams?.[1]),
      s1,
      s2,
      a1: teamAvatars(g.teams?.[0]),
      a2: teamAvatars(g.teams?.[1]),
    });
  }
  return {team1Name, team2Name, team1Total, team2Total, matches};
};

interface ParentPoints {
  parentName: string;
  parentKey: number | string;
  rounds: {[roundNum: number]: {won: number; lost: number; hasData: boolean}};
  total: number;
}

const buildPointsTable = (
  rawData: any[],
  config: any,
): {sortedParents: ParentPoints[]; sortedRounds: number[]} => {
  const parentTeamNameMap = new Map<number, string>(
    (config?.parentTeams ?? []).map((p: any) => [p.id, p.name as string]),
  );

  const subTeamsMap = new Map<number, any>();
  const roundsSet = new Set<number>();

  rawData.forEach((game: any) => {
    roundsSet.add(game.round ?? 0);
    game.teams?.forEach((team: any) => {
      if (team.id != null && !subTeamsMap.has(team.id)) {
        subTeamsMap.set(team.id, team);
      }
    });
  });

  const sortedRounds = Array.from(roundsSet).sort((a, b) => a - b);

  const parentGroups = new Map<
    number | string,
    {parentName: string; subTeams: any[]}
  >();

  Array.from(subTeamsMap.values())
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
    .forEach(sub => {
      const key: number | string = sub.parentTeamId ?? 'solo_' + sub.id;
      if (!parentGroups.has(key)) {
        const resolvedName =
          sub.parentTeamId != null
            ? parentTeamNameMap.get(sub.parentTeamId) ??
              sub.name?.replace(/\s*[A-D]$/i, '').trim() ??
              sub.name
            : sub.name?.replace(/\s*[A-D]$/i, '').trim() ?? sub.name;
        parentGroups.set(key, {parentName: resolvedName, subTeams: []});
      }
      parentGroups.get(key)!.subTeams.push(sub);
    });

  const subToParent = new Map<number, number | string>();
  parentGroups.forEach(({subTeams}, key) => {
    subTeams.forEach((s: any) => {
      if (s.id != null) {
        subToParent.set(s.id, key);
      }
    });
  });

  const parentRoundStats = new Map<
    number | string,
    Map<number, {won: number; lost: number; hasData: boolean}>
  >();
  parentGroups.forEach((_, key) => parentRoundStats.set(key, new Map()));

  rawData.forEach((game: any) => {
    if (game.isBye) {
      return;
    }
    const r = game.round ?? 0;
    const teams = game.teams ?? [];
    if (teams.length < 2) {
      return;
    }
    teams.forEach((team: any) => {
      if (team.id == null) {
        return;
      }
      const parentKey = subToParent.get(team.id);
      if (parentKey == null) {
        return;
      }
      const scoreRaw = team?.scores?.[0]?.score;
      if (scoreRaw === null || scoreRaw === undefined || scoreRaw === '') {
        return;
      }
      const ownScore = Number(scoreRaw);
      const opponents = teams.filter((t: any) => t.id !== team.id);
      const oppScores = opponents
        .map((t: any) => t?.scores?.[0]?.score)
        .filter((s: any) => s !== null && s !== undefined && s !== '')
        .map(Number);
      if (oppScores.length === 0) {
        return;
      }
      const oppScore = Math.max(...oppScores);
      const roundMap = parentRoundStats.get(parentKey)!;
      const prev = roundMap.get(r) ?? {won: 0, lost: 0, hasData: false};
      roundMap.set(r, {
        won: prev.won + ownScore,
        lost: prev.lost + oppScore,
        hasData: true,
      });
    });
  });

  const parentTbWins = new Map<number | string, number>();
  rawData.forEach((game: any) => {
    if (game.isBye) {
      return;
    }
    const teams = game.teams ?? [];
    if (teams.length !== 2) {
      return;
    }
    const pk0 = teams[0]?.id != null ? subToParent.get(teams[0].id) : undefined;
    const pk1 = teams[1]?.id != null ? subToParent.get(teams[1].id) : undefined;
    if (pk0 == null || pk1 == null) {
      return;
    }
    const tb0 = (teams[0]?.scores?.[0]?.tiebreakerData ?? []) as (
      | number
      | null
    )[];
    const tb1 = (teams[1]?.scores?.[0]?.tiebreakerData ?? []) as (
      | number
      | null
    )[];
    const maxLen = Math.max(tb0.length, tb1.length);
    for (let i = 0; i < maxLen; i++) {
      const a = tb0[i] ?? null;
      const b = tb1[i] ?? null;
      if (a == null || b == null) {
        continue;
      }
      if (a > b) {
        parentTbWins.set(pk0, (parentTbWins.get(pk0) ?? 0) + 1);
      } else if (b > a) {
        parentTbWins.set(pk1, (parentTbWins.get(pk1) ?? 0) + 1);
      }
    }
  });

  const h2hPoints = new Map<number | string, Map<number | string, number>>();
  const addH2H = (a: number | string, b: number | string, delta: number) => {
    if (!h2hPoints.has(a)) {
      h2hPoints.set(a, new Map());
    }
    h2hPoints.get(a)!.set(b, (h2hPoints.get(a)!.get(b) ?? 0) + delta);
  };
  const getH2H = (a: number | string, b: number | string) =>
    h2hPoints.get(a)?.get(b) ?? 0;
  rawData.forEach((game: any) => {
    if (game.isBye) {
      return;
    }
    const teams = game.teams ?? [];
    if (teams.length !== 2) {
      return;
    }
    const allHaveScores = teams.every((t: any) => {
      const s = t?.scores?.[0]?.score;
      return s !== null && s !== undefined && s !== '';
    });
    if (!allHaveScores) {
      return;
    }
    const pkA = teams[0].id != null ? subToParent.get(teams[0].id) : undefined;
    const pkB = teams[1].id != null ? subToParent.get(teams[1].id) : undefined;
    if (pkA == null || pkB == null || pkA === pkB) {
      return;
    }
    const sA = Number(teams[0].scores[0].score);
    const sB = Number(teams[1].scores[0].score);
    addH2H(pkA, pkB, sA);
    addH2H(pkB, pkA, sB);
  });

  const getTotal = (key: number | string) =>
    sortedRounds.reduce((acc, r) => {
      const s = parentRoundStats.get(key)?.get(r);
      return acc + (s?.hasData ? s.won : 0);
    }, 0);

  const sortedParents: ParentPoints[] = Array.from(parentGroups.entries())
    .sort(([ka], [kb]) => {
      const totalDiff = getTotal(kb) - getTotal(ka);
      if (totalDiff !== 0) {
        return totalDiff;
      }
      const tbDiff = (parentTbWins.get(kb) ?? 0) - (parentTbWins.get(ka) ?? 0);
      if (tbDiff !== 0) {
        return tbDiff;
      }
      return getH2H(kb, ka) - getH2H(ka, kb);
    })
    .map(([key, {parentName}]) => {
      const rounds: {
        [r: number]: {won: number; lost: number; hasData: boolean};
      } = {};
      sortedRounds.forEach(r => {
        const s = parentRoundStats.get(key)?.get(r);
        rounds[r] = s ?? {won: 0, lost: 0, hasData: false};
      });
      return {
        parentName,
        parentKey: key,
        rounds,
        total: getTotal(key),
      };
    });

  return {sortedParents, sortedRounds};
};

const RULES = [
  'Team with the most points wins.',
  'Tie: the team with more total game points in head-to-head matches between tied teams ranks higher.',
  'Still tied: the team with more match wins (non 4-4) in head-to-head matches ranks higher.',
];

function StackedAvatars({
  images,
  align,
}: {
  images: string[];
  align: 'left' | 'right';
}) {
  const list = images.length ? images : [''];
  return (
    <View style={[styles.avatarStack, align === 'right' && styles.avatarStackR]}>
      {list.map((src, i) => (
        <View
          key={i}
          style={[styles.avatarWrap, i > 0 && styles.avatarOverlap]}>
          {src ? (
            <FastImage style={styles.avatar} source={{uri: src}} />
          ) : (
            <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
          )}
        </View>
      ))}
    </View>
  );
}

function Slot({
  slotKey,
  title,
  headerBg,
  borderColor,
  agg,
  icon,
  open,
  onToggle,
}: {
  slotKey: string;
  title: string;
  headerBg: string;
  borderColor: string;
  agg: SlotAggregate | null;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.slotCard}>
      <View style={[styles.slotHeader, {backgroundColor: headerBg, borderColor}]}>
        {icon}
        <Text style={styles.slotTitle}>{title}</Text>
      </View>
      {agg ? (
        <View style={styles.slotBody}>
          <View style={styles.slotTotals}>
            <View style={styles.slotTeam}>
              <Text style={styles.slotTeamName} numberOfLines={1}>
                {agg.team1Name}
              </Text>
              <Text
                style={[
                  styles.slotTotal,
                  agg.team1Total >= agg.team2Total && styles.slotTotalWin,
                ]}>
                {agg.team1Total}
              </Text>
              <Text style={styles.slotTotalLabel}>Total pts</Text>
            </View>
            <Text style={styles.slotVs}>vs</Text>
            <View style={styles.slotTeam}>
              <Text style={styles.slotTeamName} numberOfLines={1}>
                {agg.team2Name}
              </Text>
              <Text
                style={[
                  styles.slotTotal,
                  agg.team2Total >= agg.team1Total && styles.slotTotalWin,
                ]}>
                {agg.team2Total}
              </Text>
              <Text style={styles.slotTotalLabel}>Total pts</Text>
            </View>
          </View>

          {open && (
            <View style={styles.matchList}>
              {agg.matches.map((m, idx) => {
                const t1Win = m.s1 > m.s2;
                const t2Win = m.s2 > m.s1;
                return (
                  <View key={idx} style={styles.matchRow}>
                    <View style={styles.matchSide}>
                      <StackedAvatars images={m.a1} align="left" />
                      <Text style={styles.matchName} numberOfLines={1}>
                        {m.p1}
                      </Text>
                    </View>
                    <View style={styles.matchScoreWrap}>
                      <Text
                        style={[
                          styles.matchScore,
                          t1Win && styles.matchScoreWin,
                        ]}>
                        {m.s1}
                      </Text>
                      <Text style={styles.matchDash}>-</Text>
                      <Text
                        style={[
                          styles.matchScore,
                          t2Win && styles.matchScoreWin,
                        ]}>
                        {m.s2}
                      </Text>
                    </View>
                    <View style={[styles.matchSide, styles.matchSideR]}>
                      <Text
                        style={[styles.matchName, styles.matchNameR]}
                        numberOfLines={1}>
                        {m.p2}
                      </Text>
                      <StackedAvatars images={m.a2} align="right" />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <TouchableOpacity style={styles.toggleBtn} onPress={onToggle}>
            <Text style={styles.toggleChevron}>{open ? '▲' : '▼'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.slotEmpty}>
          <Text style={styles.slotEmptyText}>Match not generated yet.</Text>
        </View>
      )}
    </View>
  );
}

export default function CalcuttaStandings({
  rawData,
  config,
  event,
  isLoading = false,
}: Props) {
  const eventRow = event?.data?.[0] ?? event ?? {};
  const showPlayoffsSubTab =
    !!eventRow.enableFinalsMatch || !!eventRow.enableThirdPlaceMatch;
  const [subTab, setSubTab] = useState<'standings' | 'playoffs'>('standings');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    finals: true,
    third: false,
  });

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#504AFF" />
      </View>
    );
  }

  const {sortedParents, sortedRounds} = buildPointsTable(rawData, config);

  const playoffGames = (rawData ?? []).filter(
    (g: any) => g.stage === 'playoff',
  );
  const finalsAgg = buildSlotAggregate(
    playoffGames.filter((g: any) => /^Finals/i.test(g.name ?? '')),
    config,
  );
  const thirdAgg = buildSlotAggregate(
    playoffGames.filter((g: any) => /^3rd Place/i.test(g.name ?? '')),
    config,
  );

  const SubTabBar = () =>
    showPlayoffsSubTab ? (
      <View style={styles.subTabBar}>
        {(['standings', 'playoffs'] as const).map(k => {
          const active = subTab === k;
          return (
            <TouchableOpacity
              key={k}
              style={[styles.subTab, active && styles.subTabActive]}
              onPress={() => setSubTab(k)}>
              <Text
                style={[styles.subTabText, active && styles.subTabTextActive]}>
                {k === 'standings' ? 'Standings' : 'Playoffs'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    ) : null;

  if (showPlayoffsSubTab && subTab === 'playoffs') {
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.pointsScroll}>
        <SubTabBar />
        {eventRow.enableFinalsMatch && (
          <Slot
            slotKey="finals"
            title="1st Place"
            headerBg="#FFFAEB"
            borderColor="#FFE69D"
            agg={finalsAgg}
            icon={<GoldMedal width={22} height={22} />}
            open={!!expanded.finals}
            onToggle={() =>
              setExpanded(p => ({...p, finals: !p.finals}))
            }
          />
        )}
        {eventRow.enableThirdPlaceMatch && (
          <Slot
            slotKey="third"
            title="3rd Place"
            headerBg="#FFF3EB"
            borderColor="#FFC39C"
            agg={thirdAgg}
            icon={<BronzeMedal width={22} height={22} />}
            open={!!expanded.third}
            onToggle={() => setExpanded(p => ({...p, third: !p.third}))}
          />
        )}
      </ScrollView>
    );
  }

  if (sortedParents.length === 0) {
    return (
      <View style={styles.fill}>
        <SubTabBar />
        <View style={styles.center}>
          <Text style={styles.emptyText}>No points data yet.</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} style={styles.pointsScroll}>
      <SubTabBar />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          <View style={styles.pointsHeader}>
            <Text style={[styles.pointsCell, styles.rankCell]}>#</Text>
            <Text
              style={[styles.pointsCell, styles.teamCell, {textAlign: 'left'}]}>
              Team
            </Text>
            {sortedRounds.map(r => (
              <Text key={r} style={[styles.pointsCell, styles.roundCell]}>
                R{r}
              </Text>
            ))}
            <Text style={[styles.pointsCell, styles.totalCell]}>Total</Text>
          </View>

          {sortedParents.map((p, idx) => {
            // When a playoff is enabled the playoff decides the real winner, so
            // drop the trophy icon and the green top-row highlight (web parity).
            const isWinner = idx === 0 && p.total > 0 && !showPlayoffsSubTab;
            return (
              <View
                key={String(p.parentKey)}
                style={[styles.pointsRow, isWinner && styles.winnerRow]}>
                <Text
                  style={[
                    styles.pointsCell,
                    styles.rankCell,
                    isWinner && styles.winnerText,
                  ]}>
                  {isWinner ? '🏆' : String(idx + 1)}
                </Text>
                <Text
                  style={[
                    styles.pointsCell,
                    styles.teamCell,
                    {textAlign: 'left'},
                    isWinner && styles.winnerText,
                  ]}
                  numberOfLines={1}>
                  {p.parentName}
                </Text>
                {sortedRounds.map(r => {
                  const s = p.rounds[r];
                  return (
                    <Text
                      key={r}
                      style={[
                        styles.pointsCell,
                        styles.roundCell,
                        isWinner && styles.winnerText,
                      ]}>
                      {s?.hasData ? String(s.won) : '?'}
                    </Text>
                  );
                })}
                <Text
                  style={[
                    styles.pointsCell,
                    styles.totalCell,
                    isWinner && styles.winnerText,
                  ]}>
                  {p.total === 0 ? '-' : String(p.total)}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.rulesBox}>
        <Text style={styles.rulesTitle}>RANKING RULES</Text>
        {RULES.map((text, i) => (
          <View
            key={i}
            style={[styles.ruleRow, i < RULES.length - 1 && styles.ruleRowGap]}>
            <Text style={styles.ruleNumber}>{i + 1}.</Text>
            <Text style={styles.ruleText}>{text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: normalize(40),
  },
  // Sub-tab bar
  subTabBar: {
    flexDirection: 'row',
    gap: normalize(4),
    backgroundColor: '#F7F7F7',
    borderRadius: 999,
    padding: normalize(6),
    alignSelf: 'flex-start',
    marginBottom: normalize(16),
  },
  subTab: {
    paddingHorizontal: normalize(20),
    paddingVertical: normalize(7),
    borderRadius: 999,
  },
  subTabActive: {
    backgroundColor: '#EDEDFF',
    borderWidth: 1,
    borderColor: '#DCDBFF',
  },
  subTabText: {
    fontSize: normalize(13),
    fontFamily: font[500],
    color: '#908F99',
  },
  subTabTextActive: {
    fontFamily: font[600],
    color: '#504AFF',
  },
  // Playoff slot card
  slotCard: {
    backgroundColor: '#fff',
    borderRadius: normalize(8),
    overflow: 'hidden',
    marginBottom: normalize(20),
    shadowColor: '#5D558E',
    shadowOffset: {width: 0, height: 7},
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 2,
  },
  slotHeader: {
    height: normalize(40),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: normalize(8),
    borderTopRightRadius: normalize(8),
  },
  slotTitle: {
    fontSize: normalize(12),
    fontFamily: font[800],
    color: '#46454F',
  },
  slotBody: {
    padding: normalize(16),
  },
  slotTotals: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotTeam: {
    flex: 1,
    alignItems: 'center',
  },
  slotTeamName: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#24A685',
    maxWidth: normalize(120),
  },
  slotTotal: {
    fontSize: normalize(26),
    fontFamily: font[700],
    color: '#1F1F2E',
    marginTop: normalize(2),
  },
  slotTotalWin: {
    color: '#24A685',
  },
  slotTotalLabel: {
    fontSize: normalize(11),
    fontFamily: font[400],
    color: '#908F99',
  },
  slotVs: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#908F99',
    paddingHorizontal: normalize(8),
  },
  matchList: {
    marginTop: normalize(12),
    gap: normalize(4),
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
  },
  matchSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  matchSideR: {
    justifyContent: 'flex-end',
  },
  matchName: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#1F1F2E',
    marginLeft: normalize(8),
    flexShrink: 1,
  },
  matchNameR: {
    marginLeft: 0,
    marginRight: normalize(8),
    textAlign: 'right',
  },
  matchScoreWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(8),
  },
  matchScore: {
    minWidth: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    backgroundColor: '#F5F5F7',
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#1F1F2E',
    paddingHorizontal: normalize(6),
    overflow: 'hidden',
  },
  matchScoreWin: {
    color: '#24A685',
  },
  matchDash: {
    fontSize: normalize(13),
    color: '#908F99',
  },
  toggleBtn: {
    alignItems: 'center',
    marginTop: normalize(8),
    paddingVertical: normalize(4),
  },
  toggleChevron: {
    fontSize: normalize(12),
    color: '#504AFF',
  },
  slotEmpty: {
    padding: normalize(24),
    alignItems: 'center',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#EFEFF5',
  },
  slotEmptyText: {
    fontSize: normalize(13),
    fontFamily: font[400],
    color: '#A6A5BD',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStackR: {
    flexDirection: 'row-reverse',
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 100,
  },
  avatarOverlap: {
    marginLeft: normalize(-10),
  },
  avatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: 100,
  },
  emptyText: {
    fontSize: normalize(14),
    fontFamily: font[400],
    color: '#908F99',
  },
  pointsScroll: {
    flex: 1,
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    paddingBottom: normalize(16),
  },
  pointsHeader: {
    flexDirection: 'row',
    backgroundColor: '#F9F9FF',
    borderTopLeftRadius: normalize(8),
    borderTopRightRadius: normalize(8),
    borderWidth: 1,
    borderColor: '#ECECF5',
    paddingVertical: normalize(10),
    alignItems: 'center',
  },
  pointsRow: {
    flexDirection: 'row',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#ECECF5',
    paddingVertical: normalize(10),
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  winnerRow: {
    backgroundColor: '#F6FFF9',
  },
  pointsCell: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#505050',
    textAlign: 'center',
    paddingHorizontal: normalize(6),
  },
  rankCell: {
    width: normalize(32),
    fontFamily: font[700],
  },
  teamCell: {
    width: normalize(120),
    fontFamily: font[500],
  },
  roundCell: {
    width: normalize(44),
    fontFamily: font[500],
  },
  totalCell: {
    width: normalize(48),
    fontFamily: font[700],
    color: '#504AFF',
  },
  winnerText: {
    color: '#24A685',
    fontFamily: font[700],
  },
  rulesBox: {
    marginTop: normalize(16),
    padding: normalize(12),
    backgroundColor: '#F9F9FF',
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: '#ECECF5',
  },
  rulesTitle: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: '#908F99',
    letterSpacing: 0.6,
    marginBottom: normalize(8),
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(6),
  },
  ruleRowGap: {
    marginBottom: normalize(6),
  },
  ruleNumber: {
    fontSize: normalize(12),
    fontFamily: font[700],
    color: '#504AFF',
    minWidth: normalize(16),
  },
  ruleText: {
    flex: 1,
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#5E5D66',
    lineHeight: normalize(18),
  },
});
