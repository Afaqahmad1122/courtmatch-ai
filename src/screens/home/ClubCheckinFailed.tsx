import React, { useEffect, useState } from 'react';
import { Image, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackSvg } from '../../assets/icons';
import Button from '../../components/Button';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import FastImage from '@d11/react-native-fast-image';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { getFacilityMemberAction } from '../../services/V1/actions';

const ClubCheckinFailed = ({ route, navigation }: { route: any; navigation: any }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const userId = route.params?.userId;
  const [memberInfo, setMemberInfo] = useState<any>(null);

  useEffect(() => {
    const clubId = route.params?.id ?? clubInfo?.id;
    if (!clubId || !userId) return;
    getFacilityMemberAction({ clubId, userId })
      .then((res: any) => setMemberInfo(res?.config?.userInfo?.find((x: any) => x.id == userId)))
      .catch(() => setMemberInfo(null));
  }, [userId, clubInfo?.id]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={myColors.white} barStyle="dark-content" />
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable hitSlop={20} onPress={() => navigation.goBack()} style={styles.headerBack}>
            <BackSvg />
          </Pressable>
          <Text style={styles.headerTitle}>Check-In Failed!</Text>
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        <Image
          source={require('../../assets/images/denied.png')}
          style={styles.statusIcon}
          resizeMode="contain"
        />
        <Text style={styles.statusTxt}>Check-in Failed!</Text>

        {memberInfo?.profileImage ? (
          <FastImage style={styles.avatar} source={{ uri: memberInfo.profileImage }} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <ProfilePlaceholder width={normalize(192)} height={normalize(192)} />
          </View>
        )}

        <Text style={styles.nameTxt}>{memberInfo?.firstName}</Text>

        <Button
          style={styles.retryBtn}
          textStyle={styles.retryBtnTxt}
          onPress={() => navigation.replace('ClubCheckin')}
          title="Try Again"
        />
      </View>
    </SafeAreaView>
  );
};

export default ClubCheckinFailed;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.error40,
  },
  header: {
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    borderBottomLeftRadius: normalize(16),
    borderBottomRightRadius: normalize(16),
  },
  headerRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBack: {
    position: 'absolute',
    left: normalize(16),
    top: '50%',
    marginTop: -normalize(16),
  },
  headerTitle: {
    fontFamily: font[800],
    fontWeight: '800',
    fontSize: normalize(20),
    color: myColors.error40,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(24),
    paddingBottom: normalize(24),
  },
  statusIcon: {
    width: normalize(80),
    height: normalize(80),
  },
  statusTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.white,
    marginTop: normalize(8),
  },
  avatar: {
    width: normalize(192),
    height: normalize(192),
    borderRadius: normalize(96),
    borderWidth: normalize(4),
    borderColor: myColors.neutral90,
    marginTop: normalize(40),
  },
  avatarPlaceholder: {
    width: normalize(192),
    height: normalize(192),
    borderRadius: normalize(96),
    borderWidth: normalize(4),
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    marginTop: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  nameTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    color: myColors.white,
    textAlign: 'center',
    marginTop: normalize(16),
  },
  retryBtn: {
    width: normalize(156),
    backgroundColor: myColors.white,
    marginVertical: 0,
    marginTop: normalize(24),
    alignSelf: 'center',
  },
  retryBtnTxt: {
    color: myColors.primary,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
});
