import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {useTranslation} from 'react-i18next';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import ScoreSheet, {
  ScoreGrid,
  ScorePair,
  ScoreSide,
  ScoreTeamCard,
  ScoreWinner,
  showToastAfterClose,
} from '../../components/ScoreSheet';
import {addLeagueScoreAction} from '../../services/V1/actions';
import {Logger} from '../../utils/functions';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';

export interface LeagueGamePlayer {
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string | null;
}

type TeamKey = 'team1' | 'team2';

interface Props {
  visible: boolean;
  leagueId: number;
  teamSize: number;
  players: LeagueGamePlayer[];
  onClose: () => void;
  onSuccess: () => void;
}

const DEFAULT_SET_COUNT = 3;
const MAX_SET_COUNT = 5;

const createSets = (): ScorePair[] =>
  Array.from({length: DEFAULT_SET_COUNT}, () => ({you: '', opponent: ''}));

const isFilled = (set: ScorePair) => set.you !== '' || set.opponent !== '';
const isIncomplete = (set: ScorePair) =>
  isFilled(set) && (set.you === '' || set.opponent === '');
const isTied = (set: ScorePair) =>
  set.you !== '' && set.opponent !== '' && Number(set.you) === Number(set.opponent);

function getWinner(sets: ScorePair[]): ScoreWinner {
  let team1Wins = 0;
  let team2Wins = 0;
  sets.forEach(set => {
    if (set.you === '' || set.opponent === '') {
      return;
    }
    const a = Number(set.you);
    const b = Number(set.opponent);
    if (a > b) {
      team1Wins++;
    } else if (b > a) {
      team2Wins++;
    }
  });
  if (team1Wins === 0 && team2Wins === 0) {
    return null;
  }
  if (team1Wins === team2Wins) {
    return 'tie';
  }
  return team1Wins > team2Wins ? 'team1' : 'team2';
}

export default function LeagueAddGameModal({
  visible,
  leagueId,
  teamSize,
  players,
  onClose,
  onSuccess,
}: Props) {
  const {t} = useTranslation();
  const [teams, setTeams] = useState<Record<TeamKey, number[]>>({
    team1: [],
    team2: [],
  });
  const [picking, setPicking] = useState<TeamKey | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const [sets, setSets] = useState<ScorePair[]>(createSets);
  const [showErrors, setShowErrors] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setTeams({team1: [], team2: []});
      setPicking(null);
      setDraft([]);
      setSets(createSets());
      setShowErrors(false);
    }
  }, [visible]);

  const playersById = useMemo(
    () => new Map(players.map(p => [p.userId, p])),
    [players],
  );

  const maxPerTeam = Math.max(Number(teamSize) || 1, 1);
  const winner = getWinner(sets);

  const pickablePlayers = useMemo(() => {
    if (!picking) {
      return [];
    }
    const otherTeam = teams[picking === 'team1' ? 'team2' : 'team1'];
    return players.filter(p => !otherTeam.includes(p.userId));
  }, [picking, players, teams]);

  const openPicker = (team: TeamKey) => {
    setDraft(teams[team]);
    setPicking(team);
  };

  const toggleDraft = (userId: number) => {
    setDraft(prev => {
      if (prev.includes(userId)) {
        return prev.filter(id => id !== userId);
      }
      return prev.length < maxPerTeam ? [...prev, userId] : prev;
    });
  };

  const confirmPicker = () => {
    if (picking) {
      setTeams(prev => ({...prev, [picking]: draft}));
    }
    setPicking(null);
  };

  const updateSet = (index: number, side: ScoreSide, value: string) => {
    setSets(prev =>
      prev.map((set, i) => (i === index ? {...set, [side]: value} : set)),
    );
  };

  const addSet = () => {
    setSets(prev => [...prev, {you: '', opponent: ''}]);
  };

  const removeSet = (index: number) => {
    setSets(prev => prev.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    if (picking) {
      setPicking(null);
      return;
    }
    onClose();
  };

  const showError = (text2: string) => {
    setShowErrors(true);
    Toast.show({type: 'error', text2});
  };

  const handleSubmit = async () => {
    if (!teams.team1.length || !teams.team2.length) {
      Toast.show({type: 'error', text2: t('select_players_both_teams')});
      return;
    }
    const filled = sets.filter(isFilled);
    if (!filled.length) {
      showError(t('enter_score_atleast_one_set'));
      return;
    }
    if (filled.some(isIncomplete)) {
      showError(t('invalid_score'));
      return;
    }
    if (filled.some(isTied)) {
      showError(t('set_cannot_be_tied'));
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        id: leagueId,
        data: {
          game: {
            name: 'Team A Vs Team B',
            teams: [
              {
                name: 'Team A',
                userIds: teams.team1,
                score: {setData: filled.map(s => parseInt(s.you, 10))},
              },
              {
                name: 'Team B',
                userIds: teams.team2,
                score: {setData: filled.map(s => parseInt(s.opponent, 10))},
              },
            ],
          },
        },
      };
      const res = await addLeagueScoreAction(payload);
      if (res) {
        showToastAfterClose({type: 'success', text2: t('score_submitted')});
        onSuccess();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred')});
      }
    } catch (err) {
      Logger({data: err, code: 'league add game'});
      Toast.show({type: 'error', text2: t('error_occurred')});
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTeamCard = (team: TeamKey) => {
    const members = teams[team]
      .map(id => playersById.get(id))
      .filter((p): p is LeagueGamePlayer => !!p);
    return (
      <TeamSlot
        players={members}
        placeholder={t('select_player')}
        label={t(team === 'team1' ? 'team_1' : 'team_2')}
        onPress={() => openPicker(team)}
      />
    );
  };

  return (
    <ScoreSheet
      visible={visible}
      title={
        picking
          ? t(picking === 'team1' ? 'team_1' : 'team_2')
          : t('submit_score')
      }
      onClose={handleClose}
      footer={
        picking ? (
          <Button
            title={t('add')}
            onPress={confirmPicker}
            style={styles.footerBtn}
          />
        ) : (
          <Button
            title={t('submit')}
            isLoading={isSubmitting}
            onPress={handleSubmit}
            style={styles.footerBtn}
          />
        )
      }>
      {picking ? (
        <View>
          {pickablePlayers.map(player => (
            <Pressable
              key={player.userId}
              style={styles.pickerRow}
              onPress={() => toggleDraft(player.userId)}>
              <Checkbox
                label=""
                checked={draft.includes(player.userId)}
                onPress={() => toggleDraft(player.userId)}
                style={styles.pickerCheckbox}
                labelStyle={styles.pickerCheckboxLabel}
              />
              <Avatar image={player.profileImage} />
              <Text style={styles.pickerName} numberOfLines={1}>
                {[player.firstName, player.lastName].filter(Boolean).join(' ')}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <>
          {renderTeamCard('team1')}
          <ScoreGrid
            sets={sets}
            onChangeSet={updateSet}
            winner={winner}
            isSetError={i =>
              isTied(sets[i]) || (showErrors && isIncomplete(sets[i]))
            }
            onAddSet={sets.length < MAX_SET_COUNT ? addSet : undefined}
            canRemoveSet={i => i >= DEFAULT_SET_COUNT}
            onRemoveSet={removeSet}
          />
          {renderTeamCard('team2')}
        </>
      )}
    </ScoreSheet>
  );
}

function Avatar({image}: {image?: string | null}) {
  return image ? (
    <FastImage style={styles.avatar} source={{uri: image}} />
  ) : (
    <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
  );
}

interface TeamSlotProps {
  players: LeagueGamePlayer[];
  placeholder: string;
  label: string;
  onPress: () => void;
}

function TeamSlot({players, placeholder, label, onPress}: TeamSlotProps) {
  const title = players
    .map(p => p.firstName)
    .filter(Boolean)
    .join(' & ');
  return (
    <ScoreTeamCard
      players={players.map(p => ({id: p.userId, image: p.profileImage}))}
      title={title || placeholder}
      subtitle={players.length ? undefined : label}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  footerBtn: {
    marginVertical: 0,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(8),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: myColors.neutral90,
  },
  pickerCheckbox: {
    marginVertical: 0,
  },
  pickerCheckboxLabel: {
    marginStart: 0,
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: 999,
  },
  pickerName: {
    flex: 1,
    fontSize: normalize(14),
    fontFamily: font[600],
    color: '#505050',
  },
});
