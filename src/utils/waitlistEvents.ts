

import moment from 'moment';
import { getEventWaitlistAction } from '../services/V1/actions';

/** True once the event's end has passed, using the same endDateString the Upcoming/Past split uses. */
export const hasEventEnded = (event: any): boolean => {
  if (event?.endDateString) {
    return String(event.endDateString) < moment().format('YYYY-MM-DD HH:mm');
  }
  return !!event?.endDate && Number(event.endDate) < moment().unix();
};


const WAITLIST_CACHE_TTL_MS = 20000;
const waitlistCache = new Map<number, { promise: Promise<any>; timestamp: number }>();

export const getEventWaitlistCached = (eventId: number): Promise<any> => {
  const cached = waitlistCache.get(eventId);
  if (cached && Date.now() - cached.timestamp < WAITLIST_CACHE_TTL_MS) {
    return cached.promise;
  }
  const promise = getEventWaitlistAction(eventId);
  waitlistCache.set(eventId, { promise, timestamp: Date.now() });
  return promise;
};


export const invalidateEventWaitlistCache = (eventId: number) => {
  waitlistCache.delete(eventId);
};

export const getWaitlistEventId = (spot: any): number | undefined =>
  spot?.eventId ?? spot?.event_id ?? spot?.id;

export const getWaitlistClaimDeadline = (spot: any): string | number | undefined =>
  spot?.claimExpiresAt ??
  spot?.claimDeadline ??
  spot?.expiresAt ??
  spot?.expireAt ??
  spot?.availableUntil ??
  spot?.deadline ??
  spot?.waitlistClaimDeadline;

export const getWaitlistEventName = (spot: any): string =>
  spot?.eventName ?? spot?.name ?? spot?.event?.name ?? '';

export const getWaitlistEventStartDate = (spot: any): string | number | undefined =>
  spot?.startDate ?? spot?.event?.startDate;

export const getWaitlistEventEndDate = (spot: any): string | number | undefined =>
  spot?.endDate ?? spot?.event?.endDate;

// Reload-safe: the events list carries the current user's waitlist state on the
// item itself (userWaitlist / waitlistRank), so it survives an app restart even
// when the per-event waitlist endpoint returns nothing for a member.
export const isUserOnEventWaitlist = (item: any, userId?: number): boolean => {
  if (!item || !userId) return false;
  if (item.isWaitlisted === true) return true;
  if (item.waitlistRank != null && !item.confirmed) return true;
  return !!item.userWaitlist?.some(
    (w: any) => (w?.userId ?? w?.user?.userId ?? w?.user?.id) == userId,
  );
};
