import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import Svg, {Line} from 'react-native-svg';
import {ShadowedView} from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {
  BracketData,
  TournamentMatch,
  TournamentRound,
  isTempUser,
  resolveWinner,
} from '../../utils/tournamentUtils';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';

interface Props {
  bracketData: BracketData | null;
  userInfo?: any[];
  isLoading?: boolean;
  isDouble?: boolean;
  tournamentType?: string;
  teamSize?: number;
  onMatchPress?: (match: TournamentMatch) => void;
}

// Layout geometry (in dp) — connector math depends on these exact values.
const MATCH_W = 230;
const MATCH_H = 72;
const V_SPACING = 32;
const STEP_Y = MATCH_H + V_SPACING; // vertical distance between sibling matches
const ROUND_GAP = 36;
const STEP_X = MATCH_W + ROUND_GAP; // horizontal distance between rounds
const LINE_COLOR = '#C5C4D0';

const resolveUserId = (u: any) => u?.id ?? u?.userId ?? u?.user_id;

// Center each match between the feeder matches of the previous round, left→right.
// Mirrors the web calculateMatchPosition: tops[r][m].
function computeTops(rounds: TournamentRound[]): number[][] {
  const tops: number[][] = [];
  rounds.forEach((round, ri) => {
    tops[ri] = [];
    round.matches.forEach((_, mi) => {
      let v = mi * STEP_Y;
      if (ri > 0) {
        const prev = rounds[ri - 1];
        const per = Math.max(
          1,
          Math.ceil(prev.matches.length / Math.max(1, round.matches.length)),
        );
        const start = mi * per;
        const end = Math.min(start + per - 1, prev.matches.length - 1);
        let totalY = 0;
        let n = 0;
        for (let k = start; k <= end; k++) {
          if (tops[ri - 1][k] !== undefined) {
            totalY += tops[ri - 1][k] + MATCH_H / 2;
            n++;
          }
        }
        if (n > 0) {
          v = totalY / n - MATCH_H / 2;
        } else {
          const sY = start * STEP_Y + MATCH_H / 2;
          const eY = end * STEP_Y + MATCH_H / 2;
          v = (sY + eY) / 2 - MATCH_H / 2;
        }
        if (mi > 0 && tops[ri][mi - 1] !== undefined) {
          v = Math.max(v, tops[ri][mi - 1] + STEP_Y);
        }
      }
      tops[ri][mi] = v;
    });
  });
  return tops;
}

type Pos = {ri: number; mi: number; top: number; left: number; cy: number};

// A bye card is half-height (top-aligned), so its visual middle sits higher.
const centerOffset = (m: TournamentMatch) => (m.bye ? MATCH_H / 4 : MATCH_H / 2);

// L-shaped connectors from each match to its prevGame feeders within the section.
function buildConnectors(rounds: TournamentRound[], tops: number[][]) {
  const byId = new Map<number, Pos>();
  rounds.forEach((round, ri) => {
    round.matches.forEach((m, mi) => {
      if (m.id != null) {
        byId.set(m.id, {
          ri,
          mi,
          top: tops[ri][mi],
          left: ri * STEP_X,
          cy: centerOffset(m),
        });
      }
    });
  });

  const segments: {x1: number; y1: number; x2: number; y2: number}[] = [];
  const link = (prevId: number | undefined, cur: Pos) => {
    if (prevId == null) return;
    const prev = byId.get(prevId);
    if (!prev) return;
    const x1 = prev.left + MATCH_W;
    const y1 = prev.top + prev.cy;
    const x2 = cur.left;
    const y2 = cur.top + cur.cy;
    const midX = x1 + (x2 - x1) / 2;
    segments.push({x1, y1, x2: midX, y2: y1});
    segments.push({x1: midX, y1, x2: midX, y2});
    segments.push({x1: midX, y1: y2, x2, y2});
  };
  rounds.forEach((round, ri) => {
    round.matches.forEach((m, mi) => {
      const cur: Pos = {
        ri,
        mi,
        top: tops[ri][mi],
        left: ri * STEP_X,
        cy: centerOffset(m),
      };
      link(m.prevGame1Id, cur);
      link(m.prevGame2Id, cur);
    });
  });
  return segments;
}

export default function EliminationBracket({
  bracketData,
  userInfo = [],
  isLoading = false,
  isDouble = false,
  tournamentType,
  teamSize = 2,
  onMatchPress,
}: Props) {
  // Resolve a side's display name: real player names, else the team/seed name.
  const sideName = (teamObj: any, fallback: string) => {
    const users = teamObj?.users || [];
    const real = users.filter((u: any) => !isTempUser(resolveUserId(u)));
    if (real.length) {
      return real
        .map((u: any) => {
          const info = userInfo.find((x: any) => x.id === resolveUserId(u));
          return info?.firstName
            ? `${info.firstName} ${info.lastName || ''}`.trim()
            : u.name || fallback;
        })
        .join(' & ');
    }
    return fallback || 'TBD';
  };

  const sideAvatar = (teamObj: any) => {
    if (teamSize !== 1) return undefined;
    const u = (teamObj?.users || [])[0];
    if (!u || isTempUser(resolveUserId(u))) return undefined;
    return userInfo.find((x: any) => x.id === resolveUserId(u))?.profileImage;
  };

  const SideRow = ({
    teamObj,
    name,
    score,
    isWinner,
    placeholder,
    bye,
  }: {
    teamObj?: any;
    name: string;
    score: string | number;
    isWinner: boolean;
    placeholder?: boolean;
    bye?: boolean;
  }) => {
    const hasScore = score !== '' && score !== undefined && score !== null;
    const img = teamObj ? sideAvatar(teamObj) : undefined;
    return (
      <View style={styles.sideRow}>
        <View style={styles.sideLeft}>
          {teamSize === 1 ? (
            img ? (
              <FastImage source={{uri: img}} style={styles.sideAvatar} />
            ) : (
              <ProfilePlaceholder width={normalize(20)} height={normalize(20)} />
            )
          ) : null}
          <Text
            style={[
              styles.sideName,
              placeholder && styles.sideNameMuted,
              isWinner && styles.sideNameWinner,
            ]}
            numberOfLines={1}>
            {name}
          </Text>
        </View>
        {bye ? (
          <View style={styles.byeBadge}>
            <Text style={styles.byeTxt}>BYE</Text>
          </View>
        ) : (
          <View style={[styles.scoreBox, isWinner && styles.scoreBoxWinner]}>
            <Text style={[styles.scoreTxt, isWinner && styles.scoreTxtWinner]}>
              {hasScore ? String(score) : '-'}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const MatchBox = ({match}: {match: TournamentMatch}) => {
    const t1 = match.teams?.[0];
    const t2 = match.teams?.[1];
    const winnerSide = resolveWinner(match, tournamentType);
    return (
      <ShadowedView style={styles.matchShadow}>
        <Pressable
          onPress={
            onMatchPress && !match.bye ? () => onMatchPress(match) : undefined
          }
          style={[styles.matchCard, match.bye && styles.matchCardBye]}>
          <SideRow
            teamObj={t1}
            name={sideName(t1, match.team1)}
            score={match.scores?.team1Score ?? ''}
            isWinner={!match.bye && winnerSide === 'team1'}
            placeholder={!match.team1 || match.team1 === 'TBD'}
            bye={match.bye}
          />
          {!match.bye ? (
            <SideRow
              teamObj={t2}
              name={sideName(t2, match.team2)}
              score={match.scores?.team2Score ?? ''}
              isWinner={winnerSide === 'team2'}
              placeholder={!match.team2 || match.team2 === 'TBD'}
            />
          ) : null}
        </Pressable>
      </ShadowedView>
    );
  };

  const Section = ({
    rounds,
    label,
    labelColor,
  }: {
    rounds: TournamentRound[];
    label?: string;
    labelColor?: string;
  }) => {
    if (!rounds || rounds.length === 0) return null;
    const tops = computeTops(rounds);
    const segments = buildConnectors(rounds, tops);
    const width = rounds.length * STEP_X;
    let height = 0;
    rounds.forEach((round, ri) => {
      round.matches.forEach((_, mi) => {
        height = Math.max(height, tops[ri][mi] + MATCH_H);
      });
    });

    return (
      <View style={styles.section}>
        {label ? (
          <Text style={[styles.sectionLabel, labelColor ? {color: labelColor} : null]}>
            {label}
          </Text>
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingLeft: normalize(32),
            paddingRight: normalize(32),
            paddingTop: normalize(28),
            paddingBottom: normalize(20),
          }}>
          <View style={{width, height}}>
            <Svg
              width={width}
              height={height}
              style={StyleSheet.absoluteFill}
              pointerEvents="none">
              {segments.map((s, i) => (
                <Line
                  key={i}
                  x1={s.x1}
                  y1={s.y1}
                  x2={s.x2}
                  y2={s.y2}
                  stroke={LINE_COLOR}
                  strokeWidth={1}
                />
              ))}
            </Svg>
            {rounds.map((round, ri) =>
              round.matches.map((m, mi) => (
                <View
                  key={m.id ?? `${ri}-${mi}`}
                  style={{
                    position: 'absolute',
                    left: ri * STEP_X,
                    top: tops[ri][mi],
                    width: MATCH_W,
                  }}>
                  <MatchBox match={m} />
                </View>
              )),
            )}
          </View>
        </ScrollView>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#504AFF" />
      </View>
    );
  }

  const winnerRounds = (bracketData?.winner as any)?.roundes ?? [];
  const loserRounds = (bracketData?.loser as any)?.roundes ?? [];
  const championshipRounds = (bracketData?.championship as any)?.roundes ?? [];
  const hasData =
    winnerRounds.length > 0 ||
    loserRounds.length > 0 ||
    championshipRounds.length > 0;

  if (!bracketData || !hasData) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No bracket data yet.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Section
        rounds={winnerRounds}
        label={isDouble ? 'Upper Bracket' : undefined}
        labelColor="#504AFF"
      />
      {isDouble && loserRounds.length > 0 ? (
        <>
          <View style={styles.sectionDivider} />
          <Section rounds={loserRounds} label="Losers Bracket" labelColor="#E05C5C" />
        </>
      ) : null}
      {championshipRounds.length > 0 ? (
        <>
          <View style={styles.sectionDivider} />
          <Section
            rounds={championshipRounds}
            label="Championship"
            labelColor="#7B4FBF"
          />
        </>
      ) : null}
      <View style={{height: normalize(24)}} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: normalize(40),
  },
  emptyText: {
    fontSize: normalize(14),
    fontFamily: font[400],
    color: '#908F99',
  },
  section: {marginBottom: normalize(8)},
  sectionLabel: {
    fontSize: normalize(13),
    fontFamily: font[700],
    marginHorizontal: normalize(16),
    marginTop: normalize(16),
    marginBottom: normalize(8),
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#ECECF5',
    marginHorizontal: normalize(16),
    marginVertical: normalize(4),
  },
  matchShadow: {
    borderRadius: normalize(8),
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 4},
  },
  matchCard: {
    height: MATCH_H,
    backgroundColor: '#fff',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    justifyContent: 'center',
    gap: normalize(6),
  },
  matchCardBye: {
    height: MATCH_H / 2,
    gap: 0,
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    marginRight: normalize(6),
  },
  sideAvatar: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
  },
  sideName: {
    flex: 1,
    fontSize: normalize(12),
    fontFamily: font[500],
    color: '#505050',
  },
  sideNameMuted: {color: '#A0A0AB'},
  sideNameWinner: {fontFamily: font[700], color: '#1A1A1A'},
  scoreBox: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreBoxWinner: {backgroundColor: '#DCFCE7'},
  scoreTxt: {fontSize: normalize(12), fontFamily: font[700], color: '#717171'},
  scoreTxtWinner: {color: '#15803D'},
  byeBadge: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(5),
    backgroundColor: '#F0F0F0',
  },
  byeTxt: {fontSize: normalize(11), fontFamily: font[600], color: '#AAAAAA'},
});
