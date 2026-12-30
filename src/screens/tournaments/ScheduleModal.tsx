import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {
  editGameAction,
  getReservedCourtTimesAction,
  getResourcesCourtsAction,
} from '../../services/V1/actions';
import {useAppSelector} from '../../redux/hooks';
import {
  generateCourtTime,
  generateCourtTime2,
} from '../../utils/functions';
import {useTranslation} from 'react-i18next';
import {CloseSvg} from '../../assets/icons';
import DateField from '../../components/DateField';
import DropdownComponent, {
  DropdownItem,
} from '../../components/DropdownComponent';

interface TimesItem {
  id: number;
  time: string;
  from: string;
  to: string;
  available: boolean;
  reserved: boolean;
}

interface Props {
  visible: boolean;
  match: any;
  event: any;
  onClose: () => void;
  onSuccess: () => void;
  /**
   * When provided, the picked slot is handed off here instead of writing the
   * game directly (used by ladder challenges → scheduleChallengeAction).
   * Return false to keep the modal open on failure.
   */
  onReserve?: (data: {
    resourceId: number;
    startDate: number;
    endDate: number;
    startDateString: string;
    endDateString: string;
  }) => Promise<boolean | void> | boolean | void;
  successMessage?: string;
}

function buildDateButtons(event: any): string[] {
  if (!event?.startDate) {
    return [];
  }
  const start = moment.unix(event.startDate);
  // endDate is optional for ladders — fall back to a 60-day window so a court
  // can still be reserved when the event has no fixed end.
  const end = event?.endDate
    ? moment.unix(event.endDate)
    : start.clone().add(60, 'days');
  const dates: string[] = [];
  let cur = start.clone();
  while (cur.isSameOrBefore(end, 'day')) {
    dates.push(cur.format('YYYY-MM-DD'));
    cur.add(1, 'day');
  }
  return dates;
}

export default function ScheduleModal({
  visible,
  match,
  event,
  onClose,
  onSuccess,
  onReserve,
  successMessage,
}: Props) {
  const {t} = useTranslation();
  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const [resources, setResources] = useState<any[]>([]);
  const [loadingResources, setLoadingResources] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedResource, setSelectedResource] = useState<any>(null);
  const [courtTimes, setCourtTimes] = useState<TimesItem[]>([]);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [selectedTimes, setSelectedTimes] = useState<TimesItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dates = buildDateButtons(event);
  const timeFormat = clubInfo?.timeFormat ?? 12;
  const cellDivision = clubInfo?.cellDivisionCount ?? 2;
  const isEditing = !!(match?.court || match?.startDate);

  const courtItems: DropdownItem<string>[] = resources.map((r: any) => ({
    value: String(r.id),
    label: r.name,
    id: r.id,
    availabilities: r.availabilities,
    linked: r.linked,
  }));
  const selectedCourtItem = selectedResource
    ? courtItems.find(c => c.value === String(selectedResource.id))
    : undefined;

  useEffect(() => {
    if (!visible) {
      return;
    }
    setSelectedDate(dates[0] ?? '');
    setSelectedResource(null);
    setCourtTimes([]);
    setSelectedTimes([]);
    loadResources();
  }, [visible]);

  useEffect(() => {
    if (selectedDate && selectedResource) {
      fetchTimes();
    } else {
      setCourtTimes([]);
      setSelectedTimes([]);
    }
  }, [selectedDate, selectedResource]);

  const loadResources = async () => {
    if (!clubInfo?.id) {
      return;
    }
    setLoadingResources(true);
    const res = await getResourcesCourtsAction({clubId: clubInfo.id});
    if (res?.data) {
      setResources(res.data);
    } else if (Array.isArray(res)) {
      setResources(res);
    }
    setLoadingResources(false);
  };

  const fetchTimes = async () => {
    if (!selectedDate || !selectedResource || !clubInfo) {
      return;
    }
    setLoadingTimes(true);

    const dayStr = selectedDate;
    const startOfDay = moment(dayStr).startOf('day').format('YYYY-MM-DD HH:mm:ss');
    const endOfDay = moment(dayStr).endOf('day').format('YYYY-MM-DD HH:mm:ss');

    const allItems = await getReservedCourtTimesAction({
      startTime: startOfDay,
      endTime: endOfDay,
    });

    const resourceIds = [
      selectedResource.id,
      ...(selectedResource.linked?.map((y: any) => y.id) ?? []),
    ].map(String);

    const dayOfWeek = moment(dayStr).day();
    let tempTimes: string[] = [];

    if (allItems && Array.isArray(allItems)) {
      const reservations: any[] = [];
      const schedulings: any[] = [];
      const programs: any[] = [];
      const tournamentGames: any[] = [];

      allItems.forEach((i: any) => {
        if (
          i.type !== undefined &&
          (i.type === 1 || i.type === 2 || i.type === 3) &&
          i.facilityId !== undefined &&
          i.title !== undefined
        ) {
          schedulings.push(i);
        } else if (
          i.teams !== undefined &&
          (Array.isArray(i.teams) || typeof i.teams === 'object')
        ) {
          tournamentGames.push(i);
        } else if (
          i.startTime &&
          i.endTime &&
          !i.startDate &&
          !i.endDate &&
          (i.users !== undefined || i.userId !== undefined)
        ) {
          reservations.push(i);
        } else if (
          i.eventCategoryId !== undefined &&
          i.startDate !== undefined &&
          typeof i.startDate === 'number'
        ) {
          programs.push(i);
        }
      });

      reservations
        .filter(
          r =>
            resourceIds.includes(String(r.resourceId)) &&
            moment(r.startTime).format('YYYY-MM-DD') === dayStr,
        )
        .forEach(r => {
          tempTimes.push(
            ...generateCourtTime2(r.startTime, r.endTime, timeFormat, cellDivision),
          );
        });

      schedulings
        .filter(s => {
          if (s.status !== 1 || !s.resourceId) {return false;}
          if (!resourceIds.includes(String(s.resourceId))) {return false;}
          if (s.type === 1 && s.dayOfWeek?.includes(dayOfWeek)) {return true;}
          if (s.type === 2 && s.specificDate === dayStr) {return true;}
          return false;
        })
        .forEach(s => {
          const start = moment(dayStr + ' ' + s.startTime, 'YYYY-MM-DD HH:mm:ss').valueOf();
          const end = moment(dayStr + ' ' + s.endTime, 'YYYY-MM-DD HH:mm:ss').valueOf();
          tempTimes.push(
            ...generateCourtTime2(start, end, timeFormat, cellDivision),
          );
        });

      programs
        .filter(p => {
          if (!p.resourceId || !resourceIds.includes(String(p.resourceId))) {return false;}
          const pStart = p.startDateString
            ? moment(p.startDateString).format('YYYY-MM-DD')
            : null;
          const pEnd = p.endDateString
            ? moment(p.endDateString).format('YYYY-MM-DD')
            : null;
          return pStart && pEnd && dayStr >= pStart && dayStr <= pEnd;
        })
        .forEach(p => {
          tempTimes.push(
            ...generateCourtTime2(
              moment(p.startDateString).valueOf(),
              moment(p.endDateString).valueOf(),
              timeFormat,
              cellDivision,
            ),
          );
        });

      tournamentGames
        .filter(g => {
          if (!g.resourceId || !resourceIds.includes(String(g.resourceId))) {return false;}
          // exclude the current match being scheduled
          if (g.id === match?.id) {return false;}
          const gStart = g.startDateString
            ? moment(g.startDateString).format('YYYY-MM-DD')
            : null;
          const gEnd = g.endDateString
            ? moment(g.endDateString).format('YYYY-MM-DD')
            : null;
          return gStart && gEnd && dayStr >= gStart && dayStr <= gEnd;
        })
        .forEach(g => {
          tempTimes.push(
            ...generateCourtTime2(
              moment(g.startDateString).valueOf(),
              moment(g.endDateString).valueOf(),
              timeFormat,
              cellDivision,
            ),
          );
        });
    }

    const day = moment(dayStr).format('dddd').toLowerCase();
    const {formattedTimes} = generateCourtTime(
      day,
      selectedResource.availabilities?.[0] ?? clubInfo?.workHours?.[0] ?? {},
      timeFormat,
      cellDivision,
    );

    const hours: TimesItem[] = formattedTimes.map((slot, index) => ({
      id: index + 1,
      time: slot.time,
      from: slot.from,
      to: slot.to,
      reserved: tempTimes.includes(slot.time),
      available:
        !tempTimes.includes(slot.time) &&
        (moment().isSame(moment(dayStr), 'day')
          ? moment().isBefore(moment(slot.to, 'HH:mm'))
          : true),
    }));

    setCourtTimes(hours);
    setSelectedTimes([]);
    setLoadingTimes(false);
  };

  const handleSelectTime = (item: TimesItem) => {
    if (!item.available) {
      return;
    }
    setSelectedTimes(prev => {
      const exists = prev.find(t => t.id === item.id);
      if (exists) {
        // deselect
        return prev.filter(t => t.id !== item.id);
      }
      const next = [...prev, item];
      // only allow consecutive selection: sort and validate
      next.sort((a, b) => a.id - b.id);
      for (let i = 1; i < next.length; i++) {
        if (next[i].id !== next[i - 1].id + 1) {
          // non-consecutive — start fresh with this slot
          return [item];
        }
      }
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!selectedDate || !selectedResource || selectedTimes.length === 0) {
      Toast.show({
        type: 'error',
        text2: 'Please select a date, court and time slot',
      });
      return;
    }
    const sorted = [...selectedTimes].sort((a, b) => a.id - b.id);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const startDateString = selectedDate + ' ' + first.from;
    const endDateString = selectedDate + ' ' + last.to;
    const startDate = moment(startDateString, 'YYYY-MM-DD HH:mm').valueOf();
    const endDate = moment(endDateString, 'YYYY-MM-DD HH:mm').valueOf();

    const payload = {
      resourceId: selectedResource.id,
      startDate,
      endDate,
      startDateString,
      endDateString,
    };

    setIsSubmitting(true);
    if (onReserve) {
      const ok = await onReserve(payload);
      setIsSubmitting(false);
      if (ok !== false) {
        onSuccess();
      }
      return;
    }
    const res = await editGameAction(match.id, payload);
    setIsSubmitting(false);
    if (res !== null) {
      Toast.show({
        type: 'success',
        text2: successMessage || 'Match scheduled successfully',
      });
      onSuccess();
    } else {
      Toast.show({type: 'error', text2: 'Failed to schedule match'});
    }
  };

  const numColumns = timeFormat === 24 ? 3 : 2;

  const renderTimeItem = ({item: timeItem}: {item: TimesItem}) => {
    const isSelected = selectedTimes.some(t => t.id === timeItem.id);
    return (
      <Pressable
        disabled={!timeItem.available}
        onPress={() => handleSelectTime(timeItem)}
        style={[
          styles.timeBox,
          {
            borderColor: isSelected
              ? myColors.primary
              : timeItem.reserved
              ? myColors.error80
              : myColors.neutral95,
            backgroundColor: isSelected
              ? myColors.primary60
              : timeItem.reserved
              ? myColors.error95
              : timeItem.available
              ? myColors.gray10
              : myColors.gray60,
          },
        ]}>
        <Text
          style={[
            styles.timeTxt,
            {
              color: isSelected
                ? myColors.white
                : timeItem.reserved
                ? myColors.error40
                : timeItem.available
                ? myColors.neutral
                : '#9a9a9a',
            },
          ]}>
          {timeItem.time}
        </Text>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEditing
                ? t('edit_schedule') || 'Edit Schedule'
                : t('schedule_game') || 'Schedule Game'}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg width={normalize(34)} height={normalize(34)} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled>
            {/* Date */}
            <DateField
              label={`${t('date') || 'Date'} *`}
              value={selectedDate}
              onChange={setSelectedDate}
              minDate={dates[0]}
              maxDate={dates[dates.length - 1]}
            />

            {/* Court */}
            <View style={{marginTop: normalize(16)}}>
              {loadingResources ? (
                <>
                  <Text style={styles.fieldLabel}>
                    {t('resource_court') || 'Resource/Court'} *
                  </Text>
                  <ActivityIndicator
                    color={myColors.primary}
                    style={{alignSelf: 'flex-start', marginTop: normalize(8)}}
                  />
                </>
              ) : (
                <DropdownComponent
                  label={`${t('resource_court') || 'Resource/Court'} *`}
                  placeHolder={t('select_resource') || 'Select Resource'}
                  data={courtItems}
                  value={selectedCourtItem}
                  disabled={false}
                  onValueChange={item => {
                    const r = resources.find(
                      x => String(x.id) === String(item.value),
                    );
                    setSelectedResource(r ?? null);
                  }}
                />
              )}
            </View>

            {/* Time slots */}
            {selectedResource && selectedDate && (
              <>
                <Text style={styles.sectionLabel}>Time</Text>
                {/* Legend */}
                <View style={styles.legendRow}>
                  <View style={[styles.legendDot, {backgroundColor: myColors.gray10, borderColor: myColors.neutral95}]} />
                  <Text style={styles.legendText}>Available</Text>
                  <View style={[styles.legendDot, {backgroundColor: myColors.primary60, borderColor: myColors.primary}]} />
                  <Text style={styles.legendText}>Selected</Text>
                  <View style={[styles.legendDot, {backgroundColor: myColors.error95, borderColor: myColors.error80}]} />
                  <Text style={styles.legendText}>Reserved</Text>
                </View>
                {loadingTimes ? (
                  <ActivityIndicator color={myColors.primary} style={{marginVertical: normalize(16)}} />
                ) : (
                  <FlatList
                    data={courtTimes.filter(x => x.available || x.reserved)}
                    scrollEnabled={false}
                    numColumns={numColumns}
                    keyExtractor={item => String(item.id)}
                    columnWrapperStyle={{gap: 8}}
                    contentContainerStyle={{gap: 8, marginBottom: normalize(16)}}
                    renderItem={renderTimeItem}
                  />
                )}
              </>
            )}

            {/* Selected time summary */}
            {selectedTimes.length > 0 && (
              <View style={styles.selectionSummary}>
                {(() => {
                  const sorted = [...selectedTimes].sort((a, b) => a.id - b.id);
                  const first = sorted[0];
                  const last = sorted[sorted.length - 1];
                  return (
                    <Text style={styles.selectionSummaryText}>
                      {moment(selectedDate + ' ' + first.from, 'YYYY-MM-DD HH:mm').format('h:mm A')}
                      {' – '}
                      {moment(selectedDate + ' ' + last.to, 'YYYY-MM-DD HH:mm').format('h:mm A')}
                    </Text>
                  );
                })()}
              </View>
            )}

          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>{t('cancel') || 'Cancel'}</Text>
            </Pressable>
            <Pressable
              style={[
                styles.submitBtn,
                (isSubmitting ||
                  !selectedDate ||
                  !selectedResource ||
                  selectedTimes.length === 0) &&
                  styles.submitBtnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={
                isSubmitting ||
                !selectedDate ||
                !selectedResource ||
                selectedTimes.length === 0
              }>
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {isEditing
                    ? t('update_schedule') || 'Update Schedule'
                    : t('schedule_game') || 'Schedule Game'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#00000060',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(20),
    borderTopRightRadius: normalize(20),
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(40),
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: normalize(20),
    paddingBottom: normalize(16),
  },
  title: {
    fontSize: normalize(22),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  fieldLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  sectionLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
    marginTop: normalize(16),
  },
  footer: {
    flexDirection: 'row',
    gap: normalize(12),
    paddingTop: normalize(12),
  },
  cancelBtn: {
    flex: 1,
    borderRadius: normalize(10),
    paddingVertical: normalize(14),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  cancelBtnText: {
    fontSize: normalize(14),
    fontFamily: font[600],
    color: myColors.neutral40,
  },
  dateRow: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingBottom: normalize(12),
  },
  dateChip: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(8),
    borderRadius: normalize(10),
    borderWidth: 1,
    borderColor: '#ECECF5',
    backgroundColor: '#F9F9FF',
    alignItems: 'center',
    minWidth: normalize(56),
  },
  dateChipActive: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  dateChipText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: '#505050',
  },
  dateChipDay: {
    fontSize: normalize(10),
    fontFamily: font[400],
    color: '#908F99',
    marginTop: normalize(2),
  },
  dateChipTextActive: {
    color: '#fff',
  },
  courtRow: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingBottom: normalize(12),
  },
  courtChip: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(10),
    borderRadius: normalize(10),
    borderWidth: 1,
    borderColor: '#ECECF5',
    backgroundColor: '#F9F9FF',
  },
  courtChipActive: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  courtChipText: {
    fontSize: normalize(13),
    fontFamily: font[500],
    color: '#505050',
  },
  courtChipTextActive: {
    color: '#fff',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    marginBottom: normalize(10),
    flexWrap: 'wrap',
  },
  legendDot: {
    width: normalize(14),
    height: normalize(14),
    borderRadius: normalize(4),
    borderWidth: 1,
  },
  legendText: {
    fontSize: normalize(11),
    fontFamily: font[400],
    color: '#908F99',
    marginRight: normalize(8),
  },
  timeBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: normalize(8),
    paddingVertical: normalize(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeTxt: {
    fontSize: normalize(12),
    fontFamily: font[500],
    textAlign: 'center',
  },
  selectionSummary: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(10),
    padding: normalize(12),
    marginBottom: normalize(16),
    alignItems: 'center',
  },
  selectionSummaryText: {
    fontSize: normalize(14),
    fontFamily: font[600],
    color: myColors.primary,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: myColors.primary,
    borderRadius: normalize(10),
    paddingVertical: normalize(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    fontSize: normalize(15),
    fontFamily: font[600],
    color: '#fff',
  },
});
