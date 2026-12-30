import React from 'react';
import {useTranslation} from 'react-i18next';
import {useRoute} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import MyHeader from '../../../components/MyHeader';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import LadderChallengesPanel from '../LadderChallengesPanel';

export default function LadderChallenges() {
  const {t} = useTranslation();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const eventId: number = route.params?.eventId;
  const teamSize: number = route.params?.teamSize ?? 1;

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('challenges') || 'Challenges'} icon="back" />
      <LadderChallengesPanel eventId={eventId} teamSize={teamSize} isAdmin />
    </SafeAreaView>
  );
}
