import API from './axios';

/** Create Stripe Connect account (facility) */
export const createConnectAccount = (data: {
  id?: string;
  type: 'express' | 'standard' | 'custom';
  facilityId?: string;
  country: string;
  email: string;
  businessType?: 'individual' | 'company';
  companyName?: string;
  phone?: string;
  returnUrl?: string;
  refreshUrl?: string;
}) => API.post('/payout/connect/account', data);

/** Get account link for onboarding or edit (facility) */
export const createAccountLinkForCurrentUser = (data?: {
  refreshUrl?: string;
  returnUrl?: string;
  id?: string | number;
  type?: 'user' | 'facility';
  linkType?: 'account_onboarding' | 'account_update';
}) => API.post('/payout/connect/account-link/current', data || {});

/** Update payout account email */
export const updatePayoutAccountEmail = (data: {
  id?: string;
  email: string;
  type?: 'user' | 'facility';
}) => API.put('/payout/account', data);

/** Delete payout account (allows recreating) */
export const deletePayoutAccount = (params?: {
  id?: string;
  type?: 'user' | 'facility';
}) =>
  API.delete('/payout/account', {}, params ?? {});

/** Get facility payout account */
export const getPayoutAccount = (params: {
  id?: string | number;
  type?: 'user' | 'facility';
}) => {
  const query: { id?: string | number; type: string } = {
    type: params.type ?? 'user',
  };
  if (params.id != null) query.id = params.id;
  return API.get('/payout/account', query);
};

