import moment from 'moment';

export type RecurrenceFrequency = 'day' | 'week' | 'month' | 'year';
export type RecurrenceEndMode = 'never' | 'date' | 'count';
export type RecurrencePresetKey =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'season'
  | 'yearly'
  | 'custom';

export interface TournamentRecurrenceValue {
  enabled: boolean;
  preset: RecurrencePresetKey;
  frequency: RecurrenceFrequency;
  interval: number;
  daysOfWeek: number[];
  endMode: RecurrenceEndMode;
  untilDate: string;
  count: string;
}

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number;
  daysOfWeek?: number[];
  monthMode?: 'day' | 'weekday';
  monthDay?: number;
}

export const DEFAULT_RECURRENCE: TournamentRecurrenceValue = {
  enabled: false,
  preset: 'weekly',
  frequency: 'week',
  interval: 1,
  daysOfWeek: [],
  endMode: 'never',
  untilDate: '',
  count: '4',
};

export const UNIT_DAYS: Record<RecurrenceFrequency, number> = {
  day: 1,
  week: 7,
  month: 28,
  year: 365,
};

export const RECURRENCE_PRESETS: {
  key: Exclude<RecurrencePresetKey, 'custom'>;
  frequency: RecurrenceFrequency;
  interval: number;
}[] = [
  {key: 'daily', frequency: 'day', interval: 1},
  {key: 'weekly', frequency: 'week', interval: 1},
  {key: 'monthly', frequency: 'month', interval: 1},
  {key: 'season', frequency: 'week', interval: 13},
  {key: 'yearly', frequency: 'year', interval: 1},
];

const DATE_FORMAT = 'YYYY-MM-DD';
const MAX_PREVIEW = 6;
const MAX_ITERATIONS = 1000;
export const MAX_OCCURRENCES = 100;

export const getDurationDays = (startDate: string, endDate?: string) => {
  if (!startDate || !endDate) return 1;
  const diff = moment(endDate, DATE_FORMAT).diff(
    moment(startDate, DATE_FORMAT),
    'days',
  );
  return Math.max(diff + 1, 1);
};

export const intervalSpanDays = (
  frequency: RecurrenceFrequency,
  interval: number,
) => UNIT_DAYS[frequency] * interval;

export const isIntervalAllowed = (
  frequency: RecurrenceFrequency,
  interval: number,
  durationDays: number,
) => intervalSpanDays(frequency, interval) >= durationDays;

export const minCustomInterval = (
  frequency: RecurrenceFrequency,
  durationDays: number,
) => Math.max(Math.ceil(durationDays / UNIT_DAYS[frequency]), 1);

export const getAllowedPresets = (durationDays: number) =>
  RECURRENCE_PRESETS.filter(p =>
    isIntervalAllowed(p.frequency, p.interval, durationDays),
  );

export const getHiddenPresets = (durationDays: number) =>
  RECURRENCE_PRESETS.filter(
    p => !isIntervalAllowed(p.frequency, p.interval, durationDays),
  );

export const buildRecurrenceRule = (
  value: TournamentRecurrenceValue,
  startDate: string,
  singleDay: boolean,
): RecurrenceRule => {
  const start = moment(startDate, DATE_FORMAT);
  const rule: RecurrenceRule = {
    frequency: value.frequency,
    interval: value.interval,
  };
  if (value.frequency === 'week') {
    rule.daysOfWeek =
      singleDay && value.preset !== 'season' && value.daysOfWeek.length
        ? [...value.daysOfWeek].sort((a, b) => a - b)
        : [start.day()];
  }
  if (value.frequency === 'month') {
    rule.monthMode = 'day';
    rule.monthDay = start.date();
  }
  return rule;
};

export const generateOccurrenceStarts = (
  startDate: string,
  rule: RecurrenceRule,
  limit: number,
  untilDate?: string,
): moment.Moment[] => {
  const start = moment(startDate, DATE_FORMAT);
  if (!start.isValid() || rule.interval < 1) return [];
  const until = untilDate ? moment(untilDate, DATE_FORMAT) : undefined;
  const out: moment.Moment[] = [];
  const push = (m: moment.Moment) => {
    if (until && m.isAfter(until, 'day')) return false;
    out.push(m);
    return out.length < limit;
  };

  if (rule.frequency === 'week') {
    const days = rule.daysOfWeek?.length ? rule.daysOfWeek : [start.day()];
    const anchor = start.clone().startOf('week');
    for (let k = 0; k < MAX_ITERATIONS; k++) {
      const base = anchor.clone().add(k * rule.interval, 'weeks');
      if (until && base.isAfter(until, 'day')) break;
      for (const d of days) {
        const date = base.clone().add(d, 'days');
        if (date.isBefore(start, 'day')) continue;
        if (!push(date)) return out;
      }
    }
    return out;
  }

  const unit = (
    {day: 'days', month: 'months', year: 'years'} as const
  )[rule.frequency];
  for (let k = 0; k < MAX_ITERATIONS; k++) {
    if (!push(start.clone().add(k * rule.interval, unit))) break;
  }
  return out;
};

export const resolveUntilDate = (
  value: TournamentRecurrenceValue,
  startDate: string,
  rule: RecurrenceRule,
): string | undefined => {
  if (value.endMode === 'date') return value.untilDate || undefined;
  if (value.endMode !== 'count') return undefined;
  const count = Math.min(parseInt(value.count, 10) || 0, MAX_OCCURRENCES);
  if (count < 1) return undefined;
  const starts = generateOccurrenceStarts(startDate, rule, count);
  return starts.length ? starts[starts.length - 1].format(DATE_FORMAT) : undefined;
};

export const isRecurrenceValid = (
  value: TournamentRecurrenceValue,
  startDate: string,
  endDate?: string,
) => {
  if (!value.enabled) return true;
  if (!startDate || !endDate) return false;
  const duration = getDurationDays(startDate, endDate);
  if (!isIntervalAllowed(value.frequency, value.interval, duration)) {
    return false;
  }
  if (value.endMode === 'date') {
    return !!value.untilDate && value.untilDate >= startDate;
  }
  if (value.endMode === 'count') {
    return (parseInt(value.count, 10) || 0) >= 1;
  }
  return true;
};

export const getOccurrencePreview = (
  value: TournamentRecurrenceValue,
  startDate: string,
  endDate?: string,
) => {
  const duration = getDurationDays(startDate, endDate);
  const rule = buildRecurrenceRule(value, startDate, duration === 1);
  const until = resolveUntilDate(value, startDate, rule);
  if (value.endMode !== 'never' && !until) return [];
  return generateOccurrenceStarts(startDate, rule, MAX_PREVIEW, until).map(
    m => ({
      start: m,
      end: duration > 1 ? m.clone().add(duration - 1, 'days') : undefined,
    }),
  );
};

export const appendRecurrenceToForm = (
  form: FormData,
  value: TournamentRecurrenceValue | undefined,
  startDate: string,
  endDate?: string,
) => {
  if (!value?.enabled || !isRecurrenceValid(value, startDate, endDate)) return;
  const rule = buildRecurrenceRule(
    value,
    startDate,
    getDurationDays(startDate, endDate) === 1,
  );
  const until = resolveUntilDate(value, startDate, rule);
  form.append('recurring', 1 as any);
  form.append('recurrenceRule', JSON.stringify(rule));
  if (until) {
    form.append('untilDate', moment(until, DATE_FORMAT).endOf('day').unix() as any);
  }
};

export const recurrenceJsonFields = (
  value: TournamentRecurrenceValue | undefined,
  startDate: string,
  endDate?: string,
) => {
  if (!value?.enabled || !isRecurrenceValid(value, startDate, endDate)) return {};
  const rule = buildRecurrenceRule(
    value,
    startDate,
    getDurationDays(startDate, endDate) === 1,
  );
  const until = resolveUntilDate(value, startDate, rule);
  return {
    recurring: 1,
    recurrenceRule: rule,
    untilDate: until ? moment(until, DATE_FORMAT).endOf('day').unix() : '',
  };
};

const parseRule = (raw: unknown): RecurrenceRule | null => {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw as RecurrenceRule;
};

export const summarizeRecurrenceRule = (
  raw: unknown,
  daysOfWeekFallback?: unknown,
): string | undefined => {
  const rule = parseRule(raw);
  if (!rule?.frequency) return undefined;
  const interval = Number(rule.interval) || 1;
  const days = Array.isArray(rule.daysOfWeek)
    ? rule.daysOfWeek
    : Array.isArray(daysOfWeekFallback)
    ? (daysOfWeekFallback as number[])
    : [];
  const dayNames = days.map(d => moment.weekdaysShort(d)).join(', ');
  switch (rule.frequency) {
    case 'week': {
      const every =
        interval === 1 ? 'Every' : interval === 2 ? 'Every other' : `Every ${interval} weeks on`;
      return dayNames ? `${every} ${dayNames}` : `${every} week`;
    }
    case 'day':
      return interval === 1 ? 'Daily' : `Every ${interval} days`;
    case 'month':
      return interval === 1 ? 'Monthly' : `Every ${interval} months`;
    case 'year':
      return interval === 1 ? 'Yearly' : `Every ${interval} years`;
    default:
      return undefined;
  }
};

export const recurrenceFromEvent = (ev: any): TournamentRecurrenceValue => {
  if (Number(ev?.recurring) !== 1) return {...DEFAULT_RECURRENCE};
  const rule =
    parseRule(ev?.recurrenceRule) ??
    (Array.isArray(ev?.daysOfWeek) && ev.daysOfWeek.length
      ? {frequency: 'week' as const, interval: 1, daysOfWeek: ev.daysOfWeek}
      : null);
  if (!rule?.frequency || !(rule.frequency in UNIT_DAYS)) {
    return {...DEFAULT_RECURRENCE};
  }
  const interval = Number(rule.interval) || 1;
  const preset =
    RECURRENCE_PRESETS.find(
      p => p.frequency === rule.frequency && p.interval === interval,
    )?.key ?? 'custom';
  const until = Number(ev?.untilDate) || 0;
  return {
    ...DEFAULT_RECURRENCE,
    enabled: true,
    preset,
    frequency: rule.frequency,
    interval,
    daysOfWeek:
      Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length
        ? rule.daysOfWeek.map(Number)
        : rule.frequency === 'week' && ev?.startDate
        ? [moment.unix(Number(ev.startDate)).day()]
        : [],
    endMode: until > 0 ? 'date' : 'never',
    untilDate: until > 0 ? moment.unix(until).format(DATE_FORMAT) : '',
  };
};
