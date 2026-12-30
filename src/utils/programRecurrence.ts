import moment from 'moment';

export type ProgramRecurrenceRule = {
  frequency: 'day' | 'week' | 'month' | 'year';
  interval?: number;
  daysOfWeek?: number[];
  monthMode?: 'day' | 'weekday';
  monthDay?: number;
  monthOrdinal?: 'first' | 'second' | 'third' | 'fourth' | 'last';
  monthWeekday?: number;
};

const DATE_FORMAT = 'YYYY-MM-DD';
const OPEN_ENDED_WINDOW_MONTHS = 12;
const ORDINAL_INDEX = {first: 1, second: 2, third: 3, fourth: 4} as const;

export const isRepeatableDraftProgram = (event: any): boolean => {
  if (!event || String(event.status) !== '2') return false;
  const recurring = Number(event.recurring);
  if (recurring === 2 || recurring === 3) return false;
  if (event.parentId) return false;
  if (event.recurrenceRule != null) return false;
  return !(Array.isArray(event.daysOfWeek) && event.daysOfWeek.length > 0);
};

export const resolveRecurringFlag = ({
  isEdit,
  currentRecurring,
  isRepeatableDraft,
  hasRecurrenceRule,
}: {
  isEdit: boolean;
  currentRecurring: unknown;
  isRepeatableDraft: boolean;
  hasRecurrenceRule: boolean;
}): 0 | 1 => {
  if (!isEdit) return 1;
  if (isRepeatableDraft && hasRecurrenceRule) return 1;
  return Number(currentRecurring) === 1 ? 1 : 0;
};

export const resolveProgramRecurrenceRule = (
  event: any,
): ProgramRecurrenceRule | null => {
  let rule = event?.recurrenceRule;
  if (typeof rule === 'string') {
    try {
      rule = JSON.parse(rule);
    } catch {
      rule = null;
    }
  }
  if (rule?.frequency) return rule as ProgramRecurrenceRule;
  if (Array.isArray(event?.daysOfWeek) && event.daysOfWeek.length > 0) {
    return {
      frequency: 'week',
      interval: 1,
      daysOfWeek: event.daysOfWeek.map(Number),
    };
  }
  return null;
};

const isNthWeekdayOfMonth = (
  candidate: moment.Moment,
  ordinal: NonNullable<ProgramRecurrenceRule['monthOrdinal']>,
) => {
  const dayOfMonth = candidate.date();
  if (ordinal === 'last') return dayOfMonth + 7 > candidate.daysInMonth();
  return Math.ceil(dayOfMonth / 7) === ORDINAL_INDEX[ordinal];
};

const ruleMatchesDate = (
  rule: ProgramRecurrenceRule,
  seriesStart: moment.Moment,
  candidate: moment.Moment,
) => {
  if (candidate.isBefore(seriesStart, 'day')) return false;
  const interval = Math.max(1, Number(rule.interval) || 1);
  switch (rule.frequency) {
    case 'day':
      return candidate.diff(seriesStart, 'days') % interval === 0;
    case 'week': {
      const days = rule.daysOfWeek?.length ? rule.daysOfWeek : [seriesStart.day()];
      if (!days.includes(candidate.day())) return false;
      const weeksDiff = candidate
        .clone()
        .startOf('week')
        .diff(seriesStart.clone().startOf('week'), 'weeks');
      return weeksDiff % interval === 0;
    }
    case 'month': {
      const monthsDiff =
        (candidate.year() - seriesStart.year()) * 12 +
        (candidate.month() - seriesStart.month());
      if (monthsDiff % interval !== 0) return false;
      if (
        rule.monthMode === 'weekday' &&
        rule.monthOrdinal != null &&
        rule.monthWeekday != null
      ) {
        return (
          candidate.day() === rule.monthWeekday &&
          isNthWeekdayOfMonth(candidate, rule.monthOrdinal)
        );
      }
      const monthDay = rule.monthDay ?? seriesStart.date();
      return candidate.date() === Math.min(monthDay, candidate.daysInMonth());
    }
    case 'year':
      return (
        (candidate.year() - seriesStart.year()) % interval === 0 &&
        candidate.month() === seriesStart.month() &&
        candidate.date() === seriesStart.date()
      );
    default:
      return false;
  }
};

/** Mirrors the backend's recurrence.util.ts occurrence expansion; open-ended series are capped to 12 months. */
export const expandProgramOccurrenceDates = (
  rule: ProgramRecurrenceRule,
  startDate: string,
  untilUnix?: number | null,
  cancelledDates?: string[] | null,
): string[] => {
  const seriesStart = moment(startDate, DATE_FORMAT, true);
  if (!seriesStart.isValid()) return [];
  const windowEnd = untilUnix
    ? moment.unix(untilUnix)
    : seriesStart.clone().add(OPEN_ENDED_WINDOW_MONTHS, 'months');
  const cancelled = new Set(cancelledDates ?? []);
  const dates: string[] = [];
  for (
    const cursor = seriesStart.clone();
    cursor.isSameOrBefore(windowEnd, 'day');
    cursor.add(1, 'day')
  ) {
    const key = cursor.format(DATE_FORMAT);
    if (!cancelled.has(key) && ruleMatchesDate(rule, seriesStart, cursor)) {
      dates.push(key);
    }
  }
  return dates;
};
