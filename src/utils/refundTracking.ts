import {getEventRefundsAction, getLeagueAction} from '../services/V1/actions';

/** Opens the event Refund Tracking screen only when the event has refund rows (free events produce none). */
export const openRefundTrackingIfAny = async (
  navigation: any,
  params: {eventId: number; eventName?: string},
) => {
  try {
    const res = await getEventRefundsAction(params.eventId);
    if (res && res.rows?.length > 0) {
      navigation?.navigate?.('ReservationRefundTracking', params);
    }
  } catch {
    navigation?.navigate?.('ReservationRefundTracking', params);
  }
};

export const hasPaidEntry = (event: any, userEvents: any[] = event?.userEvents ?? []) =>
  Number(event?.cost) > 0 ||
  Number(event?.entryFee) > 0 ||
  (Array.isArray(event?.priceTiers) && event.priceTiers.some((tier: any) => Number(tier?.price) > 0)) ||
  userEvents.some((ue: any) => Number(ue?.paidAmount) > 0);

const isRefundableEntry = (ue: any) => ue?.paidAmount == null || Number(ue.paidAmount) > 0;

/** False only when the roster is known to be unpaid; unknown or unfetched rosters count as paid so refund options stay visible. */
export const hasPaidParticipants = async (event: any, userEvents: any[] | null = []): Promise<boolean> => {
  if (Array.isArray(userEvents) && userEvents.some(isRefundableEntry)) return true;
  if (Number(event?.recurring) === 1) return true;
  const id = event?.id;
  if (id == null || String(id).startsWith('v_')) return true;
  try {
    const res: any = await getLeagueAction(Number(id));
    const ev = res?.data?.[0] ?? res?.data ?? res;
    if (!Array.isArray(ev?.userEvents)) return true;
    return ev.userEvents.some(isRefundableEntry);
  } catch {
    return true;
  }
};

export const getPaidParticipantIds =async (eventId: number): Promise<number[]> => {
  try {
    const res: any = await getLeagueAction(eventId);
    const ev = res?.data?.[0] ?? res?.data ?? res;
    return (ev?.userEvents ?? [])
      .filter((ue: any) => Number(ue?.paidAmount) > 0)
      .map((ue: any) => Number(ue.userId));
  } catch {
    return [];
  }
};

export const countMissedRefunds = (paidUserIds: number[], refunds?: {userId?: number}[]) => {
  const refunded = new Set((refunds ?? []).map(r => Number(r.userId)));
  return paidUserIds.filter(id => !refunded.has(id)).length;
};

export const getMemberPaidAmount = async (eventId: number, userId: number): Promise<number | null> => {
  try {
    const res: any = await getLeagueAction(eventId);
    const ev = res?.data?.[0] ?? res?.data ?? res;
    const userEvent = (ev?.userEvents ?? []).find((ue: any) => Number(ue?.userId) === Number(userId));
    if (!userEvent || userEvent.paidAmount === undefined) return null;
    return Number(userEvent.paidAmount) || 0;
  } catch {
    return null;
  }
};
