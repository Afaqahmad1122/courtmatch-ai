import { getWaiverSettingsAction } from '../services/V1/actions';
import { WaiverType } from '../services/V1/response';

export const getClubWaiverFallback = async (clubId: number): Promise<WaiverType | null> => {
  const clubWaiver = (await getWaiverSettingsAction({ clubId }))?.clubWaiver;
  return clubWaiver?.id
    ? {
        id: clubWaiver.id,
        name: clubWaiver.name ?? clubWaiver.title ?? 'Club Waiver',
        content: clubWaiver.content,
      }
    : null;
};
