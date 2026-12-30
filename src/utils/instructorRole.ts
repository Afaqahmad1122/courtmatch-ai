const INSTRUCTOR_ROLE_ID = 9;
const ADMIN_INSTRUCTOR_ROLE_ID = 13;

export const isInstructorRole = (roleId: unknown): boolean =>
  Number(roleId) === INSTRUCTOR_ROLE_ID || Number(roleId) === ADMIN_INSTRUCTOR_ROLE_ID;

export const isInstructorOnlyRole = (roleId: unknown): boolean =>
  Number(roleId) === INSTRUCTOR_ROLE_ID;

export const hasEventAdminView = (
  clubEntry?: {admin?: unknown; roleId?: unknown} | null,
): boolean =>
  Number(clubEntry?.admin) === 1 && !isInstructorOnlyRole(clubEntry?.roleId);

export const mapInstructorSearchResults = (res: any): any[] => {
  const info: any[] = res?.config?.userInfo ?? [];
  const members: any[] = res?.data ?? [];
  return info
    .map((u: any) => ({...u, roleId: members.find((m: any) => m.userId === u.id)?.roleId}))
    .filter((u: any) => isInstructorRole(u.roleId));
};
