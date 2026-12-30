// Need to use the React-specific entry point to import createApi
import {createApi, fetchBaseQuery} from '@reduxjs/toolkit/query/react';
import {GetReservationResType, GetResourcesCourtsType, GetSingleReservationResType} from './response';
import {RootState} from '../../redux/store';
import {BASE_URL} from './axios';

export const apiSlice = createApi({
  reducerPath: 'apiReducer',
  baseQuery: fetchBaseQuery({
    baseUrl: BASE_URL,
    prepareHeaders: (headers, {getState}) => {
      const state = getState() as RootState;
      // Access the token from the userSlice
      const facilityId = state.clubReducer.clubInfo?.id;
      const token = state.userReducer.token.id_token;

      if (facilityId) {
        // Add the Authorization header if the token exists
        headers.set('facility_id', facilityId);
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
        const {impersonate, actAs} = state.userReducer;
        if (impersonate) {
          headers.set('impersonate', impersonate);
        }
        if (actAs) {
          headers.set('act-as', actAs);
        }
      }

      // Optionally, set other headers
      headers.set('tenant_id', '4');
      headers.set('Content-Type', 'application/json');
      return headers;
    },
  }),
  endpoints: builder => ({
    getReservations: builder.query<GetReservationResType, any>({
      query: ({myReservations, ...params}) => ({
        url: myReservations
          ? `reservation/my-reservations`
          : params?.tab
            ? `reservation/timeline`
            : `reservation`,
        params,
      }),
    }),
    getReservationTimelineCount: builder.query<{count: number}, any>({
      query: ({myReservations, ...params}) => ({
        url: myReservations
          ? `reservation/my-reservations/count`
          : `reservation/timeline/count`,
        params,
      }),
    }),
    getReservation: builder.query<GetSingleReservationResType, number>({
      query: id => ({url: `reservation/${id}`}),
    }),
    getCourts: builder.query<GetResourcesCourtsType, any>({
      query: data => ({url: `resource`, params: data}),
    }),
  }),
});

// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const {
  useGetReservationsQuery,
  useLazyGetReservationsQuery,
  useGetReservationTimelineCountQuery,
  useGetReservationQuery,
  useGetCourtsQuery,
} = apiSlice;
