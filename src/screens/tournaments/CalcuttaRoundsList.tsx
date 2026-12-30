import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {
  BracketData,
  TournamentMatch,
  TournamentRound,
} from '../../utils/tournamentUtils';
import RoundColumns from './RoundColumns';

interface Props {
  bracketData: BracketData | null;
  userInfo?: any[];
  isLoading?: boolean;
  maxSet?: number;
  onMatchPress?: (match: TournamentMatch) => void;
}

export default function CalcuttaRoundsList({
  bracketData,
  userInfo = [],
  isLoading = false,
  maxSet,
  onMatchPress,
}: Props) {
  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={myColors.primary} />
      </View>
    );
  }

  const pool = bracketData?.pool_1 as any;
  const rounds: TournamentRound[] = pool?.roundes ?? [];

  if (rounds.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No rounds available.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <RoundColumns
        rounds={rounds}
        userInfo={userInfo}
        tournamentType="calcutta"
        showTb={Number(maxSet) === 1}
        onMatchPress={onMatchPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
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
});
