import {appDispatch} from '../store';
import {
  SET_IS_LOGIN,
  SET_IS_LOADING,
  SET_IS_REFRESHING,
  SET_CHAT_ID,
  SET_CHAT_MESSAGES,
  SET_IS_CONNECTED,
  SET_TRANSPORT,
  SET_CHAT_USER,
  SET_CHAT_LIST,
  SET_CHAT_LIST_USER,
  SET_LOCATION_STATUS,
} from '../slice/generalSlice';

export const setChatId = (chatId: undefined | string) => {
  appDispatch(SET_CHAT_ID(chatId));
};

export const setChatMessages = (chatMessages: any[]) => {
  appDispatch(SET_CHAT_MESSAGES(chatMessages));
};

export const setChatList = (chatList: any[]) => {
  appDispatch(SET_CHAT_LIST(chatList));
};

export const setChatListUser = (chatListUser: any[]) => {
  appDispatch(SET_CHAT_LIST_USER(chatListUser));
};

export const setChatUser = (chatUser: any[]) => {
  appDispatch(SET_CHAT_USER(chatUser));
};

export const setTransport = (transport: undefined | string) => {
  appDispatch(SET_TRANSPORT(transport));
};

export const setIsConnected = (isConnected: undefined | boolean) => {
  appDispatch(SET_IS_CONNECTED(isConnected));
};

export const setIsLogin = (isLogin: undefined | boolean) => {
  appDispatch(SET_IS_LOGIN(isLogin));
};

export const setIsLoading = (val: boolean) => {
  appDispatch(SET_IS_LOADING(val));
};

export const setIsRefreshing = (val: boolean) => {
  appDispatch(SET_IS_REFRESHING(val));
};

export const setLocationStatus = (
  status: 'unknown' | 'granted' | 'denied' | 'unavailable',
) => {
  appDispatch(SET_LOCATION_STATUS(status));
};
