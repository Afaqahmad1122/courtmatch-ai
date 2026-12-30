import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {useTranslation} from 'react-i18next';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../utils/responsive';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {CloseSvg} from '../assets/icons';
import ProfilePlaceholder from './ProfilePlaceholder';
import {
  addGameScoreToEventAction,
  getTournamentGamesAction,
  submitGameScoreAction,
} from '../services/V1/actions';

interface Player {
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string;
}

interface SetRow {
  team1: string;
  team2: string;
}

interface Props {
  visible: boolean;
  item: any;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_SETS = 5;

export default function SubmitScoreModal({visible, item, onClose, onSuccess}: Props) {
  const {t} = useTranslation();
  const teamSize = item?.teamSize === 2 ? 2 : 1;

  const players: Player[] = (item?.userEvents || []).map((ue: any) => {
    const u = (item?.users || []).find((x: any) => x.userId === ue.userId) || {};
    return {
      userId: ue.userId,
      firstName: u.firstName ?? ue.firstName,
      lastName: u.lastName,
      profileImage: u.profileImage ?? ue.profileImage,
    };
  });

  const [team1Players, setTeam1Players] = useState<number[]>([]);
  const [team2Players, setTeam2Players] = useState<number[]>([]);
  const [openPicker, setOpenPicker] = useState<'team1' | 'team2' | null>(null);
  const [sets, setSets] = useState<SetRow[]>([
    {team1: '', team2: ''},
    {team1: '', team2: ''},
    {team1: '', team2: ''},
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingExisting, setIsLoadingExisting] = useState(false);
  const [editGameId, setEditGameId] = useState<number | null>(null);
  const [editTeam1Id, setEditTeam1Id] = useState<number | null>(null);
  const [editTeam2Id, setEditTeam2Id] = useState<number | null>(null);

  useEffect(() => {
    if (!visible || !item?.id) return;
    let cancelled = false;
    (async () => {
      setIsLoadingExisting(true);
      const res = await getTournamentGamesAction(item.id);
      if (cancelled) return;
      const games = Array.isArray(res) ? res : res?.data ?? [];
      const game = [...games].sort((a: any, b: any) => (b?.id ?? 0) - (a?.id ?? 0))[0];
      const t1 = game?.teams?.[0];
      const t2 = game?.teams?.[1];
      if (game && t1 && t2) {
        setEditGameId(game.id);
        setEditTeam1Id(t1.id);
        setEditTeam2Id(t2.id);
        setTeam1Players((t1.users || []).map((u: any) => u.id ?? u.userId));
        setTeam2Players((t2.users || []).map((u: any) => u.id ?? u.userId));
        const s1: number[] = t1?.scores?.[0]?.setData || [];
        const s2: number[] = t2?.scores?.[0]?.setData || [];
        const count = Math.max(s1.length, s2.length, 3);
        setSets(
          Array.from({length: count}, (_, i) => ({
            team1: s1[i] != null ? String(s1[i]) : '',
            team2: s2[i] != null ? String(s2[i]) : '',
          })),
        );
      }
      setIsLoadingExisting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, item?.id]);

  const playerName = (p?: Player) =>
    p ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || `#${p.userId}` : '';

  const togglePlayer = (team: 'team1' | 'team2', userId: number) => {
    const setFn = team === 'team1' ? setTeam1Players : setTeam2Players;
    const current = team === 'team1' ? team1Players : team2Players;
    if (current.includes(userId)) {
      setFn(current.filter(id => id !== userId));
      return;
    }
    if (current.length < teamSize) {
      const next = [...current, userId];
      setFn(next);
      if (next.length >= teamSize) {
        setOpenPicker(null);
      }
    }
  };

  const updateScore = (index: number, field: 'team1' | 'team2', value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...sets];
    next[index] = {...next[index], [field]: value};
    setSets(next);
  };

  const removeSet = (index: number) => {
    setSets(sets.filter((_, i) => i !== index));
  };

  const addSet = () => {
    if (sets.length < MAX_SETS) {
      setSets([...sets, {team1: '', team2: ''}]);
    }
  };

  const resetState = () => {
    setTeam1Players([]);
    setTeam2Players([]);
    setSets([
      {team1: '', team2: ''},
      {team1: '', team2: ''},
      {team1: '', team2: ''},
    ]);
    setOpenPicker(null);
    setEditGameId(null);
    setEditTeam1Id(null);
    setEditTeam2Id(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSubmit = async () => {
    if (team1Players.length !== teamSize || team2Players.length !== teamSize) {
      Toast.show({type: 'error', text2: t('select_players_both_teams') || 'Select players for both teams'});
      return;
    }
    const filled = sets.filter(s => s.team1 !== '' || s.team2 !== '');
    if (filled.length === 0) {
      Toast.show({type: 'error', text2: t('enter_score_atleast_one_set') || 'Enter score for at least one set'});
      return;
    }
    setIsSubmitting(true);
    try {
      const s1 = filled.map(s => Number(s.team1) || 0);
      const s2 = filled.map(s => Number(s.team2) || 0);
      const res =
        editGameId && editTeam1Id != null && editTeam2Id != null
          ? await submitGameScoreAction(editGameId, [
              {teamId: editTeam1Id, setData: s1},
              {teamId: editTeam2Id, setData: s2},
            ])
          : await addGameScoreToEventAction(item.id, {
              name: 'Score',
              startDate: Date.now(),
              teams: [
                {name: 'Team 1', userIds: team1Players, score: {setData: s1}},
                {name: 'Team 2', userIds: team2Players, score: {setData: s2}},
              ],
            });
      if (res !== null) {
        Toast.show({type: 'success', text2: t('score_submitted') || 'Score submitted successfully'});
        resetState();
        onSuccess();
        onClose();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTeamBox = (team: 'team1' | 'team2') => {
    const selectedIds = team === 'team1' ? team1Players : team2Players;
    const otherIds = team === 'team1' ? team2Players : team1Players;
    const selectedPlayers = players.filter(p => selectedIds.includes(p.userId));

    return (
      <View style={styles.teamBox}>
        <Text style={styles.teamLabel}>
          {team === 'team1' ? (t('team_1') || 'TEAM 1') : (t('team_2') || 'TEAM 2')}
        </Text>
        <Pressable
          style={styles.selectPlayerBtn}
          onPress={() => setOpenPicker(openPicker === team ? null : team)}>
          <Text style={styles.selectPlayerText} numberOfLines={1}>
            {selectedPlayers.length > 0
              ? selectedPlayers.map(playerName).join(' & ')
              : t('select_player') || 'Select player'}
          </Text>
        </Pressable>
        {openPicker === team ? (
          <View style={styles.pickerList}>
            {players
              .filter(p => !otherIds.includes(p.userId))
              .map(p => {
                const isSelected = selectedIds.includes(p.userId);
                return (
                  <Pressable
                    key={p.userId}
                    style={styles.pickerRow}
                    onPress={() => togglePlayer(team, p.userId)}>
                    {p.profileImage ? (
                      <FastImage source={{uri: p.profileImage}} style={styles.pickerAvatar} />
                    ) : (
                      <ProfilePlaceholder width={28} height={28} />
                    )}
                    <Text style={styles.pickerRowText}>{playerName(p)}</Text>
                    {isSelected ? <Text style={styles.pickerCheck}>✓</Text> : null}
                  </Pressable>
                );
              })}
            {players.length === 0 ? (
              <Text style={styles.pickerEmptyText}>
                {t('no_enrolled_players') || 'No players enrolled yet'}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {editGameId
                ? t('edit_score') || 'Edit Score'
                : t('submit_score') || 'Submit Score'}
            </Text>
            <Pressable onPress={handleClose} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg width={normalize(28)} height={normalize(28)} />
            </Pressable>
          </View>

          {isLoadingExisting ? (
            <ActivityIndicator size="small" color={myColors.primary} style={styles.loadingIndicator} />
          ) : null}

          {item?.startDate && item?.endDate ? (
            <View style={styles.timeChip}>
              <Text style={styles.timeChipText}>
                {moment.unix(item.startDate).format('HH:mm')} - {moment.unix(item.endDate).format('HH:mm')}
              </Text>
            </View>
          ) : null}

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {renderTeamBox('team1')}

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View style={styles.setHeaderRow}>
                  {sets.map((_, i) => (
                    <View key={`h-${i}`} style={styles.setCol}>
                      <Text style={styles.setLabel}>SET {i + 1}</Text>
                      <Pressable onPress={() => removeSet(i)} style={styles.removeSetBtn}>
                        <Text style={styles.removeSetBtnText}>✕</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
                <View style={styles.scoreRow}>
                  {sets.map((s, i) => (
                    <TextInput
                      key={`t1-${i}`}
                      style={styles.scoreInput}
                      value={s.team1}
                      onChangeText={v => updateScore(i, 'team1', v)}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor="#ccc"
                      maxLength={2}
                    />
                  ))}
                </View>
                <View style={styles.scoreRow}>
                  {sets.map((s, i) => (
                    <TextInput
                      key={`t2-${i}`}
                      style={styles.scoreInput}
                      value={s.team2}
                      onChangeText={v => updateScore(i, 'team2', v)}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor="#ccc"
                      maxLength={2}
                    />
                  ))}
                </View>
              </View>
            </ScrollView>

            {sets.length < MAX_SETS ? (
              <Pressable style={styles.addSetBtn} onPress={addSet}>
                <Text style={styles.addSetBtnText}>+</Text>
              </Pressable>
            ) : null}

            {renderTeamBox('team2')}

            <Pressable
              style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}>
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {editGameId ? t('update') || 'Update' : t('submit') || 'Submit'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000060',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(32),
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: normalize(20),
    paddingBottom: normalize(12),
  },
  title: {
    fontSize: normalize(20),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  loadingIndicator: {
    marginBottom: normalize(12),
  },
  timeChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#EAF1FC',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(7),
    marginBottom: normalize(16),
  },
  timeChipText: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#3B5BDB',
  },
  teamBox: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(12),
    padding: normalize(12),
    marginBottom: normalize(16),
  },
  teamLabel: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: myColors.neutral60,
    marginBottom: normalize(8),
    letterSpacing: 0.5,
  },
  selectPlayerBtn: {
    height: normalize(44),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    paddingHorizontal: normalize(12),
    justifyContent: 'center',
  },
  selectPlayerText: {
    fontSize: normalize(14),
    fontFamily: font[500],
    color: myColors.neutral40,
  },
  pickerList: {
    marginTop: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    maxHeight: normalize(180),
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  pickerAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  pickerRowText: {
    flex: 1,
    fontSize: normalize(13),
    fontFamily: font[500],
    color: myColors.neutral40,
  },
  pickerCheck: {
    color: myColors.primary,
    fontFamily: font[700],
  },
  pickerEmptyText: {
    padding: normalize(10),
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  setHeaderRow: {
    flexDirection: 'row',
    marginBottom: normalize(8),
  },
  setCol: {
    width: normalize(56),
    alignItems: 'center',
  },
  setLabel: {
    fontSize: normalize(11),
    fontFamily: font[700],
    color: '#9CA3AF',
    marginBottom: normalize(4),
  },
  removeSetBtn: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(11),
    backgroundColor: '#FCEEEE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeSetBtnText: {
    fontSize: normalize(11),
    color: '#BE123C',
    fontFamily: font[700],
  },
  scoreRow: {
    flexDirection: 'row',
    marginBottom: normalize(10),
  },
  scoreInput: {
    width: normalize(48),
    height: normalize(40),
    marginHorizontal: normalize(4),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    textAlign: 'center',
    fontSize: normalize(14),
    fontFamily: font[700],
    color: myColors.neutral30,
  },
  addSetBtn: {
    alignSelf: 'flex-start',
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(8),
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(16),
  },
  addSetBtnText: {
    fontSize: normalize(20),
    color: myColors.primary,
    lineHeight: normalize(24),
  },
  submitBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(12),
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(8),
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    fontSize: normalize(15),
    fontFamily: font[600],
    color: '#fff',
  },
});
