import compStyles from './style';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {RentalsType} from '../constants/data';
import {normalize} from '../utils/responsive';
import {useAppSelector} from '../redux/hooks';
import React, {useEffect, useState} from 'react';
import {lightTheme} from '../constants/theme';
import {MoreSvg, TimerSvg} from '../assets/icons';
import {getStatusColors} from '../utils/functions';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import ProfilePlaceholder from './ProfilePlaceholder';
import {GetReservationRentalsType} from '../services/V1/response';
import {useGlobalStyles, useLanguageStyles} from '../constants/golobalStyle';
import {useFacilityPermission} from '../utils/useFacilityPermission';
import {checkInRentalAction, checkOutRentalAction} from '../services/V1/actions';
import moment from 'moment';
import {t} from 'i18next';
import {reservationChargeTotal} from '../screens/home/reservationEditHelpers';

interface Props {
  item: GetReservationRentalsType['data'][0];
  setDetailRental: (v: any) => void;
  refetch?: () => void;
  userInfo?: (userId: number) => any;
}

const getDisplayName = (u: any) =>
  `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() ||
  u?.username ||
  (u?.id || u?.userId ? `User #${u?.id ?? u?.userId}` : '');

// Rental-item lifecycle, layered on top of the generic reservation `status`.
// Only populated when the resource has a pickup/check-in workflow configured.
const RentalStatus = {
  Reserved: 1,
  Confirmed: 2,
  ItemInUse: 3,
  ItemReturned: 4,
  Overdue: 5,
  PickupReady: 6,
  Expired: 7,
};

const getRentalStatusColors = (status?: number) => {
  switch (status) {
    case RentalStatus.PickupReady:
      return {
        label: 'pickupReady',
        bgColor: myColors.success95,
        textColor: myColors.success30,
      };
    case RentalStatus.Expired:
      return {
        label: 'expired',
        bgColor: myColors.neutral95,
        textColor: myColors.neutral60,
      };
    case RentalStatus.ItemInUse:
      return {
        label: 'itemInUse',
        bgColor: myColors.checkedinLight,
        textColor: myColors.checkedinDark,
      };
    case RentalStatus.Overdue:
      return {
        label: 'overdue',
        bgColor: myColors.error95,
        textColor: myColors.error40,
      };
    case RentalStatus.ItemReturned:
      return {
        label: 'checkedOut',
        bgColor: myColors.lightAliceBlue,
        textColor: myColors.darkAliceBlue,
      };
    default:
      // Reserved and Confirmed both read as "Confirmed".
      return {
        label: 'confirmed',
        bgColor: myColors.lightAliceBlue,
        textColor: myColors.darkAliceBlue,
      };
  }
};

const RentalCard: React.FC<Props> = ({item, setDetailRental, refetch, userInfo}) => {
  const colors = lightTheme.colors;
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const {canManageReservation} = useFacilityPermission();

  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const timeFormat = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';

  
  const bookedByUser = userInfo?.((item as any)?.users?.[0]?.userId);
  const bookedByName =
    canManageReservation && bookedByUser ? getDisplayName(bookedByUser) : '';

  // Time Slot = the rental's actual start-end window.
  const timeSlotText =
    item?.startTime && item?.endTime
      ? `${moment(item.startTime).format(`MMM DD, ${timeFormat}`)} - ${moment(
          item.endTime,
        ).format(timeFormat)}`
      : '-';

 
  const dateReservedText = item?.createdAt
    ? moment(item.createdAt).format(`MMM DD, ${timeFormat}`)
    : '-';

  // Court = the court this rental is attached to, if any (nested under
  // parentReservation when the rental was added alongside a court booking).
  // Standalone equipment rentals have no parentReservation.
  const courtText = item?.parentReservation?.resource?.name ?? '-';

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    // Update the countdown every second
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    // Clear the interval on component unmount
    return () => clearInterval(timer);
  }, []);

  // Helper function to calculate time left in milliseconds
  function calculateTimeLeft() {
    const now = Math.floor(Date.now() / 1000); // Get current time in seconds (Unix format)
    const timeRemaining = moment(item?.endTime).unix() - now;

    if (timeRemaining <= 0) return 0; // Timer expired

    return timeRemaining;
  }

  // The rental period hasn't begun yet (booked for a future date) — a
  // countdown toward endTime makes no sense until startTime has passed.
  const hasStarted = moment(item?.startTime).unix() <= Math.floor(Date.now() / 1000);

  const fetchedRentalStatus = item?.displayRentalStatus ?? item?.rentalStatus;
  const isRentalItem = fetchedRentalStatus != null;

  // fetchedRentalStatus is only as fresh as the last fetch; re-derive it against
  // now so Overdue/Expired transitions happen live instead of waiting on a refetch.
  // `timeLeft` already ticks every second, which is what re-renders this.
  const displayRentalStatus = (() => {
    if (fetchedRentalStatus === RentalStatus.ItemInUse) {
      if (item?.endTime && Date.now() > moment(item.endTime).valueOf()) {
        return RentalStatus.Overdue;
      }
      return fetchedRentalStatus;
    }
    if (fetchedRentalStatus === RentalStatus.PickupReady) {
      if (
        item?.pickupDeadline &&
        Date.now() > moment(item.pickupDeadline).valueOf()
      ) {
        return RentalStatus.Expired;
      }
      return fetchedRentalStatus;
    }
    return fetchedRentalStatus;
  })();

  const {label, bgColor, textColor} =
    isRentalItem && item.status === 1
      ? getRentalStatusColors(displayRentalStatus)
      : getStatusColors(item.status);

  // Convert a duration in seconds into "Xd Xh Xm Xs"
  const formatDuration = (totalSeconds: number) => {
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return `${days > 0 ? `${days}d ` : ''}${hours}h ${String(minutes).padStart(
      2,
      '0',
    )}m ${String(seconds).padStart(2, '0')}s`;
  };

  const formatTimeLeft = () => formatDuration(timeLeft);

  // Seconds remaining until the rental period starts; recomputed on every
  // render, which the 1s timeLeft interval already triggers.
  const secondsToStart = Math.max(
    moment(item?.startTime).unix() - Math.floor(Date.now() / 1000),
    0,
  );

  const pickupSecondsLeft = item?.pickupDeadline
    ? Math.max(
        moment(item.pickupDeadline).unix() - Math.floor(Date.now() / 1000),
        0,
      )
    : 0;

  const overdueSeconds = item?.endTime
    ? Math.max(
        Math.floor(Date.now() / 1000) - moment(item.endTime).unix(),
        0,
      )
    : 0;

  // Same countdown data as before, reformatted into the "Time Left" row's
  // plain value text instead of a colored chip. Matches web's
  // ReservationRentalTableRow: Confirmed/Reserved rental items still get the
  // "to start" countdown - only PickupReady/Overdue/Expired are special-cased.
  const timeLeftValue = (() => {
    if (item?.status === 1 && isRentalItem && displayRentalStatus === RentalStatus.PickupReady) {
      return {text: `${formatDuration(pickupSecondsLeft)} to pick up`, color: myColors.success30, bg: myColors.success95};
    }
    if (item?.status === 1 && isRentalItem && displayRentalStatus === RentalStatus.Overdue) {
      return {text: `${formatDuration(overdueSeconds)} overdue`, color: myColors.error40, bg: myColors.error95};
    }
    if (item?.status === 1 && isRentalItem && displayRentalStatus === RentalStatus.Expired) {
      return {text: t('expired'), color: myColors.neutral60, bg: myColors.neutral95};
    }
    if (item?.status > 0 && hasStarted) {
      const positive = Math.floor(timeLeft / 3600) > 0;
      return {
        text: timeLeft > 0 ? `${formatTimeLeft()} left` : "Time's up!",
        color: positive ? myColors.success30 : myColors.error40,
        bg: positive ? myColors.success95 : myColors.error95,
      };
    }
    if (item?.status > 0) {
      return {text: `${formatDuration(secondsToStart)} to start`, color: myColors.primary, bg: myColors.primary99};
    }
    return null;
  })();

  // Plain text for the "Price" row. Preserves the existing "not paid"
  // detection, just rendered as a value instead of a colored chip.
  const isNotPaid =
    item.payments?.[0]?.type == 0 &&
    item?.payments?.[0]?.paid == 0 &&
    item.status > 0 &&
    item.payments?.[0]?.amount > 0;

  const isPastRental =
    item?.status === -1 || moment(item?.endTime).valueOf() < Date.now();
  const showMoreButton = item?.status === 1 && !isPastRental;

  const onCheckIn = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      await checkInRentalAction({clubId: clubInfo?.id, id: item.id});
      refetch?.();
    } finally {
      setActionLoading(false);
    }
  };

  const onCheckOut = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      await checkOutRentalAction({clubId: clubInfo?.id, id: item.id});
      refetch?.();
    } finally {
      setActionLoading(false);
    }
  };

  // Whether the Status pill acts as a Check In / Check Out button rather
  // than a plain informational chip.
  const canAct =
    item?.status === 1 &&
    canManageReservation &&
    isRentalItem &&
    (displayRentalStatus === RentalStatus.PickupReady ||
      displayRentalStatus === RentalStatus.ItemInUse ||
      displayRentalStatus === RentalStatus.Overdue);

  const statusPillBg = canAct ? myColors.primary : bgColor;
  const statusPillTextColor = canAct ? myColors.white : textColor;
  const statusPillLabel = canAct
    ? displayRentalStatus === RentalStatus.PickupReady
      ? t('checkin')
      : t('checkout')
    : t(label);
  const onStatusPillPress =
    displayRentalStatus === RentalStatus.PickupReady ? onCheckIn : onCheckOut;

  return (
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
      {bookedByName ? (
        <View style={[styles.header, {flexDirection: langStyle.flexDirection}]}>
          <View
            style={[
              compStyles.row,
              {flexDirection: langStyle.flexDirection, flex: 1},
            ]}>
            {bookedByUser?.profileImage ? (
              <FastImage
                style={styles.avatar}
                source={{uri: bookedByUser.profileImage}}
              />
            ) : (
              <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
            )}
            <Text style={styles.headerName} numberOfLines={1}>
              {bookedByName}
            </Text>
          </View>

          {showMoreButton ? (
            <Pressable
              onPress={() => {
                setDetailRental({
                  item: item,
                  colors: {bgColor, textColor},
                });
              }}>
              <MoreSvg />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={[styles.header, {flexDirection: langStyle.flexDirection}]}>
          <View
            style={[
              compStyles.row,
              {flexDirection: langStyle.flexDirection, flex: 1},
            ]}>
            {RentalsType[item.resource.typeId - 1].icon}
            <Text style={styles.headerName} numberOfLines={1}>
              {item?.resource?.name}
            </Text>
          </View>

          {showMoreButton ? (
            <Pressable
              onPress={() => {
                setDetailRental({
                  item: item,
                  colors: {bgColor, textColor},
                });
              }}>
              <MoreSvg />
            </Pressable>
          ) : null}
        </View>
      )}

      {bookedByName ? (
        <View
          style={[
            compStyles.row,
            {flexDirection: langStyle.flexDirection, marginTop: normalize(8)},
          ]}>
          {RentalsType[item.resource.typeId - 1].icon}
          <Text style={styles.headerName} numberOfLines={1}>
            {item?.resource?.name} x{item?.count ?? 1}
          </Text>
        </View>
      ) : (
        <View style={[globalStyles.rowBetween, styles.row]}>
          <Text style={styles.label}>{t('quantity')}:</Text>
          <Text style={styles.value}>{item?.count ?? 1}</Text>
        </View>
      )}

      {courtText !== '-' ? (
        <View style={[globalStyles.rowBetween, styles.row]}>
          <Text style={styles.label}>{t('court')}:</Text>
          <Text style={styles.value}>{courtText}</Text>
        </View>
      ) : null}

      <View style={[globalStyles.rowBetween, styles.row]}>
        <Text style={styles.label}>{t('dateReserved')}:</Text>
        <Text style={styles.value}>{dateReservedText}</Text>
      </View>

      <View style={[globalStyles.rowBetween, styles.row]}>
        <Text style={styles.label}>{t('price')}:</Text>
        {isNotPaid ? (
          <Text style={[styles.valueBold, {color: myColors.error}]}>
            {t('notpaid')}
          </Text>
        ) : (
          <Text style={styles.valueBold}>
            {reservationChargeTotal(item.payments) != undefined ? '$' : ''}
            {reservationChargeTotal(item.payments) ?? 0}
          </Text>
        )}
      </View>

      <View style={[globalStyles.rowBetween, styles.row]}>
        <Text style={styles.label}>{t('timeSlot')}:</Text>
        <Text style={styles.value}>{timeSlotText}</Text>
      </View>

      <View style={[globalStyles.rowBetween, styles.row]}>
        <Text style={styles.label}>{t('timeLeft')}:</Text>
        {timeLeftValue ? (
          <View style={[styles.pill, {backgroundColor: timeLeftValue.bg}]}>
            <TimerSvg width={normalize(14)} height={normalize(18)} color={timeLeftValue.color} />
            <Text style={[styles.value, {color: timeLeftValue.color}]}>
              {timeLeftValue.text}
            </Text>
          </View>
        ) : (
          <Text style={styles.value} />
        )}
      </View>

      <View style={[globalStyles.rowBetween, styles.row]}>
        <Text style={styles.label}>{t('status')}:</Text>
        <Pressable
          disabled={!canAct || actionLoading}
          onPress={onStatusPillPress}
          style={[
            styles.pill,
            styles.statusPill,
            {backgroundColor: statusPillBg, opacity: actionLoading ? 0.6 : 1},
          ]}>
          <Text style={{color: statusPillTextColor, fontSize: normalize(14)}}>
            {statusPillLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

export default RentalCard;

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.primary99,
    borderRadius: normalize(4),
    padding: normalize(8),
  },
  headerName: {
    flexShrink: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    height: normalize(32),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
  },
  statusPill: {
    gap: normalize(8),
    height: normalize(36),
    paddingHorizontal: normalize(12),
  },
  row: {
    marginTop: normalize(8),
  },
  label: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  value: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  valueBold: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
});
