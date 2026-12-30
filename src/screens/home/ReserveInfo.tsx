import {
  ActivityIndicator,
  BackHandler,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { SheetManager } from 'react-native-actions-sheet';
import Scanner from '../../assets/icons/svg/Scanner';
import { useAppSelector } from '../../redux/hooks';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import MyHeader from '../../components/MyHeader';
import { Pressable, ScrollView } from 'react-native-gesture-handler';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import moment from 'moment';
import {
  BillSvg,
  CourtSvg,
  LocationSvg,
  ShareSvg,
  TimerErrorSvg,
  TimerSvg,
  TimerWarningSvg,
} from '../../assets/icons';
import compStyles from './../../components/style';
import {
  addProfileImageToData,
  formatFullName,
  //getDistance,
  getReservationStatusDisplay,
  goBackHandler,
  timeDifferenceWithMoment,
} from '../../utils/functions';
import {
  getReservationInfoAction,
  updatePaymentAction,
  updateReservationCourtAction,
} from '../../services/V1/actions';
import Toast from 'react-native-toast-message';
import {
  initPaymentSheet,
  isPlatformPaySupported,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import API from '../../services/V1/axios';
import { useNavigation } from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import PersonAvatar from '../../components/PersonAvatar';
import { useReservationWaiverGate } from '../../hooks/useReservationWaiverGate';
import { isCheckinWindowOpen } from '../../utils/checkinWindow';
import { isLocationBlocked } from '../../utils/locationStatus';
import { useIsFacilityAdmin } from '../../utils/useIsFacilityAdmin';
import LocationRecoveryNotice from '../../components/LocationRecoveryNotice';
import {
  getCheckinDistanceMiles,
  isWithinCheckinDistance as isWithinCheckinLimit,
  resolveCheckinDistanceLimit,
} from '../../utils/checkinDistance';
import { useClubInstructors } from '../../hooks/useClubInstructors';

const ReserveInfo = ({ route }) => {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingCheckin, setIsLoadingCheckin] = useState(false);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, impersonate } = useAppSelector(state => state.userReducer);
  const locationStatus = useAppSelector(state => state.generalReducer.locationStatus);
  const locationBlocked = isLocationBlocked(locationStatus);
  const isFacilityAdmin = useIsFacilityAdmin();
  const [isPay, setIsPay] = useState(false);
  const id = route.params?.id;
  const refetch = route.params?.refetch;
  const navigation = useNavigation();
  const [item, setItem] = useState({});
  const clubInstructors = useClubInstructors(clubInfo?.id);
  const courtHiddenUntilCheckin =
    !!clubInfo?.hideCourtSelection &&
    clubInfo?.courtVisibilityTiming === 'at_checkin' &&
    !item?.checkinDate;
  const courtName = courtHiddenUntilCheckin
    ? t('assigned_at_checkin')
    : item?.resource?.name || t('court_not_assigned');

  const instructorId =
    item?.instructorMemberId ??
    item?.scheduling?.memberId ??
    item?.segment?.scheduling?.memberId;
  const isInstructorUser = u =>
    (instructorId != null && Number(u?.userId) === Number(instructorId)) ||
    clubInstructors.has(Number(u?.userId)) ||
    Number(u?.isCoach) === 1;
  const instructorParticipant =
    item?.users?.find(
      u => Number(u?.userId) !== Number(item?.userId) && isInstructorUser(u),
    ) ?? item?.users?.find(isInstructorUser);
  const instructor =
    clubInstructors.get(Number(instructorParticipant?.userId ?? instructorId)) ??
    item?.scheduling?.member ??
    item?.segment?.scheduling?.member ??
    instructorParticipant;
  const instructorName = formatFullName({
    firstName: instructor?.firstName,
    lastName: instructor?.lastName,
    name: instructor?.name,
  });
  const players = (item?.users ?? []).filter(
    u => Number(u?.userId) !== Number(instructorParticipant?.userId),
  );
  const bookedByName = formatFullName({
    firstName: item?.user?.firstName,
    lastName: item?.user?.lastName,
    name: item?.user?.name,
  });

  useEffect(() => {
    const backAction = () => {
      // Go back for other routes
      console.log('go back click');

      goBackHandler(navigation);
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, []);

  const hasReservationEnded = moment(item?.endTime).isBefore(moment());
  const { label, bgColor, textColor } = getReservationStatusDisplay(item?.status, hasReservationEnded);

  async function getData() {
    try {
      const reservationRes = await getReservationInfoAction(id);
      console.log(reservationRes);

      const dataWithUserInfo = [reservationRes?.[1]]?.map(item => {
        const user = item?.users?.map(user => {
          const userInfo = reservationRes?.[0]?.find(
            info => info?.id === user?.userId,
          );
          return {
            ...user,
            profileImage: userInfo ? userInfo?.profileImage : '',
            firstName: userInfo ? userInfo?.firstName : '',
            lastName: userInfo?.lastName ?? user?.lastName,
            isCoach: userInfo ? userInfo?.isCoach : user?.isCoach,
          };
        });

        const userData = reservationRes?.[0]?.find(
          info => info?.id === item?.userId,
        );

        return {
          ...item,
          users: user,
          user: userData,
        };
      });

      setItem(dataWithUserInfo[0]);
    } catch (error) {
      console.error(error);
    }
  }

  async function fetchData() {
    setIsLoading(true);
    await getData();

    setIsLoading(false);
  }

  useEffect(() => {
    fetchData();
  }, [id]);

  useEffect(() => {
    (async function () {
      console.log(await isPlatformPaySupported());
    })();
  }, [isPlatformPaySupported]);

  const fetchPaymentSheetParams = async () => {
    const response = await API.post(
      `/payment/stripe/payment-sheet`,
      {
        amount: item?.payments?.[0]?.amount * 100,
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
    try {
      let body = {
        id: item?.payments?.[0]?.id,
        sessionId: null,
        app: true,
        type: 2,
        clubId: clubInfo?.id,
      };
      let sessionId,
        paymentIntent,
        ephemeralKey,
        customer = null;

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
          navigation.goBack();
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

  let diff = moment(item?.startTime).diff(moment(), 'hours');
  let diffMin = moment(item?.startTime).diff(moment(), 'minutes');

  let checkinLeadTime = clubInfo?.checkinLeadTime ?? 10;
  let graceTime = clubInfo?.gracePeriod ?? 15;
  let checkinDistance = clubInfo?.checkinDistance ?? 0.5;
  const lat1 = locationBlocked ? undefined : userInfo?.latitude;
  const lon1 = locationBlocked ? undefined : userInfo?.longitude;
  let lat2 = clubInfo?.address?.latitude;
  let lon2 = clubInfo?.address?.longitude;
  const distanceMiles = getCheckinDistanceMiles(lat1, lon1, lat2, lon2);
  const distance = distanceMiles == null ? null : distanceMiles.toFixed(2);

  const checkinWindowStart = moment(item?.startTime).subtract(checkinLeadTime, 'minutes');
  const checkinWindowEnd = moment(item?.startTime).add(graceTime, 'minutes');
  const isWithinCheckinGracePeriod = moment().isBetween(checkinWindowStart, checkinWindowEnd, undefined, '[]');
  const isWithinCheckinDistance =
    isFacilityAdmin ||
    isWithinCheckinLimit(
      distanceMiles,
      resolveCheckinDistanceLimit(checkinDistance),
      !!impersonate,
    );
  const canSelfCheckin =
    isCheckinWindowOpen(item?.startTime, checkinLeadTime) &&
    (!clubInfo?.selfCheckin || (isWithinCheckinGracePeriod && isWithinCheckinDistance));
  const showLocationNotice =
    !!clubInfo?.selfCheckin &&
    !impersonate &&
    !isFacilityAdmin &&
    distanceMiles == null &&
    isCheckinWindowOpen(item?.startTime, checkinLeadTime) &&
    isWithinCheckinGracePeriod;

  const [timeLeft, setTimeLeft] = useState(
    timeDifferenceWithMoment(item?.startTime, graceTime),
  );

  useEffect(() => {
    const intervalId = setInterval(() => {
      setTimeLeft(timeDifferenceWithMoment(item?.startTime, graceTime));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [item?.startTime, graceTime]);

  const checkinFunction = async () => {
    if (isLoadingCheckin) return;

    setIsLoadingCheckin(true);

    try {
      const checkinDate = moment().format('YYYY-MM-DD HH:mm:ss');
      const payload = {
        id: item?.id,
        status: 2,
        checkinDate,
        latitude: lat1 !== '' ? lat1 : undefined,
        longitude: lon1 !== '' ? lon1 : undefined,
      };
      await updateReservationCourtAction(clubInfo?.id, payload as any);

      setItem(currentItem => ({
        ...currentItem,
        status: 2,
        checkinDate,
      }));
      refetch?.();
      await getData();

      const participants = (item?.users?.length ? item.users : [{ userId: userInfo?.userId, firstName: userInfo?.firstName, profileImage: userInfo?.profileImage }])
        .map(u => ({
          id: `player-${u.userId}`,
          firstName: u.firstName ?? '',
          profileImage: u.profileImage ?? undefined,
        }));

      (navigation as any).navigate('ReservationCheckinSuccess', {
        participants,
        summary: {
          startTimeLabel: moment(item?.startTime).format('MMM D, h:mm A'),
          endTimeLabel: moment(item?.endTime).format('h:mm A'),
          price: item?.payments?.[0]?.amount,
          courtName,
          courtRules: item?.resource?.description || '',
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

  const otherPlayersCount = (item?.users ?? []).filter(u => u?.userId !== userInfo?.userId).length;
  const hasOtherParticipants = otherPlayersCount > 0 || (item?.guests?.length ?? 0) > 0;

  const reservationWaiverGate = useReservationWaiverGate({
    clubId: clubInfo?.id,
    reservationId: item?.id,
    clubName: clubInfo?.name,
    userInfo,
    onProceed: () =>
      hasOtherParticipants
        ? navigation.navigate('ReservationCheckin', { id: item?.id })
        : checkinFunction(),
  });

  let format = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'hh:mm A';

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={myColors.primary} size={'large'} />
      </View>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={`${moment(item?.startTime).format(
          'YYYY, MMM DD (ddd)',
        )} - ${moment(item?.startTime).format(format)} to ${moment(
          item?.endTime,
        ).format(format)}`}
        icon="back"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ paddingTop: normalize(0), paddingHorizontal: normalize(16) }}>
        <View>
          <FastImage
            style={styles.coverImg}
            source={require('../../assets/images/reserveInfo.png')}
          />
          <Pressable
            style={styles.shareBtn}
            onPress={() => {
              SheetManager.show('share-profile-sheet', {
                payload: {
                  shareUrl: `https://courtmatch.ai/facility/reservation/?id=${item?.id}`,
                  title: t('share_reservation'),
                  copiedMessage: t('reservation_link_copied'),
                },
              });
            }}>
            <ShareSvg />
          </Pressable>
        </View>

        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            marginTop: 16,
            marginBottom: 8,
          }}>
          {clubInfo?.selfCheckin &&
            diff <= 1 &&
            diff >= 0 &&
            item?.status == 1 &&
            (moment(item?.startTime) > moment() ||
              (moment(item?.startTime) < moment() &&
                moment(item?.startTime).add(graceTime, 'minutes') > moment())) ? (
            <View
              style={{
                backgroundColor:
                  moment(item?.startTime) < moment()
                    ? myColors.error95
                    : diffMin < checkinLeadTime
                      ? myColors.lightGreen
                      : myColors.warning,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 8,
                borderRadius: 4,
              }}>
              {moment(item?.startTime) < moment() ? (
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
                      moment(item?.startTime) < moment()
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
          {clubInfo?.selfCheckin &&
            diff <= 1 &&
            diff >= 0 &&
            distance != null &&
            item?.status == 1 &&
            (moment(item?.startTime) > moment() ||
              (moment(item?.startTime) < moment() &&
                moment(item?.startTime).add(graceTime, 'minutes') > moment())) ? (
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
                borderRadius: 4,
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

        <View style={{ marginVertical: normalize(8) }}>
          <Text style={styles.clubTxt}>{`${moment(item?.startTime).format(
            'YYYY, MMM DD (ddd)',
          )} - ${moment(item?.startTime).format(format)} to ${moment(
            item?.endTime,
          ).format(format)}`}</Text>

          <View style={{ marginTop: normalize(16) }}>
            <View
              style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              {item?.user?.profileImage ? (
                <FastImage
                  style={{ width: 40, height: 40, borderRadius: 100 }}
                  source={{
                    uri: item?.user?.profileImage,
                  }}
                />
              ) : (
                <PersonAvatar
                  firstName={item?.user?.firstName ?? item?.user?.name}
                  lastName={item?.user?.lastName}
                />
              )}
              <Text style={styles.baseRowTxtPrefix}>{t('reserved_by')}</Text>
              <Text style={styles.baseRowTxt}>{item?.user?.firstName}</Text>
            </View>

            <View
              style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <LocationSvg />
              <Text style={styles.baseRowTxt}>{clubInfo?.address?.line1}</Text>
            </View>

            <View
              style={[
                styles.row,
                {
                  flexDirection: langStyle.flexDirection,
                  justifyContent: 'space-between',
                },
              ]}>
              <View
                style={{
                  flexDirection: langStyle.flexDirection,
                  alignItems: 'center',
                  gap: normalize(6),
                }}>
                <CourtSvg />
                <Text style={styles.baseRowTxt}>{courtName}</Text>
              </View>
              <Text
                style={[
                  compStyles.status,
                  { color: textColor, backgroundColor: bgColor },
                ]}>
                {t(label)}
              </Text>
            </View>
            <View
              style={[
                styles.row,
                {
                  flexDirection: langStyle.flexDirection,
                  justifyContent: 'space-between',
                },
              ]}>
              <View
                style={{
                  flexDirection: langStyle.flexDirection,
                  alignItems: 'center',
                  gap: normalize(6),
                }}>
                <BillSvg />
                <Text style={styles.baseRowTxt}>
                  ${item?.payments?.[0]?.amount}
                </Text>
              </View>
              {item?.payments?.[0]?.type == 0 &&
              item?.payments?.[0]?.paid == 0 &&
              item?.status > 0 &&
              item?.payments?.[0]?.amount > 0 ? (
                <Text
                  style={[
                    compStyles.status,
                    { color: myColors.error, backgroundColor: myColors.error95 },
                  ]}>
                  {t('notpaid')}
                </Text>
              ) : item?.payments?.[0]?.paid == 1 &&
                item?.payments?.[0]?.type == 3 ? (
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
              ) : item?.payments?.[0]?.paid == 1 ? (
                <Text
                  style={[
                    compStyles.status,
                    { color: myColors.darkGreen, backgroundColor: myColors.lightGreen },
                  ]}>
                  {t('paid')}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
        {item?.guests?.length > 0 || item?.users?.length > 0 || bookedByName ? (
          <View>
            {bookedByName ? (
              <>
                <Text style={styles.peopleSectionTitle}>{t('booked_by')}</Text>
                <View
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <PersonAvatar
                    uri={item?.user?.profileImage}
                    firstName={item?.user?.firstName ?? item?.user?.name}
                    lastName={item?.user?.lastName}
                  />
                  <View>
                    <Text style={styles.personName}>{bookedByName}</Text>
                    <Text style={styles.personName}>
                      <Text style={{ color: myColors.neutral60 }}>ID: </Text>
                      {item?.id}
                    </Text>
                  </View>
                </View>
              </>
            ) : null}

            {instructorName ? (
              <>
                <Text style={styles.peopleSectionTitle}>{t('instructor')}</Text>
                <View
                  style={[
                    styles.row,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <PersonAvatar
                    uri={instructor?.profileImage}
                    firstName={instructor?.firstName ?? instructor?.name}
                    lastName={instructor?.lastName}
                  />
                  <Text style={styles.personName}>{instructorName}</Text>
                </View>
              </>
            ) : null}

            {players?.length > 0 ? (
              <>
                <Text style={styles.peopleSectionTitle}>{`${t('players')}:`}</Text>
                {players?.map(x => {
                  return (
                    <View
                      style={[
                        styles.row,
                        { flexDirection: langStyle.flexDirection },
                      ]}>
                      <PersonAvatar
                        uri={x?.profileImage}
                        firstName={x?.firstName ?? x?.name}
                        lastName={x?.lastName}
                      />
                      <Text style={styles.personName}>{x?.firstName}</Text>
                    </View>
                  );
                })}
              </>
            ) : null}

            {item?.guests?.length > 0 ? (
              <>
                <Text style={styles.peopleSectionTitle}>{`${t('guests')}:`}</Text>
                {item?.guests?.map(x => {
                  return (
                    <View
                      style={[
                        styles.row,
                        { flexDirection: langStyle.flexDirection },
                      ]}>
                      <PersonAvatar
                        uri={x?.profileImage}
                        firstName={x?.firstName}
                        lastName={x?.lastName ?? x?.guestUser?.lastName}
                      />
                      <Text style={styles.personName}>{x?.firstName}</Text>
                    </View>
                  );
                })}
              </>
            ) : null}
          </View>
        ) : null}

        <View style={{ height: normalize(180) }} />
      </ScrollView>
      <View
        style={{
          padding: 16,
          flexDirection: 'row',
          width: '100%',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}>
        {item?.payments?.[0]?.type == 0 &&
          item?.payments?.[0]?.paid == 0 &&
          item?.status > 0 &&
          item?.payments?.[0]?.amount > 0 ? (
          <View style={{ marginTop: 8, flex: 1 }}>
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
                {t('pay')}
                {item?.payments?.[0]?.paid == 0
                  ? '($' + item?.payments?.[0]?.amount + ')'
                  : ''}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {item?.status == 1 ? (
          <View style={{ marginTop: 8, flex: 1, alignSelf: 'stretch' }}>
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
      </View>
      {reservationWaiverGate.WaiverModal}
    </SafeAreaView>
  );
};

export default ReserveInfo;

const styles = StyleSheet.create({
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    height: normalize(224),
    borderRadius: normalize(6),
  },
  clubTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  statusCon: {
    padding: normalize(8),
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: '#EBF9FF',
    height: normalize(40),
    position: 'absolute',
    left: 16,
    bottom: 16,
  },
  shareBtn: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(10),
    backgroundColor: 'rgba(0,0,0,0.6)',
    position: 'absolute',
    right: 16,
    top: 16,
  },
  statusTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#3F7796',
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  baseRowTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  baseRowTxtPrefix: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  peopleSectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(16),
    paddingBottom: normalize(4),
  },
  personName: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  managerImg: {
    borderRadius: 90,
    width: normalize(40),
    height: normalize(40),
  },
  managerTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  priceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  headTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
  },
  about: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary10,
  },
  more: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.primary,
    lineHeight: normalize(24),
  },
  footer: {
    bottom: 0,
    width: '100%',
    position: 'absolute',
    padding: normalize(16),
    borderTopLeftRadius: normalize(4),
    borderTopRightRadius: normalize(4),
    backgroundColor: myColors.primary20,
  },
});
