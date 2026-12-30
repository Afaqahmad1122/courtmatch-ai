import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../redux/hooks';
import { getUserSocket } from '../services/socket';
import {
  getMyLessonWaitlistAction,
  claimLessonWaitlistAction,
  declineLessonWaitlistAction,
} from '../services/V1/actions';
import { getWaitlistClaimDeadline } from '../utils/waitlistEvents';
import LessonWaitlistClaimBanner from './LessonWaitlistClaimBanner';
import LessonWaitlistClaimPaymentModal, { ClaimPaymentBody } from './LessonWaitlistClaimPaymentModal';

const POLL_INTERVAL_MS = 30000;
const FREE_PRICE_THRESHOLD = 0.5;

// Mounted once at app root (App.tsx), mirrors WaitlistNotifier's court-reservation
// polling but for the "Request a Lesson" waitlist. Backend confirmed
// 'waitlist:spot-available' carries no payload for lessons — it's purely a
// trigger to refetch GET /facility/lesson-waitlist/my for the matched slot.
const LessonWaitlistNotifier: React.FC = () => {
  const { t } = useTranslation();
  const { isLogin } = useAppSelector(state => state.generalReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);

  const currentClub = userClubs?.find((x: any) => x.facilityId == clubInfo?.id);
  const isAdminRole = currentClub?.roleId === 4 || currentClub?.roleId === 8;
  const enabled = !!isLogin && !!clubInfo?.id && !!userInfo?.userId && !isAdminRole;

  const [waitlist, setWaitlist] = useState<any>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const prevStatusRef = useRef<string | undefined>(undefined);

  const fetchWaitlist = async () => {
    const res: any = await getMyLessonWaitlistAction();
    const data = res?.data;
    const entry = Array.isArray(data) ? data[0] ?? null : data ?? null;

    if (prevStatusRef.current === 'pending' && entry?.status === 'fulfilled' && entry?.mode === 'autobook') {
      Toast.show({ type: 'success', text2: t('lesson_waitlist_autobooked') || 'Your lesson was auto-booked!' });
    }
    prevStatusRef.current = entry?.status;
    setWaitlist(entry);
  };

  useEffect(() => {
    if (!enabled) {
      setWaitlist(null);
      return;
    }
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    const poll = async () => {
      if (cancelled) return;
      await fetchWaitlist();
    };
    const startPolling = () => {
      if (interval) return;
      poll();
      interval = setInterval(poll, POLL_INTERVAL_MS);
    };
    const stopPolling = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };
    if (AppState.currentState === 'active') startPolling();
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') startPolling();
      else stopPolling();
    });
    return () => {
      cancelled = true;
      stopPolling();
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, clubInfo?.id, userInfo?.userId]);

  useEffect(() => {
    if (!enabled || !userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onSpotAvailable = () => fetchWaitlist();
    socket.on('waitlist:spot-available', onSpotAvailable);
    return () => {
      socket.off('waitlist:spot-available', onSpotAvailable);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, userInfo?.userId]);

  const submitClaim = async (body?: ClaimPaymentBody) => {
    if (!waitlist?.id) return;
    setIsClaiming(true);
    try {
      const res: any = await claimLessonWaitlistAction(waitlist.id, body);
      if (res && !res.error) {
        Toast.show({ type: 'success', text2: t('spot_claimed') || "You're in! Spot claimed." });
        setShowPaymentModal(false);
        setWaitlist(null);
      } else {
        Toast.show({ type: 'error', text2: res?.error || t('error_occurred') || 'An error occurred' });
      }
    } finally {
      setIsClaiming(false);
    }
  };

  const claimHandler = () => {
    const price = Number(waitlist?.matchedPrice ?? 0);
    if (price < FREE_PRICE_THRESHOLD) {
      submitClaim();
    } else {
      setShowPaymentModal(true);
    }
  };

  const declineHandler = async () => {
    if (!waitlist?.id) return;
    setIsDeclining(true);
    try {
      const res = await declineLessonWaitlistAction(waitlist.id);
      if (res) {
        Toast.show({ type: 'success', text2: t('waitlist_spot_declined') || 'Spot declined' });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
      setWaitlist(null);
    } finally {
      setIsDeclining(false);
    }
  };

  if (!enabled) return null;

  const isClaimOffered = waitlist?.status === 'claim_offered' && waitlist?.mode === 'notify';

  return (
    <>
      {isClaimOffered ? (
        <LessonWaitlistClaimBanner
          instructorName={waitlist?.matchedInstructorName}
          date={waitlist?.matchedDate}
          startTime={waitlist?.matchedStartTime}
          endTime={waitlist?.matchedEndTime}
          price={Number(waitlist?.matchedPrice ?? 0)}
          claimDeadline={getWaitlistClaimDeadline(waitlist)}
          isClaiming={isClaiming}
          isDeclining={isDeclining}
          onClaim={claimHandler}
          onDecline={declineHandler}
        />
      ) : null}
      <LessonWaitlistClaimPaymentModal
        visible={showPaymentModal}
        price={Number(waitlist?.matchedPrice ?? 0)}
        userId={userInfo?.userId}
        isSubmitting={isClaiming}
        onClose={() => setShowPaymentModal(false)}
        onConfirm={submitClaim}
      />
    </>
  );
};

export default LessonWaitlistNotifier;
