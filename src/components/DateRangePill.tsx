import moment from 'moment';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { ChevronDownSvg, ProgramCalendarSvg } from '../assets/icons';

interface Props {
  label: 'from' | 'to';
  date?: string | null;
  onPress?: () => void;
}

const DateRangePill: React.FC<Props> = ({ label, date, onPress }) => {
  const { t } = useTranslation();

  return (
    <Pressable onPress={onPress} style={styles.dateContainer}>
      <View style={styles.dateLeft}>
        <ProgramCalendarSvg />
        <Text style={styles.dataTxt}>
          {date ? moment(date).format('MMM DD') : t(label)}
        </Text>
      </View>
      <ChevronDownSvg color={myColors.primary} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  dateContainer: {
    flex: 1,
    overflow: 'hidden',
    gap: normalize(10),
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(48),
    borderRadius: normalize(4),
    justifyContent: 'space-between',
    paddingHorizontal: normalize(10),
    backgroundColor: myColors.neutral95,
  },
  dateLeft: {
    gap: 4,
    flex: 1,
    height: '100%',
    alignItems: 'center',
    flexDirection: 'row',
  },
  dataTxt: {
    fontFamily: font[400],
    color: myColors.neutral40,
  },
});

export default DateRangePill;
