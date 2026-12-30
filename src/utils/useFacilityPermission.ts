import {useAppSelector} from '../redux/hooks';
import {
  FacilityCapability,
  FacilityCapabilityCode,
  hasPermission,
} from './hasPermission';

/**
 * Permission helpers scoped to the currently selected facility.
 *
 * Usage:
 *   const {can, canManageLeague} = useFacilityPermission();
 *   if (canManageLeague) { ... }
 */
export function useFacilityPermission() {
  const {userClubs} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const facilityId = clubInfo?.id;

  const can = (code: FacilityCapabilityCode | string) =>
    hasPermission(facilityId, userClubs, code);

  return {
    facilityId,
    can,
    canManageProgram: can(FacilityCapability.ManageProgram),
    canManageLeague: can(FacilityCapability.ManageLeague),
    canManageProgram: can(FacilityCapability.ManageProgram),
    canManageLadder: can(FacilityCapability.ManageLadder),
    canManageTournament: can(FacilityCapability.ManageTournament),
    canManageReservation: can(FacilityCapability.ManageReservation),
    canEnrollUsers: can(FacilityCapability.EnrollUsers),
    canManageCheckin: can(FacilityCapability.ManageCheckin),
  };
}
