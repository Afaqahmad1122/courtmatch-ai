import moment from 'moment'
import Button from '../Button'
import { View } from 'react-native'
import DateRangePill from '../DateRangePill'
import { useTranslation } from 'react-i18next'
import { myColors } from '../../constants/theme'
import React, { useEffect, useState } from 'react'
import { normalize } from '../../utils/responsive'
import { CalendarList, DateData } from 'react-native-calendars'
import { useSafeAreaInsets } from 'react-native-safe-area-context'


type MarkedDatesType = {
    [key: string]: {
        startingDay?: boolean;
        endingDay?: boolean;
        color: string;
        textColor: string;
    };
};

interface Props {
    onConfirm: () => void;
    endDate: string | null;
    startDate: string | null;
    setStartDate: (val: string) => void;
    setEndDate: (val: string | null) => void;
    /** When true, selecting one date sets both start and end and calls onConfirm */
    singleDate?: boolean;
}


const RangeCalendar: React.FC<Props> = ({
    endDate,
    startDate,
    onConfirm,
    setEndDate,
    setStartDate,
    singleDate = false,
}) => {

    const { t } = useTranslation()
    const insets = useSafeAreaInsets()

    const [myEndDate, setMyEndDate] = useState<string | null>(null)
    const [myStartDate, setMyStartDate] = useState<string | null>(null)
    const [markedDates, setMarkedDates] = useState<MarkedDatesType>({})


    const onDayPress = (day: DateData) => {
        const { dateString } = day;

        if (singleDate) {
            setMyStartDate(dateString);
            setMyEndDate(dateString);
            setMarkedDates({
                [dateString]: { startingDay: true, color: myColors.primary60, textColor: 'white' }
            });
            setStartDate(dateString);
            setEndDate(dateString);
            onConfirm();
            return;
        }

        // If no start date, set the start date
        if (!myStartDate) {
            setMyStartDate(dateString);
            setMarkedDates({
                [dateString]: { startingDay: true, color: myColors.primary60, textColor: 'white' }
            });
        }
        // If start date exists but no end date, set the end date and mark the period
        else if (!myEndDate) {
            if (dateString < myStartDate) {
                // Reset if the selected end date is before the start date
                setMyStartDate(dateString);
                setMyEndDate(null);
                setMarkedDates({
                    [dateString]: { startingDay: true, color: myColors.primary60, textColor: 'white' }
                });
            } else {
                setMyEndDate(dateString);
                const period = createPeriod(myStartDate, dateString);
                setMarkedDates(period);
            }
        }
        // If both start and end dates are already set, reset them
        else {
            setMyStartDate(dateString);
            setMyEndDate(null);
            setMarkedDates({
                [dateString]: { startingDay: true, color: myColors.primary60, textColor: 'white' }
            });
        }
    };

    // Helper function to mark all the dates in the range as a period
    const createPeriod = (start: string, end: string): MarkedDatesType => {
        let period: MarkedDatesType = {};
        let currentDate = new Date(start);
        const myEndDate = new Date(end);

        while (currentDate <= myEndDate) {
            const dateStr = currentDate.toISOString().split('T')[0];

            if (dateStr === start) {
                period[dateStr] = {
                    startingDay: true,
                    textColor: 'white',
                    color: myColors.primary60,
                };
            } else if (dateStr === end) {
                period[dateStr] = { endingDay: true, color: myColors.primary60, textColor: 'white' };
            } else {
                period[dateStr] = { color: myColors.primary99, textColor: myColors.neutral40 };
            }

            currentDate.setDate(currentDate.getDate() + 1);
        }

        return period;
    };

    useEffect(() => {
        if (startDate) {
            if (endDate) {
                const period = createPeriod(startDate, endDate)
                setMarkedDates(period);
                setMyStartDate(startDate)
                setMyEndDate(endDate)
            } else {
                const period = createPeriod(startDate, startDate)
                setMarkedDates(period);
                setMyStartDate(startDate)
            }
        }
    }, [])


    const onConfirmPress = () => {
        if (myStartDate) {
            setStartDate(myStartDate)
            setEndDate(myEndDate)
        }
        onConfirm()
    }


    return (
        <View style={{ flex: 1 }}>
            <View style={{ flex: 1, paddingHorizontal: 16 }}>
                <CalendarList
                    markingType={'period'}
                    markedDates={markedDates}
                    onDayPress={onDayPress}
                    minDate={moment().format('YYYY-MM-DD')}
                    pastScrollRange={0}
                    futureScrollRange={12}
                    showScrollIndicator={false}
                    theme={{
                        'stylesheet.day.period': {
                            selected: {
                                borderRadius: 0,
                                backgroundColor: myColors.primary60,
                            },
                            today: {
                                borderRadius: 4,
                                backgroundColor: myColors.primary95,
                            },
                        },
                        todayTextColor: myColors.primary,
                    }}
                />
            </View>

            {!singleDate && (
                <View
                    style={{
                        gap: normalize(12),
                        paddingHorizontal: 16,
                        paddingBottom: normalize(20) + insets.bottom,
                    }}>
                    <View style={{ flexDirection: 'row', gap: normalize(20) }}>
                        <DateRangePill label="from" date={myStartDate} />
                        <DateRangePill label="to" date={myEndDate} />
                    </View>

                    <Button
                        title={t('confirm')}
                        onPress={onConfirmPress}
                    />
                </View>
            )}
        </View>
    );
};


export default RangeCalendar;