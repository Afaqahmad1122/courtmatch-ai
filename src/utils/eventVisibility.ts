import Toast from 'react-native-toast-message';
import {EventVisibilityValue} from '../components/EventVisibilitySection';
import {generateEventAccessLinkAction} from '../services/V1/actions';

export const DEFAULT_EVENT_VISIBILITY: EventVisibilityValue = {
  visibleToAllMembers: true,
  membershipTypeIds: [],
  enrollmentLinkEnabled: false,
  enrollmentLinkPassword: '',
};

const flagEnabled = (value: any): boolean => {
  if (value == null) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string' && value.toLowerCase() === 'true') return true;
  return Number(value) === 1;
};

export const readEventVisibility = (ev: any) => ({
  visibility: {
    visibleToAllMembers: ev?.visibilityMode !== 'MEMBERSHIP_TYPES',
    membershipTypeIds: Array.isArray(ev?.membershipTypeIds)
      ? ev.membershipTypeIds.map(Number)
      : [],
    enrollmentLinkEnabled: flagEnabled(ev?.linkAccessEnabled),
    enrollmentLinkPassword: ev?.linkAccessPassword ?? '',
  } as EventVisibilityValue,
  enrollmentLinkToken: (ev?.linkAccessToken ?? null) as string | null,
});

export const isVisibilityPasswordMissing = (v?: EventVisibilityValue) =>
  !!v &&
  !v.visibleToAllMembers &&
  v.enrollmentLinkEnabled &&
  !v.enrollmentLinkPassword.trim();

export const visibilityPayloadFields = (v: EventVisibilityValue) => ({
  visibilityMode: v.visibleToAllMembers ? 'ALL' : 'MEMBERSHIP_TYPES',
  membershipTypeIds: v.membershipTypeIds,
  linkAccessEnabled: v.enrollmentLinkEnabled,
  linkAccessPassword: v.enrollmentLinkEnabled ? v.enrollmentLinkPassword : '',
});

export const appendVisibilityToForm = (
  form: FormData,
  v: EventVisibilityValue = DEFAULT_EVENT_VISIBILITY,
) => {
  const fields = visibilityPayloadFields(v);
  form.append('visibilityMode', fields.visibilityMode);
  fields.membershipTypeIds.forEach(id => form.append('membershipTypeIds[]', id as any));
  form.append('linkAccessEnabled', (fields.linkAccessEnabled ? '1' : '0') as any);
  form.append('linkAccessPassword', fields.linkAccessPassword);
};

export const requestEventAccessLink = async (
  eventId: number | string,
  password?: string,
): Promise<string | undefined> => {
  const res: any = await generateEventAccessLinkAction({
    eventId,
    password: password || undefined,
  });
  return res?.linkAccessToken ?? res?.data?.linkAccessToken;
};

export const persistEventAccessLink = async (
  eventId: number | string | undefined,
  v: EventVisibilityValue | undefined,
  fallbackMessage: string,
): Promise<string | undefined> => {
  if (!eventId || !v || v.visibleToAllMembers || !v.enrollmentLinkEnabled) {
    return undefined;
  }
  try {
    return await requestEventAccessLink(eventId, v.enrollmentLinkPassword);
  } catch (e: any) {
    Toast.show({
      type: 'error',
      text2: e?.response?.data?.message || e?.message || fallbackMessage,
    });
    return undefined;
  }
};
