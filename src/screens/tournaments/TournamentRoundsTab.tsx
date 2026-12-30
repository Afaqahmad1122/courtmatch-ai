import React from 'react';
import {
  BracketData,
  TournamentMatch,
  isCalcuttaType,
  isRoundRobinType,
} from '../../utils/tournamentUtils';
import EliminationBracket from './EliminationBracket';
import RoundRobinRounds from './RoundRobinRounds';
import CalcuttaRoundsList from './CalcuttaRoundsList';

interface Props {
  bracketData: BracketData | null;
  tournamentType: string;
  userInfo?: any[];
  isLoading?: boolean;
  view?: 'rounds' | 'bracket';
  maxSet?: number;
  teamSize?: number;
  onMatchPress?: (match: TournamentMatch) => void;
}

export default function TournamentRoundsTab({
  bracketData,
  tournamentType,
  userInfo,
  isLoading,
  view = 'rounds',
  maxSet,
  teamSize,
  onMatchPress,
}: Props) {
  if (isCalcuttaType(tournamentType)) {
    return (
      <CalcuttaRoundsList
        bracketData={bracketData}
        userInfo={userInfo}
        isLoading={isLoading}
        maxSet={maxSet}
        onMatchPress={onMatchPress}
      />
    );
  }

  if (isRoundRobinType(tournamentType)) {
    // Round-robin + playoff: the dedicated "Bracket" step shows the playoff
    // elimination bracket; the "Rounds" step shows the pool round columns.
    if (
      view === 'bracket' &&
      (tournamentType === 'round_robin_single' ||
        tournamentType === 'round_robin_double')
    ) {
      return (
        <EliminationBracket
          bracketData={bracketData}
          userInfo={userInfo}
          isLoading={isLoading}
          isDouble={tournamentType === 'round_robin_double'}
          tournamentType={tournamentType}
          teamSize={teamSize}
          onMatchPress={onMatchPress}
        />
      );
    }
    return (
      <RoundRobinRounds
        bracketData={bracketData}
        tournamentType={tournamentType}
        userInfo={userInfo}
        isLoading={isLoading}
        onMatchPress={onMatchPress}
      />
    );
  }

  return (
    <EliminationBracket
      bracketData={bracketData}
      userInfo={userInfo}
      isLoading={isLoading}
      isDouble={tournamentType === 'double_elimination'}
      tournamentType={tournamentType}
      teamSize={teamSize}
      onMatchPress={onMatchPress}
    />
  );
}
