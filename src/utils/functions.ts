import moment from 'moment';
import { normalize } from './responsive';
import { Dimensions } from 'react-native';
import { myColors } from '../constants/theme';
import Toast from 'react-native-toast-message';
import { TimesItemType } from '../screens/home/ReserveCourt';
import {
  GetClubsResType,
  getEventsResType,
  GetReservationResType,
  GetResourcesCourtsType,
  SportsLevelType,
  CalendarColorConfig,
} from '../services/V1/response';

type LogType = 'error' | 'success' | 'info';

type Log = {
  data: any;
  code?: string;
  path?: string;
  type?: LogType;
  toast?: boolean;
};

export const Logger = ({
  data,
  code,
  type = 'error',
  toast = true,
  path,
}: Log) => {
  const netError =
    data?.error?.message === 'Network Error' ||
    data?.error?.message === 'ERR_NETWORK' ||
    data?.error?.code === 'ECONNABORTED' ||
    data?.error?.code === 'ERR_NETWORK' ||
    data?.message === 'Network Error' ||
    data?.code === 'ECONNABORTED';

  const err = new Error(netError ? 'Network Error ' + code : code);

  try {

    const msg =
      data?.message ||
      data?.errors?.error ||
      data?.error ||
      JSON.stringify(data?.errors) ||
      (typeof data === 'string' && data) ||
      "There's something wrong, please try again";

    if (__DEV__) {
      /* Toast.show({
        type: 'error',
        text2: msg,
      }); */
    } else {
      if (type === 'error' && toast) {
        /* Toast.show({
          type: 'error',
          text2: msg,
          autoHide: true,
        }); */
      }
      if (type === 'success' && toast) {
        /* Toast.show({
          type: 'success',
          text1: 'Success',
          text2: data.message,
        }); */
      } else {
        // captureException(err, {
        //     tags: {
        //         level: type,
        //         code,
        //     },
        //     contexts: {
        //         'data': { path, message: JSON.stringify(data) },
        //     },
        // });
      }
    }
  } catch (error) {
    // __DEV__ ?
    console.log('Log: ', error);
    // captureException(err, {
    //     tags: {
    //         code: 'Log function',
    //     },
    //     contexts: {
    //         'data': { message: JSON.stringify(error) },
    //     },
    // });
  }
};

export const getErrorMessage = (err: any, fallback: string): string => {
  const raw =
    err?.response?.data?.message ??
    err?.message ??
    err?.error?.message ??
    err?.error ??
    (typeof err === 'string' ? err : null);
  const msg = Array.isArray(raw) ? raw.filter(Boolean).join('\n') : raw;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
};

/*---------------------------------------- validate Email ------------------------------------*/
export const validateEmail = (email: string) => {
  const regexemail =
    /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  return regexemail.test(email);
};

/*---------------------------------------- validate Password -------------------------------------*/

/**
 *  password must be have at least. 8 characters long, 1 uppercase & 1 lowercase character, 1 number
 * @param password
 * @returns
 */
export function validatePassword(password: string) {
  // Check if password is at least 8 characters long
  const isLongEnough = password.length >= 8;

  // Check if password contains at least one uppercase letter
  const hasUppercase = /[A-Z]/.test(password);

  // Check if password contains at least one lowercase letter
  const hasLowercase = /[a-z]/.test(password);

  // Check if password contains at least one number
  const hasNumber = /[0-9]/.test(password);

  // Combine all checks
  const isValid = isLongEnough && hasUppercase && hasLowercase && hasNumber;

  return isValid;
}

/*---------------------------------------- isNotEmpty -------------------------------------*/

export const isNotEmpty = <T>(arr: T[] | undefined): boolean =>
  Array.isArray(arr) && arr.length > 0;

/*---------------------------------------- debounce -------------------------------------*/

export function debounce<F extends (...args: any[]) => any>(
  func: F,
  delay: number,
) {
  let timeoutId: ReturnType<typeof setTimeout>;
  return function (this: ThisParameterType<F>, ...args: Parameters<F>) {
    return new Promise<ReturnType<F>>(resolve => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(async () => {
        try {
          const result = await func.apply(this, args);
          resolve(result);
        } catch (error) {
          resolve(Promise.reject(error));
        }
      }, delay);
    });
  };
}

export function getTodayStartTimestamp() {
  const today = moment().startOf('day');
  return today;
}

export function itemSize(
  numColumns: number,
  gap: number,
  paddingHorizontal: number,
) {
  const screenWidth =
    Dimensions.get('window').width - normalize(paddingHorizontal);
  const availableSpace = screenWidth - (numColumns - 1) * gap;
  const itemSize = Math.floor(availableSpace / numColumns);
  return itemSize;
}
export function addInstructorProfileImageToData(data: GetReservationResType) {
  try {
    const dataWithUserInfo = data.data?.map(item => {
      console.log('instructors', item.instructors);
      const user = item.instructors.map(user => {
        const userInfo = data.config.userInfo?.find(
          info => info.id === user.instructorId,
        );
        return {
          ...user,
          profileImage: userInfo ? userInfo?.profileImage : '',
          firstName: userInfo ? userInfo?.firstName : '',
        };
      });

      const userData = data.config.userInfo?.find(
        info => info.id === item.userId,
      );

      return {
        ...item,
        instructors: user,
        user: userData,
      };
    });
    return dataWithUserInfo;
  } catch (error) {
    return [];
  }
}

export function addUserProfileImageToData(data: GetReservationResType) {
  try {
    const dataWithUserInfo = data.data?.map(item => {
      const user = item.userEvents.map(user => {
        const userInfo = data.config.userInfo?.find(
          info => info.id === user.userId,
        );
        return {
          ...user,
          profileImage: userInfo ? userInfo?.profileImage : '',
          firstName: userInfo ? userInfo?.firstName : '',
          lastName: userInfo ? userInfo?.lastName : '',
        };
      });

      const userData = data.config.userInfo?.find(
        info => info.id === item.userId,
      );

      return {
        ...item,
        users: user,
        user: userData,
      };
    });
    return dataWithUserInfo;
  } catch (error) {
    return [];
  }
}

/** The API can return the literal string "null" for a missing name part. */
export const namePart = (v?: string | null) =>
  v && v !== 'null' && v !== 'undefined' ? String(v) : '';

export const formatFullName = (p?: {
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
}) =>
  `${namePart(p?.firstName) || namePart(p?.name)} ${namePart(p?.lastName)}`.trim();

/** Normalizes a /facility/instructors response into rows keyed by member user id. */
export function extractInstructorRows(res: any) {
  const raw = Array.isArray(res?.data)
    ? res.data
    : res?.data?.instructors ?? res?.data?.data ?? res?.instructors ?? [];
  const userInfo = res?.config?.userInfo ?? [];
  return (Array.isArray(raw) ? raw : [])
    .map((row: any) => {
      const userId = Number(row?.userId ?? row?.instructorId ?? row?.id);
      const info = userInfo.find((u: any) => Number(u?.id) === userId);
      return {
        ...row,
        ...(info ?? {}),
        userId,
        profileImage:
          row?.profileImage ??
          row?.avatar ??
          row?.user?.profileImage ??
          info?.profileImage,
      };
    })
    .filter((row: any) => !Number.isNaN(row.userId));
}

export function addProfileImageToData(data: GetReservationResType) {
  try {
    const dataWithUserInfo = data.data?.map(item => {
      const user = item.users.map(user => {
        const userInfo = data.config.userInfo?.find(
          info => info.id === user.userId,
        );
        return {
          ...user,
          profileImage: userInfo ? userInfo?.profileImage : '',
          firstName: userInfo ? userInfo?.firstName : '',
          lastName: userInfo ? userInfo?.lastName : '',
          isCoach: userInfo?.isCoach,
        };
      });

      const userData = data.config.userInfo?.find(
        info => info.id === item.userId,
      );

      return {
        ...item,
        users: user,
        user: userData,
      };
    });
    return dataWithUserInfo;
  } catch (error) {
    return [];
  }
}

export const goBackHandler = (navigation: any) => {
  if (navigation.canGoBack()) {
    navigation.goBack();
  } else {
    // 'MyTabs' only exists in the logged-in MainStack — a screen with no back
    // history in AuthStackScreens (e.g. a public deep link opened logged-out)
    // has no such route, so fall back to that navigator's own first screen.
    const routeNames: string[] = navigation.getState?.()?.routeNames ?? [];
    const target = routeNames.includes('MyTabs') ? 'MyTabs' : routeNames[0];
    if (target) {
      navigation.reset({
        index: 0,
        routes: [{ name: target }],
      });
    }
  }
};

export function addUserInfoToData({
  events,
  clubInfo,
  clubCourts,
  sportsLevel,
}: {
  events: getEventsResType;
  clubInfo: GetClubsResType;
  clubCourts?: GetResourcesCourtsType['data'];
  sportsLevel: SportsLevelType[] | undefined;
}) {
  try {
    let clubCourt: GetResourcesCourtsType['data'][0] | undefined;
    const userInfoById = new Map<unknown, getEventsResType['config']['userInfo'][number]>();
    events.config.userInfo?.forEach(info => {
      if (!userInfoById.has(info.id)) userInfoById.set(info.id, info);
    });
    const dataWithUserInfo = events.data?.map(item => {
      const user = item.instructors.map(user => {
        const userInfo = userInfoById.get(user.instructorId);
        return {
          ...user,
          profileImage: userInfo ? userInfo?.profileImage : '',
          firstName: userInfo ? userInfo?.firstName : '',
        };
      });

      const userE = item.userEvents.map(user => {
        const userEvent = userInfoById.get(user.userId);
        return {
          ...user,
          profileImage: userEvent ? userEvent?.profileImage : '',
          firstName: userEvent ? userEvent?.firstName : '',
          lastName: userEvent ? userEvent?.lastName : '',
        };
      });

      if (clubCourts && clubCourts?.length > 0) {
        clubCourt = clubCourts?.find(cl => cl.id == item.resourceId);
      }

      const eventType = clubInfo?.eventTypes?.find(
        ev => ev.id === item.facilityEventTypeId,
      );
      const minLevel = sportsLevel?.find(
        sp => sp.sportId == item.sportId && sp.id == item.levelMinId,
      );
      const maxLevel = sportsLevel?.find(
        sp => sp.sportId == item.sportId && sp.id == item.levelMaxId,
      );

      return {
        ...item,
        instructors: user,
        userEvents: userE,
        // Keep the original level IDs intact (needed for edit flow + lookups),
        // and expose NTRP separately for display if needed.
        levelMinNtrp: minLevel?.ntrp,
        levelMaxNtrp: maxLevel?.ntrp,
        resourceName: clubCourt?.name,
        facilityEventTypeName: eventType?.name,
      };
    });
    return dataWithUserInfo;
  } catch (error) {
    console.log('addUserInfoToData: ', error);
    return [];
  }
}

export function checkImageUri(uri?: string) {
  if (uri && uri.startsWith('https')) {
    return uri;
  } else {
    return false;
  }
}

/** Use for Image source.uri - iOS ATS blocks http; this rewrites to https when possible. */
export function ensureHttpsImageUri(uri?: string | null): string | undefined {
  if (!uri) return undefined;
  if (uri.startsWith('https')) return uri;
  if (uri.startsWith('http://')) return uri.replace('http://', 'https://');
  return undefined;
}

export function addOrSubtractDays(day: number, dateString?: string) {
  const currentDate = moment().format('YYYY-MM-DD');
  const selectedDate = moment(dateString, 'YYYY-MM-DD');
  const date = dateString ? selectedDate : currentDate;

  const newDate = moment(date).add(day, 'days');
  return newDate.format('YYYY-MM-DD');
}

export function getDayOfWeek(dateString: string) {
  const date = moment(dateString, 'YYYY-MM-DD');
  const dayOfWeek = date.format('dddd');
  return dayOfWeek;
}

export function isTodayNull(
  workHours: Record<string, any>,
  selectedDay: string,
) {
  const today = getDayOfWeek(selectedDay).toLowerCase();
  const fromKey = `${today}From`;

  // const toKey = `${today}To`;
  return workHours[fromKey] === null;
}

export function isHalfHour(timeString: string) {
  const time = moment(timeString, ['HH:mm:ss', 'HH:mm'], true);
  if (!time.isValid()) {
    return false;
  }
  return time.minutes() === 30;
}

export function createArrayWithPlaceholders(
  originalArray: any[],
  numberOfObjects: number,
) {
  return Array.from({ length: numberOfObjects }, (_, index) =>
    index < originalArray.length ? originalArray[index] : { placeholder: true },
  );
}

export function getPreviousHour(timeString: string) {
  let timeParts = timeString.split(':');
  timeParts[1] = '00';

  const newTimeString = timeParts.join(':');
  return moment(newTimeString, 'HH:mm:ss');
}

export function generateTimeSlots(
  day: string,
  workHours: Record<string, any>,
  cellDivisionCount: number = 2,
): string[] {
  const fromKey = `${day}From`;
  const toKey = `${day}To`;
  const fromTime = workHours[fromKey];
  const toTime = workHours[toKey];
  const times: string[] = [];
  const stepMinutes = 60 / cellDivisionCount;
  if (fromTime && toTime) {
    const half = isHalfHour(fromTime);
    let currentTime = half
      ? getPreviousHour(fromTime)
      : moment(fromTime, 'HH:mm:ss');

    const endTime = moment(toTime, 'HH:mm:ss');
    while (currentTime && currentTime < endTime) {
      times.push(currentTime.format('HH:mm'));
      currentTime = currentTime.add(stepMinutes, 'minutes');
    }
  }
  return times;
}

const AVAILABILITY_DAYS = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
];


export function mergeAvailabilityWindows(
  records: Record<string, any>[] | Record<string, any> | undefined | null,
): Record<string, any> {
  if (!records) return {};
  if (!Array.isArray(records)) return records;
  if (records.length <= 1) return records[0] ?? {};

  const merged: Record<string, any> = { ...records[0] };
  for (const day of AVAILABILITY_DAYS) {
    const fromKey = `${day}From`;
    const toKey = `${day}To`;
    if (merged[fromKey] && merged[toKey]) continue;
    for (const record of records) {
      if (record?.[fromKey] && record?.[toKey]) {
        merged[fromKey] = record[fromKey];
        merged[toKey] = record[toKey];
        break;
      }
    }
  }
  return merged;
}

export function generateCourtTime(
  day: string,
  workHours: Record<string, any>,
  timeFormat: number,
  cellDivisionCount: number = 2,
): {
  times: string[];
  formattedTimes: { time: string; from: string; to: string }[];
} {
  const fromKey = `${day}From`;
  const toKey = `${day}To`;
  const fromTime = workHours[fromKey];
  const toTime = workHours[toKey];
  const times: string[] = [];
  const formattedTimes: { time: string; from: string; to: string }[] = [];
  const stepMinutes = 60 / cellDivisionCount;

  if (fromTime && toTime) {
    let startTime = moment(fromTime, 'HH:mm:ss');
    const endTime = moment(toTime, 'HH:mm:ss');

    while (startTime < endTime) {
      const nextTime = moment(startTime).add(stepMinutes, 'minutes');
      const timeFormatString = timeFormat === 24 ? 'HH:mm' : 'h:mm A';

      times.push(startTime.format(timeFormatString));
      formattedTimes.push({
        time: `${startTime.format(timeFormatString)} - ${nextTime.format(
          timeFormatString,
        )}`,
        from: startTime.format('HH:mm'),
        to: nextTime.format('HH:mm'),
      });

      startTime = nextTime;
    }
  }

  return { times, formattedTimes };
}

export const generateCourtTime2 = (
  startTime: number,
  endTime: number,
  timeFormat: number,
  cellDivisionCount: number = 2,
) => {
  let start = moment(startTime);
  const end = moment(endTime);
  const slots = [];
  const stepMinutes = 60 / cellDivisionCount;

  while (start.isBefore(end)) {
    let slotEnd = moment(start).add(stepMinutes, 'minutes');
    let startFormatted = start.format(timeFormat === 12 ? 'h:mm A' : 'HH:mm');
    let endFormatted = slotEnd.format(timeFormat === 12 ? 'h:mm A' : 'HH:mm');
    slots.push(`${startFormatted} - ${endFormatted}`);
    start = slotEnd;
  }
  return slots;
};

/** "00:30" -> 1 | "01:00" -> 2 */
export function maxReserveToNumber(time?: string | null, cellDivisionCount = 2) {
  if (time) {
    const [hours, minutes] = time.split(':').map(Number);
    const slotMinutes = 60 / cellDivisionCount;
    return hours * cellDivisionCount + Math.floor(minutes / slotMinutes);
  }
}

export const convertToTimeStamp = (
  selectedDay: string,
  startTime: string,
  endTime: string,
) => {
  const timeFormat =
    startTime.includes('AM') || startTime.includes('PM')
      ? 'YYYY-MM-DD h:mm A'
      : 'YYYY-MM-DD HH:mm';

  const startDateTime = `${selectedDay} ${startTime}`;
  const endDateTime = `${selectedDay} ${endTime}`;

  const startTimestamp = moment(startDateTime, timeFormat).format(
    'YYYY-MM-DD HH:mm',
  );
  const endTimestamp = moment(endDateTime, timeFormat).format(
    'YYYY-MM-DD HH:mm',
  );

  return { startTimestamp, endTimestamp };
};

export function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRadians = (degree: number) => (degree * Math.PI) / 180;

  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distanceInKm = R * c; // Distance in kilometers
  const distanceInMiles = distanceInKm * 0.621371; // Convert to miles

  return Math.round(distanceInMiles); // Distance in miles
}

export function timeDifferenceWithMoment(dateTime: any, graceTime: any) {
  if (moment(dateTime) > moment()) {
    const givenTime = moment(dateTime); // Parse the given time
    const now = moment(); // Current time
    const duration = moment.duration(givenTime.diff(now)); // Calculate the duration from now to the given time
    const hours = Math.floor(duration.asHours());
    const minutes = duration.minutes();
    const seconds = duration.seconds();

    // Determine the format based on the duration
    return `${hours}h ${minutes}m ${seconds}s left`;
  } else {
    const givenTime = moment(dateTime).add(graceTime, 'minutes'); // Parse the given time
    const now = moment(); // Current time
    const duration = moment.duration(givenTime.diff(now)); // Calculate the duration from now to the given time
    const hours = Math.floor(duration.asHours());
    const minutes = duration.minutes();
    const seconds = duration.seconds();

    // Determine the format based on the duration
    return `${hours}h ${minutes}m ${seconds}s left`;
  }
}

export const getStartAndEndTimes = (timeArray: TimesItemType[]) => {
  const sorted = [...timeArray].sort((a, b) => a.from.localeCompare(b.from));
  return {
    startTime: sorted[0]?.from ?? '',
    endTime: sorted[sorted.length - 1]?.to ?? '',
  };
};

export const getStatusColors = (statusValue: number | undefined) => {
  switch (statusValue) {
    case 0:
      return {
        label: 'failed',
        bgColor: myColors.error,
        textColor: myColors.white,
      };
    case -1:
      return {
        label: 'canceled',
        bgColor: myColors.lightRed,
        textColor: myColors.darkRed,
      };
    case 1:
      return {
        label: 'confirmed',
        bgColor: myColors.lightGreen,
        textColor: myColors.darkGreen,
      };
    case 2:
      return {
        label: 'checkedin',
        bgColor: myColors.checkedinLight,
        textColor: myColors.checkedinDark,
      };
    case 3:
      return {
        label: 'completed',
        bgColor: myColors.lightAliceBlue,
        textColor: myColors.darkAliceBlue,
      };
    default:
      return {
        label: 'status',
        bgColor: myColors.neutral80,
        textColor: myColors.white,
      };
  }
};

// Overrides getStatusColors() for a reservation whose time slot has already
// passed: a still-active (1) reservation that was never checked in reads as
// a no-show, and a checked-in (2) one reads as completed. Used consistently
// across BookingCard/ReserveInfo/LessonCard so the same reservation shows the
// same status regardless of which screen renders it.
export const getReservationStatusDisplay = (
  status: number | undefined,
  hasEnded: boolean,
) => {
  if (status === 2 && hasEnded) return getStatusColors(3);
  if (status === 1 && hasEnded) {
    return { label: 'no_show', bgColor: myColors.rose100, textColor: myColors.rose700 };
  }
  return getStatusColors(status);
};

// Facility-configured calendar colors are stored as a JSON string on the
// facility record (edited only from the web admin app). This mirrors the
// web app's parse logic exactly — safe against null/undefined/malformed JSON.
export const parseCalendarColors = (
  facility: GetClubsResType | undefined,
): CalendarColorConfig => {
  const raw = facility?.calendarColors;
  if (!raw) {
    return {};
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const PAYMENT_BILLING_STATUS_LABELS: Record<number, string> = {
  0: 'Queued',
  1: 'Sent',
  2: 'Paid',
  3: 'Void Pending',
  4: 'Voided',
  5: 'Refund Pending',
  6: 'Refunded',
};

export const getPaymentStatus = (item: {
  type?: number;
  paid?: number;
  status?: number;
  billingStatus?: number | null;
}) => {
  const success = {
    label: 'Successful',
    bgColor: myColors.lightGreen,
    textColor: myColors.darkGreen,
  };
  const refunded = {
    label: 'Refunded',
    bgColor: myColors.lightAliceBlue,
    textColor: myColors.darkAliceBlue,
  };
  const neutral = (label: string) => ({
    label,
    bgColor: myColors.neutral90,
    textColor: myColors.neutral40,
  });
  if (item?.paid === 2 && item?.type === 3) return refunded;
  if (item?.paid === 2 && item?.type === 1) {
    return { ...refunded, label: 'Refunded (Cash)' };
  }
  if (item?.billingStatus === 5) {
    return { ...refunded, label: 'Refund Pending' };
  }
  if (item?.type === 3 || item?.type === 6) {
    if (item?.billingStatus === 2) return success;
    return neutral(PAYMENT_BILLING_STATUS_LABELS[item?.billingStatus ?? 0] ?? '-');
  }
  if (item?.paid === 1) return success;
  if (item?.paid === 0) {
    if (item?.status === 0) return neutral('Canceled');
    return {
      label: 'Not paid',
      bgColor: myColors.lightRed,
      textColor: myColors.darkRed,
    };
  }
  return refunded;
};
