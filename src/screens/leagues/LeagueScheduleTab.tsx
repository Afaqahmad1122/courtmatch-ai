import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation} from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import {useAppSelector} from '../../redux/hooks';
import {ChevronDownSvg, EditSvg, TrashSvg} from '../../assets/icons';
import InfoSvg from '../../assets/icons/info.svg';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import BulkScheduleModal from '../../components/BulkScheduleModal';
import ScoreModal from '../tournaments/ScoreModal';
import ConfirmActionModal from '../../components/ConfirmActionModal';
import {openReserveCourtForMatch, deleteScheduleForMatch} from '../tournaments/scheduleReserve';
import {
  getLeagueAction,
  getLeagueEventsAction,
  getResourcesCourtsAction,
  autoAssignLeagueTeamsAction,
  generateLeagueScheduleAction,
} from '../../services/V1/actions';

interface Props {
  leagueId: number;
  isAdmin?: boolean;
  refreshKey?: number;
  onScoreChange?: () => void;
}

// Web parity: mirrors LeagueScheduleTab.tsx — filters, round-grouped match
// list, per-match schedule/delete/submit-score actions and Bulk Schedule.
// Self-sufficient (fetches its own league/courts/games) so it can be reused
// both inside the league-creation wizard and the live League Detail screen.
export default function LeagueScheduleTab({
  leagueId,
  isAdmin = true,
  refreshKey,
  onScoreChange,
}: Props) {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const [leagueEvent, setLeagueEvent] = useState<any>(null);
  const [selectedCourts, setSelectedCourts] = useState<any[]>([]);
  const [courts, setCourts] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [gamesUserInfo, setGamesUserInfo] = useState<any[]>([]);
  const [courtFilter, setCourtFilter] = useState<'all' | number>('all');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'scheduled' | 'unscheduled'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'not_completed'>('all');
  const [openFilter, setOpenFilter] = useState<'court' | 'schedule' | 'status' | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [scoreGame, setScoreGame] = useState<any | null>(null);

  const loadLeague = useCallback(async () => {
    if (!leagueId) return;
    try {
      const res: any = await getLeagueAction(leagueId);
      const ev = res?.data?.[0] ?? res?.data ?? null;
      setLeagueEvent(ev);
      setSelectedCourts((ev?.resources ?? []).map((r: any) => ({id: r.resourceId ?? r.id})));
    } catch {
      // Superseded by a duplicate in-flight request — safe to ignore.
    }
  }, [leagueId]);

  useEffect(() => {
    loadLeague();
  }, [loadLeague]);

  const loadCourts = useCallback(async () => {
    try {
      const res: any = await getResourcesCourtsAction({clubId: clubInfo?.id || 0});
      setCourts((res?.data ?? []).filter((c: any) => Number(c.status) === 1));
    } catch {
      setCourts([]);
    }
  }, [clubInfo?.id]);

  useEffect(() => {
    loadCourts();
  }, [loadCourts]);

  // resources[] items never carry a display name, image, or availabilities —
  // backfill the full court record once the courts list loads.
  useEffect(() => {
    if (!courts.length) return;
    setSelectedCourts(prev => {
      if (prev.length === 0 || prev.every(c => c.name)) return prev;
      return prev.map(c => {
        if (c.name) return c;
        const match = courts.find(ct => String(ct.id) === String(c.id));
        return match ? {...c, ...match} : c;
      });
    });
  }, [courts]);

  const scheduleGeneratedRef = useRef(false);
  const loadGames = useCallback(async () => {
    if (!leagueId || !leagueEvent) return;
    setGamesLoading(true);
    try {
      let res: any = await getLeagueEventsAction(leagueId, 1);
      if ((res?.data ?? []).length === 0 && !scheduleGeneratedRef.current) {
        scheduleGeneratedRef.current = true;
        if (leagueEvent?.teamSize !== 2) {
          await autoAssignLeagueTeamsAction(leagueId);
        }
        await generateLeagueScheduleAction(leagueId);
        res = await getLeagueEventsAction(leagueId, 1);
      }
      setGames(res?.data ?? []);
      setGamesUserInfo(res?.config?.userInfo ?? []);
    } catch {
      setGames([]);
    } finally {
      setGamesLoading(false);
    }
  }, [leagueId, leagueEvent]);

  useEffect(() => {
    loadGames();
  }, [loadGames, refreshKey]);

  const matchStatus = (g: any): 'unscheduled' | 'scheduled' | 'completed' => {
    const s1 = g?.teams?.[0]?.scores?.[0]?.setData;
    const s2 = g?.teams?.[1]?.scores?.[0]?.setData;
    if (s1?.length && s2?.length) return 'completed';
    if (g?.startDate) return 'scheduled';
    return 'unscheduled';
  };

  const gamesUserInfoMap = useMemo(() => {
    const map: Record<number, any> = {};
    gamesUserInfo.forEach((u: any) => (map[u.id] = u));
    return map;
  }, [gamesUserInfo]);

  const gameSideUsers = (team: any) =>
    (team?.users ?? []).map((u: any) => gamesUserInfoMap[u.id ?? u.userId] ?? u);

  const gameSideName = (team: any) => {
    const names = gameSideUsers(team).map(
      (u: any) => `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || `#${u.id ?? u.userId}`,
    );
    return names.join(' / ') || t('tbd') || 'TBD';
  };

  const gameSideAvatar = (team: any) => {
    const u = gameSideUsers(team)[0];
    if (u?.profileImage) {
      return (
        <FastImage
          source={{uri: u.profileImage}}
          style={{width: normalize(36), height: normalize(36), borderRadius: normalize(18)}}
        />
      );
    }
    return <ProfilePlaceholder width={normalize(36)} height={normalize(36)} />;
  };

  const filteredGames = useMemo(() => {
    return games.filter((g: any) => {
      if (courtFilter !== 'all' && g?.resourceId !== courtFilter) return false;
      const st = matchStatus(g);
      if (scheduleFilter === 'scheduled' && st === 'unscheduled') return false;
      if (scheduleFilter === 'unscheduled' && st !== 'unscheduled') return false;
      if (statusFilter === 'completed' && st !== 'completed') return false;
      if (statusFilter === 'not_completed' && st === 'completed') return false;
      return true;
    });
  }, [games, courtFilter, scheduleFilter, statusFilter]);

  const roundsGrouped = useMemo(() => {
    const roundMap = new Map<string, any[]>();
    filteredGames.forEach((g: any) => {
      const rawKey = g.roundName ?? (g.round != null ? String(g.round) : 'round');
      if (!roundMap.has(rawKey)) roundMap.set(rawKey, []);
      roundMap.get(rawKey)!.push(g);
    });
    const sortedGroups = Array.from(roundMap.entries()).sort(([, gamesA], [, gamesB]) => {
      const a = gamesA[0]?.round ?? 0;
      const b = gamesB[0]?.round ?? 0;
      return a - b;
    });
    return sortedGroups.map(([, roundGames], idx) => {
      const roundKey = `${t('round') || 'Round'} ${idx + 1}`;
      const dateMap = new Map<string, any[]>();
      roundGames.forEach((g: any) => {
        const dateKey = g.startDate
          ? moment.unix(g.startDate).format('YYYY-MM-DD')
          : t('unscheduled') || 'Unscheduled';
        if (!dateMap.has(dateKey)) dateMap.set(dateKey, []);
        dateMap.get(dateKey)!.push(g);
      });
      const unscheduledLabel = t('unscheduled') || 'Unscheduled';
      const dateGroups = Array.from(dateMap.entries()).sort(([a], [b]) => {
        if (a === unscheduledLabel) return -1;
        if (b === unscheduledLabel) return 1;
        return a.localeCompare(b);
      });
      return [roundKey, dateGroups] as [string, [string, any[]][]];
    });
  }, [filteredGames, t]);

  const courtFilterLabel =
    courtFilter === 'all'
      ? t('all') || 'All'
      : courts.find(c => c.id === courtFilter)?.name ?? (t('all') || 'All');
  const scheduleFilterLabel =
    {all: t('all') || 'All', scheduled: t('scheduled') || 'Scheduled', unscheduled: t('unscheduled') || 'Unscheduled'}[
      scheduleFilter
    ];
  const statusFilterLabel =
    {all: t('all') || 'All', completed: t('completed') || 'Completed', not_completed: t('pending') || 'Pending'}[
      statusFilter
    ];

  const handleScheduleGame = (game: any) => {
    if (!clubInfo?.id) return;
    openReserveCourtForMatch({
      navigation,
      match: game,
      userInfo: gamesUserInfo,
      clubId: clubInfo.id,
      onDone: loadGames,
      allowedResourceIds: selectedCourts.map(c => c.id),
    });
  };

  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<any | null>(null);
  const [isDeletingSchedule, setIsDeletingSchedule] = useState(false);

  const handleDeleteSchedule = (game: any) => setDeleteScheduleTarget(game);

  const confirmDeleteSchedule = async () => {
    if (!deleteScheduleTarget) return;
    setIsDeletingSchedule(true);
    try {
      await deleteScheduleForMatch({match: deleteScheduleTarget, clubId: clubInfo?.id, onDone: loadGames});
    } finally {
      setIsDeletingSchedule(false);
      setDeleteScheduleTarget(null);
    }
  };

  const openScoreModal = (game: any) => setScoreGame(game);

  // ScoreModal expects startDate/endDate in ms (tournament match convention);
  // league games store them in unix seconds.
  const scoreModalMatch = scoreGame
    ? {
        ...scoreGame,
        startDate: scoreGame.startDate ? scoreGame.startDate * 1000 : undefined,
        endDate: scoreGame.endDate ? scoreGame.endDate * 1000 : undefined,
      }
    : null;

  const eligibleBulkMatches = useMemo(
    () =>
      games.filter(
        (g: any) =>
          matchStatus(g) === 'unscheduled' &&
          (g.teams?.[0]?.users?.length ?? 0) > 0 &&
          (g.teams?.[1]?.users?.length ?? 0) > 0,
      ),
    [games],
  );

  const leagueStartDate = leagueEvent?.startDate
    ? moment.unix(leagueEvent.startDate).format('YYYY-MM-DD')
    : '';

  const filterBox = (
    key: 'court' | 'schedule' | 'status',
    label: string,
    valueLabel: string,
    options: {value: any; label: string}[],
    onSelect: (v: any) => void,
  ) => (
    <View>
      <Pressable
        style={styles.filterBox}
        onPress={() => setOpenFilter(openFilter === key ? null : key)}>
        <View style={styles.filterBoxTextWrap}>
          <Text style={styles.filterBoxLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.filterBoxValue} numberOfLines={1}>
            {valueLabel}
          </Text>
        </View>
        <ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
      </Pressable>
      {openFilter === key && (
        <View style={styles.filterOptionsPanel}>
          {options.map(opt => (
            <Pressable
              key={String(opt.value)}
              style={styles.filterOptionRow}
              onPress={() => {
                onSelect(opt.value);
                setOpenFilter(null);
              }}>
              <Text style={styles.filterOptionTxt} numberOfLines={1}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <View>
      <View style={styles.section}>
        {filterBox(
          'court',
          t('court') || 'Court',
          courtFilterLabel,
          [{value: 'all', label: t('all') || 'All'}, ...courts.map(c => ({value: c.id, label: c.name}))],
          v => setCourtFilter(v),
        )}
      </View>
      <View style={styles.section}>
        {filterBox(
          'schedule',
          t('schedule') || 'Schedule',
          scheduleFilterLabel,
          [
            {value: 'all', label: t('all') || 'All'},
            {value: 'scheduled', label: t('scheduled') || 'Scheduled'},
            {value: 'unscheduled', label: t('unscheduled') || 'Unscheduled'},
          ],
          v => setScheduleFilter(v),
        )}
      </View>
      <View style={styles.section}>
        {filterBox(
          'status',
          t('status') || 'Status',
          statusFilterLabel,
          [
            {value: 'all', label: t('all') || 'All'},
            {value: 'completed', label: t('completed') || 'Completed'},
            {value: 'not_completed', label: t('pending') || 'Pending'},
          ],
          v => setStatusFilter(v),
        )}
      </View>

      {isAdmin && (
        <Pressable style={styles.dtGenerateBtn} onPress={() => setBulkModalOpen(true)}>
          <Text style={styles.dtGenerateBtnTxt}>{t('bulk_schedule') || 'Bulk Schedule'}</Text>
        </Pressable>
      )}

      {gamesLoading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(16)}} />
      ) : roundsGrouped.length === 0 ? (
        <Text style={styles.plEmptyTxt}>
          {t('add_players_to_see_schedule') || 'Add players to generate a schedule.'}
        </Text>
      ) : (
        roundsGrouped.map(([roundKey, dateGroups]) => (
          <View key={roundKey}>
            <View style={styles.roundBanner}>
              <Text style={styles.roundBannerTxt}>{roundKey.toUpperCase()}</Text>
            </View>

            {dateGroups.map(([dateKey, dateGames]) => (
              <View key={dateKey}>
                <Text style={styles.dateGroupTxt}>{dateKey}</Text>
                {dateGames.map(g => {
                  const status = matchStatus(g);
                  const scheduled = status !== 'unscheduled';
                  const t1 = g.teams?.[0];
                  const t2 = g.teams?.[1];
                  return (
                    <View key={g.id} style={styles.matchCard}>
                      <View
                        style={[
                          styles.matchCardHeader,
                          scheduled ? styles.matchCardHeaderScheduled : styles.matchCardHeaderUnscheduled,
                        ]}>
                        <View style={[styles.roundChip, scheduled && styles.roundChipScheduled]}>
                          <Text style={[styles.roundChipTxt, scheduled && styles.roundChipTxtScheduled]} numberOfLines={1}>
                            {roundKey}
                          </Text>
                        </View>
                        {isAdmin && scheduled ? (
                          <>
                            <Pressable style={styles.matchIconBtn} onPress={() => handleScheduleGame(g)}>
                              <EditSvg width={normalize(14)} height={normalize(14)} />
                            </Pressable>
                            <Pressable style={styles.matchIconBtnDanger} onPress={() => handleDeleteSchedule(g)}>
                              <TrashSvg width={normalize(14)} height={normalize(14)} />
                            </Pressable>
                            {g.startDate && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {moment.unix(g.startDate).format('HH:mm')}
                                  {g.endDate ? ` - ${moment.unix(g.endDate).format('HH:mm')}` : ''}
                                </Text>
                              </View>
                            )}
                            {g.resourceName && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {g.resourceName}
                                </Text>
                              </View>
                            )}
                          </>
                        ) : !isAdmin && scheduled ? (
                          <>
                            {g.startDate && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {moment.unix(g.startDate).format('HH:mm')}
                                  {g.endDate ? ` - ${moment.unix(g.endDate).format('HH:mm')}` : ''}
                                </Text>
                              </View>
                            )}
                            {g.resourceName && (
                              <View style={styles.matchInfoChip}>
                                <Text style={styles.matchInfoChipTxt} numberOfLines={1}>
                                  {g.resourceName}
                                </Text>
                              </View>
                            )}
                          </>
                        ) : isAdmin ? (
                          <Pressable style={styles.matchActionBtn} onPress={() => handleScheduleGame(g)}>
                            <Text style={styles.matchActionBtnTxt} numberOfLines={1}>
                              {t('schedule') || 'Schedule'}
                            </Text>
                          </Pressable>
                        ) : null}
                        {isAdmin && (
                          <Pressable style={styles.matchActionBtn} onPress={() => openScoreModal(g)}>
                            <Text style={styles.matchActionBtnTxt} numberOfLines={1}>
                              {status === 'completed' ? t('edit_score') || 'Edit Score' : t('submit_score') || 'Submit Score'}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                      {[t1, t2].map((team, si) => (
                        <View
                          key={si}
                          style={[styles.matchPlayerRow, si > 0 && styles.matchPlayerRowDivider]}>
                          {gameSideAvatar(team)}
                          <Text style={styles.matchPlayerName} numberOfLines={1}>
                            {gameSideName(team)}
                          </Text>
                          {status === 'completed' ? (
                            <Text style={styles.matchScoreTxt}>
                              {team?.scores?.[0]?.score ?? (team?.scores?.[0]?.setData ?? []).join('-')}
                            </Text>
                          ) : (
                            <Pressable style={styles.matchHelpBtn} hitSlop={8}>
                              <InfoSvg width={normalize(16)} height={normalize(16)} />
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ))
      )}

      <ConfirmActionModal
        isVisible={!!deleteScheduleTarget}
        title={t('delete_schedule') || 'Delete Schedule'}
        message={
          t('delete_schedule_confirm') ||
          'This will cancel the court reservation and remove the schedule for this match. Are you sure?'
        }
        confirmLabel={t('delete') || 'Delete'}
        cancelLabel={t('cancel') || 'Cancel'}
        isLoading={isDeletingSchedule}
        onClose={() => setDeleteScheduleTarget(null)}
        onConfirm={confirmDeleteSchedule}
      />

      {isAdmin && (
        <ScoreModal
          visible={!!scoreGame}
          match={scoreModalMatch}
          userInfo={gamesUserInfo}
          tournamentType=""
          maxSet={leagueEvent?.maxSet ? Number(leagueEvent.maxSet) : 3}
          event={leagueEvent}
          onClose={() => setScoreGame(null)}
          onSuccess={() => {
            setScoreGame(null);
            loadGames();
            onScoreChange?.();
          }}
        />
      )}

      {isAdmin && (
        <BulkScheduleModal
          visible={bulkModalOpen}
          onClose={() => setBulkModalOpen(false)}
          leagueStartDate={leagueStartDate}
          courts={selectedCourts}
          matches={eligibleBulkMatches}
          onScheduled={loadGames}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {marginBottom: normalize(20)},
  filterBox: {
    height: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
  },
  filterBoxTextWrap: {
    flex: 1,
    marginRight: normalize(8),
  },
  filterBoxLabel: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  filterBoxValue: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  filterOptionsPanel: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    marginTop: normalize(4),
    backgroundColor: myColors.white,
    overflow: 'hidden',
  },
  filterOptionRow: {
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  filterOptionTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  dtGenerateBtn: {
    height: normalize(48),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(10),
  },
  dtGenerateBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  plEmptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(16),
  },
  roundBanner: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(6),
    paddingVertical: normalize(14),
    paddingHorizontal: normalize(16),
    marginTop: normalize(20),
    marginBottom: normalize(10),
  },
  roundBannerTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.primary,
    letterSpacing: 0.5,
  },
  dateGroupTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(8),
  },
  matchCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
    marginBottom: normalize(16),
  },
  matchCardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: normalize(8),
    columnGap: normalize(8),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
  },
  matchCardHeaderScheduled: {
    backgroundColor: '#F6FFE2',
  },
  matchCardHeaderUnscheduled: {
    backgroundColor: '#DEEFFF',
  },
  roundChip: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  roundChipScheduled: {
    borderColor: '#BED788',
  },
  roundChipTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  roundChipTxtScheduled: {
    color: '#5A7915',
  },
  matchIconBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#BED788',
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchIconBtnDanger: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#F5C2C7',
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchInfoChip: {
    borderWidth: 1,
    borderColor: '#BED788',
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(7),
  },
  matchInfoChipTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#5A7915',
  },
  matchActionBtn: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: normalize(96),
    backgroundColor: myColors.primary,
    borderRadius: normalize(4),
    paddingVertical: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchActionBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.white,
  },
  matchPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.white,
  },
  matchPlayerRowDivider: {
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  matchPlayerName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  matchScoreTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  matchHelpBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
