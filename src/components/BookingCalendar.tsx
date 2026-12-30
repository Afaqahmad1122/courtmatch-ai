import moment from 'moment';
import { useTranslation } from 'react-i18next';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { calendarAssetsHandler, reservationStatus, StatusType } from '../constants/data';
import { extractInstructorRows, formatFullName, generateTimeSlots, getDayOfWeek, mergeAvailabilityWindows } from '../utils/functions';
import { parseCalendarColors, getReservedTileColors, resolveEventColor, resolveEventLabel } from '../utils/calendarColors';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  GetClubsResType,
  GetReservationResType,
  GetResourcesCourtsType,
  SportType,
} from '../services/V1/response';
import { useNavigation } from '@react-navigation/native';
import { getFacilityInstructorsAction } from '../services/V1/actions';
import Spinner from './Spinner';
import { useAppSelector } from '../redux/hooks';
import { useFacilityPermission } from '../utils/useFacilityPermission';
import FastImage from '@d11/react-native-fast-image';
import { LockSvg, ProgramCalendarSvg } from '../assets/icons';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from 'react-native-svg';

const CELL_HEIGHT = normalize(40);
const PROGRAM_LINE_HEIGHT = normalize(16);
const PROGRAM_LINE_GAP = normalize(4);
const PROGRAM_CHROME_HEIGHT = normalize(6) * 2 + 2 + normalize(24);
const programHeightForLines = (lines: number) =>
  PROGRAM_CHROME_HEIGHT +
  lines * PROGRAM_LINE_HEIGHT +
  (lines - 1) * PROGRAM_LINE_GAP;

// Maps a "HH:mm" time to a (possibly fractional) position in the `times`
// grid. `times.indexOf` only matches times that fall exactly on a slot
// boundary — an event ending at e.g. 12:30 in an hourly grid would miss
// entirely and fall back to a 1-slot span, squashing its card's text.
// Computing the offset from the grid's start time avoids that.
const timeToSlotIndex = (time: string, times: string[], stepMinutes: number) => {
  const exact = times.indexOf(time);
  if (exact >= 0) return exact;
  if (!times.length || !stepMinutes) return -1;
  const diffMinutes = moment(time, 'HH:mm').diff(moment(times[0], 'HH:mm'), 'minutes');
  return diffMinutes / stepMinutes;
};

// Time-overlapping events in the same court column get split into side-by-side
// lanes so their text never renders on top of each other.
const assignEventLanes = (
  events: { id: string; startTime: string; endTime: string }[],
  times: string[],
  stepMinutes: number,
) => {
  const layout = new Map<string, { lane: number; laneCount: number }>();
  const items = events
    .map(ev => {
      const startIdx = timeToSlotIndex(ev.startTime, times, stepMinutes);
      let endIdx = timeToSlotIndex(ev.endTime, times, stepMinutes);
      if (startIdx < 0) return null;
      if (endIdx <= startIdx) endIdx = startIdx + 1;
      return { ev, startIdx, endIdx };
    })
    .filter((x): x is { ev: typeof events[0]; startIdx: number; endIdx: number } => !!x)
    .sort((a, b) => a.startIdx - b.startIdx || a.endIdx - b.endIdx);

  let lanes: { endIdx: number }[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -Infinity;

  const flushCluster = () => {
    if (!cluster.length) return;
    const laneCount = Math.max(...cluster.map(c => layout.get(c.ev.id)!.lane)) + 1;
    cluster.forEach(c => {
      layout.get(c.ev.id)!.laneCount = laneCount;
    });
    cluster = [];
  };

  items.forEach(item => {
    if (item.startIdx >= clusterEnd) {
      flushCluster();
      lanes = [];
      clusterEnd = -Infinity;
    }
    let lane = lanes.findIndex(l => l.endIdx <= item.startIdx);
    if (lane === -1) {
      lane = lanes.length;
      lanes.push({ endIdx: item.endIdx });
    } else {
      lanes[lane].endIdx = item.endIdx;
    }
    layout.set(item.ev.id, { lane, laneCount: 1 });
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.endIdx);
  });
  flushCluster();

  return layout;
};

const SCHEDULING_COLORS = [
  { cardBg: '#FFE3FF', cardBorder: '#C9BBC9', cardText: '#5D475D' },
  { cardBg: '#EBE0FF', cardBorder: '#AF9DD0', cardText: '#43375B' },
  { cardBg: '#FFD5BF', cardBorder: '#CE8E6D', cardText: '#513425' },
  { cardBg: '#E8E8E8', cardBorder: '#B7B7B7', cardText: '#434343' },
  { cardBg: '#E8FFDD', cardBorder: '#BFD7B3', cardText: '#525D4D' },
  { cardBg: '#FEF4FF', cardBorder: '#DBC6DD', cardText: '#4D2F50' },
  { cardBg: '#E5F8FE', cardBorder: '#A9C0C8', cardText: '#38616E' },
  { cardBg: '#F5F5ED', cardBorder: '#D0D0BA', cardText: '#4D4D36' },
  { cardBg: '#FFFFE5', cardBorder: '#D9D9B1', cardText: '#4E4E2F' },
  { cardBg: '#DEEFFF', cardBorder: '#AAC7E3', cardText: '#3D5972' },
  { cardBg: '#FFF0D3', cardBorder: '#D7C7A9', cardText: '#514838' },
  { cardBg: '#E5D5CB', cardBorder: '#BAA597', cardText: '#322821' },
  { cardBg: '#DFEEED', cardBorder: '#86AFAD', cardText: '#214644' },
  { cardBg: '#FFE3E8', cardBorder: '#DD9FAA', cardText: '#533439' },
  { cardBg: '#FFEDE5', cardBorder: '#EABBA7', cardText: '#5C4034' },
  { cardBg: '#E2FFF3', cardBorder: '#A1DBC3', cardText: '#265743' },
];


const InstructorOverlayStripes: React.FC<{ patternId: string }> = ({ patternId }) => (
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
    <Defs>
      <Pattern
        id={patternId}
        patternUnits="userSpaceOnUse"
        width={14}
        height={14}
        patternTransform="rotate(45)">
        <Rect width={14} height={14} fill={myColors.white} />
        <Line x1={0} y1={0} x2={0} y2={14} stroke="#FFE6BA" strokeWidth={6} />
      </Pattern>
    </Defs>
    <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
  </Svg>
);

const PastCellStripes: React.FC<{ patternId: string }> = ({ patternId }) => (
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
    <Defs>
      <Pattern
        id={patternId}
        patternUnits="userSpaceOnUse"
        width={8}
        height={8}
        patternTransform="rotate(45)">
        <Rect width={8} height={8} fill="#E0E0E0" />
        <Line x1={0} y1={0} x2={0} y2={8} stroke="rgba(0, 0, 0, 0.12)" strokeWidth={4} />
      </Pattern>
    </Defs>
    <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
  </Svg>
);

const InstructorFreeIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 12,
  color = '#8A6D3B',
}) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Circle cx={8} cy={5} r={3} fill={color} />
    <Path
      d="M2 14c0-3.3 2.7-6 6-6s6 2.7 6 6"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      fill="none"
    />
  </Svg>
);

const getSchedulingColor = (memberId?: number | string) => {
  const str = memberId?.toString() ?? '';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash | 0;
  }
  return SCHEDULING_COLORS[Math.abs(hash) % SCHEDULING_COLORS.length];
};

interface ColorsType {
  bgColor?: string;
  textColor?: string;
}

export type SetDetailParams = {
  colors: ColorsType;
  item: GetReservationResType['data'][0];
  canEdit?: boolean;
  isLesson?: boolean;
  coach?: { userId?: number; name?: string; profileImage?: string };
};

interface Props {
  timeFormat: 12 | 24;
  selectedDate: string;
  sports: SportType[] | undefined;
  clubDetail: GetClubsResType | undefined;
  clubCourts: GetResourcesCourtsType['data'];
  bookingsData: GetReservationResType['data'];
  schedulings?: any[];
  programs?: any[];
  tournamentGames?: any[];
  setDetail: (params: SetDetailParams) => void;
  onProgramPress?: (program: any) => void;
  refetch?: () => void;
  isLoading?: boolean;
  overlayInstructorAvailability?: boolean;
  reserveStatus?: keyof StatusType;
}

const BookingCalendar: React.FC<Props> = ({
  sports,
  setDetail,
  onProgramPress,
  clubDetail,
  clubCourts,
  timeFormat,
  selectedDate,
  bookingsData,
  schedulings = [],
  programs = [],
  tournamentGames = [],
  refetch,
  isLoading,
  overlayInstructorAvailability = false,
  reserveStatus = 'confirmed',
}) => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { canManageReservation } = useFacilityPermission();
  const [times, setTimes] = useState<string[]>([]);
  const [displayTimes, setDisplayTimes] = useState<string[]>([]);
  const [, setNowTick] = useState(() => moment());

  useEffect(() => {
    const interval = setInterval(() => setNowTick(moment()), 60000);
    return () => clearInterval(interval);
  }, []);

  // isCoach on a reservation participant is a global user flag and isn't
  // reliably set just because someone is a club instructor — cross-check
  // against the facility's actual instructor roster (roleId=9) too.
  const [clubInstructorIds, setClubInstructorIds] = useState<Map<number, any>>(new Map());
  useEffect(() => {
    if (!clubDetail?.id) return;
    let cancelled = false;
    getFacilityInstructorsAction({ clubId: clubDetail.id, pageSize: 200 })
      .then(res => {
        if (cancelled) return;
        setClubInstructorIds(
          new Map(extractInstructorRows(res).map((row: any) => [row.userId, row])),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [clubDetail?.id]);

  const cellDivisionCount = clubDetail?.cellDivisionCount ?? 2;
  const calendarColorConfig = useMemo(() => parseCalendarColors(clubDetail), [clubDetail]);

  const verticalScrollRef = useRef<ScrollView>(null);
  const horizontalScrollRef = useRef<ScrollView>(null);
  const headerScrollRef = useRef<ScrollView>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const prevBookingsRef = useRef<{ date: string; ids: Set<number> } | null>(
    null,
  );

  const getCourtAvailability = (
    court: GetResourcesCourtsType['data'][0],
  ): { fromTime: string | null; toTime: string | null } => {
    const availability = (court?.availabilities?.[0] as any) ?? null;
    if (!availability) {
      return { fromTime: null, toTime: null };
    }
    const day = getDayOfWeek(selectedDate)?.toLowerCase();
    const fromRaw = availability?.[`${day}From`];
    const toRaw = availability?.[`${day}To`];
    const toHHmm = (v?: string | null) =>
      v ? moment(v, ['HH:mm:ss', 'HH:mm']).format('HH:mm') : null;
    return { fromTime: toHHmm(fromRaw), toTime: toHHmm(toRaw) };
  };

  const isTimeSlotAvailable = (
    court: GetResourcesCourtsType['data'][0],
    time: string,
  ) => {
    const { fromTime, toTime } = getCourtAvailability(court);
    if (!fromTime || !toTime) {
      return true;
    }
    const slot = moment(time, 'HH:mm');
    return (
      slot.isSameOrAfter(moment(fromTime, 'HH:mm')) &&
      slot.isBefore(moment(toTime, 'HH:mm'))
    );
  };

  useEffect(() => {
    if (selectedDate && clubDetail?.workHours[0]) {
      const day = getDayOfWeek(selectedDate);
      const slots = generateTimeSlots(
        day?.toLowerCase(),
        clubDetail?.workHours[0],
        cellDivisionCount,
      );
      setTimes(slots);
      const workHours = clubDetail?.workHours[0] as any;
      const toKey = `${day?.toLowerCase()}To`;
      const endTime = workHours?.[toKey]
        ? moment(workHours[toKey], 'HH:mm:ss').format('HH:mm')
        : null;
      setDisplayTimes(endTime ? [...slots, endTime] : slots);
    }
  }, [selectedDate, cellDivisionCount, clubDetail?.workHours]);

  // Auto-scroll so a newly created reservation's block is fully visible.
  // bookingsData is a full refetch after booking, so an id absent from the
  // previous snapshot (same date) means a reservation was just added.
  useEffect(() => {
    if (!times.length) {
      return;
    }
    const currentIds = new Set(
      (bookingsData ?? [])
        .map(r => r.id)
        .filter((id): id is number => id != null),
    );
    const prev = prevBookingsRef.current;

    if (prev && prev.date === selectedDate) {
      const newIds = [...currentIds].filter(id => !prev.ids.has(id));
      if (newIds.length) {
        const newest = bookingsData?.find(r => r.id === newIds[newIds.length - 1]);
        if (
          newest &&
          selectedDate === moment(newest.startTime).format('YYYY-MM-DD')
        ) {
          const startIdx = times.indexOf(moment(newest.startTime).format('HH:mm'));
          const endIdx = times.indexOf(moment(newest.endTime).format('HH:mm'));

          if (startIdx >= 0) {
            const span = endIdx > startIdx ? endIdx - startIdx : 1;
            const blockTop = startIdx * CELL_HEIGHT;
            const blockHeight = span * CELL_HEIGHT;

            const minMargin = normalize(16);
            const desiredY =
              viewportHeight > 0
                ? blockTop - Math.max(minMargin, (viewportHeight - blockHeight) / 2)
                : blockTop - minMargin;
            verticalScrollRef.current?.scrollTo({
              y: Math.max(0, desiredY),
              animated: true,
            });

            const courtIdx = clubCourts?.findIndex(c => c.id === newest.resourceId) ?? -1;
            if (courtIdx >= 0) {
              const courtColumnWidth = normalize(200);
              horizontalScrollRef.current?.scrollTo({
                x: Math.max(0, courtIdx * courtColumnWidth),
                animated: true,
              });
            }
          }
        }
      }
    }

    prevBookingsRef.current = { date: selectedDate, ids: currentIds };
  }, [bookingsData, times, selectedDate, clubCourts, viewportHeight]);

  const onPressHandler = (
    court: GetResourcesCourtsType['data'][0],
    time: string,
    bgColor?: string,
    textColor?: string,
    item?: GetReservationResType['data'][0],
    linked = false,
    schedulingId?: number,
    schedulingItem?: any,
    fromOverlay = false,
    instructorWindows: { start: string; end: string }[] | null = null,
  ) => {
    if (!item) {
      const courtsDropdown = clubCourts?.map(x => ({
        id: x.id,
        cost: x.cost,
        label: x.name,
        value: x.name,
        maxReservation: x.maxReservation,
        availabilities: mergeAvailabilityWindows(x.availabilities),
        prices: x.prices,
        linked: x.linked,
      }));
      if (
        moment().isAfter(
          moment(
            `${selectedDate} ${moment(time, 'HH:mm')
              .add(60 / cellDivisionCount, 'minutes')
              .format('HH:mm')}`,
          ),
        )
      ) {
        return;
      }
      (navigation.navigate as any)('ReserveCourt', {
        courtsDropdown,
        selectedDate,
        selectedTime: time,
       
        selectedCourt: { resourceId: court.id },
        schedulingId: schedulingItem?.id ?? schedulingId,
        schedulingItem: schedulingItem,
        fromOverlay,
        instructorWindows,
        refetch: () => refetch?.(),
      });
    }
    if (item && !linked && (item?.userId === userInfo?.userId || canManageReservation)) {
      setDetail({ item, colors: { bgColor, textColor }, canEdit: item?.userId === userInfo?.userId || canManageReservation });
    }
  };

  const getSportColors = (sportId?: number) => {
    const sport = sports?.find(s => s.id === sportId);
    return {
      cardBg: sport?.cardBg,
      cardText: sport?.cardText,
      cardBorder: sport?.cardBorder,
    };
  };

  // Collect all unique event cards for a court column
  const matchesStatusFilter = (status: number | undefined) => {
    if (reserveStatus === 'all') {
      return status !== reservationStatus.failed && status !== reservationStatus.canceled;
    }
    return status === reservationStatus[reserveStatus];
  };

  const getCourtEvents = (court: GetResourcesCourtsType['data'][0]) => {
    const linkedResource =
      (court?.linked as any[])?.map((x: any) => x.id) ?? [];
    const dayOfWeek = moment(selectedDate).day();
    const edgeTime = (ts: number) => moment(ts).format('HH:mm');
    const seen = new Set<string>();
    const events: {
      id: string;
      type:
      | 'reservation'
      | 'scheduling'
      | 'program'
      | 'tournament'
      | 'coaching';
      item: any;
      linked: boolean;
      startTime: string;
      endTime: string;
    }[] = [];

    // reservations (including coach lesson reservations with schedulingId and coach reservations with memberId)
    bookingsData
      ?.filter(r => selectedDate === moment(r.startTime).format('YYYY-MM-DD'))
      ?.forEach(r => {
       
        if ((r as any)?.schedulingId) {
        
          const parentScheduling = schedulings?.find(
            s => s.id === (r as any)?.schedulingId,
          );

          const schedulingCourtId = parentScheduling?.resourceId ?? r.resourceId;
          const isLinkedScheduling =
            schedulingCourtId !== court.id &&
            linkedResource.includes(schedulingCourtId);
          if (schedulingCourtId !== court.id && !isLinkedScheduling) {
            return;
          }

          const key = `coach-reservation-${r.id}`;
          if (seen.has(key)) {
            return;
          }
          seen.add(key);
          events.push({
            id: key,
            type: 'reservation',
            item: r,
            linked: false,
            startTime: edgeTime(r.startTime),
            endTime: edgeTime(r.endTime),
          });
          return;
        }

        // Regular court reservations
        const isLinked =
          r.resourceId !== court.id && linkedResource.includes(r.resourceId);
        const isOwn = r.resourceId === court.id;
        if ((!isOwn && !isLinked) || !matchesStatusFilter(r.status)) {
          return;
        }
        const key = `reservation-${r.id}`;
        if (seen.has(key)) {
          return;
        }
        seen.add(key);
        events.push({
          id: key,
          type: 'reservation',
          item: r,
          linked: isLinked,
          startTime: edgeTime(r.startTime),
          endTime: edgeTime(r.endTime),
        });
      });

    schedulings?.forEach(s => {
    
      const isCoachAvailability = !!s.memberId;
      if (!isCoachAvailability) {
        if (!s.resourceId) {
          return;
        }
        if (s.resourceId !== court.id && !linkedResource.includes(s.resourceId)) {
          return;
        }
      } else if (s.resourceId) {
        // Coach availability tied to a specific court — same rule as any
        // other resource-bound scheduling item.
        if (s.resourceId !== court.id && !linkedResource.includes(s.resourceId)) {
          return;
        }
      } else {
        // No resourceId: this is an unassigned coach-availability window —
        // getCoachFreeIntervals handles it separately (blockedRanges +
        // cross-court busy subtraction), it doesn't get a raw tile here.
        return;
      }

      if (!matchesStatusFilter(s.status)) {
        return;
      }
      const matchesDay =
        (s.type === 1 && s.dayOfWeek?.includes(dayOfWeek)) ||
        (s.type === 2 && s.specificDate === selectedDate);
      if (!matchesDay) {
        return;
      }
      const key = `${s.memberId ? 'coaching' : 'scheduling'}-${s.id}`;
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      events.push({
        id: key,
        type: s.memberId ? 'coaching' : 'scheduling',
        item: s,
        linked: false,
        startTime: moment(s.startTime, 'HH:mm:ss').format('HH:mm'),
        endTime: moment(s.endTime, 'HH:mm:ss').format('HH:mm'),
      });
    });

    // programs
    programs?.forEach(p => {
      if (!p.resourceId) {
        return;
      }
      if (p.resourceId !== court.id && !linkedResource.includes(p.resourceId)) {
        return;
      }
      const pStart = p.startDateString
        ? moment(p.startDateString).format('YYYY-MM-DD')
        : null;
      const pEnd = p.endDateString
        ? moment(p.endDateString).format('YYYY-MM-DD')
        : null;
      if (!pStart || !pEnd || selectedDate < pStart || selectedDate > pEnd) {
        return;
      }
      const key = `program-${p.id}`;
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      events.push({
        id: key,
        type: 'program',
        item: p,
        linked: false,
        startTime: moment(p.startDateString).format('HH:mm'),
        endTime: moment(p.endDateString).format('HH:mm'),
      });
    });

    // tournament games
    tournamentGames?.forEach(g => {
      if (!g.resourceId) {
        return;
      }
      if (g.resourceId !== court.id && !linkedResource.includes(g.resourceId)) {
        return;
      }
      const gStart = g.startDateString
        ? moment(g.startDateString).format('YYYY-MM-DD')
        : null;
      const gEnd = g.endDateString
        ? moment(g.endDateString).format('YYYY-MM-DD')
        : null;
      if (!gStart || !gEnd || selectedDate < gStart || selectedDate > gEnd) {
        return;
      }
      const key = `tournament-${g.id}`;
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      events.push({
        id: key,
        type: 'tournament',
        item: g,
        linked: false,
        startTime: moment(g.startDateString).format('HH:mm'),
        endTime: moment(g.endDateString).format('HH:mm'),
      });
    });

    return events;
  };

  const SchedulingSegmentType = { COURT: 1, BLOCK: 2 } as const;

  const toMin = (t: string) => {
    const str = String(t ?? '');
    const timePart = str.includes(' ')
      ? str.split(' ').pop()!
      : str.includes('T')
        ? str.split('T')[1]
        : str;
    const [h, m] = timePart.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const toTimeStr = (mins: number) =>
    `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

  // A date-scoped blockedRanges entry REPLACES the base (specificDate null)
  // ranges of its own segmentType for that day — it doesn't add on top.
  const resolveBlockedRangesForDay = (ranges: any[], day: string) => {
    const byType = new Map<number, any[]>();
    (ranges ?? []).forEach((r: any) => {
      const type = r?.segmentType ?? SchedulingSegmentType.COURT;
      if (!byType.has(type)) byType.set(type, []);
      byType.get(type)!.push(r);
    });
    const out: any[] = [];
    byType.forEach(typeRanges => {
      const overrides = typeRanges.filter(
        (b: any) =>
          b.specificDate != null && String(b.specificDate).slice(0, 10) === day,
      );
      out.push(
        ...(overrides.length > 0
          ? overrides
          : typeRanges.filter((b: any) => b.specificDate == null)),
      );
    });
    return out;
  };

  const coachWindowMatchesDay = (s: any, day: string) => {
    const dayOfWeek = moment(day).day();
    if (s.type === 1 && s.dayOfWeek?.includes(dayOfWeek)) {
      if (s.startDate && day < s.startDate) return false;
      if (s.endDate && day > s.endDate) return false;
      const nWeeks = Number(s.repeatEveryNWeeks) || 1;
      if (nWeeks > 1 && s.startDate) {
        const weeksDiff = moment(day)
          .startOf('week')
          .diff(moment(s.startDate).startOf('week'), 'weeks');
        if (weeksDiff < 0 || weeksDiff % nWeeks !== 0) return false;
      }
      return true;
    }
    return (s.type === 2 || s.type === 3) && s.specificDate === day;
  };

  // Mirrors web's coachOverlayIntervals: each unassigned (resourceId-null)
  // coach-availability window minus its blockedRanges minus the coach's busy
  // time from reservations on ANY court, split into free sub-intervals.
  const getCoachFreeIntervals = (day: string) => {
    const coachBusyByDay = new Map<string, [number, number][]>();
    (bookingsData ?? [])
      .filter(r => day === moment(r.startTime).format('YYYY-MM-DD'))
      .forEach(r => {
        const participantIds = ((r as any).users ?? [])
          .map((u: any) => (u?.userId != null ? String(u.userId) : null))
          .filter(Boolean) as string[];
        if (!participantIds.length) return;
        const s = toMin(moment(r.startTime).format('HH:mm'));
        const e = toMin(moment(r.endTime).format('HH:mm'));
        if (e <= s) return;
        participantIds.forEach(id => {
          if (!coachBusyByDay.has(id)) coachBusyByDay.set(id, []);
          coachBusyByDay.get(id)!.push([s, e]);
        });
      });

    const coachWindows = (schedulings ?? []).filter(
      (s: any) => !!s.memberId && !s.resourceId && s.segmentId == null,
    );

    // Pass 1: a coach's own BLOCK ranges also carve their other windows.
    coachWindows.forEach((s: any) => {
      if (!coachWindowMatchesDay(s, day)) return;
      const blocks = resolveBlockedRangesForDay(s.blockedRanges ?? [], day)
        .map((b: any) => [toMin(b.start), toMin(b.end)] as [number, number])
        .filter(([a, b]) => b > a);
      if (!blocks.length) return;
      const id = String(s.memberId);
      if (!coachBusyByDay.has(id)) coachBusyByDay.set(id, []);
      coachBusyByDay.get(id)!.push(...blocks);
    });

    // Pass 2: window minus blocks minus busy → free sub-intervals.
    const intervals: {
      start: string;
      end: string;
      memberId: string;
      pricedSportIds: number[];
    }[] = [];
    coachWindows.forEach((s: any) => {
      if (!coachWindowMatchesDay(s, day)) return;
      const winStart = toMin(s.startTime);
      const winEnd = toMin(s.endTime);
      const blocks = resolveBlockedRangesForDay(s.blockedRanges ?? [], day).map(
        (b: any) => ({ s: toMin(b.start), e: toMin(b.end) }),
      );
      const busy = (coachBusyByDay.get(String(s.memberId)) ?? []).map(
        ([a, b]) => ({ s: a, e: b }),
      );
      const unavailable = [...blocks, ...busy]
        .filter(b => b.e > b.s)
        .sort((a, b) => a.s - b.s);
      const pricedSportIds = ((s.pricedSportIds ?? []) as any[]).map(Number);

      const push = (start: number, end: number) => {
        if (end > start) {
          intervals.push({
            start: toTimeStr(start),
            end: toTimeStr(end),
            memberId: String(s.memberId),
            pricedSportIds,
          });
        }
      };
      if (!unavailable.length) {
        push(winStart, winEnd);
        return;
      }
      let cursor = winStart;
      unavailable.forEach(b => {
        if (b.e <= winStart || b.s >= winEnd) return;
        const bs = Math.max(winStart, b.s);
        const be = Math.min(winEnd, b.e);
        if (bs > cursor) push(cursor, bs);
        cursor = Math.max(cursor, be);
      });
      push(cursor, winEnd);
    });
    return intervals;
  };

  // Merges overlapping coach-availability ("coaching") blocks into contiguous
  // free-instructor-count segments, e.g. two coaches free 7-8 then one free
  // 8-9 becomes [{7-8, count:2}, {8-9, count:1}] — mirrors the web overlay.
  const getInstructorOverlaySegments = (
    court: GetResourcesCourtsType['data'][0],
    events: ReturnType<typeof getCourtEvents>,
  ) => {
    const courtSportId = (court as any)?.sportId;
    const freeIntervals = getCoachFreeIntervals(selectedDate).filter(iv =>
      iv.pricedSportIds.includes(courtSportId),
    );
    if (!freeIntervals.length) {
      return [];
    }
    const points = Array.from(
      new Set(freeIntervals.flatMap(iv => [iv.start, iv.end])),
    ).sort();
    const rawSegments: { start: string; end: string; count: number }[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const segStart = points[i];
      const segEnd = points[i + 1];
      const covering = freeIntervals.filter(
        iv => iv.start <= segStart && iv.end >= segEnd,
      );
      const count = new Set(covering.map(iv => iv.memberId)).size;
      if (count > 0) {
        rawSegments.push({ start: segStart, end: segEnd, count });
      }
    }

    const occupied = events
      .filter(e => e.type !== 'coaching')
      .map(e => [e.startTime, e.endTime] as [string, string])
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

    const segments: { start: string; end: string; count: number }[] = [];
    rawSegments.forEach(seg => {
      let cursor = seg.start;
      occupied.forEach(([occStart, occEnd]) => {
        if (occEnd <= seg.start || occStart >= seg.end) {
          return;
        }
        const start = occStart > seg.start ? occStart : seg.start;
        const end = occEnd < seg.end ? occEnd : seg.end;
        if (start > cursor) {
          segments.push({ start: cursor, end: start, count: seg.count });
        }
        if (end > cursor) {
          cursor = end;
        }
      });
      if (cursor < seg.end) {
        segments.push({ start: cursor, end: seg.end, count: seg.count });
      }
    });
    return segments;
  };

  const renderCourtColumn = (court: GetResourcesCourtsType['data'][0]) => {
    const events = getCourtEvents(court);
    const overlaySegments = overlayInstructorAvailability
      ? getInstructorOverlaySegments(court, events)
      : [];
    const overlayWindows = overlaySegments.map(({ start, end }) => ({
      start,
      end,
    }));
    const stepMinutes = 60 / cellDivisionCount;
    const eventLanes = assignEventLanes(events, times, stepMinutes);
    return (
      <View key={court.id} style={styles.courtColumn}>
        {/* Grid cells */}
        {times.map((time, index) => {
          const isPast = moment().isAfter(
            moment(
              `${selectedDate} ${moment(time, 'HH:mm')
                .add(60 / cellDivisionCount, 'minutes')
                .format('HH:mm')}`,
            ),
          );
          const isAvailable = isTimeSlotAvailable(court, time);
          return (
            <Pressable
              key={time}
              disabled={!isAvailable}
              onPress={() =>
                isAvailable
                  ? onPressHandler(court, time, undefined, undefined)
                  : undefined
              }
              style={styles.cellPressable}>
              <View
                style={[
                  styles.cell,
                  {
                    borderTopWidth: index === 0 ? 1 : 0,
                    borderBottomWidth:
                      moment(times[index + 1], 'HH:mm').minutes() === 0 ||
                        index === times.length - 1
                        ? 1
                        : 0.4,
                    backgroundColor: isPast
                      ? '#E0E0E0'
                      : !isAvailable
                        ? 'rgba(120, 120, 120, 0.15)'
                        : myColors.white,
                  },
                ]}
              />
              {isPast && <PastCellStripes patternId={`past-cell-${court.id}-${time}`} />}
            </Pressable>
          );
        })}

        {/* Event cards — rendered once per event, absolutely positioned */}
        {events.map(ev => {
          const startIdx = timeToSlotIndex(ev.startTime, times, stepMinutes);
          const endIdx = timeToSlotIndex(ev.endTime, times, stepMinutes);
          if (startIdx < 0) {
            return null;
          }
          const span = endIdx > startIdx ? endIdx - startIdx : 1;
          const top = startIdx * CELL_HEIGHT + 4;
          const height = span * CELL_HEIGHT - 8;

          const { lane, laneCount } = eventLanes.get(ev.id) ?? { lane: 0, laneCount: 1 };
          const laneStyle =
            laneCount > 1
              ? {
                left: `${(lane * 100) / laneCount}%` as const,
                right: undefined,
                width: `${100 / laneCount}%` as const,
              }
              : null;

          if (ev.type === 'reservation') {
            const reservedItem = ev.item as GetReservationResType['data'][0];
            const sportId = (reservedItem as any)?.resource?.sportId;
            const resolvedColor = resolveEventColor(ev, calendarColorConfig, clubDetail);
            const sportColors = getSportColors(sportId);
            const { cardBg, cardText, cardBorder } =
              resolvedColor && resolvedColor !== 'striped' ? resolvedColor : sportColors;
            const { icon } = calendarAssetsHandler(sportId);
            const isLinked = ev.linked;

            // Coach lesson reservations should appear on top of scheduling events
            const isCoachLesson = ev.id.startsWith('coach-reservation-');
            const zIndex = isCoachLesson ? 20 : undefined;

            // For coach lesson reservations, use smaller width (nested styling) but keep height based on time
            const nestedHeight = height;
            const nestedTop = top;
            const nestedMarginLeft = isCoachLesson ? normalize(12) : 0;
            const nestedMarginRight = isCoachLesson ? normalize(8) : 0;

            // Only owner can edit/cancel
            const isOwner = reservedItem.userId === userInfo?.userId;
            // Check if current user is a participant (user or guest)
            const isParticipant =
              isOwner ||
              reservedItem.users?.some(u => u.userId === userInfo?.userId) ||
              (reservedItem as any).guests?.some(
                (g: any) => g.userId === userInfo?.userId,
              );

            // Show as "Reserved" only if linked or not a participant —
            // admins (ManageReservation) see every tile in full, like the web calendar.
            const isReadOnlyReserved = isLinked || (!isParticipant && !canManageReservation);

            const diffMin = moment(reservedItem.endTime).diff(
              moment(reservedItem.startTime),
              'minutes',
            );
            const fmt = (ts: number) =>
              timeFormat === 12
                ? moment(ts).format('hh:mm A')
                : moment(ts).format('HH:mm');

            if (isReadOnlyReserved) {
              const reservedColors = isLinked ? getReservedTileColors(calendarColorConfig) : null;
              const reservedText = reservedColors?.cardText ?? '#000';
              // The backend masks reservations the viewer may not see
              // (fullyMaskReservation): userId is nulled and the label becomes
              // "Reserved". Admins/owner/participants never get a masked row.
              const masked = reservedItem as any;
              // Reservations never carry a `name` field (only `title`) - the masked
              // shape from fullyMaskReservation() only ever sets userId/title.
              const isPrivateReservation =
                masked?.userId == null || masked?.title === 'Reserved';
              return (
                <View
                  key={ev.id}
                  style={[
                    styles.eventCard,
                    styles.otherReservationBg,
                    {
                      top: nestedTop,
                      height: nestedHeight,
                      zIndex,
                      marginLeft: nestedMarginLeft,
                      marginRight: nestedMarginRight,
                      backgroundColor: reservedColors?.cardBg ?? '#cacaca',
                      borderColor: reservedColors?.cardBorder,
                      borderWidth: reservedColors ? 1 : 0,
                    },
                    laneStyle,
                  ]}>
                  <Text
                    style={[
                      styles.reservationTime,
                      {
                        color: reservedText,
                        fontSize: isCoachLesson ? 11 : 12,

                      },
                    ]}
                    numberOfLines={1}>
                    {isPrivateReservation
                      ? `${fmt(reservedItem.startTime)} - ${fmt(reservedItem.endTime)}`
                      : 'Reserved'}
                  </Text>
                  {isPrivateReservation && diffMin > 30 ? (
                    <View style={styles.privateTileRow}>
                      <LockSvg color={reservedText} width={12} height={12} />
                      <Text
                        style={[styles.reservationName, { color: reservedText }]}
                        numberOfLines={1}>
                        {t('private')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            }

            const instructorParticipant = reservedItem.users?.find(
              u =>
                Number(u.userId) !== Number(reservedItem.userId) &&
                (clubInstructorIds.has(Number(u.userId)) || Number(u.isCoach) === 1),
            );
            const instructorRosterRow = instructorParticipant
              ? clubInstructorIds.get(Number(instructorParticipant.userId))
              : undefined;
            const hasInstructor = isCoachLesson || !!instructorParticipant;
            const reservationTypeLabel = hasInstructor
              ? t('court_plus_lesson')
              : t('court_only');

            return (
              <Pressable
                key={ev.id}
                style={[
                  styles.eventCard,
                  styles.eventCardBorder,
                  {
                    top: nestedTop,
                    height: nestedHeight,
                    backgroundColor: cardBg ?? myColors.white,
                    borderColor: cardBorder ?? 'transparent',
                    zIndex,
                    marginLeft: nestedMarginLeft,
                    marginRight: nestedMarginRight,
                    borderWidth: isCoachLesson ? 0.5 : 1,
                  },
                  laneStyle,
                ]}
                onPress={() =>
                  setDetail({
                    item: reservedItem,
                    colors: { bgColor: cardBg, textColor: cardText },
                    canEdit: isOwner || canManageReservation,
                    isLesson: hasInstructor,
                    coach: instructorParticipant
                      ? {
                        userId: Number(instructorParticipant.userId),
                        name:
                          formatFullName(instructorRosterRow) ||
                          formatFullName(instructorParticipant),
                        profileImage:
                          instructorParticipant.profileImage ||
                          instructorRosterRow?.profileImage,
                      }
                      : undefined,
                  })
                }>
                <View style={styles.cardBadge}>
                  <Text
                    style={[
                      styles.cardBadgeText,
                      { color: cardText },
                      isCoachLesson ? styles.cardBadgeTextSmall : null,
                    ]}
                    numberOfLines={1}>
                    {reservationTypeLabel}
                  </Text>
                </View>
                <View style={styles.cardHeaderRow}>
                  <Text
                    style={[
                      styles.reservationTime,
                      {
                        color: cardText,
                        fontSize: isCoachLesson ? 10 : 12,
                      },
                    ]}
                    numberOfLines={1}>
                    {fmt(reservedItem.startTime)}
                    {' - '}
                    {fmt(reservedItem.endTime)}
                  </Text>
                  {!isCoachLesson && icon}
                </View>
                {diffMin > 30 && (
                  <Text
                    style={[
                      styles.reservationName,
                      {
                        color: cardText,
                        fontSize: isCoachLesson ? 10 : 12,
                      },
                    ]}
                    numberOfLines={1}>
                    {
                      reservedItem.users?.find(
                        x => x.userId === reservedItem.userId,
                      )?.firstName
                    }
                  </Text>
                )}
              </Pressable>
            );
          }

          // scheduling / coach lesson / program / tournament
          let overlaySportId: number | undefined;
          let eventTypeLabel = '';
          let defaultBlockBg = '#E8F5E9';
          let defaultBlockText = '#2E7D32';
          let defaultBlockBorder = '#2E7D32';

          if (ev.type === 'coaching') {
            eventTypeLabel = 'Lesson';
            const schedColor = getSchedulingColor((ev.item as any)?.memberId);
            defaultBlockBg = schedColor.cardBg;
            defaultBlockText = schedColor.cardText;
            defaultBlockBorder = schedColor.cardBorder;
          } else if (ev.type === 'scheduling') {
            eventTypeLabel = 'Available';
            const schedColor = getSchedulingColor((ev.item as any)?.memberId);
            defaultBlockBg = schedColor.cardBg;
            defaultBlockText = schedColor.cardText;
            defaultBlockBorder = schedColor.cardBorder;
          } else if (ev.type === 'program') {
            // For programs, get sportId from the resource/court based on resourceId
            const programCourt = clubCourts?.find(
              c => c.id === (ev.item as any)?.resourceId,
            );
            overlaySportId = programCourt?.sportId ?? (ev.item as any)?.sportId;
            eventTypeLabel = 'Program';
            defaultBlockBg = '#E3F2FD';
            defaultBlockText = '#1565C0';
            defaultBlockBorder = '#1565C0';
          } else if (ev.type === 'tournament') {
            // For tournaments, try to get from sportId or from resource
            overlaySportId =
              (ev.item as any)?.sportId ?? (ev.item as any)?.resource?.sportId;
            eventTypeLabel = 'Tournament';
            defaultBlockBg = '#FFF3E0';
            defaultBlockText = '#E65100';
            defaultBlockBorder = '#E65100';
          } else if (ev.type === 'reservation') {
            overlaySportId =
              (ev.item as any)?.resource?.sportId ??
              clubCourts?.find(c => c.id === (ev.item as any)?.resourceId)?.sportId;
          }

          const sportColors = getSportColors(overlaySportId);
          const { icon: sportIcon } = calendarAssetsHandler(overlaySportId);

          const resolvedBlockColor = resolveEventColor(ev, calendarColorConfig, clubDetail);
          const isStriped = resolvedBlockColor === 'striped';
          const configColor =
            resolvedBlockColor && resolvedBlockColor !== 'striped' ? resolvedBlockColor : null;

          const fallbackBg =
            ev.type === 'program' || ev.type === 'tournament'
              ? sportColors.cardBg ?? defaultBlockBg
              : defaultBlockBg;
          const fallbackText =
            ev.type === 'program' || ev.type === 'tournament'
              ? sportColors.cardText ?? defaultBlockText
              : defaultBlockText;
          const fallbackBorder =
            ev.type === 'program' || ev.type === 'tournament'
              ? sportColors.cardBorder ?? fallbackText
              : defaultBlockBorder;

          const blockBg = isStriped ? 'transparent' : configColor?.cardBg ?? fallbackBg;
          const blockText = isStriped ? myColors.neutral70 : configColor?.cardText ?? fallbackText;
          const blockBorderColor = isStriped
            ? myColors.neutral70
            : configColor?.cardBorder ?? fallbackBorder;
          const blockLabel =
            resolveEventLabel(ev, calendarColorConfig) ?? ev.item?.name ?? ev.item?.title ?? ev.type;
          const typeLabel = eventTypeLabel;

          const fmtTime = (t: string) =>
            timeFormat === 12 ? moment(t, 'HH:mm').format('hh:mm A') : t;

          // Make coaching events clickable to navigate to ReserveCourt
          if (ev.type === 'coaching') {
            // Superseded by the aggregate free-instructor-count overlay below.
            if (overlayInstructorAvailability) {
              return null;
            }
            const coachingItem = ev.item as any;
            const isCoachingOwner = coachingItem?.userId === userInfo?.userId;

            // Show as "Reserved" if not the owner — admins see the full tile.
            if (!isCoachingOwner && !canManageReservation) {
              const reservedColors = getReservedTileColors(calendarColorConfig);
              return (
                <View
                  key={ev.id}
                  style={[
                    styles.eventCard,
                    styles.otherReservationBg,
                    {
                      top,
                      height,
                      zIndex: 10,
                      backgroundColor: reservedColors?.cardBg ?? '#cacaca',
                      borderColor: reservedColors?.cardBorder,
                      borderWidth: reservedColors ? 1 : 0,
                    },
                    laneStyle,
                  ]}>
                  <Text
                    style={[
                      styles.reservationTime,
                      { color: reservedColors?.cardText ?? myColors.neutral70 },
                    ]}
                    numberOfLines={1}>
                    Reserved
                  </Text>
                </View>
              );
            }

            const coachName =
              coachingItem?.firstName ?? blockLabel?.split("'")[0] ?? blockLabel;
            const stripePatternId = `coaching-stripe-${ev.id}`;

            return (
              <Pressable
                key={ev.id}
                style={[
                  styles.eventCard,
                  styles.eventCardBorder,
                  {
                    top,
                    height,
                    borderColor: '#D8B27A',
                    zIndex: 10,
                  },
                  laneStyle,
                ]}
                onPress={() =>
                  onPressHandler(
                    court,
                    ev.startTime,
                    blockBg,
                    blockText,
                    undefined,
                    false,
                    (ev.item as any)?.id,
                    ev.item,
                  )
                }>
                <InstructorOverlayStripes patternId={stripePatternId} />
                <View style={styles.coachingBadge}>
                  <Text style={styles.coachingBadgeText} numberOfLines={1}>
                    {'🔑 '}
                    {coachName}
                  </Text>
                </View>
              </Pressable>
            );
          }

          if (ev.type === 'program') {
            const programItem = ev.item as any;
            const capacity = programItem?.capacity ?? 0;
            const remaining = capacity - (programItem?.enrolledCount ?? 0);
            const instructorNames = (programItem?.instructors ?? [])
              .map((i: any) => i.firstName)
              .filter(Boolean)
              .join(', ');
            const showProgramTitle = height >= programHeightForLines(3);
            const showProgramInstructors =
              !!instructorNames &&
              height >= programHeightForLines(showProgramTitle ? 4 : 3);

            return (
              <Pressable
                key={ev.id}
                style={[
                  styles.programCard,
                  {
                    top,
                    height,
                    backgroundColor: blockBg,
                    borderColor: blockBorderColor,
                  },
                  laneStyle,
                ]}
                onPress={() =>
                  onProgramPress?.({
                    ...programItem,
                    colors: {
                      bgColor: blockBg,
                      textColor: blockText,
                      borderColor: blockBorderColor,
                    },
                  })
                }>
                <View style={styles.programBody}>
                  <View style={styles.programTimeRow}>
                    <Text
                      style={[styles.programTimeText, { color: blockText }]}
                      numberOfLines={1}>
                      {fmtTime(ev.startTime)}
                      {' - '}
                      {fmtTime(ev.endTime)}
                    </Text>
                    {sportIcon}
                  </View>
                  {showProgramTitle && (
                    <Text
                      style={[styles.programTitle, { color: blockText }]}
                      numberOfLines={1}>
                      {blockLabel}
                    </Text>
                  )}
                  <Text
                    style={[styles.programMeta, { color: blockText }]}
                    numberOfLines={1}>
                    {capacity} - {remaining} Remaining
                  </Text>
                  {showProgramInstructors && (
                    <Text
                      style={[styles.programMeta, { color: blockText }]}
                      numberOfLines={1}>
                      Instr: {instructorNames}
                    </Text>
                  )}
                </View>
                <View
                  style={[styles.programPill, { backgroundColor: blockBorderColor }]}>
                  <ProgramCalendarSvg
                    width={normalize(12)}
                    height={normalize(12)}
                    color={myColors.white}
                  />
                  <Text style={styles.programPillText} numberOfLines={1}>
                    {typeLabel}
                  </Text>
                </View>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={ev.id}
              style={[
                styles.eventCard,
                styles.eventCardBorder,
                {
                  top,
                  height,
                  backgroundColor: blockBg,
                  borderColor: blockBorderColor,
                  borderStyle: ev.type === 'scheduling' ? 'dashed' : 'solid',
                },
                laneStyle,
              ]}
              onPress={() =>
                ev.type === 'scheduling'
                  ? onPressHandler(
                    court,
                    ev.startTime,
                    blockBg,
                    blockText,
                    undefined,
                    false,
                    undefined,
                    ev.item,
                  )
                  : undefined
              }>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardBadge}>
                  <Text style={[styles.cardBadgeText, { color: blockText }]}>
                    {typeLabel}
                  </Text>
                </View>
                {ev.type !== 'scheduling' && sportIcon}
              </View>
              <Text
                style={[styles.reservationTime, { color: blockText }]}
                numberOfLines={1}>
                {fmtTime(ev.startTime)}
                {' - '}
                {fmtTime(ev.endTime)}
              </Text>
              <Text
                style={[styles.reservationName, { color: blockText }]}
                numberOfLines={1}>
                {blockLabel}
              </Text>
            </Pressable>
          );
        })}

        {overlaySegments.map(seg => {
          const startIdx = times.indexOf(seg.start);
          const endIdx = times.indexOf(seg.end);
          if (startIdx < 0) {
            return null;
          }
          const span = endIdx > startIdx ? endIdx - startIdx : 1;
          const top = startIdx * CELL_HEIGHT;
          const height = span * CELL_HEIGHT;
          const patternId = `instructor-stripe-${court.id}-${seg.start.replace(':', '')}`;
          const isPast = moment().isAfter(moment(`${selectedDate} ${seg.end}`));

          return (
            <Pressable
              key={`overlay-${court.id}-${seg.start}-${seg.end}`}
              disabled={isPast}
              style={[
                styles.overlaySegment,
                { top, height },
                isPast && styles.overlaySegmentPast,
              ]}
              onPress={e => {
                const tappedIdx =
                  startIdx + Math.floor(e.nativeEvent.locationY / CELL_HEIGHT);
                const tappedTime = times[tappedIdx] ?? seg.start;

                const coveringCoach = events.find(
                  ev =>
                    ev.type === 'coaching' &&
                    ev.startTime <= tappedTime &&
                    ev.endTime > tappedTime,
                );
                onPressHandler(
                  court,
                  tappedTime,
                  undefined,
                  undefined,
                  undefined,
                  false,
                  undefined,
                  coveringCoach?.item,
                  true,
                  overlayWindows,
                );
              }}>
              <InstructorOverlayStripes patternId={patternId} />
              <View style={styles.overlayBadge}>
                <InstructorFreeIcon />
                <Text style={styles.overlayBadgeText} numberOfLines={1}>
                  {seg.count} instructor{seg.count > 1 ? 's' : ''} free
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  };

  if (isLoading) {
    return <Spinner color={myColors.primary} />;
  }

  return (
    <>
      {/* Frozen court header row */}
      <View style={styles.stickyHeaderRow}>
        <View style={styles.timeColumn} />
        <View style={styles.gridFlex}>
          <ScrollView
            ref={headerScrollRef}
            horizontal
            scrollEnabled={false}
            showsHorizontalScrollIndicator={false}>
            <View style={styles.courtRow}>
              {clubCourts?.map(court => (
                <View key={court.id} style={styles.courtHeader}>
                  {court?.imageLinks?.files?.[0]?.link ? (
                    <FastImage
                      source={{ uri: court.imageLinks.files[0].link }}
                      style={styles.courtImage}
                    />
                  ) : (
                    <FastImage
                      source={require('../assets/images/court.jpeg')}
                      style={styles.courtImage}
                    />
                  )}
                  <Text numberOfLines={1} style={styles.courtName}>
                    {court.name}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
      <ScrollView
        ref={verticalScrollRef}
        onLayout={e => setViewportHeight(e.nativeEvent.layout.height)}>
        <View style={styles.outerRow}>
          {/* Time labels column */}
          <View style={styles.timeColumn}>
            {displayTimes.map((i, idx) => {
              const isEndLabel =
                idx === displayTimes.length - 1 && idx === times.length;
              const now = moment();
              const slotMinutes = 60 / cellDivisionCount;
              const active =
                !isEndLabel &&
                now >= moment(i, 'HH:mm') &&
                now < moment(i, 'HH:mm').add(slotMinutes, 'minutes');
              const nowMinutes = now.minutes() % slotMinutes;
              const top = (nowMinutes / slotMinutes) * CELL_HEIGHT;
              const showLabel =
                isEndLabel ||
                moment(i, 'HH:mm').minutes() % (120 / cellDivisionCount) === 0;

              return (
                <View
                  key={i}
                  style={
                    isEndLabel ? styles.endTimeContainer : styles.timeContainer
                  }>
                  {active && now.isSame(moment(selectedDate), 'day') ? (
                    <View style={[styles.nowLine, { top }]} />
                  ) : null}
                  {showLabel && (
                    <View style={styles.labelContainer}>
                      <Text style={styles.timeLabel}>
                        {moment(i, 'HH:mm').format('h A')}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* Court columns */}
          <View style={styles.gridFlex}>
            <ScrollView
              ref={horizontalScrollRef}
              horizontal
              scrollEventThrottle={16}
              onScroll={e =>
                headerScrollRef.current?.scrollTo({
                  x: e.nativeEvent.contentOffset.x,
                  animated: false,
                })
              }>
              <View style={styles.gridInner}>
                {/* Court columns with event cards */}
                <View style={styles.columnsRow}>
                  {clubCourts?.map(court => renderCourtColumn(court))}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stickyHeaderRow: {
    flexDirection: 'row',
    paddingLeft: 16,
    backgroundColor: myColors.white,
  },
  outerRow: {
    flexDirection: 'row',
    paddingBottom: 90,
    paddingLeft: 16,
  },
  timeColumn: {
    width: normalize(60),
    marginRight: 16
  },
  gridFlex: {
    flex: 1,
  },
  gridInner: {
    flexDirection: 'column',
  },
  courtRow: {
    flexDirection: 'row',
  },
  courtHeader: {
    gap: 5,
    flexDirection: 'row',
    alignItems: 'center',
    width: normalize(200),
    height: normalize(72),
  },
  courtImage: {
    backgroundColor: '#cecece',
    width: 32,
    height: 32,
    borderRadius: 4,
  },
  courtName: {
    flex: 1,
    fontSize: 14,
    fontFamily: font[500],
    color: myColors.neutral,
  },
  columnsRow: {
    flexDirection: 'row',
  },
  courtColumn: {
    width: normalize(200),
    position: 'relative',
  },
  timeContainer: {
    height: CELL_HEIGHT,
  },
  endTimeContainer: {
    height: normalize(20),
  },
  timeLabel: {
    textAlign: 'center',
    width: normalize(60),
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  labelContainer: {
    zIndex: 9999,
  },
  nowLine: {
    position: 'absolute',
    width: normalize(60),
    height: 2,
    backgroundColor: 'rgba(234, 67, 53, 0.45)',
    zIndex: 10,
  },
  cellPressable: {
    position: 'relative',
  },
  cell: {
    borderEndWidth: 1,
    borderBottomWidth: 1,
    width: normalize(200),
    height: CELL_HEIGHT,
    borderColor: myColors.gray60,
  },
  eventCard: {
    position: 'absolute',
    left: 4,
    right: 4,
    zIndex: 2,
    borderRadius: 4,
    padding: normalize(5),
    overflow: 'hidden',
  },
  eventCardBorder: {
    borderWidth: 1,
  },
  privateTileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    marginTop: 1,
  },
  otherReservationBg: {
    backgroundColor: '#7878781A',
  },
  overlaySegment: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 1,
    overflow: 'hidden',
  },
  overlaySegmentPast: {
    opacity: 0.4,
  },
  overlayBadge: {
    position: 'absolute',
    left: 6,
    bottom: 4,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFE6BA',
    borderRadius: 4,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
  },
  overlayBadgeText: {
    fontSize: normalize(11),
    fontFamily: font[500],
    color: '#8A6D3B',
  },
  coachingBadge: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    right: 4,
    backgroundColor: '#FFE6BA',
    borderRadius: 4,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
  },
  coachingBadgeText: {
    fontSize: normalize(11),
    fontFamily: font[500],
    color: '#8A6D3B',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardBadge: {
    alignSelf: 'flex-start',
    borderRadius: 3,
    marginBottom: 2,
  },
  cardBadgeText: {
    fontFamily: font[600],
    fontSize: normalize(9.5),
  },
  cardBadgeTextSmall: {
    fontSize: normalize(8.5),
  },
  reservationTime: {
    fontFamily: font[500],
    fontSize: normalize(10.5),
  },
  reservationName: {
    fontFamily: font[600],
    fontSize: normalize(10.5),
    marginTop: 1,
  },
  programCard: {
    position: 'absolute',
    left: 4,
    right: 4,
    zIndex: 2,
    borderRadius: 4,
    backgroundColor: '#F0E7FB',
    borderWidth: 1,
    borderColor: '#CFAEEC',
    padding: normalize(6),
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  programBody: {
    gap: normalize(4),
  },
  programTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  programTimeText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#532D74',
  },
  programTitle: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#532D74',
  },
  programMeta: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#532D74',
  },
  programPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(2),
    backgroundColor: '#532D74',
    borderRadius: 4,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    marginTop: normalize(4),
  },
  programPillText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.white,
  },
});

export default BookingCalendar;
