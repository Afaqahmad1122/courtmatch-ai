import React, {useMemo, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {BracketData, TournamentMatch, TournamentRound} from '../../utils/tournamentUtils';
import RoundColumns from './RoundColumns';

interface Props {
  bracketData: BracketData | null;
  tournamentType: string;
  userInfo?: any[];
  isLoading?: boolean;
  onMatchPress?: (match: TournamentMatch) => void;
}

export default function RoundRobinRounds({
  bracketData,
  tournamentType,
  userInfo = [],
  isLoading = false,
  onMatchPress,
}: Props) {
  const isRotate = tournamentType === 'round_robin_rotate';

  const poolNumbers = useMemo(() => {
    if (!bracketData) {
      return [] as number[];
    }
    return Object.keys(bracketData)
      .filter(k => k.startsWith('pool_'))
      .map(k => parseInt(k.replace('pool_', ''), 10))
      .filter(n => Number.isFinite(n) && n > 0)
      .sort((a, b) => a - b);
  }, [bracketData]);

  const [selectedPool, setSelectedPool] = useState<number | null>(null);
  const activePool =
    selectedPool && poolNumbers.includes(selectedPool)
      ? selectedPool
      : poolNumbers[0] ?? null;

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={myColors.primary} />
      </View>
    );
  }

  if (!bracketData || poolNumbers.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No rounds available.</Text>
      </View>
    );
  }

  const section = activePool
    ? (bracketData[`pool_${activePool}`] as any)
    : null;
  const rounds: TournamentRound[] = section?.roundes ?? [];

  return (
    <View style={styles.container}>
      {/* Pool tabs (hidden for rotate partner) */}
      {!isRotate && poolNumbers.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.poolTabs}>
          {poolNumbers.map(poolNum => {
            const active = activePool === poolNum;
            return (
              <TouchableOpacity
                key={poolNum}
                style={[styles.poolTab, active && styles.poolTabActive]}
                onPress={() => setSelectedPool(poolNum)}>
                <Text
                  style={[styles.poolTabText, active && styles.poolTabTextActive]}>
                  Pool {String.fromCharCode(64 + poolNum)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {rounds.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No rounds available.</Text>
        </View>
      ) : (
        <RoundColumns
          rounds={rounds}
          userInfo={userInfo}
          tournamentType={tournamentType}
          onMatchPress={onMatchPress}
        />
      )}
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
  poolTabs: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
    paddingBottom: normalize(4),
  },
  poolTab: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(7),
    borderRadius: normalize(20),
    backgroundColor: '#F5F5F7',
  },
  poolTabActive: {
    backgroundColor: '#EDEDFF',
    borderWidth: 1,
    borderColor: '#DCDBFF',
  },
  poolTabText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#5E5D66',
  },
  poolTabTextActive: {
    color: '#504AFF',
  },
});
