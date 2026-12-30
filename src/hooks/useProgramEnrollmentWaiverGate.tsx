import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import ProgramWaiverRequiredModal from '../components/ProgramWaiverRequiredModal';
import {getWaiverEnrollmentAction} from '../services/V1/actions';
import {
  EnrollmentWaiver,
  WaiverTargetMember,
  parsePendingEnrollmentWaivers,
} from '../utils/programEnrollmentWaiver';

type Proceed = () => void | Promise<void>;
type Resume = () => Promise<boolean>;

type PendingGate = {
  member: WaiverTargetMember;
  waiver: EnrollmentWaiver;
};

type Args = {
  eventId: number;
  clubId?: number;
  enabled: boolean;
};

/**
 * Admin-side enrollment gate: runs `proceed` only once every given member has no unsigned
 * waiver left for the program, league or ladder. Otherwise shows the send/sign-wait modal for
 * each member in turn and runs `proceed` after the last one signs. Lookup failures block the
 * enrollment.
 */
export function useProgramEnrollmentWaiverGate({eventId, clubId, enabled}: Args) {
  const {t} = useTranslation();
  const [pending, setPending] = useState<PendingGate | null>(null);
  const [checkingUserId, setCheckingUserId] = useState<number | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const resumeRef = useRef<Resume | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const advance = useCallback(
    async (queue: WaiverTargetMember[], proceed: Proceed): Promise<boolean> => {
      for (let i = 0; i < queue.length; i += 1) {
        const member = queue[i];
        setCheckingUserId(member.userId);
        const controller = new AbortController();
        controllerRef.current = controller;
        let waivers: EnrollmentWaiver[] | null = null;
        try {
          waivers = parsePendingEnrollmentWaivers(
            await getWaiverEnrollmentAction({
              eventId,
              userId: member.userId,
              signal: controller.signal,
            }),
          );
        } catch {
          waivers = null;
        }
        if (!mountedRef.current) {
          return false;
        }
        setCheckingUserId(null);
        if (waivers === null) {
          Toast.show({type: 'error', text2: t('waiver_check_failed')});
          return false;
        }
        if (waivers.length > 0) {
          const rest = queue.slice(i + 1);
          resumeRef.current = () => advance(rest, proceed);
          setPending({member, waiver: waivers[0]});
          return true;
        }
      }
      await proceed();
      return false;
    },
    [eventId, t],
  );

  const runWithWaiverGate = useCallback(
    async (target: WaiverTargetMember | WaiverTargetMember[], proceed: Proceed) => {
      if (!enabled) {
        await proceed();
        return;
      }
      const queue = (Array.isArray(target) ? target : [target]).filter(
        (member, index, all) =>
          !!member.userId && all.findIndex(m => m.userId === member.userId) === index,
      );
      if (busyRef.current || queue.length === 0) {
        return;
      }
      busyRef.current = true;
      let keepBusy = false;
      try {
        keepBusy = await advance(queue, proceed);
      } finally {
        if (mountedRef.current) {
          setCheckingUserId(null);
        }
        if (!keepBusy) {
          busyRef.current = false;
        }
      }
    },
    [enabled, advance],
  );

  const handleClose = useCallback(() => {
    resumeRef.current = null;
    busyRef.current = false;
    setPending(null);
  }, []);

  const handleSigned = useCallback(async () => {
    const resume = resumeRef.current;
    resumeRef.current = null;
    setPending(null);
    Toast.show({type: 'success', text2: t('waiver_signed_adding_member')});
    let keepBusy = false;
    try {
      keepBusy = (await resume?.()) ?? false;
    } finally {
      if (!keepBusy) {
        busyRef.current = false;
      }
    }
  }, [t]);

  const waiverModal = pending ? (
    <ProgramWaiverRequiredModal
      key={pending.member.userId}
      eventId={eventId}
      clubId={clubId}
      member={pending.member}
      waiver={pending.waiver}
      onSigned={handleSigned}
      onClose={handleClose}
    />
  ) : null;

  return {runWithWaiverGate, waiverModal, checkingUserId};
}
