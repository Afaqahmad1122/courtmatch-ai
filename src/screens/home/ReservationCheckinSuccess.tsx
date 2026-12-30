import React from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SheetManager } from 'react-native-actions-sheet';
import FastImage from '@d11/react-native-fast-image';
import { BackSvg, BillSvg, CourtSvg, TickSvg } from '../../assets/icons';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { getGuestAvatarPalette, getGuestInitials } from '../checkins/guestUtils';

// Reservation-scoped counterpart to ClubCheckinFamilySuccess.tsx.
const ReservationCheckinSuccess = ({ route, navigation }: { route: any; navigation: any }) => {
  const participants: { id: string; firstName: string; lastName?: string; profileImage?: string }[] =
    route.params?.participants ?? [];
  const summary: {
    startTimeLabel?: string;
    endTimeLabel?: string;
    price?: number;
    courtName?: string;
    courtRules?: string;
  } = route.params?.summary ?? {};

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar backgroundColor={myColors.white} barStyle="dark-content" />
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.headerRow}>
          <Pressable hitSlop={20} onPress={() => navigation.goBack()}>
            <BackSvg />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Check-In: {summary.startTimeLabel}
            {summary.endTimeLabel ? ` - ${summary.endTimeLabel}` : ''}
          </Text>
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        {summary.startTimeLabel ? (
          <View style={styles.summaryCard}>
            <FastImage
              style={styles.summaryImg}
              source={require('../../assets/images/reserveInfo.png')}
            />
            <View style={styles.summaryFooter}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryTime}>
                  {summary.startTimeLabel}
                  {summary.endTimeLabel ? ` - ${summary.endTimeLabel}` : ''}
                </Text>
                {summary.price != null ? (
                  <View style={styles.summaryPriceRow}>
                    <BillSvg color={myColors.white} />
                    <Text style={styles.summaryPriceTxt}>${summary.price}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.summaryCourtRow}>
                <CourtSvg color={myColors.white} />
                <Text style={styles.summaryCourtTxt}>{summary.courtName}</Text>
                {summary.courtRules ? (
                  <Pressable
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() =>
                      SheetManager.show('court-rules-sheet', {
                        payload: { courtName: summary.courtName, rules: summary.courtRules },
                      })
                    }
                    style={styles.rulesBtn}>
                    <View style={styles.rulesInfoCircle}>
                      <Text style={styles.rulesInfoTxt}>i</Text>
                    </View>
                    <Text style={styles.rulesTxt}>Rules</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.topGroup}>
          <View style={styles.checkIcon}>
            <TickSvg width={normalize(36)} height={normalize(36)} color={myColors.white} />
          </View>
          <Text style={styles.statusTxt}>All Set!</Text>
          <Text style={styles.subTxt}>Everyone is Checked in.</Text>

          {participants.length > 0 ? (
            <View style={styles.avatarRow}>
              {participants.map((p, idx) => {
                const palette = getGuestAvatarPalette(p.firstName);
                return (
                  <View
                    key={p.id}
                    style={{ marginRight: idx === participants.length - 1 ? 0 : -normalize(16) }}>
                    {p.profileImage ? (
                      <FastImage style={styles.avatar} source={{ uri: p.profileImage }} />
                    ) : (
                      <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                        <Text style={[styles.avatarInitials, { color: palette.text }]}>
                          {getGuestInitials(p.firstName, p.lastName)}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}

          <Text style={styles.welcomeTxt}>Enjoy Your Game!</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Button
          style={styles.doneBtn}
          textStyle={styles.doneBtnTxt}
          onPress={() => navigation.popToTop()}
          title="Done"
        />
      </View>
    </SafeAreaView>
  );
};

export default ReservationCheckinSuccess;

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
    paddingBottom: normalize(16),
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingHorizontal: normalize(16),
  },
  headerTitle: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  body: {
    flex: 1,
    width: '100%',
    backgroundColor: myColors.primary,
    alignItems: 'center',
    paddingTop: normalize(16),
    paddingBottom: normalize(24),
  },
  summaryCard: {
    width: '100%',
    paddingHorizontal: normalize(16),
    borderRadius: normalize(12),
    overflow: 'hidden',
  },
  summaryImg: {
    width: '100%',
    height: normalize(110),
    borderTopLeftRadius: normalize(12),
    borderTopRightRadius: normalize(12),
  },
  summaryFooter: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: 'rgba(255,255,255,0.3)',
    borderBottomLeftRadius: normalize(12),
    borderBottomRightRadius: normalize(12),
    padding: normalize(16),
    gap: normalize(8),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTime: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.white,
  },
  summaryPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  summaryPriceTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.white,
  },
  summaryCourtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  summaryCourtTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.white,
  },
  rulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  rulesInfoCircle: {
    width: normalize(16),
    height: normalize(16),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rulesInfoTxt: {
    fontFamily: font[700],
    fontSize: normalize(10),
    color: myColors.white,
  },
  rulesTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.white,
  },
  topGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkIcon: {
    width: normalize(88),
    height: normalize(88),
    borderRadius: normalize(44),
    backgroundColor: myColors.green,
    borderWidth: normalize(6),
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    color: myColors.white,
    marginTop: normalize(16),
  },
  subTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.white,
    marginTop: normalize(4),
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(32),
  },
  avatar: {
    width: normalize(56),
    height: normalize(56),
    borderRadius: normalize(28),
    borderWidth: normalize(3),
    borderColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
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
    backgroundColor: myColors.primary,
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(16),
  },
  doneBtn: {
    width: '100%',
    backgroundColor: myColors.white,
  },
  doneBtnTxt: {
    color: myColors.primary,
  },
});
