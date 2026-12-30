import {useAppSelector} from '../redux/hooks';

export function useIsFacilityAdmin() {
  const {userClubs} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const clubEntry = userClubs?.find(x => x.facilityId == clubInfo?.id);
  return !!(clubEntry?.admin && [4, 8].includes(clubEntry?.roleId));
}
