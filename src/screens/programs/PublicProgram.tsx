import React, { useCallback, useEffect, useRef, useState } from 'react';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { normalize } from '../../utils/responsive';
import { getPublicProgramAction } from '../../services/V1/actions';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BillSvg, ChartSvg, PeopleSvg, ProgramCalendarSvg } from '../../assets/icons';
import FastImage from '@d11/react-native-fast-image';
import { getGuestAvatarPalette, getGuestInitials } from '../checkins/guestUtils';
import { calendarAssetsHandler, sportColors } from '../../constants/data';
import { useAppSelector } from '../../redux/hooks';

const attendeeName = (a: any) =>
  a?.name ?? ([a?.firstName, a?.lastName].filter(Boolean).join(' ') || 'Guest');
const attendeeImage = (a: any) => a?.profileImage ?? a?.avatar ?? a?.image ?? null;

export default function PublicProgram({ route }: any) {
  const { token } = route.params ?? {};
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const langStyle = useLanguageStyles();
  const navigation = useNavigation();
  const { sports } = useAppSelector(state => state.clubReducer);

  const [loading, setLoading] = useState(true);
  const [programItem, setProgramItem] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [navigating, setNavigating] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);

  const fetchProgram = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setErrorMessage('');
    try {
      const data = await getPublicProgramAction(token);
      if (data) {
        setProgramItem(data);
      } else {
        setErrorMessage('Link Expired');
      }
    } catch (err: any) {
      const desc = err?.description;
      const raw =
        (Array.isArray(desc) ? desc.join(', ') : desc) ||
        err?.message ||
        (typeof err === 'string' ? err : '');
      setErrorMessage(/not been published/i.test(raw) ? 'Not Available Yet' : raw || 'Link Expired');
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchProgram();
  }, [fetchProgram]);

  
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      fetchProgram({ silent: true });
    }, [fetchProgram]),
  );

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title={t('programs')} icon="back" />
        <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (errorMessage) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title={t('programs')} icon="back" />
        <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1, paddingHorizontal: normalize(24), gap: normalize(16) }}>
          <Text style={[styles.clubTxt, { textAlign: 'center' }]}>{errorMessage}</Text>
          <Button title="Retry" onPress={fetchProgram} style={{ minWidth: normalize(140) }} />
        </View>
      </SafeAreaView>
    );
  }

  const hasCapacity = !!programItem?.capacity;
  const soldOut = hasCapacity && (programItem?.remaining ?? 0) <= 0;
  const sportColor = sportColors.find(x => x.sportId == programItem?.sportId);
  const sportName = programItem?.sportName || sports?.find((x: any) => x.id == programItem?.sportId)?.name || '';
  const { icon: sportIcon } = calendarAssetsHandler(programItem?.sportId);

  const opensAt = programItem?.earlySignupLimitEnabled
    ? moment(programItem?.startDateString)
        .subtract(programItem?.earlySignupDaysBefore || 0, 'days')
        .subtract(programItem?.earlySignupHoursBefore || 0, 'hours')
    : null;
  const signupNotOpen = !!opensAt && moment().isBefore(opensAt);

  const handleEnrollPress = () => {
    if (navigating) return;
    if (signupNotOpen) {
      Toast.show({
        type: 'info',
        text2: t('signup_opens_on', { date: opensAt!.format('MMM DD, hh:mm A') }),
      });
      return;
    }
    setNavigating(true);
    (navigation as any).navigate('PublicProgramEnroll', { token });
    setTimeout(() => setNavigating(false), 800);
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={programItem?.name} icon="back" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ paddingTop: normalize(16), paddingHorizontal: normalize(16) }}>
        <View style={styles.coverImgWrap}>
          <FastImage
            style={styles.coverImg}
            source={
              programItem?.imageLinks?.files?.[0]?.link
                ? { uri: programItem?.imageLinks?.files?.[0]?.link }
                : require('../../assets/images/program.png')
            }
          />
        </View>

        <View style={{ marginVertical: normalize(8) }}>
          <Text style={styles.clubTxt} numberOfLines={2} ellipsizeMode="tail">
            {programItem?.name}
          </Text>

          {!!sportName && (
            <View style={styles.sportBadgeRow}>
              <View
                style={[styles.sportBadge, { backgroundColor: sportColor?.bgColor || myColors.neutral95 }]}>
                {sportIcon}
                <Text style={[styles.sportBadgeTxt, { color: sportColor?.textColor || myColors.neutral30 }]}>
                  {sportName}
                </Text>
              </View>
            </View>
          )}

          <View style={{ marginTop: normalize(16) }}>
            <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <ProgramCalendarSvg />
              <Text style={styles.baseRowTxt}>
                {moment(programItem?.startDateString).format('ddd, MMM DD · hh:mm A ')}
                {' - '}
                {moment(programItem?.endDateString).format(' hh:mm A')}
              </Text>
            </View>

            {(programItem?.levelMinId || programItem?.levelMaxId) && (
              <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <ChartSvg />
                <Text style={styles.baseRowTxt}>
                  NTRP {programItem?.levelMinId ? programItem.levelMinId + ' - ' : ''}
                  {programItem?.levelMaxId ?? ''}
                </Text>
              </View>
            )}
          </View>

          {!!programItem?.description && (
            <View style={{ marginTop: normalize(16) }}>
              <Text style={styles.headTitle}>{t('about')}</Text>
              <Text style={styles.descTxt}>
                {descExpanded || programItem.description.length <= 300
                  ? programItem.description
                  : `${programItem.description.slice(0, 300)}...`}
              </Text>
              {programItem.description.length > 300 && (
                <TouchableOpacity onPress={() => setDescExpanded(v => !v)}>
                  <Text style={styles.descToggleTxt}>{descExpanded ? 'Less' : 'More'}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.enrollBox}>
            <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <BillSvg />
              <Text style={styles.priceTxt}>${programItem?.cost}</Text>
            </View>
            <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <PeopleSvg />
              <Text style={styles.baseRowTxt}>
                {hasCapacity
                  ? `${programItem?.remaining} - ${programItem?.capacity} ${t('remained')}`
                  : t('unlimited')}
              </Text>
            </View>

            <Button
              title={
                soldOut
                  ? 'Program Full'
                  : signupNotOpen
                  ? t('opens_on', { date: opensAt!.format('MMM DD') })
                  : t('enroll')
              }
              isLoading={navigating}
              disabled={soldOut}
              onPress={handleEnrollPress}
            />
          </View>

          {programItem?.instructorName && (
            <View style={{ marginTop: normalize(24) }}>
              <Text style={styles.headTitle}>{t('instructor')}</Text>
              <View
                style={[styles.row, { flexDirection: langStyle.flexDirection, marginTop: normalize(8) }]}>
                <FastImage
                  source={{
                    uri:
                      programItem.instructorImage ??
                      'https://www.gravatar.com/avatar/2c7d99fe281ecd3bcd65ab915bac6dd5?s=250',
                  }}
                  style={styles.managerImg}
                />
                <Text style={styles.managerTxt}>{programItem.instructorName}</Text>
              </View>
            </View>
          )}

          {programItem?.attendees?.length > 0 && (
            <View style={{ marginTop: normalize(24) }}>
              <Text style={styles.headTitle}>{t('attendees')}</Text>
              <View style={styles.attendeesGrid}>
                {programItem.attendees.map((a: any, index: number) => {
                  const name = attendeeName(a);
                  const image = attendeeImage(a);
                  const palette = getGuestAvatarPalette(a?.firstName ?? name);
                  return (
                    <View key={a?.id ?? a?.userId ?? index} style={styles.attendeeItem}>
                      {image ? (
                        <FastImage source={{ uri: image }} style={styles.attendeeAvatar} />
                      ) : (
                        <View
                          style={[styles.attendeeAvatar, styles.attendeeInitialsWrap, { backgroundColor: palette.bg }]}>
                          <Text style={[styles.attendeeInitialsTxt, { color: palette.text }]}>
                            {getGuestInitials(a?.firstName ?? name.split(' ')[0], a?.lastName ?? name.split(' ')[1])}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.attendeeName} numberOfLines={1}>
                        {name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  coverImgWrap: {
    width: '100%',
    position: 'relative',
  },
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    height: normalize(184),
    borderRadius: normalize(6),
  },
  clubTxt: {
    fontFamily: font[800],
    fontSize: normalize(20),
    lineHeight: normalize(26),
    color: myColors.neutral40,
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
  enrollBox: {
    marginTop: normalize(24),
    padding: normalize(16),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
    gap: normalize(8),
  },
  descTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginTop: normalize(6),
  },
  descToggleTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
    marginTop: normalize(4),
  },
  attendeesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: normalize(12),
    gap: normalize(12),
  },
  attendeeItem: {
    width: normalize(64),
    alignItems: 'center',
    gap: normalize(4),
  },
  attendeeAvatar: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(24),
  },
  attendeeInitialsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendeeInitialsTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
  },
  attendeeName: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
    textAlign: 'center',
  },
  sportBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  sportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
  },
  sportBadgeTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.primary,
  },
});
