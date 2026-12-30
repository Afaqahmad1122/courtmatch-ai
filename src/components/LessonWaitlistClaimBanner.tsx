import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';

interface Props {
  instructorName?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  price: number;
  claimDeadline?: string | number;
  isClaiming?: boolean;
  isDeclining?: boolean;
  offset?: number;
  onClaim: () => void;
  onDecline: () => void;
}

// Same fallback chain as the reservation waitlist banner (waitlistEvents.ts) —
// backend has been observed sending unix seconds, ms, and ISO strings across
// different waitlist endpoints.
const toDeadlineMs = (deadline?: string | number): number | null => {
  if (deadline == null) return null;
  if (typeof deadline === 'string') {
    const parsed = Date.parse(deadline);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const num = Number(deadline);
  if (!Number.isFinite(num)) return null;
  return num > 9999999999 ? num : num * 1000;
};

const formatCountdown = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}h:${mm}m:${ss}s` : `${mm}m:${ss}s`;
};

const LessonWaitlistClaimBanner: React.FC<Props> = ({
  instructorName,
  date,
  startTime,
  endTime,
  price,
  claimDeadline,
  isClaiming,
  isDeclining,
  offset = 0,
  onClaim,
  onDecline,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const busy = isClaiming || isDeclining;
  const deadlineMs = toDeadlineMs(claimDeadline);
  const dateM = date ? moment(date) : null;
  const dateLabel = dateM?.isValid() ? dateM.format('MMM D') : '';
  const timeLabel = startTime && endTime ? `${startTime} - ${endTime}` : '';
  const subtitle = [dateLabel, timeLabel].filter(Boolean).join(', ') +
    (instructorName ? ` · ${instructorName}` : '');
  const [remainingMs, setRemainingMs] = useState(() =>
    deadlineMs != null ? deadlineMs - Date.now() : null,
  );

  useEffect(() => {
    if (deadlineMs == null) return;
    setRemainingMs(deadlineMs - Date.now());
    const interval = setInterval(() => {
      setRemainingMs(deadlineMs - Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [deadlineMs]);

  return (
    <View style={[styles.container, { top: insets.top + normalize(8) + offset }]}>
      <View style={styles.topRow}>
        <View style={styles.iconWrapper}>
          <WaitlistIcon width={24} height={24} color={myColors.warningDark} />
        </View>
        <View style={styles.textWrapper}>
          <Text style={styles.title} numberOfLines={1}>
            {t('lesson_waitlist_spot_available') || 'Your spot is available!'}
          </Text>
          {remainingMs != null ? (
            <View style={styles.countdownPill}>
              <Text style={styles.countdownTxt} numberOfLines={1}>
                {`${t('claim_within') || 'Claim within'} `}
                <Text style={styles.countdownTxtBold}>{formatCountdown(remainingMs)}</Text>
              </Text>
            </View>
          ) : null}
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.actionsRow}>
        <Pressable
          style={styles.declineBtn}
          onPress={onDecline}
          disabled={busy}
          hitSlop={8}>
          {isDeclining ? (
            <ActivityIndicator size="small" color={myColors.error40} />
          ) : (
            <Text style={styles.declineBtnTxt}>{t('decline') || 'Decline'}</Text>
          )}
        </Pressable>
        <Pressable
          style={styles.claimBtn}
          onPress={onClaim}
          disabled={busy}
          hitSlop={8}>
          {isClaiming ? (
            <ActivityIndicator size="small" color={myColors.white} />
          ) : (
            <Text style={styles.claimBtnTxt} numberOfLines={1}>
              {(t('book_now_for') || 'Book Now for')} ${price.toFixed(2)}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: normalize(12),
    right: normalize(12),
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(12),
    gap: normalize(8),
    zIndex: 999,
    elevation: 8,
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(8),
  },
  iconWrapper: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.toastWarningBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrapper: {
    flex: 1,
    gap: normalize(2),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(15),
    lineHeight: normalize(24),
    color: myColors.toastText,
  },
  countdownPill: {
    alignSelf: 'flex-start',
    backgroundColor: myColors.toastWarningBg,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
  },
  countdownTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.warningDark,
  },
  countdownTxtBold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.warningDark,
  },
  subtitle: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.toastText,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  declineBtn: {
    flex: 1,
    height: normalize(40),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.error40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.error40,
  },
  claimBtn: {
    flex: 1,
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.success30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
  },
  claimBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});

export default LessonWaitlistClaimBanner;
