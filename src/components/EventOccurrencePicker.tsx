import React, {useCallback, useMemo, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {ChevronDownSvg} from '../assets/icons';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {getErrorMessage} from '../utils/functions';
import {resolveEventOccurrenceAction} from '../services/V1/actions';

interface Props {
  item: any;
  isAdmin?: boolean;
  onOpen: (id: number) => void;
  onEdit: (id: number) => void;
  onCancel: (occurrence: any) => void;
}

const dateKey = (o: any) => String(o.startDateString).slice(0, 10);

export const getEventOccurrences = (item: any): any[] => {
  if (Number(item?.recurring) !== 1) return [];
  const cancelled = new Set<string>(
    (Array.isArray(item?.cancelledDates) ? item.cancelledDates : []).map(String),
  );
  const seen = new Set<string>();
  return [item, ...(Array.isArray(item?.sessions) ? item.sessions : [])]
    .filter(o => o?.startDateString && !cancelled.has(dateKey(o)))
    .filter(o => {
      const key = dateKey(o);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) =>
      String(a.startDateString).localeCompare(String(b.startDateString)),
    );
};

const formatRange = (o: any) => {
  const start = moment(o.startDateString);
  const end = o.endDateString ? moment(o.endDateString) : null;
  if (!end || end.isSame(start, 'day')) return start.format('ddd, MMM D, YYYY');
  return `${start.format('MMM D')} - ${end.format('MMM D, YYYY')}`;
};

interface RowProps {
  occurrence: any;
  label: string;
  statusTxt: string;
  past: boolean;
  cancelled: boolean;
  busy: boolean;
  divider: boolean;
  isAdmin?: boolean;
  openLabel: string;
  editLabel: string;
  cancelLabel: string;
  onOpen: (occurrence: any) => void;
  onEdit: (occurrence: any) => void;
  onCancel: (occurrence: any) => void;
}

const OccurrenceRow = React.memo(
  ({
    occurrence,
    label,
    statusTxt,
    past,
    cancelled,
    busy,
    divider,
    isAdmin,
    openLabel,
    editLabel,
    cancelLabel,
    onOpen,
    onEdit,
    onCancel,
  }: RowProps) => (
    <View style={[styles.row, divider && styles.rowDivider]}>
      <View style={styles.rowInfo}>
        <Text style={[styles.dateTxt, (past || cancelled) && styles.dim]}>
          {label}
        </Text>
        <Text style={styles.statusTxt}>{statusTxt}</Text>
      </View>
      <View style={styles.actions}>
        {busy ? <ActivityIndicator size="small" color={myColors.primary} /> : null}
        <Pressable
          disabled={busy || cancelled}
          style={[styles.btn, (busy || cancelled) && styles.disabled]}
          onPress={() => onOpen(occurrence)}>
          <Text style={styles.btnTxt}>{openLabel}</Text>
        </Pressable>
        {isAdmin && !cancelled && !past ? (
          <>
            <Pressable
              disabled={busy}
              style={[styles.btn, busy && styles.disabled]}
              onPress={() => onEdit(occurrence)}>
              <Text style={styles.btnTxt}>{editLabel}</Text>
            </Pressable>
            <Pressable
              disabled={busy}
              style={[styles.btn, busy && styles.disabled]}
              onPress={() => onCancel(occurrence)}>
              <Text style={[styles.btnTxt, styles.cancelTxt]}>{cancelLabel}</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  ),
);

const EventOccurrencePicker: React.FC<Props> = ({
  item,
  isAdmin,
  onOpen,
  onEdit,
  onCancel,
}) => {
  const {t} = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const occurrences = useMemo(() => getEventOccurrences(item), [item]);

  const rows = useMemo(() => {
    if (!expanded) return [];
    const now = moment();
    return occurrences.map(o => {
      const past = !!o.endDateString && moment(o.endDateString).isBefore(now);
      const cancelled = Number(o.status) === 0;
      const enrolled = o.enrolledCount ?? 0;
      return {
        occurrence: o,
        label: formatRange(o),
        past,
        cancelled,
        statusTxt: cancelled
          ? t('cancelled')
          : past
          ? t('completed')
          : Number(o.capacity) > 0
          ? t('occurrence_enrolled_of', {enrolled, capacity: o.capacity})
          : t('occurrence_enrolled', {enrolled}),
      };
    });
  }, [expanded, occurrences, t]);

  const resolveAndGo = useCallback(
    async (occurrence: any, edit: boolean) => {
      setBusyId(occurrence.id);
      try {
        const realId = String(occurrence.id).startsWith('v_')
          ? await resolveEventOccurrenceAction(occurrence.id)
          : occurrence.id;
        if (!realId) throw new Error('');
        setBusyId(null);
        (edit ? onEdit : onOpen)(Number(realId));
      } catch (err: any) {
        setBusyId(null);
        Toast.show({
          type: 'error',
          text2: getErrorMessage(err, t('could_not_open_occurrence')),
        });
      }
    },
    [onEdit, onOpen, t],
  );

  const handleOpen = useCallback(
    (occurrence: any) => resolveAndGo(occurrence, false),
    [resolveAndGo],
  );
  const handleEdit = useCallback(
    (occurrence: any) => resolveAndGo(occurrence, true),
    [resolveAndGo],
  );
  const handleCancel = useCallback(
    (occurrence: any) => onCancel({...item, ...occurrence}),
    [item, onCancel],
  );
  const toggle = useCallback(() => setExpanded(v => !v), []);

  if (occurrences.length < 2) return null;

  const openLabel = t('open') || 'Open';
  const editLabel = t('edit') || 'Edit';
  const cancelLabel = t('cancel') || 'Cancel';

  return (
    <View style={styles.wrap}>
      <Pressable style={styles.toggle} onPress={toggle}>
        <Text style={styles.toggleTxt}>
          {t(expanded ? 'hide_occurrences' : 'view_occurrences', {
            n: occurrences.length,
          })}
        </Text>
        <ChevronDownSvg
          color={myColors.primary}
          style={expanded ? styles.rotated : undefined}
        />
      </Pressable>
      {expanded && (
        <View style={styles.panel}>
          {rows.map((row, index) => (
            <OccurrenceRow
              key={String(row.occurrence.id)}
              occurrence={row.occurrence}
              label={row.label}
              statusTxt={row.statusTxt}
              past={row.past}
              cancelled={row.cancelled}
              busy={busyId === row.occurrence.id}
              divider={index > 0}
              isAdmin={isAdmin}
              openLabel={openLabel}
              editLabel={editLabel}
              cancelLabel={cancelLabel}
              onOpen={handleOpen}
              onEdit={handleEdit}
              onCancel={handleCancel}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {marginTop: normalize(8)},
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    alignSelf: 'flex-start',
    paddingVertical: normalize(4),
  },
  toggleTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  rotated: {transform: [{rotate: '180deg'}]},
  panel: {
    marginTop: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  rowInfo: {flex: 1},
  dateTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  dim: {opacity: 0.6},
  statusTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  btn: {
    height: normalize(32),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {opacity: 0.5},
  btnTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  cancelTxt: {color: myColors.error},
});

export default React.memo(EventOccurrencePicker);
