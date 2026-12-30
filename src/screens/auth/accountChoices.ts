import { getMembershipMembersAction } from '../../services/V1/actions';

export interface AccountChoice {
  userId: number;
  name: string;
  email: string;
  profileImage?: string;
  isPrimary: boolean;
}

export const displayName = (info?: { firstName?: any; lastName?: any }) =>
  [info?.firstName, info?.lastName]
    .map(part => (part == null ? '' : String(part).trim()))
    .filter(part => part && part.toLowerCase() !== 'null' && part.toLowerCase() !== 'undefined')
    .join(' ');

export interface ResetAccount {
  userId: number;
  name: string;
  firstName: string;
  isPrimary: boolean;
  colorIndex: number;
}

export const getAccountChoices = async (
  memberships: any[] | undefined,
  profile: any,
): Promise<AccountChoice[] | null> => {
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const owned = memberships?.find(
      (m: any) =>
        m.membership?.facilityMembership?.membershipType === 'family' &&
        m.endTime > nowSec &&
        !(m.master > 1),
    );
    if (!owned) return null;

    const res = await getMembershipMembersAction({ membershipId: owned.id });
    const infoById = new Map<number, any>(
      (res?.config?.userInfo ?? []).map((u: any) => [u.id, u]),
    );
    const members: AccountChoice[] = (res?.data ?? [])
      .filter((m: any) => m.master !== 1 && m.userId !== profile?.userId)
      .map((m: any) => {
        const info = infoById.get(m.userId);
        return {
          userId: m.userId,
          name: displayName(info),
          email: info?.email,
          profileImage: info?.profileImage,
          isPrimary: false,
        };
      })
      .filter((m: AccountChoice) => !!m.email);
    if (!members.length) return null;

    return [
      {
        userId: profile?.userId,
        name: displayName(profile),
        email: profile?.email,
        profileImage: profile?.profileImage,
        isPrimary: true,
      },
      ...members,
    ];
  } catch {
    return null;
  }
};
