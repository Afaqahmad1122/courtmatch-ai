import moment from 'moment';
import compStyles from './style';
import ImageWrapper from './ImageWrapper';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import React, { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { lightTheme } from '../constants/theme';
import {
  checkImageUri,
  formatFullName,
  getReservationStatusDisplay,
  timeDifferenceWithMoment,
} from '../utils/functions';
import { StyleSheet, Text, View } from 'react-native';
import { reservationChargeTotal } from '../screens/home/reservationEditHelpers';
import {
  BillSvg,
  CourtSvg,
  EyeOnSvg,
  MoreSvg,
  NoPlayerSvg,
  ProfilePlaceholderSvg,
  TimerErrorSvg,
  TimerSvg,
  TimerWarningSvg,
  WhistleSvg,
} from '../assets/icons';
import { useGlobalStyles, useLanguageStyles } from '../constants/golobalStyle';
import { calendarAssetsHandler } from '../constants/data';
import { useAppSelector } from '../redux/hooks';
import { useFacilityPermission } from '../utils/useFacilityPermission';
import { useClubInstructors } from '../hooks/useClubInstructors';
import { BorderlessButton, Pressable } from 'react-native-gesture-handler';
import FastImage from '@d11/react-native-fast-image';

interface Props {
  item: any;
  setDetail?: any;
  refetch?: () => void;
}

/**
 * Card for lesson reservations (instructor "Schedulings → Lessons" tab and the
 * admin "Lessons" tab). Player avatars come from item.users; the instructor is
 * resolved against the club roster and rendered separately below them.
 */
const LessonCard: React.FC<Props> = ({ item, setDetail, refetch }) => {
  const hasLessonEnded = moment(item.endTime).isBefore(moment());
  const { label, bgColor, textColor } = getReservationStatusDisplay(item.status, hasLessonEnded);
  const navigation = useNavigation();
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { canManageReservation } = useFacilityPermission();
  const clubInstructors = useClubInstructors(clubInfo?.id);

  const graceTime = clubInfo?.gracePeriod ?? 15;
  const diff = moment(item.startTime).diff(moment(), 'hours');
  const diffMin = moment(item.startTime).diff(moment(), 'minutes');
  const checkinLeadTime = clubInfo?.checkinLeadTime ?? 10;

  const [timeLeft, setTimeLeft] = useState(
    timeDifferenceWithMoment(item.startTime, graceTime),
  );
  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft(timeDifferenceWithMoment(item.startTime, graceTime));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  function formatTimestamp(startTime: number, endTime: number) {
    const format = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';
    const sTime = moment(startTime).format(`MMM DD, ${format}`);
    const eTime = moment(endTime).format(format);
    return `${sTime} - ${eTime}`;
  }

  const showTimer =
    clubInfo?.selfCheckin &&
    diff <= 1 &&
    diff >= 0 &&
    item.status == 1 &&
    (moment(item.startTime) > moment() ||
      moment(item.startTime).add(graceTime, 'minutes') > moment());


  const instructorId =
    item.instructorMemberId ??
    item.scheduling?.memberId ??
    item.segment?.scheduling?.memberId;
  const isInstructorUser = (u: any) =>
    (instructorId != null && Number(u?.userId) === Number(instructorId)) ||
    clubInstructors.has(Number(u?.userId)) ||
    Number(u?.isCoach) === 1;
  const instructorParticipant =
    (item.users ?? []).find(
      (u: any) => Number(u.userId) !== Number(item.userId) && isInstructorUser(u),
    ) ?? (item.users ?? []).find(isInstructorUser);
  const coach =
    clubInstructors.get(Number(instructorParticipant?.userId ?? instructorId)) ??
    item.scheduling?.member ??
    item.segment?.scheduling?.member ??
    instructorParticipant;
  const coachName = formatFullName({
    firstName: coach?.firstName,
    lastName: coach?.lastName,
    name: coach?.name,
  });
  const bookedByName = formatFullName({
    firstName: item.user?.firstName,
    lastName: item.user?.lastName,
    name: item.user?.name,
  });
  const players = (item.users ?? []).filter(
    (u: any) =>
      Number(u.userId) !== Number(instructorParticipant?.userId) &&
      Number(u.userId) !== Number(item.userId),
  );
  const price = reservationChargeTotal(item.payments);
  const sportIconRaw = calendarAssetsHandler(item.resource?.sportId).icon;
  const sportIcon = sportIconRaw
    ? React.cloneElement(sportIconRaw, { width: normalize(20), height: normalize(20) })
    : null;

  const openDetail = () =>
    (navigation.navigate as any)('ReserveInfo', { id: item.id, refetch });

  return (
    <Pressable onPress={openDetail}>
      <View
        style={[
          compStyles.card,
          {
            backgroundColor: colors.background,
            marginHorizontal: 0,
            marginBottom: 0,
            borderRadius: 0,
            elevation: 0,
            shadowOpacity: 0,
            borderBottomWidth: normalize(1),
            borderBottomColor: myColors.neutral90,
          },
        ]}>
        {/* date/time + view + more */}
        <View style={globalStyles.rowBetween}>
          <Text style={styles.dateTime}>
            {formatTimestamp(item.startTime, item.endTime)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(16) }}>
            <BorderlessButton hitSlop={{ horizontal: 10, vertical: 10 }} onPress={openDetail}>
              <EyeOnSvg />
            </BorderlessButton>
            <BorderlessButton
              hitSlop={{ horizontal: 10, vertical: 10 }}
              onPress={() =>
                setDetail?.({
                  item,
                  colors: { bgColor, textColor },
                  canEdit: item.userId == userInfo?.userId || canManageReservation,
                  isLesson: true,
                  coach: coachName
                    ? { name: coachName, profileImage: coach?.profileImage }
                    : undefined,
                })
              }>
              <MoreSvg />
            </BorderlessButton>
          </View>
        </View>

        {/* status + timer */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: normalize(8) }}>
          <Text
            style={[
              compStyles.status,
              { color: textColor, alignSelf: 'flex-start', backgroundColor: bgColor },
            ]}>
            {t(`${label}`)}
          </Text>
          {showTimer ? (
            <View
              style={{
                backgroundColor:
                  moment(item.startTime) < moment()
                    ? myColors.error95
                    : diffMin < checkinLeadTime
                      ? myColors.lightGreen
                      : myColors.warning,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 8,
                borderRadius: normalize(4),
              }}>
              {moment(item.startTime) < moment() ? (
                <TimerErrorSvg />
              ) : diffMin < checkinLeadTime ? (
                <TimerSvg />
              ) : (
                <TimerWarningSvg />
              )}
              <Text
                style={[
                  compStyles.status,
                  {
                    color:
                      moment(item.startTime) < moment()
                        ? myColors.error
                        : diffMin < checkinLeadTime
                          ? myColors.darkGreen
                          : myColors.warningDark,
                    alignSelf: 'flex-start',
                  },
                ]}>
                {timeLeft}
              </Text>
            </View>
          ) : null}
        </View>

        {/* court */}
        <View
          style={[
            compStyles.row,
            { flexDirection: langStyle.flexDirection, marginTop: normalize(12) },
          ]}>
          <CourtSvg />
          <Text numberOfLines={1} style={[styles.rowText, { flex: 0 }]}>
            {item.resource?.name}
          </Text>
        </View>

        {/* price */}
        <View style={[compStyles.row, { flexDirection: langStyle.flexDirection, marginTop: normalize(12) }]}>
          <BillSvg />
          <Text style={[styles.rowText, { flex: 0 }]}>
            {price != undefined ? `$${price}` : t('free')}
          </Text>
        </View>

        {/* booked by */}
        {bookedByName ? (
          <View style={[globalStyles.rowBetween, { marginTop: normalize(12) }]}>
            <View style={[compStyles.row, { flexDirection: langStyle.flexDirection }]}>
              <View style={styles.personAvatar}>
                {checkImageUri(item.user?.profileImage) ? (
                  <FastImage source={{ uri: item.user?.profileImage }} style={styles.personImg} />
                ) : (
                  <ProfilePlaceholderSvg />
                )}
              </View>
              <Text style={[styles.rowText, { flex: 0 }]}>{bookedByName}</Text>
            </View>
            <Text style={styles.rowText}>
              <Text style={{ color: myColors.neutral70 }}>ID: </Text>
              {item.id}
            </Text>
          </View>
        ) : null}

        {/* instructor */}
        {coachName ? (
          <View
            style={[
              globalStyles.rowBetween,
              { marginTop: normalize(12) },
            ]}>
            <View style={[compStyles.row, { flexDirection: langStyle.flexDirection }]}>
              <View style={styles.instructorAvatarWrap}>
                <View style={styles.personAvatar}>
                  {checkImageUri(coach?.profileImage) ? (
                    <FastImage source={{ uri: coach?.profileImage }} style={styles.personImg} />
                  ) : (
                    <ProfilePlaceholderSvg />
                  )}
                </View>
                <View style={styles.whistleBadge}>
                  <WhistleSvg />
                </View>
              </View>
              <Text style={[styles.rowText, { flex: 0 }]}>{coachName}</Text>
            </View>
            {players.length === 0 ? (
              <View style={styles.sportIcon}>{sportIcon}</View>
            ) : null}
          </View>
        ) : null}

        {/* players */}
        {players.length > 0 ? (
          <View
            style={[
              globalStyles.rowBetween,
              { marginTop: normalize(12), minHeight: normalize(32) },
            ]}>
            <ImageWrapper
              userItems={players}
              isMore={true}
              size={normalize(32)}
              borderWidth={normalize(3)}
              overlap={-normalize(6)}
            />
            <View style={styles.sportIcon}>{sportIcon}</View>
          </View>
        ) : !coachName ? (
          <View
            style={[
              globalStyles.rowBetween,
              { marginTop: normalize(12), minHeight: normalize(32) },
            ]}>
            {!bookedByName ? (
              <View style={[compStyles.row, { flexDirection: langStyle.flexDirection }]}>
                <View style={styles.noPlayerContainer}>
                  <NoPlayerSvg />
                </View>
                <Text style={[styles.rowText, { flex: 0, fontFamily: font[400] }]}>
                  {t('no_player')}
                </Text>
              </View>
            ) : (
              <View />
            )}
            <View style={styles.sportIcon}>{sportIcon}</View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
};

export default LessonCard;

const styles = StyleSheet.create({
  dateTime: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  rowText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  personAvatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    overflow: 'hidden',
    backgroundColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personImg: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
  },
  instructorAvatarWrap: {
    width: normalize(32),
    height: normalize(32),
  },
  whistleBadge: {
    position: 'absolute',
    bottom: -normalize(2),
    right: -normalize(2),
    width: normalize(16),
    height: normalize(16),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
    borderWidth: 1.2,
    borderColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sportIcon: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPlayerContainer: {
    borderRadius: 90,
    width: normalize(40),
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
});
