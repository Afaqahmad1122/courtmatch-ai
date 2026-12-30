import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Button from '../../../components/Button';
import Input from '../../../components/TextInput';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import RemoveAndRefundModal, {
  getRemoveRefundToast,
} from '../../../components/RemoveAndRefundModal';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import {
  addLeagueTeamAction,
  addUserToLeagueAction,
  delTeamFromLeagueAction,
  getFacilityMembersSearchAction,
  getLeagueAction,
  getLeagueTeamsAction,
  removeUserFromLeagueWithRefundAction,
  CancellationRefundSource,
} from '../../../services/V1/actions';
import {openRefundTrackingIfAny} from '../../../utils/refundTracking';
import {useProgramEnrollmentWaiverGate} from '../../../hooks/useProgramEnrollmentWaiverGate';

type Member = {
  userId: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  profileImage?: string;
  gender?: string;
};

const normalizeMembers = (res: any): Member[] => {
  const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
  const infoMap: Record<number, any> = {};
  (res?.config?.userInfo ?? []).forEach((u: any) => (infoMap[u.id] = u));
  return list.map((row: any) => {
    const uid = row.userId ?? row.id;
    const info = infoMap[uid] ?? row;
    return {
      userId: uid,
      firstName: info?.firstName ?? row?.firstName,
      lastName: info?.lastName ?? row?.lastName,
      email: info?.email ?? row?.email,
      profileImage: info?.profileImage ?? row?.profileImage,
      gender: info?.gender?.code ?? info?.genderCode ?? row?.gender,
    };
  });
};

const getInitials = (name?: string) => {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
};

const Avatar = ({uri, name}: {uri?: string; name?: string}) =>
  uri ? (
    <FastImage style={{width: 36, height: 36, borderRadius: 18}} source={{uri}} />
  ) : name ? (
    <View style={styles.avatarInitials}>
      <Text style={styles.avatarInitialsTxt}>{getInitials(name) || '?'}</Text>
    </View>
  ) : (
    <ProfilePlaceholder width={36} height={36} />
  );

export default function LadderManageTeams() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const eventId: number = route.params?.eventId;
  const teamSize: number = route.params?.teamSize ?? 1;
  const capacity: number = route.params?.capacity ?? 0;
  const onDone = route.params?.onDone;
  // Singles-only: pre-filter search results to one gender (ladder Female/Male
  // roster cards). No-op for doubles (team pairing isn't gender-split here).
  const genderFilter: 'M' | 'F' | undefined = route.params?.genderFilter;
  const isDoubles = teamSize >= 2;

  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [eventMeta, setEventMeta] = useState<{name?: string; startTime?: string; entryFee?: number}>({});
  const [pendingRemove, setPendingRemove] = useState<{id: number; name: string; paidAmount?: number} | null>(null);
  const [removing, setRemoving] = useState(false);
  const removeAmount = pendingRemove?.paidAmount ?? eventMeta.entryFee ?? 0;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Member[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Member[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const {runWithWaiverGate, waiverModal, checkingUserId} = useProgramEnrollmentWaiverGate({
    eventId,
    clubId: clubInfo?.id,
    enabled: true,
  });

  const loadTeams = useCallback(async () => {
    setLoading(true);
    if (isDoubles) {
      const res = await getLeagueTeamsAction(eventId);
      setTeams(Array.isArray(res) ? res : res?.teams ?? res?.data ?? []);
    } else {
      // Singles ladders don't have roster "teams" — /event/{id}/teams returns
      // ephemeral challenge-match records (labelled by role, e.g. "Challenger")
      // instead. Enrolled players live on the event's userEvents, same as the
      // league singles "Manage Players" screen.
      const res = await getLeagueAction(eventId);
      const ev = res?.data?.[0] ?? res?.data ?? res;
      const userEvents = ev?.userEvents ?? [];
      const info = res?.config?.userInfo ?? ev?.config?.userInfo ?? [];
      const infoMap: Record<number, any> = {};
      info.forEach((u: any) => (infoMap[u.id] = u));
      setEventMeta({
        name: ev?.name,
        startTime: ev?.startDateString,
        entryFee: ev?.entryFee != null ? Number(ev.entryFee) : undefined,
      });
      setTeams(
        userEvents.map((ue: any) => {
          const u = infoMap[ue.userId] ?? {};
          return {
            id: ue.userId,
            users: [
              {
                userId: ue.userId,
                firstName: u.firstName ?? ue.firstName,
                lastName: u.lastName,
                email: u.email,
                profileImage: u.profileImage ?? ue.profileImage,
              },
            ],
            paidAmount: ue.paidAmount != null ? Number(ue.paidAmount) || 0 : undefined,
          };
        }),
      );
    }
    setLoading(false);
  }, [eventId, isDoubles]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearching(true);
      const res = await getFacilityMembersSearchAction({
        clubId: clubInfo?.id,
        query: query.trim(),
        signal: controller.signal,
      });
      const pickedIds = new Set(picked.map(p => p.userId));
      let members = normalizeMembers(res).filter(m => !pickedIds.has(m.userId));
      if (!isDoubles && genderFilter) {
        members = members.filter(m => !m.gender || m.gender === genderFilter);
      }
      setResults(members);
      setSearching(false);
    }, 350);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, clubInfo?.id, picked, isDoubles, genderFilter]);

  const enrolledPlayers = isDoubles ? teams.length * 2 : teams.length;
  const isFull = capacity > 0 && enrolledPlayers >= capacity;

  const fullName = (m: any) =>
    `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() ||
    m.email ||
    `#${m.userId ?? m.id}`;

  const togglePick = (m: Member) => {
    setPicked(prev => {
      if (prev.find(p => p.userId === m.userId))
        return prev.filter(p => p.userId !== m.userId);
      if (prev.length >= teamSize) return prev;
      return [...prev, m];
    });
    setQuery('');
    setResults([]);
  };

  const submitTeam = async () => {
    if (picked.length !== teamSize) {
      Toast.show({
        type: 'error',
        text2:
          t('select_team_members') ||
          `Select ${teamSize} member${teamSize > 1 ? 's' : ''}`,
      });
      return;
    }
    if (isFull) {
      Toast.show({type: 'error', text2: t('event_full') || 'Event full'});
      return;
    }
    await runWithWaiverGate(picked, addPicked);
  };

  const addPicked = async () => {
    setBusy(true);
    try {
      const res = isDoubles
        ? await addLeagueTeamAction(eventId, {
            p1: {userId: picked[0].userId},
            p2: {userId: picked[1].userId},
          })
        : await addUserToLeagueAction({
            clubId: clubInfo?.id,
            userIds: [picked[0].userId],
            eventId,
          });
      if (res) {
        Toast.show({
          type: 'success',
          text2: isDoubles ? t('team_added') || 'Added' : t('player_added') || 'Player added',
        });
        setPicked([]);
        setAdding(false);
        await loadTeams();
        onDone?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to add. Please try again.'});
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('error_occurred') ||
          'Failed to add. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  
  const removeTeam = async (team: any) => {
    setBusy(true);
    try {
      const res = await delTeamFromLeagueAction(team.id);
      if (res) {
        Toast.show({type: 'success', text2: t('team_removed') || 'Removed'});
        await loadTeams();
        onDone?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to remove. Please try again.'});
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('error_occurred') ||
          'Failed to remove. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const confirmRemoveSingleWithRefund = async ({
    waiveFee,
    refundSource,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  }) => {
    if (!pendingRemove) return;
    setRemoving(true);
    try {
      const res = await removeUserFromLeagueWithRefundAction({
        userIds: [pendingRemove.id],
        eventId,
        waiveFee,
        refundSource,
      });
      if (res) {
        Toast.show({type: 'success', text2: getRemoveRefundToast(t, refundSource)});
        setPendingRemove(null);
        await loadTeams();
        onDone?.();
        if (refundSource !== 'no_refund') {
          openRefundTrackingIfAny(navigation, {eventId, eventName: eventMeta.name});
        }
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'Failed to remove. Please try again.'});
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('error_occurred') ||
          'Failed to remove. Please try again.',
      });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={isDoubles ? t('manage_teams') || 'Manage Teams' : t('manage_players') || 'Manage Players'}
        icon="back"
      />
      <View style={styles.container}>
        {adding ? (
          <>
            <Text style={styles.sectionTitle}>
              {isDoubles
                ? `${t('select_partners') || 'Select partners'} (${picked.length}/${teamSize})`
                : t('select_player') || 'Select player'}
            </Text>
            {picked.length > 0 && (
              <View style={styles.pickedRow}>
                {picked.map(p => (
                  <Pressable
                    key={p.userId}
                    style={styles.chip}
                    onPress={() => togglePick(p)}>
                    <Text style={styles.chipTxt}>{fullName(p)} ✕</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Input
              isSearch
              value={query}
              onChangeText={setQuery}
              placeholder={t('search_members') || 'Search members'}
            />
            {searching ? (
              <ActivityIndicator color={myColors.primary} style={{marginTop: 16}} />
            ) : (
              <FlatList
                data={results}
                keyExtractor={m => String(m.userId)}
                keyboardShouldPersistTaps="handled"
                style={{flex: 1}}
                renderItem={({item}) => (
                  <Pressable style={styles.row} onPress={() => togglePick(item)}>
                    <Avatar uri={item.profileImage} name={fullName(item)} />
                    <View style={styles.rowInfo}>
                      <Text style={styles.rowName}>{fullName(item)}</Text>
                      {item.email ? (
                        <Text style={styles.rowSub}>{item.email}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.addTxt}>+</Text>
                  </Pressable>
                )}
              />
            )}
            <View style={styles.footerRow}>
              <Pressable
                onPress={() => {
                  setAdding(false);
                  setPicked([]);
                }}
                style={styles.cancelBtn}>
                <Text style={styles.cancelTxt}>{t('cancel') || 'Cancel'}</Text>
              </Pressable>
              <View style={{flex: 1}}>
                <Button
                  title={t('save') || 'Save'}
                  onPress={submitTeam}
                  isLoading={busy || checkingUserId !== null}
                  disabled={
                    busy || checkingUserId !== null || picked.length !== teamSize || isFull
                  }
                  style={{marginVertical: 0}}
                />
              </View>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>
              {isDoubles
                ? `${t('teams') || 'Teams'} (${teams.length})`
                : `${t('players') || 'Players'} (${teams.length})`}
            </Text>
            {loading ? (
              <ActivityIndicator color={myColors.primary} style={{marginTop: 16}} />
            ) : (
              <FlatList
                data={teams}
                keyExtractor={(item, i) => String(item.id ?? i)}
                style={{flex: 1}}
                renderItem={({item}) => {
                  const users = item.users ?? item.members ?? [];
                  const displayName =
                    item.name ||
                    users.map((u: any) => fullName(u)).join(' & ') ||
                    `#${item.id}`;
                  return (
                    <View style={styles.teamRow}>
                      <Avatar uri={users[0]?.profileImage} name={displayName} />
                      <View style={{flex: 1}}>
                        <Text style={styles.rowName}>{displayName}</Text>
                      </View>
                      <Pressable
                        style={styles.removeBtn}
                        disabled={busy}
                        onPress={() =>
                          isDoubles
                            ? removeTeam(item)
                            : setPendingRemove({id: item.id, name: displayName, paidAmount: item.paidAmount})
                        }>
                        <Text style={styles.removeBtnTxt}>
                          {t('remove') || 'Remove'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <Text style={styles.empty}>
                    {t('no_teams_yet') || 'Nothing here yet'}
                  </Text>
                }
              />
            )}
            <Button
              title={
                isDoubles
                  ? t('add_team') || 'Add Team'
                  : t('add_player') || 'Add Player'
              }
              onPress={() => setAdding(true)}
              disabled={isFull}
            />
          </>
        )}
      </View>

      <RemoveAndRefundModal
        visible={!!pendingRemove}
        memberName={pendingRemove?.name ?? ''}
        domain="ladder"
        facilityId={clubInfo?.id}
        startTime={eventMeta.startTime}
        entryFee={removeAmount}
        isPaid={removeAmount > 0}
        isSubmitting={removing}
        onClose={() => (removing ? null : setPendingRemove(null))}
        onConfirm={confirmRemoveSingleWithRefund}
      />
      {waiverModal}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: normalize(16)},
  sectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    gap: normalize(10),
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
    gap: normalize(10),
  },
  avatarInitials: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: myColors.primary30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.white,
  },
  rowInfo: {flex: 1},
  rowName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  rowSub: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  addTxt: {fontFamily: font[700], fontSize: normalize(20), color: myColors.primary},
  removeBtn: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(8),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: '#F2B8B5',
    backgroundColor: '#FCEEEE',
  },
  removeBtnTxt: {fontFamily: font[700], fontSize: normalize(13), color: '#B3261E'},
  empty: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(24),
  },
  pickedRow: {flexDirection: 'row', flexWrap: 'wrap', gap: normalize(8), marginBottom: normalize(8)},
  chip: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
    borderRadius: normalize(16),
    backgroundColor: myColors.primary99,
  },
  chipTxt: {fontFamily: font[600], fontSize: normalize(13), color: myColors.primary},
  footerRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(10), marginTop: normalize(8)},
  cancelBtn: {
    height: normalize(44),
    paddingHorizontal: normalize(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelTxt: {fontFamily: font[700], fontSize: normalize(14), color: myColors.primary},
});
