import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface Token {
  id_token: string | undefined;
  access_token: string | undefined;
  refresh_token: string | undefined;
}

export interface FamilyLogin {
  facilityId: number;
  primaryEmail?: string;
}

export interface AuthState {
  token: Token;
  saved_password: string;
  impersonate?: string;
  familyLogin?: FamilyLogin;
  actAs?: string;
  userMemberships:
    | {
        facilityId: number;
        userId: number;
        confirmed: number;
        admin: number;
        endTime: any;
        membership: any;
      }[]
    | undefined;
  userClubs:
    | {
        facilityId: number;
        userId: number;
        confirmed: number;
        admin: number;
        expiration: string;
        roleId: number;
        permissions?: string[];
      }[]
    | undefined;
  userInfo:
    | {
        latitude: number;
        longitude: number;
        profileImage: string;
        username: string;
        phone?: string | null;
        firstName: string;
        lastName?: string;
        isPublic: boolean;
        isCoach: boolean;
        notification: boolean;
        darkMode: boolean;
        userId: number;
        fullName: string;
        email: string;
        status: number;
        sso: boolean;
        [key: string]: any;
        gender?: {
          code: string;
          description: string;
        };
        sports?: {
          levelId: number;
          sportId: number;
          userId: number;
        }[];
        address: {
          city: string;
          countryCode: string;
          countyDistrictName: string;
          createdAt: string;
          createdBy: number;
          id: number;
          latitude: string;
          line1: string;
          line2: null | string;
          line3: null | string;
          longitude: string;
          otherDetails: null | string;
          stateProvinceCode: string;
          updatedAt: string;
          updatedBy: number;
          zipCodePostalCode: string;
        };
      }
    | undefined;
}

const initialState: AuthState = {
  saved_password: '',
  impersonate: undefined,
  userInfo: undefined,
  userMemberships: undefined,
  userClubs: undefined,
  token: {
    id_token: undefined,
    access_token: undefined,
    refresh_token: undefined,
  },
};

const authSlice = createSlice({
  name: 'userReducer',
  initialState,

  reducers: {
    SET_USER_INFO: (state, action: PayloadAction<any>) => {
      state.userInfo = action.payload;
    },
    SET_USER_MEMBERSHIPS: (state, action: PayloadAction<any>) => {
      state.userMemberships = action.payload;
    },
    SET_USER_CLUBS: (state, action: PayloadAction<any>) => {
      state.userClubs = action.payload;
    },
    SET_TOKEN: (state, {payload}: PayloadAction<Token>) => {
      state.token = payload;
    },
    SET_SAVED_PASSWORD: (state, {payload}: PayloadAction<string>) => {
      state.saved_password = payload;
    },
    SET_IMPERSONATE: (state, {payload}: PayloadAction<string | undefined>) => {
      state.impersonate = payload;
    },
    SET_FAMILY_LOGIN: (state, {payload}: PayloadAction<FamilyLogin | undefined>) => {
      state.familyLogin = payload;
    },
    SET_ACT_AS: (state, {payload}: PayloadAction<string | undefined>) => {
      state.actAs = payload;
    },
    LOG_OUT: state => {
      return {
        ...initialState,
        saved_password: state.saved_password,
      };
    },
  },
});

export const {
  SET_USER_INFO,
  SET_USER_CLUBS,
  SET_USER_MEMBERSHIPS,
  SET_TOKEN,
  SET_SAVED_PASSWORD,
  SET_IMPERSONATE,
  SET_FAMILY_LOGIN,
  SET_ACT_AS,
  LOG_OUT,
} = authSlice.actions;

export default authSlice.reducer;
