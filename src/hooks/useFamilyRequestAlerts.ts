import {useEffect} from 'react';
import {Platform} from 'react-native';
import notifee from '@notifee/react-native';
import {getUserSocket} from '../services/socket';

const FAMILY_MEMBER_REQUEST = 'FAMILY_MEMBER_REQUEST';

/** Shows a local notification with sound when a family member asks the owner for approval while the app is open. */
export function useFamilyRequestAlerts(userId?: string | number) {
  useEffect(() => {
    if (!userId) return;
    const socket = getUserSocket(userId);
    const onNotification = (data: any) => {
      if (data?.actionCode !== FAMILY_MEMBER_REQUEST) return;
      const payload = {
        title: String(data?.subject || 'Family request'),
        body: String(data?.body ?? ''),
      };
      const task =
        Platform.OS === 'android'
          ? notifee.displayNotification({
              ...payload,
              android: {channelId: 'default_v2', sound: 'default', pressAction: {id: 'default'}},
            })
          : notifee.displayNotification({...payload, ios: {sound: 'default'}});
      task.catch(() => {});
    };
    socket.on('notification', onNotification);
    return () => {
      socket.off('notification', onNotification);
    };
  }, [userId]);
}
