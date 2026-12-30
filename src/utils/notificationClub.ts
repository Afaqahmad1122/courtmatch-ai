import { store } from '../redux/store';
import { setClubInfo } from '../redux/actions/clubActions';
import { getFacilityAction } from '../services/V1/actions';

const waitForRehydrate = () =>
  new Promise<void>(resolve => {
    const isReady = () => (store.getState() as any)?._persist?.rehydrated;
    if (isReady()) return resolve();
    const unsubscribe = store.subscribe(() => {
      if (isReady()) {
        unsubscribe();
        resolve();
      }
    });
    setTimeout(() => {
      unsubscribe();
      resolve();
    }, 5000);
  });

export const switchClubFromNotification = async (
  data?: Record<string, any>,
) => {
  const facilityId = data?.facilityId != null ? Number(data.facilityId) : NaN;
  if (Number.isNaN(facilityId)) return;
  await waitForRehydrate();
  if (store.getState().clubReducer.clubInfo?.id === facilityId) return;
  try {
    const facility = await getFacilityAction(facilityId);
    if (facility) setClubInfo(facility);
  } catch (e) {
    console.warn('Failed to switch club from notification:', e);
  }
};
