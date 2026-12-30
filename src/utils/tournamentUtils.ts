export type TournamentType =
  | 'single_elimination'
  | 'double_elimination'
  | 'round_robin'
  | 'round_robin_rotate'
  | 'round_robin_single'
  | 'round_robin_double'
  | 'calcutta';

export interface TournamentMatch {
  id?: number;
  matchNumber?: number;
  team1: string;
  team2: string;
  winner: string;
  loser: string;
  bye: boolean;
  scores: {
    team1Score: string | number;
    team2Score: string | number;
    team1TbScore?: string | number;
    team2TbScore?: string | number;
  };
  startDate?: number;
  endDate?: number;
  startDateString?: string;
  endDateString?: string;
  court?: string;
  teams?: any[];
  stage?: string;
  pool?: number;
  round?: number;
  prevGame1Id?: number;
  prevGame2Id?: number;
  nextGameIdWinner?: number | null;
  nextGameIdLoser?: number | null;
  completed?: boolean;
  nonPointTiebreaker?: boolean;
}

export interface TournamentRound {
  roundNumber: number;
  roundName: string;
  matches: TournamentMatch[];
}

export interface BracketSection {
  roundes: TournamentRound[];
}

export interface BracketData {
  winner?: BracketSection;
  loser?: BracketSection;
  championship?: BracketSection;
  calcutta?: boolean;
  [key: string]: BracketSection | boolean | undefined;
}

export interface MappedTournamentData {
  config: any;
  data: any[];
  bracketData: BracketData | null;
}

const resolveScores = (team1: any, team2: any) => {
  const team1Score =
    team1?.scores && team1.scores.length > 0 ? team1.scores[0].score : '';
  const team2Score =
    team2?.scores && team2.scores.length > 0 ? team2.scores[0].score : '';
  return {team1Score, team2Score};
};

const resolveWinnerLoser = (
  team1Name: string,
  team2Name: string,
  team1Score: string | number,
  team2Score: string | number,
) => {
  if (team1Score === '' || team2Score === '') {
    return {winner: '', loser: ''};
  }
  const s1 = parseInt(String(team1Score));
  const s2 = parseInt(String(team2Score));
  if (s1 > s2) {
    return {winner: team1Name, loser: team2Name};
  }
  if (s2 > s1) {
    return {winner: team2Name, loser: team1Name};
  }
  return {winner: '', loser: ''};
};

const mapCalcuttaData = (apiData: any): BracketData | null => {
  const parentTeamNameMap = new Map<number, string>(
    (apiData.config?.parentTeams ?? []).map((p: any) => [
      p.id,
      p.name as string,
    ]),
  );
  const resolveTeamDisplayName = (team: any): string => {
    if (!team) {
      return '';
    }
    if (
      team.parentTeamId != null &&
      parentTeamNameMap.has(team.parentTeamId)
    ) {
      return parentTeamNameMap.get(team.parentTeamId)!;
    }
    return team.name || '';
  };

  const roundGroups: {[key: number]: any[]} = {};
  apiData.data.forEach((game: any) => {
    const round = game.round ?? 0;
    if (!roundGroups[round]) {
      roundGroups[round] = [];
    }
    roundGroups[round].push(game);
  });

  const rounds: TournamentRound[] = [];
  Object.keys(roundGroups)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .forEach(roundNum => {
      const roundNumber = parseInt(roundNum);
      const matches: TournamentMatch[] = roundGroups[roundNumber].map(
        (game: any, index: number) => {
          const team1 = game.teams?.[0];
          const team2 = game.teams?.[1];
          const {team1Score, team2Score} = resolveScores(team1, team2);
          const team1TbScore =
            team1?.scores?.[0]?.tiebreakerData?.[0] ?? '';
          const team2TbScore =
            team2?.scores?.[0]?.tiebreakerData?.[0] ?? '';
          const team1DisplayName = resolveTeamDisplayName(team1);
          const team2DisplayName = resolveTeamDisplayName(team2);
          let {winner, loser} = resolveWinnerLoser(
            team1DisplayName,
            team2DisplayName,
            team1Score,
            team2Score,
          );
          if (
            team1Score !== '' &&
            team2Score !== '' &&
            Number(team1Score) === Number(team2Score) &&
            team1TbScore !== '' &&
            team2TbScore !== ''
          ) {
            if (Number(team1TbScore) > Number(team2TbScore)) {
              winner = team1DisplayName;
              loser = team2DisplayName;
            } else if (Number(team2TbScore) > Number(team1TbScore)) {
              winner = team2DisplayName;
              loser = team1DisplayName;
            }
          }
          return {
            id: game.id,
            matchNumber: index + 1,
            team1: team1DisplayName,
            team2: team2DisplayName,
            bye: game.isBye || false,
            winner,
            loser,
            scores: {team1Score, team2Score, team1TbScore, team2TbScore},
            startDate: game.startDate,
            endDate: game.endDate,
            startDateString: game.startDateString,
            endDateString: game.endDateString,
            court: game.resourceId,
            teams: game.teams,
            stage: game.stage,
            round: game.round,
            nonPointTiebreaker: game.nonPointTiebreaker ?? false,
            completed: team1Score !== '' && team2Score !== '',
          };
        },
      );
      if (matches.length > 0) {
        rounds.push({roundNumber, roundName: 'Round ' + roundNumber, matches});
      }
    });

  if (rounds.length === 0) {
    return null;
  }
  return {calcutta: true, pool_1: {roundes: rounds}};
};

const mapRoundRobinData = (apiData: any): BracketData | null => {
  const result: BracketData = {};
  const poolGroups: {[pool: number]: {[round: number]: any[]}} = {};

  apiData.data.forEach((match: any) => {
    const pool = match.pool || 1;
    const round = match.round;
    if (!poolGroups[pool]) {
      poolGroups[pool] = {};
    }
    if (!poolGroups[pool][round]) {
      poolGroups[pool][round] = [];
    }
    poolGroups[pool][round].push(match);
  });

  Object.keys(poolGroups).forEach(poolNum => {
    const poolNumber = parseInt(poolNum);
    const rounds: TournamentRound[] = [];
    const roundGroups = poolGroups[poolNumber];

    Object.keys(roundGroups)
      .sort((a, b) => parseInt(a) - parseInt(b))
      .forEach(roundNum => {
        const roundNumber = parseInt(roundNum);
        const matches: TournamentMatch[] = roundGroups[roundNumber].map(
          (match: any, index: number) => {
            const team1 = match.teams[0];
            const team2 = match.teams[1];
            const {team1Score, team2Score} = resolveScores(team1, team2);
            const {winner, loser} = resolveWinnerLoser(
              team1?.name || '',
              team2?.name || '',
              team1Score,
              team2Score,
            );
            return {
              id: match.id,
              matchNumber: index + 1,
              team1: team1?.name || '',
              team2: team2?.name || '',
              bye: match.isBye || false,
              winner,
              loser,
              scores: {team1Score, team2Score},
              startDate: match.startDate,
              endDate: match.endDate,
              startDateString: match.startDateString,
              endDateString: match.endDateString,
              court: match.resourceId,
              teams: match.teams,
              stage: match.stage,
              pool: match.pool,
              round: match.round,
              completed: team1Score !== '' && team2Score !== '',
            };
          },
        );
        if (matches.length > 0) {
          rounds.push({
            roundNumber,
            roundName: 'Round ' + roundNumber,
            matches,
          });
        }
      });

    if (rounds.length > 0) {
      result['pool_' + poolNumber] = {roundes: rounds};
    }
  });

  return Object.keys(result).length > 0 ? result : null;
};

const mapRoundRobinWithPlayoffsData = (apiData: any): BracketData | null => {
  const result: BracketData = {};
  const poolGroups: {[pool: number]: {[round: number]: any[]}} = {};
  const bracketGroups: {[bracket: string]: {[round: number]: any[]}} = {};

  apiData.data.forEach((match: any) => {
    if (match.stage === 'group') {
      const pool = match.pool || 1;
      const round = match.round;
      if (!poolGroups[pool]) {
        poolGroups[pool] = {};
      }
      if (!poolGroups[pool][round]) {
        poolGroups[pool][round] = [];
      }
      poolGroups[pool][round].push(match);
    } else if (match.stage === 'playoff') {
      let bracketType = match.bracket || 'winner';
      if (bracketType === 'winners') {
        bracketType = 'winner';
      }
      if (bracketType === 'losers') {
        bracketType = 'loser';
      }
      if (bracketType === 'final') {
        bracketType = 'championship';
      }
      if (!bracketGroups[bracketType]) {
        bracketGroups[bracketType] = {};
      }
      if (!bracketGroups[bracketType][match.round]) {
        bracketGroups[bracketType][match.round] = [];
      }
      bracketGroups[bracketType][match.round].push(match);
    }
  });

  Object.keys(poolGroups).forEach(poolNum => {
    const poolNumber = parseInt(poolNum);
    const rounds: TournamentRound[] = [];
    Object.keys(poolGroups[poolNumber])
      .sort((a, b) => parseInt(a) - parseInt(b))
      .forEach(roundNum => {
        const roundNumber = parseInt(roundNum);
        const matches: TournamentMatch[] = poolGroups[poolNumber][
          roundNumber
        ].map((match: any, index: number) => {
          const team1 = match.teams[0];
          const team2 = match.teams[1];
          const {team1Score, team2Score} = resolveScores(team1, team2);
          const {winner, loser} = resolveWinnerLoser(
            team1?.name || '',
            team2?.name || '',
            team1Score,
            team2Score,
          );
          return {
            id: match.id,
            matchNumber: index + 1,
            team1: team1?.name || '',
            team2: team2?.name || '',
            bye: match.isBye || false,
            winner,
            loser,
            scores: {team1Score, team2Score},
            startDate: match.startDate,
            endDate: match.endDate,
            startDateString: match.startDateString,
            endDateString: match.endDateString,
            court: match.resourceId,
            teams: match.teams,
            stage: match.stage,
            pool: match.pool,
            round: match.round,
            completed: team1Score !== '' && team2Score !== '',
          };
        });
        if (matches.length > 0) {
          rounds.push({
            roundNumber,
            roundName: 'Round ' + roundNumber,
            matches,
          });
        }
      });
    if (rounds.length > 0) {
      result['pool_' + poolNumber] = {roundes: rounds};
    }
  });

  Object.keys(bracketGroups).forEach(bracketType => {
    const rounds: TournamentRound[] = [];
    Object.keys(bracketGroups[bracketType])
      .sort((a, b) => parseInt(a) - parseInt(b))
      .forEach(roundNum => {
        const roundNumber = parseInt(roundNum);
        const matches: TournamentMatch[] = bracketGroups[bracketType][
          roundNumber
        ].map((match: any, index: number) => {
          const team1 = match.teams[0];
          const team2 = match.teams[1];
          const {team1Score, team2Score} = resolveScores(team1, team2);
          const {winner, loser} = resolveWinnerLoser(
            team1?.name || '',
            team2?.name || '',
            team1Score,
            team2Score,
          );
          let roundName = 'Round ' + roundNumber;
          if (bracketType === 'championship' && roundNumber === 999) {
            roundName = 'Grand Final';
          } else if (bracketType === 'loser') {
            roundName = 'Losers Round ' + roundNumber;
          } else if (bracketType === 'winner') {
            roundName = 'Winners Round ' + roundNumber;
          }
          return {
            id: match.id,
            matchNumber: index + 1,
            team1: team1?.name || '',
            team2: team2?.name || '',
            bye: match.isBye || match.stage === 'bye' || false,
            winner,
            loser,
            scores: {team1Score, team2Score},
            startDate: match.startDate,
            endDate: match.endDate,
            startDateString: match.startDateString,
            endDateString: match.endDateString,
            court: match.resourceId,
            teams: match.teams,
            stage: match.stage,
            prevGame1Id: match.prevGame1Id,
            prevGame2Id: match.prevGame2Id,
            completed: team1Score !== '' && team2Score !== '',
          };
        });
        if (matches.length > 0) {
          const roundName =
            bracketType === 'championship' &&
            parseInt(Object.keys(bracketGroups[bracketType])[0]) === 999
              ? 'Grand Final'
              : bracketType === 'loser'
              ? 'Losers Round ' + matches[0]?.round
              : 'Winners Round ' + matches[0]?.round;
          rounds.push({roundNumber, roundName, matches});
        }
      });
    if (rounds.length > 0) {
      result[bracketType] = {roundes: rounds};
    }
  });

  return Object.keys(result).length > 0 ? result : null;
};

const mapEliminationBracketData = (apiData: any): BracketData | null => {
  const result: BracketData = {};
  const bracketGroups: {[bracket: string]: {[round: number]: any[]}} = {};
  const allMatchesMap = new Map<number, any>();

  apiData.data.forEach((match: any) => {
    allMatchesMap.set(match.id, match);
    let bracketType = match.bracket || 'winner';
    if (bracketType === 'winners') {
      bracketType = 'winner';
    }
    if (bracketType === 'losers') {
      bracketType = 'loser';
    }
    if (bracketType === 'final') {
      bracketType = 'championship';
    }
    if (!bracketGroups[bracketType]) {
      bracketGroups[bracketType] = {};
    }
    if (!bracketGroups[bracketType][match.round]) {
      bracketGroups[bracketType][match.round] = [];
    }
    bracketGroups[bracketType][match.round].push(match);
  });

  const findNextGameIds = (
    currentMatchId: number,
    bracketType: string,
  ): {nextGameIdWinner: number | null; nextGameIdLoser: number | null} => {
    let nextGameIdWinner = null;
    let nextGameIdLoser = null;
    allMatchesMap.forEach(game => {
      if (
        game.prevGame1Id === currentMatchId ||
        game.prevGame2Id === currentMatchId
      ) {
        const gb = game.bracket;
        if (bracketType === 'winner') {
          if (gb === 'winners') {
            nextGameIdWinner = game.id;
          } else if (gb === 'losers') {
            nextGameIdLoser = game.id;
          }
        } else if (bracketType === 'loser') {
          if (gb === 'losers' || gb === 'final') {
            nextGameIdWinner = game.id;
          }
        }
      }
    });
    return {nextGameIdWinner, nextGameIdLoser};
  };

  const getMatchNumber = (matchName: string, fallback: number): number => {
    const m = matchName?.match(/Match (\d+)/);
    return m ? parseInt(m[1]) : fallback;
  };

  Object.keys(bracketGroups).forEach(bracketType => {
    const rounds: TournamentRound[] = [];
    Object.keys(bracketGroups[bracketType])
      .sort((a, b) => parseInt(a) - parseInt(b))
      .forEach(roundNum => {
        const roundNumber = parseInt(roundNum);
        const sorted = [...bracketGroups[bracketType][roundNumber]].sort(
          (a, b) => {
            const an = getMatchNumber(a.name, 0);
            const bn = getMatchNumber(b.name, 0);
            if (an > 0 && bn > 0) {
              return an - bn;
            }
            return (a.id || 0) - (b.id || 0);
          },
        );

        const matches: TournamentMatch[] = sorted.map(
          (match: any, index: number) => {
            const team1 = match.teams?.[0];
            const team2 = match.teams?.[1];
            let team1Score = '';
            let team2Score = '';
            let winner = '';
            let loser = '';

            if (match.teams?.length >= 2) {
              ({team1Score, team2Score} = resolveScores(team1, team2));
              ({winner, loser} = resolveWinnerLoser(
                team1?.name || '',
                team2?.name || '',
                team1Score,
                team2Score,
              ));
            } else if (match.teams?.length === 1) {
              team1Score =
                team1?.scores?.length > 0 ? team1.scores[0].score : '1';
              winner = team1?.name || '';
            }

            const {nextGameIdWinner, nextGameIdLoser} = findNextGameIds(
              match.id,
              bracketType,
            );

            let roundName = 'Round ' + roundNumber;
            if (bracketType === 'championship' && roundNumber === 999) {
              roundName = 'Grand Final';
            } else if (bracketType === 'loser') {
              roundName = 'Losers Round ' + roundNumber;
            } else if (bracketType === 'winner') {
              roundName = 'Winners Round ' + roundNumber;
            }

            return {
              id: match.id,
              matchNumber: getMatchNumber(match.name, index + 1),
              team1: team1?.name || '',
              team2: team2?.name || '',
              bye: match.isBye || match.stage === 'bye' || false,
              winner,
              loser,
              scores: {team1Score, team2Score},
              startDate: match.startDate,
              endDate: match.endDate,
              startDateString: match.startDateString,
              endDateString: match.endDateString,
              court: match.resourceId,
              teams: match.teams,
              stage: match.stage,
              prevGame1Id: match.prevGame1Id,
              prevGame2Id: match.prevGame2Id,
              nextGameIdWinner,
              nextGameIdLoser,
              completed: team1Score !== '' && team2Score !== '',
            };
          },
        );

        let roundName = 'Round ' + roundNumber;
        if (bracketType === 'championship' && roundNumber === 999) {
          roundName = 'Grand Final';
        } else if (bracketType === 'loser') {
          roundName = 'Losers Round ' + roundNumber;
        } else if (bracketType === 'winner') {
          roundName = 'Winners Round ' + roundNumber;
        }

        if (matches.length > 0) {
          rounds.push({roundNumber, roundName, matches});
        }
      });

    if (rounds.length > 0) {
      result[bracketType] = {roundes: rounds};
    }
  });

  return Object.keys(result).length > 0 ? result : null;
};

export const mapTournamentDataToBracket = (
  apiData: any,
): BracketData | null => {
  if (!apiData || !apiData.data) {
    return null;
  }

  const type = apiData.config?.tournamentType;

  if (type === 'calcutta') {
    return mapCalcuttaData(apiData);
  }
  if (type === 'round_robin' || type === 'round_robin_rotate') {
    return mapRoundRobinData(apiData);
  }
  if (type === 'play_off') {
    return mapRoundRobinWithPlayoffsData(apiData);
  }
  return mapEliminationBracketData(apiData);
};

export const getMatchStatus = (
  match: TournamentMatch,
): 'unscheduled' | 'scheduled' | 'completed' => {
  if (!match || match.bye) {
    return 'unscheduled';
  }
  if (
    match.scores &&
    match.scores.team1Score !== '' &&
    match.scores.team2Score !== ''
  ) {
    return 'completed';
  }
  if (match.startDate && match.endDate) {
    return 'scheduled';
  }
  return 'unscheduled';
};

export const isRoundRobinType = (tournamentType?: string): boolean => {
  if (!tournamentType) {
    return false;
  }
  return (
    tournamentType === 'round_robin' ||
    tournamentType === 'round_robin_rotate' ||
    tournamentType === 'round_robin_single' ||
    tournamentType === 'round_robin_double'
  );
};

export const isCalcuttaType = (tournamentType?: string): boolean =>
  tournamentType === 'calcutta';

// TB-aware winner resolution. Mirrors web `getWinner`: numeric main score
// first, then tiebreaker (Calcutta only) when main scores are tied.
export const resolveWinner = (
  match: Pick<TournamentMatch, 'scores'> | undefined | null,
  tournamentType?: string,
): 'team1' | 'team2' | 'tie' | null => {
  if (
    !match?.scores ||
    match.scores.team1Score === '' ||
    match.scores.team2Score === '' ||
    match.scores.team1Score == null ||
    match.scores.team2Score == null
  ) {
    return null;
  }
  const s1 = Number(match.scores.team1Score);
  const s2 = Number(match.scores.team2Score);
  if (s1 > s2) {return 'team1';}
  if (s2 > s1) {return 'team2';}
  if (isCalcuttaType(tournamentType)) {
    const tb1 = Number(match.scores.team1TbScore ?? NaN);
    const tb2 = Number(match.scores.team2TbScore ?? NaN);
    if (!isNaN(tb1) && !isNaN(tb2)) {
      if (tb1 > tb2) {return 'team1';}
      if (tb2 > tb1) {return 'team2';}
    }
  }
  return 'tie';
};

export const formatTournamentTypeName = (type?: string): string => {
  switch (type) {
    case 'single_elimination':
      return 'Single Elimination';
    case 'double_elimination':
      return 'Double Elimination';
    case 'round_robin':
      return 'Round Robin';
    case 'round_robin_single':
      return 'Round Robin + Single Elim Play-Offs';
    case 'round_robin_double':
      return 'Round Robin + Double Elim Play-Offs';
    case 'round_robin_rotate':
      return 'Rotate Partner';
    case 'calcutta':
      return 'Calcutta';
    default:
      return type || 'Tournament';
  }
};

// ── Schedule / match-action helpers (ported from web tournamentsFunctions) ──

export const isCalcuttaTournament = (event: any): boolean =>
  event?.tournamentType === 'calcutta';

export const isRoundRobinTournament = (event: any): boolean =>
  typeof event?.tournamentType === 'string' &&
  event.tournamentType.includes('round_robin');

// Temp users in calcutta have negative IDs.
export const isTempUser = (userId: any): boolean =>
  typeof userId === 'number' && userId < 0;

export const calcuttaMatchHasTempUsers = (match: any, event: any): boolean => {
  if (!isCalcuttaTournament(event)) {
    return false;
  }
  const t1: any[] = match?.teams?.[0]?.users ?? [];
  const t2: any[] = match?.teams?.[1]?.users ?? [];
  const t1AllTemp = t1.length > 0 && t1.every((u: any) => isTempUser(u.id));
  const t2AllTemp = t2.length > 0 && t2.every((u: any) => isTempUser(u.id));
  return t1AllTemp || t2AllTemp;
};

// Returns false when a dependent (next) game already has a submitted score —
// mirrors web canEditScore / canDeleteScore. `bracketData` is the mapped graph.
const nextGameHasScore = (bracketData: any, matchId?: number): boolean => {
  if (matchId == null) {
    return false;
  }
  const checkSection = (section: any): boolean => {
    if (!section?.roundes) {
      return false;
    }
    for (const round of section.roundes) {
      for (const next of round.matches) {
        if (next.prevGame1Id === matchId || next.prevGame2Id === matchId) {
          if (
            next.scores &&
            next.scores.team1Score !== '' &&
            next.scores.team2Score !== ''
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };
  return (
    checkSection(bracketData?.winner) ||
    checkSection(bracketData?.loser) ||
    checkSection(bracketData?.championship)
  );
};

export const canEditScore = (
  match: any,
  bracketData: any,
  event: any,
): boolean => {
  if (isRoundRobinTournament(event)) {
    return true;
  }
  if (!bracketData) {
    return true;
  }
  return !nextGameHasScore(bracketData, match?.id);
};

export const canDeleteScore = (
  match: any,
  bracketData: any,
  event: any,
): boolean => {
  if (isRoundRobinTournament(event)) {
    return true;
  }
  if (!bracketData) {
    return true;
  }
  return !nextGameHasScore(bracketData, match?.id);
};

