import moment from 'moment';
import compStyles from './style';
import ImageWrapper from './ImageWrapper';
import InitialsAvatar from './InitialsAvatar';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { RentalsData, calendarAssetsHandler } from '../constants/data';
import Scanner from '../assets/icons/svg/Scanner';
import { SheetManager } from 'react-native-actions-sheet';
import React, { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import {
  //getDistance,
  getReservationStatusDisplay,
  checkImageUri,
  timeDifferenceWithMoment,
} from '../utils/functions';
import FastImage from '@d11/react-native-fast-image';
import { GetReservationResType } from '../services/V1/response';
import {
  ActivityIndicator,

  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BillSvg,
  ChevronRightSvg,
  ClockLinearSvg,
  CourtSvg,
  EyeOnSvg,
  MoreSvg,
  NoPlayerSvg,
  TimerErrorSvg,
  TimerSvg,
  TimerWarningSvg,
} from '../assets/icons';
import { useGlobalStyles, useLanguageStyles } from '../constants/golobalStyle';
import { useAppSelector } from '../redux/hooks';
import GetLocation from 'react-native-get-location';
import {
  updatePaymentAction,
  updateReservationCourtAction,
} from '../services/V1/actions';
import Toast from 'react-native-toast-message';
import {
  initPaymentSheet,
  isPlatformPaySupported,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import API from '../services/V1/axios';
import { useFacilityPermission } from '../utils/useFacilityPermission';
import { useIsFacilityAdmin } from '../utils/useIsFacilityAdmin';
import { BorderlessButton, Pressable } from 'react-native-gesture-handler';
import { useReservationWaiverGate } from '../hooks/useReservationWaiverGate';
import { useCheckinWindowOpen } from '../utils/checkinWindow';
import { isLocationBlocked } from '../utils/locationStatus';
import LocationRecoveryNotice from './LocationRecoveryNotice';
import { reservationChargeTotal } from '../screens/home/reservationEditHelpers';
import {
  getCheckinDistanceMiles,
  isWithinCheckinDistance as isWithinCheckinLimit,
  resolveCheckinDistanceLimit,
} from '../utils/checkinDistance';

interface Props {
  item: GetReservationResType['data'][0];
  setDetail: any;
  refetch: () => void;
}


const BookingCard: React.FC<Props> = ({ item, setDetail, refetch }) => {
  const hasReservationEnded = moment(item.endTime).isBefore(moment());
  const { label, bgColor, textColor } = getReservationStatusDisplay(item.status, hasReservationEnded);
  const navigation = useNavigation();
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, impersonate } = useAppSelector(state => state.userReducer);
  const locationStatus = useAppSelector(state => state.generalReducer.locationStatus);
  const locationBlocked = isLocationBlocked(locationStatus);
  const { canManageReservation } = useFacilityPermission();
  const isFacilityAdmin = useIsFacilityAdmin();
  const [isLoadingCheckin, setIsLoadingCheckin] = useState(false);
  const [hasCheckedIn, setHasCheckedIn] = useState(item.status === 2);
  const [isPay, setIsPay] = useState(false);
  const courtHiddenUntilCheckin =
    !!clubInfo?.hideCourtSelection &&
    clubInfo?.courtVisibilityTiming === 'at_checkin' &&
    !item?.checkinDate &&
    !hasCheckedIn;
  const courtName = courtHiddenUntilCheckin
    ? t('assigned_at_checkin')
    : item.resource?.name || t('court_not_assigned');
  const courtRules = item.resource?.description || '';

  useEffect(() => {
    setHasCheckedIn(item.status === 2);
  }, [item.id, item.status]);

  useEffect(() => {
    (async function () { })();
  }, [isPlatformPaySupported]);

  const fetchPaymentSheetParams = async () => {
    const response = await API.post(
      `/payment/stripe/payment-sheet`,
      {
        amount: item.payments?.[0]?.amount * 100,
        currency: 'usd',
      },
      {
        'Content-Type': 'application/json',
      },
    );
    const { sessionId, paymentIntent, ephemeralKey, customer } =
      await response?.data;

    return {
      sessionId,
      paymentIntent,
      ephemeralKey,
      customer,
    };
  };

  const setup = async (customer, ephemeralKey, paymentIntent) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      customerId: customer,
      returnURL: 'courtmatch://payment',
      customerEphemeralKeySecret: ephemeralKey,
      paymentIntentClientSecret: paymentIntent,
      applePay: {
        merchantCountryCode: 'US',
      },
      // Set `allowsDelayedPaymentMethods` to true if your business can handle payment
      //methods that complete payment after a delay, like SEPA Debit and Sofort.
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: {
        name: userInfo?.firstName,
        email: userInfo?.email,
      },
    });
    if (error) {
      console.log('init', error);

      // handle error
    }
  };

  const pay = async () => {
    setIsPay(true);
    let body = {
      id: item?.payments?.[0]?.id,
      clubId: clubInfo?.id,
      app: true,
      type: 2,
      sessionId: null,
    };
    let sessionId,
      paymentIntent,
      ephemeralKey,
      customer = null;
   
    try {
      const data = await updatePaymentAction(body);
      if (data?.data) {
        paymentIntent = data?.data?.paymentIntent;
        ephemeralKey = data?.data?.ephemeralKey;
        customer = data?.data?.customer;
        sessionId = data?.data?.sessionId;
        await setup(customer, ephemeralKey, paymentIntent);
        const { error } = await presentPaymentSheet();

        if (error) {
          console.log('error', error);
          Toast.show({
            type: 'error',
            text2: error.message ?? t('payment_failed'),
          });
        } else {
          refetch();
        }
      }
    } catch (err: any) {
      console.log('payment error', err);
      const raw =
        err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      const message = Array.isArray(raw) ? raw.join(', ') : raw;
      Toast.show({
        type: 'error',
        text2: message || t('payment_failed') || 'Payment failed',
      });
    } finally {
      setIsPay(false);
    }
  };

  let diff = moment(item.startTime).diff(moment(), 'hours');
  let diffMin = moment(item.startTime).diff(moment(), 'minutes');

  let checkinLeadTime = clubInfo?.checkinLeadTime ?? 10;
  let graceTime = clubInfo?.gracePeriod ?? 15;
  let checkinDistance = clubInfo?.checkinDistance ?? 0.5;
  const lat1 = locationBlocked ? undefined : userInfo?.latitude;
  const lon1 = locationBlocked ? undefined : userInfo?.longitude;
  let lat2 = clubInfo?.address?.latitude;
  let lon2 = clubInfo?.address?.longitude;

  const distanceMiles = getCheckinDistanceMiles(lat1, lon1, lat2, lon2);
  const distance = (distanceMiles ?? 0).toFixed(2);
  //let checkinDistance = 25;

  
  const checkinWindowStart = moment(item.startTime).subtract(checkinLeadTime, 'minutes');
  const checkinWindowEnd = moment(item.startTime).add(graceTime, 'minutes');
  const isWithinCheckinGracePeriod = moment().isBetween(checkinWindowStart, checkinWindowEnd, undefined, '[]');
  const isWithinCheckinDistance =
    isFacilityAdmin ||
    isWithinCheckinLimit(
      distanceMiles,
      resolveCheckinDistanceLimit(checkinDistance),
      !!impersonate,
    );
  const isCheckinWindowOpenNow = useCheckinWindowOpen(item.startTime, checkinLeadTime);
  const canSelfCheckin =
    isCheckinWindowOpenNow &&
    (!clubInfo?.selfCheckin || (isWithinCheckinGracePeriod && isWithinCheckinDistance));
  const showLocationNotice =
    !!clubInfo?.selfCheckin &&
    !impersonate &&
    !isFacilityAdmin &&
    distanceMiles == null &&
    isCheckinWindowOpenNow &&
    isWithinCheckinGracePeriod;

  const [timeLeft, setTimeLeft] = useState(
    timeDifferenceWithMoment(item.startTime, graceTime),
  );

  useEffect(() => {
    setInterval(() => {
      setTimeLeft(timeDifferenceWithMoment(item.startTime, graceTime));
    }, 1000);
  }, []);

  const [rentalTypeIds, setRentalTypeIds] = useState<number[]>([]);

  function formatTimestamp(startTime: number, endTime: number) {
    // Matches web's ReservationTableRow: 24-hour only when explicitly set,
    // otherwise 12-hour - a missing timeFormat must not flip the whole list.
    const format = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';

    const sTime = moment(startTime).format(`MMM DD, ${format}`);
    const eTime = moment(endTime).format(format);
    return `${sTime} - ${eTime}`;
  }

  function getUniqueTypeIds() {
    const typeIds = item.supplements.map(i => i.resource.typeId);
    const uniqueTypeIds = [...new Set(typeIds)]; // Create a new Set to remove duplicates
    setRentalTypeIds(uniqueTypeIds);
  }

  useEffect(() => {
    getUniqueTypeIds();
  }, []);

  const checkinFunction = async () => {
    if (isLoadingCheckin) return;

    setIsLoadingCheckin(true);

    try {
      const payload = {
        id: item.id,
        status: 2,
        checkinDate: moment().format('YYYY-MM-DD HH:mm:ss'),
        latitude: lat1 !== '' ? lat1 : undefined,
        longitude: lon1 !== '' ? lon1 : undefined,
      };
      await updateReservationCourtAction(clubInfo?.id, payload as any);

      setHasCheckedIn(true);
      refetch();

      const startTimeLabel = moment(item.startTime).format('MMM D, h:mm A');
      const endTimeLabel = moment(item.endTime).format('h:mm A');
      const participants = (item.users?.length ? item.users : [{ userId: userInfo?.userId, firstName: userInfo?.firstName, profileImage: userInfo?.profileImage }])
        .map(u => ({
          id: `player-${u.userId}`,
          firstName: u.firstName ?? '',
          profileImage: u.profileImage ?? undefined,
        }));

      (navigation as any).navigate('ReservationCheckinSuccess', {
        participants,
        summary: {
          startTimeLabel,
          endTimeLabel,
          price: item.payments?.[0]?.amount,
          courtName,
          courtRules,
        },
      });
    } catch (err: any) {
      const raw =
        err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      const message = Array.isArray(raw) ? raw.join(', ') : raw;
      Toast.show({
        type: 'error',
        text2:
          message === 'WAIVER_REQUIRED'
            ? 'Please sign the club waiver to check in.'
            : message ||
              t('error_occurred') ||
              'Unable to check in. Please try again.',
      });
    } finally {
      setIsLoadingCheckin(false);
    }
  };

  const otherPlayersCount = (item.users ?? []).filter(u => u?.userId !== userInfo?.userId).length;
  const hasOtherParticipants = otherPlayersCount > 0 || (item.guests?.length ?? 0) > 0;

  const reservationWaiverGate = useReservationWaiverGate({
    clubId: clubInfo?.id,
    reservationId: item.id,
    clubName: clubInfo?.name,
    userInfo,
    onProceed: () =>
      hasOtherParticipants
        ? (navigation as any).navigate('ReservationCheckin', { id: item.id })
        : checkinFunction(),
  });

  return (
    <Pressable
      onPress={() => {
        navigation.navigate('ReserveInfo', { id: item.id, refetch: refetch });
      }}>
      <View
        style={[
          compStyles.card,
          {
            backgroundColor: '#FFFFFF',
            paddingVertical: normalize(14),
            paddingHorizontal: normalize(14),
            marginHorizontal: normalize(16),
            marginBottom: normalize(12),
            borderRadius: normalize(4),
            alignItems: 'flex-start',
            alignSelf: 'stretch',
            gap: normalize(8),
            shadowColor: '#595959',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.1,
            shadowRadius: 20,
            elevation: 4,
          },
        ]}>
        <View style={[styles.header, { alignSelf: 'stretch' }]}>
          <View style={globalStyles.rowBetween}>
            <Text style={styles.dateTime}>
              {formatTimestamp(item.startTime, item.endTime)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(16) }}>
              <BorderlessButton
                hitSlop={{ horizontal: 10, vertical: 10 }}
                onPress={() => {
                  navigation.navigate('ReserveInfo', { id: item.id, refetch: refetch });
                }}>
                <EyeOnSvg />
              </BorderlessButton>
              <BorderlessButton
                hitSlop={{ horizontal: 10, vertical: 10 }}
                onPress={() => {
                  setDetail({
                    item: item,
                    colors: { bgColor, textColor },
                    canEdit: item.userId == userInfo?.userId || canManageReservation
                  });
                }}>
                <MoreSvg />
              </BorderlessButton>
            </View>
          </View>
        </View>

        {(clubInfo?.selfCheckin &&
          diff <= 1 &&
          diff >= 0 &&
          item.status == 1 &&
          (moment(item.startTime) > moment() ||
            (moment(item.startTime) < moment() &&
              moment(item.startTime).add(graceTime, 'minutes') >
              moment()))) ? (
          <View
            style={{
              flexDirection: 'row',
              gap: 8,
              flexWrap: 'wrap',
              alignSelf: 'stretch',
            }}>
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
            {distanceMiles != null ? (
              <View
                style={{
                  backgroundColor:
                    isWithinCheckinDistance
                      ? myColors.lightGreen
                      : myColors.warning,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 8,
                }}>
                <Text
                  style={[
                    compStyles.status,
                    {
                      color:
                        isWithinCheckinDistance
                          ? myColors.darkGreen
                          : myColors.warningDark,
                      alignSelf: 'flex-start',
                    },
                  ]}>
                  {`${distance} mi`}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View
          style={[globalStyles.rowBetween, { alignSelf: 'stretch' }]}>
          <View
            style={[
              compStyles.row,
              { flexDirection: langStyle.flexDirection },
            ]}>
            <CourtSvg />
            <Text
              numberOfLines={1}
              style={[compStyles.text, { fontFamily: font[400], flex: 0, flexShrink: 1 }]}>
              {courtName}
            </Text>
            {!canManageReservation && !!courtRules && (
              <BorderlessButton
                hitSlop={{ horizontal: 8, vertical: 8 }}
                onPress={() => {
                  SheetManager.show('court-rules-sheet', {
                    payload: { courtName, rules: courtRules },
                  });
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(4) }}>
                  <View style={styles.infoCircle}>
                    <Text style={styles.infoI}>i</Text>
                  </View>
                  <Text style={styles.rulesTxt}>{t('rules')}</Text>
                </View>
              </BorderlessButton>
            )}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
            <Text
              style={[
                compStyles.status,
                {
                  color: textColor,
                  alignSelf: 'flex-start',
                  backgroundColor: bgColor,
                },
              ]}>
              {t(`${label}`)}
            </Text>

            {item.status === -1 && canManageReservation ? (
              <BorderlessButton
                hitSlop={{ horizontal: 8, vertical: 8 }}
                onPress={() => {
                  (navigation.navigate as any)('ReservationRefundTracking', {
                    reservationId: item.id,
                  });
                }}>
                <View style={styles.refundsPill}>
                  <ClockLinearSvg width={normalize(14)} height={normalize(14)} color={myColors.warningDark} />
                  <Text style={styles.refundsPillTxt}>{t('refunds') || 'Refunds'}</Text>
                  <ChevronRightSvg width={normalize(14)} height={normalize(14)} color={myColors.warningDark} />
                </View>
              </BorderlessButton>
            ) : null}
          </View>
        </View>

        {item.payments?.[0] ? (
          <View
            style={[globalStyles.rowBetween, { alignSelf: 'stretch' }]}>
            <View
              style={[
                compStyles.row,
                { flexDirection: langStyle.flexDirection },
              ]}>
              <BillSvg />
              <Text style={[compStyles.text, { fontFamily: font[400] }]}>
                {reservationChargeTotal(item.payments) != undefined
                  ? `$${reservationChargeTotal(item.payments)}`
                  : ''}
              </Text>
            </View>

            {item.payments[0].type == 0 &&
              item.payments[0].paid == 0 &&
              item.status > 0 &&
              item.payments[0].amount > 0 ? (
              <Text
                style={[
                  compStyles.status,
                  { color: myColors.error, backgroundColor: myColors.error95 },
                ]}>
                {t('notpaid')}
              </Text>
            ) : item.payments[0].paid == 1 && item.payments[0].type == 3 ? (
              <Text
                style={[
                  compStyles.status,
                  {
                    color: myColors.checkedinDark,
                    backgroundColor: myColors.checkedinLight,
                  },
                ]}>
                {t('membership')}
              </Text>
            ) : item.payments[0].paid == 1 ? (
              <Text
                style={[
                  compStyles.status,
                  {
                    color: myColors.darkGreen,
                    backgroundColor: myColors.lightGreen,
                  },
                ]}>
                {t('paid')}
              </Text>
            ) : null}
          </View>
        ) : null}

        {item.user ? (
          <View
            style={[globalStyles.rowBetween, { alignSelf: 'stretch' }]}>
            <View
              style={[
                compStyles.row,
                { flexDirection: langStyle.flexDirection },
              ]}>
              {checkImageUri(item.user.profileImage ?? undefined) ? (
                <FastImage
                  style={styles.ownerImage}
                  source={{ uri: item.user.profileImage ?? undefined }}
                />
              ) : (
                <InitialsAvatar
                  userId={item.user.id ?? item.userId}
                  firstName={item.user.firstName}
                  lastName={item.user.lastName}
                  size={normalize(32)}
                />
              )}
              <Text
                numberOfLines={1}
                style={[compStyles.text, { fontFamily: font[400] }]}>
                {item.user.firstName} {item.user.lastName ?? ''}
              </Text>
            </View>
            <Text style={[compStyles.text, { flex: 0, textAlign: 'right' }]}>
              ID: {item.id}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            globalStyles.rowBetween,
            { alignSelf: 'stretch' },
          ]}>
          {item.users?.length > 0 ? (
            <ImageWrapper
              userItems={item.users}
              isMore={true}
              size={normalize(32) + normalize(3) * 2}
              borderWidth={normalize(3)}
              overlap={-normalize(6)}
            />
          ) : (
            <View
              style={[
                compStyles.row,
                { flexDirection: langStyle.flexDirection },
              ]}>
              <View style={styles.noPlayerContainer}>
                <NoPlayerSvg />
              </View>
              <Text style={[compStyles.text, { fontFamily: font[400] }]}>
                {t('no_player')}
              </Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(6) }}>
            {calendarAssetsHandler(item.resource?.sportId).icon}
            {rentalTypeIds.map(i => {
              return (
                <View key={i} style={{}}>
                  {RentalsData[i - 2].icon}
                </View>
              );
            })}
          </View>
        </View>
        {item.status == 1 && !hasCheckedIn && !hasReservationEnded ? (
          <View style={{ alignSelf: 'stretch' }}>
            {showLocationNotice ? <LocationRecoveryNotice status={locationStatus} /> : null}
            <Pressable
              disabled={isLoadingCheckin || reservationWaiverGate.isBusy || !canSelfCheckin}
              onPress={reservationWaiverGate.gate}
              style={{
                height: 48,
                paddingVertical: 8,
                paddingHorizontal: 16,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                flexDirection: 'row',
                gap: 8,
                alignSelf: 'stretch',
                backgroundColor: canSelfCheckin ? '#fff' : myColors.neutral95,
                borderWidth: canSelfCheckin ? 1 : 0,
                borderColor: myColors.primary,
              }}>
              {isLoadingCheckin || reservationWaiverGate.isBusy ? (
                <ActivityIndicator color={canSelfCheckin ? myColors.primary : myColors.neutral70} />
              ) : (
                <Scanner
                  width={normalize(20)}
                  height={normalize(20)}
                  color={canSelfCheckin ? myColors.primary : myColors.neutral70}
                />
              )}
              <Text
                style={{
                  color: canSelfCheckin ? myColors.primary : myColors.neutral70,
                  fontSize: 14,
                  fontFamily: font[700],
                }}>
                {t('checkin')}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {item.payments?.[0]?.type == 0 &&
          item?.payments?.[0]?.paid == 0 &&
          item.status > 0 &&
          item.payments?.[0]?.amount > 0 ? (
          <View style={{ alignSelf: 'stretch' }}>
            <Pressable
              onPress={() => pay()}
              style={{
                backgroundColor: '#fff',
                height: 48,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                flexDirection: 'row',
                gap: 4,
                borderColor: myColors.primary,
                borderWidth: 1,
              }}>
              {isPay ? <ActivityIndicator /> : null}
              <Text
                style={{
                  color: myColors.primary,
                  fontSize: 14,
                  fontFamily: font[700],
                }}>
                {t('pay')}{' '}
                {item?.payments?.[0]?.paid == 0
                  ? '($' + item?.payments?.[0]?.amount + ')'
                  : ''}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {reservationWaiverGate.WaiverModal}
      </View>
    </Pressable>
  );
};

export default BookingCard;

const styles = StyleSheet.create({
  header: {
    gap: normalize(2),
  },
  refundsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.warning,
  },
  refundsPillTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.warningDark,
  },
  dateTime: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  ownerImage: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
  },
  noPlayerContainer: {
    borderRadius: 90,
    width: normalize(40),
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  rulesTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  infoCircle: {
    width: normalize(16),
    height: normalize(16),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoI: {
    fontFamily: font[700],
    fontSize: normalize(10),
    color: myColors.primary,
  },
});
