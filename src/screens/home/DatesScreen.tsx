import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import MyHeader from '../../components/MyHeader';
import { useNavigation } from '@react-navigation/native';
import { ScreenProp } from '../../navigation/types';
import { useGlobalStyles } from '../../constants/golobalStyle';
import RangeCalendar from '../../components/calendar/RangeCalendar';

const DatesScreen = ({
  route,
}: {
  route: {
    params: {
      startDate?: string | null;
      endDate?: string | null;
      onConfirm?: (startDate: string, endDate: string | null) => void;
    };
  };
}) => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const { startDate, endDate, onConfirm } = route.params ?? {};

  const rangeRef = useRef<{ start: string | null; end: string | null }>({
    start: startDate ?? null,
    end: endDate ?? null,
  });

  const handleConfirm = () => {
    if (rangeRef.current.start) {
      onConfirm?.(rangeRef.current.start, rangeRef.current.end);
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('dates')} icon="back" />

      <RangeCalendar
        singleDate={false}
        startDate={startDate ?? null}
        endDate={endDate ?? null}
        setStartDate={val => {
          rangeRef.current.start = val;
        }}
        setEndDate={val => {
          rangeRef.current.end = val;
        }}
        onConfirm={handleConfirm}
      />
    </SafeAreaView>
  );
};

export default DatesScreen;
