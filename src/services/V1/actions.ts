import { LoginResType, GetWaiverCheckinResType, WaiverSettingsType, ClubWaiverResType, SendGuestWaiverResType, SignGuestWaiverResType, CalendarColorConfig } from './response';
import { Logger } from '../../utils/functions';
import { setToken } from '../../redux/actions/userActions';
import { setIsLogin } from '../../redux/actions/generalActions';
import {
  AddReservationCourtReqType,
  UpdateProfileReqType,
  UpsertFacilityCoachReqType,
  CreateBulkSchedulingReqType,
  CreateLessonWaitlistReqType,
  ClubWaiverUpsertDto,
  WaiverSendGuestDto,
  GuestWaiverSignDto,
} from './request';
import moment from 'moment';
import API from './axios';
import store from '../../redux/store';

/* --------------------  login action  -------------------- */
export const logInAction = async (
  email: string,
  password: string,
  courtmatchId?: string,
) => {
  try {
    const response = await API.post(
      '/auth/login',
      courtmatchId ? { courtmatchId, password } : { email, password },
    );
    if (response?.data) {
      const data = response?.data as LoginResType;
      setToken({
        id_token: data.idToken.jwtToken,
        refresh_token: data.refreshToken.token,
        access_token: data.accessToken.jwtToken,
      });
      //setIsLogin(true);
      return { success: true, familyLogin: data.familyLogin };
    }
    return { success: false, message: undefined };
  } catch (err: any) {
    Logger({ data: err, code: 'logIn action', toast: false });
    console.log('res', err)
    const serverMsg = String(err?.response?.data?.message ?? '');
    return {
      success: false,
      message: err?.message,
      invalidCredentials: /not\s?authorized|incorrect|do not match/i.test(serverMsg),
    };
  }
};

/* --------------------  check email action  -------------------- */
export const checkEmailAction = async (email: string) => {
  try {
    const response = await API.post('/auth/check-user', { email });
    return response?.data as { exists: boolean; provider?: string };
  } catch (err: any) {
    Logger({ data: err, code: 'check email action', toast: false });
    return { exists: false, provider: '' };
  }
};

/* --------------------  check email availability action  -------------------- */
export const checkEmailAvailabilityAction = async (email: string, clubId?: number) => {
  try {
    const response = await API.get(
      '/user/check-email-availability',
      { email },
      clubId ? { facility_id: clubId } : {},
    );
    const status = Number(response?.data);
    return status === 1 || status === 2 || status === 3 ? status : null;
  } catch (err: any) {
    Logger({ data: err, code: 'check email availability action', toast: false });
    return null;
  }
};

/* --------------------  forgot pass action  -------------------- */
export const forgotPassAction = async (email: string) => {
  try {
    const response = await API.post('/auth/forgot-password', { email });
    const mode: 'code' | 'link' = response?.data?.mode === 'link' ? 'link' : 'code';
    return { success: true, mode };
  } catch (err: any) {
    Logger({ data: err, code: 'forgot pass action', toast: false });
    return { success: false, mode: undefined, message: err?.message };
  }
};

export type ResetPasswordAccount = {
  userId: number;
  firstName: string;
  lastName: string;
  isPrimary: boolean;
};

export const getResetPasswordAccountsAction = async (
  token: string,
): Promise<ResetPasswordAccount[] | undefined> => {
  try {
    const response = await API.get('/auth/reset-password-accounts', { token });
    return response?.data?.accounts ?? [];
  } catch (err: any) {
    Logger({ data: err, code: 'get reset password accounts action', toast: false });
    return undefined;
  }
};

export const resetPasswordByTokenAction = async ({
  token,
  newPassword,
  userId,
}: {
  token: string;
  newPassword: string;
  userId?: number;
}) => {
  try {
    const response = await API.post('/auth/reset-password-by-token', {
      token,
      newPassword,
      ...(userId ? { userId } : {}),
    });
    return { success: !!response };
  } catch (err: any) {
    Logger({ data: err, code: 'reset password by token action', toast: false });
    return {
      success: false,
      message: err?.response?.data?.message as string | undefined,
    };
  }
};

/* --------------------  new pass action  -------------------- */
export const newPassAction = async (
  email: string,
  verificationCode: string,
  newPassword: string,
) => {
  try {
    await API.post('/auth/confirm-password', {
      email,
      verificationCode,
      newPassword,
    });
    return true;
  } catch (err) {
    Logger({ data: err, code: 'new pass action' });
    return false;
  }
};

export const registerPushAction = async (data: any) => {
  try {
    const response = await API.post('/user/push', data);
    if (response?.data) {
      return true;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'register action' });
    throw err;
  }
};

/* --------------------  register action  -------------------- */
export const registerAction = async (
  firstName: string,
  lastName: string,
  email: string,
  password: string,
) => {
  try {
    const response = await API.post('/user/register', {
      firstName,
      lastName,
      email,
      password,
    });
    if (response?.data?.username) {
      return { success: true };
    }
    return { success: false, message: undefined };
  } catch (err: any) {
    Logger({ data: err, code: 'register action', toast: false });
    return { success: false, message: err?.message };
  }
};

/* --------------------  user profile action  -------------------- */
export const userProfileAction = async () => {
  try {
    const response = await API.get('/user/profile');
    console.log('response', response?.data);
    if (response?.data?.userId) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'user profile action' });
    throw err;
  }
};
export const userClubsAction = async () => {
  try {
    const response = await API.get('/user/clubs');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'user clubs action' });
    throw err;
  }
};

export const userMembershipsAction = async () => {
  try {
    const response = await API.get('/user/memberships');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'user memberships action' });
    throw err;
  }
};

// Returns the primary member plus every linked family member for a given
// family membership (master row's own UserMembershipEntity.id) — the caller
// must resolve masterMembershipId first (see isFamilyPlan/master handling in
// screens/home/index.tsx).
export const getMembershipMembersAction = async ({
  membershipId,
  signal,
}: {
  membershipId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/user/membership/${membershipId}/members`, {}, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get membership members action' });
    throw err;
  }
};


// Endpoint/payload confirmed against the web app's src/services/Api/Court/index.tsx
// (addFamilyMembers). memberType: 1 = adult, 3 = child.
export const addFamilyMemberAction = async ({
  membershipId,
  firstName,
  lastName,
  email,
  memberType,
  phone,
  birthDate,
  gender,
}: {
  membershipId: number;
  firstName: string;
  lastName: string;
  email?: string;
  memberType: 1 | 3;
  phone?: string;
  birthDate?: string;
  gender?: 'M' | 'F';
}) => {
  try {
    const response = await API.post(`/user/membership/${membershipId}/family`, {
      firstName,
      lastName,
      ...(email ? { email } : {}),
      memberType,
      agreeToWaiver: 0,
      signingOnBehalfOfMinor: memberType === 3 ? 1 : 0,
      ...(phone ? { phone } : {}),
      ...(birthDate ? { birthDate } : {}),
      ...(gender ? { gender } : {}),
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add family member action' });
    throw err;
  }
};

export const createRacquetAction = async ({
  userId,
  facilityId,
  brand,
  model,
  nickname,
  mainsString,
  mainsTension,
  crossString,
  crossTension,
  preferredGrip,
  restringFrequency,
  restringReminder,
  overgripFrequency,
  overgripReminder,
}: {
  // Admin-only: pass userId when creating a racquet on behalf of another
  // member. The member app must omit it - the backend identifies the
  // caller from their auth token.
  userId?: number;
  facilityId: number;
  brand: string;
  model: string;
  nickname?: string;
  mainsString?: string;
  mainsTension?: string;
  crossString?: string;
  crossTension?: string;
  preferredGrip?: string;
  restringFrequency?: string;
  restringReminder?: boolean;
  overgripFrequency?: string;
  overgripReminder?: boolean;
}) => {
  try {
    const response = await API.post('/racquet', {
      userId: userId || undefined,
      facilityId,
      brand,
      model,
      nickname: nickname || undefined,
      mainsString: mainsString || undefined,
      mainsTension: mainsTension || undefined,
      crossString: crossString || undefined,
      crossTension: crossTension || undefined,
      preferredGrip: preferredGrip || undefined,
      restringFrequency: restringFrequency || undefined,
      restringReminder: restringFrequency ? restringReminder : undefined,
      overgripFrequency: overgripFrequency || undefined,
      overgripReminder: overgripFrequency ? overgripReminder : undefined,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'create racquet action' });
    throw err;
  }
};

/* --------------------  get my racquets action  -------------------- */
export const getMyRacquetsAction = async ({
  facilityId,
  signal,
}: {
  facilityId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get('/racquet/mine', { facilityId }, {}, signal);
    return response?.data ?? [];
  } catch (err) {
    Logger({ data: err, code: 'get my racquets action' });
    return [];
  }
};

/* --------------------  update racquet action  -------------------- */
export const updateRacquetAction = async ({
  id,
  brand,
  model,
  nickname,
  mainsString,
  mainsTension,
  crossString,
  crossTension,
  preferredGrip,
  restringFrequency,
  restringReminder,
  overgripFrequency,
  overgripReminder,
}: {
  id: number;
  brand?: string;
  model?: string;
  nickname?: string;
  mainsString?: string;
  mainsTension?: string;
  crossString?: string;
  crossTension?: string;
  preferredGrip?: string;
  restringFrequency?: string;
  restringReminder?: boolean;
  overgripFrequency?: string;
  overgripReminder?: boolean;
}) => {
  try {
    const response = await API.patch(`/racquet/${id}`, {
      brand,
      model,
      nickname,
      mainsString,
      mainsTension,
      crossString,
      crossTension,
      preferredGrip,
      restringFrequency,
      restringReminder: restringFrequency ? restringReminder : undefined,
      overgripFrequency,
      overgripReminder: overgripFrequency ? overgripReminder : undefined,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update racquet action' });
    throw err;
  }
};

/* --------------------  delete racquet action  -------------------- */
export const deleteRacquetAction = async (id: number) => {
  try {
    const response = await API.delete(`/racquet/${id}`);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'delete racquet action' });
    throw err;
  }
};

/* --------------------  get racquet string log action  -------------------- */
export const getStringLogAction = async ({
  racquetId,
  signal,
}: {
  racquetId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/racquet/${racquetId}/string-log`, {}, {}, signal);
    return response?.data ?? [];
  } catch (err: any) {
    console.log('[getStringLogAction] failed', { racquetId, status: err?.statusCode ?? err?.status, err });
    Logger({ data: err, code: 'get racquet string log action' });
    return [];
  }
};

/* --------------------  check racquet still exists  -------------------- */
// There's no dedicated GET /racquet/:id, and no status/deletedAt flag on the
// racquet object returned by /racquet/mine, so a removed racquet is detected
// by probing a per-racquet endpoint and checking for 404 - unlike
// getStringLogAction, this one must reject on failure instead of swallowing
// it, since the caller needs to distinguish "removed" from "empty".
// The `_probe` param isn't read by the backend (the endpoint takes no query
// params) - it only exists so this request's dedupe key (method+url+params,
// see axios.ts) never collides with a concurrent getStringLogAction call for
// the same racquet, which would otherwise abort whichever of the two fired
// first before it could see the real response.
export const checkRacquetExistsAction = async ({
  racquetId,
  signal,
}: {
  racquetId: number;
  signal?: AbortSignal;
}) => {
  await API.get(`/racquet/${racquetId}/string-log`, { _probe: 1 }, {}, signal);
};

/* --------------------  get racquet grip log action  -------------------- */
export const getGripLogAction = async ({
  racquetId,
  signal,
}: {
  racquetId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/racquet/${racquetId}/grip-log`, {}, {}, signal);
    return response?.data ?? [];
  } catch (err: any) {
    console.log('[getGripLogAction] failed', { racquetId, status: err?.statusCode ?? err?.status, err });
    Logger({ data: err, code: 'get racquet grip log action' });
    return [];
  }
};

/* --------------------  get my racquet service requests action  -------------------- */
export const getMyServiceRequestsAction = async ({
  facilityId,
  signal,
}: {
  facilityId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get('/racquet/service-request/mine', { facilityId }, {}, signal);
    return response?.data ?? [];
  } catch (err) {
    Logger({ data: err, code: 'get my racquet service requests action' });
    return [];
  }
};

type ServiceRequestFields = {
  requestedRestring?: boolean;
  mainsString?: string;
  mainsTension?: string;
  crossString?: string;
  crossTension?: string;
  requestedOvergrip?: boolean;
  overgripType?: string;
  notes?: string;
};

/* --------------------  create racquet service request action  -------------------- */
export const createServiceRequestAction = async ({
  racquetId,
  facilityId,
  requestedRestring,
  mainsString,
  mainsTension,
  crossString,
  crossTension,
  requestedOvergrip,
  overgripType,
  notes,
}: ServiceRequestFields & {
  racquetId: number;
  facilityId: number;
}) => {
  try {
    const response = await API.post('/racquet/service-request', {
      racquetId,
      facilityId,
      requestedRestring: !!requestedRestring,
      mainsString: requestedRestring ? mainsString || undefined : null,
      mainsTension: requestedRestring ? mainsTension || undefined : null,
      crossString: requestedRestring ? crossString || undefined : null,
      crossTension: requestedRestring ? crossTension || undefined : null,
      requestedOvergrip: !!requestedOvergrip,
      overgripType: requestedOvergrip ? overgripType || undefined : null,
      notes: notes || undefined,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'create racquet service request action' });
    throw err;
  }
};

/* --------------------  update racquet service request action  -------------------- */
export const updateServiceRequestAction = async ({
  id,
  requestedRestring,
  mainsString,
  mainsTension,
  crossString,
  crossTension,
  requestedOvergrip,
  overgripType,
  notes,
}: ServiceRequestFields & { id: number }) => {
  try {
    const response = await API.patch(`/racquet/service-request/${id}`, {
      requestedRestring,
      mainsString: requestedRestring === false ? null : mainsString || undefined,
      mainsTension: requestedRestring === false ? null : mainsTension || undefined,
      crossString: requestedRestring === false ? null : crossString || undefined,
      crossTension: requestedRestring === false ? null : crossTension || undefined,
      requestedOvergrip,
      overgripType: requestedOvergrip === false ? null : overgripType || undefined,
      notes: notes || undefined,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update racquet service request action' });
    throw err;
  }
};

/* --------------------  cancel racquet service requests action  -------------------- */
export const cancelServiceRequestsAction = async (ids: number[]) => {
  try {
    const response = await API.post('/racquet/service-request/cancel', { ids });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'cancel racquet service requests action' });
    throw err;
  }
};

/* --------------------  charge racquet service request action  -------------------- */
export const chargeServiceRequestAction = async (
  id: number,
  body: { stripeCustomerId: string; stripePaymentMethodId: string },
) => {
  try {
    const response = await API.post(`/racquet/service-request/${id}/charge`, body);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'charge racquet service request action' });
    throw err;
  }
};

/* --------------------  pay racquet service request with credit action  -------------------- */
export const payServiceRequestWithCreditAction = async (
  id: number,
  remainder?: { paymentMethodId: string; customerId: string },
) => {
  try {
    const body = remainder
      ? {
          remainderPaymentMethodId: remainder.paymentMethodId,
          remainderCustomerId: remainder.customerId,
        }
      : {};
    const response = await API.post(`/racquet/service-request/${id}/pay-with-credit`, body);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'pay racquet service request with credit action' });
    throw err;
  }
};

/* --------------------  bill racquet service request to membership action  -------------------- */
export const billServiceRequestToMembershipAction = async (id: number) => {
  try {
    const response = await API.post(`/racquet/service-request/${id}/bill-to-membership`);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'bill racquet service request to membership action' });
    throw err;
  }
};

export const updateFamilyMemberAction = async (
  userMembershipId: number,
  memberType: 1 | 3,
) => {
  try {
    const response = await API.patch(`/user/membership/${userMembershipId}/family`, {
      memberType,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update family member action' });
    throw err;
  }
};

export type FamilyChatAccessStatus =
  | 'allowed'
  | 'blocked'
  | 'pending'
  | 'approved'
  | 'denied';

export type FamilyChatAccess = {
  status: FamilyChatAccessStatus;
  requestId?: string;
  targetUserId: number;
  targetName?: string;
  requestedAt?: string;
  resolvedAt?: string;
  approverName?: string;
};

export const getFamilyChatAccessAction = async (
  targetUserId: number,
  signal?: AbortSignal,
): Promise<FamilyChatAccess | undefined> => {
  try {
    const response = await API.get(
      '/user/membership/family/chat-access',
      { targetUserId },
      {},
      signal,
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'get family chat access action' });
    throw err;
  }
};

export const sendFamilyChatRequestAction = async (
  targetUserId: number,
): Promise<FamilyChatAccess | undefined> => {
  try {
    const response = await API.post('/user/membership/family/chat-requests', {
      targetUserId,
    });
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'send family chat request action' });
    throw err;
  }
};

export const deleteFamilyMemberAction = async (userMembershipId: number) => {
  try {
    const response = await API.delete(`/user/membership/${userMembershipId}/family`);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'delete family member action' });
    throw err;
  }
};

// Pending/offline-invited members (temporary === true rows) use a separate id space.
export const updateTemporaryFamilyMemberAction = async (
  tempId: number | string,
  memberType: 1 | 3,
) => {
  try {
    const response = await API.patch(`/user/membership/temporary/${tempId}/family`, {
      memberType,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update temporary family member action' });
    throw err;
  }
};

export const deleteTemporaryFamilyMemberAction = async (tempId: number | string) => {
  try {
    const response = await API.delete(`/user/membership/temporary/${tempId}/family`);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'delete temporary family member action' });
    throw err;
  }
};

export const updateFamilyMemberProfileAction = async (
  memberUserId: number,
  data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    birthDate?: string;
    gender?: 'M' | 'F';
    email?: string;
  },
) => {
  try {
    const response = await API.patch(
      `/user/membership/family/${memberUserId}/profile`,
      data,
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update family member profile action' });
    throw err;
  }
};

export const createFamilyInviteLinkAction = async (memberUserId: number) => {
  try {
    const response = await API.post(
      `/user/membership/family/${memberUserId}/invite-link`,
    );
    return response?.data as { link: string; expiresAt: number; email: string } | undefined;
  } catch (err) {
    Logger({ data: err, code: 'create family invite link action' });
    throw err;
  }
};

export const revokeFamilyMemberDeviceAction = async (memberUserId: number) => {
  try {
    const response = await API.post(
      `/user/membership/family/${memberUserId}/revoke-device`,
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'revoke family member device action' });
    throw err;
  }
};

export const graduateFamilyMemberAction = async (memberUserId: number, email: string) => {
  try {
    const response = await API.post(
      `/user/membership/family/${memberUserId}/graduate`,
      { email },
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'graduate family member action' });
    throw err;
  }
};

export const setFamilyMemberPasswordAction = async (memberUserId: number, password: string) => {
  try {
    const response = await API.post(`/user/membership/family/${memberUserId}/password`, {
      password,
    });
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'set family member password action' });
    throw err;
  }
};

export const revokeFamilyMemberAccessAction = async (memberUserId: number) => {
  try {
    const response = await API.post(`/user/membership/family/${memberUserId}/revoke-access`, {});
    return !!response;
  } catch (err) {
    Logger({ data: err, code: 'revoke family member access action' });
    throw err;
  }
};

export const getFamilyMemberPermissionsAction = async (
  memberUserId: number,
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get(
      `/user/membership/family/${memberUserId}/permissions`,
      {},
      {},
      signal,
    );
    return response?.data as
      | { settings: Record<string, any> | null; chatMemberInfo: { userId: number; name: string }[] }
      | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get family member permissions action' });
    throw err;
  }
};

export const saveFamilyMemberPermissionsAction = async (
  memberUserId: number,
  settings: Record<string, unknown>,
) => {
  try {
    const response = await API.put(
      `/user/membership/family/${memberUserId}/permissions`,
      settings,
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'save family member permissions action' });
    throw err;
  }
};

export const getFamilyRequestsAction = async (signal?: AbortSignal) => {
  try {
    const response = await API.get('/user/membership/family/requests', {}, {}, signal);
    return (response?.data ?? []) as {
      id: string;
      type: 'chat' | 'purchase';
      memberUserId: number;
      memberName: string;
      targetUserId: number | null;
      targetName: string | null;
      direction?: 'inbound' | 'outbound';
      amount: number | null;
      createdAt?: string;
    }[];
  } catch (err) {
    Logger({ data: err, code: 'get family requests action' });
    throw err;
  }
};

export interface FamilyActivityItem {
  id: string;
  userId: number;
  memberName: string;
  action: string;
  amount: number | null;
  at: number;
  detail: string;
}

export const getFamilyActivityAction = async (
  params: {
    memberUserId?: number;
    action?: string;
    from?: string;
    to?: string;
    page?: number;
    take?: number;
  },
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get('/user/membership/family/activity', params, {}, signal);
    return response?.data as
      | {
          data: FamilyActivityItem[];
          total: number;
          members: { userId: number; name: string }[];
        }
      | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get family activity action' });
    throw err;
  }
};

export const resolveFamilyRequestAction = async (id: string, approve: boolean) => {
  try {
    const response = await API.post(
      `/user/membership/family/requests/${id}/${approve ? 'approve' : 'deny'}`,
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'resolve family request action' });
    throw err;
  }
};

/* -------------------- cancel membership action  -------------------- */
export const cancelMembershipAction = async (facilityId: number) => {
  try {
    const response = await API.post(
      `/facility/cancelMembership/${facilityId}`,
      {},
      {
        facility_id: facilityId,
      },
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'cancel membership action' });
    throw err;
  }
};

/* -------------------- buy subscription (membership) action  -------------------- */
export const buySubscriptionAction = async (
  facilityId: number,
  membershipId: number,
) => {
  try {
    const response = await API.post(
      `/facility/buySubscription/${facilityId}`,
      { membershipId, app: true },
      {
        facility_id: facilityId,
      },
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'buy subscription action' });
    throw err;
  }
};

/* --------------------  impersonate: global user search  -------------------- */
export const searchUsersAction = async ({
  query,
  page = 0,
}: {
  query: string;
  page?: number;
}) => {
  try {
    // `p` is 0-indexed on the backend (skip = page * take), so the first page
    // is 0 — using 1 silently skips the first 20 results.
    const params: any = {
      p: page,
      t: 50,
      ob: 'usr.id',
      o: 'd',
    };
    if (query) {
      params.s3 = '*' + query + '*';
      params.sb3 = "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName , usr.email";
      params.so3 = 'l';
    }
    const response = await API.get('/user', params);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'search users action' });
    throw err;
  }
};

/* --------------------  user facility action  -------------------- */
export const getSearchFacilitiesAction = async ({
  searchTxt,
}: {
  searchTxt?: string;
}) => {
  try {
    const response = await API.get('/facility/all/search', {
      latt: 33.753746,
      long: -84.38633,
      dist: 1000000,
      sb: 'fclt.name , adrs.line1',
      s: searchTxt ? `*${searchTxt.trim()}*` : null,
      sb1: 'fclt.managed',
      s1: 1,
      p: 0,
      t: 10,
    });
    if (response?.data) {
      return response.data?.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'search facility action' });
    throw err;
  }
};

export const getUserFacilitiesAction = async () => {
  try {
    const response = await API.get('/facility/user/all');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'user facility action' });
    throw err;
  }
};

export const getUserFacilitiesImagesAction = async (clubIds: number[]) => {
  try {
    const response = await API.post('/facility/user/all/images', { clubIds });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'user facility images action' });
    throw err;
  }
};

/* --------------------  search club action  -------------------- */
export const searchClubAction = async ({
  searchTxt,
  page,
}: {
  searchTxt: string;
  page?: number;
}) => {
  try {
    const response = await API.get('/facility/user/all', {
      p: page,
      t: 20,
      latt: '34.052235',
      long: '-118.243683',
      dist: 1000000 * 1.609,
      sb: 'fclt.name',
      s: '*' + searchTxt.trim() + '*',
      sb2: 'fclt.status',
      s2: 1,
      sb3: 'fclt.managed',
      s3: 1,
      o: 'd',
      ob: 'fclt.id',
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'search club action' });
    throw err;
  }
};

/* --------------------  get reservation action  -------------------- */
export const getReservationInfoAction = async (id: any) => {
  try {
    const response = await API.get(`/reservation/${id}`);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation info action' });
    return false;
  }
};

export const getReservationStatusAction = async (id: any) => {
  try {
    const response = await API.get(`/reservation/${id}/status`);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation status action' });
    return false;
  }
};

export const getReservationAction = async ({
  clubId,
  courtId,
  userId,
  timestamp,
  status,
  page = 0,
  limit = 50,
  signal,
  lessonsOnly = false,
  beforeToday = false,
}: {
  clubId: number;
  status?: number;
  userId?: number;
  courtId?: number;
  timestamp?: number | string;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
  lessonsOnly?: boolean;
 
  beforeToday?: boolean;
}) => {
  try {
    const todayStart = moment().format('YYYY-MM-DD 00:00');
    const response = await API.get(
      '/reservation',
      {
        p: page,
        t: limit,
        sb: 'res.facilityId',
        so: 'eq',
        s: clubId,
        sb1: 'res.id',
        s1: courtId, // court filter
        sb2: 'reserve.startTime',
        so2: 'gt',
        s2: timestamp
          ? moment(timestamp).format('YYYY-MM-DD 00:00')
          : beforeToday
          ? ''
          : todayStart,
        sb6: 'reserve.startTime',
        so6: 'lt',
        s6: timestamp ? moment(timestamp).format('YYYY-MM-DD 23:59') : '',
        sb3: 'res.typeId',
        so3: 'eq',
        s3: 1,
        sb4: 'reserve.userId',
        so4: 'eq',
        s4: userId,
        sb5: 'reserve.status',
        so5: status ? 'eq' : 'ne',
        s5: status ?? 0,

        ...(!status && !beforeToday ? { sb8: 'reserve.status', so8: 'ne', s8: -1 } : {}),
        sb7: 'reserve.type',
        so7: 'eq',
        s7: 1,
        ...(lessonsOnly ? { lessonsOnly: 1 } : { excludeLessons: 1 }),
        ...(!timestamp && beforeToday ? { pastScope: 1 } : {}),
        ob: 'reserve.startTime',
        o: !timestamp && beforeToday ? 'd' : 'a',
      },
      {
        facility_id: clubId,
      },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation action' });
    throw err;
  }
};

// Bulk-schedule conflict check: every active/held/completed reservation
// (status 1,2,3) on the facility whose window overlaps [startDate, endDate],
// regardless of resource type — used to keep bulk-generated match slots
// clear of existing court bookings.
export const getBulkScheduleConflictsAction = async ({
  facilityId,
  startDate,
  endDate,
  resourceIds,
}: {
  facilityId: number;
  startDate: string;
  endDate: string;
  resourceIds?: number[];
}) => {
  try {
    const response = await API.get(
      '/reservation',
      {
        sb: 'res.facilityId',
        so: 'eq',
        s: facilityId,
        sb1: 'reserve.startTime',
        so1: 'lte',
        s1: moment(endDate).format('YYYY-MM-DD 23:59'),
        sb2: 'reserve.endTime',
        so2: 'gte',
        s2: moment(startDate).format('YYYY-MM-DD 00:00'),
        sb3: 'reserve.status',
        so3: 'eq',
        s3: '1,2,3',
        ...(resourceIds?.length
          ? {sb4: 'res.id', so4: 'in', s4: resourceIds.join(',')}
          : {}),
        ob: 'reserve.startTime',
        o: 'a',
        p: 0,
        t: 500,
      },
      { facility_id: facilityId },
    );
    return response?.data ?? [];
  } catch (err) {
    Logger({ data: err, code: 'get bulk schedule conflicts action' });
    return [];
  }
};

/* --------------------  get my reservations action  -------------------- */
export const getMyReservationsAction = async ({
  facilityId,
  courtId,
  date,
  page = 0,
  limit = 50,
  past,
  signal,
}: {
  facilityId: number;
  courtId?: string;
  date?: string;
  page?: number;
  limit?: number;
  past?: boolean;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get('/reservation/my-reservations', {
      p: page,
      t: limit,
      sb: 'res.facilityId',
      so: 'eq',
      s: facilityId,
      sb1: 'res.id',
      s1: courtId,
      sb2: 'reserve.startTime',
      so2: 'gt',
      s2: date ? moment(date).format('YYYY-MM-DD 00:00') : '',
      sb6: 'reserve.startTime',
      so6: 'lt',
      s6: date ? moment(date).format('YYYY-MM-DD 23:59') : '',
      sb3: 'res.typeId',
      so3: 'eq',
      s3: 1,
      sb5: 'reserve.status',
      so5: 'ne',
      s5: 0,
      excludeInstructorRole: 1,
      excludeLessons: 1,
      ...(past ? {past: 1} : {}),
      ob: 'reserve.startTime',
      o: 'd',
    }, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get my reservations action' });
    return null;
  }
};

/* --------------------  get resource court action  -------------------- */
export const getResourcesCourtsAction = async ({
  clubId,
  signal,
}: {
  clubId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/resource',
      {
        sb: 'res.facilityId',
        so: 'eq',
        s: clubId,
        sb1: 'res.typeId',
        so1: 'eq',
        s1: 1,
        ob: 'res.order',
        o: 'a',
      },
      { facility_id: clubId },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get resource action' });
    throw err;
  }
};

/* -------------------- get reservation tab counts action  -------------------- */
export const getReservationCountsAction = async ({
  clubId,
 
  dateScope,
  statusScope,
  signal,
}: {
  clubId: number;
  dateScope?: 'all';
  statusScope?: 'all';
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/reservation/counts',
      { date: dateScope, status: statusScope },
      { facility_id: clubId },
      signal,
    );
    if (response?.data) {
      return response.data as { courts: number; lessons: number; rentals: number };
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation counts action' });
    throw err;
  }
};

/* --------------------  get resources rentals action  -------------------- */
export const getResourcesRentalsAction = async ({ clubId }: { clubId: number }) => {
  try {
    const response = await API.get(
      '/resource',
      {
        sb: 'res.facilityId',
        so: 'eq',
        s: clubId,
        sb1: 'res.typeId',
        so1: 'ne',
        s1: 1,
        sb2: 'res.status',
        s2: 1,
      },
      {
        facility_id: clubId,
      },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get resources rentals action' });
    throw err;
  }
};

/* --------------------  sports action  -------------------- */
export const getSportsAction = async () => {
  try {
    const response = await API.get('/lookup/sport');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get sports action' });
    throw err;
  }
};

/* --------------------  genders action  -------------------- */
export const getGendersAction = async () => {
  try {
    const response = await API.get('/lookup/gender');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get genders action' });
    throw err;
  }
};

/* --------------------  sports level action  -------------------- */
export const getSportsLevelAction = async () => {
  try {
    const response = await API.get('/lookup/level', { p: 0, t: 1000 });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get sports level action' });
    throw err;
  }
};

/* --------------------  court material action  -------------------- */
export const getCourtMaterialsAction = async () => {
  try {
    const response = await API.get('/lookup/court_material/');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get court materials action' });
    throw err;
  }
};

/* --------------------  amenities action  -------------------- */
export const getAmenitiesAction = async () => {
  try {
    const response = await API.get('/lookup/amenity');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get amenities action' });
    throw err;
  }
};

/* --------------------  contact us action  -------------------- */
export const contactUsAction = async (
  name: string,
  email: string,
  body: string,
) => {
  try {
    const response = await API.post('/comment/anonymous/app/1', {
      site: 'courtmatch',
      name,
      email,
      body,
    });
    if (response?.data) {
      return true;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'contact us action' });
    throw err;
  }
};

/* --------------------  book a demo (club signup) request  -------------------- */
export const bookDemoAction = async (data: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  details?: string;
}) => {
  try {
    const body = JSON.stringify({
      site: 'courtmatch',
      name: `${data.firstName} ${data.lastName}`,
      email: data.email,
      phone: data.phone,
      company: data.company,
      message: data.details || 'Book a Demo request',
    });
    const response = await API.post('/comment/anonymous/app/1', { body });
    if (response?.status && response.status.toString().startsWith('2')) {
      return true;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'book demo action' });
    return false;
  }
};

/* --------------------  contact us settings  -------------------- */
export const getContactUsSettings = async (facilityId: number) => {
  try {
    const response = await API.get(`/facility/${facilityId}/contact-us/settings`);
    return response?.data ?? null;
  } catch (err) {
    return null;
  }
};

export const sendContactUsMessage = async (
  facilityId: number,
  data: {
    name: string;
    email: string;
    subject: string;
    message: string;
    recipient: 'club' | 'courtmatch';
  },
) => {
  const response = await API.post(`/facility/${facilityId}/contact-us/message`, data);
  return response?.data;
};

export const getFacilityCheckins = async (
  facilityId: number,
  date?: string,
  signal?: AbortSignal,
  limit = 100,
) => {
  try {
    const day = date ? moment(date, 'YYYY-MM-DD') : null;
    const response = await API.get(
      '/facility/checkins',
      {
        ...(day?.isValid()
          ? {
              startDate: day.clone().startOf('day').unix(),
              endDate: day.clone().endOf('day').unix(),
            }
          : {}),
        p: 0,
        t: limit,
      },
      { facility_id: facilityId },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get checkins action' });
    throw err;
  }
};

export const getFacilityMemberAction = async ({
  clubId,
  userId,
}: {
  clubId: number;
  userId: number;
}) => {
  try {
    const response = await API.get(
      '/facility/members',
      {
        s3: userId,
        sb3: 'usr_fclt.userId',
        so3: 'eq',
        ob: 'usr_fclt.createdAt',
        o: 'd',
      },
      {
        facility_id: clubId,
      },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility members action' });
    throw err;
  }
};
/* --------------------  events action  -------------------- */
export type GetProgramsFilters = {
  status?: 1 | 2; // 1 Published, 2 Draft
  dateTo?: string;
  sportId?: number;
  isAdmin?: boolean;
  page?: number;
  pageSize?: number;
};

export const getProgramsAction = async (
  facilityId: number,
  event?: number,
  recurring?: boolean,
  date?: string,
  signal?: AbortSignal,
  filters?: GetProgramsFilters,
) => {
  try {
    const status = filters?.status;
    const isAdmin = filters?.isAdmin ?? false;
    // Drafts have no meaningful end date to filter on, so the date-from
    // clause is skipped entirely when explicitly browsing drafts.
    const skipDateFrom = status === 2;
    const response = await API.get('/event', {
      p: filters?.page ?? 0,
      t: filters?.pageSize ?? 100,
      topLevelOnly: 1,
      latt: '34.052235',
      long: '-118.243683',
      sb: skipDateFrom ? undefined : 'evnt.endDateString',
      s: skipDateFrom
        ? undefined
        : date
          ? moment(date).hour(0).minute(0).second(0).format('YYYY-MM-DD HH:mm')
          : moment().hour(0).minute(0).second(0).format('YYYY-MM-DD HH:mm'),
      so: skipDateFrom ? undefined : 'gte',
      sb7: filters?.dateTo ? 'evnt.endDateString' : undefined,
      s7: filters?.dateTo ? moment(filters.dateTo).hour(23).minute(59).second(59).format('YYYY-MM-DD HH:mm:ss') : undefined,
      so7: filters?.dateTo ? 'lte' : undefined,
      sb2: 'evnt.eventCategoryId',
      s2: 4,
      so2: 'eq',
      // Non-admins only ever see published programs. Admins with no status
      // chosen see everything, drafts included (df=1 prepends drafts).
      sb3: !isAdmin || status ? 'evnt.status' : undefined,
      s3: status ?? (isAdmin ? undefined : 1),
      so3: !isAdmin || status ? 'eq' : undefined,
      df: isAdmin && !status ? 1 : undefined,
      includeCancelled: isAdmin ? 1 : undefined,
      sb6: 'evnt.facilityId',
      s6: facilityId,
      so6: 'eq',
      sb4: 'evnt.facilityEventTypeId',
      s4: event,
      so4: 'eq',
      sb5: 'evnt.recurring',
      s5: recurring ? 1 : null,
      so5: 'eq',
      sb8: 'evnt.sportId',
      s8: filters?.sportId,
      so8: filters?.sportId ? 'eq' : undefined,
      o: 'd',
      ob: 'evnt.createdAt',
    }, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get programs action' });
    throw err;
  }
};

export const addLeagueScoreAction = async (data: any) => {
  try {
    const response = await API.post(
      '/event/' + data.id + '/game/team/score',
      data.data,
    );
    if (response) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get league action' });
    throw err;
  }
};

export const getLeagueAction = async (leagueId: number) => {
  try {
    const response = await API.get('/event/' + leagueId);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get league action' });
    throw err;
  }
};
export const generateProgramPublicLinkAction = async ({ eventId }: { eventId: number }) => {
  try {
    const response = await API.post('/event/' + eventId + '/public-link', {});
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'generate program public link action' });
    throw err;
  }
};

export const generateEventAccessLinkAction = async ({
  eventId,
  password,
}: {
  eventId: number | string;
  password?: string;
}) => {
  try {
    const response = await API.post('/event/' + eventId + '/link-access', { password });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'generate event access link action' });
    throw err;
  }
};

export const verifyEventLinkAccessAction = async ({
  token,
  password,
}: {
  token: string;
  password: string;
}) => {
  try {
    const response = await API.post(
      '/event/link-access/' + encodeURIComponent(token) + '/verify',
      { password },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'verify event link access action' });
    throw err;
  }
};

export const getPublicProgramAction = async (token: string) => {
  try {
    const response = await API.get('/public/program/' + token);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get public program action' });
    throw err;
  }
};

export const getPublicProgramWaiverAction = async (token: string) => {
  try {
    const response = await API.get('/public/program/' + token + '/waiver');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get public program waiver action' });
    throw err;
  }
};

export const enrollPublicProgramAction = async (token: string, payload: any) => {
  try {
    const response = await API.post('/public/program/' + token + '/enroll', payload);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'enroll public program action' });
    throw err;
  }
};
export const getLeaguesAction = async (
  facilityId: number,
  sport: number,
  date: string,
  includeDrafts: boolean = false,
  signal?: AbortSignal,
  filters?: { status?: number; type?: string; gender?: string },
) => {
  // Cutoff = start of the selected day (or today). We keep events that either
  // end on/after this cutoff OR have no end date at all (open-ended events).
  const cutoffMoment = date
    ? moment(date).hour(0).minute(0).second(0)
    : moment().hour(0).minute(0).second(0);
  const cutoffUnix = cutoffMoment.unix();

  const fetchByStatus = async (status: number) => {
    // Server-side endDateString lower bound, matching the web version's query —
    // events with no end date (open-ended) are still filtered client-side below,
    // since a strict gte comparison would otherwise exclude NULL end dates.
    const response = await API.get('/event', {
      p: 0,
      t: 500,
      latt: '34.052235',
      long: '-118.243683',
      sb: 'evnt.eventCategoryId',
      s: 6,
      so: 'eq',
      // Only bound published (status 1) by endDateString — drafts (status 2) have
      // no reliable end date to filter on and should always be returned.
      ...(status !== 2 ? { sb2: 'evnt.endDateString', s2: cutoffMoment.format('YYYY-MM-DD 00:00'), so2: 'gte' } : {}),
      sb3: 'evnt.status',
      s3: status,
      so3: 'eq',
      sb6: 'evnt.facilityId',
      s6: facilityId,
      so6: 'eq',
      ...(sport ? { sb4: 'evnt.sportId', s4: sport, so4: 'eq' } : {}),
      // 'league' | 'ladder' | 'tournament' — same literal saved by AddEditLeague on create.
      ...(filters?.type ? { sb5: 'evnt.leagueType', s5: filters.type, so5: 'eq' } : {}),
      ...(filters?.gender ? { sb7: 'evnt.genderCode', s7: filters.gender, so7: 'eq' } : {}),
      o: 'a',
      ob: 'evnt.startDate'
    }, {}, signal);
    return response?.data || null;
  };

  // Keep events that have no end date, or whose end date is on/after the cutoff.
  const filterByEndDate = (items: any[] = []) =>
    items.filter(ev => !ev?.endDate || Number(ev.endDate) >= cutoffUnix);

  try {
    
    if (filters?.status && (filters.status !== 2 || includeDrafts)) {
      const result = await fetchByStatus(filters.status);
      if (!result) {
        return false;
      }
      return { ...result, data: filterByEndDate(result.data) };
    }
    if (!includeDrafts) {
      const published = await fetchByStatus(1);
      if (!published) {
        return false;
      }
      return { ...published, data: filterByEndDate(published.data) };
    }
    // Admins/owners also see draft (status 2) leagues so they can edit/publish.
    // Fetched in parallel with published — these are independent requests.
    const [published, drafts, cancelled] = await Promise.all([
      fetchByStatus(1),
      fetchByStatus(2),
      fetchByStatus(0).catch(() => null),
    ]);
    if (!published && !drafts) {
      return false;
    }
    return {
      ...(published || drafts),
      data: filterByEndDate([
        ...(drafts?.data || []),
        ...(published?.data || []),
        ...(cancelled?.data || []),
      ]),
    };
  } catch (err) {
    Logger({ data: err, code: 'get leagues action' });
    throw err;
  }
};

export const LEAGUES_PAGE_SIZE = 50;

export type LeaguesTab = 'upcoming' | 'past';

export type LeaguesTabParams = {
  facilityId: number;
  tab: LeaguesTab;
  sport?: number | null;
  date?: string | null;
  status?: number;
  type?: string;
  gender?: string;
  isAdmin?: boolean;
  page?: number;
  pageSize?: number;
};

const buildLeaguesTabQuery = ({
  facilityId,
  tab,
  sport,
  date,
  status,
  type,
  gender,
  isAdmin,
  page = 0,
  pageSize = LEAGUES_PAGE_SIZE,
}: LeaguesTabParams) => ({
  p: page,
  t: pageSize,
  latt: '34.052235',
  long: '-118.243683',
  asOf: (date ? moment(date) : moment()).startOf('day').format('YYYY-MM-DD HH:mm'),
  topLevelOnly: 1,
  sb2: 'evnt.eventCategoryId',
  s2: 6,
  so2: 'eq',
  ...(status
    ? { sb3: 'evnt.status', s3: status, so3: 'eq' }
    : isAdmin
      ? { df: 1, includeCancelled: 1 }
      : { sb3: 'evnt.status', s3: 1, so3: 'eq' }),
  sb6: 'evnt.facilityId',
  s6: facilityId,
  so6: 'eq',
  ...(sport ? { sb4: 'evnt.sportId', s4: sport, so4: 'eq' } : {}),
  ...(type ? { sb5: 'evnt.leagueType', s5: type, so5: 'eq' } : {}),
  ...(gender ? { sb8: 'evnt.genderCode', s8: gender, so8: 'eq' } : {}),
  o: tab === 'past' ? 'd' : 'a',
  ob: 'evnt.startDate',
});

const leaguesTabPath = (tab: LeaguesTab, status?: number) =>
  status === 2 && tab === 'upcoming'
    ? '/event'
    : tab === 'past'
      ? '/event/past'
      : '/event/upcoming';

/** Paginated leagues/ladders/tournaments for one tab, via the same split endpoints the web uses. */
export const getLeaguesTabAction = async (
  params: LeaguesTabParams,
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get(
      leaguesTabPath(params.tab, params.status),
      buildLeaguesTabQuery(params),
      {},
      signal,
    );
    return response?.data || null;
  } catch (err) {
    Logger({ data: err, code: 'get leagues tab action', toast: false });
    throw err;
  }
};

/** Total event count for one tab (matches the web's Upcoming/Past badges). */
export const getLeaguesTabCountAction = async (
  params: LeaguesTabParams,
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get(
      `/event/${params.tab}/count`,
      { ...buildLeaguesTabQuery({ ...params, page: 0 }), df: undefined },
      {},
      signal,
    );
    const count = Number(response?.data?.count);
    return Number.isFinite(count) ? count : null;
  } catch (err) {
    Logger({ data: err, code: 'get leagues tab count action', toast: false });
    return null;
  }
};

export const PROGRAMS_PAGE_SIZE = 50;

export type ProgramsTabFilters = {
  date?: string | null;
  dateTo?: string | null;
  event?: number | null;
  recurring?: boolean | null;
  sport?: number | null;
  status?: 1 | 2 | null;
};

export type ProgramsTabParams = ProgramsTabFilters & {
  facilityId: number;
  tab: LeaguesTab;
  isAdmin?: boolean;
  page?: number;
  pageSize?: number;
};

const buildProgramsTabQuery = ({
  facilityId,
  tab,
  date,
  dateTo,
  event,
  recurring,
  sport,
  status,
  isAdmin,
  page = 0,
  pageSize = PROGRAMS_PAGE_SIZE,
}: ProgramsTabParams) => {
  const isDraft = status === 2;
  return {
    p: page,
    t: pageSize,
    topLevelOnly: 1,
    latt: '34.052235',
    long: '-118.243683',
    asOf: moment().startOf('day').format('YYYY-MM-DD HH:mm'),
    ...(!isDraft && date
      ? {
          sb: 'evnt.endDateString',
          s: moment(date).startOf('day').format('YYYY-MM-DD HH:mm'),
          so: 'gte',
        }
      : {}),
    ...(!isDraft && dateTo
      ? {
          sb7: 'evnt.endDateString',
          s7: moment(dateTo).endOf('day').format('YYYY-MM-DD HH:mm'),
          so7: 'lte',
        }
      : {}),
    sb2: 'evnt.eventCategoryId',
    s2: 4,
    so2: 'eq',
    ...(status
      ? { sb3: 'evnt.status', s3: status, so3: 'eq' }
      : isAdmin
        ? { df: 1, includeCancelled: 1 }
        : { sb3: 'evnt.status', s3: 1, so3: 'eq' }),
    sb6: 'evnt.facilityId',
    s6: facilityId,
    so6: 'eq',
    ...(event ? { sb4: 'evnt.facilityEventTypeId', s4: event, so4: 'eq' } : {}),
    ...(recurring ? { sb5: 'evnt.recurring', s5: 1, so5: 'eq' } : {}),
    ...(sport ? { sb8: 'evnt.sportId', s8: sport, so8: 'eq' } : {}),
    o: tab === 'past' ? 'd' : 'a',
    ob: 'evnt.startDate',
  };
};

/** Paginated programs for one tab, via the same split endpoints the web uses. */
export const getProgramsTabAction = async (
  params: ProgramsTabParams,
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get(
      leaguesTabPath(params.tab, params.status ?? undefined),
      buildProgramsTabQuery(params),
      {},
      signal,
    );
    return response?.data || null;
  } catch (err) {
    Logger({ data: err, code: 'get programs tab action', toast: false });
    throw err;
  }
};

/** Total program count for one tab (matches the web's Upcoming/Past badges). */
export const getProgramsTabCountAction = async (
  params: ProgramsTabParams,
  signal?: AbortSignal,
) => {
  try {
    const response = await API.get(
      `/event/${params.tab}/count`,
      { ...buildProgramsTabQuery({ ...params, page: 0 }), df: undefined },
      {},
      signal,
    );
    const count = Number(response?.data?.count);
    return Number.isFinite(count) ? count : null;
  } catch (err) {
    Logger({ data: err, code: 'get programs tab count action', toast: false });
    return null;
  }
};

/* --------------------  get matches action  -------------------- */
export const getMatchesAction = async (
  facilityId: number,
  date?: string,
  sport?: number,
  levelFrom?: number,
  levelTo?: number,
  type?: number,
  page: number = 0,
  limit: number = 50,
  signal?: AbortSignal,
  singleDay: boolean = true,
) => {
  try {
    const types = [
      { id: 1, name: "Men's singles", gender: 'M', size: 1 },
      { id: 2, name: "Men's doubles", gender: 'M', size: 2 },
      { id: 3, name: "Women's singles", gender: 'F', size: 1 },
      { id: 4, name: "Women's doubles", gender: 'F', size: 2 },
      { id: 5, name: 'Mixed singles', gender: 'A', size: 1 },
      { id: 6, name: 'Mixed doubles', gender: 'A', size: 2 },
    ];

    const params: any = {
      p: page,
      t: limit,
      latt: '34.052235',
      long: '-118.243683',
      sb: 'evnt.endDateString',
      s: date ? moment(date).hour(0).minute(0).second(0).format('YYYY-MM-DD HH:mm') : moment().hour(0).minute(0).second(0).format('YYYY-MM-DD HH:mm'),
      so: 'gte',
      sb2: 'evnt.eventCategoryId',
      s2: 7,
      so2: 'eq',
      sb3: 'evnt.status',
      s3: 1,
      so3: 'eq',
      sb6: 'evnt.facilityId',
      s6: facilityId,
      so6: 'eq',
      o: 'd',
      ob: 'evnt.startDate',
    };

  
    if (singleDay) {
      params.sb4 = 'evnt.endDateString';
      params.s4 = date
        ? moment(date).hour(23).minute(59).second(59).format('YYYY-MM-DD HH:mm')
        : moment().hour(23).minute(59).second(59).format('YYYY-MM-DD HH:mm');
      params.so4 = 'lte';
    }

    if (sport) {
      params.sb7 = 'evnt.sportId';
      params.s7 = sport;
      params.so7 = 'eq';
    }

    // Level range filter: event's [levelMinId, levelMaxId] overlaps [levelFrom, levelTo]
    if (levelFrom != null && levelFrom !== undefined) {
      params.sb5 = 'evnt.levelMaxId';
      params.s5 = levelFrom;
      params.so5 = 'gte';
    }
    if (levelTo != null && levelTo !== undefined) {
      params.sb8 = 'evnt.levelMinId';
      params.s8 = levelTo;
      params.so8 = 'lte';
    }

    if (type) {
      const typeData = types.find(x => x.id == type);
      if (typeData) {
        params.sb9 = 'evnt.teamSize';
        params.s9 = typeData.size;
        params.so9 = 'eq';
        params.sb1 = 'evnt.genderCode';
        params.s1 = typeData.gender;
        params.so1 = 'eq';
      }
    }

    const response = await API.get('/event', params, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get matches action' });
    throw err;
  }
};

/* -------------------- get rentals reservation action  -------------------- */
export const getReservationRentalsAction = async ({
  clubId,
  userId,
  timestamp,
  endTimestamp,
  signal,
}: {
  clubId: number;
  userId?: number;
  timestamp: number;
  endTimestamp?: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/reservation',
      {
        p: 0,
        t: 100,
        sb: 'res.facilityId',
        so: 'eq',
        s: clubId,
        sb1: 'res.id',
        sb2: 'reserve.startTime',
        so2: 'gt',
        s2: timestamp,
        sb3: 'res.typeId',
        so3: 'ne',
        s3: 1,
        // userId is only set for a member's own rentals; admin sees the
        // whole facility's rentals, matching the web admin rental table.
        ...(userId
          ? { sb4: 'reserve.userId', so4: 'eq', s4: userId }
          : {}),
        ...(endTimestamp
          ? { sb5: 'reserve.startTime', so5: 'lt', s5: endTimestamp }
          : {}),
        // Web's default admin view excludes only Failed(0), so Canceled(-1)
        // rentals still show with a "Canceled" badge — match that here,
        // otherwise the backend's own default hides them.
        sb6: 'reserve.status',
        so6: 'ne',
        s6: 0,
        ob: 'reserve.id',
        o: 'd',
      },
      {
        facility_id: clubId,
      },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation rentals action' });
    throw err;
  }
};

/* -------------------- get rental free session status action  -------------------- */
export const getRentalFreeSessionStatusAction = async ({
  clubId,
  resourceId,
  date,
  userId,
  signal,
}: {
  clubId: number;
  resourceId: number;
  date: string;
  userId?: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/reservation/rental-free-sessions',
      { resourceId, date, ...(userId ? { userId } : {}) },
      { facility_id: clubId },
      signal,
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'get rental free session status action' });
    return undefined;
  }
};

/* -------------------- get all reservation data action  -------------------- */
export const getAllReservationDataAction = async ({
  startDate,
  endDate,
  signal,
}: {
  startDate: string;
  endDate: string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get('/reservation/alldata', {
      startDate,
      endDate,
      eventCategoryId: 4,
    }, {}, signal);
    if (response?.data?.data) {
      return {
        items: response.data.data as any[],
        userInfos: response.data.config?.userInfo ?? [],
      };
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get all reservation data action' });
    return null;
  }
};

/* -------------------- get court times action  -------------------- */
export const getReservedCourtTimesAction = async ({
  startTime,
  endTime,
}: {
  startTime: string;
  endTime: string;
}) => {
  try {
    const response = await API.get('/reservation/alldata', {
      startDate: startTime,
      endDate: endTime,
      eventCategoryId: 4,
    });
    if (response?.data?.data) {
      return response.data.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reserved court times action' });
    throw err;
  }
};

export type ProgramRescheduleInfo = {
  count: number;
  recurringId: number;
  cutoff: string;
  lastOccurrenceDate: string | null;
};

/** Web-parity impact metadata used before rescheduling a recurring program. */
export const getProgramRescheduleInfoAction = async (
  eventId: number,
): Promise<ProgramRescheduleInfo | null> => {
  try {
    const response = await API.get('/event/reschedule-info/' + eventId);
    const data = response?.data?.data ?? response?.data;
    if (!data) return null;
    return {
      count: Number(data.count ?? 0),
      recurringId: Number(data.recurringId ?? eventId),
      cutoff: String(data.cutoff ?? ''),
      lastOccurrenceDate: data.lastOccurrenceDate ?? null,
    };
  } catch (err) {
    Logger({data: err, code: 'get program reschedule info action'});
    return null;
  }
};

export const getFacilityAction = async (id: number) => {
  try {
    const response = await API.get('/facility/' + id);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility action' });
    throw err;
  }
};


export const createFacilityProgramTypeAction = async (
  facilityId: number,
  name: string,
) => {
  try {
    const response = await API.post('/facility/eventType', { facilityId, name });
    return !!response;
  } catch (err) {
    Logger({ data: err, code: 'create facility program type action' });
    return undefined;
  }
};

export const deleteFacilityProgramTypeAction = async (id: number) => {
  try {
    const response = await API.delete(`/facility/eventType/${id}`);
    return !!response;
  } catch (err) {
    Logger({ data: err, code: 'delete facility program type action' });
    return undefined;
  }
};

/* -------------------- update facility calendar colors action  -------------------- */
export const updateFacilityCalendarColorsAction = async (
  facilityId: number,
  calendarColors: CalendarColorConfig,
) => {
  try {
    const response = await API.put('/facility', {
      id: facilityId,
      calendarColors: JSON.stringify(calendarColors),
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'update facility calendar colors action' });
    return undefined;
  }
};

/* -------------------- get facility members action  -------------------- */

export const getFacilityMembersSearchAction = async ({
  clubId,
  query,
  signal,
}: {
  clubId: number;
  query: any;
  signal: any;
}) => {
  try {
    const response = await API.get(
      '/facility/members',
      {
        s: 1,
        sb: 'usr_fclt.confirmed',
        so: 'eq',
        s3: 1,
        sb3: 'usr_fclt.status',
        so3: 'eq',
        s4: `*${String(query ?? '').trim().split(/\s+/).join('*')}*`,
        sb4: "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName , usr.email , usr_fclt.memberId",
        so4: 'l',
        s2: clubId,
        sb2: 'usr_fclt.facilityId',
        so2: 'eq',
        ob: 'usr_fclt.createdAt',
        o: 'd',
      },
      {
        facility_id: clubId,
      },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility members action' });
    throw err;
  }
};

export const getGuestMemberIdsAction = async ({
  clubId,
  userIds,
  signal,
}: {
  clubId: number;
  userIds: number[];
  signal?: AbortSignal;
}): Promise<number[]> => {
  if (!clubId || userIds.length === 0) {
    return [];
  }
  const response = await API.get(
    '/facility/members',
    {
      s: clubId,
      sb: 'usr_fclt.facilityId',
      so: 'eq',
      s2: 11,
      sb2: 'usr_fclt.roleId',
      so2: 'eq',
      s3: userIds.join(','),
      sb3: 'usr_fclt.userId',
      so3: 'in',
      t: userIds.length,
    },
    {facility_id: clubId},
    signal,
  );
  const rows = Array.isArray(response?.data?.data) ? response.data.data : [];
  return rows.map((r: any) => Number(r.userId ?? r.id)).filter(Number.isFinite);
};

export const getFacilityMembersAction = async ({
  clubId,
  signal,
  search,
}: {
  clubId: number;
  signal?: AbortSignal;
  search?: string;
}) => {
  try {
    const response = await API.get(
      '/facility/members',
      {
        s: 1,
        sb: 'usr_fclt.confirmed',
        so: 'eq',
        s2: clubId,
        sb2: 'usr_fclt.facilityId',
        so2: 'eq',
        ...(search
          ? {
              s3: `*${search}*`,
              sb3: "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName , usr.email , usr_fclt.memberId",
              so3: 'l',
            }
          : {}),
        ob: 'usr_fclt.createdAt',
        o: 'a',
      },
      {
        facility_id: clubId,
      },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility members action' });
    throw err;
  }
};

/* -------------------- get facility directory (members tab) action  -------------------- */
export const getFacilityDirectoryAction = async ({
  clubId,
  page = 0,
  pageSize = 21,
  sportId,
  favoritesOnly,
  search,
  signal,
}: {
  clubId: number;
  page?: number;
  pageSize?: number;
  sportId?: number | string;
  favoritesOnly?: boolean;
  search?: string;
  signal?: AbortSignal;
}) => {
  try {
    const params = {
      p: page,
      t: pageSize,
      ...(sportId ? { gfSport: sportId } : {}),
      ...(favoritesOnly ? { gfFav: 1 } : {}),
      ...(search
        ? {
            s: `*${search.trim().split(/\s+/).join('*')}*`,
            sb: "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName",
            so: 'l',
          }
        : {}),
    };
    const response = await API.get(
      '/facility/directory',
      params,
      { facility_id: clubId },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility directory action' });
    throw err;
  }
};

/* -------------------- get facility instructors (instructors tab) action  -------------------- */
export const getFacilityInstructorsAction = async ({
  clubId,
  page = 0,
  pageSize = 20,
  sportId,
  favoritesOnly,
  search,
  signal,
}: {
  clubId: number;
  page?: number;
  pageSize?: number;
  sportId?: number | string;
  favoritesOnly?: boolean;
  search?: string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/facility/instructors',
      {
        p: page,
        t: pageSize,
        ...(sportId ? { gfSport: sportId } : {}),
        ...(favoritesOnly ? { gfFav: 1 } : {}),
        ...(search
          ? {
              s: `*${search.trim().split(/\s+/).join('*')}*`,
              sb: "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName",
              so: 'l',
            }
          : {}),
      },
      { facility_id: clubId },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility instructors action' });
    throw err;
  }
};

/* -------------------- follow / unfollow user action  -------------------- */
export const setUserFollowAction = async ({
  userId,
  follow,
}: {
  userId: number;
  follow: boolean;
}) => {
  try {
    const response = await API.post(`/user/${userId}/follow/${follow ? 1 : 0}`);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'set user follow action' });
    throw err;
  }
};

/* -------------------- get member CMR rating stats action  -------------------- */
export const getMemberRatingAction = async ({
  userId,
  sport,
  matchType,
  signal,
}: {
  userId: number | string;
  sport: 'tennis' | 'pickleball' | 'squash';
  matchType: 'singles' | 'doubles';
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/user/${userId}/rating`, { sport, matchType }, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get member rating action' });
    throw err;
  }
};

/* -------------------- get member graded match history action  -------------------- */
export const getMemberMatchHistoryAction = async ({
  userId,
  sport,
  matchType,
  limit = 10,
  page = 0,
  signal,
}: {
  userId: number | string;
  sport: 'tennis' | 'pickleball' | 'squash';
  matchType: 'singles' | 'doubles';
  limit?: number;
  page?: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      `/user/${userId}/matches/history`,
      { sport, matchType, limit, page },
      {},
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get member match history action' });
    throw err;
  }
};

/* -------------------- get member raw matches (past reservations) action  -------------------- */
export const getMemberMatchesAction = async ({
  userId,
  limit = 25,
  page = 0,
  signal,
}: {
  userId: number | string;
  limit?: number;
  page?: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/user/${userId}/matches`, { limit, page }, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get member matches action' });
    throw err;
  }
};

/* -------------------- get member leagues & tournaments action  -------------------- */
export const getMemberLeaguesAction = async ({
  userId,
  signal,
}: {
  userId: number | string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/user/${userId}/leagues`, {}, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get member leagues action' });
    throw err;
  }
};

/* -------------------- get member trophies action  -------------------- */
export const getMemberTrophiesAction = async ({
  userId,
  signal,
}: {
  userId: number | string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/user/${userId}/trophies`, {}, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get member trophies action' });
    throw err;
  }
};

/* -------------------- get member looking-for-players matches action  -------------------- */
export const getLookingForPlayersAction = async ({
  userId,
  signal,
}: {
  userId: number | string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(`/facility/members/${userId}/looking-for-players`, {}, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get looking for players action' });
    throw err;
  }
};

/* -------------------- do-not-match list actions  -------------------- */
export const getDoNotMatchListAction = async ({ signal }: { signal?: AbortSignal } = {}) => {
  try {
    const response = await API.get('/user/do-not-match', {}, {}, signal);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get do not match list action' });
    throw err;
  }
};

export const searchFacilityMembersForDoNotMatchAction = async ({
  clubId,
  query,
  signal,
}: {
  clubId: number;
  query: string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/facility/members',
      {
        s1: 1,
        sb1: 'usr_fclt.confirmed',
        so1: 'eq',
        s2: clubId,
        sb2: 'usr_fclt.facilityId',
        so2: 'eq',
        s3: 0,
        sb3: 'usr_fclt.status',
        so3: 'ne',
        s4: `*${String(query ?? '').trim().split(/\s+/).join('*')}*`,
        sb4: "CONCAT(usr.firstName, ' ', usr.lastName),usr.firstName,usr.lastName , usr.email , usr_fclt.memberId",
        so4: 'l',
        ob: 'usr.firstName',
        o: 'a',
        t: 10,
        p: 0,
      },
      { facility_id: clubId },
      signal,
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'search facility members for do not match action' });
    throw err;
  }
};

export const addToDoNotMatchListAction = async (targetUserId: number | string) => {
  try {
    const response = await API.post(`/user/do-not-match/${targetUserId}`);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add to do not match list action' });
    throw err;
  }
};

export const removeFromDoNotMatchListAction = async (targetUserId: number | string) => {
  try {
    const response = await API.delete(`/user/do-not-match/${targetUserId}`);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'remove from do not match list action' });
    throw err;
  }
};

/* -------------------- get user involved reservations action  -------------------- */
export const getUserInvolvedReservationsAction = async ({
  userId,
  startTime,
  facilityId,
}: {
  userId: number;
  startTime: string;
  facilityId: number;
}) => {
  try {
    const response = await API.get(
      '/reservation/user-involved',
      { userId, startTime },
      { facility_id: facilityId },
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get user involved reservations action' });
    throw err;
  }
};

/* -------------------- get facility member detail action  -------------------- */
export const getFacilityMemberDetailAction = async ({
  clubId,
  userId,
}: {
  clubId: number;
  userId: number;
}) => {
  try {
    const response = await API.get(
      '/facility/members',
      {
        s: userId,
        sb: 'usr_fclt.userId',
        so: 'eq',
        s2: clubId,
        sb2: 'usr_fclt.facilityId',
        so2: 'eq',
      },
      { facility_id: clubId },
    );
    if (response?.data?.data?.[0]) {
      return response.data.data[0];
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get facility member detail action' });
    throw err;
  }
};

/* -------------------- get user profile by id action (admin edit) -------------------- */
export const getUserProfileByIdAction = async (userId: number | string) => {
  try {
    const response = await API.get(`/user/${userId}/info`);
    const data = response?.data;
    return (Array.isArray(data) ? data[0] : data) ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get user profile by id action' });
    return null;
  }
};

/* -------------------- add reservation court action  -------------------- */
export const addReservationCourtAction = async (
  clubId: number,
  body: AddReservationCourtReqType,
) => {
  try {
    const response = await API.post(
      '/reservation',
      { ...body },
      { facility_id: clubId },
    );
    if (response?.data?.id) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add reservation court action' });
    throw err;
  }
};

export const updateReservationCourtAction = async (
  clubId: number,
  body: AddReservationCourtReqType,
) => {
  try {
    const response = await API.put(
      '/reservation',
      { ...body },
      {},
      { facility_id: clubId },
    );

    return response;
  } catch (err) {
    Logger({ data: err, code: 'update reservation court action' });
    throw err;
  }
};

/* -------------------- preview reservation edit action  -------------------- */
export const previewReservationEditAction = async (
  clubId: number,
  id: number,
  body: Record<string, any>,
) => {
  try {
    const response = await API.post(
      `/reservation/${id}/preview-edit`,
      { ...body },
      { facility_id: clubId },
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'preview reservation edit action' });
    throw err;
  }
};

/* -------------------- split reservation edit payment action  -------------------- */
export const initiateReservationEditSplitPaymentAction = async (
  clubId: number,
  id: number,
  body: Record<string, any>,
) => {
  try {
    const response = await API.post(
      `/reservation/${id}/split-edit-payment`,
      { ...body },
      { facility_id: clubId },
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'initiate reservation edit split payment action' });
    throw err;
  }
};

/* -------------------- login google sso action  -------------------- */
export const loginGoogleSSOAction = async (authenticationCode: string) => {
  try {
    const response = await API.post('/user/login/sso/google/app', {
      authenticationCode,
    });
    if (response?.data) {
      return { success: true, data: response.data };
    }
    return { success: false, message: undefined };
  } catch (err: any) {
    Logger({ data: err, code: 'login google sso action', toast: false });
    return { success: false, message: err?.message };
  }
};

/* -------------------- login apple sso action  -------------------- */
export const loginAppleSSOAction = async (authenticationCode: string) => {
  try {
    const response = await API.post('/user/login/sso/apple/app', {
      authenticationCode,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'login apple sso action' });
    throw err;
  }
};

/* -------------------- get sso link action  -------------------- */
export const getSSOLinkAction = async () => {
  try {
    const response = await API.get('/lookup/sso/link');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get sso link action' });
    throw err;
  }
};

export const getLeagueEventsAction = async (id: number, page: number) => {
  try {
    const response = await API.get('/event/' + id + '/games', {
      p: page - 1,
      t: 100,
      o: 'd',
      ob: 'game.createdAt',
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get league events action' });
    throw err;
  }
};

export const getLeaguePlayersScoreboardAction = async (id: number) => {
  try {
    const response = await API.get('/event/' + id + '/players/scores');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get league players scoreboard action' });
    throw err;
  }
};

export const getLeagueTeamsScoreboardAction = async (id: number) => {
  try {
    const response = await API.get('/event/' + id + '/teams/scores');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get league players scoreboard action' });
    throw err;
  }
};

export const updateProgramCapacityAction = async ({
  eventId,
  capacity,
}: {
  eventId: number;
  capacity: number;
}) => {
  try {
    const response = await API.put('/event/' + eventId, { capacity });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'update program capacity action' });
    throw err;
  }
};

/* -------------------- add user to event action  -------------------- */
export const addUserToProgramAction = async ({
  userIds,
  eventId,
  selectedSessionIds,
  selectedLunchIds,
}: {
  userIds: number[];
  eventId: number;
  selectedSessionIds?: number[];
  selectedLunchIds?: number[];
}) => {
  try {
    const body: any = { userIds, eventId };
    if (selectedSessionIds?.length) {
      body.selectedSessionIds = selectedSessionIds;
    }
    if (selectedLunchIds?.length) {
      body.selectedLunchIds = selectedLunchIds;
    }
    const response = await API.post('/event/users/program', body);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add user to event action' });
    throw err;
  }
};

export const removeUserFromProgramAction = async ({
  userIds,
  eventId,
}: {
  userIds: number[];
  eventId: number;
}) => {
  try {
    const response = await API.delete('/event/users/program', {
      userIds,
      eventId,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'remove user from event action' });
    throw err;
  }
};

export const removeUserFromProgramWithRefundAction = async ({
  userIds,
  eventId,
  waiveFee,
  refundSource,
}: {
  userIds: number[];
  eventId: number;
  waiveFee: boolean;
  refundSource: CancellationRefundSource;
}) => {
  try {
    const response = await API.delete('/event/users/program/refund', {
      userIds,
      eventId,
      waiveFee,
      refundSource,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'remove user from program with refund action' });
    throw err;
  }
};

/* -------------------- preview cancellation charge action -------------------- */
export const previewCancellationChargeAction = async ({
  facilityId,
  domain,
  startTime,
  paymentAmount,
}: {
  facilityId: number;
  domain: CancellationDomain;
  startTime: string;
  paymentAmount: number;
}) => {
  try {
    const response = await API.post(
      `/facility/${facilityId}/cancellation-policies/preview`,
      { domain, startTime, paymentAmount },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'preview cancellation charge action' });
    throw err;
  }
};

export const markProgramAttendeesRegisteredAction = async ({
  eventId,
  userIds,
  registered,
}: {
  eventId: number;
  userIds: number[];
  registered: boolean;
}) => {
  try {
    const response = await API.put(`/event/${eventId}/attendees/registered`, {
      userIds,
      registered,
    });
    if (response) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'mark program attendees registered action' });
    throw err;
  }
};

export const checkInEventAttendeeAction = async ({
  eventId,
  userId,
  checkedIn = true,
}: {
  eventId: number;
  userId: number;
  checkedIn?: boolean;
}) => {
  try {
    const response = await API.put(`/event/${eventId}/attendees/${userId}/checkin`, {
      checkedIn,
    });
    return response;
  } catch (err) {
    Logger({ data: err, code: 'check in event attendee action' });
    throw err;
  }
};

export const addUserToLeagueAction = async ({
  clubId,
  userIds,
  eventId,
}: {
  clubId: number;
  userIds: number[];
  eventId: number;
}) => {
  try {
    const response = await API.post(
      '/event/users/league',
      { userIds, eventId },
      {
        facility_id: clubId,
      },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add user to event action' });
    throw err;
  }
};

export const removeUserFromLeagueAction = async ({
  userIds,
  eventId,
}: {
  userIds: number[];
  eventId: number;
}) => {
  try {
    const response = await API.delete('/event/users/league', {
      userIds,
      eventId,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'remove user from event action' });
    throw err;
  }
};

export type CancellationRefundSource =
  | 'club_credit'
  | 'original_card'
  | 'cash'
  | 'external_billing'
  | 'no_refund';

export type CancellationDomain =
  | 'reservation'
  | 'lesson'
  | 'program'
  | 'tournament'
  | 'league'
  | 'ladder';

export const removeUserFromLeagueWithRefundAction = async ({
  userIds,
  eventId,
  waiveFee,
  refundSource,
}: {
  userIds: number[];
  eventId: number;
  waiveFee: boolean;
  refundSource: CancellationRefundSource;
}) => {
  try {
    const response = await API.delete('/event/users/league/refund', {
      userIds,
      eventId,
      waiveFee,
      refundSource,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'remove user from league with refund action' });
    throw err;
  }
};

/* -------------------- add user to event action (for matches)  -------------------- */
export const addUserToEventAction = async ({
  userIds,
  eventId,
}: {
  userIds: number[];
  eventId: number;
  clubId?: number;
}) => {
  try {
    const response = await API.post('/event/users', { userIds, eventId });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'add user to event action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return { error: msg };
  }
};

/* -------------------- remove user from event action (for matches)  -------------------- */
export const removeUserFromMatchAction = async ({
  userIds,
  eventId,
}: {
  userIds: number[];
  eventId: number;
  clubId?: number;
}) => {
  try {
    const response = await API.delete('/event/users', { userIds, eventId });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'remove user from event action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return { error: msg };
  }
};

/* -------------------- join event waitlist action (for matches)  -------------------- */
export const joinEventWaitlistAction = async ({
  userIds,
  eventId,
  autoBook,
}: {
  userIds: number[];
  eventId: number;
  autoBook: boolean;
}) => {
  try {
    const response = await API.post('/event/waitlist', {
      eventId,
      userIds,
      autoBook,
    });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'join event waitlist action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return { error: msg };
  }
};

/* -------------------- get public waitlist settings action -------------------- */
export const getWaitlistSettingsPublicAction = async () => {
  try {
    const response = await API.get('/facility/waitlist-settings/public');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get waitlist settings public action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return { error: msg };
  }
};

/* -------------------- get event waitlist action -------------------- */
export const getEventWaitlistAction = async (eventId: number) => {
  try {
    const response = await API.get(`/event/waitlist/${eventId}`);
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get event waitlist action' });
    return false;
  }
};

/* -------------------- remove user from event waitlist action -------------------- */
export const removeFromWaitlistAction = async ({
  eventId,
  userId,
}: {
  eventId: number;
  userId: number;
}) => {
  try {
    const response = await API.delete(`/event/waitlist/${eventId}/user/${userId}`);
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'remove from waitlist action' });
    throw err;
  }
};

/* -------------------- accept user from event waitlist action -------------------- */
export const acceptFromWaitlistAction = async ({
  eventId,
  userId,
}: {
  eventId: number;
  userId: number;
}) => {
  try {
    const response = await API.put('/event/waitlist/accept', { eventId, userId });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'accept from waitlist action' });
    throw err;
  }
};

/* -------------------- leave event waitlist action (for matches)  -------------------- */
export const leaveEventWaitlistAction = async (eventId: number) => {
  try {
    const response = await API.delete('/event/waitlist/' + eventId);
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'leave event waitlist action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
      return { error: msg };
  }
};

/* -------------------- get available waitlist spots (polling) -------------------- */
export const getAvailableWaitlistSpotAction = async () => {
  try {
    const response = await API.get('/event/waitlist/available');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get available waitlist spot action' });
    return false;
  }
};

/* -------------------- get expired waitlist spots (polling) -------------------- */
export const getExpiredWaitlistSpotAction = async () => {
  try {
    const response = await API.get('/event/waitlist/expired');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get expired waitlist spot action' });
    return false;
  }
};

/* -------------------- dismiss expired waitlist spot -------------------- */
export const dismissExpiredWaitlistSpotAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/waitlist/dismiss-expired', { eventId });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'dismiss expired waitlist spot action' });
    return false;
  }
};

/* -------------------- claim waitlist spot -------------------- */
export const claimWaitlistSpotAction = async (eventId: number) => {
  try {
    // app:true so a paid event returns a PaymentSheet-usable clientSecret
    // (Stripe payment intent) instead of a web Checkout Session URL.
    const response = await API.post('/event/waitlist/claim', {
      eventId,
      app: true,
    });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'claim waitlist spot action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return {
      error: msg,
      statusCode:
        err?.statusCode ?? err?.status ?? err?.response?.status ?? null,
    };
  }
};

/* -------------------- decline waitlist spot -------------------- */
export const declineWaitlistSpotAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/waitlist/decline', { eventId });
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'decline waitlist spot action' });
    return false;
  }
};

/* -------------------- get my lesson waitlist requests (for "Requested" lessons tab) -------------------- */
export const getMyLessonWaitlistAction = async () => {
  try {
    const response = await API.get('/facility/lesson-waitlist/my');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get my lesson waitlist action' });
    return false;
  }
};

/* -------------------- get my lesson waitlist history (for "Requested" lessons tab) -------------------- */
export const getMyLessonWaitlistHistoryAction = async () => {
  try {
    const response = await API.get('/facility/lesson-waitlist/my/history');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'get my lesson waitlist history action' });
    return false;
  }
};

/* -------------------- join/leave reservation action -------------------- */
export const joinReservationAction = async ({ id }: { id: number }) => {
  try {
    const response = await API.post('/reservation/' + id + '/join');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'join reservation action' });
    const status = err?.statusCode ?? err?.status;
    const msg =
      status === 403
        ? "You're not part of this chat."
        : status === 404
        ? 'Reservation not found.'
        : status === 409
        ? 'This reservation has ended or is full.'
        : err?.message ?? 'Something went wrong.';
    return { error: msg };
  }
};

export const leaveReservationAction = async ({ id }: { id: number }) => {
  try {
    const response = await API.delete('/reservation/' + id + '/join');
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'leave reservation action' });
    const status = err?.statusCode ?? err?.status;
    const msg =
      status === 403
        ? "You're not part of this chat."
        : status === 404
        ? 'Reservation not found.'
        : status === 409
        ? 'This reservation has ended or is full.'
        : err?.message ?? 'Something went wrong.';
    return { error: msg };
  }
};

export const updatePaymentAction = async (data: any) => {
  try {
    const response = await API.put(
      '/payment',
      data.payload,
      {},
      {
        facility_id: data.clubId,
      },
    );
    if (response) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'remove user from event action' });
    throw err;
  }
};

/* -------------------- add reservation rental action  -------------------- */
export const addReservationRentalAction = async (clubId: number, body: any) => {
  try {
    const response = await API.post(
      '/reservation',
      { ...body },
      {
        facility_id: clubId,
      },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add reservation rental action' });
    throw err;
  }
};

export const checkinClubAction = async ({
  clubId,
  userId,
  guests = null,
  eventId,
}: {
  clubId: number;
  userId: number;
  guests: any;
  eventId?: number;
}) => {
  try {
    const response = await API.post(
      `/facility/checkin`,
      {
        facilityId: clubId,
        userId,
        guests: guests,
        createdAt: moment().unix(),
        ...(eventId ? { eventId } : {}),
      },
      {
        facility_id: clubId,
      },
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'checkin reservation action' });
    throw err;
  }
};

export const checkinReservationAction = async ({
  clubId,
  lattitude,
  longitude,
  date,
}: {
  clubId: number;
  lattitude: number;
  longitude: number;
  date: string;
}) => {
  try {
    const response = await API.post(
      `/reservation/checkin`,
      {
        lattitude,
        longitude,
        date,
      },
      {
        facility_id: clubId,
      },
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'checkin reservation action' });
    throw err;
  }
};

/* -------------------- cancel reservation action  -------------------- */
export const cancelReservationAction = async ({
  clubId,
  id,
}: {
  clubId: number;
  id: number;
}) => {
  try {
    const response = await API.delete(
      `/reservation/${id}`,
      {
        facility_id: clubId,
      },
      {},
      {
        facility_id: clubId,
      },
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'cancel reservation action' });
    throw err;
  }
};

/* -------------------- cancel reservation with refund action (admin override) -------------------- */
export const cancelReservationWithRefundAction = async (
  reservationId: number,
  data: {
    reason: CancelEventReason;
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  },
) => {
  try {
    const response = await API.put(`/reservation/${reservationId}/cancel-with-refund`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'cancel reservation with refund action' });
    throw err;
  }
};

export type RefundTrackingStatus = 'pending' | 'refunded' | 'partial' | 'waived';

export type ReservationRefundTrackingRow = {
  id: number;
  reservationId: number;
  paymentId: number | null;
  participant: { id: number; userId: number; name: string; profileImage?: string | null };
  paid: number;
  cancellationFee: number;
  refundDue: number;
  amountDue: number;
  handledByUserId: number | null;
  handledByName: string | null;
  status: RefundTrackingStatus;
  refundSource: CancellationRefundSource;
};

/* -------------------- reservation refund tracking (admin) -------------------- */
export const getReservationRefundsAction = async (reservationId: number) => {
  try {
    const response = await API.get(`/reservation/${reservationId}/refunds`);
    if (response?.data) {
      return response.data as { rows: ReservationRefundTrackingRow[] };
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get reservation refunds action' });
    throw err;
  }
};

export const bulkUpdateReservationRefundStatusAction = async (
  reservationId: number,
  data: {
    ids: number[];
    status: RefundTrackingStatus;
    amountRefunded?: number;
    handledByUserId?: number;
  },
) => {
  try {
    const response = await API.put(`/reservation/${reservationId}/refunds/bulk-status`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'bulk update reservation refund status action' });
    throw err;
  }
};

export const updateReservationRefundAction = async (
  reservationId: number,
  refundId: number,
  data: {
    cancellationFee?: number;
    refundDue?: number;
    amountRefunded?: number;
    status: RefundTrackingStatus;
    handledByUserId?: number;
  },
) => {
  try {
    const response = await API.put(`/reservation/${reservationId}/refunds/${refundId}`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update reservation refund action' });
    throw err;
  }
};

export type EventRefundTrackingRow = Omit<ReservationRefundTrackingRow, 'reservationId'> & {
  eventId: number;
};

/* -------------------- event (program) refund tracking (admin) -------------------- */
export const getEventRefundsAction = async (eventId: number, includeSeries?: boolean) => {
  try {
    const response = await API.get(`/event/${eventId}/refunds`, {
      ...(includeSeries === undefined ? {} : { includeSeries }),
    });
    if (response?.data) {
      return response.data as { rows: EventRefundTrackingRow[] };
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get event refunds action' });
    throw err;
  }
};

export const bulkUpdateEventRefundStatusAction = async (
  eventId: number,
  data: {
    ids: number[];
    status: RefundTrackingStatus;
    amountRefunded?: number;
    handledByUserId?: number;
  },
) => {
  try {
    const response = await API.put(`/event/${eventId}/refunds/bulk-status`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'bulk update event refund status action' });
    throw err;
  }
};

export const updateEventRefundAction = async (
  eventId: number,
  refundId: number,
  data: {
    cancellationFee?: number;
    refundDue?: number;
    amountRefunded?: number;
    status: RefundTrackingStatus;
    handledByUserId?: number;
  },
) => {
  try {
    const response = await API.put(`/event/${eventId}/refunds/${refundId}`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update event refund action' });
    throw err;
  }
};

export type FacilityRefundTrackingRow = Omit<ReservationRefundTrackingRow, 'reservationId'> & {
  reservationId?: number;
  eventId?: number;
  domain: string;
  label?: string;
};

/* -------------------- facility-wide refund tracking (admin) -------------------- */
export const getFacilityRefundsAction = async (
  facilityId: number,
  filters: { domain?: string; status?: string } = {},
) => {
  try {
    const response = await API.get(`/event/refunds/facility/${facilityId}`, {
      ...(filters.domain ? { domain: filters.domain } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    });
    if (response?.data) {
      return response.data as { rows: FacilityRefundTrackingRow[]; total?: number };
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility refunds action' });
    throw err;
  }
};

/* -------------------- check in rental action  -------------------- */
export const checkInRentalAction = async ({
  clubId,
  id,
}: {
  clubId: number;
  id: number;
}) => {
  try {
    const response = await API.post(
      `/reservation/rental/${id}/check-in`,
      {},
      {
        facility_id: clubId,
      },
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'check in rental action' });
    throw err;
  }
};

/* -------------------- check out rental action  -------------------- */
export const checkOutRentalAction = async ({
  clubId,
  id,
}: {
  clubId: number;
  id: number;
}) => {
  try {
    const response = await API.post(
      `/reservation/rental/${id}/check-out`,
      {},
      {
        facility_id: clubId,
      },
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'check out rental action' });
    throw err;
  }
};

/* -------------------- resource waitlist actions  -------------------- */
export const getResourceWaitlistStatusAction = async (resourceId: number) => {
  try {
    const response = await API.get(`/resource/waitlist/status/${resourceId}`);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get resource waitlist status action' });
    throw err;
  }
};

export const getMyResourceWaitlistAction = async () => {
  try {
    const response = await API.get('/resource/waitlist/my');
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get my resource waitlist action' });
    throw err;
  }
};

export const joinResourceWaitlistAction = async (data: {
  resourceId: number;
  autoBook?: boolean;
  // Admin-only: add another member to the waitlist on their behalf.
  userId?: number;
}) => {
  try {
    const response = await API.post('/resource/waitlist', data);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'join resource waitlist action' });
    throw err;
  }
};

export const leaveResourceWaitlistAction = async (resourceId: number) => {
  try {
    const response = await API.delete(`/resource/waitlist/${resourceId}`);
    return response;
  } catch (err) {
    Logger({ data: err, code: 'leave resource waitlist action' });
    throw err;
  }
};

/* -------------------- admin: manage resource waitlist -------------------- */
export const getResourceWaitlistAction = async (resourceId: number) => {
  try {
    const response = await API.get(`/resource/waitlist/${resourceId}`);
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get resource waitlist action' });
    throw err;
  }
};

export const acceptResourceWaitlistAction = async (data: {
  resourceId: number;
  userId: number;
}) => {
  try {
    const response = await API.put('/resource/waitlist/accept', data);
  
    return response?.data || true;
  } catch (err) {
    Logger({ data: err, code: 'accept resource waitlist action' });
    throw err;
  }
};

export const removeFromResourceWaitlistAction = async (
  resourceId: number,
  userId: number,
) => {
  try {
    const response = await API.delete(
      `/resource/waitlist/${resourceId}/user/${userId}`,
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'remove from resource waitlist action' });
    throw err;
  }
};

/* -------------------- member: claim/decline/rejoin resource waitlist offer -------------------- */
export const claimResourceWaitlistAction = async (resourceId: number) => {
  try {
    const response = await API.post('/resource/waitlist/claim', { resourceId });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'claim resource waitlist action' });
    throw err;
  }
};

export const declineResourceWaitlistAction = async (resourceId: number) => {
  try {
    const response = await API.post('/resource/waitlist/decline', { resourceId });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'decline resource waitlist action' });
    throw err;
  }
};

export const rejoinResourceWaitlistAction = async (resourceId: number) => {
  try {
    const response = await API.post('/resource/waitlist/rejoin', { resourceId });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'rejoin resource waitlist action' });
    throw err;
  }
};

/* -------------------- join facility action  -------------------- */
export const joinFacilityAction = async ({ id }: { id: number }) => {
  try {
    const response = await API.post(`/facility/${id}/join`);
    return response;
  } catch (err) {
    Logger({ data: err, code: 'join facility action' });
    throw err;
  }
};

/* --------------------  update profile action -------------------- */
export const deleteImageProfile = async () => {
  try {
    const response = await API.delete(
      `/user/profile/image`,
      undefined,
      undefined,
    );
    return response;
  } catch (err) {
    Logger({ data: err, code: 'profile image deleted' });
    throw err;
  }
};
export const updateProfile = async ({
  file,
  phone,
  userId,
  gender,
  sports,
  address,
  lastName,
  firstName,
  birthDate,
}: UpdateProfileReqType) => {
  try {
    const formData = new FormData();

    formData.append('phone', phone);
    formData.append('lastName', lastName);
    formData.append('firstName', firstName);
    formData.append('gender', JSON.stringify(gender));
    formData.append('address', JSON.stringify(address));

    if (birthDate) {
      formData.append('birthDate', birthDate);
    }

    if (file.mime) {
      formData.append('file', {
        uri: file?.path,
        type: file.mime,
        name: 'profile.png',
      });
    }

    if (sports) {
      formData.append('sports', JSON.stringify(sports));
    }

    const response = await API.put(`/user/${userId}`, formData, undefined, {
      'Content-Type': 'multipart/form-data',
    });
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'update profile action' });
    throw err;
  }
};

// Admin editing another member's profile (e.g. instructor). `/user/:id` is
// self-only server-side; admins must hit `/user/:id/update` (gated by the
// AdminUpdateUserProfile permission) instead.
export const adminUpdateUserProfileAction = async ({
  file,
  phone,
  userId,
  gender,
  sports,
  address,
  lastName,
  firstName,
  birthDate,
}: UpdateProfileReqType) => {
  try {
    const formData = new FormData();

    formData.append('phone', phone);
    formData.append('lastName', lastName);
    formData.append('firstName', firstName);
    formData.append('gender', JSON.stringify(gender));
    formData.append('address', JSON.stringify(address));

    if (birthDate) {
      formData.append('birthDate', birthDate);
    }

    if (file.mime) {
      formData.append('file', {
        uri: file?.path,
        type: file.mime,
        name: 'profile.png',
      });
    }

    if (sports) {
      formData.append('sports', JSON.stringify(sports));
    }

    const response = await API.put(`/user/${userId}/update`, formData, undefined, {
      'Content-Type': 'multipart/form-data',
    });
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'admin update user profile action' });
    throw err;
  }
};

/* -------------------- get payment action  -------------------- */
export const getPaymentAction = async ({ facilityId }: { facilityId: number }) => {
  try {
    const response = await API.get('/payment', {
      type: 0,
      facilityId,
      p: 0,
      t: 100,
      sb1: 'pay.created_at',
      so1: 'gt',
      ob: 'pay.id',
      o: 'd',
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get payment action' });
    throw err;
  }
};

export const createGuestMemberAction = async (data: any, clubId?: number) => {
  try {
    const response = await API.post(
      '/user/guest-member',
      data,
      clubId ? { facility_id: clubId } : {},
    );
    return response?.data ?? response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'create guest member action' });
    throw err;
  }
};

export const addUserPassHistory = async (data: any) => {
  try {
    const response = await API.post(`/user/guestpass`, data, {
      facility_id: data.clubId,
    });
    return response;
  } catch (err) {
    Logger({ data: err, code: 'add user pass history action' });
    throw err;
  }
};
export const getUserPassHistory = async (data: any) => {
  try {
    const response = await API.get(
      '/user/guestpass',
      data,
      { facility_id: data.clubId },
    );
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get user pass history action' });
    throw err;
  }
};

/* -------------------- add event action (for matches)  -------------------- */
export const addEventAction = async ({
  clubId,
  data,
}: {
  clubId: number;
  data: FormData;
}) => {
  try {
    const response = await API.post('/event', data, {
      'Content-Type': 'multipart/form-data',
      facility_id: clubId,
    });
    if (response?.data) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add event action' });
    throw err;
  }
};

/* -------------------- edit event action (for matches)  -------------------- */
export const editEventAction = async ({
  clubId,
  eventId,
  data,
}: {
  clubId: number;
  eventId: number | string;
  data: any;
}) => {
  try {
    const isMultipart =
      typeof FormData !== 'undefined' && data instanceof FormData;
    const response = await API.put(
      '/event/' + eventId,
      data,
      {},
      {
        facility_id: clubId,
        ...(isMultipart ? {'Content-Type': 'multipart/form-data'} : {}),
      },
    );
    if (response?.data) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'edit event action' });
    throw err;
  }
};

/* -------------------- publish program action -------------------- */
export const publishProgramAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/' + eventId + '/publish', {});
    if (response?.data) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'publish program action' });
    throw err;
  }
};

/* -------------------- get facility coach action -------------------- */
export const getFacilityCoachAction = async (userId: number | string) => {
  try {
    const response = await API.get('/facility/coach/info', { userId });
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get facility coach action' });
    return null;
  }
};

/* -------------------- get user saved cards action -------------------- */
export const getUserCardsAction = async (memberId: number | string) => {
  try {
    const response = await API.get(`/user/${memberId}/cards`);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get user cards action' });
    return null;
  }
};

/* -------------------- setup a new card (self) action -------------------- */
export const setupSelfCardAction = async () => {
  try {
    const response = await API.post('/user/payment-method/setup-card');
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'setup self card action' });
    return null;
  }
};

/* -------------------- setup a new card for a member (admin) action -------------------- */
export const setupMemberCardAction = async (memberId: number | string) => {
  try {
    const response = await API.post(`/user/${memberId}/cards/setup`);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'setup member card action' });
    return null;
  }
};

/* -------------------- confirm/save a card action -------------------- */
export const confirmUserCardAction = async (
  memberId: number | string,
  data: { customerId: string; paymentMethodId: string },
) => {
  try {
    const response = await API.post(`/user/${memberId}/cards/confirm`, data);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'confirm user card action' });
    return null;
  }
};

/* -------------------- delete a saved card action -------------------- */
export const deleteUserCardAction = async (cardId: number | string) => {
  try {
    const response = await API.delete(`/user/cards/${cardId}`);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'delete user card action' });
    return null;
  }
};

/* -------------------- set a saved card as default action -------------------- */
export const setDefaultUserCardAction = async (cardId: number | string) => {
  try {
    const response = await API.post(`/user/cards/${cardId}/default`);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'set default user card action' });
    return null;
  }
};

/* -------------------- get instructor ranking action -------------------- */
export const getInstructorRankingAction = async (facilityId: number) => {
  try {
    const response = await API.get(
      `/facility/${facilityId}/instructors/ranking`,
    );
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get instructor ranking action' });
    return null;
  }
};

/* -------------------- update instructor ranking action -------------------- */
export const updateInstructorRankingAction = async (
  facilityId: number,
  sportId: number,
  order: number[],
) => {
  try {
    const response = await API.put(`/facility/${facilityId}/instructors/ranking`, {
      sportId,
      order,
    });
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'update instructor ranking action' });
    return null;
  }
};

/* -------------------- get coaches available for a slot action -------------------- */
export const getCoachesAvailableForSlotAction = async (
  facilityId: number,
  params?: Record<string, any>,
) => {
  try {
    const response = await API.get(
      `/facility/${facilityId}/coaches/available-for-slot`,
      params,
    );
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get coaches available for slot action' });
    return null;
  }
};

/* -------------------- get facility available lesson slots action -------------------- */
export const getFacilityAvailableLessonSlotsAction = async (
  facilityId: number,
  params?: Record<string, any>,
) => {
  try {
    const response = await API.get(
      `/facility/${facilityId}/coaches/available-lesson-slots`,
      params,
    );
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get facility available lesson slots action' });
    return null;
  }
};

/* -------------------- create lesson waitlist request action -------------------- */
export const createLessonWaitlistAction = async (
  facilityId: number,
  data: CreateLessonWaitlistReqType,
) => {
  try {
    const response = await API.post(`/facility/${facilityId}/lesson-waitlist`, data);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'create lesson waitlist action' });
    return null;
  }
};

/* -------------------- cancel lesson waitlist request action -------------------- */
export const cancelLessonWaitlistAction = async (id: number) => {
  try {
    const response = await API.delete(`/facility/lesson-waitlist/${id}`);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'cancel lesson waitlist action' });
    return null;
  }
};

/* -------------------- claim lesson waitlist offered spot action -------------------- */
export const claimLessonWaitlistAction = async (
  id: number,
  body?: { savedCardId?: number } | { paymentMethodId: string; customerId: string },
) => {
  try {
    const response = await API.post(`/facility/lesson-waitlist/${id}/claim`, body ?? {});
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'claim lesson waitlist action' });
    const msg =
      err?.message ?? (Array.isArray(err) ? err.join(', ') : null) ?? null;
    return { error: msg };
  }
};

/* -------------------- decline lesson waitlist offered spot action -------------------- */
export const declineLessonWaitlistAction = async (id: number) => {
  try {
    const response = await API.post(`/facility/lesson-waitlist/${id}/decline`);
    return response ?? false;
  } catch (err: any) {
    Logger({ data: err, code: 'decline lesson waitlist action' });
    return false;
  }
};

/* -------------------- upsert facility coach action -------------------- */
export const upsertFacilityCoachAction = async (
  data: UpsertFacilityCoachReqType,
) => {
  try {
    const response = await API.post('/facility/coach/upsert', data);
    return response?.data ?? null;
  } catch (err: any) {
    Logger({ data: err, code: 'upsert facility coach action', toast: false });
    const message =
      err?.message || err?.error || err?.errors?.error || (typeof err === 'string' && err) || null;
    return { error: message };
  }
};

/* -------------------- create bulk scheduling (coach availability) -------------------- */
export const createBulkSchedulingAction = async (
  data: CreateBulkSchedulingReqType,
) => {
  try {
    const response = await API.post('/scheduling/bulk', data);
    return response?.data ?? null;
  } catch (err: any) {
    Logger({ data: err, code: 'create bulk scheduling action', toast: false });
    const message =
      err?.message || err?.error || err?.errors?.error || (typeof err === 'string' && err) || null;
    return { error: message };
  }
};

/* -------------------- delete event action (for matches) -------------------- */
export const deleteEventAction = async ({
  clubId,
  eventId,
}: {
  clubId: number;
  eventId: number;
}) => {
  try {
    const response = await API.delete('/event/delete/' + eventId, {
      facility_id: clubId,
    });
    return response;
  } catch (err) {
    Logger({ data: err, code: 'delete event action' });
    throw err;
  }
};

/* -------------------- tournament actions -------------------- */
export const getSingleEliminationTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/single-elimination',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get single elimination tournament action' });
    return null;
  }
};

export const getDoubleEliminationTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/double-elimination',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get double elimination tournament action' });
    return null;
  }
};

export const getRoundRobinTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/round-robin',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get round robin tournament action' });
    return null;
  }
};

export const getRoundRobinRotateTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/round-robin-rotate',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get round robin rotate tournament action' });
    return null;
  }
};

export const getPlayOffTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/play-off',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get play off tournament action' });
    return null;
  }
};

export const getCalcuttaTournamentAction = async (eventId: number) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/tournament/calcutta',
    );
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get calcutta tournament action' });
    return null;
  }
};

export const getTournamentGamesAction = async (eventId: number) => {
  try {
    const response = await API.get('/event/' + eventId + '/games');
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get tournament games action' });
    return null;
  }
};

export const editGameAction = async (
  gameId: number,
  data: {
    resourceId: number;
    startDate: number;
    endDate: number;
    startDateString: string;
    endDateString: string;
  },
) => {
  try {
    const response = await API.put('/event/game/' + gameId, data);
    if (response?.data) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'edit game action' });
    return null;
  }
};

// Bulk lookup of ACTIVE court reservations linked to tournament games. The
// schedule list reads each scheduled game's court/time from its reservation
// (web parity), not from the game's denormalized fields.
export const getReservationsByGameIdsAction = async (
  gameIds: (number | string)[],
) => {
  try {
    const response = await API.get('/reservation/by-games', {
      ids: (gameIds ?? []).join(','),
    });
    if (response?.data) {
      return response.data as {
        gameId: number;
        id: number;
        resourceId: number;
        startTime: string;
        endTime: string;
      }[];
    }
    return [];
  } catch (err) {
    Logger({ data: err, code: 'get reservations by game ids action' });
    return [];
  }
};

// Single active reservation for a game (used when cancelling a schedule).
export const getReservationByGameIdAction = async (gameId: number) => {
  try {
    const response = await API.get(`/reservation/by-game/${gameId}`);
    if (response?.data) {
      return response.data as {
        id: number;
        resourceId: number;
        startTime: string;
        endTime: string;
      } | null;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'get reservation by game id action' });
    return null;
  }
};

export const addGameScoreToEventAction = async (
  eventId: number,
  game: {
    name: string;
    startDate: number;
    teams: {
      name: string;
      userIds: number[];
      score: { setData: number[] };
    }[];
  },
) => {
  try {
    const response = await API.post('/event/' + eventId + '/game/team/score', {
      game,
    });
    if (response?.data !== undefined) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'add game score to event action' });
    return null;
  }
};

export const submitGameScoreAction = async (
  gameId: number,
  scores: {
    teamId: number;
    setData: number[];
    tiebreakerData?: (number | null)[] | null;
  }[],
  options?: { nonPointTiebreaker?: boolean },
) => {
  try {
    const body: any = { scores };
    if (options?.nonPointTiebreaker != null) {
      body.nonPointTiebreaker = options.nonPointTiebreaker;
    }
    const response = await API.put('/event/score/game/' + gameId, body);
    if (response?.data !== undefined) {
      return response.data;
    }
    return null;
  } catch (err) {
    Logger({ data: err, code: 'submit game score action' });
    return null;
  }
};

export const getCreditBalanceAction = async (
  facilityId: number,
  targetUserId?: number,
): Promise<number> => {
  try {
    const userId = targetUserId ?? store.getState().userReducer.userInfo?.userId;
    const response = await API.get('/credit/balance', {
      userId, facilityId,
    });
    return response?.data?.balance ?? 0;
  } catch (err) {
    Logger({ data: err, code: 'get credit balance action' });
    return 0;
  }
};

export const initiateSplitPaymentAction = async (data: {
  paymentId?: number;
  reservationId?: number;
  eventId?: number;
  creditAmount: number;
  app: boolean;
  selectedSessionIds?: number[];
  selectedLunchIds?: number[];
}): Promise<{ fullyPaidByCredit: boolean; paymentIntent?: string }> => {
  try {
    const response = await API.post('/payment/split', data);
    return response?.data ?? { fullyPaidByCredit: false };
  } catch (err) {
    Logger({ data: err, code: 'initiate split payment action' });
    throw err;
  }
};

export const createCreditPaymentIntentAction = async (
  amount: number,
  facilityId: number,
  userId: number,
  note?: string,
): Promise<{ clientSecret: string }> => {
  try {
    const response = await API.post('/credit/payment-intent', { amount, facilityId, userId, note: note || undefined });
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'create credit payment intent action' });
    throw err;
  }
};

export const addCreditAction = async (data: {
  amount: number;
  note: string;
  paymentIntentId: string;
  facilityId: number;
  userId: number;
}): Promise<any> => {
  try {
    const response = await API.post('/credit/add', { ...data, method: 'pay' });
    if (!response) {
      throw new Error('Failed to record credit');
    }
    return response.data ?? true;
  } catch (err) {
    Logger({ data: err, code: 'add credit action' });
    throw err;
  }
};

export const getCreditHistoryAction = async (
  facilityId: number,
  page: number = 1,
  take: number = 20,
): Promise<{ data: any[]; totalCount: number }> => {
  try {
    const userId = store.getState().userReducer.userInfo?.userId;

    const response = await API.get('/credit/history', {
      userId, facilityId, page, take,
    });
    return {
      data: response?.data?.data ?? [],
      totalCount: response?.data?.config?.pagination?.totalCount ?? 0,
    };
  } catch (err) {
    Logger({ data: err, code: 'get credit history action' });
    return { data: [], totalCount: 0 };
  }
};

export const refundPaymentAction = async (
  paymentId: number,
  data: { amount: number; reason: string; facilityId: number },
): Promise<boolean> => {
  try {
    const response = await API.post(`/payment/${paymentId}/refund`, data);
    return !!(response?.data);
  } catch (err) {
    Logger({ data: err, code: 'refund payment action' });
    return false;
  }
};

/* ==================================================================
 * League / Ladder / Tournament ADMIN management actions
 * (mirror court-reservation-web src/services/Api/Events)
 * ================================================================== */

/* -------------------- create ladder (JSON) -------------------- */
export const addLadderAction = async (data: any) => {
  try {
    const response = await API.post('/event', data);
    if (response?.data) {
      return response;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'add ladder action' });
    return false;
  }
};

/* -------------------- edit ladder -------------------- */
export const editLadderAction = async (eventId: number, data: any) => {
  try {
    const response = await API.put('/event/league/' + eventId, data);
    if (response?.data) {
      return response;
    }
    return false;
  } catch (err: any) {
    if (__DEV__) {
      console.log(
        '[editLadderAction] error:',
        err?.message,
        err?.statusCode ?? err?.status,
      );
    }
    Logger({ data: err, code: 'edit ladder action' });
    return false;
  }
};

/* -------------------- duplicate event -------------------- */
export const duplicateEventAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/' + eventId + '/duplicate', {});
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'duplicate event action' });
    return false;
  }
};

export const getEventPublishConflictsAction = async (
  eventId: number,
  strict = false,
) => {
  try {
    const response: any = await API.get('/event/' + eventId + '/publish-conflicts');
    if (strict && response === undefined) {
      throw new Error('publish conflicts unavailable');
    }
    const list = response?.data ?? response;
    return Array.isArray(list)
      ? list.filter(c => c && typeof c.message === 'string' && c.message.trim() !== '')
      : [];
  } catch (err) {
    Logger({ data: err, code: 'event publish conflicts action' });
    if (strict) throw err;
    return [];
  }
};

/* -------------------- resolve virtual event occurrence -------------------- */
export const resolveEventOccurrenceAction = async (
  occurrenceId: number | string,
) => {
  const response = await API.post(
    '/event/' + occurrenceId + '/resolve-occurrence',
    {},
  );
  return response?.data?.id as number | undefined;
};

/* -------------------- cancel event (delete) -------------------- */
export const cancelEventAction = async (
  eventId: number,
  data: any = { deleteRecurring: 0 },
) => {
  try {
    const response = await API.put('/event/cancel/' + eventId, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'cancel event action' });
    return false;
  }
};

export type CancelEventReason =
  | 'rain_out'
  | 'instructor_unavailable'
  | 'club_decision'
  | 'low_enrollment'
  | 'other';

export const cancelEventWithRefundAction = async (
  eventId: number,
  data: {
    deleteRecurring: number;
    reason: CancelEventReason;
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  },
) => {
  try {
    const response = await API.put(`/event/cancel/${eventId}/with-refund`, data);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'cancel event with refund action' });
    throw err;
  }
};

/* -------------------- event image upload / remove -------------------- */
export const addEventImageAction = async (eventId: number, file: any) => {
  try {
    const form = new FormData();
    form.append('files', file);
    const response = await API.post('/event/' + eventId + '/image', form, {
      'Content-Type': 'multipart/form-data',
    });
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add event image action' });
    return false;
  }
};

export const removeEventImageAction = async (eventId: number, path: string) => {
  try {
    const response = await API.delete('/event/' + eventId + '/image', {
      attachment: { files: [{ path }] },
    });
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'remove event image action' });
    return false;
  }
};

/* -------------------- teams -------------------- */
export const getLeagueTeamsAction = async (eventId: number) => {
  try {
    const response = await API.get('/event/' + eventId + '/teams');
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get league teams action' });
    return null;
  }
};

export const addLeagueTeamAction = async (eventId: number, data: any) => {
  try {
    const response = await API.post('/event/' + eventId + '/team', data);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add league team action' });
    return false;
  }
};

export const updateLeagueTeamAction = async (teamId: number, data: any) => {
  try {
    const response = await API.put('/event/team/' + teamId, data);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update league team action' });
    return false;
  }
};

export const delTeamFromLeagueAction = async (teamId: number) => {
  try {
    const response = await API.delete('/event/team/' + teamId);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'del team from league action' });
    return false;
  }
};

export const addUserToTeamAction = async (
  teamId: number,
  userId: number,
  rosterSlot?: number,
) => {
  try {
    const response = await API.post(
      '/event/team/' + teamId + '/user/' + userId,
      rosterSlot != null ? { rosterSlot } : {},
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add user to team action' });
    return false;
  }
};

export const delUserFromTeamAction = async (teamId: number, userId: number) => {
  try {
    const response = await API.delete(
      '/event/team/' + teamId + '/user/' + userId,
    );
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'del user from team action' });
    return false;
  }
};

export const generateLeagueTeamsAction = async (
  eventId: number,
  data: {numberOfTeams: number},
) => {
  try {
    const response = await API.post('/event/' + eventId + '/teams/generate', data);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'generate league teams action' });
    return false;
  }
};

// Web parity: auto-fired once (client-guarded) when the Schedule tab has 0
// games — builds the full round-robin bracket server-side (auto-creating
// 1-player "teams" for singles leagues that don't have teams yet).
export const generateLeagueScheduleAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/' + eventId + '/schedule/generate', {});
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'generate league schedule action' });
    return false;
  }
};

// Web parity: for singles leagues, called right before schedule/generate so
// every player has a 1-player "team" to be paired into matches.
export const autoAssignLeagueTeamsAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/' + eventId + '/teams/auto-assign', {});
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'auto assign league teams action' });
    return false;
  }
};

/* -------------------- ladder reads -------------------- */
export const getLadderScoreboardAction = async (eventId: number) => {
  try {
    const response = await API.get('/event/' + eventId + '/ladder/scoreboard');
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get ladder scoreboard action' });
    return null;
  }
};

export const getLadderChallengesAction = async (
  eventId: number,
  params: any = {},
) => {
  try {
    const response = await API.get('/event/' + eventId + '/challenges', params);
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get ladder challenges action' });
    return null;
  }
};

export const getLadderMatchHistoryAction = async (
  eventId: number,
  params: any = {},
) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/ladder/match-history',
      params,
    );
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get ladder match history action' });
    return null;
  }
};

export const getLadderTeammatesAction = async (eventId: number) => {
  try {
    const response = await API.get('/event/' + eventId + '/ladder/teammates');
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get ladder teammates action' });
    return null;
  }
};

export const getLadderAttendeesAction = async (eventId: number) => {
  try {
    const response = await API.get('/event/' + eventId + '/ladder/attendees');
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get ladder attendees action' });
    return null;
  }
};

/* -------------------- ladder challenges (admin) -------------------- */
export const createLadderChallengeAction = async (
  eventId: number,
  body: any,
) => {
  try {
    const response = await API.post('/event/' + eventId + '/challenge', body);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'create ladder challenge action' });
    return false;
  }
};

export const respondToChallengeAction = async (
  gameId: number,
  response: 'accepted' | 'denied',
) => {
  try {
    const res = await API.put('/event/challenge/' + gameId + '/respond', {
      response,
    });
    return res?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'respond to challenge action' });
    return false;
  }
};

export const scheduleChallengeAction = async (gameId: number, body: any) => {
  try {
    const res = await API.put(
      '/event/challenge/' + gameId + '/schedule',
      body,
    );
    return res?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'schedule challenge action' });
    return false;
  }
};

export const forfeitChallengeAction = async (
  gameId: number,
  forfeitingTeamId: number,
) => {
  try {
    const res = await API.put('/event/challenge/' + gameId + '/forfeit', {
      forfeitingTeamId,
    });
    return res?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'forfeit challenge action' });
    return false;
  }
};

/* -------------------- tournament settings / brackets -------------------- */
export const updateTournamentSettingsAction = async (
  eventId: number,
  settings: any,
) => {
  try {
    const response = await API.post(
      '/event/' + eventId + '/tournament/settings',
      settings,
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update tournament settings action' });
    return false;
  }
};

export const updateTournamentTypeAction = async (
  eventId: number,
  tournamentType: string,
) => {
  try {
    const response = await API.post(
      '/event/' + eventId + '/tournament/type',
      { tournamentType },
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'update tournament type action' });
    return false;
  }
};

export const fillTournamentBracketAction = async (
  eventId: number,
  tournamentType: string,
) => {
  try {
    const response = await API.post(
      '/event/' + eventId + '/tournament/fill-bracket',
      { tournamentType },
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'fill tournament bracket action' });
    return false;
  }
};

export const fillRoundRobinRotateTeamsAction = async (
  eventId: number,
  roundCount?: number,
) => {
  try {
    const response = await API.post(
      '/event/' + eventId + '/tournament/fill-round-robin-rotate',
      roundCount != null ? { roundCount } : {},
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'fill round robin rotate teams action' });
    return false;
  }
};

/* -------------------- games (admin) -------------------- */
export const addGameAction = async (eventId: number, data: any) => {
  try {
    const response = await API.post('/event/' + eventId + '/game', data);
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'add game action' });
    return false;
  }
};

export const generatePlayoffsAction = async (eventId: number) => {
  try {
    const response = await API.post(
      '/event/' + eventId + '/generate-playoffs',
      {},
    );
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'generate playoffs action' });
    return false;
  }
};

// Matches don't have a GameEntity until a score is submitted — this creates
// (or returns the existing) game row on-demand so a court can be reserved
// against it, e.g. via editGameAction.
export const ensureGameForEventAction = async (eventId: number) => {
  try {
    const response = await API.post('/event/' + eventId + '/game/ensure', {});
    return response?.data ?? false;
  } catch (err) {
    Logger({ data: err, code: 'ensure game for event action' });
    return false;
  }
};

// Caller's own upcoming matches that don't have a court reservation yet —
// used to offer "link this reservation to a match" (web parity, LinkMatchSection).
export const getMyMatchesWithoutReservationAction = async (userId?: number) => {
  try {
    const response = await API.get(
      '/event/my-matches/without-reservation',
      userId ? { userId } : {},
    );
    return response?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get my matches without reservation action' });
    return null;
  }
};

export const deleteGameAction = async (gameId: number) => {
  try {
    const response = await API.delete('/event/game/' + gameId);
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'delete game action' });
    return false;
  }
};

export const deleteGameScoreAction = async (gameId: number) => {
  try {
    const response = await API.delete('/event/game/' + gameId + '/score');
    return response ?? false;
  } catch (err) {
    Logger({ data: err, code: 'delete game score action' });
    return false;
  }
};

/* -------------------- waiver actions -------------------- */
export const getWaiverCheckinAction = async ({
  clubId,
  eventId,
  reservationId,
  signal,
}: {
  clubId: number;
  eventId?: number;
  reservationId?: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/waiver/checkin',
      { eventId, reservationId },
      { facility_id: clubId },
      signal,
    );
    return response?.data as GetWaiverCheckinResType | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get waiver checkin action' });
    throw err;
  }
};

export const getWaiverSettingsAction = async ({
  clubId,
  signal,
}: {
  clubId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/waiver/settings',
      {},
      {facility_id: clubId},
      signal,
    );
    return response?.data as WaiverSettingsType | undefined;
  } catch (err) {
    Logger({data: err, code: 'get waiver settings action'});
    throw err;
  }
};

export const getCheckinQrTokenAction = async ({
  clubId,
  signal,
}: {
  clubId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/facility/checkin/qr-token',
      {},
      { facility_id: clubId },
      signal,
    );
    return response?.data as { token: string; expiresAt: string } | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get checkin qr token action' });
    throw err;
  }
};

export const createAdminCheckinTokenAction = async ({
  clubId,
  userId,
  signal,
}: {
  clubId: number;
  userId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.post(
      '/facility/checkin/admin-token',
      { facilityId: clubId, userId },
      {},
      {},
      undefined,
      signal,
    );
    return response?.data as { token: string; expiresAt: string } | undefined;
  } catch (err) {
    Logger({ data: err, code: 'create admin checkin token action' });
    throw err;
  }
};

export const scanCheckinQrTokenAction = async ({
  token,
  signal,
}: {
  token: string;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.post('/facility/checkin/scan-qr', { token }, {}, {}, undefined, signal);
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'scan checkin qr token action' });
    throw err;
  }
};

export const getCheckinQrStatusAction = async (token: string, signal?: AbortSignal) => {
  try {
    const response = await API.get(`/facility/checkin/qr-status/${token}`, {}, {}, signal);
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'get checkin qr status action' });
    throw err;
  }
};

export const signWaiverAction = async ({
  waiverId,
  data,
  signal,
}: {
  waiverId: number;
  data: {
    filledData?: Record<string, any>;
    signatureType?: 'draw' | 'type';
    signatureBase64?: string;
    signatureText?: string;
    participantType?: 'member' | 'family_member' | 'guest';
    userId?: number;
    facilityId?: number;
    adminToken?: string;
  };
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.post(`/waiver/${waiverId}/sign`, data, {}, {}, undefined, signal);
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'sign waiver action' });
    throw err;
  }
};

export const createClubWaiverAction = async ({
  clubId,
  data,
}: {
  clubId: number;
  data: ClubWaiverUpsertDto;
}) => {
  try {
    const response = await API.post('/waiver/club', data, {
      facility_id: clubId,
    });
    return response?.data as ClubWaiverResType | undefined;
  } catch (err) {
    Logger({ data: err, code: 'create club waiver action' });
    throw err;
  }
};

export const updateClubWaiverAction = async ({
  clubId,
  waiverId,
  data,
}: {
  clubId: number;
  waiverId: number;
  data: ClubWaiverUpsertDto;
}) => {
  try {
    const response = await API.put(
      '/waiver/club/' + waiverId,
      data,
      {},
      { facility_id: clubId },
    );
    return response?.data as ClubWaiverResType | undefined;
  } catch (err) {
    Logger({ data: err, code: 'update club waiver action' });
    throw err;
  }
};

export const sendGuestWaiverAction = async ({
  clubId,
  waiverId,
  data,
}: {
  clubId: number;
  waiverId: number;
  data: WaiverSendGuestDto;
}) => {
  try {
    const response = await API.post('/waiver/' + waiverId + '/send-guest', data, {
      facility_id: clubId,
    });
    return response?.data as SendGuestWaiverResType | undefined;
  } catch (err) {
    Logger({ data: err, code: 'send guest waiver action' });
    throw err;
  }
};

export const getGuestWaiverStatusAction = async (
  token: string,
  signal?: AbortSignal,
): Promise<boolean> => {
  const response = await API.get(
    '/waiver/guest-status/' + encodeURIComponent(token),
    {},
    {},
    signal,
  );
  return response?.data?.signed === true;
};

export const signGuestWaiverAction = async ({
  token,
  data,
}: {
  token: string;
  data: GuestWaiverSignDto;
}) => {
  try {
    const response = await API.post('/waiver/guest-sign/' + token, data);
    return response?.data as SignGuestWaiverResType | undefined;
  } catch (err) {
    Logger({ data: err, code: 'sign guest waiver action' });
    throw err;
  }
};

export const createAdditionalWaiverAction = async ({
  clubId,
  data,
}: {
  clubId?: number;
  data: {
    name: string;
    content: string;
    memberWaiverRule: string;
    guestWaiverRule: string;
    appliedToType: 'event';
    appliedToId: number;
  };
}) => {
  try {
    // Backend expects memberRule/guestRule; internal app convention is
    // memberWaiverRule/guestWaiverRule — map at the wire boundary.
    const {memberWaiverRule, guestWaiverRule, ...rest} = data;
    const response = await API.post(
      '/waiver/additional',
      {...rest, memberRule: memberWaiverRule, guestRule: guestWaiverRule},
      clubId ? { facility_id: clubId } : {},
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'create additional waiver action' });
    throw err;
  }
};

export const updateAdditionalWaiverAction = async ({
  clubId,
  waiverId,
  data,
}: {
  clubId?: number;
  waiverId: number;
  data: {
    name: string;
    content: string;
    memberWaiverRule: string;
    guestWaiverRule: string;
    appliedToType: 'event';
    appliedToId: number;
  };
}) => {
  try {
    const {memberWaiverRule, guestWaiverRule, ...rest} = data;
    const response = await API.put(
      '/waiver/additional/' + waiverId,
      {...rest, memberRule: memberWaiverRule, guestRule: guestWaiverRule},
      {},
      clubId ? { facility_id: clubId } : {},
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'update additional waiver action' });
    throw err;
  }
};

export const deleteAdditionalWaiverAction = async ({
  clubId,
  waiverId,
}: {
  clubId?: number;
  waiverId: number;
}) => {
  try {
    const response = await API.delete(
      '/waiver/additional/' + waiverId,
      {},
      {},
      clubId ? { facility_id: clubId } : {},
    );
    return response?.data;
  } catch (err) {
    Logger({ data: err, code: 'delete additional waiver action' });
    throw err;
  }
};

export const getAdditionalWaiversAction = async ({
  clubId,
  signal,
}: {
  clubId?: number;
  signal?: AbortSignal;
} = {}) => {
  try {
    const response = await API.get(
      '/waiver/additional',
      {},
      clubId ? { facility_id: clubId } : {},
      signal,
    );
    const body = response?.data;
    const list = (Array.isArray(body) ? body : body?.data) as any[] | undefined;
    return list?.map((w: any) => ({
      ...w,
      memberWaiverRule: w.memberRule ?? w.memberWaiverRule,
      guestWaiverRule: w.guestRule ?? w.guestWaiverRule,
    }));
  } catch (err) {
    Logger({ data: err, code: 'get additional waivers action' });
    throw err;
  }
};

export const getMemberWaiversAction = async (userId: number) => {
  try {
    const response = await API.get(`/waiver/member/${userId}`);
    const body = response?.data;
    return (Array.isArray(body) ? body : body?.data) as any[] | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get member waivers action' });
    throw err;
  }
};

export const downloadUserWaiverPdfAction = async (submissionId: number) => {
  try {
    const response = await API.get(
      `/waiver/user-waiver/${submissionId}/pdf/download`,
      { disposition: 'inline' },
      {},
      undefined,
      'arraybuffer',
    );
    return response?.data as ArrayBuffer | undefined;
  } catch (err) {
    Logger({ data: err, code: 'download user waiver pdf action' });
    throw err;
  }
};

export const exportSignedWaiversPdfAction = async ({ eventId }: { eventId: number }) => {
  try {
    const response = await API.get(
      '/waiver/export/pdf',
      { eventId },
      {},
      undefined,
      'arraybuffer',
    );
    return response?.data as ArrayBuffer | undefined;
  } catch (err) {
    Logger({ data: err, code: 'export signed waivers pdf action' });
    throw err;
  }
};

export const getWaiverSubmissionsAction = async ({
  waiverId,
  signal,
}: {
  waiverId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/waiver/' + waiverId + '/submissions',
      {},
      {},
      signal,
    );
    const body = response?.data;
    return (Array.isArray(body) ? body : body?.data) as any[] | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get waiver submissions action' });
    throw err;
  }
};

export const sendMemberWaiverAction = async ({
  waiverId,
  userId,
  deliveryMethod,
  eventId,
}: {
  waiverId: number;
  userId: number;
  deliveryMethod: 'sms' | 'email' | 'qr';
  eventId?: number;
}) => {
  try {
    const response = await API.post('/waiver/' + waiverId + '/send-member', {
      userId,
      deliveryMethod,
      ...(eventId ? { eventId } : {}),
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'send member waiver action' });
    throw err;
  }
};

export const getEventWaiverReportAction = async ({
  eventId,
  signal,
}: {
  eventId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/event/' + eventId + '/waiver-report',
      {},
      {},
      signal,
    );
    const body = response?.data;
    return (body?.data ?? body) as { missing?: any[]; unmatched?: any[] } | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get event waiver report action' });
    throw err;
  }
};

export const importRegistrantsCsvAction = async ({
  eventId,
  rows,
}: {
  eventId: number;
  rows: { email: string; firstName?: string; lastName?: string; phone?: string; gender?: string }[];
}) => {
  try {
    const response = await API.post('/event/' + eventId + '/registrants/import-csv', {
      rows,
    });
    if (response?.data) {
      return response.data;
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'import registrants csv action' });
    throw err;
  }
};

export const getWaiverEnrollmentAction = async ({
  eventId,
  userId,
  signal,
}: {
  eventId: number;
  userId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      '/waiver/enrollment',
      { eventId, userId },
      {},
      signal,
    );
    return response?.data as { required?: boolean; waivers?: any[] } | undefined;
  } catch (err) {
    Logger({ data: err, code: 'get waiver enrollment action' });
    throw err;
  }
};

/* --------------------  facility notification templates action  -------------------- */
export const getNotificationTemplatesAction = async (signal?: AbortSignal) => {
  try {
    const response = await API.get('/lookup/notification/templates/', {}, {}, signal);
    if (response?.data) {
      return response.data as {
        id: number;
        name: string;
        desc: string;
        category: string;
        enabled: number;
      }[];
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get notification templates action' });
    throw err;
  }
};

/* --------------------  facility notification settings action  -------------------- */
export const getFacilityNotificationSettingsAction = async ({
  facilityId,
  signal,
}: {
  facilityId: number;
  signal?: AbortSignal;
}) => {
  try {
    const response = await API.get(
      `/facility/${facilityId}/notification`,
      {},
      {},
      signal,
    );
    if (response?.data) {
      return response.data as {
        id: number;
        templateId: number;
        push: number;
        email: number;
        sms: number;
      }[];
    }
    return false;
  } catch (err) {
    Logger({ data: err, code: 'get facility notification settings action' });
    throw err;
  }
};

/* --------------------  upsert facility notification setting action  -------------------- */
export const upsertFacilityNotificationSettingAction = async (data: {
  id?: number;
  facilityId: number;
  templateId: number;
  push: 0 | 1;
  email: 0 | 1;
  sms: 0 | 1;
  name: string;
}) => {
  try {
    const response = await API.put('/facility/notification/update', data);
    if (response) {
      return { success: true, data: response.data };
    }
    return { success: false };
  } catch (err) {
    Logger({ data: err, code: 'upsert facility notification setting action' });
    return { success: false };
  }
};

/* --------------------  bulk upsert facility notification settings action  -------------------- */
export const bulkUpsertFacilityNotificationSettingAction = async (data: {
  facilityId: number;
  settings: {
    id?: number;
    templateId: number;
    push: 0 | 1;
    email: 0 | 1;
    sms: 0 | 1;
    name: string;
  }[];
}) => {
  try {
    const response = await API.put('/facility/notification/bulk-update', data);
    if (response?.data?.success) {
      return {
        success: true,
        data: response.data.data as {
          id: number;
          templateId: number;
          push: number;
          email: number;
          sms: number;
        }[],
      };
    }
    return { success: false };
  } catch (err) {
    Logger({ data: err, code: 'bulk upsert facility notification setting action' });
    return { success: false };
  }
};

export type TaxCategoryKey =
  | 'court_reservation'
  | 'lessons'
  | 'programs'
  | 'leagues'
  | 'memberships'
  | 'add_ons'
  | 'guest_passes'
  | 'rentals'
  | 'racquet_service';

export interface TaxQuote {
  subtotal: number;
  taxAmount: number;
  total: number;
  included: boolean;
  details: {
    rateId: number;
    name: string;
    ratePercent: number;
    taxableAmount: number;
    taxAmount: number;
  }[];
  lines?: {
    category: TaxCategoryKey;
    taxableAmount: number;
    taxAmount: number;
  }[];
}

export const getTaxQuoteAction = async (
  facilityId: number,
  lines: { category: TaxCategoryKey; amount: number }[],
  signal?: AbortSignal,
): Promise<TaxQuote | null> => {
  try {
    const response = await API.post(
      `/facility/${facilityId}/tax-settings/quote`,
      { lines },
      undefined,
      undefined,
      undefined,
      signal,
    );
    return response?.data?.data ?? null;
  } catch (err) {
    Logger({ data: err, code: 'get tax quote action' });
    return null;
  }
};
