import {
  cancelReservationAction,
  getReservationByGameIdAction,
  getResourcesCourtsAction,
} from '../../services/V1/actions';
import {isTempUser} from '../../utils/tournamentUtils';
import {mergeAvailabilityWindows} from '../../utils/functions';

/**
 * Cancel the active reservation linked to a game (admin "delete schedule").
 * The backend clears the game's denormalized court/time when its reservation is
 * cancelled, so the match reads as unscheduled after the next refetch.
 * Returns true on success.
 */
export async function deleteScheduleForMatch({
  match,
  clubId,
  onDone,
}: {
  match: any;
  clubId?: number;
  onDone?: () => void;
}): Promise<boolean> {
  if (!match?.id || !clubId) {
    return false;
  }
  const existing = await getReservationByGameIdAction(match.id);
  if (existing?.id) {
    await cancelReservationAction({clubId, id: existing.id});
  }
  onDone?.();
  return true;
}

/**
 * Open the full ReserveCourt booking flow to schedule a tournament match onto a
 * court — same pattern as ladder challenges. The created reservation carries the
 * gameId (challengeGameId); the backend denormalises the active reservation's
 * court/time onto the game row, and the schedule reads it back from there.
 */
export async function openReserveCourtForMatch({
  navigation,
  match,
  userInfo = [],
  clubId,
  onDone,
  allowedResourceIds,
}: {
  navigation: any;
  match: any;
  userInfo?: any[];
  clubId?: number;
  onDone?: () => void;
  allowedResourceIds?: Array<number | string>;
}) {
  if (!match?.id || !clubId) {
    return;
  }

 
  const [res, existing] = await Promise.all([
    getResourcesCourtsAction({clubId}),
    getReservationByGameIdAction(match.id),
  ]);
  const allowedIds = new Set((allowedResourceIds ?? []).map(Number));
  const data = (res?.data ?? (Array.isArray(res) ? res : []) ?? []).filter(
    (i: any) => i.status === 1 && (allowedIds.size === 0 || allowedIds.has(Number(i.id))),
  );
 
  const courtsDropdown: any[] = [
    {id: 0, label: 'All', value: 'All', availabilities: {}, prices: [], linked: []},
    ...data.map((court: any) => ({
      id: court.id,
      cost: court.cost,
      label: court.name,
      value: court.name,
      maxReservation: court.maxReservation,
      availabilities: mergeAvailabilityWindows(court.availabilities),
      prices: court.prices,
      linked: court.linked,
    })),
  ];

  if (existing?.id) {
    navigation.navigate('ReserveCourt', {
      courtsDropdown,
      item: existing,
      refetch: onDone ?? (() => {}),
    });
    return;
  }

  const toPlayers = (teamIndex: number) =>
    (match.teams?.[teamIndex]?.users ?? [])
      .map((u: any) => u.id ?? u.userId)
      .filter((id: any) => id != null && !isTempUser(id))
      .map((id: any) => ({userId: id}));

  const challengeTeams = [toPlayers(0), toPlayers(1)];

  // The backend denormalises the reservation's court/time onto the game (gated
  // on the reservation being active), so no editGame call is needed here.
  navigation.navigate('ReserveCourt', {
    courtsDropdown,
    refetch: onDone ?? (() => {}),
    challengeTeams,
    challengeUserInfos: userInfo,
    challengeGameId: match.id,
    onReserved: () => onDone?.(),
  });
}
