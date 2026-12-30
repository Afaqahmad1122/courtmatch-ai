import React, { useCallback, useMemo, useRef, useState } from 'react';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { Dropdown } from 'react-native-element-dropdown';
import { StyleSheet, Text, TextStyle, View, ViewStyle, useWindowDimensions } from 'react-native';
import { GetResourcesCourtsType } from '../services/V1/response';
import font from '../constants/font.style';

export interface DropdownItem<T> {
  value: T;
  id?: number;
  cost?: string;
  label: string;
  code?: string;
  sportId?: number;
  color?: string;
  isSelected?: boolean;
  maxReservation?: string | null;
  availabilities?: GetResourcesCourtsType['data'][0]['availabilities'];
  linked?: {id: number}[];
  prices?: {startTime: string; endTime: string; price: string}[];
  amenities?: {resourceId: number; amenityId: number}[];
}

interface DropdownProps<T> {
  label?: string;
  placeHolder?: string;
  initialValue?: string;
  data: DropdownItem<T>[];
  containerStyle?: ViewStyle;
  value?: DropdownItem<string> | undefined;
  dropdownPosition?: 'auto' | 'top' | 'bottom' | undefined;
  onValueChange?: (selectedValue: DropdownItem<T>) => void;
  disabled: boolean;
  /** Renders the label inside the field box, above the value, instead of on a separate line above it. */
  labelInside?: boolean;
  /** Appends a red asterisk after the label to mark the field as required */
  required?: boolean;
  /** Overrides applied on top of the default field/list text sizes, e.g. for narrow multi-column layouts */
  selectedTextStyle?: TextStyle;
  placeholderStyle?: TextStyle;
  itemTextStyle?: TextStyle;
  labelStyle?: TextStyle;
  renderRightIcon?: () => React.ReactElement;
  /** Shown inside the opened list when `data` is empty. */
  emptyText?: string;
}

const DropdownComponent: React.FC<DropdownProps<string>> = ({
  data,
  value,
  label,
  placeHolder,
  initialValue,
  onValueChange,
  containerStyle,
  dropdownPosition,
  disabled,
  labelInside,
  required,
  selectedTextStyle,
  placeholderStyle,
  itemTextStyle,
  labelStyle,
  renderRightIcon,
  emptyText,
}) => {
  const [isFocus, setIsFocus] = useState(false);
  const [autoPosition, setAutoPosition] = useState<'top' | 'bottom'>('bottom');
  const containerRef = useRef<View>(null);
  const { height: screenHeight } = useWindowDimensions();

  const onChangeHandler = (item: DropdownItem<string>) => {
    setIsFocus(false);
    if (onValueChange) {
      onValueChange(item);
    }
  };

  // When any option carries a `color` (e.g. calendar-color-coded reservation
  // types), render a colored dot next to its label in the list and in the
  // closed field — otherwise fall back to the library's plain text rendering.
  const hasColorDots = data.some(item => item.color);
  const renderColorRow = (item: DropdownItem<string>) => (
    <View style={styles.colorRow}>
      <View style={[styles.colorDot, { backgroundColor: item.color || myColors.neutral70 }]} />
      <Text style={styles.colorRowLabel} numberOfLines={1}>
        {item.label}
      </Text>
    </View>
  );

  const flatListProps = useMemo(
    () =>
      emptyText
        ? {
            ListEmptyComponent: (
              <Text style={styles.emptyText}>{emptyText}</Text>
            ),
          }
        : undefined,
    [emptyText],
  );

  const handleLayout = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y, _w, h) => {
      const spaceBelow = screenHeight - (y + h);
      setAutoPosition(spaceBelow < 300 ? 'top' : 'bottom');
    });
  }, [screenHeight]);

  const renderLabel = () => {
    return (
      <Text style={[styles.label]}>
        {label}
        {required ? <Text style={styles.requiredMark}> *</Text> : null}
      </Text>
    );
  };

  if (labelInside) {
    return (
      <View ref={containerRef} onLayout={handleLayout} style={[styles.insideBox, containerStyle]}>
        {label ? (
          <Text style={[styles.insideLabel, labelStyle]}>
            {label}
            {required ? <Text style={styles.requiredMark}> *</Text> : null}
          </Text>
        ) : null}
        <Dropdown
          disable={disabled}
          data={data}
          inverted={false}
          flatListProps={flatListProps}
          maxHeight={300}
          labelField="label"
          valueField="value"
          iconStyle={styles.iconStyle}
          iconColor={myColors.primary}
          searchPlaceholder="Search..."
          onFocus={() => setIsFocus(true)}
          onBlur={() => setIsFocus(false)}
          dropdownPosition={dropdownPosition ?? autoPosition}
          value={value ? value.value : (initialValue || undefined)}
          inputSearchStyle={styles.inputSearchStyle}
          placeholderStyle={[styles.insidePlaceholderStyle, placeholderStyle]}
          onChange={item => onChangeHandler(item)}
          selectedTextStyle={[styles.insideSelectedTextStyle, selectedTextStyle]}
          renderRightIcon={renderRightIcon}
          itemTextStyle={{ color: myColors.neutral40 }}
          style={styles.insideDropdown}
          placeholder={
            !isFocus ? (placeHolder ? placeHolder : 'All Courts') : '...'
          }
        />
      </View>
    );
  }

  return (
    <View ref={containerRef} onLayout={handleLayout} style={[styles.container, containerStyle]}>
      {label ? renderLabel() : null}
      <Dropdown
        disable={disabled}
        data={data}
        inverted={false}
        flatListProps={flatListProps}
        maxHeight={300}
        labelField="label"
        valueField="value"
        iconStyle={styles.iconStyle}
        iconColor={myColors.primary}
        searchPlaceholder="Search..."
        onFocus={() => setIsFocus(true)}
        onBlur={() => setIsFocus(false)}
        dropdownPosition={dropdownPosition ?? autoPosition}
        value={value ? value.value : (initialValue || undefined)}
        inputSearchStyle={styles.inputSearchStyle}
        placeholderStyle={[styles.placeholderStyle, placeholderStyle]}
        onChange={item => onChangeHandler(item)}
        selectedTextStyle={[styles.selectedTextStyle, selectedTextStyle]}
        itemTextStyle={[{ color: myColors.neutral40 }, itemTextStyle]}
        style={[styles.dropdown, isFocus && { borderColor: 'blue' }]}
        renderItem={hasColorDots ? item => renderColorRow(item as DropdownItem<string>) : undefined}
        renderLeftIcon={
          hasColorDots && value?.color
            ? () => <View style={[styles.colorDot, { backgroundColor: value.color }]} />
            : undefined
        }
        placeholder={
          !isFocus ? (placeHolder ? placeHolder : 'All Courts') : '...'
        }
      />
    </View>
  );
};

export default DropdownComponent;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 4,
    paddingHorizontal: normalize(12),
    paddingTop: normalize(8),
    paddingBottom: normalize(8),
    backgroundColor: myColors.neutral95,
  },
  dropdown: {
    height: normalize(24),
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
  icon: {
    marginRight: 5,
  },
  requiredMark: {
    color: myColors.error,
  },
  label: {
    fontSize: normalize(13),
    fontFamily: font[400],
    color: myColors.neutral60,
    marginBottom: 0,
  },
  placeholderStyle: {
    height: normalize(24),
    fontSize: 16,
    paddingTop: 0,
    paddingBottom: 0,
    alignItems: 'center',
    color: myColors.neutral60,
    textAlignVertical: 'center',
  },
  selectedTextStyle: {
    fontSize: 16,
    paddingTop: 0,
    paddingBottom: 0,
    fontFamily: font[500],
    color: myColors.neutral30,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: 16,
    color: myColors.neutral40,
  },
  insideBox: {
    width: '100%',
    borderRadius: 4,
    paddingHorizontal: normalize(12),
    paddingTop: normalize(6),
    paddingBottom: normalize(6),
    backgroundColor: myColors.neutral95,
  },
  insideLabel: {
    fontSize: normalize(11),
    fontFamily: font[500],
    color: myColors.neutral60,
    marginBottom: normalize(1),
  },
  insideDropdown: {
    height: normalize(22),
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
  insidePlaceholderStyle: {
    height: normalize(22),
    fontSize: 14,
    paddingTop: 0,
    paddingBottom: 0,
    alignItems: 'center',
    color: myColors.neutral60,
    textAlignVertical: 'center',
  },
  insideSelectedTextStyle: {
    fontSize: 14,
    paddingTop: 0,
    paddingBottom: 0,
    color: myColors.neutral40,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  colorDot: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    marginRight: normalize(4),
  },
  emptyText: {
    paddingVertical: normalize(14),
    paddingHorizontal: normalize(12),
    textAlign: 'center',
    fontSize: normalize(14),
    fontFamily: font[400],
    color: myColors.neutral70,
  },
  colorRowLabel: {
    flex: 1,
    fontSize: normalize(14),
    fontFamily: font[400],
    color: myColors.neutral30,
  },
});
