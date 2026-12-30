import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, Linking } from 'react-native';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import { initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { useAppSelector } from '../redux/hooks';
import { normalize } from '../utils/responsive';
import { getUserSocket } from '../services/socket';
import {
  getAvailableWaitlistSpotAction,
  getExpiredWaitlistSpotAction,
  claimWaitlistSpotAction,
  declineWaitlistSpotAction,
  dismissExpiredWaitlistSpotAction,
  joinEventWaitlistAction,
} from '../services/V1/actions';
import {
  getWaitlistEventId,
  getWaitlistClaimDeadline,
  getWaitlistEventName,
  getWaitlistEventStartDate,
  getWaitlistEventEndDate,
} from '../utils/waitlistEvents';
import { emitWaitlistRemoved } from '../utils/waitlistBus';
import { getClaimPayment } from '../utils/waitlistPayment';
import { useWaiverGate } from '../hooks/useWaiverGate';
import WaitlistClaimBanner from './WaitlistClaimBanner';
import WaitlistExpiredBanner from './WaitlistExpiredBanner';

// Backend action codes delivered inside the generic 'notification' socket
// event's payload (data.actionCode) — REJECTED fires when an admin
// denies/removes a waitlist entry, LEFT fires when a member leaves from
// another device/session.
const NOTIF_EVENT_WAITLIST_REJECTED = 'NOTIF_EVENT_WAITLIST_REJECTED';
const NOTIF_EVENT_WAITLIST_LEFT = 'NOTIF_EVENT_WAITLIST_LEFT';

// Mounted once at app root (App.tsx). Mirrors the web app's Layout.tsx
// polling: every 30s, while logged in and not an admin, checks whether a
// waitlisted spot opened up ("notify me first" members only — auto-book
// members are silently enrolled server-side and never appear here) or a
// previously offered spot expired unclaimed.
const POLL_INTERVAL_MS = 30000;

const WaitlistNotifier: React.FC = () => {
  const { t } = useTranslation();
  const { isLogin } = useAppSelector(state => state.generalReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);

  const currentClub = userClubs?.find(
    (x: any) => x.facilityId == clubInfo?.id,
  );
  const isAdminRole =
    currentClub?.roleId === 4 || currentClub?.roleId === 8;
  const enabled = !!isLogin && !!clubInfo?.id && !!userInfo?.userId && !isAdminRole;

  const [availableSpot, setAvailableSpot] = useState<any>(null);
  const [expiredSpot, setExpiredSpot] = useState<any>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isRejoining, setIsRejoining] = useState(false);
  const resolvedEventIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!enabled) {
      setAvailableSpot(null);
      setExpiredSpot(null);
      return;
    }
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    const poll = async () => {
      const [availRes, expiredRes]: any = await Promise.all([
        getAvailableWaitlistSpotAction(),
        getExpiredWaitlistSpotAction(),
      ]);
      if (cancelled) return;
      const availList = availRes?.data?.data ?? [];
      const expiredList = expiredRes?.data?.data ?? [];
      const nextAvailable = availList?.[0] ?? null;
      const nextAvailableId = getWaitlistEventId(nextAvailable);
      // resolvedEventIdsRef only needs to suppress the specific offer we just
      // acted on until the backend catches up - once the server stops
      // returning that event (or returns nothing/a different one), drop it so
      // a genuinely new offer for the same event later isn't silently eaten.
      resolvedEventIdsRef.current.forEach(id => {
        if (id !== nextAvailableId) resolvedEventIdsRef.current.delete(id);
      });
      setAvailableSpot(
        nextAvailableId != null && resolvedEventIdsRef.current.has(nextAvailableId)
          ? null
          : nextAvailable,
      );
      setExpiredSpot(expiredList?.[0] ?? null);
    };
    // Only poll while the app is actually foregrounded — otherwise this
    // keeps firing every 30s in the background for no reason (battery/network).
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
    if (AppState.currentState === 'active') {
      startPolling();
    }
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        startPolling();
      } else {
        stopPolling();
      }
    });
    return () => {
      cancelled = true;
      stopPolling();
      subscription.remove();
    };
  }, [enabled, clubInfo?.id, userInfo?.userId]);

  // Real-time: an admin removing/rejecting a member's waitlist entry (or the
  // member leaving from another device) pushes over the same per-user socket
  // already used for chat (see navigation/index.tsx) — no polling needed for
  // this specific case.
  useEffect(() => {
    if (!enabled || !userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);

    const onNotification = (data: any) => {
      const eventId = data?.socketData?.eventId ?? data?.eventId;
      if (data?.actionCode === NOTIF_EVENT_WAITLIST_REJECTED) {
        if (eventId != null) emitWaitlistRemoved(eventId);
        Toast.show({
          type: 'error',
          text1: data?.subject || t('waitlist_request_rejected') || 'Waitlist Request Rejected',
          text2:
            data?.body ||
            t('waitlist_request_rejected_desc') ||
            'Your waitlist request has been rejected.',
        });
      } else if (data?.actionCode === NOTIF_EVENT_WAITLIST_LEFT) {
        if (eventId != null) emitWaitlistRemoved(eventId);
      }
    };

    socket.on('notification', onNotification);
    return () => {
      socket.off('notification', onNotification);
    };
  }, [enabled, userInfo?.userId, t]);

  // The actual claim (payment included) only runs once any required waiver is
  // signed - claiming a spot enrolls the member the same as a direct Enroll,
  // so it needs the same waiver gate ProgramCard uses for direct enrollment.
  const proceedToClaim = async () => {
    const eventId = getWaitlistEventId(availableSpot);
    if (!eventId) return;
    setIsClaiming(true);
    try {
      const res: any = await claimWaitlistSpotAction(eventId);
      if (!res || res.error) {
        const msg = String(res?.error ?? '');
        const isTaken =
          res?.statusCode === 409 ||
          /no longer available|already (been )?claimed|someone else/i.test(msg);
        if (isTaken) {
          Toast.show({
            type: 'warning',
            text1: t('waitlist_spot_taken') || 'Spot no longer available',
            text2:
              t('waitlist_spot_taken_desc') ||
              'Someone else just claimed this spot.',
          });
          resolvedEventIdsRef.current.add(eventId);
          setAvailableSpot(null);
          return;
        }
        Toast.show({
          type: 'error',
          text2: res?.error || t('error_occurred') || 'An error occurred',
        });
        return;
      }

      const body = res?.data ?? res;
      const payment = getClaimPayment(body ?? res);

      if (payment?.paymentIntent) {
        const { error: initError } = await initPaymentSheet({
          merchantDisplayName: 'CourtMatch',
          returnURL: 'courtmatch://payment',
          paymentIntentClientSecret: payment.paymentIntent,
          applePay: { merchantCountryCode: 'US' },
          allowsDelayedPaymentMethods: false,
          defaultBillingDetails: {
            name: userInfo?.firstName,
            email: userInfo?.email,
          },
        });
        if (initError) {
          Toast.show({ type: 'error', text2: initError.message });
          return;
        }

        const { error: presentError } = await presentPaymentSheet();
        if (presentError) {
          if (presentError.code !== 'Canceled') {
            // The payment sheet itself failed after Stripe may already have
            // processed the charge (ambiguous outcome) - the same claim call
            // now returns the same still-open PaymentIntent (server-side
            // idempotent reuse), so retrying is safe and won't double-charge.
            Toast.show({ type: 'error', text2: presentError.message });
          }
          return;
        }
      } else if (payment?.checkoutUrl) {
        // Payment finishes in the browser, so the app can't confirm it - leave
        // the banner up and let the next poll resolve the spot.
        try {
          await Linking.openURL(payment.checkoutUrl);
          Toast.show({
            type: 'info',
            text2:
              t('finish_payment_in_browser') ||
              'Finish the payment in your browser to claim this spot.',
          });
        } catch (e) {
          Toast.show({ type: 'error', text2: t('payment_failed') || 'Payment failed' });
        }
        return;
      } else if (payment || body?.requiresPayment) {
        Toast.show({ type: 'error', text2: t('payment_failed') || 'Payment failed' });
        return;
      }

      Toast.show({
        type: 'success',
        text2: t('spot_claimed') || "You're in! Spot claimed.",
      });
      resolvedEventIdsRef.current.add(eventId);
      setAvailableSpot(null);
    } finally {
      setIsClaiming(false);
    }
  };

  const waiverGate = useWaiverGate({
    eventId: getWaitlistEventId(availableSpot),
    userId: userInfo?.userId,
    firstName: userInfo?.firstName,
    lastName: userInfo?.lastName,
    email: userInfo?.email,
    phone: userInfo?.phone,
    gender: userInfo?.gender,
    dob: userInfo?.dob,
    facilityId: clubInfo?.id,
    clubName: clubInfo?.name,
    skip: !availableSpot,
    onProceed: proceedToClaim,
  });

  const declineHandler = async () => {
    const eventId = getWaitlistEventId(availableSpot);
    if (!eventId) return;
    setIsDeclining(true);
    try {
      const res: any = await declineWaitlistSpotAction(eventId);
      if (res) {
        Toast.show({
          type: 'success',
          text2: t('waitlist_spot_declined') || 'Spot declined',
        });
        resolvedEventIdsRef.current.add(eventId);
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
      setAvailableSpot(null);
    } finally {
      setIsDeclining(false);
    }
  };

  const dismissHandler = async () => {
    const eventId = getWaitlistEventId(expiredSpot);
    if (!eventId) return;
    setIsDismissing(true);
    try {
      const res: any = await dismissExpiredWaitlistSpotAction(eventId);
      if (res) {
        Toast.show({
          type: 'success',
          text2: t('waitlist_notice_dismissed') || 'Dismissed',
        });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
      setExpiredSpot(null);
    } finally {
      setIsDismissing(false);
    }
  };

  const rejoinHandler = async () => {
    const eventId = getWaitlistEventId(expiredSpot);
    if (!eventId || !userInfo?.userId) return;
    setIsRejoining(true);
    try {
      const res: any = await joinEventWaitlistAction({
        eventId,
        userIds: [userInfo.userId],
        autoBook: false,
      });
      if (res && !res.error) {
        // Rejoining means a new offer for this event should be shown again,
        // not silently suppressed by a stale decline/claim from before.
        resolvedEventIdsRef.current.delete(eventId);
        Toast.show({
          type: 'success',
          text2: t('joined_the_waitlist') || 'Joined the Waitlist',
        });
        setExpiredSpot(null);
      } else {
        Toast.show({
          type: 'error',
          text2: res?.error || t('error_occurred') || 'An error occurred',
        });
      }
    } finally {
      setIsRejoining(false);
    }
  };

  if (!enabled) return null;

  return (
    <>
      {availableSpot ? (
        <WaitlistClaimBanner
          eventName={getWaitlistEventName(availableSpot)}
          startDate={getWaitlistEventStartDate(availableSpot)}
          endDate={getWaitlistEventEndDate(availableSpot)}
          claimDeadline={getWaitlistClaimDeadline(availableSpot)}
          isClaiming={isClaiming || waiverGate.checkingWaiver}
          isDeclining={isDeclining}
          onClaim={waiverGate.gate}
          onDecline={declineHandler}
        />
      ) : null}
      {expiredSpot ? (
        <WaitlistExpiredBanner
          eventName={getWaitlistEventName(expiredSpot)}
          isDismissing={isDismissing}
          isRejoining={isRejoining}
          offset={availableSpot ? normalize(60) : 0}
          onDismiss={dismissHandler}
          onRejoin={rejoinHandler}
        />
      ) : null}
      {waiverGate.WaiverModal}
    </>
  );
};

export default WaitlistNotifier;
