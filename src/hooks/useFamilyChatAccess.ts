import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import Toast from 'react-native-toast-message';
import { useAppSelector } from '../redux/hooks';
import { getUserSocket } from '../services/socket';
import { Logger } from '../utils/functions';
import {
  FamilyChatAccess,
  getFamilyChatAccessAction,
  sendFamilyChatRequestAction,
} from '../services/V1/actions';

// Chat-request state of the logged-in family member vs. a 1:1 chat partner.
// Stays undefined (treated as allowed) until the server answers or if it fails;
// the chat send path still enforces the restriction server-side.
export function useFamilyChatAccess(targetUserId?: number) {
  const userId = useAppSelector(state => state.userReducer.userInfo?.userId);
  const [access, setAccess] = useState<FamilyChatAccess>();
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const requestSeq = useRef(0);
  const statusRef = useRef<FamilyChatAccess['status']>();
  statusRef.current = access?.status;

  const refresh = useCallback(async () => {
    if (!targetUserId) return;
    const seq = ++requestSeq.current;
    try {
      const res = await getFamilyChatAccessAction(targetUserId);
      if (res && seq === requestSeq.current) setAccess(res);
    } catch (err) {
      Logger({ data: err, code: 'useFamilyChatAccess refresh' });
    }
  }, [targetUserId]);

  useEffect(() => {
    setAccess(undefined);
    refresh();
    return () => {
      requestSeq.current++;
    };
  }, [refresh]);

  useEffect(() => {
    if (!userId || !targetUserId) return;
    const socket = getUserSocket(userId);
    const onNotification = (data: any) => {
      if (
        String(data?.actionCode ?? '').startsWith('FAMILY_CHAT_REQUEST_') &&
        String(data?.targetUserId) === String(targetUserId)
      ) {
        refresh();
      }
    };
    socket.on('notification', onNotification);
    socket.on('connect', refresh);
    const appStateSub = AppState.addEventListener('change', next => {
      if (next === 'active' && statusRef.current && statusRef.current !== 'allowed') {
        refresh();
      }
    });
    return () => {
      socket.off('notification', onNotification);
      socket.off('connect', refresh);
      appStateSub.remove();
    };
  }, [userId, targetUserId, refresh]);

  const sendRequest = useCallback(async () => {
    if (!targetUserId || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const res = await sendFamilyChatRequestAction(targetUserId);
      if (res) {
        requestSeq.current++;
        setAccess(res);
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2:
          typeof err?.message === 'string'
            ? err.message
            : 'Could not send chat request',
      });
      refresh();
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [targetUserId, refresh]);

  return { access, sending, sendRequest, refresh };
}
