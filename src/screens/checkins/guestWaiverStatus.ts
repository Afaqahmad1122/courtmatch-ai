import { GuestType } from './guestUtils';

export type WaiverTrackedGuest = Pick<GuestType, 'id' | 'firstName' | 'waiverSigned' | 'waiverToken'> & {
  lastName?: string;
};

export type GuestWaiverSignedPayload = {
  waiverId?: number | string;
  facilityId?: number | string;
  guestName?: string;
  name?: string;
  token?: string;
};

export const GUEST_WAIVER_POLL_MS = 3000;

export const extractWaiverToken = (url?: string | null): string => {
  if (typeof url !== 'string') return '';
  const query = url.match(/[?&]token=([^&#]+)/);
  if (query) {
    try {
      return decodeURIComponent(query[1]);
    } catch {
      return query[1];
    }
  }
  return '';
};

const fullName = (guest: Pick<WaiverTrackedGuest, 'firstName' | 'lastName'>) =>
  `${guest.firstName ?? ''} ${guest.lastName ?? ''}`.trim().toLowerCase();

export const findSignedGuest = <T extends WaiverTrackedGuest>(
  guests: T[],
  payload: GuestWaiverSignedPayload,
  facilityId?: number | string,
  waiverId?: number | string,
): T | undefined => {
  if (!payload) return undefined;
  if (payload.facilityId != null && facilityId != null && String(payload.facilityId) !== String(facilityId)) {
    return undefined;
  }
  if (payload.waiverId != null && waiverId != null && String(payload.waiverId) !== String(waiverId)) {
    return undefined;
  }
  const pending = guests.filter(g => !g.waiverSigned);
  if (payload.token) {
    const byToken = pending.find(g => g.waiverToken === payload.token);
    if (byToken) return byToken;
  }
  const name = (payload.guestName ?? payload.name)?.trim().toLowerCase();
  if (!name) return undefined;
  const matches = pending.filter(g => fullName(g) === name);
  return matches.length === 1 ? matches[0] : undefined;
};

export const getPendingWaiverTokens = (guests: WaiverTrackedGuest[]) =>
  guests.filter(g => g.waiverToken && !g.waiverSigned).map(g => ({ id: g.id, token: g.waiverToken as string }));
