import {getMyReservationsAction, getReservationAction} from '../../services/V1/actions';

type BookingsPageParams = {
  adminPath: boolean;
  clubId: number;
  courtId?: number | null;
  date?: string | null;
  page: number;
  limit: number;
  past: boolean;
  signal?: AbortSignal;
};

/** Admins (ManageReservation) load every facility reservation like the web Courts tab; members and instructors load only their own. */
export const fetchBookingsPage = ({
  adminPath,
  clubId,
  courtId,
  date,
  page,
  limit,
  past,
  signal,
}: BookingsPageParams) =>
  adminPath
    ? getReservationAction({
        clubId,
        courtId: courtId ?? undefined,
        timestamp: date ?? undefined,
        page,
        limit,
        signal,
        beforeToday: past,
      })
    : getMyReservationsAction({
        facilityId: clubId,
        courtId: courtId ? String(courtId) : undefined,
        date: date ?? undefined,
        page,
        limit,
        past,
        signal,
      });
