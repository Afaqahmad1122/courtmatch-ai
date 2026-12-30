import React, {useEffect, useMemo, useRef, useState} from 'react';
import Toast from 'react-native-toast-message';
import {getWaiverEnrollmentAction, signWaiverAction} from '../services/V1/actions';
import SignWaiverModal, {SignaturePayload} from '../screens/checkins/SignWaiverModal';

// Shared across every card/screen in the app for the lifetime of the process —
// same eventId+userId pair is checked at most once until the waiver is signed
// (cache is cleared for that key right after a successful sign).
const waiverCache = new Map<string, any>();
const waiverPending = new Map<string, Promise<any>>();
const waiverLookupFailed = new Set<string>();

export const resolveWaiver = (
  eventId: number,
  userId: number,
  signal?: AbortSignal,
  forceRefresh?: boolean,
) => {
  const key = `${eventId}-${userId}`;
  if (!forceRefresh && waiverCache.has(key)) {
    return Promise.resolve(waiverCache.get(key));
  }
  if (!waiverPending.has(key)) {
    waiverPending.set(
      key,
      getWaiverEnrollmentAction({eventId, userId, signal})
        .then(enrollment => {
          waiverLookupFailed.delete(key);
          const waiver = enrollment?.required ? enrollment.waivers?.[0] ?? null : null;
          waiverCache.set(key, waiver);
          return waiver;
        })
        .catch(() => {
          waiverLookupFailed.add(key);
          return null;
        })
        .finally(() => {
          waiverPending.delete(key);
        }),
    );
  }
  return waiverPending.get(key)!;
};

export const markWaiverSigned = (eventId: number, userId: number) => {
  waiverCache.set(`${eventId}-${userId}`, null);
};

interface UseWaiverGateArgs {
  eventId?: number;
  userId?: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  gender?: string;
  dob?: string;
  facilityId?: number;
  clubName?: string;
  // true once the user is already enrolled (or the path doesn't apply) — the
  // check is skipped entirely and any previously-shown pending waiver clears.
  skip?: boolean;
  // Pre-fetch on mount (for screens that show a "sign waiver" hint before the
  // user taps enroll). Leave false for list cards — those check on-demand,
  // right when the user taps Enroll, to avoid firing one request per visible
  // card.
  eager?: boolean;
  // What to run once we know no waiver is pending (either it was never
  // required, or the user just signed it).
  onProceed: () => void | Promise<void>;
}

export function useWaiverGate({
  eventId,
  userId,
  firstName,
  lastName,
  email,
  phone,
  gender,
  dob,
  facilityId,
  clubName,
  skip,
  eager,
  onProceed,
}: UseWaiverGateArgs) {
  const [pendingWaiver, setPendingWaiver] = useState<any>(null);
  const [showWaiverModal, setShowWaiverModal] = useState(false);
  const [checkingWaiver, setCheckingWaiver] = useState(false);
  const [signingWaiver, setSigningWaiver] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const skipProceedRef = useRef(false);

  const cacheKey = !skip && eventId && userId ? `${eventId}-${userId}` : null;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (skip) {
      setPendingWaiver(null);
    }
  }, [skip]);

  useEffect(() => {
    if (!eager || !cacheKey || !eventId || !userId) {
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    resolveWaiver(eventId, userId, controller.signal).then(setPendingWaiver);
  }, [eager, cacheKey, eventId, userId]);

  // Call this in place of proceeding straight to enroll/payment. Resolves the
  // waiver requirement (from cache when possible) and either runs onProceed
  // immediately or opens the sign-waiver modal and waits for the user.
  const gate = async () => {
    if (!cacheKey || !eventId || !userId) {
      await onProceed();
      return;
    }
    setCheckingWaiver(true);
    try {
      const controller = new AbortController();
      abortRef.current = controller;
      const waiver = await resolveWaiver(eventId, userId, controller.signal, true);
      if (!waiver && waiverLookupFailed.has(cacheKey)) {
        Toast.show({
          type: 'error',
          text2: 'Could not verify the waiver. Check your connection and try again.',
        });
        return;
      }
      setPendingWaiver(waiver);
      if (waiver) {
        skipProceedRef.current = false;
        setShowWaiverModal(true);
        return;
      }
      await onProceed();
    } finally {
      setCheckingWaiver(false);
    }
  };

  const guestFromUser = useMemo(
    () => ({
      id: String(userId ?? ''),
      firstName: firstName ?? '',
      lastName: lastName ?? '',
      email: email ?? '',
      phone: phone ?? '',
      gender: gender ?? '',
      dob: dob ?? '',
      isChild: false,
      confirmed: true,
      waiverSigned: false,
    }),
    [userId, firstName, lastName, email, phone, gender, dob],
  );

  const submitSignature = async (payload: SignaturePayload) => {
    const waiver = pendingWaiver;
    if (!waiver) {
      return;
    }
    setSigningWaiver(true);
    try {
      const res = await signWaiverAction({
        waiverId: waiver.id,
        data: {
          participantType: 'member',
          userId,
          facilityId,
          signatureType: payload.signatureType,
          signatureBase64: payload.signatureBase64,
          signatureText: payload.signatureText,
          filledData: payload.filledData,
        },
      });
      if (!res) {
        Toast.show({type: 'error', text2: 'Failed to sign waiver'});
        return;
      }
      Toast.show({type: 'success', text2: 'Waiver signed successfully'});
      if (cacheKey) {
        waiverCache.set(cacheKey, null);
      }
      setPendingWaiver(null);
      setShowWaiverModal(false);
      if (skipProceedRef.current) {
        skipProceedRef.current = false;
        return;
      }
      await onProceed();
    } catch (err: any) {
      const description = Array.isArray(err?.description)
        ? err.description.join(', ')
        : err?.description;
      Toast.show({
        type: 'error',
        text2: description || err?.message || 'Failed to sign waiver',
      });
    } finally {
      setSigningWaiver(false);
    }
  };

  const WaiverModal = (
    <SignWaiverModal
      visible={showWaiverModal}
      guest={pendingWaiver ? guestFromUser : null}
      clubName={clubName}
      waiver={pendingWaiver}
      isSubmitting={signingWaiver}
      onClose={() => {
        skipProceedRef.current = false;
        setShowWaiverModal(false);
      }}
      onSubmit={submitSignature}
    />
  );

  return {
    pendingWaiver,
    checkingWaiver,
    gate,
    WaiverModal,
    openWaiverModal: () => {
      skipProceedRef.current = false;
      setShowWaiverModal(true);
    },
    openWaiverModalWithoutProceeding: () => {
      skipProceedRef.current = true;
      setShowWaiverModal(true);
    },
  };
}
