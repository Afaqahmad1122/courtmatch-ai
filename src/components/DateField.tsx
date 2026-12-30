import React, {useState} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import moment from 'moment';
import {Calendar, DateData} from 'react-native-calendars';
import {useTranslation} from 'react-i18next';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {ChevronDownSvg, ChevronRightSvg, CloseSvg, ProgramCalendarSvg} from '../assets/icons';

const YEAR_ROW_HEIGHT = normalize(48);

interface Props {
  /** Selected date as YYYY-MM-DD (or empty) */
  value?: string;
  onChange: (date: string) => void;
  label?: string;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  isInvalid?: boolean;
  /** Overrides the default calendar icon shown in the field */
  icon?: React.ReactNode;
  /** Renders `label` as a small caption inside the field box instead of above it */
  labelInside?: boolean;
  /** Extra style merged onto the field box (e.g. to override borderRadius) */
  fieldStyle?: ViewStyle;
  /** Extra style merged onto the displayed value/placeholder text (e.g. to override color) */
  textStyle?: TextStyle;
  /** Appends a red asterisk after the label to mark the field as required */
  required?: boolean;
}

/** Tappable date field that opens a single-date calendar picker in a modal. */
const DateField: React.FC<Props> = ({
  value,
  onChange,
  label,
  placeholder,
  minDate,
  maxDate,
  disabled,
  isInvalid,
  icon,
  labelInside,
  fieldStyle,
  textStyle,
  required,
}) => {
  const {t} = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [viewDate, setViewDate] = useState(
    value || minDate || moment().format('YYYY-MM-DD'),
  );

  const display = value ? moment(value, 'YYYY-MM-DD').format('MMM DD, YYYY') : '';

  const viewYear = moment(viewDate).year();
  const currentYear = moment().year();
  const minYear = minDate ? moment(minDate).year() : undefined;
  const maxYear = maxDate
    ? moment(maxDate).year()
    : minYear !== undefined
    ? Math.max(minYear, currentYear) + 10
    : currentYear;
  const firstYear = minYear ?? maxYear - 100;
  const years = Array.from({length: maxYear - firstYear + 1}, (_, i) => maxYear - i);

  return (
    <View>
      {label && !labelInside ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.requiredMark}> *</Text> : null}
        </Text>
      ) : null}
      <Pressable
        disabled={disabled}
        onPress={() => {
          setViewDate(value || minDate || moment().format('YYYY-MM-DD'));
          setShowYearPicker(false);
          setOpen(true);
        }}
        style={[
          styles.field,
          labelInside && styles.fieldStacked,
          isInvalid && styles.fieldError,
          disabled && {opacity: 0.6},
          fieldStyle,
        ]}>
        <View style={{flex: 1}}>
          {label && labelInside ? (
            <Text style={styles.labelInside}>
              {label}
              {required ? <Text style={styles.requiredMark}> *</Text> : null}
            </Text>
          ) : null}
          <Text style={[styles.value, !display && styles.placeholder, textStyle]}>
            {display || placeholder || t('select_date') || 'Select date'}
          </Text>
        </View>
        {icon ?? <ProgramCalendarSvg width={normalize(18)} height={normalize(18)} />}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, {paddingBottom: insets.bottom + normalize(8)}]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{label || t('select_date') || 'Select date'}</Text>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg />
            </Pressable>
          </View>
          {showYearPicker ? (
            <FlatList
              data={years}
              numColumns={4}
              keyExtractor={y => String(y)}
              style={styles.yearList}
              initialScrollIndex={Math.max(0, Math.floor(years.indexOf(viewYear) / 4))}
              getItemLayout={(_, index) => ({
                length: YEAR_ROW_HEIGHT,
                offset: YEAR_ROW_HEIGHT * Math.floor(index / 4),
                index,
              })}
              renderItem={({item: y}) => (
                <Pressable
                  onPress={() => {
                    setViewDate(moment(viewDate).year(y).format('YYYY-MM-DD'));
                    setShowYearPicker(false);
                  }}
                  style={[styles.yearCell, y === viewYear && styles.yearCellActive]}>
                  <Text
                    style={[styles.yearCellTxt, y === viewYear && styles.yearCellTxtActive]}>
                    {y}
                  </Text>
                </Pressable>
              )}
            />
          ) : (
            <Calendar
              current={viewDate}
              minDate={minDate}
              maxDate={maxDate}
              onMonthChange={(month: DateData) => setViewDate(month.dateString)}
              onDayPress={(day: DateData) => {
                onChange(day.dateString);
                setOpen(false);
              }}
              markedDates={
                value
                  ? {
                      [value]: {
                        selected: true,
                        selectedColor: myColors.primary,
                      },
                    }
                  : {}
              }
              theme={{
                todayTextColor: myColors.primary,
                arrowColor: myColors.primary,
                textDayFontFamily: font[400],
                textMonthFontFamily: font[700],
                textDayHeaderFontFamily: font[500],
              }}
              renderArrow={(direction: 'left' | 'right') =>
                direction === 'left' ? (
                  <ChevronRightSvg style={{transform: [{rotate: '180deg'}]}} />
                ) : (
                  <ChevronRightSvg />
                )
              }
              renderHeader={(date: any) => (
                <Pressable
                  onPress={() => setShowYearPicker(true)}
                  style={styles.calHeaderBtn}>
                  <Text style={styles.calHeaderTxt}>
                    {moment(new Date(date)).format('MMMM YYYY')}
                  </Text>
                  <ChevronDownSvg width={normalize(12)} height={normalize(12)} />
                </Pressable>
              )}
            />
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  requiredMark: {
    color: myColors.error,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(12),
  },
  fieldStacked: {paddingVertical: normalize(8)},
  fieldError: {borderColor: '#BE123C'},
  labelInside: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginBottom: normalize(2),
  },
  value: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  placeholder: {color: myColors.neutral60},
  backdrop: {
    ...({position: 'absolute', top: 0, left: 0, right: 0, bottom: 0} as const),
    backgroundColor: '#00000070',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingHorizontal: normalize(8),
    paddingTop: normalize(8),
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(12),
  },
  sheetTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  calHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    paddingVertical: normalize(10),
  },
  calHeaderTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  yearList: {
    maxHeight: normalize(320),
    paddingBottom: normalize(8),
  },
  yearCell: {
    flexBasis: '25%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(14),
  },
  yearCellActive: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(8),
  },
  yearCellTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  yearCellTxtActive: {
    fontFamily: font[700],
    color: myColors.white,
  },
});

export default DateField;
