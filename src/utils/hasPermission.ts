/**
 * Facility-scoped staff capability codes (mirror of the backend PermissionEnum
 * facility capabilities). Used to gate admin UI for Front Desk / Instructor.
 *
 * Ported 1:1 from court-reservation-web/src/utils/hasPermission.ts so the mobile
 * admin gates match the web exactly.
 */
export const FacilityCapability = {
  ManageProgram: 'MANAGE_PROGRAM',
  ManageLeague: 'MANAGE_LEAGUE',
  ManageLadder: 'MANAGE_LADDER',
  ManageTournament: 'MANAGE_TOURNAMENT',
  ManageReservation: 'MANAGE_RESERVATION',
  ManageMatch: 'MANAGE_MATCH',
  ManageRental: 'MANAGE_RENTAL',
  Pos: 'POS',
  ManageLesson: 'MANAGE_LESSON',
  SendMessage: 'SEND_MESSAGE',
  EnrollUsers: 'ENROLL_USERS',
  ManageCheckin: 'MANAGE_CHECKIN',
  ManageFacilitySetting: 'MANAGE_FACILITY_SETTING',
} as const;

export type FacilityCapabilityCode =
  (typeof FacilityCapability)[keyof typeof FacilityCapability];

const CLUB_ADMIN_ROLE_ID = 4;

export type ClubEntry = {
  facilityId: number;
  userId: number;
  confirmed: number;
  admin: number;
  expiration: string;
  roleId: number;
  permissions?: string[];
};

/**
 * Find the user's club entry for a given facility. Local equivalent of the web
 * `checkUserHasAccessToClub` helper.
 */
export function checkUserHasAccessToClub(
  facilityId: any,
  clubs: any,
): ClubEntry | undefined {
  if (!Array.isArray(clubs)) return undefined;
  return clubs.find((c: any) => Number(c?.facilityId) === Number(facilityId));
}

/**
 * Whether the current user has a given facility capability.
 *
 * Club Admin (roleId 4) always passes. Front Desk (8) / Instructor (9) carry
 * admin==1 too, so we deliberately do NOT bypass on the admin flag — they are
 * gated by the `permissions` array delivered with each club from /user/clubs.
 */
export function hasPermission(
  facilityId: any,
  clubs: any,
  code: FacilityCapabilityCode | string,
): boolean {
  const club = checkUserHasAccessToClub(facilityId, clubs);
  if (!club) return false;
  if (Number(club?.roleId) === CLUB_ADMIN_ROLE_ID) return true;
  return Array.isArray(club?.permissions) && club.permissions.includes(code);
}
