import {getDistance} from 'geolib';

const METERS_TO_MILES = 0.000621371;
const DEFAULT_LIMIT_MILES = 0.5;

const isCoordinate = (value: unknown) =>
  value != null && value !== '' && Number.isFinite(Number(value));

export const getCheckinDistanceMiles = (
  userLatitude: unknown,
  userLongitude: unknown,
  clubLatitude: unknown,
  clubLongitude: unknown,
): number | null => {
  if (
    !isCoordinate(userLatitude) ||
    !isCoordinate(userLongitude) ||
    !isCoordinate(clubLatitude) ||
    !isCoordinate(clubLongitude)
  ) {
    return null;
  }
  return (
    getDistance(
      {latitude: Number(userLatitude), longitude: Number(userLongitude)},
      {latitude: Number(clubLatitude), longitude: Number(clubLongitude)},
    ) * METERS_TO_MILES
  );
};

export const resolveCheckinDistanceLimit = (raw: unknown): number => {
  if (raw == null || raw === '') return DEFAULT_LIMIT_MILES;
  const limit = Number(raw);
  return Number.isFinite(limit) && limit >= 0 ? limit : DEFAULT_LIMIT_MILES;
};

export const isWithinCheckinDistance = (
  distanceMiles: number | null,
  limitMiles: number,
  allowUnknownLocation = false,
) => (distanceMiles == null ? allowUnknownLocation : distanceMiles <= limitMiles);
