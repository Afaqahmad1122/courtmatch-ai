import moment from 'moment';

export type WeekDayAssignment = 'morning' | 'afternoon' | 'fullDay';

export interface WeekSlot {
  from: string;
  to: string;
  price: string;
  lunchIncluded: boolean;
}

export interface WeekEntry {
  id: string;
  name: string;
  participantsPerSession: string;
  startDate: string;
  endDate: string;
  morning: WeekSlot;
  afternoon: WeekSlot;
  fullDayPrice: string;
  fullDayLunchIncluded: boolean;
  activeWeekdays: number[];
  /** date (YYYY-MM-DD) -> assigned slot; starts empty, filled in per-date by the admin — nothing defaults. */
  dayAssignments: Record<string, WeekDayAssignment>;
  expanded: boolean;
}

export interface FlattenedWeekSession {
  type: 'session';
  date: string;
  from: string;
  to: string;
  cost: string;
  capacity: string;
  classification: WeekDayAssignment;
  lunchIncluded: 0 | 1;
  weekIndex: number;
  weekName: string;
}

const emptyWeekSlot = (): WeekSlot => ({ from: '', to: '', price: '', lunchIncluded: false });

export const createWeek = (): WeekEntry => ({
  id: `w${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  participantsPerSession: '',
  startDate: '',
  endDate: '',
  morning: emptyWeekSlot(),
  afternoon: emptyWeekSlot(),
  fullDayPrice: '',
  fullDayLunchIncluded: false,
  activeWeekdays: [],
  dayAssignments: {},
  expanded: true,
});

/** Every date (YYYY-MM-DD) in [startDate, endDate] whose weekday is toggled on — mirrors the
 * web's per-date row list in WeekSessionsComponent.tsx that the admin assigns a slot to. */
export const getWeekActiveDates = (week: WeekEntry): string[] => {
  if (!week.startDate || !week.endDate || week.activeWeekdays.length === 0) return [];
  const dates: string[] = [];
  const end = moment(week.endDate);
  let cursor = moment(week.startDate);
  while (cursor.isSameOrBefore(end, 'day')) {
    if (week.activeWeekdays.includes(cursor.day())) {
      dates.push(cursor.format('YYYY-MM-DD'));
    }
    cursor = cursor.clone().add(1, 'day');
  }
  return dates;
};

/** Human-readable list of what is still missing on a week; empty means the week is complete. */
export const getWeekIssues = (week: WeekEntry): string[] => {
  const issues: string[] = [];
  if (!week.name.trim()) issues.push('Enter a week name');
  if (!week.participantsPerSession.trim()) issues.push('Enter participants per session');
  if (!week.startDate) issues.push('Select a start date');
  if (!week.endDate) issues.push('Select an end date');
  if (week.startDate && week.endDate) {
    if (week.activeWeekdays.length === 0) {
      issues.push('Select at least one day this week runs');
    } else {
      const dates = getWeekActiveDates(week);
      if (dates.length === 0) {
        issues.push('None of the selected days fall between the start and end date');
      } else {
        const unassigned = dates.filter(d => !week.dayAssignments[d]).length;
        if (unassigned > 0) {
          issues.push(
            `Assign Morning, Afternoon or Full day to ${unassigned} date${unassigned > 1 ? 's' : ''}`,
          );
        }
        const usedSlots = new Set(dates.map(d => week.dayAssignments[d]));
        if (usedSlots.has('morning')) {
          if (!(week.morning.from && week.morning.to && week.morning.price)) {
            issues.push('Morning needs a start time, end time and price');
          } else if (week.morning.to <= week.morning.from) {
            issues.push('Morning end time must be after start time');
          }
        }
        if (usedSlots.has('afternoon')) {
          if (!(week.afternoon.from && week.afternoon.to && week.afternoon.price)) {
            issues.push('Afternoon needs a start time, end time and price');
          } else if (week.afternoon.to <= week.afternoon.from) {
            issues.push('Afternoon end time must be after start time');
          }
        }
        if (usedSlots.has('fullDay')) {
          if (!(week.morning.from && week.afternoon.to && week.fullDayPrice)) {
            issues.push('Full day needs Morning start time, Afternoon end time and a price');
          } else if (week.afternoon.to <= week.morning.from) {
            issues.push('Full day end time must be after start time');
          }
        }
      }
    }
  }
  return issues;
};

/** Mirrors web's isWeekComplete: name, participants, both dates, an assignment for every
 * active date, and from/to/price filled on whichever slot(s) are actually assigned. Drives
 * both the per-card Save-button disable and the inline hint list off the same conditions. */
export const isWeekComplete = (week: WeekEntry): boolean => getWeekIssues(week).length === 0;

/** Mirrors web's flattenWeeksToSessions exactly: one row per active date, pulled from
 * week.slots[assignedSlotKey] (Full day = Morning.from + Afternoon.to, own price/lunch).
 * A date with no assignment, or an assigned slot missing from/to, is silently skipped —
 * same as web (it produces no session row rather than erroring). */
export const flattenWeeksToSessions = (weeks: WeekEntry[]): FlattenedWeekSession[] => {
  const rows: FlattenedWeekSession[] = [];
  weeks.forEach((week, weekIndex) => {
    getWeekActiveDates(week).forEach(date => {
      const assignedSlotKey = week.dayAssignments[date];
      const slot =
        assignedSlotKey === 'morning'
          ? week.morning
          : assignedSlotKey === 'afternoon'
          ? week.afternoon
          : assignedSlotKey === 'fullDay'
          ? {
              from: week.morning.from,
              to: week.afternoon.to,
              price: week.fullDayPrice,
              lunchIncluded: week.fullDayLunchIncluded,
            }
          : undefined;
      if (!slot?.from || !slot?.to || slot.to <= slot.from) return;
      rows.push({
        type: 'session',
        date,
        from: slot.from,
        to: slot.to,
        cost: slot.price,
        capacity: week.participantsPerSession,
        classification: assignedSlotKey as WeekDayAssignment,
        lunchIncluded: slot.lunchIncluded ? 1 : 0,
        weekIndex,
        weekName: week.name,
      });
    });
  });
  return rows;
};

const splitDateTime = (dateTimeString?: string) => {
  if (!dateTimeString) return { date: '', time: '' };
  const [date, time] = dateTimeString.split(' ');
  return { date: date ?? '', time: time ? time.substring(0, 5) : '' };
};

/** Reverse of flattenWeeksToSessions — regroups the flat GET /event/{id} `sessions` rows
 * (identified by weekIndex != null) back into week cards for the admin edit UI. Mirrors
 * web's date/time derivation: split startDateString/endDateString rather than re-deriving
 * from a unix timestamp, since that's what the raw row actually carries. */
export const reconstructWeeksFromSessions = (rawSessions: any[]): WeekEntry[] => {
  const byWeekIndex = new Map<number, any[]>();
  (rawSessions ?? [])
    .filter(s => s?.weekIndex != null)
    .forEach(s => {
      const idx = Number(s.weekIndex);
      if (!byWeekIndex.has(idx)) byWeekIndex.set(idx, []);
      byWeekIndex.get(idx)!.push(s);
    });

  return Array.from(byWeekIndex.keys())
    .sort((a, b) => a - b)
    .map(weekIndex => {
      const rows = byWeekIndex
        .get(weekIndex)!
        .map(s => {
          const start = splitDateTime(s.startDateString);
          const end = splitDateTime(s.endDateString);
          return {
            date: start.date,
            from: start.time,
            to: end.time,
            cost: s.cost != null ? String(s.cost) : '',
            capacity: s.capacity != null ? String(s.capacity) : '',
            classification: s.classification as WeekDayAssignment,
            lunchIncluded: !!s.lunchIncluded,
            weekName: s.weekName ?? '',
          };
        })
        .filter(r => r.date)
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

      const week = createWeek();
      week.id = `w-existing-${weekIndex}`;
      week.name = rows[0]?.weekName ?? '';
      week.participantsPerSession = rows[0]?.capacity ?? '';
      week.startDate = rows[0]?.date ?? '';
      week.endDate = rows[rows.length - 1]?.date ?? '';
      week.expanded = false;

      const morningRow = rows.find(r => r.classification === 'morning');
      const afternoonRow = rows.find(r => r.classification === 'afternoon');
      const fullDayRow = rows.find(r => r.classification === 'fullDay');

      if (morningRow) {
        week.morning = {
          from: morningRow.from,
          to: morningRow.to,
          price: morningRow.cost,
          lunchIncluded: morningRow.lunchIncluded,
        };
      } else if (fullDayRow) {
        week.morning = { ...week.morning, from: fullDayRow.from };
      }
      if (afternoonRow) {
        week.afternoon = {
          from: afternoonRow.from,
          to: afternoonRow.to,
          price: afternoonRow.cost,
          lunchIncluded: afternoonRow.lunchIncluded,
        };
      } else if (fullDayRow) {
        week.afternoon = { ...week.afternoon, to: fullDayRow.to };
      }
      if (fullDayRow) {
        week.fullDayPrice = fullDayRow.cost;
        week.fullDayLunchIncluded = fullDayRow.lunchIncluded;
      }

      const activeWeekdays = new Set<number>();
      const dayAssignments: Record<string, WeekDayAssignment> = {};
      rows.forEach(r => {
        activeWeekdays.add(moment(r.date).day());
        dayAssignments[r.date] = r.classification;
      });
      week.activeWeekdays = Array.from(activeWeekdays).sort((a, b) => a - b);
      week.dayAssignments = dayAssignments;

      return week;
    });
};
