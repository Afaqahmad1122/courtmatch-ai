type MembershipEntry = {
  userId?: number;
  status?: number;
  endTime?: number | null;
  membership?: { facilityMembership?: { name?: string; facilityId?: number } | null } | null;
};

const ACTIVE_STATUSES = [1, 2];

export const buildMembershipByUserId = (
  userMemberships: MembershipEntry[] | null | undefined,
  nowUnix: number,
) => {
  const byUserId = new Map<number, MembershipEntry[]>();
  (Array.isArray(userMemberships) ? userMemberships : []).forEach(entry => {
    if (entry?.userId == null || !entry.membership?.facilityMembership) return;
    if (entry.status != null && !ACTIVE_STATUSES.includes(entry.status)) return;
    if (entry.endTime != null && entry.endTime <= nowUnix) return;
    byUserId.set(entry.userId, [...(byUserId.get(entry.userId) ?? []), entry]);
  });
  byUserId.forEach((list, userId) =>
    byUserId.set(userId, [...list].sort((a, b) => (b.endTime ?? 0) - (a.endTime ?? 0))),
  );
  return byUserId;
};

export const pickMembership = (...candidates: (MembershipEntry[] | null | undefined)[]) =>
  candidates.find(list => Array.isArray(list) && list.length > 0) ?? undefined;

export const isMembershipExpired = (expiration: number | string | null | undefined, nowUnix: number) => {
  const end = Number(expiration);
  return expiration != null && expiration !== '' && Number.isFinite(end) && end > 0 && end <= nowUnix;
};
