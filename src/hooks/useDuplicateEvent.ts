import {useCallback, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {duplicateEventAction, getLeagueAction} from '../services/V1/actions';
import {getErrorMessage} from '../utils/functions';

interface Options {
  eventId: number;
  fetchTarget?: boolean;
  openEditor: (target: any) => void;
  refresh?: () => void | Promise<void>;
}

/** Duplicates an event as a draft, refreshes the list and opens the copy in its editor. */
export const useDuplicateEvent = (options: Options) => {
  const {t} = useTranslation();
  const [isDuplicating, setIsDuplicating] = useState(false);
  const busy = useRef(false);
  const latest = useRef(options);
  latest.current = options;

  const duplicate = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setIsDuplicating(true);
    try {
      const {eventId, fetchTarget = true, openEditor, refresh} = latest.current;
      const res: any = await duplicateEventAction(eventId);
      const newId =
        res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
      if (!newId) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
        return;
      }
      let target: any = {id: newId};
      if (fetchTarget) {
        const created: any = await getLeagueAction(newId);
        target = created?.data?.[0] ?? created?.data ?? created;
      }
      Toast.show({
        type: 'success',
        text2:
          t('event_duplicated') ||
          'Duplicated as draft. Review court and instructor before publishing.',
      });
      if (target?.id) openEditor(target);
      refresh?.();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'An error occurred'),
      });
    } finally {
      busy.current = false;
      setIsDuplicating(false);
    }
  }, [t]);

  return {duplicate, isDuplicating};
};
