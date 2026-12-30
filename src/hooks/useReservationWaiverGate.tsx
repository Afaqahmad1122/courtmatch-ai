import React, {useEffect, useMemo, useRef, useState} from 'react';
import Toast from 'react-native-toast-message';
import {getWaiverCheckinAction, signWaiverAction} from '../services/V1/actions';
import {getClubWaiverFallback} from '../utils/clubWaiverFallback';
import {WaiverType} from '../services/V1/response';
import SignWaiverModal, {
  SignaturePayload,
} from '../screens/checkins/SignWaiverModal';

type Args = {
  clubId?: number;
  reservationId?: number;
  clubName?: string;
  userInfo?: any;
  onProceed: () => void | Promise<void>;
};

const errorMessage = (err: any, fallback: string) => {
  const raw =
    err?.response?.data?.message ??
    err?.message ??
    err?.error ??
    (typeof err === 'string' ? err : null);
  return (Array.isArray(raw) ? raw.join(', ') : raw) || fallback;
};

export function useReservationWaiverGate({
  clubId,
  reservationId,
  clubName,
  userInfo,
  onProceed,
}: Args) {
  const [waivers, setWaivers] = useState<WaiverType[]>([]);
  const [waiverIndex, setWaiverIndex] = useState(0);
  const [showWaiver, setShowWaiver] = useState(false);
  const [checkingWaiver, setCheckingWaiver] = useState(false);
  const [signingWaiver, setSigningWaiver] = useState(false);
  const sessionRef = useRef(0);

  useEffect(
    () => () => {
      sessionRef.current++;
    },
    [],
  );

  const member = useMemo(
    () => ({
      id: String(userInfo?.userId ?? ''),
      firstName: userInfo?.firstName ?? '',
      lastName: userInfo?.lastName ?? '',
      email: userInfo?.email ?? '',
      phone: userInfo?.phone ?? '',
      gender: userInfo?.gender?.code ?? userInfo?.gender ?? '',
      dob: userInfo?.dob ?? userInfo?.dateOfBirth ?? '',
      isChild: false,
      confirmed: true,
      waiverSigned: false,
    }),
    [userInfo],
  );

  const closeWaiver = () => {
    sessionRef.current++;
    setShowWaiver(false);
    setWaivers([]);
    setWaiverIndex(0);
  };

  const gate = async () => {
    if (checkingWaiver || signingWaiver) return;
    if (!clubId || !reservationId) {
      Toast.show({
        type: 'error',
        text2: 'Reservation information is unavailable. Please refresh and try again.',
      });
      return;
    }

    setCheckingWaiver(true);
    try {
      const waiverData = await getWaiverCheckinAction({
        clubId,
        reservationId,
      });
      if (!waiverData) {
        throw new Error('Could not load waiver status.');
      }

      const primaryWaiver =
        waiverData.waiver?.id ? waiverData.waiver : await getClubWaiverFallback(clubId);

      const alreadySigned =
        userInfo?.userId != null &&
        !!waiverData.participants?.some(
          p => p.userId === userInfo.userId && p.signed,
        );

      if (waiverData.required && !alreadySigned) {
        const requiredWaivers = [
          ...(primaryWaiver ? [primaryWaiver] : []),
          ...(waiverData.additionalWaivers ?? []),
        ].filter(
          (waiver, index, all) =>
            all.findIndex(candidate => candidate.id === waiver.id) === index,
        );

        if (requiredWaivers.length === 0) {
          throw new Error('A waiver is required but could not be loaded.');
        }

        setWaivers(requiredWaivers);
        setWaiverIndex(0);
        setShowWaiver(true);
        return;
      }

      await onProceed();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: errorMessage(
          err,
          'Could not verify the waiver. Check-in was not completed.',
        ),
      });
    } finally {
      setCheckingWaiver(false);
    }
  };

  const submitWaiver = async (payload: SignaturePayload) => {
    const waiver = waivers[waiverIndex];
    if (!waiver?.id || !clubId || signingWaiver) return;

    const session = sessionRef.current;
    setSigningWaiver(true);
    try {
      const signed = await signWaiverAction({
        waiverId: waiver.id,
        data: {
          participantType: 'member',
          userId: userInfo?.userId,
          facilityId: clubId,
          signatureType: payload.signatureType,
          signatureBase64: payload.signatureBase64,
          signatureText: payload.signatureText,
          filledData: payload.filledData,
        },
      });

      if (!signed) {
        throw new Error('Failed to sign the waiver. Please try again.');
      }

      if (session !== sessionRef.current) return;

      const nextIndex = waiverIndex + 1;
      if (nextIndex < waivers.length) {
        setWaiverIndex(nextIndex);
        return;
      }

      closeWaiver();
      await onProceed();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: errorMessage(err, 'Failed to sign the waiver. Please try again.'),
      });
    } finally {
      setSigningWaiver(false);
    }
  };

  const WaiverModal = (
    <SignWaiverModal
      visible={showWaiver}
      guest={showWaiver ? member : null}
      clubName={clubName}
      waiver={waivers[waiverIndex] ?? null}
      isSubmitting={signingWaiver}
      onClose={closeWaiver}
      onSubmit={submitWaiver}
    />
  );

  return {
    gate,
    checkingWaiver,
    signingWaiver,
    isBusy: checkingWaiver || signingWaiver,
    WaiverModal,
  };
}
