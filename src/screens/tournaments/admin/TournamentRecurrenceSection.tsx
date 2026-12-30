import React, {useCallback, useEffect, useMemo, useRef} from 'react';
import {Pressable, StyleSheet, Switch, Text, View} from 'react-native';
import {TextInput} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import moment from 'moment';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import DateField from '../../../components/DateField';
import DropdownComponent, {
  DropdownItem,
} from '../../../components/DropdownComponent';
import {ProgramCalendarSvg} from '../../../assets/icons';
import {
  DEFAULT_RECURRENCE,
  MAX_OCCURRENCES,
  RecurrenceFrequency,
  RecurrencePresetKey,
  RECURRENCE_PRESETS,
  TournamentRecurrenceValue,
  getAllowedPresets,
  getDurationDays,
  getHiddenPresets,
  getOccurrencePreview,
  minCustomInterval,
} from '../../../utils/tournamentRecurrence';

interface Props {
  value?: TournamentRecurrenceValue;
  onChange: (next: TournamentRecurrenceValue) => void;
  startDate: string;
  endDate: string;
  error?: boolean;
  entity?: RecurrenceEntity;
}

export type RecurrenceEntity = 'tournament' | 'league' | 'ladder';

const FREQUENCIES: RecurrenceFrequency[] = ['day', 'week', 'month', 'year'];
const PREVIEW_START_FORMAT = 'MMM D';
const PREVIEW_END_FORMAT = 'MMM D, YYYY';
const DATE_FORMAT = 'YYYY-MM-DD';
const WEEKDAY_LABELS = moment.weekdaysMin();

interface ChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
  round?: boolean;
}

const Chip = React.memo(({label, active, onPress, round}: ChipProps) => (
  <Pressable
    onPress={onPress}
    style={[round ? styles.dayBtn : styles.chip, active && styles.chipActive]}>
    <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
      {label}
    </Text>
  </Pressable>
));

interface RadioProps {
  active: boolean;
  onPress: () => void;
}

const Radio = React.memo(({active, onPress}: RadioProps) => (
  <Pressable
    hitSlop={8}
    onPress={onPress}
    style={[styles.radio, active && styles.radioActive]}>
    {active && <View style={styles.radioDot} />}
  </Pressable>
));

const digitsToInt = (txt: string) => parseInt(txt.replace(/\D/g, ''), 10) || 0;

const TournamentRecurrenceSection: React.FC<Props> = ({
  value = DEFAULT_RECURRENCE,
  onChange,
  startDate,
  endDate,
  error,
  entity = 'tournament',
}) => {
  const {t} = useTranslation();
  const entityName = t(`recurrence_entity_${entity}`);
  const datesMissing = !startDate || !endDate;
  const duration = getDurationDays(startDate, endDate);
  const singleDay = duration === 1;
  const allowed = useMemo(() => getAllowedPresets(duration), [duration]);
  const hidden = useMemo(() => getHiddenPresets(duration), [duration]);
  const startWeekday = moment(startDate, DATE_FORMAT).day();
  const customMin = minCustomInterval(value.frequency, duration);
  const preview = useMemo(
    () =>
      value.enabled && !datesMissing
        ? getOccurrencePreview(value, startDate, endDate)
        : [],
    [value, startDate, endDate, datesMissing],
  );

  const valueRef = useRef(value);
  valueRef.current = value;
  const patch = useCallback(
    (next: Partial<TournamentRecurrenceValue>) =>
      onChange({...valueRef.current, ...next}),
    [onChange],
  );

  const presetLabel = (key: RecurrencePresetKey) => t(`recurrence_${key}`);

  const repeatOptions = useMemo<DropdownItem<string>[]>(
    () => [
      ...allowed.map(p => ({label: t(`recurrence_${p.key}`), value: p.key})),
      {label: t('recurrence_custom'), value: 'custom'},
    ],
    [allowed, t],
  );
  const selectedRepeat = repeatOptions.find(o => o.value === value.preset);

  useEffect(() => {
    if (!value.enabled) return;
    if (value.preset === 'custom') {
      if (valueRef.current.interval < customMin) patch({interval: customMin});
      return;
    }
    if (allowed.some(p => p.key === value.preset)) return;
    const next = allowed[0];
    patch(
      next
        ? {preset: next.key, frequency: next.frequency, interval: next.interval}
        : {preset: 'custom', frequency: 'day', interval: customMin},
    );
  }, [duration, value.enabled, value.preset, value.frequency, customMin]);

  const prevStartWeekday = useRef(startWeekday);
  useEffect(() => {
    if (!value.enabled || !singleDay || value.frequency !== 'week') return;
    if (!startDate) return;
    const prev = prevStartWeekday.current;
    prevStartWeekday.current = startWeekday;
    const untouched =
      value.daysOfWeek.length === 1 && value.daysOfWeek[0] === prev;
    if (value.daysOfWeek.length === 0 || (untouched && prev !== startWeekday)) {
      patch({daysOfWeek: [startWeekday]});
    }
  }, [value.enabled, singleDay, value.frequency, startWeekday, startDate]);

  const selectPreset = (key: Exclude<RecurrencePresetKey, 'custom'>) => {
    const preset = RECURRENCE_PRESETS.find(p => p.key === key)!;
    patch({
      preset: key,
      frequency: preset.frequency,
      interval: preset.interval,
      daysOfWeek: preset.frequency === 'week' && startDate ? [startWeekday] : [],
    });
  };

  const selectCustom = () =>
    patch({
      preset: 'custom',
      frequency: value.frequency,
      interval: Math.max(value.interval, customMin),
    });

  const toggleDay = (d: number) => {
    const days = valueRef.current.daysOfWeek;
    const has = days.includes(d);
    if (has && days.length === 1) return;
    patch({daysOfWeek: has ? days.filter(x => x !== d) : [...days, d]});
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.toggleRow}>
        <View style={styles.toggleText}>
          <Text style={styles.title}>{t(`recurring_${entity}`)}</Text>
          <Text style={styles.hint}>{t(`recurring_${entity}_hint`)}</Text>
        </View>
        <Switch
          value={value.enabled}
          onValueChange={enabled => patch({enabled})}
          trackColor={{true: myColors.primary, false: myColors.neutral90}}
        />
      </View>

      {value.enabled && (
        <>
          <View style={styles.gap}>
            <DropdownComponent
              labelInside
              label={t('recurrence_repeat')}
              data={repeatOptions}
              value={selectedRepeat}
              disabled={false}
              onValueChange={item =>
                item.value === 'custom'
                  ? selectCustom()
                  : selectPreset(item.value as Exclude<RecurrencePresetKey, 'custom'>)
              }
            />
          </View>
          {hidden.length > 0 && (
            <Text style={styles.hint}>
              {t('recurrence_shorter_hidden', {
                days: duration,
                entity: entityName,
              })}
            </Text>
          )}

          {value.preset === 'custom' && (
            <View style={styles.customRow}>
              <Text style={styles.label}>{t('every')}</Text>
              <TextInput
                value={value.interval ? String(value.interval) : ''}
                keyboardType="number-pad"
                onChangeText={txt => patch({interval: digitsToInt(txt)})}
                onBlur={() =>
                  value.interval < customMin && patch({interval: customMin})
                }
                style={styles.intervalInput}
              />
              {FREQUENCIES.map(f => (
                <Chip
                  key={f}
                  label={t(`recurrence_unit_${f}`)}
                  active={value.frequency === f}
                  onPress={() => patch({frequency: f})}
                />
              ))}
            </View>
          )}
          {value.preset === 'custom' && (
            <Text style={styles.hint}>
              {t('recurrence_min_interval', {
                count: customMin,
                entity: entityName,
              })}
            </Text>
          )}

          {singleDay &&
            value.frequency === 'week' &&
            value.preset !== 'season' && (
            <>
              <Text style={[styles.label, styles.gap]}>{t('on_days')}</Text>
              <View style={styles.daysRow}>
                {WEEKDAY_LABELS.map((label, d) => (
                  <Chip
                    key={d}
                    round
                    label={label}
                    active={value.daysOfWeek.includes(d)}
                    onPress={() => toggleDay(d)}
                  />
                ))}
              </View>
            </>
          )}

          <Text style={[styles.label, styles.gap]}>{t('recurrence_ends')}</Text>
          <View style={styles.endRow}>
            <Radio
              active={value.endMode === 'never'}
              onPress={() => patch({endMode: 'never'})}
            />
            <Text
              style={styles.endTxt}
              onPress={() => patch({endMode: 'never'})}>
              {t('recurrence_end_never')}
            </Text>
          </View>
          <View style={styles.endRow}>
            <Radio
              active={value.endMode === 'date'}
              onPress={() => patch({endMode: 'date'})}
            />
            <View style={styles.endField}>
              <DateField
                labelInside
                label={t('end')}
                value={value.untilDate}
                placeholder="mm/dd/yyyy"
                minDate={startDate}
                icon={
                  <ProgramCalendarSvg
                    width={normalize(16)}
                    height={normalize(16)}
                  />
                }
                onChange={d => patch({endMode: 'date', untilDate: d})}
              />
            </View>
          </View>
          <View style={styles.endRow}>
            <Radio
              active={value.endMode === 'count'}
              onPress={() => patch({endMode: 'count'})}
            />
            <TextInput
              value={value.count}
              keyboardType="number-pad"
              maxLength={3}
              onFocus={() => patch({endMode: 'count'})}
              onChangeText={txt =>
                patch({
                  endMode: 'count',
                  count: String(
                    Math.min(digitsToInt(txt), MAX_OCCURRENCES) || '',
                  ),
                })
              }
              style={styles.intervalInput}
            />
            <Text style={styles.endTxt}>{t('occurrences')}</Text>
          </View>
          {datesMissing && (
            <Text style={styles.error}>{t('recurrence_dates_required')}</Text>
          )}
          {error && !datesMissing && (
            <Text style={styles.error}>{t('recurrence_invalid')}</Text>
          )}

          {preview.length > 0 && (
            <View style={styles.preview}>
              <Text style={styles.previewTitle}>
                {t('recurrence_next_occurrences')}
              </Text>
              <View style={styles.chips}>
                {preview.map(o => (
                  <View key={o.start.valueOf()} style={styles.previewChip}>
                    <Text style={styles.previewTxt}>
                      {o.end
                        ? `${o.start.format(PREVIEW_START_FORMAT)} - ${o.end.format(
                            PREVIEW_END_FORMAT,
                          )}`
                        : o.start.format(PREVIEW_END_FORMAT)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={styles.note}>
            <Text style={styles.noteTxt}>
              {t('recurrence_series_note', {entity: entityName})}
            </Text>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {marginBottom: normalize(20)},
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleText: {flex: 1, paddingRight: normalize(12)},
  title: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  hint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(4),
  },
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginTop: normalize(14),
    marginBottom: normalize(8),
  },
  gap: {marginTop: normalize(14)},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: normalize(8)},
  chip: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  chipActive: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  chipTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  chipTxtActive: {color: myColors.white},
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  intervalInput: {
    minWidth: normalize(52),
    textAlign: 'center',
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  daysRow: {flexDirection: 'row', justifyContent: 'space-between'},
  dayBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  error: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(6),
  },
  preview: {
    marginTop: normalize(14),
    paddingTop: normalize(12),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  previewTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  previewChip: {
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary99,
  },
  previewTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  endRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    marginBottom: normalize(10),
  },
  endField: {flex: 1},
  endTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  radio: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(11),
    borderWidth: 2,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {borderColor: myColors.primary},
  radioDot: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  note: {
    marginTop: normalize(12),
    padding: normalize(12),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
  },
  noteTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: myColors.neutral40,
  },
});

export default React.memo(TournamentRecurrenceSection);
