import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {
  GetClubsResType,
  GetReservationRentalsType,
  GetResourcesCourtsType,
  SportsLevelType,
  SportType,
} from '../../services/V1/response';

export interface AuthState {
  clubs: GetClubsResType[];
  sports: undefined | SportType[];
  clubInfo: GetClubsResType | undefined;
  sportsLevel: undefined | SportsLevelType[];
  clubCourts: GetResourcesCourtsType['data'];
  reservationRentalsData: GetReservationRentalsType['data'];
}

const initialState: AuthState = {
  clubs: [],
  clubCourts: [],
  sports: undefined,
  clubInfo: undefined,
  sportsLevel: undefined,
  reservationRentalsData: [],
};

const clubSlice = createSlice({
  name: 'clubReducer',
  initialState,

  reducers: {
    SET_CLUB_INFO: (
      state,
      action: PayloadAction<GetClubsResType | undefined>,
    ) => {
      state.clubInfo = action.payload;
    },
    SET_CLUBS: (state, action: PayloadAction<GetClubsResType[]>) => {
      state.clubs = action.payload;
    },
    SET_CLUB_COURTS: (
      state,
      action: PayloadAction<GetResourcesCourtsType['data']>,
    ) => {
      state.clubCourts = action.payload;
    },
    SET_RESERVATION_RENTALS: (
      state,
      action: PayloadAction<GetReservationRentalsType['data']>,
    ) => {
      state.reservationRentalsData = action.payload;
    },
    SET_SPORTS: (state, action: PayloadAction<SportType[]>) => {
      state.sports = action.payload;
    },
    SET_SPORTS_LEVEL: (state, action: PayloadAction<SportsLevelType[]>) => {
      state.sportsLevel = action.payload;
    },
  },
});

export const {
  SET_CLUB_INFO,
  SET_CLUBS,
  SET_CLUB_COURTS,
  SET_RESERVATION_RENTALS,
  SET_SPORTS,
  SET_SPORTS_LEVEL,
} = clubSlice.actions;
export default clubSlice.reducer;
