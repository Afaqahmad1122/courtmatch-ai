import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable as RNPressable,
  StyleSheet,
  Text,
  TouchableHighlight,
  TouchableOpacity,
  View,
} from 'react-native';
import React, {useEffect, useState} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import Button from '../../components/Button';
import ROW from '../../components/ROW';
import {myColors} from '../../constants/theme';
import TitleText from '../../components/TitleText';
import font from '../../constants/font.style';
import {normalize} from '../../utils/responsive';
import {MinusSvg, MoreSvg, PlusSvg, ProgramCalendarSvg, ExpiryCalendarSvg, ReservationsLeftSvg, MembersIconSvg, CloseSvg} from '../../assets/icons';
import {ShadowedView} from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {useAppSelector} from '../../redux/hooks';
import moment from 'moment';
import {
  FlatList,
  Pressable,
  RectButton,
  ScrollView,
} from 'react-native-gesture-handler';
import {
  buySubscriptionAction,
  cancelMembershipAction,
  getFacilityAction,
  getMembershipMembersAction,
  getMyReservationsAction,
  getUserPassHistory,
  userClubsAction,
  userMembershipsAction,
} from '../../services/V1/actions';
import MembershipCard from '../../components/MembershipCard';
import Spinner from '../../components/Spinner';
import {setUserClubs, setUserMemberships} from '../../redux/actions/userActions';
import MyHeader from '../../components/MyHeader';
import {trigger} from 'react-native-haptic-feedback';
import TrashIcon from '../../assets/icons/svg/TrashIcon';
import * as Animatable from 'react-native-animatable';
import Toast from 'react-native-toast-message';
import {
  initPaymentSheet,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
const RenderItem = ({item, index}) => {
  return (
    <ROW style={{gap: 8}}>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Date & time:{' '}
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {item?.createdAt}
          </TitleText>
        </ROW>
      </ROW>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Number:
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {item?.type == 1 ? '+' : '-'}
            {item?.count}
          </TitleText>
        </ROW>
      </ROW>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Total:
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {item?.total}
          </TitleText>
        </ROW>
      </ROW>
      <ROW row aligncenter justifybetween>
        <ROW p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['primary']}>
            {item?.reservation
              ? moment(item?.reservation?.startTime).format(
                  'MMM D, YYYY HH:mm',
                ) + moment(item?.reservation?.endTime).format(' - HH:mm')
              : ''}
          </TitleText>
        </ROW>
        <ROW>
          {item?.reservation ? (
            <ROW onClick={() => setShowPlayers(true)} row aligncenter>
              {item?.reservation?.guests?.slice(0, 5)?.map((x, i) => {
                return (
                  <ROW key={i} ml={-16} bw={3} bc={'#fff'} br={100}>
                    <ProfilePlaceholder width={40} height={40} />
                  </ROW>
                );
              })}
            </ROW>
          ) : null}
        </ROW>
      </ROW>
    </ROW>
  );
};
const Membership = () => {
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userInfo, userClubs, userMemberships} = useAppSelector(
    state => state.userReducer,
  );
  const club = userClubs.find(x => x.facilityId == clubInfo.id);
  const selfMembershipRow = userMemberships?.find(
    x => x.membership.facilityMembership.facilityId == clubInfo?.id,
  );
  const masterMembershipId = selfMembershipRow
    ? selfMembershipRow.master === 1
      ? selfMembershipRow.id
      : selfMembershipRow.master
    : undefined;
  const [membershipInfo, setMembershipInfo] = useState(
    selfMembershipRow?.endTime > moment().unix()
      ? selfMembershipRow?.membership?.facilityMembership
      : null,
  );
  const [members, setMembers] = useState<any[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState([]);
  const [count, setCount] = useState(0);
  const [date, setDate] = useState('');
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<number | null>(null);
  const total = club?.passCount;
  const fee = +clubInfo?.passPrice;
  const discount = membershipInfo?.discountPass;
  const amount = fee * count;
  const oldAmount = discount > 0 ? (fee * (100 - discount) * count) / 100 : 0;
  const [moreMenu, setMoreMenu] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [activeReservationCount, setActiveReservationCount] = useState<number | null>(null);
  const membershipExpiration = selfMembershipRow?.endTime
    ? Number(selfMembershipRow.endTime)
    : undefined;
  const reservationsLeft =
    membershipInfo?.maxReservationCount != null && activeReservationCount != null
      ? Math.max(0, Number(membershipInfo.maxReservationCount) - activeReservationCount)
      : membershipInfo?.maxReservationCount;

  useEffect(() => {
    const calculateTimeLeft = () => {
      if (!membershipExpiration) return 0;
      const remaining = membershipExpiration - Math.floor(Date.now() / 1000);
      return remaining > 0 ? remaining : 0;
    };
    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 60000);
    return () => clearInterval(timer);
  }, [membershipExpiration]);

  useEffect(() => {
    if (!membershipInfo || !clubInfo?.id) {
      setActiveReservationCount(null);
      return;
    }
    getMyReservationsAction({facilityId: clubInfo.id, limit: 100})
      .then((res: any) => {
        const rows = res?.data ?? [];
        // Mirrors the backend's own maxReservationCount check (status Active
        // AND endTime >= now) - otherwise old, already-ended reservations that
        // are still status 1 get counted as "active" forever.
        const now = moment();
        setActiveReservationCount(
          rows.filter((r: any) => r.status === 1 && moment(r.endTime).isSameOrAfter(now)).length,
        );
      })
      .catch(() => setActiveReservationCount(null));
  }, [membershipInfo, clubInfo?.id]);

  const daysLeft = Math.floor(timeLeft / 86400);
  const hoursLeft = Math.floor((timeLeft % 86400) / 3600);
  const minutesLeft = Math.floor((timeLeft % 3600) / 60);

  const onCancelMembership = () => {
    setMoreMenu(false);
    Alert.alert(
      'Cancel membership',
      'Are you sure you want to cancel your membership? This cannot be undone.',
      [
        {text: 'Keep membership', style: 'cancel'},
        {
          text: 'Yes, cancel',
          style: 'destructive',
          onPress: async () => {
            setIsCancelling(true);
            try {
              await cancelMembershipAction(clubInfo?.id);
              const [memberships, clubs] = await Promise.all([
                userMembershipsAction(),
                userClubsAction(),
              ]);
              setUserMemberships(memberships);
              setUserClubs(clubs);
              setMembershipInfo(null);
              Toast.show({
                type: 'success',
                text2: 'Membership cancelled successfully',
              });
            } catch {
              Toast.show({
                type: 'error',
                text2: 'Unable to cancel membership. Please try again.',
              });
            } finally {
              setIsCancelling(false);
            }
          },
        },
      ],
    );
  };

  const getData = async () => {
    setIsLoading(true);
    const res = await getUserPassHistory({
      p: 0,
      t: 100,
      sb1: 'usr_pass.created_at',
      so1: 'gt',
      s1: date,
      ob: 'usr_pass.id',
      o: 'd',
      clubId: clubInfo?.id,
    });
    setData(res?.data);
    setIsLoading(false);
  };

  useEffect(() => {
    getData();
  }, []);

  useEffect(() => {
    if (!membershipInfo || !masterMembershipId) {
      setMembers([]);
      return;
    }
    getMembershipMembersAction({membershipId: masterMembershipId})
      .then((res: any) => {
        const rows = res?.data ?? [];
        const infoById = new Map((res?.config?.userInfo ?? []).map((u: any) => [u.id, u]));
        setMembers(
          rows.map((r: any) => {
            const info: any = r.temporary ? null : infoById.get(r.userId);
            return {id: r.id, profileImage: info?.profileImage};
          }),
        );
      })
      .catch(() => setMembers([]));
  }, [membershipInfo, masterMembershipId]);

  useEffect(() => {
    const getPlans = async () => {
      setPlansLoading(true);
      const res = await getFacilityAction(clubInfo?.id);
      setPlans(res?.memberships || []);
      setPlansLoading(false);
    };
    if (clubInfo?.id) getPlans();
  }, [clubInfo?.id]);

  const onGetStarted = async (membershipId: number) => {
    setBuyingId(membershipId);
    try {
      const res = await buySubscriptionAction(clubInfo?.id, membershipId);
      const clientSecret = res?.clientSecret;
      if (!clientSecret) {
        Toast.show({type: 'error', text2: 'Unable to start checkout. Please try again.'});
        return;
      }
      const {error: initError} = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        customerId: res?.customer,
        returnURL: 'courtmatch://payment',
        customerEphemeralKeySecret: res?.ephemeralKey,
        paymentIntentClientSecret: clientSecret,
        applePay: {merchantCountryCode: 'US'},
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({type: 'error', text2: initError.message ?? 'Unable to start checkout.'});
        return;
      }
      const {error: presentError} = await presentPaymentSheet();
      if (presentError) {
        Toast.show({
          type: 'error',
          text2: presentError.message ?? 'Your membership purchase could not be completed.',
        });
        return;
      }
      const [memberships, clubs] = await Promise.all([
        userMembershipsAction(),
        userClubsAction(),
      ]);
      setUserMemberships(memberships);
      setUserClubs(clubs);
      setMembershipInfo(
        memberships?.find(
          x => x.membership.facilityMembership.facilityId == clubInfo?.id,
        )?.membership?.facilityMembership ?? null,
      );
      Toast.show({type: 'success', text2: 'Membership purchased successfully'});
    } catch {
      Toast.show({type: 'error', text2: 'Unable to complete purchase. Please try again.'});
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: '#fff'}}>
      {isCancelling && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            bottom: 0,
            right: 0,
            zIndex: 999999,
            backgroundColor: 'rgba(0,0,0,0.15)',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <ActivityIndicator size="large" color={myColors['primary']} />
        </View>
      )}
      {moreMenu && (
        <>
          <Pressable
            onPress={() => {
              setMoreMenu(false);
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              bottom: 0,
              right: 0,
              zIndex: 1,
            }}></Pressable>
          <Animatable.View
            duration={500}
            style={{
              shadowColor: '#000',
              shadowOffset: {height: 0, width: 0},
              shadowOpacity: 0.1,
              shadowRadius: 10,
              backgroundColor: '#fff',
              borderRadius: 16,
              position: 'absolute',
              zIndex: 99999,
              top: 130,
              right: 16,
              width: 200,
            }}
            animation={{
              from: {
                top: 130,
                right: 16,
              },
              to: {
                top: 130,
                right: 16,
              },
            }}>
            <View>
              <TouchableHighlight
                onPress={() => {
                  trigger('impactHeavy');
                  onCancelMembership();
                }}
                underlayColor={'#f7f7f7'}>
                <ROW row style={{gap: 12}} p={12} aligncenter>
                  <TrashIcon color={myColors.error} />
                  <TitleText size={14} color={myColors.error}>
                    Cancel Membership
                  </TitleText>
                </ROW>
              </TouchableHighlight>
              <ROW style={{height: 1, backgroundColor: myColors.neutral90}} />
              <TouchableHighlight
                onPress={() => {
                  setMoreMenu(false);
                  setShowDetails(true);
                }}
                underlayColor={'#f7f7f7'}>
                <ROW row style={{gap: 12}} p={12} aligncenter>
                  <ProgramCalendarSvg width={normalize(18)} height={normalize(18)} />
                  <TitleText size={14} color={myColors.neutral30}>
                    Membership Details
                  </TitleText>
                </ROW>
              </TouchableHighlight>
            </View>
          </Animatable.View>
        </>
      )}
      <Modal
        visible={showDetails}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDetails(false)}>
        <View style={styles.detailsOverlay}>
          <RNPressable style={StyleSheet.absoluteFill} onPress={() => setShowDetails(false)} />
          <View style={styles.detailsCard}>
            <ROW row justifybetween aligncenter style={{marginBottom: normalize(16)}}>
              <TitleText weight={700} size={normalize(18)} color={myColors.neutral30}>
                Membership Details
              </TitleText>
              <RNPressable hitSlop={10} onPress={() => setShowDetails(false)}>
                <CloseSvg />
              </RNPressable>
            </ROW>
            {[
              {label: 'Plan', value: membershipInfo?.name},
              {label: 'Price', value: membershipInfo?.pricePerMonth != null ? `$${membershipInfo.pricePerMonth}/mo` : undefined},
              {label: 'Max guest passes', value: membershipInfo?.maxGuest},
              {label: 'Max reservations', value: membershipInfo?.maxReservationCount},
              {label: 'Max reservation time', value: membershipInfo?.maxReservationTime ? `${membershipInfo.maxReservationTime}h` : undefined},
              {label: 'Discount', value: membershipInfo?.discount ? `${membershipInfo.discount}%` : undefined},
              {label: 'Renewal period', value: membershipInfo?.renewalPeriod},
              {label: 'Expiration', value: membershipExpiration ? moment.unix(membershipExpiration).format('DD MMM YYYY') : undefined},
            ]
              .filter(row => row.value !== undefined && row.value !== null)
              .map(row => (
                <ROW key={row.label} row justifybetween style={{paddingVertical: normalize(8)}}>
                  <TitleText size={14} color={myColors.neutral60}>
                    {row.label}
                  </TitleText>
                  <TitleText size={14} weight={600} color={myColors.neutral30}>
                    {String(row.value)}
                  </TitleText>
                </ROW>
              ))}
          </View>
        </View>
      </Modal>
      <MyHeader icon title="Membership" profile />
      <ScrollView showsVerticalScrollIndicator={false}>
      {membershipInfo ? (
        <ShadowedView
          style={{
            shadowColor: '#60FDD50F',
            shadowOffset: {width: 0, height: 6},
            shadowOpacity: 24,
            shadowRadius: 0,
          }}>
          <ROW bg={myColors['#ffffff00']}>
            <ROW
              m={normalize(16)}
              p={normalize(16)}
              style={{gap: 16}}
              bg={myColors['success99']}
              bc={myColors['success40']}
              bw={1}
              br={normalize(4)}>
              <Pressable
                hitSlop={30}
                onPress={() => {
                  trigger('impactHeavy');
                  setMoreMenu(true);
                }}
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  borderRadius: 100,
                  width: 38,
                  height: 38,

                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: [{rotate: '90deg'}],
                }}>
                <MoreSvg />
              </Pressable>

              <ROW row style={{gap: 4}}>
                <TitleText
                  weight={600}
                  color={myColors['success30']}
                  size={normalize(16)}>
                  Active
                </TitleText>
              </ROW>
              <ROW row style={{gap: 4}}>
                <TitleText
                  weight={700}
                  color={myColors['neutral30']}
                  size={normalize(14)}>
                  ({membershipInfo?.name})
                </TitleText>
              </ROW>
              {membershipExpiration && timeLeft > 0 && (
                <ROW
                  row
                  aligncenter
                  justifycenter
                  bg={myColors['success40']}
                  p={normalize(16)}
                  br={normalize(8)}>
                  <TitleText weight={800} color={myColors['white']} size={normalize(26)} lh={normalize(34)}>
                    {daysLeft}
                    <TitleText weight={400} color={myColors['white']} size={normalize(14)}>
                      d
                    </TitleText>
                    {'  :  '}
                    {hoursLeft}
                    <TitleText weight={400} color={myColors['white']} size={normalize(14)}>
                      h
                    </TitleText>
                    {'  :  '}
                    {minutesLeft}
                    <TitleText weight={400} color={myColors['white']} size={normalize(14)}>
                      m
                    </TitleText>
                  </TitleText>
                </ROW>
              )}
              {members.length > 0 && (
                <ROW row aligncenter style={{gap: 8}}>
                  <MembersIconSvg width={normalize(20)} height={normalize(20)} />
                  <TitleText
                    weight={400}
                    color={myColors['neutral30']}
                    size={normalize(14)}>
                    Members:
                  </TitleText>
                  <ROW row style={{marginLeft: 4}}>
                    {members.slice(0, 4).map((m, i) => (
                      <ROW key={m.id} ml={i === 0 ? 0 : -10} bw={2} bc={'#fff'} br={100}>
                        {m.profileImage ? (
                          <FastImage
                            source={{uri: m.profileImage}}
                            style={{width: normalize(28), height: normalize(28), borderRadius: normalize(14)}}
                          />
                        ) : (
                          <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                        )}
                      </ROW>
                    ))}
                  </ROW>
                </ROW>
              )}
              <ROW row aligncenter style={{gap: 8}}>
                <ReservationsLeftSvg width={normalize(20)} height={normalize(20)} />
                <TitleText
                  weight={400}
                  color={myColors['neutral30']}
                  size={normalize(14)}>
                  Reservations left:{' '}
                </TitleText>
                <TitleText
                  weight={700}
                  color={myColors['neutral30']}
                  size={normalize(14)}>
                  {reservationsLeft}
                </TitleText>
              </ROW>
              <ROW row aligncenter style={{gap: 8}}>
                <ExpiryCalendarSvg width={normalize(20)} height={normalize(20)} />
                <TitleText
                  weight={400}
                  color={myColors['neutral30']}
                  size={normalize(14)}>
                  Exp:{' '}
                </TitleText>
                <TitleText
                  weight={700}
                  color={myColors['neutral30']}
                  size={normalize(14)}>
                  {membershipExpiration ? moment.unix(membershipExpiration).format('DD MMM YYYY') : '-'}
                </TitleText>
              </ROW>
            </ROW>
            <ROW p={16}>
              <TitleText
                size={14}
                weight={400}
                color={myColors['neutral']}
                numberOfLines={100}>
                Your membership is set to automatically renew for your
                convenience. If you prefer not to renew, you have the option to
                cancel at any time.
              </TitleText>
            </ROW>
          </ROW>
        </ShadowedView>
      ) : (
        <ShadowedView
          style={{
            shadowColor: '#60FDD50F',
            shadowOffset: {width: 0, height: 6},
            shadowOpacity: 24,
            shadowRadius: 0,
          }}>
          <ROW bg={myColors['#ffffff00']}>
          <ROW
              m={normalize(16)}
              p={normalize(16)}
              style={{gap: 16}}
              bg={myColors['success99']}
              bc={myColors['success40']}
              bw={1}
              br={normalize(4)}>
            <TitleText>You don’t have a membership yet!</TitleText>
            </ROW>
          </ROW>
        </ShadowedView>
      )}
      {plansLoading ? (
        <ROW p={normalize(24)} aligncenter>
          <Spinner color={myColors.primary} />
        </ROW>
      ) : plans?.length > 0 ? (
        <ROW p={normalize(16)} bg={'#F4F7FA'}>
          <ROW aligncenter>
            <TitleText weight={700} size={normalize(20)} lh={32} color={myColors.neutral60}>
              Membership Plans
            </TitleText>
          </ROW>
          <ROW mt={normalize(10)} mb={8} aligncenter>
            <TitleText
              numberOfLines={3}
              size={normalize(14)}
              weight={400}
              lh={20}
              color={myColors.neutral}
              style={{textAlign: 'center', width: normalize(328)}}>
              Please wait for your current membership to end or cancel it before buying a new one
            </TitleText>
          </ROW>
          {plans.map((item: any) => (
            <MembershipCard
              key={item.id}
              item={item}
              facilityId={clubInfo?.id}
              disabled={!!membershipInfo}
              isLoading={buyingId === item.id}
              onPress={() => onGetStarted(item.id)}
            />
          ))}
        </ROW>
      ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export default Membership;

const styles = StyleSheet.create({
  detailsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(24),
  },
  detailsCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: normalize(12),
    padding: normalize(16),
  },
});
