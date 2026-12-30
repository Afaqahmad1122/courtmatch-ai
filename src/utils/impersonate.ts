import {
  setImpersonate,
  setUserClubs,
  setUserInfo,
  setUserMemberships,
} from '../redux/actions/userActions';
import {setClubInfo} from '../redux/actions/clubActions';
import {
  getFacilityAction,
  userClubsAction,
  userMembershipsAction,
  userProfileAction,
} from '../services/V1/actions';

/**
 * Switch the impersonation target (or clear it with `undefined`) and reload the
 * effective user's profile/clubs/memberships. Mirrors the web flow where the
 * `impersonate` header makes the backend resolve every request as the target
 * user, so we just refetch the same endpoints with the header now applied.
 */
export const applyImpersonation = async (email: string | undefined) => {
  setImpersonate(email);

  try {
    const [profile, clubs, memberships] = await Promise.all([
      userProfileAction(),
      userClubsAction(),
      userMembershipsAction(),
    ]);

    // If the effective profile failed to load, roll back rather than leaving the
    // app with a falsy userInfo (which crashes consumers that read userId, etc.).
    if (!profile || !profile.userId) {
      throw new Error('Failed to load impersonated user profile');
    }

    setUserInfo(profile);
    setUserClubs(Array.isArray(clubs) ? clubs : []);
    setUserMemberships(Array.isArray(memberships) ? memberships : []);

    // Pick a default club for the effective user, matching the login behaviour:
    // auto-select when exactly one confirmed club exists, otherwise force the
    // FindClub picker.
    const confirmed = Array.isArray(clubs)
      ? clubs.filter((x: any) => x.confirmed == 1)
      : [];
    if (confirmed.length === 1) {
      const facility = await getFacilityAction(confirmed[0].facilityId);
      setClubInfo(facility);
      return facility;
    }
    setClubInfo(undefined);
    return undefined;
  } catch (err) {
  
    setImpersonate(undefined);
    throw err;
  }
};
