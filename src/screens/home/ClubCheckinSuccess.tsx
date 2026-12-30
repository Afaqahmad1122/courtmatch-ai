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

const ClubCheckinSuccess = ({ route, navigation }: { route: any; navigation: any }) => {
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
          <Text style={styles.headerTitle}>Checked-In!</Text>
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        <View style={styles.topGroup}>
          <Image
            source={require('../../assets/images/check.png')}
            style={styles.statusIcon}
            resizeMode="contain"
          />
          <Text style={styles.statusTxt}>Check-in Successful!</Text>

          {memberInfo?.profileImage ? (
            <FastImage style={styles.avatar} source={{ uri: memberInfo.profileImage }} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <ProfilePlaceholder width={normalize(140)} height={normalize(140)} />
            </View>
          )}

          <Text style={styles.welcomeTxt}>Welcome</Text>
          <Text style={styles.nameTxt}>{memberInfo?.firstName} {memberInfo?.lastName}</Text>
        </View>

        <View style={styles.bottomGroup}>
          <Text style={styles.questionTxt}>Do you have Guests?</Text>
          <View style={styles.choiceRow}>
            <Button
              style={styles.choiceBtn}
              textStyle={styles.choiceBtnTxt}
              onPress={() => navigation.replace('ClubAddGuests', route.params)}
              title="Yes, Add Guests"
            />
            <Button
              style={styles.choiceBtn}
              textStyle={styles.choiceBtnTxt}
              onPress={() =>
                navigation.replace('ClubCheckinFamilySuccess', { members: [], guests: [] })
              }
              title="No, Continue"
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default ClubCheckinSuccess;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.primary,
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
    color: myColors.success30,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(24),
    paddingBottom: normalize(24),
  },
  topGroup: {
    alignItems: 'center',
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
    width: normalize(140),
    height: normalize(140),
    borderRadius: normalize(70),
    borderWidth: normalize(4),
    borderColor: myColors.white,
    marginTop: normalize(40),
  },
  avatarPlaceholder: {
    width: normalize(140),
    height: normalize(140),
    borderRadius: normalize(70),
    borderWidth: normalize(4),
    borderColor: myColors.white,
    backgroundColor: myColors.white,
    marginTop: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  welcomeTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.white,
    marginTop: normalize(24),
  },
  nameTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    color: myColors.white,
    textAlign: 'center',
    marginTop: normalize(4),
  },
  bottomGroup: {
    width: '100%',
    alignItems: 'center',
  },
  questionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.white,
    textAlign: 'center',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: normalize(12),
    width: '100%',
    marginTop: normalize(16),
  },
  choiceBtn: {
    flex: 1,
    backgroundColor: myColors.white,
    borderWidth: normalize(1),
    borderColor: myColors.primary,
  },
  choiceBtnTxt: {
    color: myColors.primary,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
});
