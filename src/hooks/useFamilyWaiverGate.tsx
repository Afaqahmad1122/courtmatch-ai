import React, {useCallback, useRef, useState} from 'react';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {signWaiverAction} from '../services/V1/actions';
import SignWaiverModal, {SignaturePayload} from '../screens/checkins/SignWaiverModal';
import {useAppSelector} from '../redux/hooks';
import {markWaiverSigned, resolveWaiver} from './useWaiverGate';

export type FamilyPeopleById = Record<number, any>;

type PendingEntry = {
  userId: number;
  isMinor?: boolean;
  waiver: any;
  guest: any;
};

type PendingSigning = PendingEntry & {
  eventId: number;
  rest: PendingEntry[];
};

const NEXT_MODAL_DELAY_MS = 400;

const minorStatus = (person: any): boolean | undefined => {
  if (person?.memberType === 3) {
    return true;
  }
  const birthDate = person?.dob ?? person?.birthDate;
  if (birthDate) {
    return moment().diff(moment(birthDate), 'years') < 18;
  }
  return person?.memberType != null ? false : undefined;
};

/** Checks and collects the enrollment waiver for each user in turn; resolves false if any is cancelled. */
export function useFamilyWaiverGate() {
  const {userInfo} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const [pending, setPending] = useState<PendingSigning | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const resolverRef = useRef<((signed: boolean) => void) | null>(null);
  const signedForAllRef = useRef<Set<number>>(new Set());

  const gateUsers = useCallback(
    async (eventId: number, userIds: number[], people: FamilyPeopleById = {}) => {
      const selfId = Number(userInfo?.userId);
      let shownPrevious = false;
      signedForAllRef.current = new Set();
      const queue: PendingEntry[] = [];
      for (const userId of userIds) {
        const waiver = await resolveWaiver(eventId, userId, undefined, true);
        if (!waiver) {
          continue;
        }
        const source: any = userId === selfId ? userInfo : people[userId];
        const minor = userId === selfId ? undefined : minorStatus(source);
        queue.push({
          userId,
          isMinor: minor,
          waiver,
          guest: {
            id: String(userId),
            firstName: source?.firstName ?? '',
            lastName: source?.lastName ?? '',
            email: source?.email ?? '',
            phone: source?.phone ?? '',
            gender: source?.gender ?? '',
            dob: source?.dob ?? source?.birthDate ?? '',
            isChild: minor === true,
            confirmed: true,
            waiverSigned: false,
          },
        });
      }
      for (let i = 0; i < queue.length; i++) {
        const entry = queue[i];
        if (signedForAllRef.current.has(entry.userId)) {
          continue;
        }
        const rest = queue.slice(i + 1);
        await new Promise<void>(resolve => setTimeout(() => resolve(), NEXT_MODAL_DELAY_MS));
        const signed = await new Promise<boolean>(resolve => {
          resolverRef.current = resolve;
          setPending({...entry, eventId, rest});
        });
        shownPrevious = true;
        if (!signed) {
          return false;
        }
      }
      if (shownPrevious) {
        await new Promise<void>(resolve => setTimeout(() => resolve(), NEXT_MODAL_DELAY_MS));
      }
      return true;
    },
    [userInfo],
  );

  const closeSigning = useCallback(() => {
    resolverRef.current?.(false);
    resolverRef.current = null;
    setPending(null);
  }, []);

  const entryFilledData = (entry: PendingEntry, payload: SignaturePayload) => {
    const {filledData} = payload;
    const base = {
      participantFirstName: entry.guest.firstName,
      participantLastName: entry.guest.lastName,
      participantDate: filledData.participantDate,
      firstName: entry.guest.firstName,
      lastName: entry.guest.lastName,
      date: filledData.participantDate,
    };
    if (entry.isMinor === undefined) {
      return {...filledData, ...base};
    }
    if (!entry.isMinor) {
      return {signingFor: 'self' as const, ...base};
    }
    const fromForm = filledData.signingFor === 'minor' && !!filledData.guardianFirstName;
    return {
      signingFor: 'minor' as const,
      ...base,
      guardianFirstName: fromForm ? filledData.guardianFirstName : userInfo?.firstName ?? '',
      guardianLastName: fromForm ? filledData.guardianLastName : userInfo?.lastName ?? '',
      guardianRelationship: fromForm ? filledData.guardianRelationship : 'Parent',
    };
  };

  const signForUser = (
    entry: PendingEntry,
    payload: SignaturePayload,
    withOwnDetails: boolean,
  ) =>
    signWaiverAction({
      waiverId: entry.waiver.id,
      data: {
        participantType: entry.userId === Number(userInfo?.userId) ? 'member' : 'family_member',
        userId: entry.userId,
        facilityId: clubInfo?.id,
        signatureType: payload.signatureType,
        signatureBase64: payload.signatureBase64,
        signatureText: payload.signatureText,
        filledData: withOwnDetails ? entryFilledData(entry, payload) : payload.filledData,
      },
    });

  const submitSignature = async (payload: SignaturePayload) => {
    if (!pending) {
      return;
    }
    setIsSigning(true);
    try {
      const res = await signForUser(pending, payload, false);
      if (!res) {
        Toast.show({type: 'error', text2: 'Failed to sign waiver'});
        return;
      }
      markWaiverSigned(pending.eventId, pending.userId);
      if (payload.applyToAll) {
        for (const entry of pending.rest) {
          let entryRes: any;
          let entryError: any;
          try {
            entryRes = await signForUser(entry, payload, true);
          } catch (err: any) {
            entryError = err;
          }
          if (!entryRes) {
            const description = Array.isArray(entryError?.description)
              ? entryError.description.join(', ')
              : entryError?.description;
            Toast.show({
              type: 'error',
              text2: description || entryError?.message || 'Failed to sign waiver',
            });
            resolverRef.current?.(false);
            resolverRef.current = null;
            setPending(null);
            return;
          }
          markWaiverSigned(pending.eventId, entry.userId);
          signedForAllRef.current.add(entry.userId);
        }
      }
      Toast.show({type: 'success', text2: 'Waiver signed successfully'});
      resolverRef.current?.(true);
      resolverRef.current = null;
      setPending(null);
    } catch (err: any) {
      const description = Array.isArray(err?.description)
        ? err.description.join(', ')
        : err?.description;
      Toast.show({
        type: 'error',
        text2: description || err?.message || 'Failed to sign waiver',
      });
    } finally {
      setIsSigning(false);
    }
  };

  const FamilyWaiverModal = (
    <SignWaiverModal
      visible={!!pending}
      guest={pending?.guest ?? null}
      clubName={clubInfo?.name}
      waiver={pending?.waiver ?? null}
      isSubmitting={isSigning}
      signer={userInfo}
      applyToAllCount={pending?.rest.length ?? 0}
      onClose={closeSigning}
      onSubmit={submitSignature}
    />
  );

  return {gateUsers, FamilyWaiverModal};
}
