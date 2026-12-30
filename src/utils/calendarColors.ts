import { CalendarColorConfig, CustomCalendarType, GetClubsResType } from '../services/V1/response';
import { parseCalendarColors } from './functions';
import {
  DEFAULT_RESERVATION_COLOR,
  DEFAULT_ADMIN_RESERVATION_COLOR,
  DEFAULT_MEMBER_RESERVATION_COLOR,
  DEFAULT_LESSON_COLOR,
  DEFAULT_COURTBLOCK_COLOR,
  DEFAULT_PROGRAM_COLORS,
  DEFAULT_PROGRAM_FALLBACK,
  DEFAULT_SECTION_COLORS,
} from '../constants/data';

export { parseCalendarColors };

export interface TileColorTriple {
  cardBg: string;
  cardText: string;
  cardBorder: string;
}

// Step 6 — background = 10% opacity, border/text = full opacity.
export const hexToTriple = (hex: string): TileColorTriple => ({
  cardBg: `${hex}1A`,
  cardText: hex,
  cardBorder: hex,
});

const RESERVED_FALLBACK: TileColorTriple = {
  cardBg: '#F3F4F6',
  cardText: '#6B7280',
  cardBorder: '#D1D5DB',
};

// Step 4.5 — color for a reservation tile shown as a "linked/ghost" copy on a
// court column that isn't its actual court (single-court-filter view).
export const getReservedTileColors = (
  config: CalendarColorConfig | undefined,
): TileColorTriple => {
  const color = config?.reserved?.color;
  return color ? hexToTriple(color) : RESERVED_FALLBACK;
};

export type SectionKey = 'ladder' | 'league' | 'tournament' | 'match';

// This app's BookingCalendar normalizes raw API records into its own local
// event shape before rendering — { type, item, ... } — rather than the web
// app's `event.type` / `event.originalData` wrapper. The API itself confirmed
// (via live sampling) that reservation/scheduling records carry NO `category`,
// `memberId`, `eventId`, `isGameReservation`, or `isChallenge` fields, and
// event records use `facilityEventTypeId` / `leagueType` / `eventCategoryId`
// directly (no `originalData` nesting). So this ports the web logic's
// *branches* 1:1 but reads them off the fields that actually exist here:
//  - scheduling/coaching item → item.category, item.memberId (scheduling
//    table row — category present only for court-block-style entries)
//  - reservation item → item.gameId (game/challenge-backed reservation)
//  - program item → item.facilityEventTypeId
//  - tournament item → item.leagueType / item.eventCategoryId
export type BookingCalendarEvent = { type: string; item: any };

const getSectionColor = (
  key: SectionKey,
  config: CalendarColorConfig | undefined,
): string => config?.sections?.[key]?.color || DEFAULT_SECTION_COLORS[key];

const getProgramColor = (
  ptId: string | number | undefined,
  config: CalendarColorConfig | undefined,
  facility: GetClubsResType | undefined,
): string => {
  if (ptId == null) {
    return DEFAULT_PROGRAM_FALLBACK;
  }
  const configured = config?.programTypes?.[ptId]?.color;
  if (configured) {
    return configured;
  }
  const index = facility?.eventTypes?.findIndex(et => String(et.id) === String(ptId)) ?? -1;
  return DEFAULT_PROGRAM_COLORS[index >= 0 ? index : 0] ?? DEFAULT_PROGRAM_FALLBACK;
};

const sectionKeyForItem = (item: any): SectionKey => {
  if (item?.leagueType) {
    return item.leagueType as SectionKey;
  }
  return item?.eventCategoryId === 7 ? 'match' : 'tournament';
};

// Step 5 — court-block category → color.
const blockCategoryColor = (
  category: string,
  config: CalendarColorConfig | undefined,
  facility: GetClubsResType | undefined,
): string => {
  if (category.startsWith('program:')) {
    const ptId = Number(category.split(':')[1]);
    return getProgramColor(ptId, config, facility);
  }
  if (category === 'reservation') {
    return config?.reservation?.color || DEFAULT_RESERVATION_COLOR;
  }
  if (['ladder', 'league', 'tournament', 'match'].includes(category)) {
    return getSectionColor(category as SectionKey, config);
  }
  return config?.courtBlock?.color || DEFAULT_COURTBLOCK_COLOR;
};

// Step 4 (3) — custom type override: a facility-defined color+label tied to
// one specific event (ladder/league/tournament/match) by its id.
const findCustomTypeOverride = (
  ev: BookingCalendarEvent,
  config: CalendarColorConfig | undefined,
) => {
  if (ev.item?.customTypeId != null) {
    const manual = config?.customTypes?.find(ct => ct.id === ev.item.customTypeId);
    if (manual) {
      return manual;
    }
  }
  const targetId = ev.item?.eventId ?? ev.item?.event?.id;
  if (targetId == null) {
    return undefined;
  }
  return config?.customTypes?.find(ct => ct.targetId === targetId);
};

// Step 4 — resolves the color for one calendar tile. Returns:
//  - a TileColorTriple to apply
//  - 'striped' for coach-availability blocks that should render as
//    transparent/dashed rather than solid (Step 4.1 sub-case 2)
//  - null when nothing applies — caller should keep its own default styling
export const resolveEventColor = (
  ev: BookingCalendarEvent,
  config: CalendarColorConfig | undefined,
  facility: GetClubsResType | undefined,
): TileColorTriple | 'striped' | null => {
  const override = findCustomTypeOverride(ev, config);
  if (override) {
    return hexToTriple(override.color);
  }

  if (ev.type === 'scheduling' || ev.type === 'coaching') {
    const item = ev.item;
    if (item?.category) {
      return hexToTriple(blockCategoryColor(item.category, config, facility));
    }
    if (item?.memberId != null) {
      return 'striped';
    }
    return hexToTriple(config?.lesson?.color || DEFAULT_LESSON_COLOR);
  }

  if (ev.type === 'maintenance') {
    return hexToTriple(config?.courtBlock?.color || DEFAULT_COURTBLOCK_COLOR);
  }

  if (ev.type === 'program') {
    const ptId = ev.item?.facilityEventTypeId;
    return hexToTriple(getProgramColor(ptId, config, facility));
  }

  if (ev.type === 'tournament' || ev.type === 'tournament-game') {
    return hexToTriple(getSectionColor(sectionKeyForItem(ev.item), config));
  }

  if (ev.type === 'reservation') {
    const isGameBacked = ev.item?.gameId != null;
    if (isGameBacked) {
      return hexToTriple(getSectionColor(sectionKeyForItem(ev.item), config));
    }
    if (ev.item?.schedulingId != null || ev.item?.segmentId != null) {
      return hexToTriple(config?.lesson?.color || DEFAULT_LESSON_COLOR);
    }
    if (ev.item?.isAdminCreated) {
      return hexToTriple(
        config?.reservationAdmin?.color || config?.reservation?.color || DEFAULT_ADMIN_RESERVATION_COLOR,
      );
    }
    return hexToTriple(config?.reservationMember?.color || DEFAULT_MEMBER_RESERVATION_COLOR);
  }

  return null;
};

// Step 4 (3) — the custom-type override's label is the ONLY case a config
// label is shown on the tile itself; everything else keeps its own label.
export const resolveEventLabel = (
  ev: BookingCalendarEvent,
  config: CalendarColorConfig | undefined,
): string | undefined => findCustomTypeOverride(ev, config)?.label;

export type CalendarColorItemKind = 'base' | 'program' | 'section' | 'custom' | 'block';

export interface CalendarColorItem {
  id: string;
  label: string;
  color: string;
  // Lets the Colors modal write a save back to the right slot in
  // CalendarColorConfig without string-parsing `id`.
  kind: CalendarColorItemKind;
  rawId: string | number;
  // Only set for kind === 'custom' — the event/program this color is
  // optionally assigned to, so the Colors modal can prefill its edit form.
  category?: CustomCalendarType['category'];
  targetId?: number;
  targetName?: string;
}

const SECTION_LABELS: Record<SectionKey, string> = {
  ladder: 'Ladder',
  league: 'League',
  tournament: 'Tournament',
  match: 'Match',
};

// Ladder/League/Tournament rows shown in "Default" — Match is intentionally
// excluded (mirrors the web app's Colors modal, which has no UI for it).
const DEFAULT_SECTION_ORDER: SectionKey[] = ['ladder', 'league', 'tournament'];

// Same lookup resolveEventColor uses, exposed as a flat list for the "Guide"
// legend bar + Colors modal — always shows every configured type for the
// facility (reservation/lesson/courtBlock/reserved + program types +
// section colors + custom overrides), falling back to defaults per-item.
export const buildCalendarLegend = (
  facility: GetClubsResType | undefined,
): {
  defaultColors: CalendarColorItem[];
  customColors: CalendarColorItem[];
  customBlockColors: CalendarColorItem[];
  programColors: CalendarColorItem[];
} => {
  const config = parseCalendarColors(facility);

  const defaultColors: CalendarColorItem[] = [
    {
      id: 'reservationAdmin',
      label: config.reservationAdmin?.label ?? 'Admin Created Reservations',
      color:
        config.reservationAdmin?.color ??
        config.reservation?.color ??
        DEFAULT_ADMIN_RESERVATION_COLOR,
      kind: 'base',
      rawId: 'reservationAdmin',
    },
    {
      id: 'reservationMember',
      label: config.reservationMember?.label ?? 'Member Created Reservations',
      color: config.reservationMember?.color ?? DEFAULT_MEMBER_RESERVATION_COLOR,
      kind: 'base',
      rawId: 'reservationMember',
    },
    ...DEFAULT_SECTION_ORDER.map(key => ({
      id: `section-${key}`,
      label: config.sections?.[key]?.label ?? SECTION_LABELS[key],
      color: getSectionColor(key, config),
      kind: 'section' as const,
      rawId: key,
    })),
    {
      id: 'lesson',
      label: config.lesson?.label ?? 'Lesson',
      color: config.lesson?.color ?? DEFAULT_LESSON_COLOR,
      kind: 'base',
      rawId: 'lesson',
    },
    {
      id: 'courtBlock',
      label: config.courtBlock?.label ?? 'Maintenance Block',
      color: config.courtBlock?.color ?? DEFAULT_COURTBLOCK_COLOR,
      kind: 'base',
      rawId: 'courtBlock',
    },
  ];

  const customColors: CalendarColorItem[] = (config.customTypes ?? []).map(ct => ({
    id: `custom-${ct.id}`,
    label: ct.label,
    color: ct.color,
    kind: 'custom' as const,
    rawId: ct.id,
    category: ct.category,
    targetId: ct.targetId,
    targetName: ct.targetName,
  }));

  const customBlockColors: CalendarColorItem[] = (config.customBlockTypes ?? []).map(
    cb => ({
      id: `block-${cb.id}`,
      label: cb.label,
      color: cb.color,
      kind: 'block' as const,
      rawId: cb.id,
    }),
  );

  const programColors: CalendarColorItem[] = (facility?.eventTypes ?? []).map(
    (et, index) => ({
      id: `program-${et.id}`,
      label: config.programTypes?.[et.id]?.label ?? et.name,
      color:
        config.programTypes?.[et.id]?.color ??
        DEFAULT_PROGRAM_COLORS[index] ??
        DEFAULT_PROGRAM_FALLBACK,
      kind: 'program',
      rawId: et.id,
    }),
  );

  return { defaultColors, customColors, customBlockColors, programColors };
};
