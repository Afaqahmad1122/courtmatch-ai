import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { useLanguageStyles } from '../constants/golobalStyle';
import { ClockLinearSvg, InfoGlyphSvg, TickSvg, WarningCircleSvg } from '../assets/icons';

export type FreeSessionStatus = {
  enabled: boolean;
  perDay: number;
  used: number;
  remaining: number;
  maxMinutes: number | null;
  backToBack: boolean;
  incrementMinutes: number;
  sessions: { id: number; startTime: string; endTime: string }[];
};

export const formatFreeSessionMax = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
};

interface Props {
  status: FreeSessionStatus;
  checked: boolean;
  isToday: boolean;
  onToggle: () => void;
}

const FreeSessionCard = ({ status, checked, isToday, onToggle }: Props) => {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const disabled = Number(status.remaining) <= 0;
  const noun = t(Number(status.perDay) === 1 ? 'free_session' : 'free_sessions');

  return (
    <View style={styles.card}>
      <View>
        <Pressable
          disabled={disabled}
          onPress={onToggle}
          style={[styles.titleRow, { flexDirection: langStyle.flexDirection }]}>
          <View style={styles.checkboxWrap}>
            <View
              style={[
                styles.checkbox,
                checked && styles.checkboxOn,
                disabled && styles.checkboxDisabled,
              ]}>
              {checked ? <TickSvg color={myColors.white} /> : null}
            </View>
          </View>
          <Text style={styles.gift}>🎁</Text>
          <Text style={styles.title}>
            {t(isToday ? 'free_session_available_today' : 'free_session_available_day', {
              remaining: Number(status.remaining),
              total: Number(status.perDay),
              noun,
            })}
          </Text>
        </Pressable>
        <Text style={styles.desc}>{t('free_session_included')}</Text>
      </View>

      <View style={[styles.chipRow, { flexDirection: langStyle.flexDirection }]}>
        {Number(status.maxMinutes) > 0 && (
          <View style={[styles.chip, { flexDirection: langStyle.flexDirection }]}>
            <ClockLinearSvg
              width={normalize(16)}
              height={normalize(16)}
              color={myColors.success30}
            />
            <Text style={styles.chipTxt}>
              {t('free_session_max_per_session', {
                time: formatFreeSessionMax(Number(status.maxMinutes)),
              })}
            </Text>
          </View>
        )}
        <View style={[styles.chip, { flexDirection: langStyle.flexDirection }]}>
          <WarningCircleSvg
            width={normalize(16)}
            height={normalize(16)}
            color={myColors.success30}
          />
          <Text style={styles.chipTxt}>
            {t(status.backToBack ? 'back_to_back_allowed' : 'no_back_to_back')}
          </Text>
        </View>
      </View>
    </View>
  );
};

export const FreeSessionNotice = ({ message }: { message: string }) => {
  const langStyle = useLanguageStyles();
  return (
    <View style={[styles.notice, { flexDirection: langStyle.flexDirection }]}>
      <View style={styles.noticeIcon}>
        <InfoGlyphSvg width={normalize(24)} height={normalize(24)} />
      </View>
      <Text style={styles.noticeTxt}>{message}</Text>
    </View>
  );
};

export default FreeSessionCard;

const styles = StyleSheet.create({
  card: {
    gap: normalize(4),
    padding: normalize(16),
    borderRadius: normalize(4),
    backgroundColor: myColors.success95,
  },
  titleRow: {
    alignItems: 'center',
    gap: normalize(4),
  },
  checkboxWrap: {
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: normalize(20),
    height: normalize(20),
    borderWidth: 1.5,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: myColors.neutral,
  },
  checkboxOn: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary,
  },
  checkboxDisabled: {
    opacity: 0.4,
  },
  gift: {
    fontSize: normalize(20),
    lineHeight: normalize(24),
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.success30,
  },
  desc: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.success30,
  },
  chipRow: {
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  chip: {
    height: normalize(32),
    gap: normalize(4),
    alignItems: 'center',
    paddingHorizontal: normalize(8),
    borderWidth: 1,
    borderRadius: normalize(4),
    borderColor: myColors.success80,
    backgroundColor: myColors.white,
  },
  chipTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.success30,
  },
  notice: {
    gap: normalize(10),
    alignItems: 'flex-start',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.infoBg,
  },
  noticeIcon: {
    width: normalize(24),
    height: normalize(24),
    borderWidth: 1,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: myColors.infoIconBorder,
    backgroundColor: myColors.infoIconBg,
  },
  noticeTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
});
