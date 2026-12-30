import moment from 'moment';

export const isPastReservation = (item: any, now: number = Date.now()) =>
  item?.status === -1 || moment(item?.endTime).valueOf() < now;

export const isUpcomingReservation = (item: any, now: number = Date.now()) =>
  item?.status !== -1 && moment(item?.endTime).valueOf() >= now;

/**
 * Member lesson tab query. The backend's past=1 switch returns cancelled and already-ended
 * reservations (club-local time); the status-exclusion filter must not hide cancelled ones there.
 */
export const buildMemberLessonTabParams = (
  base: Record<string, any>,
  tab: 'upcoming' | 'past',
) => {
  if (tab === 'upcoming') return base;
  const {sb8, so8, s8, ...rest} = base;
  return {...rest, past: 1};
};

/**
 * Instructor lesson query. Their lessons are owned by the booking member, so the
 * reserve.userId / reserve.type filters hide them; the my-reservations endpoint
 * already scopes to lessons the instructor teaches or takes part in.
 */
export const buildInstructorLessonParams = (base: Record<string, any>) => {
  const {sb4, so4, s4, sb7, so7, s7, ...rest} = base;
  return {...rest, myReservations: 1, ob: 'reserve.createdAt', o: 'd'};
};

const sameUser = (a: unknown, b: unknown) =>
  a != null && b != null && Number(a) === Number(b);

/**
 * Safety net for the instructor lessons tab: drops a lesson only when it is
 * clearly another instructor's (their scheduling owner differs and the viewer
 * is not its booker, player or guest). Rows with no scheduling info are kept.
 */
export const isOwnInstructorLesson = (row: any, userId?: number | string | null) => {
  if (userId == null) return true;
  if (sameUser(row?.userId, userId)) return true;
  if ((row?.users ?? []).some((u: any) => sameUser(u?.userId, userId))) return true;
  if ((row?.guests ?? []).some((g: any) => sameUser(g?.userId, userId))) return true;
  const schedulerId = row?.segment?.scheduling?.memberId ?? row?.scheduling?.memberId;
  if (schedulerId == null) return true;
  return sameUser(schedulerId, userId);
};

export const filterOwnInstructorLessons = <T extends {data?: any[]}>(
  res: T | undefined,
  userId?: number | string | null,
): T | undefined =>
  res && Array.isArray(res.data)
    ? {...res, data: res.data.filter(row => isOwnInstructorLesson(row, userId))}
    : res;

export const normalizeLessonWaitlistHistory = (
  response: any,
  facilityId?: number,
): any[] => {
  const history = Array.isArray(response?.data)
    ? response.data
    : Array.isArray(response)
      ? response
      : [];

  if (facilityId == null) return history;

  return history.filter(
    (item: any) => Number(item?.facilityId) === Number(facilityId),
  );
};

const dedupeById = (rows: any[]) => {
  const seen = new Set<unknown>();
  return rows.filter(row => {
    const key = row?.id;
    if (key == null) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const startMillis = (row: any) => {
  const value = row?.startTime ?? row?.endTime;
  return value ? moment(value).valueOf() : 0;
};

export type LessonOrder = 'start' | 'created';

const createdKey = (row: any) => {
  const created = row?.createdAt ? moment(row.createdAt).valueOf() : NaN;
  return Number.isFinite(created) ? created : Number(row?.id) || 0;
};

const sortLatestFirst = (rows: any[], order: LessonOrder = 'start') => {
  const key = order === 'created' ? createdKey : startMillis;
  return rows
    .map((row, index) => ({row, index}))
    .sort((a, b) => key(b.row) - key(a.row) || a.index - b.index)
    .map(({row}) => row);
};

/**
 * Member lesson tabs. The server splits by end time only, so a cancelled lesson
 * that still ends in the future arrives in the upcoming query; it belongs in
 * Past, and Upcoming must never show a cancelled lesson.
 */
export const splitMemberLessons = (
  upcomingRes: any,
  pastRes: any,
  tab: 'upcoming' | 'past',
  now: number = Date.now(),
  order: LessonOrder = 'start',
) => {
  const base = tab === 'past' ? pastRes : upcomingRes;
  if (!base) return base;

  const upcomingRows: any[] = upcomingRes?.data ?? [];
  const pastRows: any[] = pastRes?.data ?? [];

  if (tab === 'upcoming') {
    return {
      ...base,
      data:
        order === 'created'
          ? sortLatestFirst(
              dedupeById(upcomingRows.filter(row => isUpcomingReservation(row, now))),
              order,
            )
          : dedupeById(upcomingRows.filter(row => isUpcomingReservation(row, now))),
    };
  }

  const cancelledAhead = upcomingRows.filter(row => isPastReservation(row, now));
  const userInfo = dedupeById([
    ...(pastRes?.config?.userInfo ?? []),
    ...(upcomingRes?.config?.userInfo ?? []),
  ]);
  return {
    ...base,
    data: sortLatestFirst(dedupeById([...cancelledAhead, ...pastRows]), order),
    config: {...base.config, userInfo},
  };
};
