import moment from 'moment';
import { memo, useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import { version } from '../../../package.json';
import MyHeader from '../../components/MyHeader';
import { myColors } from '../../constants/theme';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { ScreenProp } from '../../navigation/types';
import ImageWrapper from '../../components/ImageWrapper';
import { setLogOut, setUserInfo } from '../../redux/actions/userActions';
import { applyImpersonation } from '../../utils/impersonate';
import { setClubInfo } from '../../redux/actions/clubActions';
import {
  setChatList,
  setChatMessages,
} from '../../redux/actions/generalActions';
import { useNavigation } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import {

  View,
  Text,
  Pressable,
  Image,
  StyleSheet,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  BackSvg,
  BillingSvg,
  ClubCreditSvg,
  ChevronRightSvg,
  ClubSvg,
  ContactSvg,
  EditSvg,
  InstructingSvg,
  ImageSvg,
  LogoutSvg,
  NotificationsSvg,
  StripeConnectionSvg,
  SettingsSvg,
} from '../../assets/icons';
import ROW from '../../components/ROW';
import MembershipIcon from '../../assets/icons/svg/MembershipIcon';
import GuestpassIcon from '../../assets/icons/svg/GuestpassIcon';
import AiCoachIcon from '../../assets/icons/svg/AiCoachIcon';
import TitleText from '../../components/TitleText';
import { ScrollView } from 'react-native-gesture-handler';
import MemberIdIcon from '../../assets/icons/svg/MemberIdIcon';
import MembersGroupIcon from '../../assets/icons/svg/MembersGroupIcon';
import FamilyGroupIcon from '../../assets/icons/svg/FamilyGroupIcon';
import MyRacquetsIcon from '../../assets/icons/svg/MyRacquetsIcon';
import MembershipProfileIcon from '../../assets/icons/svg/MembershipProfileIcon';
import FastImage from '@d11/react-native-fast-image';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOGOUT_ID = '5';

type MenuItem = {
  id: string;
  svg: ReactNode;
  name: string;
  subName: string;
  link: string;
};

type MenuRowProps = {
  item: MenuItem;
  rowStyle: StyleProp<ViewStyle>;
  flexDirection: ViewStyle['flexDirection'];
  onPress: (item: MenuItem) => void;
};

const MenuRow = memo(({ item, rowStyle, flexDirection, onPress }: MenuRowProps) => {
  const handlePress = useCallback(() => onPress(item), [onPress, item]);
  const isLogout = item.id === LOGOUT_ID;

  return (
    <Pressable onPress={handlePress} style={rowStyle}>
      <View style={[styles.row, { flexDirection }]}>
        {item.svg}
        <Text style={isLogout ? styles.logout : styles.menuTxt}>
          {item.name}
        </Text>
        <Text style={styles.listSub}>{item.subName}</Text>
      </View>
      {isLogout ? null : <ChevronRightSvg />}
    </Pressable>
  );
});

type ClubCardProps = {
  item: any;
  membershipName?: string;
};

const ClubCard = memo(({ item, membershipName }: ClubCardProps) => (
  <ROW
    p={12}
    bg={myColors['neutral99']}
    bw={1}
    bc={myColors['neutral90']}
    br={4}>
    <ROW row aligncenter style={{ gap: 4 }}>
      {item.logoLinks?.files?.[0] ? (
        <FastImage
          source={{ uri: item.logoLinks?.files?.[0]?.link }}
          style={styles.clubLogo}
        />
      ) : (
        <FastImage
          style={styles.clubLogo}
          source={require('../../assets/images/courtdefaultnew.png')}
        />
      )}
      <TitleText size={14} color={myColors['neutral30']} weight={500}>
        {item?.facility?.name}
      </TitleText>
    </ROW>
    <ROW mt={4} row style={{ gap: 8 }} pl={4}>
      <MembershipProfileIcon />
      <TitleText size={14} weight={400} color={myColors['neutral30']}>
        {membershipName}
      </TitleText>
    </ROW>
    <ROW mt={4} row style={{ gap: 8 }} pl={4}>
      <MemberIdIcon />
      <TitleText size={14} weight={400} color={myColors['neutral30']}>
        ID: {item.memberId}
      </TitleText>
    </ROW>
  </ROW>
));

function ProfileScreen() {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const userClubs = useAppSelector(state => state.userReducer.userClubs);
  const userInfo = useAppSelector(state => state.userReducer.userInfo);
  const userMemberships = useAppSelector(
    state => state.userReducer.userMemberships,
  );
  const impersonate = useAppSelector(state => state.userReducer.impersonate);
  const clubInfo = useAppSelector(state => state.clubReducer.clubInfo);

  const currentClubUser = useMemo(
    () => userClubs?.find(x => x.facilityId === clubInfo?.id),
    [userClubs, clubInfo?.id],
  );
  const isAdminRole4 =
    currentClubUser?.admin === 1 && currentClubUser?.roleId === 4;
  const isAdminRole = currentClubUser?.roleId === 4 || currentClubUser?.roleId === 8;
  const canImpersonate = !!userInfo?.permissions?.includes('IMPERSONATE');
  const isInstructor = currentClubUser?.roleId === 9;

  const stopImpersonateHandler = useCallback(async () => {
    setChatMessages([]);
    setChatList([]);
    const facility = await applyImpersonation(undefined);
    // @ts-ignore - route names are not fully typed in this navigator
    navigation.navigate(facility ? 'MyTabs' : 'FindClub');
  }, [navigation]);

  const userEmail = userInfo?.email;

  const logOutHandler = useCallback(() => {
    setClubInfo(undefined);
    setChatMessages([]);
    setChatList([]);
    setUserInfo({ email: userEmail });
    setLogOut();
  }, [userEmail]);

  const onMenuPress = useCallback(
    (item: MenuItem) => {
      if (item.id === LOGOUT_ID) {
        logOutHandler();
      } else {
        // @ts-ignore
        navigation.navigate(item.link);
      }
    },
    [logOutHandler, navigation],
  );

  const menuItems = useMemo(() => {
    const items: MenuItem[] = [];
    if (clubInfo) {
      items.push(
        {
          id: '1',
          svg: <MembershipIcon />,
          name: t('membership'),
          subName: '',
          link: 'Membership',
        },
        {
          id: 'members',
          svg: <MembersGroupIcon />,
          name: t('members'),
          subName: '',
          link: 'Members',
        },
        {
          id: 'myFamily',
          svg: <FamilyGroupIcon />,
          name: t('my_family'),
          subName: '',
          link: 'MyFamily',
        },
      );
      if (!isAdminRole) {
        items.push({
          id: 'myRacquets',
          svg: <MyRacquetsIcon />,
          name: t('my_racquets') || 'My Racquets',
          subName: '',
          link: 'MyRacquets',
        });
      }
      if (clubInfo.allowGuest == 1) {
        items.push({
          id: '2',
          svg: <GuestpassIcon />,
          name: t('guestpass'),
          subName: '',
          link: 'GuestPass',
        });
      }
    }
    items.push({
      id: 'aiCoach',
      svg: <AiCoachIcon />,
      name: t('ai_coach'),
      subName: '',
      link: 'AiCoach',
    });
    if (clubInfo) {
      if (clubInfo.allowClubCredit !== false) {
        items.push({
          id: 'credit',
          svg: <ClubCreditSvg />,
          name: t('club_credit'),
          subName: '',
          link: 'Credit',
        });
      }
      items.push({
        id: '3',
        svg: <BillingSvg />,
        name: t('billing'),
        subName: '',
        link: 'Billing',
      });
      if (isInstructor) {
        items.push({
          id: 'coachProfile',
          svg: <InstructingSvg />,
          name: t('instructing_settings'),
          subName: '',
          link: 'InstructingSettings',
        });
      }
      if (isAdminRole4) {
        items.push(
          {
            id: 'stripe',
            svg: <StripeConnectionSvg />,
            name: t('stripe_connection') || 'Stripe Connection',
            subName: '',
            link: 'StripeConnection',
          },
          {
            id: 'settings',
            svg: <SettingsSvg />,
            name: t('settings') || 'Settings',
            subName: '',
            link: 'AdminSettings',
          },
        );
      }
    }
    if (canImpersonate && !impersonate) {
      items.push({
        id: 'impersonate',
        svg: <ClubSvg />,
        name: t('impersonate') || 'Impersonate',
        subName: '',
        link: 'Impersonate',
      });
    }
    items.push(
      {
        id: '4',
        svg: <ContactSvg />,
        name: t('contact_us'),
        subName: '',
        link: 'ContactUs',
      },
      {
        id: 'notifSettings',
        svg: <NotificationsSvg fill="none" stroke={myColors.neutral40} />,
        name: t('notif_setting'),
        subName: '',
        link: 'NotificationSetting',
      },
      { id: LOGOUT_ID, svg: <LogoutSvg />, name: t('logout'), subName: '', link: '' },
    );
    return items;
  }, [
    t,
    clubInfo,
    isAdminRole,
    isAdminRole4,
    isInstructor,
    canImpersonate,
    impersonate,
  ]);

  const currentMembership = useMemo(
    () =>
      userMemberships?.find(
        x => x.membership.facilityMembership.facilityId == clubInfo?.id,
      ),
    [userMemberships, clubInfo?.id],
  );
  const membershipInfo =
    currentMembership?.endTime > moment().unix() ? currentMembership : null;

  const [showMoreClubs, setShowMoreClub] = useState(false);
  const toggleShowMoreClubs = useCallback(
    () => setShowMoreClub(prev => !prev),
    [],
  );

  const visibleClubs = useMemo(
    () =>
      userClubs
        ?.filter(x => x.confirmed == 1)
        ?.slice(0, !showMoreClubs ? 3 : 1000),
    [userClubs, showMoreClubs],
  );

  const menuRowStyle = useMemo(
    () => [globalStyles.rowBetween, styles.menuRow],
    [globalStyles],
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader icon title={t('profile')} />

      {impersonate ? (
        <Pressable onPress={stopImpersonateHandler} style={styles.impersonateBanner}>
          <Text style={styles.impersonateBannerTxt}>
            {(t('impersonating') || 'Impersonating')}: {impersonate}
          </Text>
        </Pressable>
      ) : null}

      <View style={globalStyles.container}>
        <View style={globalStyles.rowBetween}>
          <View
            style={[
              styles.detailCon,
              { flexDirection: langStyle.flexDirection, flexShrink: 1 },
            ]}>
            {userInfo?.profileImage ? (
              <FastImage
                source={{ uri: userInfo.profileImage }}
                style={styles.image}
              />
            ) : (
              <View style={styles.image}>
                <ImageSvg />
              </View>
            )}

            <View style={{ flexShrink: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{userInfo?.firstName} {userInfo?.lastName}</Text>
              <Text style={[styles.regTxt, { fontSize: normalize(14) }]}>
                {t('joined')}{' '}
                {moment(userInfo?.createdAt).format('MMM D, YYYY')}
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.editCon}
            onPress={() => navigation.navigate('EditProfile')}>
            <EditSvg />
          </Pressable>
        </View>

        {membershipInfo ? (
          <View style={styles.expCon}>
            <View style={globalStyles.rowBetween}>
              <Text style={styles.weekTxt}>
                {membershipInfo?.membership?.name}
              </Text>
              <Text style={[styles.regTxt, { fontSize: normalize(12) }]}>
                Exp:{' '}
                {moment.unix(membershipInfo?.endTime).format('MMM DD, YYYY')}
              </Text>
            </View>
          </View>
        ) : null}
        <ScrollView contentContainerStyle={{ paddingTop: 16 }}>
          {!clubInfo ? (
            <>
              <ROW mb={8}>
                <TitleText weight={700} size={16}>
                  Clubs:
                </TitleText>
              </ROW>
              {visibleClubs?.map((item, index) => (
                <View key={item.facilityId ?? index}>
                  {index > 0 ? <ROW h={8}></ROW> : null}
                  <ClubCard
                    item={item}
                    membershipName={
                      userMemberships?.find(
                        x =>
                          x?.membership?.facilityMembership?.facilityId ==
                          item.facilityId,
                      )?.membership?.facilityMembership?.name
                    }
                  />
                </View>
              ))}

              <Pressable style={{ marginTop: 8 }} onPress={toggleShowMoreClubs}>
                <TitleText color={myColors['primary']} weight={700} size={14}>
                  {!showMoreClubs ? 'Show more' : 'Show less'}
                </TitleText>
              </Pressable>
            </>
          ) : null}

          <View style={styles.menuList}>
            {menuItems.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <View style={globalStyles.line} /> : null}
                <MenuRow
                  item={item}
                  rowStyle={menuRowStyle}
                  flexDirection={langStyle.flexDirection}
                  onPress={onMenuPress}
                />
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      <Text
        style={{
          color: myColors.neutral,
          textAlign: 'center',
          marginVertical: 5,
        }}>
        V{version}
      </Text>
    </SafeAreaView>
  );
}

export default ProfileScreen;

const styles = StyleSheet.create({
  row: {
    gap: normalize(8),
    alignItems: 'center',
  },
  image: {
    borderRadius: 90,
    alignItems: 'center',
    width: normalize(72),
    height: normalize(72),
    justifyContent: 'center',
    backgroundColor: myColors.gray5,
  },
  detailCon: {
    gap: normalize(12),
    alignItems: 'center',
  },
  name: {
    fontFamily: font[700],
    fontSize: normalize(24),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  regTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  editCon: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    flexShrink: 0,
  },
  expCon: {
    marginTop: normalize(16),
    borderRadius: normalize(4),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.lightAliceBlue,
  },
  weekTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.darkAliceBlue,
  },
  menuList: {
    marginTop: normalize(16),
    paddingBottom: normalize(70),
    backgroundColor: lightTheme.colors.background,
  },
  menuRow: {
    marginVertical: normalize(6),
    height: normalize(48),
  },
  menuTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  clubLogo: {
    width: 32,
    height: 32,
    borderRadius: 90,
  },
  listSub: {
    fontFamily: font[400],
    color: myColors.neutral,
    fontSize: normalize(13),
    lineHeight: normalize(24),
  },
  logout: {
    fontFamily: font[400],
    color: myColors.error,
    fontSize: normalize(16),
    lineHeight: normalize(24),
  },
  impersonateBanner: {
    backgroundColor: myColors.error,
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
  },
  impersonateBannerTxt: {
    fontFamily: font[600],
    color: myColors.white,
    fontSize: normalize(13),
  },
});
