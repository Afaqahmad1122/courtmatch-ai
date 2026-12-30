import React from 'react'
import moment from 'moment'
import { myColors } from '../constants/theme'
import { View, StyleSheet } from 'react-native'
import { normalize } from '../utils/responsive'
import { ChevronRightSvg } from '../assets/icons'
import { ExpandableCalendar, CalendarProvider, } from 'react-native-calendars'


const WeekCalendar = () => {

    const currentDay = moment();


    const [selectedDay, setSelectedDay] = React.useState(
        currentDay.format('YYYY-MM-DD'),
    );


    const selectDay = (value: any) => {
        setSelectedDay(value);
    };


    return (
        <View style={{ flex: 1 }}>
            <CalendarProvider
                date={selectedDay}
                onDateChanged={selectDay}
                disabledOpacity={0.6}
            >
                <ExpandableCalendar
                    headerStyle={{ paddingHorizontal: 0, marginBottom: 30 }}
                    // minDate={moment()
                    //     .subtract(6, 'M')
                    //     .startOf('month')
                    //     .format('YYYY-MM-DD')}
                    // maxDate={moment().format('YYYY-MM-DD')}
                    // showWeekNumbers
                    allowShadow={false}
                    // disableWeekScroll={true}
                    // firstDay={6}
                    // pastScrollRange={6}
                    // futureScrollRange={0}
                    // markingType={'custom'}
                    // calendarHeight={374}
                    hideKnob
                    theme={{
                        // 'stylesheet.day.basic': {
                        //     selected: {
                        //         borderRadius: 4,
                        //         backgroundColor: myColors.primary60,
                        //     }
                        // },

                        selectedDayBackgroundColor: myColors.primary60,
                        todayTextColor: myColors.primary60,
                    }}
                    renderArrow={(direction: 'left' | 'right') => {
                        return direction === 'left' ?
                            <View style={styles.arrowContainer}>
                                <ChevronRightSvg color={myColors.primary} style={{ transform: [{ rotate: '180deg' }] }} />
                            </View>
                            :
                            <View style={styles.arrowContainer}>
                                <ChevronRightSvg color={myColors.primary} />
                            </View>
                    }}
                />
            </CalendarProvider>
        </View>
    );
};

const styles = StyleSheet.create({
    arrowContainer: {
        alignItems: 'center',
        width: normalize(24),
        height: normalize(24),
        justifyContent: 'center',
        borderRadius: normalize(8),
        backgroundColor: myColors.gray5
    },
})

export default WeekCalendar;