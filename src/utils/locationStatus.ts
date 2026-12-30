import Geolocation from '@react-native-community/geolocation';
import {store} from '../redux/store';
import {setUserInfo} from '../redux/actions/userActions';
import {setLocationStatus} from '../redux/actions/generalActions';

export type LocationStatus = 'unknown' | 'granted' | 'denied' | 'unavailable';

const PERMISSION_DENIED = 1;

export const locationStatusFromError = (code?: number): LocationStatus =>
  code === PERMISSION_DENIED ? 'denied' : 'unavailable';

export const isLocationBlocked = (status?: LocationStatus) =>
  status === 'denied' || status === 'unavailable';

let inFlight: Promise<LocationStatus> | null = null;

export const refreshLocation = (): Promise<LocationStatus> => {
  if (inFlight) return inFlight;
  inFlight = new Promise<LocationStatus>(resolve => {
    Geolocation.getCurrentPosition(
      position => {
        setUserInfo({
          ...store.getState().userReducer.userInfo,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationStatus('granted');
        resolve('granted');
      },
      error => {
        const status = locationStatusFromError(error?.code);
        setLocationStatus(status);
        resolve(status);
      },
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 10000},
    );
  }).finally(() => {
    inFlight = null;
  });
  return inFlight;
};
