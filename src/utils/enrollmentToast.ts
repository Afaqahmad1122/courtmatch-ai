import type {TFunction} from 'i18next';

export const getEnrollSuccessToast = (t: TFunction, enrolledCount = 1): string =>
  enrolledCount > 1
    ? t('enrolled_people_successfully', {count: enrolledCount})
    : t('enrolled_successfully');

export const getLeaveEventToast = (t: TFunction): string => t('unenrolled_successfully');
