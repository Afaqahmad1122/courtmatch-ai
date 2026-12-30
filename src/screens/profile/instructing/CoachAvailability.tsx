import moment from 'moment';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Button from '../../../components/Button';
import MyHeader from '../../../components/MyHeader';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { ScreenProp } from '../../../navigation/types';
import { useAppSelector } from '../../../redux/hooks';
import ScrollLayout from '../../../components/ScrollLayout';
import DropdownComponent from '../../../components/DropdownComponent';
import LoadingOverlay from '../../../components/loading/LoadingOverlay';
import { TrashSvg } from '../../../assets/icons';
import Plus from '../../../assets/icons/svg/Plus';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import {
  getFacilityCoachAction,
  createBulkSchedulingAction,
} from '../../../services/V1/actions';
import { DAY_NAMES, DayAvailability, TimeSlot } from './shared';

const CoachAvailability = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { userInfo } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const timeFormat12 = (clubInfo as any)?.timeFormat === 12;

  const [availability, setAvailability] = useState<DayAvailability[]>(() =>
    DAY_NAMES.map(d => ({ ...d, timeSlots: [] })),
  );
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInfo?.userId]);

  const loadData = async () => {
    setIsLoadingData(true);
    try {
      const coach = await getFacilityCoachAction(userInfo?.userId!);
      if (coach && Array.isArray(coach.availability)) {
        const next = DAY_NAMES.map((d, dayIndex) => {
          const entry = coach.availability.find(
            (a: any) => a.dayOfWeek === dayIndex,
          );
          const recurringSlots = (entry?.timeSlots ?? []).filter(
            (s: any) => !s.isSpecificDate,
          );
          if (!recurringSlots.length) {
            return { ...d, timeSlots: [], isAvailable: false };
          }
          const timeSlots: TimeSlot[] = recurringSlots.map(
            (s: any, idx: number) => ({
              id: `slot-${dayIndex}-${idx}-${s.startTime}-${s.endTime}`,
              from: (s.startTime || '').slice(0, 5),
              to: (s.endTime || '').slice(0, 5),
            }),
          );
          return { ...d, timeSlots, isAvailable: true };
        });
        setAvailability(next);
      }
    } finally {
      setIsLoadingData(false);
    }
  };

  /* ------------------------------ availability ------------------------------- */
  const getClubHoursForDay = (
    dayName: string,
  ): { from: string; to: string } | null => {
    const wh = (clubInfo as any)?.workHours;
    if (!wh) return null;
    const lc = dayName.toLowerCase();
    const fromRaw = wh[`${lc}From`];
    const toRaw = wh[`${lc}To`];
    if (!fromRaw || !toRaw) return null;
    const from = moment(fromRaw, 'HH:mm:ss').format('HH:mm');
    const to = moment(toRaw, 'HH:mm:ss').format('HH:mm');
    if (from >= to) return null;
    return { from, to };
  };

  const availabilityHours = Array.from({ length: 48 }, (_, i) => {
    const hour24 = Math.floor(i / 2);
    const hour12 = hour24 % 12 || 12;
    const minutes = (i % 2) * 30;
    const ampm = hour24 < 12 ? 'AM' : 'PM';
    const value = `${String(hour24).padStart(2, '0')}:${String(
      minutes,
    ).padStart(2, '0')}`;
    const label = timeFormat12
      ? `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(
          2,
          '0',
        )} ${ampm}`
      : value;
    return { label, value };
  });

  const getFilteredHours = (
    dayIndex: number,
    slotIndex: number,
    field: 'from' | 'to',
  ) => {
    const currentDay = availability[dayIndex];
    const currentSlot = currentDay?.timeSlots?.[slotIndex];
    if (!currentSlot) return availabilityHours;
    const clubHours = getClubHoursForDay(currentDay?.day ?? '');
    const clubFrom = clubHours?.from ?? '00:00';
    const clubTo = clubHours?.to ?? '23:30';
    let list;
    if (field === 'from') {
      const previousSlot =
        slotIndex > 0 ? currentDay.timeSlots[slotIndex - 1] : null;
      const nextSlot =
        slotIndex < currentDay.timeSlots.length - 1
          ? currentDay.timeSlots[slotIndex + 1]
          : null;
      const minStartTime =
        previousSlot && previousSlot.to > clubFrom ? previousSlot.to : clubFrom;
      const maxStartTime =
        nextSlot && nextSlot.from < clubTo ? nextSlot.from : clubTo;
      list = availabilityHours.filter(
        h => h.value >= minStartTime && h.value < maxStartTime,
      );
    } else {
      const nextSlot =
        slotIndex < currentDay.timeSlots.length - 1
          ? currentDay.timeSlots[slotIndex + 1]
          : null;
      const minEndTime =
        currentSlot.from > clubFrom ? currentSlot.from : clubFrom;
      const maxEndTime =
        nextSlot && nextSlot.from < clubTo ? nextSlot.from : clubTo;
      if (minEndTime >= maxEndTime) {
        list = availabilityHours.filter(
          h => h.value >= currentSlot.from && h.value <= clubTo,
        );
      } else {
        list = availabilityHours.filter(
          h => h.value > minEndTime && h.value <= maxEndTime,
        );
      }
    }
    const cur = field === 'from' ? currentSlot.from : currentSlot.to;
    if (cur && !list.some(h => h.value === cur)) {
      const found = availabilityHours.find(h => h.value === cur);
      if (found)
        list = [...list, found].sort((a, b) => a.value.localeCompare(b.value));
    }
    return list;
  };

  const addAvailabilitySlot = (dayIndex: number) => {
    const dayName = availability[dayIndex]?.day ?? '';
    const last = availability[dayIndex]?.timeSlots?.slice(-1)[0];
    const clubHours = getClubHoursForDay(dayName);
    const clubFrom = clubHours?.from ?? '08:00';
    const clubTo = clubHours?.to ?? '23:30';

    let from = clubFrom;
    if (last && last.to > clubFrom) from = last.to;
    if (from >= clubTo) return;

    const [h, m] = from.split(':').map(Number);
    const end = new Date(2000, 0, 1, h, m + 120);
    let to = `${String(end.getHours()).padStart(2, '0')}:${String(
      end.getMinutes(),
    ).padStart(2, '0')}`;
    if (to > clubTo) to = clubTo;

    const newSlot: TimeSlot = {
      id: `av-${Date.now()}-${dayIndex}`,
      from: from.slice(0, 5),
      to: to.slice(0, 5),
    };
    setAvailability(prev =>
      prev.map((d, i) =>
        i === dayIndex
          ? { ...d, timeSlots: [...d.timeSlots, newSlot], isAvailable: true }
          : d,
      ),
    );
  };

  const removeAvailabilitySlot = (dayIndex: number, slotId: string) => {
    setAvailability(prev =>
      prev.map((d, i) => {
        if (i !== dayIndex) return d;
        const next = d.timeSlots.filter(s => s.id !== slotId);
        return { ...d, timeSlots: next, isAvailable: next.length > 0 };
      }),
    );
  };

  const updateAvailabilitySlot = (
    dayIndex: number,
    slotId: string,
    field: 'from' | 'to',
    value: string,
  ) => {
    const v = value.slice(0, 5);
    setAvailability(prev =>
      prev.map((d, i) => {
        if (i !== dayIndex) return d;
        const updatedTimeSlots = d.timeSlots.map((slot, slotIndex) => {
          if (slot.id !== slotId) return slot;
          const updatedSlot = { ...slot, [field]: v };
          if (field === 'from' && slotIndex > 0) {
            const previousSlot = d.timeSlots[slotIndex - 1];
            if (updatedSlot.from < previousSlot.to)
              updatedSlot.from = previousSlot.to;
          }
          if (field === 'from' && updatedSlot.from >= updatedSlot.to) {
            const fromTime = new Date(`2000-01-01T${updatedSlot.from}:00`);
            const adjustedTo = new Date(fromTime.getTime() + 30 * 60 * 1000);
            updatedSlot.to = adjustedTo.toTimeString().slice(0, 5);
          } else if (field === 'to' && updatedSlot.from >= updatedSlot.to) {
            const toTime = new Date(`2000-01-01T${updatedSlot.to}:00`);
            const adjustedFrom = new Date(toTime.getTime() - 30 * 60 * 1000);
            updatedSlot.from = adjustedFrom.toTimeString().slice(0, 5);
          }
          return updatedSlot;
        });
        updatedTimeSlots.sort((a, b) => a.from.localeCompare(b.from));
        return { ...d, timeSlots: updatedTimeSlots };
      }),
    );
  };

  /* ------------------------------ save ------------------------------- */
  const errorToast = (msg: string) =>
    Toast.show({ type: 'error', text1: t('error'), text2: msg });

  const saveHandler = async () => {
    setIsSaving(true);
    try {
      const schedule = availability
        .filter(d => d.timeSlots.length > 0)
        .map(d => ({
          day: d.day,
          times: d.timeSlots.map(s => ({ start: s.from, end: s.to })),
        }));

      if (clubInfo?.id != null) {
        const avRes = await createBulkSchedulingAction({
          facilityId: Number(clubInfo.id),
          memberId: String(userInfo?.userId),
          title: 'Coach availability',
          description: 'Weekly availability',
          type: 1,
          status: 1,
          startDate: moment().format('YYYY-MM-DD'),
          repeatEveryNWeeks: 1,
          schedule,
        });
        if (!avRes || (avRes as any)?.error) {
          errorToast((avRes as any)?.error || t('coach_availability_failed'));
          return;
        }
      }

      Toast.show({
        type: 'success',
        text1: t('success'),
        text2: t('updated_successfully'),
      });
      navigation.goBack();
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingData) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader icon="back" title={t('availability')} />
        <View
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar
        hidden={false}
        barStyle={'dark-content'}
        backgroundColor={'#FFF'}
        translucent={false}
      />
      <LoadingOverlay visible={isSaving} />

      <MyHeader icon="back" title={t('availability')} />

      <ScrollLayout>
        <View
          style={{
            paddingHorizontal: normalize(16),
            marginBottom: normalize(20),
          }}>
          <View style={{ marginTop: normalize(8) }}>
            

            {availability.map((day, dayIndex) => (
              <View
                key={day.day}
                style={[
                  styles.dayRow,
                  day.timeSlots.length === 0 && styles.unavailableDayRow,
                ]}>
                {day.timeSlots.length === 0 ? (
                  <View style={styles.slotRow}>
                    <View
                      style={[
                        styles.dayIndicator,
                        { backgroundColor: myColors.neutral95 },
                      ]}>
                      <Text
                        style={[
                          styles.dayInitial,
                          { color: myColors.neutral40 },
                        ]}>
                        {day.dayInitial}
                      </Text>
                    </View>
                    <Text style={styles.unavailableTxt}>
                      {t('unavailable')}
                    </Text>
                    <View style={{ flex: 1 }} />
                    <Pressable
                      onPress={() => addAvailabilitySlot(dayIndex)}
                      style={styles.actionBtn}>
                      <Plus color={myColors.primary} />
                    </Pressable>
                  </View>
                ) : (
                  day.timeSlots.map((slot, slotIndex) => (
                    <View key={slot.id} style={styles.slotRow}>
                      {slotIndex === 0 ? (
                        <View
                          style={[
                            styles.dayIndicator,
                            {
                              backgroundColor: myColors.primary,
                              marginBottom: normalize(12),
                            },
                          ]}>
                          <Text
                            style={[
                              styles.dayInitial,
                              { color: myColors.white },
                            ]}>
                            {day.dayInitial}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.dayIndicatorSpacer} />
                      )}
                      <View style={{ flex: 1 }}>
                        <DropdownComponent
                          disabled={false}
                          label={t('from')}
                          data={getFilteredHours(dayIndex, slotIndex, 'from')}
                          initialValue={slot.from}
                          onValueChange={e =>
                            updateAvailabilitySlot(
                              dayIndex,
                              slot.id,
                              'from',
                              e.value,
                            )
                          }
                          containerStyle={{ padding: 0 }}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <DropdownComponent
                          disabled={false}
                          label={t('to')}
                          data={getFilteredHours(dayIndex, slotIndex, 'to')}
                          initialValue={slot.to}
                          onValueChange={e =>
                            updateAvailabilitySlot(
                              dayIndex,
                              slot.id,
                              'to',
                              e.value,
                            )
                          }
                          containerStyle={{ padding: 0 }}
                        />
                      </View>
                      <Pressable
                        onPress={() =>
                          removeAvailabilitySlot(dayIndex, slot.id)
                        }
                        style={[
                          styles.actionBtn,
                          { marginBottom: normalize(12) },
                        ]}>
                        <TrashSvg
                          width={16}
                          height={16}
                          color={myColors.error}
                        />
                      </Pressable>
                      {slotIndex === 0 ? (
                        <Pressable
                          onPress={() => addAvailabilitySlot(dayIndex)}
                          style={[
                            styles.actionBtn,
                            { marginBottom: normalize(12) },
                          ]}>
                          <Plus color={myColors.primary} />
                        </Pressable>
                      ) : (
                        <View
                          style={[
                            styles.actionBtn,
                            { marginBottom: normalize(12) },
                          ]}
                        />
                      )}
                    </View>
                  ))
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollLayout>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, normalize(10)) },
        ]}>
        <Button
          title={t('save')}
          onPress={saveHandler}
          isLoading={isSaving}
          disabled={isSaving}
          style={{ marginVertical: 0 }}
        />
      </View>
    </SafeAreaView>
  );
};

export default CoachAvailability;

const styles = StyleSheet.create({
  title: {
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
    fontWeight: '700',
  },
  actionBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayRow: {
    gap: normalize(8),
    marginTop: normalize(12),
  },
  unavailableDayRow: {
    marginTop: normalize(24),
  },
  dayIndicator: {
    width: 24,
    height: 24,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayIndicatorSpacer: {
    width: 24,
  },
  dayInitial: {
    fontSize: 14,
    fontWeight: '600',
  },
  unavailableTxt: {
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  slotRow: {
    gap: normalize(8),
    alignItems: 'flex-end',
    flexDirection: 'row',
  },
  footer: {
    paddingTop: normalize(10),
    paddingHorizontal: normalize(16),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
});
