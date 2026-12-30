import { getWaitlistSettingsPublicAction } from '../services/V1/actions';

export type AutoBookingMode = 'add_automatically' | 'give_window_to_confirm';

export type WaitlistModule =
  | 'program'
  | 'tournament'
  | 'ladder'
  | 'match'
  | 'league'
  | 'rental'
  | 'lesson';

export interface WaitlistConfirmInterval {
  eventLeadValue: number;
  eventLeadUnit: 'hours' | 'days' | 'weeks';
  confirmWindowValue: number;
  confirmWindowUnit: 'hours' | 'days';
}

const WAITLIST_MODULES: WaitlistModule[] = [
  'program',
  'tournament',
  'ladder',
  'match',
  'league',
  'rental',
  'lesson',
];

const isAutoBookingMode = (value: unknown): value is AutoBookingMode =>
  value === 'add_automatically' || value === 'give_window_to_confirm';

const isWaitlistModule = (module: unknown): module is WaitlistModule =>
  typeof module === 'string' &&
  WAITLIST_MODULES.includes(module as WaitlistModule);

export const getWaitlistSettingsPayload = (response: any) => {
  const body = response?.data ?? response;

  if (
    body?.data &&
    (Array.isArray(body.data.enabledModules) ||
      Array.isArray(body.data.confirmIntervals))
  ) {
    return body.data;
  }

  return body;
};

export const getEnabledWaitlistModules = (response: any): WaitlistModule[] => {
  const modules = getWaitlistSettingsPayload(response)?.enabledModules;

  if (!Array.isArray(modules)) return [];

  return modules.filter(isWaitlistModule);
};

export const isWaitlistModuleEnabled = (
  response: any,
  module: WaitlistModule,
) => getEnabledWaitlistModules(response).includes(module);

export const getWaitlistConfirmIntervals = (
  response: any,
): WaitlistConfirmInterval[] => {
  const intervals = getWaitlistSettingsPayload(response)?.confirmIntervals;

  return Array.isArray(intervals) ? intervals : [];
};

export const getWaitlistAutoBookingMode = (response: any): AutoBookingMode => {
  const payload = getWaitlistSettingsPayload(response);
  const mode = payload?.autoBookingMode;
  if (isAutoBookingMode(mode)) return mode;
  // Admin clears confirmIntervals when "add_automatically" is set, so non-empty
  // intervals reliably indicates "give_window_to_confirm".
  const hasIntervals =
    Array.isArray(payload?.confirmIntervals) &&
    payload.confirmIntervals.length > 0;
  return hasIntervals ? 'give_window_to_confirm' : 'add_automatically';
};

const WAITLIST_SETTINGS_TTL_MS = 60000;
let settingsCache: { promise: Promise<any>; timestamp: number } | null = null;

export const getWaitlistSettingsCached = (): Promise<any> => {
  if (settingsCache && Date.now() - settingsCache.timestamp < WAITLIST_SETTINGS_TTL_MS) {
    return settingsCache.promise;
  }
  const promise = getWaitlistSettingsPublicAction();
  settingsCache = { promise, timestamp: Date.now() };
  return promise;
};
