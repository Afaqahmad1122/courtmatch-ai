import moment from 'moment';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import WeeklyCalendar from './WeeklyCalendar';
import DropdownComponent, { DropdownItem } from './DropdownComponent';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { normalize } from '../utils/responsive';
import { useAppSelector } from '../redux/hooks';
import { matchTypes } from '../constants/data';
import { getAllReservationDataAction } from '../services/V1/actions';
import { Logger, generateTimeSlots, getDayOfWeek } from '../utils/functions';

const DEFAULT_MAX_DURATION_MINUTES = 240;
const VISIBLE_PER_GROUP = 2;

type AvailableSlot = {
  start: string;
  end: string;
  candidates: { courtId: number; price: number }[];
};

type Props = {
  onSlotSelected: (params: { courtId: number; date: string; start: string; end: string }) => void;
};

function parseDurationToMinutes(value?: string | number | null): number | null {
  if (value == null || value === '') return null;
  const s = String(value);
  if (s.includes(':')) {
    const [h, m] = s.split(':').map(Number);
    if (Number.isNaN(h)) return null;
    return h * 60 + (Number.isNaN(m) ? 0 : m);
  }
  const hrs = parseFloat(s);
  return Number.isNaN(hrs) ? null : hrs * 60;
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/**
 * "Time & Sport" step for the hide-court-selection booking flow — renders
 * inside ReserveCourt.tsx's own step-1 accordion slot (in place of its usual
 * WeeklyCalendar + court/time grid) when hideCourtPicker is set. Picking a
 * slot hands {courtId, date, start, end} back to the parent, which feeds them
 * into the exact same selectedCourt/selectedTimes state the rest of that
 * screen (players/rentals/checkout/payment) already runs on.
 */
function GatedTimeSportSection({ onSlotSelected }: Props) {
  const { t } = useTranslation();

  const { clubInfo, clubCourts, sports } = useAppSelector(state => state.clubReducer);
  const { userMemberships } = useAppSelector(state => state.userReducer);
  // Time slot labels always render in 12h format for consistency with the
  // rest of the app's time-slot pickers (Add Match, Reserve Court, Book
  // Lesson), regardless of the club's configured display format.
  const timeFormat = 'h:mm A';

  const membershipRow = userMemberships?.find(
    (m: any) => m.membership?.facilityMembership?.facilityId === clubInfo?.id,
  );
  const membershipInfo =
    membershipRow?.endTime > moment().unix()
      ? membershipRow?.membership?.facilityMembership
      : null;
  const membershipCapMinutes = parseDurationToMinutes(membershipInfo?.maxReservationTime);
  const membershipDiscount = Number(membershipInfo?.discountReservation ?? 0);

  const activeCourts = useMemo(
    () => (clubCourts ?? []).filter((c: any) => c.status === 1),
    [clubCourts],
  );

  const sportsWithCourts = useMemo(
    () =>
      (sports ?? []).filter((s: any) =>
        activeCourts.some((c: any) => Number(c.sportId) === Number(s.id)),
      ),
    [sports, activeCourts],
  );

  const sportOptions: DropdownItem<string>[] = useMemo(
    () => sportsWithCourts.map((s: any) => ({ id: s.id, value: String(s.id), label: s.name })),
    [sportsWithCourts],
  );

  const competitionTypeOptions: DropdownItem<string>[] = useMemo(
    () => [
      { id: 0, value: '', label: t('no_restriction') },
      ...matchTypes.map(m => ({ id: m.id, value: String(m.id), label: m.name })),
    ],
    [t],
  );

  const [selectedSportId, setSelectedSportId] = useState<number | undefined>();
  const [selectedDurationMinutes, setSelectedDurationMinutes] = useState<number | undefined>();
  const [selectedCompetitionTypeId, setSelectedCompetitionTypeId] = useState<
    number | undefined
  >();

  useEffect(() => {
    setSelectedSportId(prev => {
      if (prev != null && sportOptions.some(o => o.id === prev)) return prev;
      const tennis = sportOptions.find(
        o => String(o.label).trim().toLowerCase() === 'tennis',
      );
      return tennis ? Number(tennis.id) : prev;
    });
  }, [sportOptions]);

  const today = moment().format('YYYY-MM-DD');
  const [currentWeekDate, setCurrentWeekDate] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);

  const courtsForSport = useMemo(
    () =>
      selectedSportId
        ? activeCourts.filter((c: any) => Number(c.sportId) === Number(selectedSportId))
        : [],
    [activeCourts, selectedSportId],
  );

  const cellDivisionCount = clubInfo?.cellDivisionCount ?? 2;
  const slotMinutes = 60 / cellDivisionCount;

  const courtCapMinutes = useCallback(
    (court: any) => {
      const courtCap = parseDurationToMinutes(court?.maxReservation);
      if (courtCap == null) return membershipCapMinutes;
      if (membershipCapMinutes == null) return courtCap;
      return Math.min(courtCap, membershipCapMinutes);
    },
    [membershipCapMinutes],
  );

  const maxDurationMinutes = useMemo(() => {
    if (!courtsForSport.length) return 0;
    const caps = courtsForSport.map(courtCapMinutes);
    if (caps.some((c: number | null) => c == null)) return DEFAULT_MAX_DURATION_MINUTES;
    return Math.max(...(caps as number[]));
  }, [courtsForSport, courtCapMinutes]);

  const durationOptionsMinutes = useMemo(() => {
    const options: number[] = [];
    for (let m = slotMinutes; m <= maxDurationMinutes; m += slotMinutes) {
      options.push(m);
    }
    return options;
  }, [maxDurationMinutes, slotMinutes]);

  const durationOptions: DropdownItem<string>[] = useMemo(
    () => durationOptionsMinutes.map(m => ({ id: m, value: String(m), label: formatDuration(m) })),
    [durationOptionsMinutes],
  );

  useEffect(() => {
    setSelectedDurationMinutes(prev => {
      if (prev != null && durationOptionsMinutes.includes(prev)) return prev;
      if (!durationOptionsMinutes.length) return undefined;
      const oneHourOrLess = durationOptionsMinutes.filter(m => m <= 60);
      return oneHourOrLess.length
        ? oneHourOrLess[oneHourOrLess.length - 1]
        : durationOptionsMinutes[0];
    });
  }, [durationOptionsMinutes]);

  // Sport-level reservation-in-advance override, mirroring ReserveCourt.tsx's
  // calcReservationInAdvance (which keys off the chosen court's sportId — here
  // the court isn't picked yet, so the chosen sport stands in for it).
  const resolveSportOverride = (raw: any, sportId?: number) => {
    if (!raw || sportId == null) return undefined;
    const overrides = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return overrides?.[String(sportId)]?.primary;
  };
  const reservationMaxDate = useMemo(() => {
    const withAddOnWindow = (days: number) => {
      const addOnDays = membershipInfo?.reservationInAdvanceAddOn;
      const allowed = addOnDays != null ? Math.max(days, Number(addOnDays)) : days;
      return moment().add(allowed, 'day').format('YYYY-MM-DD');
    };
    const sportOverride =
      resolveSportOverride(membershipInfo?.reservationInAdvanceOverrides, selectedSportId) ??
      resolveSportOverride(clubInfo?.reservationInAdvanceOverrides, selectedSportId);
    if (sportOverride !== undefined && sportOverride !== null) {
      return withAddOnWindow(Number(sportOverride));
    }
    const mr = membershipInfo?.reservationInAdvance;
    const cr = clubInfo?.reservationInAdvance;
    const values = [mr, cr].filter((v: any) => v !== null && v !== undefined);
    if (values.length === 0) return null;
    return withAddOnWindow(Math.min(...values.map(Number)));
  }, [membershipInfo, clubInfo, selectedSportId]);

  const [isFetchingBusy, setIsFetchingBusy] = useState(false);
  const [busyReservations, setBusyReservations] = useState<any[]>([]);
  const [busySchedulings, setBusySchedulings] = useState<any[]>([]);
  const [busyPrograms, setBusyPrograms] = useState<any[]>([]);
  const [busyTournamentGames, setBusyTournamentGames] = useState<any[]>([]);

  useEffect(() => {
    if (!clubInfo?.id || !selectedDate) return;
    const controller = new AbortController();
    setIsFetchingBusy(true);
    getAllReservationDataAction({
      startDate: moment(selectedDate).format('YYYY-MM-DD 00:00:00'),
      endDate: moment(selectedDate).format('YYYY-MM-DD 23:59:59'),
      signal: controller.signal,
    })
      .then(result => {
        const reservations: any[] = [];
        const schedulings: any[] = [];
        const programs: any[] = [];
        const tournamentGames: any[] = [];
        (result?.items ?? []).forEach((item: any) => {
          if (
            item.eventId !== undefined &&
            (item.round !== undefined ||
              item.bracket !== undefined ||
              item.stage !== undefined ||
              item.pool !== undefined ||
              (item.teams !== undefined &&
                (Array.isArray(item.teams) || typeof item.teams === 'object')))
          ) {
            tournamentGames.push(item);
          } else if (
            item.type !== undefined &&
            (item.type === 1 || item.type === 2 || item.type === 3) &&
            item.facilityId !== undefined &&
            item.title !== undefined
          ) {
            schedulings.push(item);
          } else if (
            item.startTime &&
            item.endTime &&
            (item.users !== undefined || item.userId !== undefined)
          ) {
            reservations.push(item);
          } else if (
            item.eventCategoryId !== undefined &&
            item.startDate !== undefined &&
            typeof item.startDate === 'number'
          ) {
            programs.push(item);
          } else {
            Logger({ data: item, code: 'gated time sport section item unmatched shape' });
          }
        });
        setBusyReservations(reservations);
        setBusySchedulings(schedulings);
        setBusyPrograms(programs);
        setBusyTournamentGames(tournamentGames);
      })
      .finally(() => setIsFetchingBusy(false));
    return () => controller.abort();
  }, [clubInfo?.id, selectedDate]);

  const busyRangesByCourt = useMemo(() => {
    const map = new Map<number, [string, string][]>();
    const addRange = (courtId: any, from: string, to: string) => {
      const id = Number(courtId);
      if (Number.isNaN(id)) return;
      if (!map.has(id)) map.set(id, []);
      map.get(id)!.push([from, to]);
    };
    const isActive = (status: any) => status !== 0 && status !== -1;
    const dayOfWeekNum = moment(selectedDate).day();

    busyReservations.forEach((r: any) => {
      if (moment(r.startTime).format('YYYY-MM-DD') !== selectedDate) return;
      if (!isActive(r.status)) return;
      let courtId = r.resourceId;
      if (r.schedulingId) {
        const parent = busySchedulings.find((s: any) => s.id === r.schedulingId);
        courtId = parent?.resourceId ?? r.resourceId;
      }
      if (courtId == null) return;
      addRange(courtId, moment(r.startTime).format('HH:mm'), moment(r.endTime).format('HH:mm'));
    });

    busySchedulings.forEach((s: any) => {
      if (s.memberId) return; // coach availability advertising, not court occupancy
      if (!s.resourceId || !isActive(s.status)) return;
      const matchesDay =
        (s.type === 1 && s.dayOfWeek?.includes(dayOfWeekNum)) ||
        (s.type === 2 && s.specificDate === selectedDate);
      if (!matchesDay) return;
      addRange(
        s.resourceId,
        moment(s.startTime, 'HH:mm:ss').format('HH:mm'),
        moment(s.endTime, 'HH:mm:ss').format('HH:mm'),
      );
    });

    busyPrograms.forEach((p: any) => {
      if (!p.resourceId) return;
      const pStart = p.startDateString ? moment(p.startDateString).format('YYYY-MM-DD') : null;
      const pEnd = p.endDateString ? moment(p.endDateString).format('YYYY-MM-DD') : null;
      if (!pStart || !pEnd || selectedDate < pStart || selectedDate > pEnd) return;
      addRange(p.resourceId, moment(p.startDateString).format('HH:mm'), moment(p.endDateString).format('HH:mm'));
    });

    busyTournamentGames.forEach((g: any) => {
      if (!g.resourceId) return;
      const gStart = g.startDateString ? moment(g.startDateString).format('YYYY-MM-DD') : null;
      const gEnd = g.endDateString ? moment(g.endDateString).format('YYYY-MM-DD') : null;
      if (!gStart || !gEnd || selectedDate < gStart || selectedDate > gEnd) return;
      addRange(g.resourceId, moment(g.startDateString).format('HH:mm'), moment(g.endDateString).format('HH:mm'));
    });

    return map;
  }, [busyReservations, busySchedulings, busyPrograms, busyTournamentGames, selectedDate]);

  const priceForCourtWindow = useCallback(
    (court: any, start: string, end: string) => {
      let total = 0;
      let cellStart = moment(start, 'HH:mm');
      const endMoment = moment(end, 'HH:mm');
      while (cellStart.isBefore(endMoment)) {
        const cellEnd = cellStart.clone().add(slotMinutes, 'minutes');
        const cellStartStr = cellStart.format('HH:mm:ss');
        const cellEndStr = cellEnd.format('HH:mm:ss');
        const band = (court?.prices ?? []).find(
          (p: any) => p.startTime <= cellStartStr && p.endTime >= cellEndStr,
        );
        total += Number(band?.price ?? 0) / cellDivisionCount;
        cellStart = cellEnd;
      }
      if (membershipDiscount > 0) {
        total = ((100 - membershipDiscount) * total) / 100;
      }
      return total;
    },
    [slotMinutes, cellDivisionCount, membershipDiscount],
  );

  const availableSlots: AvailableSlot[] = useMemo(() => {
    if (
      !clubInfo?.workHours?.[0] ||
      !selectedDate ||
      !selectedDurationMinutes ||
      !courtsForSport.length
    ) {
      return [];
    }
    const dayLower = getDayOfWeek(selectedDate).toLowerCase();
    const facilityTimes = generateTimeSlots(dayLower, clubInfo.workHours[0], cellDivisionCount);
    if (!facilityTimes.length) return [];

    const facilityToRaw = (clubInfo.workHours[0] as any)?.[`${dayLower}To`];
    const facilityClose = facilityToRaw
      ? moment(facilityToRaw, ['HH:mm:ss', 'HH:mm']).format('HH:mm')
      : null;
    const isToday = selectedDate === moment().format('YYYY-MM-DD');
    const now = moment();

    const slots: AvailableSlot[] = [];

    facilityTimes.forEach(start => {
      const end = moment(start, 'HH:mm').add(selectedDurationMinutes, 'minutes').format('HH:mm');
      if (facilityClose && end > facilityClose) return;
      if (isToday && moment(`${selectedDate} ${start}`, 'YYYY-MM-DD HH:mm').isBefore(now)) return;

      const candidates: { courtId: number; price: number }[] = [];
      courtsForSport.forEach((court: any) => {
        const cap = courtCapMinutes(court);
        if (cap != null && selectedDurationMinutes > cap) return;

        const override = court?.availabilities?.[0];
        const courtFrom = override?.[`${dayLower}From`];
        const courtTo = override?.[`${dayLower}To`];
        if (courtFrom && courtTo) {
          const fromHHmm = moment(courtFrom, ['HH:mm:ss', 'HH:mm']).format('HH:mm');
          const toHHmm = moment(courtTo, ['HH:mm:ss', 'HH:mm']).format('HH:mm');
          if (start < fromHHmm || end > toHHmm) return;
        }

        const linkedIds = (court?.linked as any[])?.map((x: any) => Number(x.id)) ?? [];
        const relevantRanges = [
          ...(busyRangesByCourt.get(Number(court.id)) ?? []),
          ...linkedIds.flatMap(id => busyRangesByCourt.get(id) ?? []),
        ];
        const overlaps = relevantRanges.some(([rs, re]) => rs < end && re > start);
        if (overlaps) return;

        candidates.push({ courtId: court.id, price: priceForCourtWindow(court, start, end) });
      });

      if (candidates.length > 0) {
        slots.push({ start, end, candidates });
      }
    });

    return slots;
  }, [
    clubInfo?.workHours,
    cellDivisionCount,
    selectedDate,
    selectedDurationMinutes,
    courtsForSport,
    courtCapMinutes,
    busyRangesByCourt,
    priceForCourtWindow,
  ]);

  const slotGroups = useMemo(() => {
    const groups: { key: string; label: string; slots: AvailableSlot[] }[] = [
      { key: 'morning', label: t('morning'), slots: [] },
      { key: 'afternoon', label: t('afternoon'), slots: [] },
      { key: 'evening', label: t('evening'), slots: [] },
    ];
    availableSlots.forEach(slot => {
      const hour = moment(slot.start, 'HH:mm').hour();
      const bucket = hour < 12 ? groups[0] : hour < 17 ? groups[1] : groups[2];
      bucket.slots.push(slot);
    });
    return groups.filter(g => g.slots.length > 0);
  }, [availableSlots, t]);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | undefined>();

  useEffect(() => {
    setSelectedSlotKey(undefined);
    setExpandedGroups({});
  }, [selectedSportId, selectedDurationMinutes, selectedDate]);

  const formatTimeRange = (start: string, end: string) =>
    `${moment(start, 'HH:mm').format(timeFormat)} - ${moment(end, 'HH:mm').format(timeFormat)}`;

  const formatSlotPrice = (slot: AvailableSlot) => {
    const prices = slot.candidates.map(c => c.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (Math.abs(max - min) < 0.005) return `$${min.toFixed(2)}`;
    return t('price_range', { min: min.toFixed(2), max: max.toFixed(2) });
  };

  const handleSlotPress = (slot: AvailableSlot) => {
    setSelectedSlotKey(`${slot.start}-${slot.end}`);
    const candidate =
      slot.candidates[Math.floor(Math.random() * slot.candidates.length)];
    onSlotSelected({
      courtId: candidate.courtId,
      date: selectedDate,
      start: slot.start,
      end: slot.end,
    });
  };

  const renderSlotRow = (slot: AvailableSlot) => {
    const key = `${slot.start}-${slot.end}`;
    const selected = selectedSlotKey === key;
    const courtsOpen = slot.candidates.length;
    return (
      <Pressable
        key={key}
        onPress={() => handleSlotPress(slot)}
        style={[styles.slotRow, selected ? styles.slotRowSelected : styles.slotRowDefault]}>
        <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
          {selected ? <View style={styles.radioInner} /> : null}
        </View>
        <View style={styles.slotInfo}>
          <Text style={styles.slotTime}>{formatTimeRange(slot.start, slot.end)}</Text>
          <Text style={styles.slotSubtext}>
            {courtsOpen} {courtsOpen === 1 ? t('court_open') : t('courts_open')}
          </Text>
        </View>
        <Text style={styles.slotPrice}>{formatSlotPrice(slot)}</Text>
      </Pressable>
    );
  };

  return (
    <View>
      <WeeklyCalendar
        disabled={false}
        currentDate={currentWeekDate}
        selectedDate={selectedDate}
        maxDate={reservationMaxDate}
        clubAvailabilities={clubInfo?.workHours}
        setCurrentDate={setCurrentWeekDate}
        setSelectedDate={d => {
          setSelectedDate(d);
          setCurrentWeekDate(d);
        }}
      />

      <View style={styles.fieldsBlock}>
        <DropdownComponent
          labelInside
          label={t('sport')}
          placeHolder={t('select_sport')}
          disabled={!sportOptions.length}
          data={sportOptions}
          value={sportOptions.find(o => o.id === selectedSportId)}
          onValueChange={item => setSelectedSportId(Number(item.id))}
        />
        <DropdownComponent
          labelInside
          label={t('duration')}
          disabled={!durationOptions.length}
          data={durationOptions}
          value={durationOptions.find(o => o.id === selectedDurationMinutes)}
          onValueChange={item => setSelectedDurationMinutes(Number(item.id))}
        />
        <DropdownComponent
          labelInside
          label={t('competition_type')}
          disabled={false}
          data={competitionTypeOptions}
          value={
            competitionTypeOptions.find(o => o.id === (selectedCompetitionTypeId ?? 0)) ??
            competitionTypeOptions[0]
          }
          onValueChange={item => {
            const id = Number(item.id);
            setSelectedCompetitionTypeId(id === 0 ? undefined : id);
          }}
        />
      </View>

      {!sportOptions.length ? (
        <Text style={styles.emptyHint}>{t('no_sports_available')}</Text>
      ) : null}
      {selectedSportId && !durationOptions.length ? (
        <Text style={styles.emptyHint}>{t('no_durations_available')}</Text>
      ) : null}

      {selectedSportId && selectedDurationMinutes ? (
        <View style={styles.slotsBlock}>
          <Text style={styles.slotsTitle}>{t('available_slots')}</Text>

          {isFetchingBusy ? (
            <ActivityIndicator color={myColors.primary} style={styles.loadingIndicator} />
          ) : slotGroups.length ? (
            slotGroups.map(group => {
              const expanded = !!expandedGroups[group.key];
              const visibleSlots = expanded ? group.slots : group.slots.slice(0, VISIBLE_PER_GROUP);
              const remaining = group.slots.length - visibleSlots.length;
              return (
                <View key={group.key} style={styles.groupBlock}>
                  <Text style={styles.groupLabel}>{group.label}</Text>
                  <View style={styles.groupRows}>{visibleSlots.map(renderSlotRow)}</View>
                  {remaining > 0 ? (
                    <Pressable
                      style={styles.expandBtn}
                      onPress={() => setExpandedGroups(prev => ({ ...prev, [group.key]: true }))}>
                      <Text style={styles.expandBtnTxt}>
                        {t('more_available_slots', { count: remaining })}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyHint}>{t('no_times_available')}</Text>
          )}
        </View>
      ) : null}
    </View>
  );
}

export default GatedTimeSportSection;

const styles = StyleSheet.create({
  fieldsBlock: {
    gap: normalize(12),
    marginTop: normalize(16),
  },
  emptyHint: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(8),
  },
  slotsBlock: {
    marginTop: normalize(24),
  },
  slotsTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(12),
  },
  loadingIndicator: {
    marginVertical: normalize(24),
  },
  groupBlock: {
    marginBottom: normalize(16),
  },
  groupLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  groupRows: {
    gap: normalize(12),
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    minHeight: normalize(58),
    paddingHorizontal: normalize(9),
    paddingVertical: normalize(9),
    borderRadius: normalize(4),
    borderWidth: 1,
  },
  slotRowDefault: {
    borderColor: myColors.neutral90,
  },
  slotRowSelected: {
    borderColor: myColors.primary,
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: myColors.primary,
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  slotInfo: {
    flex: 1,
  },
  slotTime: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  slotSubtext: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
    marginTop: normalize(2),
  },
  slotPrice: {
    fontFamily: font[800],
    fontSize: normalize(14),
    color: myColors.neutral30,
    textAlign: 'right',
  },
  expandBtn: {
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(8),
    alignSelf: 'flex-start',
  },
  expandBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
