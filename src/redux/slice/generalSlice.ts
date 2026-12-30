import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface GeneralState {
  isConnected: undefined | boolean;
  transport: undefined | string;
  chatMessages: any[];
  chatList: any[];
  chatListUser: any[];
  chatUser: any[];
  chatId: undefined | string;
  isLoading: boolean;
  isRefreshing: boolean;
  isLogin: undefined | boolean;
  locationStatus: 'unknown' | 'granted' | 'denied' | 'unavailable';
}

const initialState: GeneralState = {
  isConnected: false,
  transport: '',
  chatMessages: [],
  chatList: [],
  chatListUser: [],
  chatUser: [],
  chatId: '',
  isLoading: false,
  isLogin: undefined,
  isRefreshing: false,
  locationStatus: 'unknown',
};

const generalSlice = createSlice({
  name: 'generalReducer',
  initialState,

  reducers: {
    SET_IS_CONNECTED: (state, action: PayloadAction<undefined | boolean>) => {
      state.isConnected = action.payload;
    },
    SET_TRANSPORT: (state, action: PayloadAction<undefined | string>) => {
      state.transport = action.payload;
    },
    SET_CHAT_MESSAGES: (state, action: PayloadAction<any[]>) => {
      state.chatMessages = action.payload;
    },
    SET_CHAT_LIST: (state, action: PayloadAction<any[]>) => {
      state.chatList = action.payload;
    },
    SET_CHAT_LIST_USER: (state, action: PayloadAction<any[]>) => {
      state.chatListUser = action.payload;
    },
    SET_CHAT_USER: (state, action: PayloadAction<any[]>) => {
      state.chatUser = action.payload;
    },
    SET_CHAT_ID: (state, action: PayloadAction<undefined | string>) => {
      state.chatId = action.payload;
    },
    SET_IS_LOGIN: (state, action: PayloadAction<undefined | boolean>) => {
      state.isLogin = action.payload;
    },
    SET_IS_LOADING: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    SET_IS_REFRESHING: (state, action: PayloadAction<boolean>) => {
      state.isRefreshing = action.payload;
    },
    SET_LOCATION_STATUS: (
      state,
      action: PayloadAction<GeneralState['locationStatus']>,
    ) => {
      state.locationStatus = action.payload;
    },
  },
});

export const {
  SET_IS_LOGIN,
  SET_IS_LOADING,
  SET_IS_REFRESHING,
  SET_IS_CONNECTED,
  SET_TRANSPORT,
  SET_CHAT_MESSAGES,
  SET_CHAT_LIST,
  SET_CHAT_LIST_USER,
  SET_CHAT_USER,
  SET_CHAT_ID,
  SET_LOCATION_STATUS,
} = generalSlice.actions;
export default generalSlice.reducer;
