import { appDispatch } from "../store"
import { SET_CLUB_COURTS, SET_CLUB_INFO, SET_CLUBS, SET_RESERVATION_RENTALS, SET_SPORTS, SET_SPORTS_LEVEL } from "../slice/clubSlice";
import { GetClubsResType, GetReservationRentalsType, GetResourcesCourtsType, SportType, SportsLevelType } from "../../services/V1/response";


export const setClubInfo = (data: GetClubsResType | undefined) => {
    appDispatch(SET_CLUB_INFO(data));
}

export const setClubs = (data: GetClubsResType[]) => {
    appDispatch(SET_CLUBS(data));
}

export const setClubCourts = (data: GetResourcesCourtsType['data']) => {
    appDispatch(SET_CLUB_COURTS(data));
}

export const setReservationRentals = (data: GetReservationRentalsType['data']) => {
    appDispatch(SET_RESERVATION_RENTALS(data));
}

export const setSports = (val: SportType[]) => {
    appDispatch(SET_SPORTS(val));
}

export const setSportsLevel = (val: SportsLevelType[]) => {
    appDispatch(SET_SPORTS_LEVEL(val));
}