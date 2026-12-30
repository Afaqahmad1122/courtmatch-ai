import React from 'react';
import { Image, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import { BackSvg } from '../../assets/icons';
import Button from '../../components/Button';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { getGuestAvatarPalette, getGuestInitials } from '../checkins/guestUtils';

const ClubCheckinFamilySuccess = ({ route, navigation }: { route: any; navigation: any }) => {
  const members: { id: string; firstName: string; profileImage?: string }[] =
    route.params?.members ?? [];
  const guests: { id: string; firstName: string; lastName?: string }[] | undefined =
    route.params?.guests;
  const guestList = guests ?? [];
  const isAllSet = guests !== undefined;
  const hasAvatars = members.length > 0 || guestList.length > 0;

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
          <Text style={styles.statusTxt}>{isAllSet ? 'All Set!' : 'Check-in Successful!'}</Text>
          {isAllSet ? (
            <Text style={styles.subtitleTxt}>
              {guestList.length > 0 ? 'Everyone is Checked in.' : 'You are Checked in.'}
            </Text>
          ) : null}

          {hasAvatars ? (
            <View style={styles.avatarRow}>
              {members.map((m, idx) => (
                <View
                  key={m.id}
                  style={{
                    marginRight:
                      idx === members.length - 1 && guestList.length === 0 ? 0 : -normalize(16),
                  }}>
                  {m.profileImage ? (
                    <FastImage style={styles.avatar} source={{ uri: m.profileImage }} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]}>
                      <ProfilePlaceholder width={normalize(48)} height={normalize(48)} />
                    </View>
                  )}
                </View>
              ))}
              {guestList.map((g, idx) => {
                const palette = getGuestAvatarPalette(g.firstName);
                return (
                  <View
                    key={g.id}
                    style={[
                      styles.avatar,
                      styles.avatarPlaceholder,
                      { backgroundColor: palette.bg },
                      { marginRight: idx === guestList.length - 1 ? 0 : -normalize(16) },
                    ]}>
                    <Text style={[styles.guestInitialsTxt, { color: palette.text }]}>
                      {getGuestInitials(g.firstName, g.lastName)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}

          <Text style={styles.welcomeTxt}>Have a Great Time!</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Button style={{ width: '100%' }} onPress={() => navigation.popToTop()} title="Done" />
      </View>
    </SafeAreaView>
  );
};

export default ClubCheckinFamilySuccess;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.white,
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
    width: '100%',
    backgroundColor: myColors.primary,
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(64),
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
  subtitleTxt: {
    fontFamily: font[400],
    fontWeight: '400',
    fontSize: normalize(16),
    color: myColors.white,
    marginTop: normalize(4),
    textAlign: 'center',
  },
  guestInitialsTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(40),
  },
  avatar: {
    width: normalize(56),
    height: normalize(56),
    borderRadius: normalize(28),
    borderWidth: normalize(4),
    borderColor: myColors.white,
  },
  avatarPlaceholder: {
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  welcomeTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.white,
    marginTop: normalize(24),
    textAlign: 'center',
  },
  footer: {
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
});
