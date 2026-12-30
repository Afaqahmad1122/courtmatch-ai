import moment from 'moment';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {ChevronRightSvg} from '../assets/icons';
import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ListRenderItem,
  Pressable,
} from 'react-native';
import {GetClubsResType} from '../services/V1/response';
import {isTodayNull} from '../utils/functions';

interface Props {
  disabled: boolean;
  currentDate: string;
  selectedDate: string;
  maxDate?: string | null;
  setCurrentDate: (t: string) => void;
  setSelectedDate: (t: string) => void;
  clubAvailabilities?: GetClubsResType['workHours'];
  /** When set, only these weekday indexes (0=Sun … 6=Sat) are selectable. */
  availableDaysOfWeek?: number[];
}

const WeeklyCalendar: React.FC<Props> = ({
  disabled,
  selectedDate,
  currentDate,
  maxDate,
  setSelectedDate,
  setCurrentDate,
  clubAvailabilities,
  availableDaysOfWeek,
}) => {
  const startOfWeek = moment(currentDate, 'YYYY-MM-DD').clone().startOf('week');

  const [daysOfWeek, setDaysOfWeek] = useState<string[]>([]);

  useEffect(() => {
    let dayOweek = [];
    for (let i = 0; i < 7; i++) {
      dayOweek.push(startOfWeek.clone().add(i, 'days').format('YYYY-MM-DD'));
    }
    setDaysOfWeek(dayOweek);
  }, [currentDate]);

  const handlePreviousWeek = () => {
    if (disabled) {
      return;
    }
    const startOfWeek = moment().startOf('week');
    if (!moment(currentDate, 'YYYY-MM-DD').isAfter(startOfWeek)) return;
    setCurrentDate(
      moment(currentDate, 'YYYY-MM-DD')
        .subtract(1, 'week')
        .format('YYYY-MM-DD'),
    );
  };

  const handleNextWeek = () => {
    if (disabled) {
      return;
    }
    const nextWeekStart = startOfWeek.clone().add(1, 'week');
    if (maxDate && nextWeekStart.isAfter(moment(maxDate, 'YYYY-MM-DD'))) {
      return;
    }
    setCurrentDate(
      moment(currentDate, 'YYYY-MM-DD')
        .clone()
        .add(1, 'week')
        .format('YYYY-MM-DD'),
    );
  };

  const onPressDayHandler = (day: string) => {
    if (disabled) {
      return;
    }
    setSelectedDate(day);
  };

  const renderDayOfWeek: ListRenderItem<string> = ({item}) => {
    return (
      <View style={{minWidth: 24, alignItems: 'center'}}>
        <Text style={{flex: 1, color: myColors.neutral70}}>
          {moment(item, 'YYYY-MM-DD').format('dd')}
        </Text>
      </View>
    );
  };

  const renderDate: ListRenderItem<string> = ({item}) => {
    const isToday = item === moment().format('YYYY-MM-DD');
    const isSelected =
      item === moment(selectedDate, 'YYYY-MM-DD').format('YYYY-MM-DD');
    const isEnable =
      moment(item, 'YYYY-MM-DD').isSameOrAfter(moment().format('YYYY-MM-DD')) &&
      (!maxDate || moment(item, 'YYYY-MM-DD').isSameOrBefore(moment(maxDate, 'YYYY-MM-DD')));
    
    
    const isClubClose = isTodayNull(clubAvailabilities?.[0] ?? {}, item);
    const dayOfWeek = moment(item, 'YYYY-MM-DD').day();
    const isInstructorAvailable =
      !availableDaysOfWeek || availableDaysOfWeek.includes(dayOfWeek);
    const canSelect = isEnable && !isClubClose && isInstructorAvailable;

    return (
      <Pressable
        hitSlop={5}
        style={[styles.dateContainer, isSelected && styles.todayBackground]}
        onPress={() => {
          canSelect && onPressDayHandler(item);
        }}>
        <Text
          style={[
            styles.dateText,
            canSelect && styles.enableText,
            isToday && styles.todayText,
            isSelected && styles.selectedText,
          ]}>
          {moment(item, 'YYYY-MM-DD').format('D')}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handlePreviousWeek}
          style={styles.arrowContainer}>
          <ChevronRightSvg
            color={myColors.primary}
            style={{transform: [{rotate: '180deg'}]}}
          />
        </TouchableOpacity>
        <Text style={styles.headerText}>
          {moment(currentDate, 'YYYY-MM-DD').format('MMMM YYYY')}
        </Text>
        <TouchableOpacity
          onPress={handleNextWeek}
          style={styles.arrowContainer}>
          <ChevronRightSvg color={myColors.primary} />
        </TouchableOpacity>
      </View>

      {/* Days of the week */}
      <FlatList
        horizontal
        data={daysOfWeek}
        renderItem={renderDayOfWeek}
        keyExtractor={item => item}
        contentContainerStyle={styles.weekDaysContainer}
      />

      {/* Dates */}
      <FlatList
        horizontal
        data={daysOfWeek}
        renderItem={renderDate}
        keyExtractor={item => item}
        contentContainerStyle={[styles.datesContainer, {flex: 1}]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: normalize(8),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(16),
    justifyContent: 'space-between',
  },
  arrowContainer: {
    alignItems: 'center',
    width: normalize(40),
    height: normalize(40),
    justifyContent: 'center',
    borderRadius: normalize(8),
    backgroundColor: myColors.gray5,
  },
  headerText: {
    fontFamily: font[600],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  weekDaysContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  dayContainer: {
    flex: 1,
    alignItems: 'center',
  },
  weekDayText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral70,
  },
  datesContainer: {
    flexDirection: 'row',
    marginTop: normalize(5),
    justifyContent: 'space-around',
  },
  dateContainer: {
    alignItems: 'center',
    width: normalize(26),
    height: normalize(24),
    justifyContent: 'center',
    borderRadius: normalize(4),
  },
  dateText: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral70,
  },
  todayBackground: {
    backgroundColor: myColors.primary60,
  },
  todayText: {
    color: myColors.primary,
  },
  enableText: {
    color: myColors.neutral40,
  },
  selectedText: {
    color: myColors.white,
  },
});

export default WeeklyCalendar;
