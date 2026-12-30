import moment from 'moment';
import {hasPaidEntry} from './refundTracking';

const RECURRING_CATEGORY_ID = 8;

const sumEnrolled = (list: any[]) =>
  list.reduce((sum: number, o: any) => sum + (o?.enrolledCount || 0), 0);

export const hasPaidProgram = (item: any) =>
  hasPaidEntry(item) ||
  hasPaidEntry(item?.parent ?? {}, []) ||
  (item?.sessions ?? []).some((s: any) => hasPaidEntry(s));

export const buildProgramCancelSummary = (item: any, clubTimeFormat?: number | string) => {
  const timeFormat = clubTimeFormat == 24 ? 'HH:mm' : 'hh:mm A';
  const sessions: any[] = item?.sessions ?? [];
  const occurrences = [item, ...sessions.filter(s => s.parentId == item?.id)].filter(
    o => Number(o?.status) !== 0,
  );
  const today = moment();
  const upcomingDates = occurrences
    .map(o => o?.startDateString)
    .filter(Boolean)
    .sort()
    .filter(d => moment(d).isSameOrAfter(today, 'day'));
  const first = upcomingDates[0];
  const last = upcomingDates[upcomingDates.length - 1];

  return {
    occurrenceLabel: item?.startDate
      ? `${moment.unix(item.startDate).format(`ddd MMM D - ${timeFormat}`)} to ${moment
          .unix(item.endDate)
          .format(timeFormat)}`
      : '',
    upcomingCount: item?.recurring === 1 ? upcomingDates.length : undefined,
    dateRange: first
      ? last && last !== first
        ? `${moment(first).format('MMM D')} to ${moment(last).format('MMM D')}`
        : moment(first).format('MMM D')
      : '',
    activePlayers:
      item?.recurring === 2
        ? sumEnrolled(sessions.filter(s => s.eventCategoryId === RECURRING_CATEGORY_ID))
        : item?.recurring === 1
        ? sumEnrolled(occurrences)
        : item?.enrolledCount || 0,
  };
};
