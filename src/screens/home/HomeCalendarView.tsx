import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import HeaderRight from '../../components/HeaderRight';
import Spinner from '../../components/Spinner';
import BookingCalendar, { SetDetailParams } from '../../components/BookingCalendar';
import CalendarGuideBar from '../../components/CalendarGuideBar';
import { ProgramCalendarSvg, ChevronRightSvg, FiltersSvg, ListViewSvg } from '../../assets/icons';
import { BorderlessButton, RectButton } from 'react-native-gesture-handler';
import { SheetManager } from 'react-native-actions-sheet';

const currentDate = moment().format('YYYY-MM-DD');

export interface HomeCalendarViewProps {
  isAdmin?: boolean;
  isLoading: boolean;
  isLoadingCalendarReservation: boolean;
  selectedDate: string | undefined;
  isWorkHours: boolean;
  isListView: boolean;
  setIsListView: (v: boolean) => void;
  setIsFilter: (v: boolean) => void;
  clubInfo: any;
  clubCourts: any;
  sports: any[] | undefined;
  allReservation: any[];
  calendarSchedulings: any[];
  calendarPrograms: any[];
  calendarTournamentGames: any[];
  refetchData: () => void;
  setIsResDetail: (v: boolean) => void;
  setSelectedRes: (v: SetDetailParams) => void;
  setIsProgramDetail: (v: boolean) => void;
  setSelectedProgram: (v: any) => void;
  actionsDayHandler: (direction: -1 | 1) => void;
  setSelectedDate: any;
  courtsDropdown: any;
  setSelectedCourtId: any;
  selectedCourtId: any;
  sportsDropdown: any;
  selectedSportId: any;
  setSelectedSportId: any;
  courtTypesDropdown: any;
  selectedCourtTypeId: any;
  setSelectedCourtTypeId: any;
  courtMaterialsDropdown: any;
  selectedCourtMaterialId: any;
  setSelectedCourtMaterialId: any;
  lightsDropdown: any;
  selectedLightsId: any;
  setSelectedLightsId: any;
  overlayInstructorAvailability: any;
  setOverlayInstructorAvailability: any;
  reserveStatus: any;
  setReserveStatus: any;
  onFilterResetPress: any;
  onFilterPress: any;
}

const HomeCalendarView: React.FC<HomeCalendarViewProps> = ({
  isAdmin,
  isLoading,
  isLoadingCalendarReservation,
  selectedDate,
  isWorkHours,
  isListView,
  setIsListView,
  setIsFilter,
  clubInfo,
  clubCourts,
  sports,
  allReservation,
  calendarSchedulings,
  calendarPrograms,
  calendarTournamentGames,
  refetchData,
  setIsResDetail,
  setSelectedRes,
  setIsProgramDetail,
  setSelectedProgram,
  actionsDayHandler,
  setSelectedDate,
  courtsDropdown,
  setSelectedCourtId,
  selectedCourtId,
  sportsDropdown,
  selectedSportId,
  setSelectedSportId,
  courtTypesDropdown,
  selectedCourtTypeId,
  setSelectedCourtTypeId,
  courtMaterialsDropdown,
  selectedCourtMaterialId,
  setSelectedCourtMaterialId,
  lightsDropdown,
  selectedLightsId,
  setSelectedLightsId,
  overlayInstructorAvailability,
  setOverlayInstructorAvailability,
  reserveStatus,
  setReserveStatus,
  onFilterResetPress,
  onFilterPress
}) => {
  const { t } = useTranslation();

  return (
    <>
      {/* Date nav + view toggle */}
      <View style={styles.filterContainer}>
        <RectButton hitSlop={{ horizontal: 5, vertical: 5 }} style={styles.filterBtn} onPress={() => {
          SheetManager.show('reservation-filter-sheet', {
            payload: {
              setSelectedDate: setSelectedDate,
              selectedDate: selectedDate,
              courtsDropdown: courtsDropdown,
              setSelectedCourtId: setSelectedCourtId,
              selectedCourtId: selectedCourtId,
              sportsDropdown: sportsDropdown,
              selectedSportId: selectedSportId,
              setSelectedSportId: setSelectedSportId,
              courtTypesDropdown: courtTypesDropdown,
              selectedCourtTypeId: selectedCourtTypeId,
              setSelectedCourtTypeId: setSelectedCourtTypeId,
              courtMaterialsDropdown: courtMaterialsDropdown,
              selectedCourtMaterialId: selectedCourtMaterialId,
              setSelectedCourtMaterialId: setSelectedCourtMaterialId,
              lightsDropdown: lightsDropdown,
              selectedLightsId: selectedLightsId,
              setSelectedLightsId: setSelectedLightsId,
              overlayInstructorAvailability: overlayInstructorAvailability,
              setOverlayInstructorAvailability: setOverlayInstructorAvailability,
              reserveStatus: reserveStatus,
              setReserveStatus: setReserveStatus,
              onFilterResetPress: onFilterResetPress,
              onFilterPress: onFilterPress,
              isListView: isListView
            }
          })
        }}>
          <FiltersSvg style={{}} />
          <Text style={styles.filterTxt}>
            {moment(selectedDate).format('MMM DD')}
            {moment(selectedDate).isSame(currentDate, 'day') && ' (Today)'}
          </Text>
        </RectButton>

        <View style={styles.dayNav}>
          <Pressable onPress={() => actionsDayHandler(-1)}>
            <ChevronRightSvg style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
          <Pressable onPress={() => actionsDayHandler(1)}>
            <ChevronRightSvg />
          </Pressable>
        </View>

        <HeaderRight
          style={{ width: 150, justifyContent: 'flex-end' }}
          onPress={() => setIsListView(!isListView)}
          title={t(isListView ? 'calendar_view' : 'list_view')}
          icon={isListView ? <ProgramCalendarSvg color={myColors.primary} /> : <ListViewSvg />}
        />
      </View>

      {/* Calendar or spinner */}
      {!isLoading ? (
        isWorkHours ? (
          <>
          <CalendarGuideBar isAdmin={isAdmin} />
          <BookingCalendar
            isLoading={isLoadingCalendarReservation}
            refetch={refetchData}
            sports={sports}
            clubDetail={clubInfo}
            clubCourts={clubCourts}
            selectedDate={selectedDate ?? ''}
            bookingsData={allReservation}
            schedulings={calendarSchedulings}
            programs={calendarPrograms}
            tournamentGames={calendarTournamentGames}
            timeFormat={clubInfo?.timeFormat!}
            overlayInstructorAvailability={overlayInstructorAvailability}
            reserveStatus={reserveStatus}
            setDetail={item => {
              setIsResDetail(true);
              setSelectedRes(item);
            }}
            onProgramPress={item => {
              setIsProgramDetail(true);
              setSelectedProgram(item);
            }}
          />
          </>
        ) : (
          <View style={styles.noHours}>
            <Text>{t('no_work_hours')}</Text>
          </View>
        )
      ) : (
        <Spinner color={myColors.primary} />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  filterContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
    height: normalize(56),
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    borderBottomColor: myColors.neutral90,
  },
  filterBtn: {
    height: '100%',
    gap: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(10),
  },
  filterTxt: {
    textAlign: 'center',
    fontFamily: font[600],
    color: myColors.neutral,
    marginStart: normalize(8),
    textAlignVertical: 'center',
  },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  noHours: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default HomeCalendarView;
