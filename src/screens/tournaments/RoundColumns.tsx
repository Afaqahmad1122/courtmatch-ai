import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {TournamentMatch, TournamentRound} from '../../utils/tournamentUtils';
import TournamentMatchCard from './TournamentMatchCard';

export default function RoundColumns({
  rounds,
  userInfo,
  tournamentType,
  showTb,
  onMatchPress,
}: {
  rounds: TournamentRound[];
  userInfo: any[];
  tournamentType?: string;
  showTb?: boolean;
  onMatchPress?: (match: TournamentMatch) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.row}>
        {rounds.map(round => (
          <View key={round.roundNumber} style={styles.column}>
            <View style={styles.roundHeader}>
              <Text style={styles.roundHeaderText}>
                Round {round.roundNumber}
              </Text>
            </View>
            {round.matches.map((m, mi) => (
              <TournamentMatchCard
                key={m.id ?? mi}
                match={m}
                userInfo={userInfo}
                tournamentType={tournamentType}
                showTb={showTb}
                onPress={m.bye ? undefined : onMatchPress}
              />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: normalize(16),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
  },
  column: {
    width: normalize(280),
  },
  roundHeader: {
    height: normalize(48),
    backgroundColor: '#F9F9FF',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(20),
    justifyContent: 'center',
    marginBottom: normalize(8),
  },
  roundHeaderText: {
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#8F8F99',
  },
});
