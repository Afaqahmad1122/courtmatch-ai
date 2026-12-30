import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {
  createAdditionalWaiverAction,
  deleteAdditionalWaiverAction,
  getAdditionalWaiversAction,
  updateAdditionalWaiverAction,
} from '../services/V1/actions';

export type EventWaiver = {
  id?: number;
  name?: string;
  content?: string;
  memberWaiverRule?: string;
  guestWaiverRule?: string;
};

type Args = {
  eventId?: number;
  clubId?: number;
};

const snapshotOf = (w: EventWaiver | null) =>
  w
    ? JSON.stringify([w.name ?? '', w.content ?? '', w.memberWaiverRule ?? '', w.guestWaiverRule ?? ''])
    : '';

const matchesEvent = (w: any, eventId: number) => {
  const type = w?.appliedTo?.type ?? w?.appliedToType;
  const id = w?.appliedTo?.id ?? w?.appliedToId;
  return (!type || type === 'event' || type === 'league') && Number(id) === Number(eventId);
};

export function useEventWaiver({eventId, clubId}: Args) {
  const {t} = useTranslation();
  const [waiver, setWaiver] = useState<EventWaiver | null>(null);
  const [removing, setRemoving] = useState(false);
  const savedRef = useRef('');
  const waiverRef = useRef<EventWaiver | null>(null);
  const persistingRef = useRef(false);
  const removingRef = useRef(false);
  const mountedRef = useRef(true);
  waiverRef.current = waiver;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await getAdditionalWaiversAction({clubId});
        if (cancelled) return;
        const match = (list ?? []).find((w: any) => matchesEvent(w, eventId));
        if (match) {
          savedRef.current = snapshotOf(match);
          setWaiver(match);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, clubId]);

  const persistWaiver = useCallback(
    async (id: number): Promise<boolean> => {
      const current = waiverRef.current;
      if (!current || !id) return true;
      if (persistingRef.current) return false;
      if (current.id && snapshotOf(current) === savedRef.current) return true;
      persistingRef.current = true;
      const data = {
        name: current.name ?? '',
        content: current.content ?? '',
        memberWaiverRule: current.memberWaiverRule ?? 'first_check_in',
        guestWaiverRule: current.guestWaiverRule ?? 'per_check_in',
        appliedToType: 'event' as const,
        appliedToId: id,
      };
      try {
        let saved: EventWaiver = current;
        if (current.id) {
          await updateAdditionalWaiverAction({clubId, waiverId: current.id, data});
        } else {
          const res: any = await createAdditionalWaiverAction({clubId, data});
          const newId = res?.id ?? res?.data?.id;
          if (!newId) throw new Error('waiver not created');
          saved = {...current, id: newId};
        }
        savedRef.current = snapshotOf(saved);
        if (mountedRef.current) setWaiver(saved);
        return true;
      } catch {
        Toast.show({
          type: 'error',
          text2: t('waiver_save_failed') || 'Saved, but the waiver could not be saved. Please try again.',
        });
        return false;
      } finally {
        persistingRef.current = false;
      }
    },
    [clubId, t],
  );

  const removeWaiver = useCallback(async () => {
    const current = waiverRef.current;
    if (!current || removingRef.current) return;
    if (!current.id) {
      setWaiver(null);
      return;
    }
    removingRef.current = true;
    setRemoving(true);
    try {
      await deleteAdditionalWaiverAction({clubId, waiverId: current.id});
      savedRef.current = '';
      if (mountedRef.current) setWaiver(null);
    } catch {
      Toast.show({
        type: 'error',
        text2: t('error_occurred') || 'An error occurred',
      });
    } finally {
      removingRef.current = false;
      if (mountedRef.current) setRemoving(false);
    }
  }, [clubId, t]);

  const dirty = useMemo(
    () => (waiver ? !waiver.id || snapshotOf(waiver) !== savedRef.current : false),
    [waiver],
  );

  return {waiver, setWaiver, persistWaiver, removeWaiver, removing, dirty};
}
