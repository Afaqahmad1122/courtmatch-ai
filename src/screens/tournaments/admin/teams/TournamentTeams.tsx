import React, {useCallback, useMemo, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {TextInput} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../../../utils/responsive';
import {myColors} from '../../../../constants/theme';
import font from '../../../../constants/font.style';
import Button from '../../../../components/Button';
import ProfilePlaceholder from '../../../../components/ProfilePlaceholder';
import {EditSvg, PlusSvg, CloseSvg} from '../../../../assets/icons';
import {
  addUserToTeamAction,
  delUserFromTeamAction,
  editEventAction,
  fillRoundRobinRotateTeamsAction,
  fillTournamentBracketAction,
  updateLeagueTeamAction,
  updateTournamentSettingsAction,
} from '../../../../services/V1/actions';
import {useAppSelector} from '../../../../redux/hooks';
import CalcuttaPairingsModal from './CalcuttaPairingsModal';
import {GENDER_COLORS, buildAllPairs} from './calcuttaPairings';

interface Props {
  event: any;
  tournamentData: any;
  onChanged: () => void;
  registerFlush?: (flush: (() => Promise<boolean>) | null) => void;
  onManagePlayers: () => void;
}

type SlotUser = {
  id: number;
  name: string;
  image?: string;
  rosterSlot?: number | null;
} | null;
type TeamRow = {
  id: number;
  name: string;
  teamNumber?: number;
  genderType?: string | null;
  pairingLabel?: string | null;
  parentTeamId?: number | null;
  pool?: number | null;
  users: NonNullable<SlotUser>[];
};

export default function TournamentTeams({
  event,
  tournamentData,
  onChanged,
  registerFlush,
  onManagePlayers,
}: Props) {
  const {t} = useTranslation();
  const clubInfo = useAppSelector(s => s.clubReducer.clubInfo);

  const eventId: number = event?.id;
  const tournamentType: string = event?.tournamentType || '';
  const teamSize: number = event?.teamSize || 2;
  const genderCode: string = event?.genderCode || 'A';

  const isCalcutta = tournamentType === 'calcutta';
  const isRotate = tournamentType === 'round_robin_rotate';
  const isRoundRobin = tournamentType.includes('round_robin');
  const isPool =
    tournamentType === 'round_robin' ||
    tournamentType === 'round_robin_single' ||
    tournamentType === 'round_robin_double';
  const isElim =
    tournamentType === 'single_elimination' ||
    tournamentType === 'double_elimination';
  const isSinglesElim = isElim && teamSize === 1;

  // Merge enrolled-player info (event.config.userInfo, incl. gender) with the
  // bracket members (tournamentData.config.userInfo) so the picker can resolve
  // names/images/gender for players not yet on a team.
  const userInfo: any[] = useMemo(() => {
    const byId = new Map<number, any>();
    (tournamentData?.config?.userInfo ?? []).forEach((u: any) =>
      byId.set(u.id, u),
    );
    (event?.config?.userInfo ?? []).forEach((u: any) => {
      if (!byId.has(u.id)) byId.set(u.id, u);
    });
    (event?.userEvents ?? []).forEach((ue: any) => {
      if (ue.userId && !byId.has(ue.userId)) {
        byId.set(ue.userId, {
          id: ue.userId,
          firstName: ue.firstName,
          profileImage: ue.profileImage,
        });
      }
    });
    return Array.from(byId.values());
  }, [tournamentData?.config?.userInfo, event?.config?.userInfo, event?.userEvents]);
  const parentTeams: any[] = tournamentData?.config?.parentTeams ?? [];

  const [capacity, setCapacity] = useState(
    event?.capacity != null ? String(event.capacity) : '',
  );
  const [teamCount, setTeamCount] = useState(
    event?.tournamentTeamCount ? String(event.tournamentTeamCount) : '',
  );
  const [poolCount, setPoolCount] = useState(
    String(event?.poolCount ?? 1),
  );
  const [roundCount, setRoundCount] = useState(
    event?.roundCount ? String(event.roundCount) : '',
  );

  const [generating, setGenerating] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [savingCap, setSavingCap] = useState(false);
  const capacityRef = React.useRef(capacity);
  const savedCapacityRef = React.useRef<number | null>(event?.capacity ? Number(event.capacity) : null);
  const savingCapacityRef = React.useRef<Promise<boolean> | null>(null);
  const mountedRef = React.useRef(true);
  const clubIdRef = React.useRef(clubInfo?.id);
  const eventIdRef = React.useRef(eventId);
  const onChangedRef = React.useRef(onChanged);
  capacityRef.current = capacity;
  clubIdRef.current = clubInfo?.id;
  eventIdRef.current = eventId;
  onChangedRef.current = onChanged;

  const [showPairings, setShowPairings] = useState(false);
  const [savingPairings, setSavingPairings] = useState(false);
  const generateAfterSave = React.useRef(false);

  // team-name editing
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  // slot user picker
  const [pickTarget, setPickTarget] = useState<{
    team: TeamRow;
    slotIndex: number;
    requiredGender: 'M' | 'F' | null;
  } | null>(null);

  const getUserGender = useCallback(
    (userId: number): '' | 'M' | 'F' => {
      const info = userInfo.find((x: any) => x.id === userId);
      const code = info?.gender?.code ?? info?.genderCode ?? '';
      return code === 'M' || code === 'F' ? code : '';
    },
    [userInfo],
  );

  const userName = (id: number) => {
    const info = userInfo.find((x: any) => x.id === id);
    return info
      ? `${info.firstName || ''} ${info.lastName || ''}`.trim() || info.email
      : `#${id}`;
  };
  const userImage = (id: number) =>
    userInfo.find((x: any) => x.id === id)?.profileImage;
  const userEmail = (id: number) =>
    userInfo.find((x: any) => x.id === id)?.email ?? '';

  /* ----------------------------- derive teams ----------------------------- */

  const mapUsers = (raw: any[]): NonNullable<SlotUser>[] =>
    (raw || [])
      .map((u: any) => {
        const uid = u.userId ?? u.user?.id ?? u.id;
        return uid > 0
          ? {
              id: uid,
              name: userName(uid),
              image: userImage(uid),
              rosterSlot: u.rosterSlot ?? null,
            }
          : null;
      })
      .filter(Boolean) as NonNullable<SlotUser>[];

  const teams: TeamRow[] = useMemo(() => {
    const games: any[] = Array.isArray(tournamentData?.data)
      ? tournamentData.data
      : [];
    const map = new Map<number, TeamRow>();
    const consider = (match: any) => {
      (match.teams ?? []).forEach((team: any) => {
        if (team?.id && !map.has(team.id)) {
          map.set(team.id, {
            id: team.id,
            name: team.name,
            teamNumber: team.teamNumber,
            genderType: team.genderType ?? null,
            pairingLabel: team.pairingLabel ?? null,
            parentTeamId: team.parentTeamId ?? null,
            pool: match.pool ?? team.pool ?? null,
            users: mapUsers(team.userTeams ?? team.users),
          });
        }
      });
    };
    if (isRoundRobin) {
      const list =
        tournamentType === 'round_robin_single' ||
        tournamentType === 'round_robin_double'
          ? games.filter((g: any) => g.stage === 'group')
          : games;
      list.forEach(consider);
    } else if (isCalcutta) {
      games.forEach(consider);
    } else {
      const r1 = games.filter(
        (g: any) => g.bracket === 'winners' && g.round === 1,
      );
      (r1.length ? r1 : games.filter((g: any) => g.round === 1)).forEach(
        consider,
      );
    }
    return Array.from(map.values()).sort((a, b) => a.id - b.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournamentData?.data, userInfo, tournamentType]);

  const calcuttaGroups = useMemo(() => {
    if (!isCalcutta) return null;
    const nameLookup = new Map<number, string>(
      parentTeams.map((p: any) => [p.id, p.name]),
    );
    const byParent = new Map<
      number,
      {parentId: number; parentName: string; subTeams: TeamRow[]}
    >();
    for (const st of teams) {
      const pid = st.parentTeamId;
      if (pid == null) continue;
      if (!byParent.has(pid))
        byParent.set(pid, {
          parentId: pid,
          parentName: nameLookup.get(pid) ?? `Team ${pid}`,
          subTeams: [],
        });
      byParent.get(pid)!.subTeams.push(st);
    }
    return Array.from(byParent.values())
      .sort((a, b) => a.parentId - b.parentId)
      .map(g => ({
        ...g,
        subTeams: g.subTeams.sort((a, b) =>
          (a.name || '').localeCompare(b.name || ''),
        ),
      }));
  }, [isCalcutta, teams, parentTeams]);

  // enrolled players available for assignment
  const enrolled: number[] = (event?.userEvents ?? []).map(
    (ue: any) => ue.userId,
  );

  /* ----------------------------- calcutta roster ----------------------------- */

  const committedTeamCount =
    event?.tournamentTeamCount || parseInt(teamCount || '0', 10) || 1;
  const calcTeamSize =
    committedTeamCount > 0 && parseInt(capacity || '0', 10) > 0
      ? Math.floor(parseInt(capacity, 10) / committedTeamCount)
      : 4;
  const slotCount = Math.max(
    genderCode === 'A' ? Math.floor(calcTeamSize / 2) : calcTeamSize,
    1,
  );

  // explicit slot assignments: "parentId-gender-userId" -> slotIndex
  const [rosterSlotMap, setRosterSlotMap] = useState<Record<string, number>>(
    {},
  );

  // seed rosterSlotMap from server data (stored rosterSlot + pairingLabel tokens)
  React.useEffect(() => {
    if (!calcuttaGroups) return;
    const derived: Record<string, number> = {};
    for (const group of calcuttaGroups) {
      for (const st of group.subTeams) {
        if (!st.pairingLabel) continue;
        const mTokens = st.pairingLabel.match(/M\d+/g) ?? [];
        const fTokens = st.pairingLabel.match(/F\d+/g) ?? [];
        const gt = (st.genderType ?? '').toLowerCase();
        for (const u of st.users) {
          if (u.rosterSlot == null) continue;
          let g = getUserGender(u.id) as 'M' | 'F' | '';
          if (g !== 'M' && g !== 'F') {
            if (gt === 'men') g = 'M';
            else if (gt === 'women') g = 'F';
            else {
              const mM = mTokens.find(
                (t: string) => parseInt(t.slice(1), 10) - 1 === u.rosterSlot,
              );
              const fM = fTokens.find(
                (t: string) => parseInt(t.slice(1), 10) - 1 === u.rosterSlot,
              );
              if (mM && !fM) g = 'M';
              else if (fM && !mM) g = 'F';
            }
          }
          if (g !== 'M' && g !== 'F') continue;
          const key = `${group.parentId}-${g}-${u.id}`;
          if (!(key in derived)) derived[key] = u.rosterSlot;
        }
      }
    }
    setRosterSlotMap(prev => ({...derived, ...prev}));
  }, [calcuttaGroups, getUserGender]);

  const getRoster = useCallback(
    (group: {parentId: number; subTeams: TeamRow[]}) => {
      const males: (NonNullable<SlotUser> | null)[] = new Array(slotCount).fill(
        null,
      );
      const females: (NonNullable<SlotUser> | null)[] = new Array(
        slotCount,
      ).fill(null);
      const seen = new Set<number>();
      for (const st of group.subTeams) {
        const tokens: string[] = (st.pairingLabel ?? '').match(/[MF]\d+/g) ?? [];
        for (const u of st.users) {
          if (seen.has(u.id)) continue;
          let g: 'M' | 'F' | '' = '';
          let slot = -1;
          if (rosterSlotMap[`${group.parentId}-M-${u.id}`] != null) {
            g = 'M';
            slot = rosterSlotMap[`${group.parentId}-M-${u.id}`];
          } else if (rosterSlotMap[`${group.parentId}-F-${u.id}`] != null) {
            g = 'F';
            slot = rosterSlotMap[`${group.parentId}-F-${u.id}`];
          } else if (u.rosterSlot != null && tokens.length > 0) {
            const ug = getUserGender(u.id);
            const token = tokens.find(
              t =>
                parseInt(t.slice(1), 10) - 1 === u.rosterSlot &&
                (!ug || t[0] === ug),
            );
            if (token) {
              g = token[0] as 'M' | 'F';
              slot = u.rosterSlot as number;
            }
          }
          if (g === '' || slot < 0 || slot >= slotCount) continue;
          seen.add(u.id);
          if (g === 'M') males[slot] = u;
          else females[slot] = u;
        }
      }
      return {males, females};
    },
    [rosterSlotMap, slotCount, getUserGender],
  );

  // roster slot picker: which parent + gender + slot is being filled
  const [rosterPick, setRosterPick] = useState<{
    group: {parentId: number; parentName: string; subTeams: TeamRow[]};
    gender: 'M' | 'F';
    slotIndex: number;
    existing: NonNullable<SlotUser> | null;
  } | null>(null);

  const assignRosterPlayer = async (userId: number) => {
    if (!rosterPick) return;
    const {group, gender, slotIndex, existing} = rosterPick;
    setRosterPick(null);
    const token = `${gender}${slotIndex + 1}`;
    const subsForSlot = group.subTeams.filter(st => {
      const tokens: string[] = (st.pairingLabel ?? '').match(/[MF]\d+/g) ?? [];
      return tokens.includes(token);
    });
    if (existing) {
      const oldSubs = group.subTeams.filter(st =>
        st.users.some(su => su.id === existing.id),
      );
      for (const sub of oldSubs) await delUserFromTeamAction(sub.id, existing.id);
      setRosterSlotMap(prev => {
        const next = {...prev};
        delete next[`${group.parentId}-${gender}-${existing.id}`];
        return next;
      });
    }
    setRosterSlotMap(prev => ({
      ...prev,
      [`${group.parentId}-${gender}-${userId}`]: slotIndex,
    }));
    const toAdd = subsForSlot.filter(
      st => !st.users.some(su => su.id === userId),
    );
    for (const sub of toAdd) await addUserToTeamAction(sub.id, userId, slotIndex);
    Toast.show({type: 'success', text2: t('player_assigned') || 'Player assigned'});
    onChanged();
  };

  const removeRosterPlayer = async (
    group: {parentId: number; subTeams: TeamRow[]},
    gender: 'M' | 'F',
    player: NonNullable<SlotUser>,
  ) => {
    const subs = group.subTeams.filter(st =>
      st.users.some(su => su.id === player.id),
    );
    for (const sub of subs) await delUserFromTeamAction(sub.id, player.id);
    setRosterSlotMap(prev => {
      const next = {...prev};
      delete next[`${group.parentId}-${gender}-${player.id}`];
      return next;
    });
    Toast.show({type: 'success', text2: t('player_removed') || 'Player removed'});
    onChanged();
  };

  // candidates for the roster picker (gender-filtered, excluding this team's roster)
  const rosterCandidates = useMemo(() => {
    if (!rosterPick) return [];
    const {group, gender, existing} = rosterPick;
    const inThisRoster = new Set<number>();
    group.subTeams.forEach(st =>
      st.users.forEach(u => {
        if (!existing || u.id !== existing.id) inThisRoster.add(u.id);
      }),
    );
    return enrolled.filter(id => {
      if (inThisRoster.has(id)) return false;
      if (genderCode === 'M' || genderCode === 'F') return true;
      return getUserGender(id) === gender;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rosterPick, enrolled, genderCode]);

  const assignedIds = useMemo(() => {
    const s = new Set<number>();
    teams.forEach(tm => tm.users.forEach(u => s.add(u.id)));
    return s;
  }, [teams]);

  /* ----------------------------- actions ----------------------------- */

  const persistCapacity = useCallback(async function persistCapacity(): Promise<boolean> {
    const num = parseInt(capacityRef.current, 10);
    if (!num || num <= 0 || num === savedCapacityRef.current) return true;
    if (savingCapacityRef.current) {
      await savingCapacityRef.current;
      return persistCapacity();
    }
    const request = (async () => {
      setSavingCap(true);
      try {
        const res = await editEventAction({
          clubId: clubIdRef.current || 0,
          eventId: eventIdRef.current,
          data: {capacity: num},
        });
        if (!res) {
          Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
          return false;
        }
        savedCapacityRef.current = num;
        onChangedRef.current();
        return true;
      } catch {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
        return false;
      } finally {
        savingCapacityRef.current = null;
        if (mountedRef.current) setSavingCap(false);
      }
    })();
    savingCapacityRef.current = request;
    return request;
  }, [t]);

  const persistCapacityRef = React.useRef(persistCapacity);
  persistCapacityRef.current = persistCapacity;

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      persistCapacityRef.current();
    };
  }, []);

  React.useEffect(() => {
    registerFlush?.(() => persistCapacityRef.current());
    return () => registerFlush?.(null);
  }, [registerFlush]);

  const doGenerate = async () => {
    // Rotate partner: no teams to size — only a round count, and the
    // "Generate Rounds" button auto-assigns pairings in one step.
    if (isRotate) {
      const rounds = parseInt(roundCount || '0', 10);
      if (!rounds || rounds <= 0) {
        Toast.show({
          type: 'error',
          text2: t('invalid_round_count') || 'Enter a valid number of rounds',
        });
        return;
      }
      setGenerating(true);
      try {
        await updateTournamentSettingsAction(eventId, {roundCount: rounds});
        await fillRoundRobinRotateTeamsAction(eventId, rounds);
        Toast.show({type: 'success', text2: t('bracket_generated') || 'Generated'});
        onChanged();
      } catch (e) {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      } finally {
        setGenerating(false);
      }
      return;
    }
    // Pools and elimination derive the team count from capacity / team size
    // (no manual "number of teams" input). Calcutta uses its own generate path
    // and rotate returns above, so doGenerate always derives here.
    const count = Math.floor(
      (parseInt(capacity || '0', 10) || event?.capacity || 0) / (teamSize || 1),
    );
    if (count <= 1) {
      Toast.show({
        type: 'error',
        text2: t('add_players_first') || 'Add players (set capacity) first',
      });
      return;
    }
    if (!(await persistCapacity())) return;
    setGenerating(true);
    try {
      const settings: any = {tournamentTeamCount: count};
      if (isPool) settings.poolCount = parseInt(poolCount || '1', 10);
      if (roundCount) settings.roundCount = parseInt(roundCount, 10);
      await updateTournamentSettingsAction(eventId, settings);
      // Only auto-fill for singles; team-based formats create empty teams
      // that admins assign manually.
      if (teamSize === 1) {
        await fillTournamentBracketAction(eventId, tournamentType);
      }
      Toast.show({type: 'success', text2: t('bracket_generated') || 'Generated'});
      onChanged();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setGenerating(false);
    }
  };

  // Calcutta generate: save pairings (saved or default-all) + fill — no modal.
  const generateCalcutta = async () => {
    const count = parseInt(teamCount || '0', 10);
    if (count <= 1) {
      Toast.show({type: 'error', text2: t('invalid_team_count') || 'Enter a valid team count'});
      return;
    }
    const capN = parseInt(capacity || '0', 10) || 0;
    const ts = count > 0 && capN > 0 ? Math.floor(capN / count) : 0;
    const perGender = genderCode === 'A' ? Math.floor(ts / 2) : ts;
    const allPairs = buildAllPairs(perGender, perGender, genderCode);
    const saved: string[] = event?.selectedPairings?.length
      ? event.selectedPairings
      : allPairs.map(p => p.label);
    const genderConfig = {Men: 0, Women: 0, Mixed: 0};
    const labels: string[] = [];
    allPairs.forEach(p => {
      if (saved.includes(p.label)) {
        genderConfig[p.gender]++;
        labels.push(p.label);
      }
    });
    const courtsPerRound =
      count > 0
        ? Math.max(1, Math.floor(capN / count / 2))
        : Math.max(1, Math.floor(capN / 4));
    if (!(await persistCapacity())) return;
    setGenerating(true);
    try {
      const settings: any = {
        tournamentTeamCount: count,
        genderConfig,
        selectedPairings: labels,
        courtsPerRound,
        pairingMode: event?.pairingMode || 'selected_pairs',
      };
      if (roundCount) settings.roundCount = parseInt(roundCount, 10);
      await updateTournamentSettingsAction(eventId, settings);
      Toast.show({type: 'success', text2: t('bracket_generated') || 'Generated'});
      onChanged();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setGenerating(false);
    }
  };

  const savePairings = async (
    genderConfig: any,
    selectedPairings: string[],
    courtsPerRound: number,
    pairingMode: string,
  ) => {
    setSavingPairings(true);
    const shouldGen = generateAfterSave.current;
    generateAfterSave.current = false;
    try {
      const settings: any = {
        tournamentTeamCount: parseInt(teamCount || '0', 10),
        genderConfig,
        selectedPairings,
        courtsPerRound,
        pairingMode,
      };
      if (roundCount) settings.roundCount = parseInt(roundCount, 10);
      await updateTournamentSettingsAction(eventId, settings);
      if (shouldGen) await fillTournamentBracketAction(eventId, tournamentType);
      Toast.show({type: 'success', text2: t('pairings_saved') || 'Pairings saved'});
      setShowPairings(false);
      onChanged();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setSavingPairings(false);
    }
  };

  const autoAssign = async () => {
    setAssigning(true);
    try {
      if (isRotate) await fillRoundRobinRotateTeamsAction(eventId);
      else await fillTournamentBracketAction(eventId, tournamentType);
      Toast.show({type: 'success', text2: t('players_assigned') || 'Players assigned'});
      onChanged();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setAssigning(false);
    }
  };

  const saveTeamName = async (teamId: number) => {
    const name = nameDraft.trim();
    setEditingId(null);
    if (!name) return;
    await updateLeagueTeamAction(teamId, {name});
    onChanged();
  };

  const removeUser = async (team: TeamRow, userId: number) => {
    if (isRotate) {
      Toast.show({type: 'info', text2: t('rotate_fill_only') || 'Use auto-assign for this format'});
      return;
    }
    await delUserFromTeamAction(team.id, userId);
    Toast.show({type: 'success', text2: t('player_removed') || 'Player removed'});
    onChanged();
  };

  const openPicker = (team: TeamRow, slotIndex: number) => {
    if (isRotate) {
      Toast.show({type: 'info', text2: t('rotate_fill_only') || 'Use auto-assign for this format'});
      return;
    }
    let requiredGender: 'M' | 'F' | null = null;
    const gt = (team.genderType ?? '').toLowerCase();
    if (isCalcutta && gt) {
      if (gt === 'men') requiredGender = 'M';
      else if (gt === 'women') requiredGender = 'F';
      else if (gt === 'mixed') {
        const others = team.users
          .filter((_, i) => i !== slotIndex)
          .map(u => getUserGender(u.id));
        if (others.includes('M') && !others.includes('F')) requiredGender = 'F';
        else if (others.includes('F') && !others.includes('M')) requiredGender = 'M';
      }
    }
    setPickTarget({team, slotIndex, requiredGender});
  };

  const assignUser = async (userId: number) => {
    if (!pickTarget) return;
    const {team, slotIndex} = pickTarget;
    setPickTarget(null);
    const existing = team.users[slotIndex];
    if (existing) await delUserFromTeamAction(team.id, existing.id);
    await addUserToTeamAction(team.id, userId);
    Toast.show({type: 'success', text2: t('player_assigned') || 'Player assigned'});
    onChanged();
  };

  const pickerCandidates = useMemo(() => {
    if (!pickTarget) return [];
    return enrolled
      .filter(id => !assignedIds.has(id))
      .filter(id =>
        pickTarget.requiredGender
          ? getUserGender(id) === pickTarget.requiredGender
          : true,
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickTarget, enrolled, assignedIds]);

  /* ----------------------------- render helpers ----------------------------- */

  const generateLabel = isCalcutta
    ? t('generate_teams_pairings') || 'Generate Teams & Pairings'
    : isRotate
    ? t('generate_rounds') || 'Generate Rounds'
    : isPool
    ? t('generate_pools') || 'Generate Pools'
    : (tournamentType === 'single_elimination' ||
        tournamentType === 'double_elimination') &&
      teamSize === 1
    ? t('generate_bracket') || 'Generate Bracket'
    : t('generate_teams') || 'Generate Teams';

  const renderSlot = (team: TeamRow, idx: number) => {
    const u = team.users[idx];
    if (u) {
      return (
        <View key={idx} style={styles.slotFilled}>
          {u.image ? (
            <FastImage source={{uri: u.image}} style={styles.slotAvatar} />
          ) : (
            <ProfilePlaceholder width={normalize(26)} height={normalize(26)} />
          )}
          <Text style={styles.slotName} numberOfLines={1}>
            {u.name}
          </Text>
          <Pressable
            onPress={() => removeUser(team, u.id)}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            <CloseSvg width={normalize(14)} height={normalize(14)} />
          </Pressable>
        </View>
      );
    }
    return (
      <Pressable
        key={idx}
        style={styles.slotEmpty}
        onPress={() => openPicker(team, idx)}>
        <PlusSvg width={normalize(14)} height={normalize(14)} />
        <Text style={styles.slotEmptyTxt}>{t('add_player') || 'Add player'}</Text>
      </Pressable>
    );
  };

  const renderPairingsSummary = () => {
    const teamsN = parseInt(teamCount || '0', 10) || 1;
    const capN = parseInt(capacity || '0', 10) || 0;
    const ts = teamsN > 0 && capN > 0 ? Math.floor(capN / teamsN) : 0;
    const perGender = genderCode === 'A' ? Math.floor(ts / 2) : ts;
    const maxMen =
      (genderCode === 'M' || genderCode === 'A') && perGender > 1
        ? (perGender * (perGender - 1)) / 2
        : 0;
    const maxWomen =
      (genderCode === 'F' || genderCode === 'A') && perGender > 1
        ? (perGender * (perGender - 1)) / 2
        : 0;
    const maxMixed = genderCode === 'A' ? perGender * perGender : 0;
    const saved: string[] = event?.selectedPairings ?? [];
    const menCount = saved.filter(p => /^M\d+M\d+$/.test(p)).length;
    const womenCount = saved.filter(p => /^F\d+F\d+$/.test(p)).length;
    const mixedCount = saved.filter(p => /^M\d+F\d+$/.test(p)).length;

    const openPairings = () => {
      if (parseInt(teamCount || '0', 10) <= 0) {
        Toast.show({
          type: 'error',
          text2: t('enter_teams_first') || 'Please enter the number of teams first',
        });
        return;
      }
      generateAfterSave.current = false;
      setShowPairings(true);
    };

    const Badge = ({
      count,
      max,
      label,
      kind,
    }: {
      count: number;
      max: number;
      label: string;
      kind: 'Men' | 'Women' | 'Mixed';
    }) => {
      if (max <= 0) return null;
      const c = GENDER_COLORS[kind];
      return (
        <View style={styles.pairBadgeWrap}>
          <View
            style={[
              styles.pairBadge,
              {backgroundColor: c.bg, borderColor: c.text},
            ]}>
            <Text style={[styles.pairBadgeTxt, {color: c.text}]}>
              {count} of {max}
            </Text>
          </View>
          <Text style={styles.pairBadgeLabel}>{label}</Text>
        </View>
      );
    };

    return (
      <View style={styles.pairingsSummary}>
        <View style={styles.pairingsHeader}>
          <Text style={styles.pairingsHeadTxt}>{t('pairings') || 'Pairings'}:</Text>
          <Pressable onPress={openPairings} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            {saved.length > 0 ? (
              <EditSvg width={normalize(18)} height={normalize(18)} />
            ) : (
              <PlusSvg width={normalize(18)} height={normalize(18)} />
            )}
          </Pressable>
        </View>
        {saved.length > 0 ? (
          <View style={styles.pairBadges}>
            <Badge count={menCount} max={maxMen} label="Men" kind="Men" />
            <Badge count={womenCount} max={maxWomen} label="Women" kind="Women" />
            <Badge count={mixedCount} max={maxMixed} label="Mixed" kind="Mixed" />
          </View>
        ) : (
          <Text style={styles.pairingsNone}>{t('none') || 'None'}</Text>
        )}
      </View>
    );
  };

  const RosterSlot = ({
    group,
    gender,
    index,
    player,
  }: {
    group: any;
    gender: 'M' | 'F';
    index: number;
    player: NonNullable<SlotUser> | null;
  }) => {
    const c = gender === 'M' ? GENDER_COLORS.Men : GENDER_COLORS.Women;
    return (
      <View style={[styles.rosterSlot, {backgroundColor: c.bg}]}>
        {player?.image ? (
          <FastImage source={{uri: player.image}} style={styles.slotAvatar} />
        ) : (
          <ProfilePlaceholder width={normalize(26)} height={normalize(26)} />
        )}
        <Text
          style={[styles.slotName, !player && {color: myColors.neutral60}]}
          numberOfLines={1}>
          {player ? player.name : `${gender === 'M' ? 'Male' : 'Female'} ${index + 1}`}
        </Text>
        <Text style={styles.genderBadge}>{gender}</Text>
        {player ? (
          <View style={styles.slotActions}>
            <Pressable
              onPress={() => setRosterPick({group, gender, slotIndex: index, existing: player})}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <EditSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
            <Pressable
              onPress={() => removeRosterPlayer(group, gender, player)}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CloseSvg width={normalize(14)} height={normalize(14)} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setRosterPick({group, gender, slotIndex: index, existing: null})}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            <PlusSvg width={normalize(16)} height={normalize(16)} />
          </Pressable>
        )}
      </View>
    );
  };

  const renderCalcuttaGroup = (group: {
    parentId: number;
    parentName: string;
    subTeams: TeamRow[];
  }) => {
    const {males, females} = getRoster(group);
    const teamNumber = group.subTeams[0]?.teamNumber ?? group.parentId;
    const editing = editingId === group.parentId;

    const counters: Record<string, number> = {};
    const displayNames: Record<number, string> = {};
    for (const st of group.subTeams) {
      const g = st.genderType ?? '';
      if (g) {
        counters[g] = (counters[g] || 0) + 1;
        displayNames[st.id] = `${g} ${counters[g]}`;
      }
    }

    const parsePairing = (pl: string | null) => {
      if (!pl) return null;
      const mm = pl.match(/^M(\d+)M(\d+)$/);
      const ff = pl.match(/^F(\d+)F(\d+)$/);
      const mf = pl.match(/^M(\d+)F(\d+)$/);
      if (mm) return [males[+mm[1] - 1] ?? null, males[+mm[2] - 1] ?? null];
      if (ff) return [females[+ff[1] - 1] ?? null, females[+ff[2] - 1] ?? null];
      if (mf) return [males[+mf[1] - 1] ?? null, females[+mf[2] - 1] ?? null];
      return null;
    };

    return (
      <View key={group.parentId} style={styles.parentGroup}>
        {/* header */}
        <View style={styles.calcHeader}>
          {editing ? (
            <View style={styles.nameEditRow}>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                style={styles.nameInput}
                autoFocus
              />
              <Pressable onPress={() => saveTeamName(group.parentId)}>
                <Text style={styles.okTxt}>✓</Text>
              </Pressable>
              <Pressable onPress={() => setEditingId(null)}>
                <Text style={styles.cancelXTxt}>✕</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.calcTitle} numberOfLines={1}>
                {group.parentName || `Team ${teamNumber}`}
              </Text>
              <Pressable
                onPress={() => {
                  setEditingId(group.parentId);
                  setNameDraft(group.parentName || '');
                }}
                hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                <EditSvg width={normalize(16)} height={normalize(16)} />
              </Pressable>
            </>
          )}
        </View>

        {/* roster */}
        <View style={styles.rosterBox}>
          <Text style={styles.rosterLabel}>{t('roster') || 'Roster'}</Text>
          {genderCode !== 'F' &&
            Array.from({length: slotCount}).map((_, i) => (
              <RosterSlot
                key={`M-${i}`}
                group={group}
                gender="M"
                index={i}
                player={males[i]}
              />
            ))}
          {genderCode !== 'M' &&
            Array.from({length: slotCount}).map((_, i) => (
              <RosterSlot
                key={`F-${i}`}
                group={group}
                gender="F"
                index={i}
                player={females[i]}
              />
            ))}
        </View>

        {/* pairings */}
        <Text style={styles.pairingsLabel}>{t('pairings') || 'Pairings'}</Text>
        <View style={{gap: normalize(8)}}>
          {group.subTeams.map(st => {
            const slots = parsePairing(st.pairingLabel ?? null);
            const tokens: string[] = (st.pairingLabel ?? '').match(/[MF]\d+/g) ?? [];
            return (
              <View key={st.id} style={styles.pairingCard}>
                <Text style={styles.pairingTitle}>
                  {displayNames[st.id] ?? st.name}
                </Text>
                {[0, 1].map(pi => {
                  const p = slots?.[pi] ?? null;
                  const g = tokens[pi]?.startsWith('M') ? 'M' : 'F';
                  const c = g === 'M' ? GENDER_COLORS.Men : GENDER_COLORS.Women;
                  return (
                    <View
                      key={pi}
                      style={[styles.pairingRow, {backgroundColor: c.bg}]}>
                      {p?.image ? (
                        <FastImage source={{uri: p.image}} style={styles.pairAvatar} />
                      ) : (
                        <ProfilePlaceholder width={normalize(22)} height={normalize(22)} />
                      )}
                      <Text
                        style={[styles.pairName, !p && {color: myColors.neutral60}]}
                        numberOfLines={1}>
                        {p ? p.name : t('empty_spot') || 'Empty Spot'}
                      </Text>
                      <Text style={styles.genderBadge}>{g}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const TeamCard = ({team, slots}: {team: TeamRow; slots: number}) => (
    <View style={styles.teamCard}>
      <View style={styles.teamHeader}>
        {editingId === team.id ? (
          <View style={styles.nameEditRow}>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              style={styles.nameInput}
              autoFocus
            />
            <Pressable onPress={() => saveTeamName(team.id)}>
              <Text style={styles.okTxt}>✓</Text>
            </Pressable>
            <Pressable onPress={() => setEditingId(null)}>
              <Text style={styles.cancelXTxt}>✕</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.teamName} numberOfLines={1}>
              {team.name || `Team ${team.teamNumber ?? team.id}`}
              {team.genderType ? (
                <Text style={styles.genderTag}> · {team.genderType}</Text>
              ) : null}
            </Text>
            <Pressable
              onPress={() => {
                setEditingId(team.id);
                setNameDraft(team.name || '');
              }}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <EditSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
          </>
        )}
      </View>
      <View style={styles.slots}>
        {Array.from({length: slots}).map((_, i) => renderSlot(team, i))}
      </View>
    </View>
  );

  const poolLabel = (pi: number) => `${t('pool') || 'Pool'} ${String.fromCharCode(65 + pi)}`;

  // Read-only slot for the pre-generation preview (enrolled player or empty).
  const renderPreviewSlot = (id: number | null, key: string) =>
    id != null ? (
      <View key={key} style={styles.slotFilled}>
        {userImage(id) ? (
          <FastImage source={{uri: userImage(id)}} style={styles.slotAvatar} />
        ) : (
          <ProfilePlaceholder width={normalize(26)} height={normalize(26)} />
        )}
        <Text style={styles.slotName} numberOfLines={1}>
          {userName(id)}
        </Text>
      </View>
    ) : (
      <View key={key} style={styles.slotEmpty}>
        <PlusSvg width={normalize(14)} height={normalize(14)} />
        <Text style={styles.slotEmptyTxt}>{t('empty_slot') || 'Empty Slot'}</Text>
      </View>
    );

  const PoolCard = ({
    label,
    children,
  }: {
    label: string;
    children: React.ReactNode;
  }) => (
    <View style={styles.poolCard}>
      <View style={styles.poolHeadRow}>
        <Text style={styles.poolHeadCell}>{label}</Text>
        <Text style={[styles.poolHeadCell, {flex: 1}]}>
          {t('players') || 'Players'}
        </Text>
      </View>
      {children}
    </View>
  );

  // Round-robin pools: real teams once generated, capacity-driven preview before.
  const renderPools = () => {
    const poolCountNum = parseInt(poolCount || '1', 10) || 1;
    const capNum = parseInt(capacity || '0', 10) || event?.capacity || 0;

    if (teams.length > 0) {
      const teamsPerPool = Math.max(1, Math.ceil(teams.length / poolCountNum));
      const byPool = new Map<number, TeamRow[]>();
      teams.forEach((tm, idx) => {
        const pn = tm.pool ?? Math.floor(idx / teamsPerPool) + 1;
        if (!byPool.has(pn)) byPool.set(pn, []);
        byPool.get(pn)!.push(tm);
      });
      const sorted = Array.from(byPool.entries()).sort((a, b) => a[0] - b[0]);
      return sorted.map(([, tms], pi) => (
        <PoolCard key={`pool-${pi}`} label={poolLabel(pi)}>
          {tms.map((tm, ui) => (
            <View key={tm.id} style={styles.poolUnitRow}>
              {teamSize === 1 ? (
                <Text style={styles.poolUnitLabel} numberOfLines={1}>
                  {`${t('player') || 'Player'} ${ui + 1}`}
                </Text>
              ) : editingId === tm.id ? (
                <View style={styles.poolNameEdit}>
                  <TextInput
                    value={nameDraft}
                    onChangeText={setNameDraft}
                    style={styles.poolNameInput}
                    autoFocus
                  />
                  <Pressable onPress={() => saveTeamName(tm.id)}>
                    <Text style={styles.okTxt}>✓</Text>
                  </Pressable>
                  <Pressable onPress={() => setEditingId(null)}>
                    <Text style={styles.cancelXTxt}>✕</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  style={styles.poolNameWrap}
                  onPress={() => {
                    setEditingId(tm.id);
                    setNameDraft(tm.name || '');
                  }}>
                  <Text style={styles.poolNameText} numberOfLines={1}>
                    {tm.name || `${t('teams') || 'Team'} ${ui + 1}`}
                  </Text>
                  <EditSvg width={normalize(14)} height={normalize(14)} />
                </Pressable>
              )}
              <View style={styles.poolSlots}>
                {Array.from({length: teamSize}).map((_, i) =>
                  renderSlot(tm, i),
                )}
              </View>
            </View>
          ))}
        </PoolCard>
      ));
    }

    if (poolCountNum > 0 && capNum > 0) {
      const basePerPool = Math.floor(capNum / poolCountNum);
      const remainder = capNum % poolCountNum;
      let cursor = 0;
      return (
        <>
          <Text style={styles.poolPreviewHint}>
            {(t('pools_preview') ||
              'Preview of {pools} pool(s) with {added}/{total} players. Generate pools to confirm.')
              .replace('{pools}', String(poolCountNum))
              .replace('{added}', String(enrolled.length))
              .replace('{total}', String(capNum))}
          </Text>
          {Array.from({length: poolCountNum}).map((_, pi) => {
            const playersInPool = basePerPool + (pi < remainder ? 1 : 0);
            const unitsInPool = Math.max(1, Math.ceil(playersInPool / teamSize));
            let remaining = playersInPool;
            return (
              <PoolCard key={`ppool-${pi}`} label={poolLabel(pi)}>
                {Array.from({length: unitsInPool}).map((__, ui) => {
                  const slotsInUnit = Math.min(teamSize, remaining);
                  remaining -= slotsInUnit;
                  return (
                    <View key={`unit-${ui}`} style={styles.poolUnitRow}>
                      <Text style={styles.poolUnitLabel} numberOfLines={1}>
                        {teamSize === 1
                          ? `${t('player') || 'Player'} ${ui + 1}`
                          : `${t('teams') || 'Team'} ${ui + 1}`}
                      </Text>
                      <View style={styles.poolSlots}>
                        {Array.from({length: Math.max(slotsInUnit, 1)}).map(
                          (___, si) => {
                            const id =
                              si < slotsInUnit ? enrolled[cursor] ?? null : null;
                            if (si < slotsInUnit) cursor += 1;
                            return renderPreviewSlot(id, `pslot-${pi}-${ui}-${si}`);
                          },
                        )}
                      </View>
                    </View>
                  );
                })}
              </PoolCard>
            );
          })}
        </>
      );
    }

    return (
      <Text style={styles.empty}>
        {t('no_teams_yet') || 'No teams yet. Generate to create teams.'}
      </Text>
    );
  };

  // Singles elimination: flat player table; placeholder rows when none enrolled.
  const renderSinglesPlayers = () => {
    const capNum = parseInt(capacity || '0', 10) || event?.capacity || 0;
    const hasPlayers = enrolled.length > 0;
    const rows = hasPlayers
      ? enrolled
      : capNum > 0
      ? Array.from({length: capNum}).map(() => null)
      : [];
    return (
      <View style={styles.playerTable}>
        <View style={styles.playerHeadRow}>
          <Text style={[styles.playerHeadCell, {width: normalize(28)}]}>#</Text>
          <Text style={[styles.playerHeadCell, {flex: 1}]}>
            {t('player') || 'Player'}
          </Text>
        </View>
        {rows.length ? (
          rows.map((id: number | null, index: number) => (
            <View key={id ?? `ph-${index}`} style={styles.playerRow}>
              <Text style={[styles.playerIdxCell, {width: normalize(28)}]}>
                {index + 1}
              </Text>
              <View style={styles.playerCellMain}>
                {id != null && userImage(id) ? (
                  <FastImage source={{uri: userImage(id)}} style={styles.slotAvatar} />
                ) : (
                  <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                )}
                <View style={{flex: 1, marginLeft: normalize(8)}}>
                  <Text
                    style={[
                      styles.playerName,
                      id == null && {color: myColors.neutral60},
                    ]}
                    numberOfLines={1}>
                    {id != null
                      ? userName(id)
                      : t('empty_slot') || 'Empty Slot'}
                  </Text>
                  {id != null && userEmail(id) ? (
                    <Text style={styles.playerEmail} numberOfLines={1}>
                      {userEmail(id)}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>
            {t('no_players_added_yet') || 'No players added yet'}
          </Text>
        )}
      </View>
    );
  };

  return (
    <View>
      {/* ── Players ── */}
      <Text style={styles.sectionTitle}>{t('players') || 'Players'}</Text>
      <View style={styles.playersCol}>
        <View>
          <Text style={styles.label}>{t('number_of_players') || 'Players'}</Text>
          <TextInput
            value={capacity}
            onChangeText={v => {
              if (/^\d*$/.test(v)) setCapacity(v);
            }}
            onBlur={persistCapacity}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={myColors.neutral60}
            style={styles.input}
          />
        </View>
        <Pressable style={styles.playersBox} onPress={onManagePlayers}>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeTxt}>{enrolled.length}</Text>
          </View>
          <Text style={styles.playersLabel}>{t('players') || 'Players'}:</Text>
          <View style={styles.avatarStack}>
            {enrolled.slice(0, 5).map((id, i) => (
              <View key={id} style={[styles.stackAvatar, {marginLeft: i ? -normalize(10) : 0}]}>
                {userImage(id) ? (
                  <FastImage source={{uri: userImage(id)}} style={styles.stackImg} />
                ) : (
                  <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                )}
              </View>
            ))}
            {enrolled.length > 5 ? (
              <Text style={styles.plusMore}>+{enrolled.length - 5}</Text>
            ) : null}
          </View>
          <View style={{flex: 1}} />
          {enrolled.length > 0 ? (
            <EditSvg width={normalize(18)} height={normalize(18)} />
          ) : (
            <PlusSvg width={normalize(18)} height={normalize(18)} />
          )}
        </Pressable>
      </View>

      {/* ── Teams ── */}
      <Text style={[styles.sectionTitle, {marginTop: normalize(8)}]}>
        {isRotate
          ? t('pairings') || 'Pairings'
          : teamSize === 1
          ? t('players') || 'Players'
          : t('teams') || 'Teams'}
      </Text>

      <View style={styles.configRow}>
        {!isRotate && !isPool && !isElim ? (
          <View style={{flex: 1}}>
            <Text style={styles.label}>{t('number_of_teams') || 'Number of Teams'}</Text>
            <TextInput
              value={teamCount}
              onChangeText={v => {
                if (/^\d*$/.test(v)) setTeamCount(v);
              }}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={myColors.neutral60}
              style={styles.input}
            />
          </View>
        ) : null}
        {isPool ? (
          <View style={{flex: 1}}>
            <Text style={styles.label}>{t('number_of_pools') || 'Number of Pools'}</Text>
            <TextInput
              value={poolCount}
              onChangeText={v => {
                if (/^\d*$/.test(v)) setPoolCount(v);
              }}
              keyboardType="number-pad"
              placeholder="1"
              placeholderTextColor={myColors.neutral60}
              style={styles.input}
            />
          </View>
        ) : null}
        {isCalcutta || isRotate ? (
          <View style={{flex: 1}}>
            <Text style={styles.label}>{t('number_of_rounds') || 'Rounds'}</Text>
            <TextInput
              value={roundCount}
              onChangeText={v => {
                if (/^\d*$/.test(v)) setRoundCount(v);
              }}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={myColors.neutral60}
              style={styles.input}
            />
          </View>
        ) : null}
      </View>

      {isCalcutta ? renderPairingsSummary() : null}

      <Button
        title={generateLabel}
        isLoading={generating}
        disabled={generating}
        onPress={() => {
          if (isCalcutta) generateCalcutta();
          else doGenerate();
        }}
      />

      {(isCalcutta && !!event?.tournamentTeamCount) ||
      ((isPool || isElim) && teamSize === 2 && teams.length > 0) ? (
        <Pressable
          style={[styles.outlineBtn, assigning && {opacity: 0.6}]}
          disabled={assigning}
          onPress={autoAssign}>
          <Text style={styles.outlineBtnTxt}>
            {assigning
              ? t('please_wait') || 'Please wait…'
              : isCalcutta
              ? t('auto_assign') || 'Auto-assign players'
              : t('fill_all_teams') || 'Fill All Teams'}
          </Text>
        </Pressable>
      ) : null}

      {/* ── Team list ── */}
      <View style={{marginTop: normalize(16)}}>
        {isRotate ? (
          <View style={styles.playerTable}>
            <View style={styles.playerHeadRow}>
              <Text style={[styles.playerHeadCell, {width: normalize(28)}]}>#</Text>
              <Text style={[styles.playerHeadCell, {flex: 1}]}>
                {t('player') || 'Player'}
              </Text>
            </View>
            {enrolled.length ? (
              enrolled.map((id, index) => (
                <View key={id} style={styles.playerRow}>
                  <Text style={[styles.playerIdxCell, {width: normalize(28)}]}>
                    {index + 1}
                  </Text>
                  <View style={styles.playerCellMain}>
                    {userImage(id) ? (
                      <FastImage source={{uri: userImage(id)}} style={styles.slotAvatar} />
                    ) : (
                      <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                    )}
                    <View style={{flex: 1, marginLeft: normalize(8)}}>
                      <Text style={styles.playerName} numberOfLines={1}>
                        {userName(id)}
                      </Text>
                      {userEmail(id) ? (
                        <Text style={styles.playerEmail} numberOfLines={1}>
                          {userEmail(id)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.empty}>
                {t('no_players_added_yet') || 'No players added yet'}
              </Text>
            )}
          </View>
        ) : isCalcutta && calcuttaGroups ? (
          calcuttaGroups.length ? (
            calcuttaGroups.map(renderCalcuttaGroup)
          ) : (
            <Text style={styles.empty}>
              {t('no_teams_yet') || 'No teams yet. Generate to create teams.'}
            </Text>
          )
        ) : isPool ? (
          renderPools()
        ) : isSinglesElim ? (
          renderSinglesPlayers()
        ) : teams.length ? (
          teams.map(tm => <TeamCard key={tm.id} team={tm} slots={teamSize} />)
        ) : (
          <Text style={styles.empty}>
            {t('no_teams_yet') || 'No teams yet. Generate to create teams.'}
          </Text>
        )}
      </View>

      {/* Pairings modal */}
      {isCalcutta && (
        <CalcuttaPairingsModal
          visible={showPairings}
          onClose={() => {
            generateAfterSave.current = false;
            setShowPairings(false);
          }}
          numberOfTeams={parseInt(teamCount || '0', 10) || 0}
          capacity={parseInt(capacity || '0', 10) || 0}
          genderCode={genderCode}
          initialSelectedPairings={event?.selectedPairings}
          initialPairingMode={event?.pairingMode}
          isSaving={savingPairings}
          onSave={savePairings}
        />
      )}

      {/* Roster player picker */}
      <Modal
        visible={!!rosterPick}
        transparent
        animationType="fade"
        onRequestClose={() => setRosterPick(null)}>
        <Pressable style={styles.pickerBackdrop} onPress={() => setRosterPick(null)} />
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>
              {rosterPick?.existing
                ? t('replace_player') || 'Replace player'
                : t('add_player') || 'Add player'}
              {rosterPick ? ` (${rosterPick.gender})` : ''}
            </Text>
            <Pressable onPress={() => setRosterPick(null)}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView style={{maxHeight: normalize(360)}}>
            {rosterCandidates.length === 0 ? (
              <Text style={styles.empty}>
                {t('no_available_players') || 'No available players'}
              </Text>
            ) : (
              rosterCandidates.map(id => (
                <Pressable
                  key={id}
                  style={styles.pickerRow}
                  onPress={() => assignRosterPlayer(id)}>
                  {userImage(id) ? (
                    <FastImage source={{uri: userImage(id)}} style={styles.slotAvatar} />
                  ) : (
                    <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                  )}
                  <Text style={styles.pickerName}>{userName(id)}</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Slot user picker */}
      <Modal
        visible={!!pickTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setPickTarget(null)}>
        <Pressable style={styles.pickerBackdrop} onPress={() => setPickTarget(null)} />
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>
              {t('select_player') || 'Select player'}
              {pickTarget?.requiredGender
                ? ` (${pickTarget.requiredGender})`
                : ''}
            </Text>
            <Pressable onPress={() => setPickTarget(null)}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView style={{maxHeight: normalize(360)}}>
            {pickerCandidates.length === 0 ? (
              <Text style={styles.empty}>
                {t('no_available_players') || 'No available players'}
              </Text>
            ) : (
              pickerCandidates.map(id => (
                <Pressable
                  key={id}
                  style={styles.pickerRow}
                  onPress={() => assignUser(id)}>
                  {userImage(id) ? (
                    <FastImage source={{uri: userImage(id)}} style={styles.slotAvatar} />
                  ) : (
                    <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                  )}
                  <Text style={styles.pickerName}>{userName(id)}</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
    marginBottom: normalize(12),
  },
  label: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(6),
  },
  input: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  playersCol: {
    gap: normalize(12),
    marginBottom: normalize(20),
  },
  playersBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(44),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  countBadge: {
    minWidth: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    paddingHorizontal: normalize(6),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  playersLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  avatarStack: {flexDirection: 'row', alignItems: 'center'},
  stackAvatar: {
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: normalize(16),
  },
  stackImg: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  plusMore: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
    marginLeft: normalize(6),
  },
  configRow: {flexDirection: 'row', gap: normalize(12), marginBottom: normalize(14)},
  pairingsSummary: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginBottom: normalize(14),
    gap: normalize(10),
  },
  pairingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pairingsHeadTxt: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  pairBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(8),
  },
  pairBadgeWrap: {flexDirection: 'row', alignItems: 'center', gap: normalize(4)},
  pairBadge: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(3),
    borderRadius: normalize(4),
    borderWidth: 1,
  },
  pairBadgeTxt: {fontFamily: font[600], fontSize: normalize(11)},
  pairBadgeLabel: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  pairingsNone: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  outlineBtn: {
    marginTop: normalize(10),
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  parentGroup: {marginBottom: normalize(18)},
  parentName: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  calcHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(12),
    marginBottom: normalize(12),
  },
  calcTitle: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  rosterBox: {
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#EDEDFF',
    borderRadius: normalize(8),
    padding: normalize(10),
    gap: normalize(8),
    marginBottom: normalize(14),
  },
  rosterLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(2),
  },
  rosterSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    borderRadius: normalize(6),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  genderBadge: {
    fontFamily: font[700],
    fontSize: normalize(10),
    color: myColors.neutral40,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.neutral95,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    borderRadius: normalize(4),
    overflow: 'hidden',
  },
  slotActions: {flexDirection: 'row', alignItems: 'center', gap: normalize(8)},
  pairingsLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  pairingCard: {
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#EDEDFF',
    borderRadius: normalize(6),
    overflow: 'hidden',
  },
  pairingTitle: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral40,
    padding: normalize(10),
  },
  pairingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  pairAvatar: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(11),
  },
  pairName: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  teamCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(10),
    padding: normalize(12),
    marginBottom: normalize(10),
  },
  teamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(10),
  },
  teamName: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  genderTag: {fontFamily: font[500], color: myColors.neutral60},
  nameEditRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(10), flex: 1},
  nameInput: {
    flex: 1,
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  okTxt: {color: '#16a34a', fontFamily: font[700], fontSize: normalize(16)},
  cancelXTxt: {color: '#dc2626', fontFamily: font[700], fontSize: normalize(16)},
  slots: {gap: normalize(8)},
  slotFilled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  slotAvatar: {
    width: normalize(26),
    height: normalize(26),
    borderRadius: normalize(13),
  },
  slotName: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  slotEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: myColors.neutral80 ?? myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(10),
  },
  slotEmptyTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  empty: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    paddingVertical: normalize(12),
    textAlign: 'center',
  },
  playerTable: {
    backgroundColor: '#FFFFFF',
    borderRadius: normalize(8),
    overflow: 'hidden',
  },
  playerHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: myColors.neutral99 ?? '#F7F7FA',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
  },
  playerHeadCell: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral60,
    textTransform: 'uppercase',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95 ?? '#EDEDF0',
  },
  playerIdxCell: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  playerCellMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerName: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  playerEmail: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  poolCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: normalize(8),
    overflow: 'hidden',
    marginBottom: normalize(12),
  },
  poolHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: myColors.neutral99 ?? '#F7F7FA',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
    gap: normalize(12),
  },
  poolHeadCell: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral60,
    textTransform: 'uppercase',
  },
  poolUnitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95 ?? '#EDEDF0',
    gap: normalize(12),
  },
  poolUnitLabel: {
    width: normalize(78),
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  poolNameWrap: {
    width: normalize(92),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  poolNameText: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  poolNameEdit: {
    width: normalize(110),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  poolNameInput: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
    borderWidth: 1,
    borderColor: myColors.neutral90 ?? '#E5E5EA',
    borderRadius: normalize(6),
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
  },
  poolSlots: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  poolPreviewHint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginBottom: normalize(10),
    lineHeight: normalize(17),
  },
  pickerBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000070',
  },
  pickerSheet: {
    position: 'absolute',
    left: normalize(16),
    right: normalize(16),
    top: '20%',
    backgroundColor: '#fff',
    borderRadius: normalize(12),
    overflow: 'hidden',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: normalize(14),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  pickerTitle: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  pickerName: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
});
