import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, StyleSheet, Modal, Pressable, ScrollView} from 'react-native';
import {TextInput} from 'react-native-gesture-handler';
import FastImage from '@d11/react-native-fast-image';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {useAppSelector} from '../redux/hooks';
import {generateCourtTime} from '../utils/functions';
import {isTempUser} from '../utils/tournamentUtils';
import {
  addReservationCourtAction,
  getBulkScheduleConflictsAction,
} from '../services/V1/actions';
import {CloseSvg, ChevronDownSvg, ProgramCalendarSvg} from '../assets/icons';
import Button from './Button';
import DateField from './DateField';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
// index 0 = Monday .. 6 = Sunday, matching DAY_LABELS above.
const DAY_NAMES = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

type TimeSlot = {from: string; to: string; label: string};

const courtImageUri = (court: any): string | undefined => court?.imageLinks?.files?.[0]?.link;


const mergeWorkHours = (courtAvail: any, facilityWorkHours: any) => {
  const merged: Record<string, string> = {};
  DAY_NAMES.forEach(day => {
    merged[`${day}From`] = courtAvail?.[`${day}From`] || facilityWorkHours?.[`${day}From`] || '08:00';
    merged[`${day}To`] = courtAvail?.[`${day}To`] || facilityWorkHours?.[`${day}To`] || '22:00';
  });
  return merged;
};

interface Props {
  visible: boolean;
  onClose: () => void;
  leagueStartDate?: string;
  courts: any[]; // courts already selected on the league
  matches: any[]; // eligible unscheduled matches, in the order to fill
  onScheduled?: () => void;
}

/**
 * Web LeagueScheduleTab "Bulk Schedule" parity: pick league courts + days,
 * multi-select the common available half-hour windows (conflicts greyed
 * out), then auto-place eligible matches into courts x time-slots x dates
 * combinations (repeating every N weeks up to an end date) and create one
 * reservation per match — no manual per-match review step.
 */
export default function BulkScheduleModal({
  visible,
  onClose,
  leagueStartDate,
  courts,
  matches,
  onScheduled,
}: Props) {
  const {t} = useTranslation();
  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const [bulkCourts, setBulkCourts] = useState<number[]>([]);
  const [bulkCourtsOpen, setBulkCourtsOpen] = useState(false);
  const [bulkDays, setBulkDays] = useState<number[]>([]);
  const [bulkTimeSlots, setBulkTimeSlots] = useState<string[]>([]);
  const [bulkRepeatWeeks, setBulkRepeatWeeks] = useState('1');
  const [bulkEndDate, setBulkEndDate] = useState('');
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [loadingConflicts, setLoadingConflicts] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setBulkCourts([]);
      setBulkCourtsOpen(false);
      setBulkDays([]);
      setBulkTimeSlots([]);
      setBulkRepeatWeeks('1');
      setBulkEndDate(leagueStartDate || '');
      setConflicts([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const toggleBulkCourt = (id: number) =>
    setBulkCourts(prev => (prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]));
  const toggleBulkDay = (idx: number) =>
    setBulkDays(prev => (prev.includes(idx) ? prev.filter(d => d !== idx) : [...prev, idx]));
  const toggleBulkTimeSlot = (from: string) =>
    setBulkTimeSlots(prev => (prev.includes(from) ? prev.filter(f => f !== from) : [...prev, from]));

  const bulkCourtsLabel =
    bulkCourts.length === 0
      ? t('select_courts') || 'Select courts'
      : bulkCourts.map(id => courts.find(c => c.id === id)?.name).filter(Boolean).join(', ');

  // Common available half-hour windows across every selected court, for
  // every selected day — the time-of-day chips shown in the grid.
  const commonSlots: TimeSlot[] = useMemo(() => {
    if (bulkCourts.length === 0 || bulkDays.length === 0) return [];
    const selectedCourtObjs = courts.filter(c => bulkCourts.includes(c.id));
    const perCourtDay: TimeSlot[][] = [];
    selectedCourtObjs.forEach(court => {
      const workHours = mergeWorkHours(court.availabilities?.[0], clubInfo?.workHours?.[0]);
      bulkDays.forEach(dayIdx => {
        const times = generateCourtTime(
          DAY_NAMES[dayIdx],
          workHours,
          clubInfo?.timeFormat,
          clubInfo?.cellDivisionCount ?? 2,
        ).formattedTimes;
        perCourtDay.push(times.map(x => ({from: x.from, to: x.to, label: x.time})));
      });
    });
    if (perCourtDay.length === 0) return [];
    const result = perCourtDay.reduce((acc: TimeSlot[], slots: TimeSlot[]) => {
      const keys = new Set(slots.map(s => `${s.from}-${s.to}`));
      return acc.filter(s => keys.has(`${s.from}-${s.to}`));
    }, perCourtDay[0]);
    return result.sort((a, b) => a.from.localeCompare(b.from));
  }, [bulkCourts, bulkDays, courts, clubInfo?.timeFormat, clubInfo?.cellDivisionCount, clubInfo?.workHours]);

  // Fetch existing facility reservations for the range once courts/days/end
  // date are known, to grey out conflicting chips and skip conflicting slots.
  useEffect(() => {
    if (!visible || !clubInfo?.id || !leagueStartDate || !bulkEndDate) return;
    let cancelled = false;
    (async () => {
      setLoadingConflicts(true);
      const res: any = await getBulkScheduleConflictsAction({
        facilityId: clubInfo.id,
        startDate: leagueStartDate,
        endDate: bulkEndDate,
      });
      if (cancelled) return;
      const list = res?.data ?? (Array.isArray(res) ? res : []) ?? [];
      setConflicts(list);
      setLoadingConflicts(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, clubInfo?.id, leagueStartDate, bulkEndDate]);

  const cellDivisionCount = clubInfo?.cellDivisionCount ?? 2;

  // `${resourceId}|${YYYY-MM-DD}|${HH:mm}` for every half-hour cell an
  // existing reservation covers.
  const conflictSet = useMemo(() => {
    const set = new Set<string>();
    const stepMinutes = 60 / cellDivisionCount;
    conflicts.forEach((r: any) => {
      const resourceId = r.resourceId;
      const start = moment(r.startTime);
      const end = moment(r.endTime);
      if (!resourceId || !start.isValid() || !end.isValid()) return;
      const cursor = start.clone();
      while (cursor.isBefore(end)) {
        set.add(`${resourceId}|${cursor.format('YYYY-MM-DD')}|${cursor.format('HH:mm')}`);
        cursor.add(stepMinutes, 'minutes');
      }
    });
    return set;
  }, [conflicts, cellDivisionCount]);

  const repeatN = Math.max(1, parseInt(bulkRepeatWeeks, 10) || 1);

  // Every calendar date in range that lands on a selected day-of-week and
  // satisfies the "repeat every N weeks" cadence anchored on the league start.
  const candidateDates: string[] = useMemo(() => {
    if (!leagueStartDate || !bulkEndDate || bulkDays.length === 0) return [];
    const anchor = moment(leagueStartDate, 'YYYY-MM-DD').startOf('day');
    const end = moment(bulkEndDate, 'YYYY-MM-DD').startOf('day');
    if (!anchor.isValid() || !end.isValid() || end.isBefore(anchor)) return [];
    const dates: string[] = [];
    const cursor = anchor.clone();
    while (cursor.isSameOrBefore(end)) {
      const dow = cursor.day(); // 0=Sun..6=Sat
      const ourIdx = dow === 0 ? 6 : dow - 1; // 0=Mon..6=Sun
      if (bulkDays.includes(ourIdx)) {
        const weekIdx = Math.floor(cursor.diff(anchor, 'days') / 7);
        if (weekIdx % repeatN === 0) {
          dates.push(cursor.format('YYYY-MM-DD'));
        }
      }
      cursor.add(1, 'day');
    }
    return dates;
  }, [leagueStartDate, bulkEndDate, bulkDays, repeatN]);

  const slotHasFreeCombo = (from: string) => {
    for (const date of candidateDates) {
      for (const courtId of bulkCourts) {
        if (!conflictSet.has(`${courtId}|${date}|${from}`)) return true;
      }
    }
    return candidateDates.length === 0; // no dates yet to check against — treat as open
  };

  // Full sorted list of conflict-free (date, court, time) combinations built
  // from the selected time-slot chips, in date -> time -> court order.
  const availableSlots = useMemo(() => {
    const selected = commonSlots.filter(s => bulkTimeSlots.includes(s.from));
    const slots: {date: string; courtId: number; from: string; to: string}[] = [];
    candidateDates.forEach(date => {
      selected.forEach(slot => {
        bulkCourts.forEach(courtId => {
          if (!conflictSet.has(`${courtId}|${date}|${slot.from}`)) {
            slots.push({date, courtId, from: slot.from, to: slot.to});
          }
        });
      });
    });
    return slots;
  }, [commonSlots, bulkTimeSlots, candidateDates, bulkCourts, conflictSet]);

  const usableCount = Math.min(availableSlots.length, matches.length);
  const notEnoughSlots = bulkTimeSlots.length > 0 && availableSlots.length < matches.length;

  
  const suggestedEndDate = useMemo(() => {
    if (!notEnoughSlots || !leagueStartDate || !bulkEndDate) return null;
    const anchor = moment(leagueStartDate, 'YYYY-MM-DD').startOf('day');
    const cursor = moment(bulkEndDate, 'YYYY-MM-DD').startOf('day');
    if (!anchor.isValid() || !cursor.isValid()) return null;
    let total = availableSlots.length;
    let guard = 0;
    while (total < matches.length && guard < 730) {
      cursor.add(1, 'day');
      guard++;
      const dow = cursor.day();
      const ourIdx = dow === 0 ? 6 : dow - 1;
      if (bulkDays.includes(ourIdx)) {
        const weekIdx = Math.floor(cursor.diff(anchor, 'days') / 7);
        if (weekIdx % repeatN === 0) {
          const dateStr = cursor.format('YYYY-MM-DD');
          bulkTimeSlots.forEach(from => {
            bulkCourts.forEach(courtId => {
              if (!conflictSet.has(`${courtId}|${dateStr}|${from}`)) total++;
            });
          });
        }
      }
    }
    return total >= matches.length ? cursor.format('MMM D, YYYY') : null;
  }, [
    notEnoughSlots,
    leagueStartDate,
    bulkEndDate,
    bulkDays,
    bulkTimeSlots,
    bulkCourts,
    repeatN,
    conflictSet,
    availableSlots.length,
    matches.length,
  ]);

  const handleBulkSchedule = async () => {
    if (!clubInfo?.id || usableCount === 0) {
      Toast.show({
        type: 'error',
        text2: t('no_available_slots') || 'No available slots to schedule matches.',
      });
      return;
    }
    setSubmitting(true);
    let success = 0;
    let failed = 0;
    for (let i = 0; i < usableCount; i++) {
      const slot = availableSlots[i];
      const match = matches[i];
      const team0 = match.teams?.[0]?.users ?? [];
      const team1 = match.teams?.[1]?.users ?? [];
      const ids = [...team0, ...team1]
        .map((u: any) => u.id ?? u.userId)
        .filter((id: any) => id != null && !isTempUser(id));
      if (ids.length === 0) {
        failed++;
        continue;
      }
      const resource = courts.find(c => c.id === slot.courtId);
      const resourcePrice = Number(resource?.prices?.[0]?.price ?? resource?.cost ?? 0);
      const hours = moment(slot.to, 'HH:mm').diff(moment(slot.from, 'HH:mm'), 'hours', true);
      const courtCost = resourcePrice > 0 ? resourcePrice * hours : 0;
      const body: any = {
        userId: ids[0],
       
        type: courtCost > 0 ? '3' : 5,
        resourceId: slot.courtId,
        players: ids.map((id: number) => ({userId: id})),
        startTime: `${slot.date} ${slot.from}`,
        endTime: `${slot.date} ${slot.to}`,
        status: 1,
        sessionId: null,
        amount: courtCost.toFixed(2),
        gameId: match.id,
      };
      try {
        const res = await addReservationCourtAction(clubInfo.id, body);
        if (res) success++;
        else failed++;
      } catch {
        failed++;
      }
    }
    setSubmitting(false);
    Toast.show({
      type: failed === 0 ? 'success' : 'info',
      text2:
        failed === 0
          ? `${success} ${t('matches_scheduled') || 'matches scheduled.'}`
          : `${success} ${t('scheduled') || 'scheduled'}, ${failed} ${t('failed') || 'failed'}.`,
    });
    onScheduled?.();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('bulk_schedule') || 'Bulk Schedule'}</Text>
            <Pressable style={styles.closeBtn} hitSlop={8} onPress={onClose}>
              <CloseSvg width={normalize(28)} height={normalize(28)} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>{t('courts') || 'Courts'}</Text>
            <View style={styles.courtsFieldWrap}>
              <Pressable style={styles.filterBox} onPress={() => setBulkCourtsOpen(o => !o)}>
                <Text
                  style={[styles.filterBoxValue, bulkCourts.length === 0 && styles.placeholderTxt]}
                  numberOfLines={1}>
                  {bulkCourtsLabel}
                </Text>
                <ChevronDownSvg
                  width={normalize(16)}
                  height={normalize(16)}
                  color={myColors.primary}
                  style={bulkCourtsOpen ? styles.chevronFlipped : undefined}
                />
              </Pressable>
              {bulkCourtsOpen && (
                <View style={styles.courtsPanel}>
                  <ScrollView nestedScrollEnabled style={{maxHeight: normalize(260)}}>
                    {courts.map(c => (
                      <Pressable
                        key={c.id}
                        style={[styles.courtRow, bulkCourts.includes(c.id) && styles.courtRowActive]}
                        onPress={() => {
                          toggleBulkCourt(c.id);
                          setBulkCourtsOpen(false);
                        }}>
                        <Text style={styles.courtRowTxt} numberOfLines={1}>
                          {c.name}
                        </Text>
                      </Pressable>
                    ))}
                    {courts.length === 0 && (
                      <Text style={styles.courtRowTxt}>{t('no_courts_found') || 'No courts found'}</Text>
                    )}
                  </ScrollView>
                </View>
              )}
              {bulkCourts.length > 0 ? (
                <View style={styles.chipsRow}>
                  {bulkCourts.map(id => {
                    const c = courts.find(sc => sc.id === id);
                    if (!c) return null;
                    const uri = courtImageUri(c);
                    return (
                      <View key={id} style={styles.chip}>
                        {uri ? (
                          <FastImage source={{uri}} style={styles.chipImage} />
                        ) : (
                          <View style={[styles.chipImage, styles.chipImageFallback]} />
                        )}
                        <Text style={styles.chipTxt}>{c.name}</Text>
                        <Pressable hitSlop={8} onPress={() => toggleBulkCourt(id)}>
                          <Text style={styles.chipRemove}>×</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <Text style={[styles.sectionLabel, {marginTop: normalize(20)}]}>{t('days') || 'Days'}</Text>
            <View style={styles.daysRow}>
              {DAY_LABELS.map((d, i) => (
                <Pressable
                  key={i}
                  style={[styles.dayBtn, bulkDays.includes(i) && styles.dayBtnActive]}
                  onPress={() => toggleBulkDay(i)}>
                  <Text style={[styles.dayTxt, bulkDays.includes(i) && styles.dayTxtActive]}>{d}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.sectionLabel, {marginTop: normalize(20)}]}>
              {t('available_hours_on_selected_courts') || 'Available hours on selected courts'}
            </Text>
            {bulkCourts.length === 0 || bulkDays.length === 0 ? (
              <Text style={styles.hintTxt}>
                {t('select_court_to_see_hours') || 'Select at least one court to see available hours.'}
              </Text>
            ) : loadingConflicts ? (
              <Text style={styles.hintTxt}>{t('loading') || 'Loading...'}</Text>
            ) : commonSlots.length === 0 ? (
              <Text style={styles.hintTxt}>
                {t('no_common_hours') || 'Selected courts have no common available hours.'}
              </Text>
            ) : (
              <View style={styles.hoursGrid}>
                {commonSlots.map(slot => {
                  const active = bulkTimeSlots.includes(slot.from);
                  const disabled = !bulkEndDate || !slotHasFreeCombo(slot.from);
                  return (
                    <Pressable
                      key={slot.from}
                      disabled={disabled}
                      style={[
                        styles.hourChip,
                        active && styles.hourChipActive,
                        disabled && styles.hourChipDisabled,
                      ]}
                      onPress={() => toggleBulkTimeSlot(slot.from)}>
                      <Text
                        style={[
                          styles.hourTxt,
                          active && styles.hourTxtActive,
                          disabled && styles.hourTxtDisabled,
                        ]}
                        numberOfLines={1}>
                        {slot.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={styles.repeatRow}>
              <Text style={styles.sectionLabel}>{t('repeat_every') || 'Repeat every'}</Text>
              <TextInput
                value={bulkRepeatWeeks}
                onChangeText={(v: string) => /^\d*$/.test(v) && setBulkRepeatWeeks(v)}
                keyboardType="number-pad"
                style={styles.repeatInput}
              />
              <Text style={styles.sectionLabel}>{t('weeks') || 'Weeks'}</Text>
            </View>

            <View style={{marginTop: normalize(16)}}>
              <DateField
                label={t('end') || 'End'}
                labelInside
                fieldStyle={{borderRadius: normalize(4)}}
                icon={
                  <ProgramCalendarSvg width={normalize(18)} height={normalize(18)} color={myColors.neutral60} />
                }
                placeholder="mm/dd/yyyy"
                value={bulkEndDate}
                onChange={setBulkEndDate}
                minDate={leagueStartDate}
              />
            </View>

            {notEnoughSlots && (
              <View style={styles.warningCard}>
                <Text style={styles.warningIcon}>!</Text>
                <View style={{flex: 1}}>
                  <Text style={styles.warningTitle}>
                    {t('end_date_exceeded') || 'End Date Exceeded'}
                  </Text>
                  <Text style={styles.warningBody}>
                    {t('end_date_exceeded_desc') ||
                      "The total scheduled time exceeds the league's end date."}
                    {suggestedEndDate ? (
                      <>
                        {' '}
                        {t('end_date_exceeded_suggestion') ||
                          'To accommodate all matches, the end date must be extended to'}{' '}
                        <Text style={styles.warningBold}>{suggestedEndDate}</Text>.
                      </>
                    ) : null}
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnTxt}>{t('cancel') || 'Cancel'}</Text>
            </Pressable>
            <Button
              title={`${t('schedule') || 'Schedule'} ${usableCount} ${t('matches') || 'Matches'}`}
              onPress={handleBulkSchedule}
              disabled={usableCount === 0}
              isLoading={submitting}
              style={[styles.scheduleBtn, styles.scheduleBtnShadow]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, justifyContent: 'flex-end'},
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    padding: normalize(16),
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(8),
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
    marginBottom: normalize(8),
  },
  placeholderTxt: {
    color: myColors.neutral60,
    fontFamily: font[400],
  },
  courtsFieldWrap: {
    position: 'relative',
    zIndex: 20,
  },
  filterBox: {
    height: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
  },
  filterBoxValue: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  chevronFlipped: {
    transform: [{rotate: '180deg'}],
  },
  courtsPanel: {
    position: 'absolute',
    top: normalize(52),
    left: 0,
    right: 0,
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    paddingVertical: normalize(6),
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: normalize(16),
    shadowOffset: {width: 0, height: normalize(6)},
    elevation: 10,
    zIndex: 20,
  },
  courtRow: {
    paddingVertical: normalize(14),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(8),
    marginHorizontal: normalize(4),
  },
  courtRowActive: {
    backgroundColor: myColors.primary99,
  },
  courtRowTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.primary99,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(6),
  },
  chipImage: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
  },
  chipImageFallback: {
    backgroundColor: myColors.neutral90,
  },
  chipTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  chipRemove: {
    fontSize: normalize(15),
    color: myColors.primary,
  },
  daysRow: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  dayBtn: {
    flex: 1,
    height: normalize(44),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnActive: {
    backgroundColor: myColors.primary,
  },
  dayTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  dayTxtActive: {
    color: myColors.white,
  },
  hintTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  hoursGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  hourChip: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  hourChipActive: {
    backgroundColor: myColors.primary,
  },
  hourChipDisabled: {
    backgroundColor: myColors.neutral95,
    opacity: 0.5,
  },
  hourTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  hourTxtActive: {
    color: myColors.white,
  },
  hourTxtDisabled: {
    color: '#BE123C',
  },
  repeatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginTop: normalize(20),
  },
  repeatInput: {
    width: normalize(56),
    height: normalize(40),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    textAlign: 'center',
    fontFamily: font[600],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  warningCard: {
    flexDirection: 'row',
    gap: normalize(10),
    backgroundColor: '#FCE8EA',
    borderRadius: normalize(8),
    padding: normalize(12),
    marginTop: normalize(16),
  },
  warningIcon: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    backgroundColor: '#BE123C',
    color: myColors.white,
    fontFamily: font[700],
    fontSize: normalize(13),
    textAlign: 'center',
    lineHeight: normalize(20),
    overflow: 'hidden',
  },
  warningTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: '#BE123C',
    marginBottom: normalize(4),
  },
  warningBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: '#7A1027',
    lineHeight: normalize(18),
  },
  warningBold: {
    fontFamily: font[700],
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginTop: normalize(8),
  },
  cancelBtn: {
    height: normalize(44),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  scheduleBtn: {
    marginVertical: 0,
    marginBottom: 0,
    paddingHorizontal: normalize(24),
    flex: 1,
  },
  scheduleBtnShadow: {
    shadowColor: myColors.primary,
    shadowOpacity: 0.3,
    shadowRadius: normalize(10),
    shadowOffset: {width: 0, height: normalize(4)},
    elevation: 6,
  },
});
