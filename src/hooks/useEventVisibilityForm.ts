import {useCallback, useState} from 'react';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {useAppSelector} from '../redux/hooks';
import {WEB_APP_URL} from '../services/V1/axios';
import {EventVisibilityValue} from '../components/EventVisibilitySection';
import {useFacilityMembershipTypes} from './useFacilityMembershipTypes';
import {
  DEFAULT_EVENT_VISIBILITY,
  persistEventAccessLink,
  readEventVisibility,
  requestEventAccessLink,
} from '../utils/eventVisibility';

/** Visibility + enrollment-link state shared by the league and ladder admin forms. */
export const useEventVisibilityForm = (
  eventId: number | undefined,
  linkPath: 'league' | 'ladder',
  isExisting: boolean,
) => {
  const {t} = useTranslation();
  const {clubInfo} = useAppSelector(s => s.clubReducer);
  const {membershipTypes, isLoading: isLoadingMembershipTypes} =
    useFacilityMembershipTypes(clubInfo?.id);
  const [visibility, setVisibility] = useState<EventVisibilityValue>(
    DEFAULT_EVENT_VISIBILITY,
  );
  const [enrollmentLinkToken, setEnrollmentLinkToken] = useState<string | null>(
    null,
  );
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [isReady, setIsReady] = useState(!isExisting);

  const hydrate = useCallback((ev: any) => {
    const next = readEventVisibility(ev);
    setVisibility(next.visibility);
    setEnrollmentLinkToken(next.enrollmentLinkToken);
    setIsReady(true);
  }, []);

  const enrollmentLinkUrl =
    enrollmentLinkToken && eventId
      ? `${WEB_APP_URL}/facility/${linkPath}/?id=${eventId}&token=${enrollmentLinkToken}`
      : null;

  const generateLink = async () => {
    if (!eventId) return;
    setIsGeneratingLink(true);
    try {
      const token = await requestEventAccessLink(
        eventId,
        visibility.enrollmentLinkPassword,
      );
      if (token) setEnrollmentLinkToken(token);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('enrollment_link_generate_failed'),
      });
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const persistLink = async (id?: number | string) => {
    if (enrollmentLinkToken) return;
    const token = await persistEventAccessLink(
      id,
      visibility,
      t('enrollment_link_save_failed'),
    );
    if (token) setEnrollmentLinkToken(token);
  };

  return {
    visibility,
    isReady,
    setVisibility,
    membershipTypes,
    isLoadingMembershipTypes,
    enrollmentLinkUrl,
    isGeneratingLink,
    generateLink,
    persistLink,
    hydrate,
  };
};
