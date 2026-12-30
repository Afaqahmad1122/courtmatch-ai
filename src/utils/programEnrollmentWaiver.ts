export type EnrollmentWaiver = {
  id: number;
  name: string;
};

export type WaiverTargetMember = {
  userId: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  profileImage?: string;
};

export type WaiverSignedPayload = {
  userId?: number | string | null;
  facilityId?: number | string | null;
  action?: string;
};

export const ENROLLMENT_WAIVER_POLL_MS = 3000;

export const parsePendingEnrollmentWaivers = (res: any): EnrollmentWaiver[] | null => {
  if (!res || typeof res !== 'object' || typeof res.required !== 'boolean') {
    return null;
  }
  if (!res.required) {
    return [];
  }
  const list = Array.isArray(res.waivers) ? res.waivers : [];
  return list
    .filter((w: any) => w && w.id != null && Number.isFinite(Number(w.id)))
    .map((w: any) => ({id: Number(w.id), name: String(w.name ?? w.title ?? '')}));
};

export const waiverMemberName = (member: Pick<WaiverTargetMember, 'firstName' | 'lastName' | 'email'>) =>
  `${member.firstName ?? ''} ${member.lastName ?? ''}`.trim() || member.email?.trim() || '';

export const isWaiverSignedForMember = (
  payload: WaiverSignedPayload | null | undefined,
  userId: number,
  facilityId?: number | string,
) => {
  if (!payload || payload.userId == null || Number(payload.userId) !== Number(userId)) {
    return false;
  }
  if (payload.action != null && payload.action !== 'signed') {
    return false;
  }
  if (payload.facilityId != null && facilityId != null) {
    return String(payload.facilityId) === String(facilityId);
  }
  return true;
};

export const canViewSignedWaiver = (signed: boolean, submissionId?: number | string | null) =>
  signed && !!submissionId;
