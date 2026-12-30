import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import { useAppSelector } from '../../../redux/hooks';
import {
  getInstructorRankingAction,
  updateInstructorRankingAction,
  upsertFacilityCoachAction,
} from '../../../services/V1/actions';

export type CoachSportEntry = {
  sportId: number;
  levelFrom?: number;
  levelTo?: number;
  rank?: number | null;
  priceTiers?: any[];
};

export type InstructorCoach = {
  userId: number;
  _id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  profileImage?: string;
  aboutme?: string;
  hourlyRate?: number;
  status: number;
  sports: CoachSportEntry[];
};

export const ALL_INSTRUCTORS = 'all';

export function useInstructorRankings() {
  const { t } = useTranslation();
  const facilityId = useAppSelector(state => state.clubReducer.clubInfo?.id);
  const allSports = useAppSelector(state => state.clubReducer.sports) ?? [];
  const allLevels = useAppSelector(state => state.clubReducer.sportsLevel) ?? [];

  const [loading, setLoading] = useState(true);
  const [coaches, setCoaches] = useState<InstructorCoach[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>(ALL_INSTRUCTORS);
  const [savingRank, setSavingRank] = useState(false);

  const fetchCoaches = useCallback(async () => {
    if (!facilityId) return;
    setLoading(true);
    const res = await getInstructorRankingAction(facilityId);
    const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    setCoaches(list);
    setLoading(false);
  }, [facilityId]);

  useFocusEffect(
    useCallback(() => {
      fetchCoaches();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [facilityId]),
  );

  const sportName = useCallback(
    (sportId: number) =>
      allSports.find((s: any) => Number(s.id) === Number(sportId))?.name ?? 'Sport',
    [allSports],
  );

  const levelName = useCallback(
    (id?: number) =>
      allLevels.find((l: any) => Number(l.id) === Number(id))?.name ?? '',
    [allLevels],
  );

  // cardText is the color meant to sit on a light card background (this row),
  // unlike chipActiveTextColor which is for text on a filled/colored chip and
  // can be white — invisible here.
  const sportColor = useCallback(
    (sportId: number) =>
      allSports.find((s: any) => Number(s.id) === Number(sportId))?.cardText || undefined,
    [allSports],
  );

  const sportEntryLabel = useCallback(
    (entry: CoachSportEntry) => {
      const name = sportName(entry.sportId);
      const from = levelName(entry.levelFrom);
      const to = levelName(entry.levelTo);
      const lvl = from && to ? (from === to ? from : `${from} - ${to}`) : from || to;
      return lvl ? `${name} - ${lvl}` : name;
    },
    [sportName, levelName],
  );

  const tabs = useMemo(() => {
    const sportIds = Array.from(
      new Set(coaches.flatMap(c => (c.sports ?? []).map(s => Number(s.sportId)))),
    );
    const countFor = (id: number) =>
      coaches.filter(c => (c.sports ?? []).some(s => Number(s.sportId) === id)).length;

    return [
      { id: ALL_INSTRUCTORS, label: 'All Instructors', count: coaches.length },
      ...sportIds.map(id => ({ id: String(id), label: sportName(id), count: countFor(id) })),
    ];
  }, [coaches, sportName]);

  const isSportView = selectedSport !== ALL_INSTRUCTORS;
  const sportIdNum = Number(selectedSport);

  const visibleCoaches = useMemo(() => {
    if (!isSportView) return coaches;
    const filtered = coaches.filter(c =>
      (c.sports ?? []).some(s => Number(s.sportId) === sportIdNum),
    );
    return [...filtered].sort((a, b) => {
      const ra = a.sports.find(s => Number(s.sportId) === sportIdNum)?.rank;
      const rb = b.sports.find(s => Number(s.sportId) === sportIdNum)?.rank;
      const va = ra == null ? Number.MAX_SAFE_INTEGER : Number(ra);
      const vb = rb == null ? Number.MAX_SAFE_INTEGER : Number(rb);
      return va - vb;
    });
  }, [coaches, isSportView, sportIdNum]);

  const toggleActive = useCallback(
    async (coach: InstructorCoach) => {
      const nextStatus = coach.status === 1 ? 0 : 1;
      const previous = coaches;
      setCoaches(prev =>
        prev.map(c => (c.userId === coach.userId ? { ...c, status: nextStatus } : c)),
      );

      const res = await upsertFacilityCoachAction({
        _id: coach._id,
        facilityId,
        userId: coach.userId,
        aboutme: coach.aboutme,
        hourlyRate: coach.hourlyRate,
        // Forwarded verbatim (not remapped/defaulted) — this is a status-only change,
        // and the ranking listing's sport entries may carry fields (e.g. priceTiers)
        // this hook doesn't model; defaulting them here would wipe real data on save.
        sports: (coach.sports ?? []) as any,
        status: nextStatus,
      });

      if (!res) {
        setCoaches(previous);
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    },
    [coaches, facilityId, t],
  );

  const moveRank = useCallback(
    async (userId: number, direction: -1 | 1) => {
      if (!isSportView || !facilityId) return;
      const list = visibleCoaches;
      const index = list.findIndex(c => c.userId === userId);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= list.length) return;

      const reordered = [...list];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(target, 0, moved);

      const previous = coaches;
      const orderMap = new Map(reordered.map((c, i) => [c.userId, i]));
      setCoaches(prev =>
        prev.map(c => {
          if (!orderMap.has(c.userId)) return c;
          const rank = orderMap.get(c.userId);
          return {
            ...c,
            sports: c.sports.map(s =>
              Number(s.sportId) === sportIdNum ? { ...s, rank } : s,
            ),
          };
        }),
      );

      setSavingRank(true);
      const order = reordered.map(c => Number(c.userId));
      const res = await updateInstructorRankingAction(facilityId, sportIdNum, order);
      setSavingRank(false);

      if (!res) {
        setCoaches(previous);
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    },
    [coaches, visibleCoaches, isSportView, sportIdNum, facilityId, t],
  );

  return {
    loading,
    tabs,
    selectedSport,
    setSelectedSport,
    isSportView,
    visibleCoaches,
    sportEntryLabel,
    sportColor,
    toggleActive,
    moveRank,
    savingRank,
  };
}
