import React, { useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../redux/hooks';
import { normalize } from '../utils/responsive';
import { getUserSocket } from '../services/socket';
import {
  getMyResourceWaitlistAction,
  claimResourceWaitlistAction,
  declineResourceWaitlistAction,
  leaveResourceWaitlistAction,
  rejoinResourceWaitlistAction,
} from '../services/V1/actions';
import { getWaitlistClaimDeadline } from '../utils/waitlistEvents';
import WaitlistClaimBanner from './WaitlistClaimBanner';
import WaitlistExpiredBanner from './WaitlistExpiredBanner';

// Mounted once at app root (App.tsx), mirrors WaitlistNotifier/LessonWaitlistNotifier
// but for the rental ("Notify Me") waitlist: GET /resource/waitlist/my returns each
// entry's status ('waitlisted' | 'pending_claim' | 'expired' | 'confirmed'); an admin
// accepting a member from the queue sets claimDeadline, which is what turns an entry
// into 'pending_claim' here. Backend emits 'waitlist:spot-available' /
// 'waitlist:spot-expired' over the per-user socket as a refetch trigger (no payload
// beyond resourceId needed client-side).
const POLL_INTERVAL_MS = 30000;

const RentalWaitlistNotifier: React.FC = () => {
  const { t } = useTranslation();
  const { isLogin } = useAppSelector(state => state.generalReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);

  const currentClub = userClubs?.find((x: any) => x.facilityId == clubInfo?.id);
  const isAdminRole = currentClub?.roleId === 4 || currentClub?.roleId === 8;
  const enabled = !!isLogin && !!clubInfo?.id && !!userInfo?.userId && !isAdminRole;

  const [availableSpot, setAvailableSpot] = useState<any>(null);
  const [expiredSpot, setExpiredSpot] = useState<any>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isRejoining, setIsRejoining] = useState(false);

  const fetchWaitlist = async () => {
    const res: any = await getMyResourceWaitlistAction();
    const list = Array.isArray(res) ? res : res?.data ?? [];
    // Auto-Book members are reserved server-side the instant a spot opens and
    // never see a claim/decline choice — this banner is Notify-Me only.
    const notifyMeOnly = list.filter((e: any) => !e?.autoBook);
    setAvailableSpot(
      notifyMeOnly.find((e: any) => e?.status === 'pending_claim' || e?.status === 'selected') ?? null,
    );
    setExpiredSpot(notifyMeOnly.find((e: any) => e?.status === 'expired') ?? null);
  };

  useEffect(() => {
    if (!enabled) {
      setAvailableSpot(null);
      setExpiredSpot(null);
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
    const onSpotChange = () => fetchWaitlist();
    socket.on('waitlist:spot-available', onSpotChange);
    socket.on('waitlist:spot-expired', onSpotChange);
    return () => {
      socket.off('waitlist:spot-available', onSpotChange);
      socket.off('waitlist:spot-expired', onSpotChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, userInfo?.userId]);

  const claimHandler = async () => {
    const resourceId = availableSpot?.resourceId;
    if (!resourceId) return;
    setIsClaiming(true);
    try {
      await claimResourceWaitlistAction(resourceId);
      Toast.show({ type: 'success', text2: t('rental_claimed_reserved') || 'Reserved!' });
      setAvailableSpot(null);
    } catch (e: any) {
      // Someone else may have claimed it first (409) — refetch so a stale
      // offer doesn't keep showing a banner for a spot that's already gone.
      Toast.show({
        type: 'error',
        text2: e?.response?.data?.message ?? t('could_not_claim_rental') ?? 'Could not claim rental',
      });
      fetchWaitlist();
    } finally {
      setIsClaiming(false);
    }
  };

  const declineHandler = async () => {
    const resourceId = availableSpot?.resourceId;
    if (!resourceId) return;
    setIsDeclining(true);
    try {
      await declineResourceWaitlistAction(resourceId);
      Toast.show({ type: 'success', text2: t('waitlist_spot_declined') || 'Spot declined' });
      setAvailableSpot(null);
    } catch (e: any) {
      Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error_occurred') ?? 'An error occurred' });
    } finally {
      setIsDeclining(false);
    }
  };

  const dismissHandler = async () => {
    const resourceId = expiredSpot?.resourceId;
    if (!resourceId) return;
    setIsDismissing(true);
    try {
      await leaveResourceWaitlistAction(resourceId);
      Toast.show({ type: 'success', text2: t('waitlist_notice_dismissed') || 'Dismissed' });
      setExpiredSpot(null);
    } catch (e: any) {
      Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error_occurred') ?? 'An error occurred' });
    } finally {
      setIsDismissing(false);
    }
  };

  const rejoinHandler = async () => {
    const resourceId = expiredSpot?.resourceId;
    if (!resourceId) return;
    setIsRejoining(true);
    try {
      await rejoinResourceWaitlistAction(resourceId);
      Toast.show({ type: 'success', text2: t('joined_the_waitlist') || 'Joined the Waitlist' });
      setExpiredSpot(null);
    } catch (e: any) {
      Toast.show({ type: 'error', text2: e?.response?.data?.message ?? t('error_occurred') ?? 'An error occurred' });
    } finally {
      setIsRejoining(false);
    }
  };

  if (!enabled) return null;

  return (
    <>
      {availableSpot ? (
        <WaitlistClaimBanner
          title={t('rental_waitlist_spot_available') || 'Your spot is available!'}
          eventName={availableSpot?.resource?.name ?? ''}
          claimDeadline={getWaitlistClaimDeadline(availableSpot)}
          isClaiming={isClaiming}
          isDeclining={isDeclining}
          onClaim={claimHandler}
          onDecline={declineHandler}
        />
      ) : null}
      {expiredSpot ? (
        <WaitlistExpiredBanner
          eventName={expiredSpot?.resource?.name ?? ''}
          isDismissing={isDismissing}
          isRejoining={isRejoining}
          offset={availableSpot ? normalize(60) : 0}
          onDismiss={dismissHandler}
          onRejoin={rejoinHandler}
        />
      ) : null}
    </>
  );
};

export default RentalWaitlistNotifier;
