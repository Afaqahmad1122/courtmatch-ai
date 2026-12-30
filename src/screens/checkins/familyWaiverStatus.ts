import { findSignedGuest, GuestWaiverSignedPayload } from './guestWaiverStatus';

export type FamilyWaiverSignedPayload = GuestWaiverSignedPayload & {
  userId?: number | string | null;
};

type FamilyMember = {
  id: string;
  firstName?: string;
  lastName?: string;
  waiverSigned?: boolean;
  waiverToken?: string;
};

const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';

export const findSignedFamilyMember = <T extends FamilyMember>(
  members: T[],
  payload: FamilyWaiverSignedPayload,
  facilityId?: number | string,
  waiverId?: number | string,
): T | undefined => {
  if (!payload || !hasValue(payload.userId)) {
    return findSignedGuest(members as any[], payload, facilityId, waiverId) as T | undefined;
  }
  if (hasValue(payload.facilityId) && hasValue(facilityId) && String(payload.facilityId) !== String(facilityId)) {
    return undefined;
  }
  if (hasValue(payload.waiverId) && hasValue(waiverId) && String(payload.waiverId) !== String(waiverId)) {
    return undefined;
  }
  return members.find(m => !m.waiverSigned && String(m.id) === String(payload.userId));
};
