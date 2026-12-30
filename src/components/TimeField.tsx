import React, {useMemo} from 'react';
import {FlatList, Modal, Pressable, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {useTranslation} from 'react-i18next';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {TimerSvg, CloseSvg} from '../assets/icons';

interface TimeOption {
  key: string;
  label: string;
}

const buildSlots = (): TimeOption[] =>
  Array.from({length: 48}, (_, i) => {
    const hour24 = Math.floor(i / 2);
    const minutes = (i % 2) * 30;
    const hour12 = hour24 % 12 || 12;
    const ampm = hour24 < 12 ? 'AM' : 'PM';
    const key = `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const label = `${hour12}:${String(minutes).padStart(2, '0')} ${ampm}`;
    return {key, label};
  });

const ALL_SLOTS = buildSlots();

interface Props {
  /** Selected time as HH:mm (24h), or empty */
  value?: string;
  onChange: (time: string) => void;
  label?: string;
  placeholder?: string;
  /** Only show slots strictly after this HH:mm (e.g. to build a "To" field from a "From" value) */
  minTime?: string;
  disabled?: boolean;
  isInvalid?: boolean;
  icon?: React.ReactNode;
  labelInside?: boolean;
  fieldStyle?: ViewStyle;
  /** Appends a red asterisk after the label to mark the field as required */
  required?: boolean;
}

const formatLabel = (value?: string) => ALL_SLOTS.find(s => s.key === value)?.label ?? '';

/** Tappable time-of-day field that opens a 30-min interval picker in a modal. */
const TimeField: React.FC<Props> = ({
  value,
  onChange,
  label,
  placeholder,
  minTime,
  disabled,
  isInvalid,
  icon,
  labelInside,
  fieldStyle,
  required,
}) => {
  const {t} = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = React.useState(false);

  const slots = useMemo(
    () => (minTime ? ALL_SLOTS.filter(s => s.key > minTime) : ALL_SLOTS),
    [minTime],
  );

  const display = formatLabel(value);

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
        onPress={() => setOpen(true)}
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
          <Text style={[styles.value, !display && styles.placeholder]} numberOfLines={1}>
            {display || placeholder || t('select_time') || 'Select time'}
          </Text>
        </View>
        {icon ?? <TimerSvg width={normalize(18)} height={normalize(18)} />}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, {paddingBottom: insets.bottom + normalize(8)}]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{label || t('select_time') || 'Select time'}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg />
            </Pressable>
          </View>
          <FlatList
            data={slots}
            keyExtractor={s => s.key}
            style={{maxHeight: normalize(360)}}
            renderItem={({item}) => (
              <Pressable
                style={[styles.slotRow, item.key === value && styles.slotRowActive]}
                onPress={() => {
                  onChange(item.key);
                  setOpen(false);
                }}>
                <Text style={[styles.slotTxt, item.key === value && styles.slotTxtActive]}>
                  {item.label}
                </Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={styles.slotTxt}>{t('no_options') || 'No times available'}</Text>
            }
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  requiredMark: {
    color: myColors.error,
  },
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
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
  slotRow: {
    paddingVertical: normalize(14),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(8),
    marginHorizontal: normalize(4),
  },
  slotRowActive: {backgroundColor: myColors.primary99},
  slotTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  slotTxtActive: {
    fontFamily: font[700],
    color: myColors.primary,
  },
});

export default TimeField;
