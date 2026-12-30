import { GetWaiverCheckinResType, WaiverSettingsType } from '../../services/V1/response';

export const withGuestClubWaiver = (
  checkinWaiver: GetWaiverCheckinResType | null | undefined,
  settings: WaiverSettingsType | null | undefined,
): GetWaiverCheckinResType | null => {
  if (checkinWaiver?.waiver?.id) return checkinWaiver;
  const clubWaiver = settings?.clubWaiver;
  const guestRule = clubWaiver?.guestWaiverRule;
  if (!clubWaiver?.id || !guestRule || guestRule === 'no_expiration') {
    return checkinWaiver ?? null;
  }
  return {
    required: false,
    additionalWaivers: [],
    clubCheckedIn: false,
    ...checkinWaiver,
    waiver: {
      id: clubWaiver.id,
      name: clubWaiver.title || clubWaiver.name,
      content: clubWaiver.content,
    },
  };
};
