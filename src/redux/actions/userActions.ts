import {appDispatch} from '../store';
import {
  FamilyLogin,
  LOG_OUT,
  SET_ACT_AS,
  SET_FAMILY_LOGIN,
  SET_IMPERSONATE,
  SET_SAVED_PASSWORD,
  SET_TOKEN,
  SET_USER_CLUBS,
  SET_USER_INFO,
  SET_USER_MEMBERSHIPS,
  Token,
} from '../slice/userSlice';
import {SET_IS_LOGIN} from '../slice/generalSlice';
import {disconnectUserSocket} from '../../services/socket';

export const setUserInfo = (data: any) => {
  appDispatch(SET_USER_INFO(data));
};

export const setUserClubs = (data: any) => {
  appDispatch(SET_USER_CLUBS(data));
};

export const setUserMemberships = (data: any) => {
  appDispatch(SET_USER_MEMBERSHIPS(data));
};

export const setToken = (data: Token) => {
  appDispatch(SET_TOKEN(data));
};

export const setSavePassword = (val: string) => {
  appDispatch(SET_SAVED_PASSWORD(val));
};

export const setImpersonate = (email: string | undefined) => {
  appDispatch(SET_IMPERSONATE(email));
};

export const setFamilyLogin = (data: FamilyLogin | undefined) => {
  appDispatch(SET_FAMILY_LOGIN(data));
};

export const setActAs = (email: string | undefined) => {
  appDispatch(SET_ACT_AS(email));
};

export const setLogOut = () => {
  // Otherwise the socket stays connected and joined to the logged-out user's
  // room — carrying that user's write authority — until someone else logs
  // in on this device and getUserSocket's cache-miss reconnects it.
  disconnectUserSocket();
  appDispatch(LOG_OUT());
  appDispatch(SET_IS_LOGIN(false));
};
