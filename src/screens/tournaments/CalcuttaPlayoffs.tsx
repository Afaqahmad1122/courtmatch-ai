import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {ShadowedView} from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {useTranslation} from 'react-i18next';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {isTempUser} from '../../utils/tournamentUtils';
import {editEventAction, generatePlayoffsAction} from '../../services/V1/actions';

interface Props {
  event: any;
  tournamentData: any;
  games: any[];
  userInfo: any[];
  eventId?: number;
  clubId: number;
  admin?: boolean;
  isLoading?: boolean;
  onRefresh: () => void;
}

const resolveUserId = (u: any) => u?.id ?? u?.userId ?? u?.user_id;

function getUser(userInfo: any[], id: any) {
  return userInfo?.find((u: any) => u.id === id) ?? null;
}

function TeamRow({
  team,
  userInfo,
  parentMap,
  isDoubles,
  score,
}: {
  team: any;
  userInfo: any[];
  parentMap: Map<number, string>;
  isDoubles: boolean;
  score: string | null;
}) {
  const users: any[] = (team?.users ?? []).filter(
    (u: any) => !isTempUser(resolveUserId(u)),
  );
  const playerLine =
    users.length > 0
      ? users
          .map((u: any) => {
            const info = getUser(userInfo, resolveUserId(u));
            return info?.firstName && info?.lastName
              ? `${info.firstName} ${info.lastName}`
              : info?.firstName || u.name || `Player ${resolveUserId(u)}`;
          })
          .join(' & ')
      : team?.pairingLabel || team?.name || 'TBD';
  const parentName =
    (team?.parentTeamId != null && parentMap.get(team.parentTeamId)) ||
    team?.pairingLabel ||
    team?.name ||
    '';
  const hasScore = score !== null;

  return (
    <View style={styles.teamRow}>
      <View style={[styles.avatarStack, {width: isDoubles ? normalize(48) : normalize(28)}]}>
        {users.length > 0 ? (
          users.slice(0, 2).map((u: any, i: number) => {
            const info = getUser(userInfo, resolveUserId(u));
            return (
              <View key={i} style={[styles.avatar, i > 0 && styles.avatarOverlap]}>
                {info?.profileImage ? (
                  <FastImage style={styles.avatarImg} source={{uri: info.profileImage}} />
                ) : (
                  <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                )}
              </View>
            );
          })
        ) : (
          <>
            <View style={styles.placeholderCircle} />
            {isDoubles && (
              <View style={[styles.placeholderCircle, styles.avatarOverlap]} />
            )}
          </>
        )}
      </View>
      <View style={styles.nameCol}>
        <Text style={styles.playerLine} numberOfLines={1}>
          {playerLine}
        </Text>
        {!!parentName && parentName !== playerLine && (
          <Text style={styles.parentLine} numberOfLines={1}>
            {parentName}
          </Text>
        )}
      </View>
      <View style={styles.scoreBadge}>
        <Text style={styles.scoreText}>{hasScore ? score : '?'}</Text>
      </View>
    </View>
  );
}

function PlayoffColumn({
  title,
  games,
  fallbackCount,
  userInfo,
  parentMap,
  isDoubles,
}: {
  title: string;
  games: any[];
  fallbackCount: number;
  userInfo: any[];
  parentMap: Map<number, string>;
  isDoubles: boolean;
}) {
  const getScore = (team: any): string | null => {
    const s = team?.scores?.[0]?.score;
    return s === null || s === undefined || s === '' ? null : String(s);
  };

  const cards: React.ReactNode[] = [];
  if (games.length > 0) {
    games.forEach((g: any) => {
      const t1 = g.teams?.[0];
      const t2 = g.teams?.[1];
      cards.push(
        <ShadowedView key={g.id} style={styles.cardShadow}>
          <View style={styles.card}>
            <TeamRow team={t1} userInfo={userInfo} parentMap={parentMap} isDoubles={isDoubles} score={getScore(t1)} />
            <TeamRow team={t2} userInfo={userInfo} parentMap={parentMap} isDoubles={isDoubles} score={getScore(t2)} />
          </View>
        </ShadowedView>,
      );
    });
  } else {
    for (let i = 0; i < fallbackCount; i++) {
      cards.push(
        <ShadowedView key={`ph-${i}`} style={styles.cardShadow}>
          <View style={styles.card}>
            <TeamRow team={undefined} userInfo={userInfo} parentMap={parentMap} isDoubles={isDoubles} score={null} />
            <TeamRow team={undefined} userInfo={userInfo} parentMap={parentMap} isDoubles={isDoubles} score={null} />
          </View>
        </ShadowedView>,
      );
    }
  }

  return (
    <View style={styles.column}>
      <View style={styles.columnHeader}>
        <Text style={styles.columnHeaderText}>{title}</Text>
      </View>
      {cards}
    </View>
  );
}

export default function CalcuttaPlayoffs({
  event,
  tournamentData,
  games,
  userInfo,
  eventId,
  clubId,
  admin = true,
  isLoading = false,
  onRefresh,
}: Props) {
  const {t} = useTranslation();
  const parentTeams: any[] = tournamentData?.config?.parentTeams ?? [];
  const numTeams = parentTeams.length || event?.tournamentTeamCount || 0;
  const canEnableThird = numTeams >= 4;
  const isDoubles = (event?.teamSize ?? 2) >= 2;

  const [enableFinals, setEnableFinals] = useState(!!event?.enableFinalsMatch);
  const [enableThird, setEnableThird] = useState(!!event?.enableThirdPlaceMatch);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnableFinals(!!event?.enableFinalsMatch);
    setEnableThird(!!event?.enableThirdPlaceMatch);
  }, [event?.enableFinalsMatch, event?.enableThirdPlaceMatch]);

  const parentMap = useMemo(
    () => new Map<number, string>(parentTeams.map((p: any) => [p.id, p.name])),
    [parentTeams],
  );

  const playoffGames = games.filter((g: any) => g.stage === 'playoff');
  const finalsGames = playoffGames.filter((g: any) => /^Finals/i.test(g.name ?? ''));
  const thirdPlaceGames = playoffGames.filter((g: any) =>
    /^3rd Place/i.test(g.name ?? ''),
  );

  // Expected placeholder cards = max sub-teams per parent (each plays one game).
  const expectedCardsPerSlot = useMemo(() => {
    const roundGames = games.filter((g: any) => g.stage !== 'playoff');
    const subIdsByParent = new Map<number, Set<number>>();
    roundGames.forEach((g: any) => {
      (g.teams ?? []).forEach((tm: any) => {
        if (tm?.parentTeamId == null || tm?.id == null) {
          return;
        }
        const set = subIdsByParent.get(tm.parentTeamId) ?? new Set<number>();
        set.add(tm.id);
        subIdsByParent.set(tm.parentTeamId, set);
      });
    });
    let maxSub = 0;
    subIdsByParent.forEach(set => {
      maxSub = Math.max(maxSub, set.size);
    });
    if (maxSub > 0) {
      return maxSub;
    }
    const teamCount = event?.tournamentTeamCount || subIdsByParent.size || 0;
    const capacity = event?.capacity || 0;
    const perTeam = capacity > 0 && teamCount > 0 ? Math.floor(capacity / teamCount) : 0;
    const fallback = isDoubles ? (perTeam * (perTeam - 1)) / 2 : perTeam;
    return fallback > 0 ? fallback : 4;
  }, [games, event, isDoubles]);

  const saveSettings = async (patch: {
    enableFinalsMatch?: boolean;
    enableThirdPlaceMatch?: boolean;
  }) => {
    if (!eventId) {
      return;
    }
    setSaving(true);
    try {
      await editEventAction({clubId, eventId, data: {id: eventId, ...patch}});
      await generatePlayoffsAction(eventId);
      Toast.show({
        type: 'success',
        text1: t('playoff_settings_saved') || 'Playoff settings saved',
      });
      onRefresh();
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: t('failed_save_playoff') || 'Failed to save playoff settings',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleFinals = (v: boolean) => {
    if (!admin || saving) {
      return;
    }
    setEnableFinals(v);
    if (!v && enableThird) {
      setEnableThird(false);
      saveSettings({enableFinalsMatch: v, enableThirdPlaceMatch: false});
    } else {
      saveSettings({enableFinalsMatch: v});
    }
  };
  const toggleThird = (v: boolean) => {
    if (!admin || saving || !canEnableThird) {
      return;
    }
    setEnableThird(v);
    saveSettings({enableThirdPlaceMatch: v});
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={myColors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>{t('playoffs') || 'Playoffs'}</Text>
      <Text style={styles.desc}>
        {t('playoffs_desc') ||
          'After all rounds, 1st and 2nd teams would play. All doubles teams in each group play each other. Collective scores decide the winner.'}
      </Text>

      {/* Finals toggle */}
      <Pressable
        style={styles.checkboxRow}
        disabled={!admin || saving}
        onPress={() => toggleFinals(!enableFinals)}>
        <View style={[styles.checkbox, enableFinals && styles.checkboxChecked]}>
          {enableFinals && <Text style={styles.checkboxTick}>✓</Text>}
        </View>
        <Text style={styles.checkboxLabel}>
          {t('enable_finals') ||
            'Enable 1st place championship match (1st vs 2nd)'}
        </Text>
      </Pressable>

      {/* 3rd place toggle */}
      <Pressable
        style={[styles.checkboxRow, !canEnableThird && styles.disabledRow]}
        disabled={!admin || saving || !canEnableThird}
        onPress={() => toggleThird(!enableThird)}>
        <View
          style={[
            styles.checkbox,
            enableThird && canEnableThird && styles.checkboxChecked,
          ]}>
          {enableThird && canEnableThird && (
            <Text style={styles.checkboxTick}>✓</Text>
          )}
        </View>
        <Text style={styles.checkboxLabel}>
          {t('enable_third_place') || 'Enable 3rd place match (3rd vs 4th)'}
          {!canEnableThird ? ` — ${t('requires_4_teams') || 'requires 4+ teams'}` : ''}
        </Text>
      </Pressable>

      {admin && (enableFinals || enableThird) && playoffGames.length === 0 && (
        <Text style={styles.note}>
          {t('playoffs_generated_note') ||
            'Playoff matches will be generated automatically once all rounds are completed.'}
        </Text>
      )}

      {/* Columns */}
      {enableFinals || enableThird ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.columnsRow}>
          {enableFinals && (
            <PlayoffColumn
              title={t('first_place') || '1st Place'}
              games={finalsGames}
              fallbackCount={expectedCardsPerSlot}
              userInfo={userInfo}
              parentMap={parentMap}
              isDoubles={isDoubles}
            />
          )}
          {enableThird && canEnableThird && (
            <PlayoffColumn
              title={t('third_place') || '3rd Place'}
              games={thirdPlaceGames}
              fallbackCount={expectedCardsPerSlot}
              userInfo={userInfo}
              parentMap={parentMap}
              isDoubles={isDoubles}
            />
          )}
        </ScrollView>
      ) : (
        <Text style={styles.emptyHint}>
          {t('enable_option_hint') ||
            'Enable an option above to see playoff matches.'}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: normalize(16),
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(40),
  },
  title: {
    fontSize: normalize(22),
    fontFamily: font[700],
    color: '#1F1F2E',
    marginTop: normalize(16),
    marginBottom: normalize(6),
  },
  desc: {
    fontSize: normalize(13),
    fontFamily: font[400],
    color: '#908F99',
    marginBottom: normalize(16),
    lineHeight: normalize(18),
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginBottom: normalize(12),
  },
  disabledRow: {
    opacity: 0.5,
  },
  checkbox: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(5),
    borderWidth: 2,
    borderColor: '#D0D0D8',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  checkboxTick: {
    color: '#fff',
    fontSize: normalize(13),
    fontFamily: font[700],
  },
  checkboxLabel: {
    flex: 1,
    fontSize: normalize(14),
    fontFamily: font[500],
    color: '#1F1F2E',
  },
  note: {
    fontSize: normalize(13),
    fontFamily: font[400],
    color: '#908F99',
    marginTop: normalize(4),
    marginBottom: normalize(8),
  },
  emptyHint: {
    fontSize: normalize(14),
    fontFamily: font[400],
    color: '#908F99',
    textAlign: 'center',
    paddingVertical: normalize(32),
  },
  columnsRow: {
    flexDirection: 'row',
    gap: normalize(16),
    paddingVertical: normalize(16),
    paddingRight: normalize(16),
  },
  column: {
    width: normalize(280),
  },
  columnHeader: {
    height: normalize(48),
    backgroundColor: '#F9F9FF',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(20),
    justifyContent: 'center',
    marginBottom: normalize(8),
  },
  columnHeaderText: {
    fontSize: normalize(13),
    fontFamily: font[700],
    color: '#8F8F99',
  },
  cardShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 4},
    borderRadius: normalize(8),
    marginBottom: normalize(12),
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(10),
    gap: normalize(8),
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    height: normalize(28),
  },
  avatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden',
    backgroundColor: '#F0F0F0',
  },
  avatarImg: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: 100,
  },
  avatarOverlap: {
    marginLeft: normalize(-8),
  },
  placeholderCircle: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#F0F0F0',
  },
  nameCol: {
    flex: 1,
    minWidth: 0,
  },
  playerLine: {
    fontSize: normalize(13),
    fontFamily: font[600],
    color: '#505050',
  },
  parentLine: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: '#908F99',
  },
  scoreBadge: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(5),
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: normalize(14),
    fontFamily: font[700],
    color: '#717171',
  },
});
