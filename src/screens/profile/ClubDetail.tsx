import moment from 'moment';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Spinner from '../../components/Spinner';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import React, { useEffect, useState } from 'react';
import { normalize } from '../../utils/responsive';
import { ScreenProp } from '../../navigation/types';
import { addUserInfoToData } from '../../utils/functions';
import MembershipCard from '../../components/MembershipCard';
import { setIsLoading } from '../../redux/actions/generalActions';
import { useNavigation } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import { Pressable, ScrollView } from 'react-native-gesture-handler';
import { GetClubsResType, getEventsResType } from '../../services/V1/response';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { setClubInfo, setClubs } from '../../redux/actions/clubActions';
import {
  ImageBackground,
  StyleSheet,
  Text,
  View,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChartSvg,
  EmailSvg,
  LocationSvg,
  PhoneSvg,
  ProgramCalendarSvg,
} from '../../assets/icons';
import {
  getEventsAction,
  getFacilityAction,
  getProgramsAction,
  getResourcesCourtsAction,
  joinFacilityAction,
  userClubsAction,
} from '../../services/V1/actions';
import { setUserClubs } from '../../redux/actions/userActions';
import FastImage from '@d11/react-native-fast-image';

const days = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const ClubDetail = ({ route }: { route: { params: { item: GetClubsResType } } }) => {
  const { item } = route.params;

  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const [isJoining, setIsJoining] = useState(false);
  const { userClubs } = useAppSelector(state => state.userReducer);
  const { sportsLevel } = useAppSelector(state => state.clubReducer);
  const { isLoading } = useAppSelector(state => state.generalReducer);
  const user = userClubs?.find(x => x.facilityId == item.id);
  const [clubInfoLocal, setClubInfoLocal] = useState<GetClubsResType>();
  const [data, setData] = useState<getEventsResType['data']>([]);

  const getData = async () => {
    const user = userClubs?.find(x => x.facilityId == item.id);
    if (item?.id) {
      const ci: GetClubsResType = await getFacilityAction(item.id);
      setClubInfoLocal(ci);
      const events = await getProgramsAction(item.id);
      let clubCourts = undefined;
      if (user?.confirmed === 1) {
        clubCourts = await getResourcesCourtsAction({ clubId: item?.id });
      }
      if (events?.data?.length > 0) {
        const data = addUserInfoToData({
          events,
          clubInfo: item,
          clubCourts: clubCourts?.data,
          sportsLevel,
        });
        setData(data);
      }
    }
    setIsLoading(false);
  };

  async function fetchData() {
    setIsLoading(true);
    const clubs = await userClubsAction();
    setUserClubs(clubs);
    await getData();
    setIsLoading(false);
  }

  useEffect(() => {
    fetchData();
  }, []);

  const renderSchedule = () => {
    try {
      if (clubInfoLocal?.workHours?.length > 0) {
        const schedule: string[] = [];
        for (const day of days) {
          const fromKey =
            `${day.toLowerCase()}From` as keyof (typeof clubInfoLocal.workHours)[0];
          const toKey =
            `${day.toLowerCase()}To` as keyof (typeof clubInfoLocal.workHours)[0];
          const from = clubInfoLocal.workHours[0][fromKey];
          const to = clubInfoLocal.workHours[0][toKey];
          if (from && to) {
            schedule.push(`${day}: ${from} - ${to}`);
          }
        }
        return schedule.join('\n');
      }
    } catch (error) {
      console.log('club detail error: ', error);
    }
  };

  const titleHandler = (): string => {
    if (user?.confirmed === 1) {
      return t('reserve');
    } else if (user?.confirmed === 0) {
      return t('requested');
    } else if (item?.autoJoin === 1) {
      return t('join');
    } else if (item?.autoJoin === 0) {
      return t('request_join');
    } else if (user?.confirmed === 2) {
      return t('rejected');
    } else {
      return t('disable');
    }
  };

  const joinFacility = async (id: number) => {
    setIsJoining(true);
    const res = await joinFacilityAction({ id });
    if (res) {
      fetchData();
    }
    setIsJoining(false);
  };

  const onRequestHandler = async () => {
    const user = userClubs?.find(x => x.facilityId == item.id);
    if (user?.confirmed === 1) {
      let facility = await getFacilityAction(item?.id);
      setClubInfo(facility);
      return navigation.navigate('MyTabs');
    } else if (user?.confirmed === 0) {
      return; //disable
    } else if (item?.autoJoin === 1) {
      await joinFacility(item.id);
    } else if (item?.autoJoin === 0) {
      await joinFacility(item.id);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size={'large'} color={myColors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={clubInfoLocal?.name} icon="back" />

      <ScrollView>
        <View style={{ paddingHorizontal: normalize(16) }}>
          <FastImage
            source={
              clubInfoLocal?.logoLinks?.files?.[0]
                ? { uri: clubInfoLocal.logoLinks?.files?.[0]?.link }
                : require('../../assets/images/clubDetail.png')
            }
            style={{
              width: '100%',
              height: normalize(184),
              borderRadius: normalize(6),
            }}
          />

          <Text style={styles.title}>{clubInfoLocal?.name}</Text>

          <View style={styles.infoContainer}>
            {clubInfoLocal?.address?.line1 ? (
              <View
                style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <LocationSvg />
                <Text style={styles.info}>{clubInfoLocal?.address?.line1}</Text>
              </View>
            ) : null}

            {clubInfoLocal?.phone ? (
              <View
                style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <PhoneSvg />
                <Text style={styles.info}>{clubInfoLocal?.phone}</Text>
              </View>
            ) : null}

            {clubInfoLocal?.email ? (
              <View
                style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <EmailSvg />
                <Text style={styles.info}>{clubInfoLocal?.email}</Text>
              </View>
            ) : null}
          </View>

          {clubInfoLocal?.workHours?.length > 0 ? (
            <View style={{ marginTop: normalize(24), gap: normalize(8) }}>
              <Text style={styles.headTitle}>{t('work_hours')}</Text>

              <Text style={styles.workhours}>{renderSchedule()}</Text>
            </View>
          ) : null}

          {clubInfoLocal?.description ? (
            <View
              style={{
                marginTop: normalize(24),
                marginBottom: normalize(24),
                gap: normalize(8),
              }}>
              <Text style={styles.headTitle}>{t('about')}</Text>
              <Text style={styles.about}>{clubInfoLocal?.description}</Text>
              {/* <Pressable style={{height: normalize(24)}}>
              <Text style={styles.more}>{t('more')}</Text>
            </Pressable> */}
            </View>
          ) : null}

          {data?.length > 0 ? (
            <View style={{ marginTop: normalize(24), gap: normalize(8) }}>
              <Text style={styles.headTitle}>{t('programs')}</Text>

              {!isLoading ? (
                data?.map(i => {
                  return (
                    <View key={i.id}>
                      <ImageBackground
                        resizeMode="cover"
                        style={styles.coverImg}
                        source={
                          i.imageLinks.files?.[0]?.link
                            ? { uri: i.imageLinks.files?.[0]?.link }
                            : require('../../assets/images/program.png')
                        }>
                        {i?.facilityEventTypeName ? (
                          <View style={styles.statusCon}>
                            <Text style={styles.statusTxt}>
                              {i.facilityEventTypeName}
                            </Text>
                          </View>
                        ) : null}
                      </ImageBackground>

                      <View style={{ marginVertical: normalize(8) }}>
                        <Text style={styles.clubTxt}>{i.name}</Text>

                        <View style={{ marginTop: normalize(8) }}>
                          <View
                            style={[
                              styles.row,
                              { flexDirection: langStyle.flexDirection },
                            ]}>
                            <ProgramCalendarSvg />
                            <Text style={styles.baseRowTxt}>
                              {moment
                                .unix(i.startDate)
                                .format('ddd, MMM hh:mm ')}
                              -{moment.unix(i.endDate).format(' hh:mm')}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.row,
                              { flexDirection: langStyle.flexDirection },
                            ]}>
                            <ChartSvg />
                            <Text style={styles.baseRowTxt}>
                              NTRP {i.levelMinId ? i.levelMinId + ' -' : ''}{' '}
                              {i.levelMaxId}
                            </Text>
                          </View>

                          <Button
                            title={t('view_details')}
                            textStyle={{ color: myColors.primary }}
                            onPress={() =>
                              navigation.navigate('ProgramDetail', {
                                id: i.id,
                              })
                            }
                            style={{
                              height: normalize(40),
                              backgroundColor: colors.background,
                              borderWidth: 1,
                              borderColor: myColors.primary,
                            }}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Spinner color={myColors.primary} />
              )}
            </View>
          ) : null}
        </View>
        {clubInfoLocal?.memberships?.length > 0 ? (
          <View
            style={{
              backgroundColor: myColors.lighBg,
              paddingHorizontal: normalize(16),
            }}>
            <Text style={styles.memberShip}>{t('membership')}</Text>
            {clubInfoLocal?.memberships?.map((item: any) => {
              return <MembershipCard
                key={item.id}
                item={item}
                facilityId={clubInfoLocal?.id}
              />;
            })}
          </View>
        ) : null}

      </ScrollView>
      <View
        style={{ backgroundColor: myColors.white, padding: normalize(16) }}>
        <Button
          title={titleHandler()}
          disabled={user && user?.confirmed !== 1}
          isLoading={isJoining}
          onPress={onRequestHandler}
          style={{ marginTop: normalize(0) }}
        />
      </View>
    </SafeAreaView>
  );
};

export default ClubDetail;

const styles = StyleSheet.create({
  title: {
    fontFamily: font[700],
    fontSize: normalize(20),
    marginTop: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  info: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral,
    lineHeight: normalize(20),
  },
  infoContainer: {
    gap: normalize(8),
    marginTop: normalize(16),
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
  workhours: {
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
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    height: normalize(184),
    borderRadius: normalize(6),
  },
  statusCon: {
    left: normalize(11),
    bottom: normalize(9),
    position: 'absolute',
    padding: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  statusTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  clubTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  baseRowTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  memberShip: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(24),
    marginTop: normalize(48),
    lineHeight: normalize(34),
    color: myColors.neutral60,
    marginBottom: normalize(40),
  },
});
