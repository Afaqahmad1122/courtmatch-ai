import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../../../redux/hooks';
import { useAbortOnUnmount } from '../../../hooks/useAbortOnUnmount';
import {
  bulkUpsertFacilityNotificationSettingAction,
  getFacilityNotificationSettingsAction,
  getNotificationTemplatesAction,
  upsertFacilityNotificationSettingAction,
} from '../../../services/V1/actions';

export type Channel = 'push' | 'email' | 'sms';

export type Template = {
  id: number;
  name: string;
  desc: string;
  category: string;
  enabled: number;
};

export type SettingRow = {
  id?: number;
  push: 0 | 1;
  email: 0 | 1;
  sms: 0 | 1;
};

export type Section = { id: string; title: string; data: Template[] };

// SMS isn't offered on mobile — push/email only, sms is preserved as-is on save.
export const VISIBLE_CHANNELS: Channel[] = ['push', 'email'];

// Fixed display order — actual template names/descriptions are server-driven.
const CATEGORY_ORDER = [
  'Admins',
  'Admins - Members',
  'Admins - Reservations',
  'Admins - Rentals',
  'Admins - Programs',
  'Admins - Leagues',
  'Admins - Instructor Schedule',
  'Admins - Billing',
  'Admins - Check-ins',
  'Admins - Contacts',
  'Admins - Settings',
  'Admins - Courts',
];

const DEFAULT_ROW: SettingRow = { id: undefined, push: 1, email: 1, sms: 1 };

const isAdminCategory = (category: string) =>
  category === 'Admins' || category?.startsWith('Admins -');

export function useAdminNotificationSettings() {
  const abortSignal = useAbortOnUnmount();
  const facilityId = useAppSelector(state => state.clubReducer.clubInfo?.id);

  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [settings, setSettings] = useState<Record<number, SettingRow>>({});
  const [savingKeys, setSavingKeys] = useState<Record<string, boolean>>({});

  const fetchSettings = useCallback(async () => {
    if (!facilityId) return;
    const res = await getFacilityNotificationSettingsAction({ facilityId, signal: abortSignal });
    if (!Array.isArray(res)) return;
    setSettings(prev => {
      const next = { ...prev };
      res.forEach(row => {
        next[row.templateId] = {
          id: row.id,
          push: row.push ? 1 : 0,
          email: row.email ? 1 : 0,
          sms: row.sms ? 1 : 0,
        };
      });
      return next;
    });
  }, [facilityId, abortSignal]);

  useEffect(() => {
    if (!facilityId) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      const [templatesRes] = await Promise.all([
        getNotificationTemplatesAction(abortSignal),
        fetchSettings(),
      ]);
      if (cancelled) return;
      if (Array.isArray(templatesRes)) {
        setTemplates(templatesRes.filter(x => x.enabled !== 0 && isAdminCategory(x.category)));
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId]);

  const getRow = useCallback(
    (templateId: number): SettingRow => settings[templateId] ?? DEFAULT_ROW,
    [settings],
  );

  const sections = useMemo<Section[]>(() => {
    const grouped = new Map<string, Template[]>();
    templates.forEach(t => {
      const list = grouped.get(t.category);
      list ? list.push(t) : grouped.set(t.category, [t]);
    });

    const extras = Array.from(grouped.keys())
      .filter(c => !CATEGORY_ORDER.includes(c))
      .sort();

    return [...CATEGORY_ORDER, ...extras]
      .filter(category => grouped.has(category))
      .map(category => ({ id: category, title: category, data: grouped.get(category)! }));
  }, [templates]);

  const isAllOn = useCallback(
    (channel: Channel) =>
      templates.length > 0 && templates.every(t => getRow(t.id)[channel] === 1),
    [templates, getRow],
  );

  const persistRow = useCallback(
    async (template: Template, row: SettingRow) => {
      if (!facilityId) return false;
      const res = await upsertFacilityNotificationSettingAction({
        id: row.id,
        facilityId,
        templateId: template.id,
        push: row.push,
        email: row.email,
        sms: row.sms,
        name: template.name,
      });
      return res.success;
    },
    [facilityId],
  );

  const isSaving = useCallback(
    (templateId: number, channel: Channel) => !!savingKeys[`${templateId}-${channel}`],
    [savingKeys],
  );

  const handleToggle = useCallback(
    async (template: Template, channel: Channel) => {
      const key = `${template.id}-${channel}`;
      const prevRow = getRow(template.id);
      const nextRow: SettingRow = { ...prevRow, [channel]: prevRow[channel] ? 0 : 1 };
      setSettings(prev => ({ ...prev, [template.id]: nextRow }));
      setSavingKeys(prev => ({ ...prev, [key]: true }));

      const success = await persistRow(template, nextRow);
      if (!success) {
        setSettings(prev => ({ ...prev, [template.id]: prevRow }));
      }
      setSavingKeys(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [getRow, persistRow],
  );

  const handleToggleAll = useCallback(
    async (channel: Channel) => {
      if (!facilityId) return;
      const nextValue: 0 | 1 = isAllOn(channel) ? 0 : 1;
      const prevSettings = settings;

      // Only templates whose value actually changes are sent — and all of
      // them go out in a single bulk request instead of one call per template.
      const changedTemplates = templates.filter(t => getRow(t.id)[channel] !== nextValue);
      if (!changedTemplates.length) return;

      setSettings(prev => {
        const next = { ...prev };
        changedTemplates.forEach(t => {
          next[t.id] = { ...getRow(t.id), [channel]: nextValue };
        });
        return next;
      });

      const res = await bulkUpsertFacilityNotificationSettingAction({
        facilityId,
        settings: changedTemplates.map(t => {
          const row = getRow(t.id);
          return {
            id: row.id,
            templateId: t.id,
            push: channel === 'push' ? nextValue : row.push,
            email: channel === 'email' ? nextValue : row.email,
            sms: row.sms,
            name: t.name,
          };
        }),
      });

      if (!res.success) {
        setSettings(prevSettings);
      }
      fetchSettings();
    },
    [facilityId, isAllOn, settings, templates, getRow, fetchSettings],
  );

  return { loading, sections, getRow, isAllOn, isSaving, handleToggle, handleToggleAll };
}
