import React, {useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {
  BracketData,
  isCalcuttaType,
  isRoundRobinType,
} from '../../utils/tournamentUtils';
import EliminationStandingsTable from './EliminationStandingsTable';
import RoundRobinStandingsTable from './RoundRobinStandingsTable';
import EliminationBracket from './EliminationBracket';
import CalcuttaStandings from './CalcuttaStandings';

interface Props {
  bracketData: BracketData | null;
  tournamentData: any;
  tournamentType: string;
  event?: any;
  userInfo?: any[];
  isLoading?: boolean;
}

export default function TournamentStandingTab({
  bracketData,
  tournamentData,
  tournamentType,
  event,
  userInfo,
  isLoading,
}: Props) {
  const resolvedUserInfo = userInfo ?? tournamentData?.config?.userInfo ?? [];
  const isPlayoffType =
    tournamentType === 'round_robin_single' ||
    tournamentType === 'round_robin_double';
  const [view, setView] = useState<'roundrobin' | 'playoff'>('roundrobin');

  if (isCalcuttaType(tournamentType)) {
    return (
      <CalcuttaStandings
        rawData={tournamentData?.data ?? []}
        config={tournamentData?.config}
        event={event}
        isLoading={isLoading}
      />
    );
  }

  if (isRoundRobinType(tournamentType)) {
    // Round-robin with playoffs: web shows a "Round Robin" / "Play Offs" tab
    // bar — standings table on one side, playoff elimination bracket on the
    // other.
    if (isPlayoffType) {
      return (
        <View style={styles.fill}>
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tab, view === 'roundrobin' && styles.tabActive]}
              onPress={() => setView('roundrobin')}>
              <Text
                style={[
                  styles.tabText,
                  view === 'roundrobin' && styles.tabTextActive,
                ]}>
                Round Robin
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, view === 'playoff' && styles.tabActive]}
              onPress={() => setView('playoff')}>
              <Text
                style={[
                  styles.tabText,
                  view === 'playoff' && styles.tabTextActive,
                ]}>
                Play Offs
              </Text>
            </TouchableOpacity>
          </View>
          {view === 'roundrobin' ? (
            <RoundRobinStandingsTable
              bracketData={bracketData}
              event={event}
              userInfo={resolvedUserInfo}
              tournamentType={tournamentType}
              isLoading={isLoading}
            />
          ) : (
            <EliminationBracket
              bracketData={bracketData}
              userInfo={resolvedUserInfo}
              isLoading={isLoading}
              isDouble={tournamentType === 'round_robin_double'}
              tournamentType={tournamentType}
              teamSize={event?.teamSize}
            />
          )}
        </View>
      );
    }

    return (
      <RoundRobinStandingsTable
        bracketData={bracketData}
        event={event}
        userInfo={resolvedUserInfo}
        tournamentType={tournamentType}
        isLoading={isLoading}
      />
    );
  }

  return (
    <EliminationStandingsTable
      bracketData={bracketData}
      event={event}
      userInfo={resolvedUserInfo}
      isLoading={isLoading}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
    paddingBottom: normalize(4),
  },
  tab: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    borderRadius: normalize(20),
    backgroundColor: '#F5F5F7',
  },
  tabActive: {
    backgroundColor: '#EDEDFF',
    borderWidth: 1,
    borderColor: '#DCDBFF',
  },
  tabText: {
    fontSize: normalize(13),
    fontFamily: font[500],
    color: '#908F99',
  },
  tabTextActive: {
    fontFamily: font[600],
    color: '#504AFF',
  },
});
