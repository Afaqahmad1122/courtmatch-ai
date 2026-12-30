export const RESERVATION_ONLY_SPORT_IDS = [21, 22];

export const isReservationOnlySport = (sportId: any) =>
  sportId != null && RESERVATION_ONLY_SPORT_IDS.includes(Number(sportId));
