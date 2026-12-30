import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { SheetManager } from 'react-native-actions-sheet';
import moment from 'moment';
import MyHeader from '../../components/MyHeader';
import TitleText from '../../components/TitleText';
import Toggle from '../../components/Toggle';
import DateField from '../../components/DateField';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { ScreenProp } from '../../navigation/types';
import { PlusSvg, MoreSvg, ChevronDownSvg, CloseSvg } from '../../assets/icons';
import MyRacquetsIcon from '../../assets/icons/svg/MyRacquetsIcon';
import NoteDocIcon from '../../assets/icons/svg/NoteDocIcon';
import NoRacquetIllustration from '../../assets/icons/svg/NoRacquetIllustration';
import { useAppSelector } from '../../redux/hooks';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import {
  getMyRacquetsAction,
  deleteRacquetAction,
  getStringLogAction,
  checkRacquetExistsAction,
  getGripLogAction,
  getMyServiceRequestsAction,
  cancelServiceRequestsAction,
} from '../../services/V1/actions';

type TabKey = 'overview' | 'strings' | 'grip' | 'service';

type RacquetSummary = {
  id: string;
  raw: any;
  name: string;
  subtitle: string;
  badgeLabel: string;
  badgeVariant: 'fresh' | 'overdue';
  mains: string;
  crosses: string;
  frequency: string;
  // True for a racquet reconstructed from a service request's joined `racquet`
  // row because it no longer appears in GET /racquet/mine (soft-deleted) —
  // there's no dedicated "removed" flag on the racquet object itself.
  isRemoved?: boolean;
};

type StringLogEntry = { date: string; current: boolean; mains: string; crosses: string };
type OvergripLogEntry = { date: string; current: boolean; overgrip: string };
type ServiceRequest = {
  id: number;
  raw: any;
  racquetId: number;
  racquetName: string;
  services: string[];
  dateRequested: string;
  price: string;
  status: string;
  paymentLabel: string | null;
  paymentVariant: 'due' | 'paid' | 'failed' | 'refund' | 'invoiced' | 'awaiting' | null;
  canPay: boolean;
  canEdit: boolean;
  isActive: boolean;
};
type RowDirection = { flexDirection: 'row' | 'row-reverse' };
type TFunc = (key: string) => string;

const ACTIVE_SERVICE_STATUSES = new Set(['pending_checkin', 'in_progress', 'pickup_ready']);

const SERVICE_STATUS_LABELS: Record<string, { key: string; fallback: string }> = {
  pending_checkin: { key: 'pending_check_in', fallback: 'Pending Check-in' },
  in_progress: { key: 'in_progress', fallback: 'In Progress' },
  pickup_ready: { key: 'pickup_ready', fallback: 'Pickup Ready' },
  completed: { key: 'completed', fallback: 'Completed' },
  canceled: { key: 'canceled', fallback: 'Canceled' },
};

const PAYMENT_STATUS_LABELS: Record<
  string,
  { key: string; fallback: string; variant: 'due' | 'paid' | 'failed' | 'refund' | 'invoiced' }
> = {
  due: { key: 'due_at_front_desk', fallback: 'Due at Front Desk', variant: 'due' },
  paid: { key: 'paid', fallback: 'Paid', variant: 'paid' },
  failed: { key: 'payment_failed', fallback: 'Payment Failed', variant: 'failed' },
  refunding: { key: 'refund_in_progress', fallback: 'Refund in Progress', variant: 'refund' },
  refunded: { key: 'refunded', fallback: 'Refunded', variant: 'refund' },
  invoiced: { key: 'invoiced', fallback: 'Invoiced', variant: 'invoiced' },
};

const PAYMENT_BADGE_STYLES: Record<
  'due' | 'paid' | 'failed' | 'refund' | 'invoiced' | 'awaiting',
  { badge: { backgroundColor: string; borderColor: string }; text: string }
> = {
  due: { badge: { backgroundColor: myColors.error95, borderColor: myColors.error80 }, text: myColors.error40 },
  failed: { badge: { backgroundColor: myColors.error95, borderColor: myColors.error80 }, text: myColors.error40 },
  paid: { badge: { backgroundColor: myColors.lightGreen, borderColor: myColors.green }, text: myColors.darkGreen },
  refund: {
    badge: { backgroundColor: myColors.lightAliceBlue, borderColor: myColors.darkAliceBlue },
    text: myColors.darkAliceBlue,
  },
  invoiced: { badge: { backgroundColor: myColors.neutral95, borderColor: myColors.neutral90 }, text: myColors.neutral30 },
  awaiting: { badge: { backgroundColor: myColors.neutral95, borderColor: myColors.neutral90 }, text: myColors.neutral30 },
};

const fmtDate = (d?: string | null) => (d ? moment(d).format('MMM D, YYYY') : '');

// Best-effort parse of a free-text frequency like "3 weeks" / "2 months".
const parseFrequencyDays = (frequency?: string | null): number | null => {
  if (!frequency) return null;
  const match = frequency.match(/(\d+)\s*(day|week|month)/i);
  if (!match) return null;
  const count = Number(match[1]);
  const unit = match[2].toLowerCase();
  const unitDays = unit === 'day' ? 1 : unit === 'week' ? 7 : 30;
  return count * unitDays;
};

const toRacquetSummary = (r: any, t: TFunc): RacquetSummary => {
  const nickname = (r.nickname || '').trim();
  const brandModel = [r.brand, r.model].filter(Boolean).join(' ');
  const name = nickname || brandModel || (t('racquet') || 'Racquet');
  const subtitle = nickname ? brandModel : '';

  const mains = r.mainsString
    ? `${r.mainsString}${r.mainsTension ? ` • ${r.mainsTension}lb` : ''}`
    : t('not_set') || 'Not Set';
  const crosses = r.crossString
    ? `${r.crossString}${r.crossTension ? ` • ${r.crossTension}lb` : ''}`
    : t('not_set') || 'Not Set';

  const frequencyDays = parseFrequencyDays(r.restringFrequency);
  const daysSinceStrung = r.lastStrungDate ? moment().diff(moment(r.lastStrungDate), 'days') : null;
  const isOverdue = !!(frequencyDays && daysSinceStrung != null && daysSinceStrung > frequencyDays);

  const frequency = [
    r.restringFrequency ? `Every ${r.restringFrequency}` : '',
    r.lastStrungDate ? `Strung ${fmtDate(r.lastStrungDate)}` : '',
  ]
    .filter(Boolean)
    .join(' • ') || (t('not_set') || 'Not Set');

  return {
    id: String(r.id),
    raw: r,
    name,
    subtitle,
    badgeLabel: isOverdue
      ? t('restring_overdue') || 'Restring Overdue'
      : t('strings_fresh') || 'Strings Fresh',
    badgeVariant: isOverdue ? 'overdue' : 'fresh',
    mains,
    crosses,
    frequency,
  };
};

const toServiceRequest = (r: any, racquetNameById: Map<number, string>, t: TFunc): ServiceRequest => {
  const services = [
    r.requestedRestring ? 'String' : null,
    r.requestedOvergrip ? 'Grip' : null,
  ].filter(Boolean) as string[];

 
  const isTerminal = r.serviceStatus === 'completed' || r.serviceStatus === 'canceled';
  const awaitingPrice = r.price == null && !isTerminal;
  const canPay = !isTerminal && r.price != null && (r.paymentStatus === 'due' || r.paymentStatus === 'failed');

  return {
    id: r.id,
    raw: r,
    racquetId: r.racquetId,
   
    racquetName:
      [r.racquet?.brand, r.racquet?.model].filter(Boolean).join(' ') ||
      r.racquet?.nickname ||
      racquetNameById.get(r.racquetId) ||
      t('racquet') ||
      'Racquet',
    services,
    dateRequested: fmtDate(r.dateRequested),
    price: r.price != null ? `$${r.price}` : t('pending') || 'Pending',
    status: (() => {
      const meta = SERVICE_STATUS_LABELS[r.serviceStatus];
      return meta ? t(meta.key) || meta.fallback : r.serviceStatus;
    })(),
    paymentLabel: awaitingPrice
      ? t('awaiting_price') || 'Awaiting Price'
      : (() => {
          const meta = PAYMENT_STATUS_LABELS[r.paymentStatus];
          return meta ? t(meta.key) || meta.fallback : null;
        })(),
    paymentVariant: awaitingPrice ? 'awaiting' : PAYMENT_STATUS_LABELS[r.paymentStatus]?.variant ?? null,
    canPay,
    // Backend only blocks edits once completed/canceled - allowed through
    // in_progress and pickup_ready too, not just pending_checkin.
    canEdit: ACTIVE_SERVICE_STATUSES.has(r.serviceStatus),
    isActive: ACTIVE_SERVICE_STATUSES.has(r.serviceStatus),
  };
};

// Date filter used at the top of every tab - opens the shared calendar date picker,
// with a clear button once a date is picked.
const DateFilterField = ({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (date: string) => void;
  t: TFunc;
}) => (
  <View style={styles.dateFilterRow}>
    <View style={styles.dateFilterFieldWrap}>
      <DateField
        value={value}
        onChange={onChange}
        placeholder={t('date_requested') || 'Date Requested'}
        fieldStyle={styles.dateFilterField}
        textStyle={styles.dateFilterText}
        icon={
          <View style={styles.dateFilterIconBox}>
            <ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
          </View>
        }
      />
    </View>
    {!!value && (
      <Pressable hitSlop={8} style={styles.dateFilterClearBtn} onPress={() => onChange('')}>
        <CloseSvg width={normalize(14)} height={normalize(14)} />
      </Pressable>
    )}
  </View>
);

// Shared "no records" placeholder used by every log/request tab.
const HistoryEmptyState = ({ t }: { t: TFunc }) => (
  <View style={styles.emptyHistory}>
    <TitleText color={myColors.neutral40} weight={700} size={16}>
      {t('no_history_found') || 'No History Found'}
    </TitleText>
  </View>
);

// Date + Current badge row, reused by the string and overgrip logs.
const LogDateRow = ({
  date,
  current,
  shaded,
  rowDirection,
  t,
}: {
  date: string;
  current: boolean;
  shaded: boolean;
  rowDirection: RowDirection;
  t: TFunc;
}) => (
  <View style={[styles.logRow, rowDirection, shaded && styles.logRowShaded]}>
    <TitleText color={myColors.neutral30} size={14} lh={24}>
      {(t('date') || 'Date') + ':'}
    </TitleText>
    <View style={[styles.logValueRow, rowDirection]}>
      <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
        {date}
      </TitleText>
      {current && (
        <View style={styles.currentBadge}>
          <TitleText color={myColors.primary} weight={600} size={12} lh={16}>
            {t('current') || 'Current'}
          </TitleText>
        </View>
      )}
    </View>
  </View>
);

const LogValueRow = ({
  label,
  value,
  shaded,
  rowDirection,
}: {
  label: string;
  value: string;
  shaded: boolean;
  rowDirection: RowDirection;
}) => (
  <View style={[styles.logRow, rowDirection, shaded && styles.logRowShaded]}>
    <TitleText color={myColors.neutral30} size={14} lh={24}>
      {label + ':'}
    </TitleText>
    <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
      {value}
    </TitleText>
  </View>
);

// Recent String Log - shared by the Overview tab and the Strings tab.
const StringLogList = ({
  entries,
  rowDirection,
  t,
}: {
  entries: StringLogEntry[];
  rowDirection: RowDirection;
  t: TFunc;
}) => (
  <View style={styles.logCard}>
    {entries.map((entry, index) => (
      <React.Fragment key={`${entry.date}-${index}`}>
        <LogDateRow
          date={entry.date}
          current={entry.current}
          shaded
          rowDirection={rowDirection}
          t={t}
        />
        <LogValueRow
          label={t('mains') || 'Mains'}
          value={entry.mains}
          shaded={false}
          rowDirection={rowDirection}
        />
        <LogValueRow
          label={t('crosses') || 'Crosses'}
          value={entry.crosses}
          shaded={false}
          rowDirection={rowDirection}
        />
      </React.Fragment>
    ))}
  </View>
);

// Overgrip Log - shared by the Overview tab and the Grip tab.
const OvergripLogList = ({
  entries,
  rowDirection,
  t,
}: {
  entries: OvergripLogEntry[];
  rowDirection: RowDirection;
  t: TFunc;
}) => (
  <View style={styles.logCard}>
    {entries.map((entry, index) => (
      <React.Fragment key={`${entry.date}-${index}`}>
        <LogDateRow
          date={entry.date}
          current={entry.current}
          shaded
          rowDirection={rowDirection}
          t={t}
        />
        <LogValueRow
          label={t('overgrip') || 'Overgrip'}
          value={entry.overgrip}
          shaded={false}
          rowDirection={rowDirection}
        />
      </React.Fragment>
    ))}
  </View>
);

// Service Requests - shared by the Overview tab and the Service tab.
const ServiceRequestList = ({
  requests,
  rowDirection,
  t,
  onOpenActions,
  onOpenPayment,
}: {
  requests: ServiceRequest[];
  rowDirection: RowDirection;
  t: TFunc;
  onOpenActions: (request: ServiceRequest) => void;
  onOpenPayment: (request: ServiceRequest) => void;
}) => (
  <View style={styles.serviceListGap}>
    {requests.map(req => (
      <View key={req.id} style={[styles.serviceCard, req.isActive && styles.serviceCardActive]}>
        <View style={[styles.serviceHeaderRow, rowDirection]}>
          <TitleText color={myColors.neutral30} weight={700} size={14} lh={20}>
            {req.racquetName}
          </TitleText>
          {req.isActive && (
            <Pressable hitSlop={8} onPress={() => onOpenActions(req)}>
              <MoreSvg width={normalize(20)} height={normalize(20)} />
            </Pressable>
          )}
        </View>
        <View style={[styles.serviceRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} lh={24}>
            {(t('service') || 'Service') + ':'}
          </TitleText>
          <View style={[styles.serviceTagsRow, rowDirection]}>
            {req.services.map(service => (
              <View
                key={service}
                style={[styles.serviceTag, service === 'Grip' && styles.serviceTagGrip]}>
                <TitleText
                  color={service === 'Grip' ? myColors.darkAliceBlue : myColors.darkGreen}
                  weight={600}
                  size={12}
                  lh={16}>
                  {service === 'Grip' ? t('grip') || 'Grip' : t('string') || 'String'}
                </TitleText>
              </View>
            ))}
          </View>
        </View>
        <View style={[styles.serviceRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} lh={24}>
            {(t('date_requested') || 'Date Requested') + ':'}
          </TitleText>
          <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
            {req.dateRequested}
          </TitleText>
        </View>
        <View style={[styles.serviceRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} lh={24}>
            {(t('price') || 'Price') + ':'}
          </TitleText>
          <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
            {req.price}
          </TitleText>
        </View>
        <View style={[styles.serviceRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} lh={24}>
            {(t('status') || 'Status') + ':'}
          </TitleText>
          <View style={styles.statusBadge}>
            <TitleText color={myColors.neutral30} weight={600} size={12} lh={16}>
              {req.status}
            </TitleText>
          </View>
        </View>
        {req.paymentLabel && (
          <View style={[styles.serviceRow, rowDirection]}>
            <TitleText color={myColors.neutral30} size={14} lh={24}>
              {(t('payment') || 'Payment') + ':'}
            </TitleText>
            <View style={[styles.paymentActionsRow, rowDirection]}>
              <View style={[styles.paymentBadge, PAYMENT_BADGE_STYLES[req.paymentVariant!]?.badge]}>
                <TitleText
                  color={PAYMENT_BADGE_STYLES[req.paymentVariant!]?.text ?? myColors.neutral30}
                  weight={700}
                  size={12}
                  lh={16}>
                  {req.paymentLabel}
                </TitleText>
              </View>
              {req.canPay && (
                <Pressable style={styles.payBtn} onPress={() => onOpenPayment(req)}>
                  <TitleText color={myColors.white} weight={700} size={12} lh={16}>
                    {t('pay') || 'Pay'}
                  </TitleText>
                </Pressable>
              )}
            </View>
          </View>
        )}
      </View>
    ))}
  </View>
);

const MyRacquets = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const langStyle = useLanguageStyles();
  const rowDirection = { flexDirection: langStyle.flexDirection };
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const abortSignal = useAbortOnUnmount();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);

  const validTabs: TabKey[] = ['overview', 'strings', 'grip', 'service'];
  const initialTab: TabKey = validTabs.includes(route.params?.initialTab)
    ? route.params.initialTab
    : 'overview';

  const [racquets, setRacquets] = useState<RacquetSummary[]>([]);
  const [serviceRequestsRaw, setServiceRequestsRaw] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRacquetId, setSelectedRacquetId] = useState<string | null>(null);
  // Selected date filter for the log/service lists below, as YYYY-MM-DD (empty = no filter).
  const [dateFilter, setDateFilter] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [restringReminder, setRestringReminder] = useState(true);
  const [gripReminder, setGripReminder] = useState(true);

  const [stringLog, setStringLog] = useState<StringLogEntry[]>([]);
  const [overgripLog, setOvergripLog] = useState<OvergripLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // There's no flag on the racquet object itself saying it's been removed
  // (no deletedAt/isDeleted/status), and GET /racquet/mine may or may not
  // still include it. So removal is detected the same way the web app does
  // it: probe a lightweight per-racquet endpoint (string log) and treat a 404
  // as "this racquet no longer exists". Covers a still-live-looking list
  // entry that's actually already gone, on top of the ghost reconstruction
  // below for one that's dropped out of the list entirely.
  const [probedRemovedIds, setProbedRemovedIds] = useState<Set<number>>(new Set());
  const probedIdsRef = useRef<Set<number>>(new Set());

  React.useEffect(() => {
    racquets.forEach(r => {
      const id = r.raw.id;
      if (probedIdsRef.current.has(id)) return;
      probedIdsRef.current.add(id);
      console.log('[MyRacquets] probing racquet exists', { id });
      checkRacquetExistsAction({ racquetId: id, signal: abortSignal }).catch((e: any) => {
        const status = e?.statusCode ?? e?.status;
        console.log('[MyRacquets] checkRacquetExistsAction failed', { id, status, e });
        if (status === 404) {
          setProbedRemovedIds(prev => (prev.has(id) ? prev : new Set(prev).add(id)));
        }
      });
    });
  }, [racquets, abortSignal]);

  // A racquet dropped from GET /racquet/mine entirely (soft-deleted, no
  // longer returned there at all) is reconstructed from the `racquet`
  // relation joined onto each service request row (leftJoinAndSelect, see
  // toServiceRequest above) — the only place its data survives once the live
  // list stops including it.
  const removedRacquets = useMemo<RacquetSummary[]>(() => {
    const liveIds = new Set(racquets.map(r => r.raw.id));
    const seen = new Set<number>();
    const ghosts: RacquetSummary[] = [];
    serviceRequestsRaw.forEach((r: any) => {
      const racquetId = r.racquet?.id ?? r.racquetId;
      if (racquetId == null || liveIds.has(racquetId) || seen.has(racquetId) || !r.racquet) {
        return;
      }
      seen.add(racquetId);
      ghosts.push({
        ...toRacquetSummary(r.racquet, t),
        isRemoved: true,
        badgeLabel: t('removed') || 'Removed',
        badgeVariant: 'overdue',
      });
    });
    return ghosts;
  }, [racquets, serviceRequestsRaw, t]);

  const allRacquets = useMemo(
    () => [
      ...racquets.map(r =>
        probedRemovedIds.has(r.raw.id)
          ? { ...r, isRemoved: true, badgeLabel: t('removed') || 'Removed', badgeVariant: 'overdue' as const }
          : r,
      ),
      ...removedRacquets,
    ],
    [racquets, removedRacquets, probedRemovedIds, t],
  );

  const racquet = allRacquets.find(r => r.id === selectedRacquetId) ?? racquets[0];
  const isRacquetRemoved = !!racquet?.isRemoved;

  const logRequestIdRef = useRef(0);
  const racquetsRequestIdRef = useRef(0);
  const serviceRequestsRequestIdRef = useRef(0);

  const loadRacquets = useCallback(() => {
    if (!clubInfo?.id) return;
    const requestId = ++racquetsRequestIdRef.current;
    setIsLoading(true);
    getMyRacquetsAction({ facilityId: clubInfo.id, signal: abortSignal })
      .then((res: any) => {
        if (requestId !== racquetsRequestIdRef.current) return;
        const list = (Array.isArray(res) ? res : res?.data ?? []).map((r: any) => toRacquetSummary(r, t));
        setRacquets(list);
        setSelectedRacquetId(prev =>
          prev && list.some((r: RacquetSummary) => r.id === prev) ? prev : list[0]?.id ?? null,
        );
      })
      .finally(() => {
        if (requestId === racquetsRequestIdRef.current) setIsLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id, abortSignal]);

  const loadServiceRequests = useCallback(() => {
    if (!clubInfo?.id) return;
    const requestId = ++serviceRequestsRequestIdRef.current;
    getMyServiceRequestsAction({ facilityId: clubInfo.id, signal: abortSignal }).then((res: any) => {
      if (requestId !== serviceRequestsRequestIdRef.current) return;
      const active = res?.active ?? [];
      const past = res?.past ?? [];
      setServiceRequestsRaw([...active, ...past]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id, abortSignal]);

  useFocusEffect(
    useCallback(() => {
      loadRacquets();
      loadServiceRequests();
    }, [loadRacquets, loadServiceRequests]),
  );

  const loadLogs = useCallback(() => {
    const requestId = ++logRequestIdRef.current;
    if (!racquet?.raw?.id) {
      setStringLog([]);
      setOvergripLog([]);
      return;
    }
    setIsLoadingLogs(true);
    Promise.all([
      getStringLogAction({ racquetId: racquet.raw.id, signal: abortSignal }),
      getGripLogAction({ racquetId: racquet.raw.id, signal: abortSignal }),
    ])
      .then(([stringRes, gripRes]: [any, any]) => {
        if (requestId !== logRequestIdRef.current) return;
        const stringRows = Array.isArray(stringRes) ? stringRes : stringRes?.data ?? [];
        const gripRows = Array.isArray(gripRes) ? gripRes : gripRes?.data ?? [];
        setStringLog(
          stringRows.map((r: any, index: number) => ({
            date: fmtDate(r.date ?? r.strungDate ?? r.createdAt),
            current: !!r.current || index === 0,
            mains: r.mains ?? r.mainsString ?? '',
            crosses: r.crosses ?? r.crossString ?? '',
          })),
        );
        setOvergripLog(
          gripRows.map((r: any, index: number) => ({
            date: fmtDate(r.date ?? r.grippedDate ?? r.createdAt),
            current: !!r.current || index === 0,
            overgrip: r.overgrip ?? r.overgripType ?? r.grip ?? '',
          })),
        );
      })
      .finally(() => {
        if (requestId === logRequestIdRef.current) setIsLoadingLogs(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [racquet?.raw?.id, abortSignal]);

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const racquetNameById = useMemo(() => {
    const map = new Map<number, string>();
    racquets.forEach(r => map.set(r.raw.id, r.name));
    return map;
  }, [racquets]);

  const serviceRequests = useMemo(
    () =>
      serviceRequestsRaw
        .map(r => toServiceRequest(r, racquetNameById, t))
        .sort((a, b) => Number(b.isActive) - Number(a.isActive)),
    [serviceRequestsRaw, racquetNameById, t],
  );

  const racquetServiceRequests = useMemo(
    () => serviceRequests.filter(r => racquet && r.racquetId === racquet.raw.id),
    [serviceRequests, racquet],
  );

  const hasRacquets = !isLoading && (racquets.length > 0 || removedRacquets.length > 0);

  const overviewSetup = racquet
    ? {
        mains: racquet.mains,
        crosses: racquet.crosses,
        restringFrequency: racquet.frequency,
        notes: racquet.raw.notes || t('no_notes') || 'No notes',
        preferredGrip: racquet.raw.preferredGrip || t('not_set') || 'Not Set',
        gripFrequency: [
          racquet.raw.overgripFrequency ? `Every ${racquet.raw.overgripFrequency}` : '',
          racquet.raw.lastGrippedDate ? `Gripped ${fmtDate(racquet.raw.lastGrippedDate)}` : '',
        ]
          .filter(Boolean)
          .join(' • ') || t('not_set') || 'Not Set',
      }
    : null;

  // Log/service dates are pre-formatted ("MMM D, YYYY"); compare against the
  // picker's YYYY-MM-DD value by day rather than by string equality.
  const isSameDay = useCallback(
    (formatted: string, iso: string) => !!formatted && moment(formatted, 'MMM D, YYYY').isSame(moment(iso), 'day'),
    [],
  );

  const filteredStringLog = useMemo(
    () => (dateFilter ? stringLog.filter(e => isSameDay(e.date, dateFilter)) : stringLog),
    [stringLog, dateFilter, isSameDay],
  );
  const filteredOvergripLog = useMemo(
    () => (dateFilter ? overgripLog.filter(e => isSameDay(e.date, dateFilter)) : overgripLog),
    [overgripLog, dateFilter, isSameDay],
  );
  const filteredServiceRequests = useMemo(
    () =>
      dateFilter ? racquetServiceRequests.filter(r => isSameDay(r.dateRequested, dateFilter)) : racquetServiceRequests,
    [racquetServiceRequests, dateFilter, isSameDay],
  );

  React.useEffect(() => {
    setDateFilter('');
  }, [selectedRacquetId, activeTab]);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: t('overview') || 'Overview' },
    { key: 'strings', label: t('strings') || 'Strings' },
    { key: 'grip', label: t('grip') || 'Grip' },
    { key: 'service', label: t('service') || 'Service' },
  ];

  const openSelectRacquetSheet = (
    onPicked: (racquet: RacquetSummary) => void,
    forRacquetId: string | undefined = selectedRacquetId ?? undefined,
  ) => {
    SheetManager.show('select-racquet-sheet', {
      payload: {
        racquets: allRacquets as any,
        selectedId: forRacquetId,
        onSelect: onPicked as any,
        onAddRacquet: () => navigation.navigate('AddRacquet'),
        onOpenActions: (r: any) => openRacquetActions(r),
      },
    });
  };

  const handleDeleteRacquet = (forRacquet: RacquetSummary) => {
    Alert.alert(
      t('delete_racquet') || 'Delete Racquet',
      t('delete_racquet_confirm') || 'Are you sure you want to delete this racquet?',
      [
        { text: t('cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('delete') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRacquetAction(forRacquet.raw.id);
              Toast.show({ type: 'success', text2: t('racquet_deleted') || 'Racquet deleted' });
              loadRacquets();
            } catch (e: any) {
              // The axios wrapper rejects with the parsed error body (see axios.ts),
              // not an AxiosError - the message lives at e.message, not e.response.data.message,
              // and the status code lives at e.statusCode, not e.status.
              // 404 means it's already removed (e.g. from another session) - refresh
              // silently into the "Removed" badge state instead of surfacing an error,
              // matching how the web app handles it.
              const status = e?.statusCode ?? e?.status;
              console.log('[MyRacquets] deleteRacquetAction failed', { id: forRacquet.raw.id, status, e });
              if (status === 404) {
                loadRacquets();
                loadServiceRequests();
                return;
              }
              Toast.show({
                type: 'error',
                text2: e?.message || t('something_went_wrong') || 'Something went wrong',
              });
            }
          },
        },
      ],
    );
  };

  const openRacquetActions = (forRacquet: RacquetSummary | undefined = racquet) => {
    if (!forRacquet) return;
    // A removed racquet has nothing left to request/edit/delete — it's only
    // here to show its past service history.
    if (forRacquet.isRemoved) return;
    SheetManager.show('racquet-actions-sheet', {
      payload: {
        onRequestService: () =>
          navigation.navigate('AddServiceRequest', {
            racquet: forRacquet.raw,
            racquets: racquets.map(r => r.raw),
          }),
        onEdit: () => navigation.navigate('AddRacquet', { racquet: forRacquet.raw }),
        onDelete: () => handleDeleteRacquet(forRacquet),
      },
    });
  };

  const handleCancelRequest = (request: ServiceRequest) => {
    Alert.alert(
      t('cancel_request') || 'Cancel Request',
      t('cancel_request_confirm') || 'Are you sure you want to cancel this service request?',
      [
        { text: t('no') || 'No', style: 'cancel' },
        {
          text: t('yes') || 'Yes',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelServiceRequestsAction([request.id]);
              Toast.show({ type: 'success', text2: t('request_canceled') || 'Request canceled' });
              loadServiceRequests();
            } catch (e: any) {
              Toast.show({
                type: 'error',
                text2: e?.response?.data?.message || t('something_went_wrong') || 'Something went wrong',
              });
            }
          },
        },
      ],
    );
  };

  const openServiceRequestActions = (request: ServiceRequest) => {
    SheetManager.show('service-request-actions-sheet', {
      payload: {
        canEdit: request.canEdit,
        onEdit: () =>
          navigation.navigate('AddServiceRequest', {
            racquet: racquets.find(r => r.raw.id === request.racquetId)?.raw ?? request.raw.racquet,
            racquets: racquets.map(r => r.raw),
            request: request.raw,
          }),
        onCancel: () => handleCancelRequest(request),
      },
    });
  };

  const openServiceRequestPayment = (request: ServiceRequest) => {
    if (!userInfo?.userId) {
      return;
    }
    SheetManager.show('charge-service-request-sheet', {
      payload: {
        requestId: request.id,
        amount: Number(request.raw?.price) || 0,
        userId: userInfo.userId,
        facilityId: clubInfo?.id,
        firstName: userInfo.firstName,
        email: userInfo.email,
        onSuccess: loadServiceRequests,
      },
    });
  };

  if (isLoading && racquets.length === 0) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title={t('my_racquets') || 'My Racquets'} icon="back" />
        <View style={styles.emptyContainer}>
          <ActivityIndicator color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!hasRacquets) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader
          title={t('my_racquets') || 'My Racquets'}
          icon="back"
          rightNode={
            <Pressable
              style={[styles.headerAddBtn, rowDirection]}
              onPress={() => navigation.navigate('AddRacquet')}
              hitSlop={8}>
              <PlusSvg color={myColors.primary} width={normalize(20)} height={normalize(20)} />
              <TitleText color={myColors.primary} weight={700} size={14}>
                {t('add_new_racquet') || 'Add New Racquet'}
              </TitleText>
            </Pressable>
          }
        />
        <View style={styles.emptyContainer}>
          <View style={styles.emptyBlob}>
            <NoRacquetIllustration />
          </View>
          <TitleText color={myColors.neutral30} weight={700} size={16} lh={24}>
            {t('no_racquet_found') || 'No Recquet Found'}
          </TitleText>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={t('my_racquets') || 'My Racquets'}
        icon="back"
        rightNode={
          <Pressable
            style={[styles.headerAddBtn, rowDirection]}
            onPress={() => navigation.navigate('AddRacquet')}
            hitSlop={8}>
            <PlusSvg color={myColors.primary} width={normalize(20)} height={normalize(20)} />
            <TitleText color={myColors.primary} weight={700} size={14}>
              {t('add_new_racquet') || 'Add New Racquet'}
            </TitleText>
          </Pressable>
        }
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        <Pressable
          style={styles.selectRacquetField}
          onPress={() => openSelectRacquetSheet(r => setSelectedRacquetId(r.id))}>
          <TitleText color={myColors.neutral60} size={11} weight={500}>
            {t('select_racquet') || 'Select Racquet'}
          </TitleText>
          <View style={[styles.selectRacquetValueRow, rowDirection]}>
            <TitleText color={myColors.neutral40} size={14}>
              {racquet?.name}
            </TitleText>
            <ChevronDownSvg width={normalize(18)} height={normalize(18)} color={myColors.primary} />
          </View>
        </Pressable>

        <View style={styles.summaryCard}>
          <View style={[styles.summaryHeaderRow, rowDirection]}>
            <View style={styles.avatarBox}>
              <MyRacquetsIcon color={myColors.neutral30} width={normalize(20)} height={normalize(20)} />
            </View>
            <View style={styles.summaryTitleWrap}>
              <TitleText color={myColors.neutral30} weight={700} size={14} lh={20}>
                {racquet?.name}
              </TitleText>
              <TitleText color={myColors.neutral40} size={12} lh={16}>
                {racquet?.subtitle}
              </TitleText>
            </View>
            {isRacquetRemoved ? (
              <View style={styles.removedPill}>
                <TitleText color={myColors.error40} weight={700} size={12} lh={16}>
                  {t('removed') || 'Removed'}
                </TitleText>
              </View>
            ) : (
              <Pressable style={styles.kebabBtn} hitSlop={8} onPress={() => openRacquetActions()}>
                <MoreSvg width={normalize(24)} height={normalize(24)} />
              </Pressable>
            )}
          </View>

          {!isRacquetRemoved && (
            <View style={[styles.badge, racquet?.badgeVariant === 'overdue' && styles.badgeOverdue]}>
              <TitleText color={racquet?.badgeVariant === 'overdue' ? myColors.error40 : '#245704'} size={14} lh={24}>
                {racquet?.badgeLabel}
              </TitleText>
            </View>
          )}

          <View style={[styles.summaryRow, rowDirection]}>
            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.summaryLabel}>
              {(t('mains') || 'Mains') + ':'}
            </TitleText>
            <TitleText
              color={myColors.neutral30}
              weight={600}
              size={14}
              lh={24}
              numberOfLines={2}
              style={styles.summaryValue}>
              {racquet?.mains}
            </TitleText>
          </View>
          <View style={styles.divider} />
          <View style={[styles.summaryRow, rowDirection]}>
            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.summaryLabel}>
              {(t('crosses') || 'Crosses') + ':'}
            </TitleText>
            <TitleText
              color={myColors.neutral30}
              weight={600}
              size={14}
              lh={24}
              numberOfLines={2}
              style={styles.summaryValue}>
              {racquet?.crosses}
            </TitleText>
          </View>
          <View style={styles.divider} />
          <View style={[styles.summaryRow, rowDirection]}>
            <TitleText color={myColors.neutral30} size={14} lh={24} style={styles.summaryLabel}>
              {(t('frequency') || 'Frequency') + ':'}
            </TitleText>
            <TitleText
              color={myColors.neutral30}
              weight={600}
              size={14}
              lh={24}
              numberOfLines={2}
              style={styles.summaryValue}>
              {racquet?.frequency}
            </TitleText>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabBar}
          contentContainerStyle={rowDirection}>
          {tabs.map((tab, index) => (
            <Pressable
              key={tab.key}
              style={[
                styles.tabBtn,
                activeTab === tab.key && styles.tabBtnActive,
                index === 0 && styles.tabBtnFirst,
                index === tabs.length - 1 && styles.tabBtnLast,
              ]}
              onPress={() => setActiveTab(tab.key)}>
              <TitleText
                color={activeTab === tab.key ? myColors.primary : myColors.neutral60}
                weight={600}
                size={16}>
                {tab.label}
              </TitleText>
            </Pressable>
          ))}
        </ScrollView>

        {isRacquetRemoved && (
          <View style={styles.removedBanner}>
            <TitleText color={myColors.error40} size={13}>
              {t('racquet_removed_banner') || 'This racquet has been removed.'}
            </TitleText>
          </View>
        )}

        {isLoadingLogs ? (
          <ActivityIndicator color={myColors.primary} style={{ marginVertical: normalize(24) }} />
        ) : activeTab === 'overview' && overviewSetup ? (
          <View style={styles.overviewContainer}>
            <TitleText color={myColors.neutral30} weight={700} size={16} lh={24}>
              {t('current_preferred_setup') || 'Current Preferred Setup'}
            </TitleText>

            <View style={styles.setupCard}>
              <TitleText color={myColors.neutral40} size={14} lh={24}>
                {(t('mains') || 'Mains').toUpperCase()}
              </TitleText>
              <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                {overviewSetup.mains}
              </TitleText>
            </View>

            <View style={styles.setupCard}>
              <TitleText color={myColors.neutral40} size={14} lh={24}>
                {(t('crosses') || 'Crosses').toUpperCase()}
              </TitleText>
              <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                {overviewSetup.crosses}
              </TitleText>
            </View>

            <View style={styles.setupCard}>
              <View style={[styles.cardHeaderRow, rowDirection]}>
                <TitleText color={myColors.neutral40} size={14} lh={24}>
                  {(t('restring_frequency') || 'Restring Frequency').toUpperCase()}
                </TitleText>
                <View style={[styles.reminderInline, rowDirection]}>
                  <TitleText color={myColors.neutral40} size={14} lh={24}>
                    {t('reminder') || 'Reminder'}
                  </TitleText>
                  <Toggle value={restringReminder} onValueChange={setRestringReminder} />
                </View>
              </View>
              <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                {overviewSetup.restringFrequency}
              </TitleText>
            </View>

            <View style={styles.setupCard}>
              <TitleText color={myColors.neutral40} size={14} lh={24}>
                {(t('notes') || 'Notes').toUpperCase()}
              </TitleText>
              <View style={[styles.notesRow, rowDirection]}>
                <TitleText
                  color={myColors.neutral30}
                  weight={600}
                  size={14}
                  lh={24}
                  numberOfLines={1}
                  style={styles.notesText}>
                  {overviewSetup.notes}
                </TitleText>
                <NoteDocIcon color={myColors.neutral40} width={normalize(20)} height={normalize(20)} />
              </View>
            </View>

            <View style={styles.setupCard}>
              <TitleText color={myColors.neutral40} size={14} lh={24}>
                {(t('preferred_grip') || 'Preferred Grip').toUpperCase()}
              </TitleText>
              <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                {overviewSetup.preferredGrip}
              </TitleText>
            </View>

            <View style={styles.setupCard}>
              <View style={[styles.cardHeaderRow, rowDirection]}>
                <TitleText color={myColors.neutral40} size={14} lh={24}>
                  {(t('grip_frequency') || 'Grip Frequency').toUpperCase()}
                </TitleText>
                <View style={[styles.reminderInline, rowDirection]}>
                  <TitleText color={myColors.neutral40} size={14} lh={24}>
                    {t('reminder') || 'Reminder'}
                  </TitleText>
                  <Toggle value={gripReminder} onValueChange={setGripReminder} />
                </View>
              </View>
              <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                {overviewSetup.gripFrequency}
              </TitleText>
            </View>

            <TitleText color={myColors.neutral30} weight={700} size={16} lh={24}>
              {t('recent_string_log') || 'Recent String Log'}
            </TitleText>
            {filteredStringLog.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <StringLogList entries={filteredStringLog} rowDirection={rowDirection} t={t} />
            )}

            <TitleText color={myColors.neutral30} weight={700} size={16} lh={24}>
              {t('overgrip_log') || 'Overgrip Log'}
            </TitleText>
            {filteredOvergripLog.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <OvergripLogList entries={filteredOvergripLog} rowDirection={rowDirection} t={t} />
            )}

            <TitleText color={myColors.neutral30} weight={700} size={16} lh={24}>
              {t('service_requests') || 'Service Requests'}
            </TitleText>
            {filteredServiceRequests.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <ServiceRequestList
                requests={filteredServiceRequests}
                rowDirection={rowDirection}
                t={t}
                onOpenActions={openServiceRequestActions}
                onOpenPayment={openServiceRequestPayment}
              />
            )}
          </View>
        ) : activeTab === 'strings' ? (
          <View style={styles.historyContainer}>
            <DateFilterField value={dateFilter} onChange={setDateFilter} t={t} />
            {filteredStringLog.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <StringLogList entries={filteredStringLog} rowDirection={rowDirection} t={t} />
            )}
          </View>
        ) : activeTab === 'grip' ? (
          <View style={styles.historyContainer}>
            <DateFilterField value={dateFilter} onChange={setDateFilter} t={t} />
            {filteredOvergripLog.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <OvergripLogList entries={filteredOvergripLog} rowDirection={rowDirection} t={t} />
            )}
          </View>
        ) : (
          <View style={styles.historyContainer}>
            <DateFilterField value={dateFilter} onChange={setDateFilter} t={t} />
            {filteredServiceRequests.length === 0 ? (
              <HistoryEmptyState t={t} />
            ) : (
              <ServiceRequestList
                requests={filteredServiceRequests}
                rowDirection={rowDirection}
                t={t}
                onOpenActions={openServiceRequestActions}
                onOpenPayment={openServiceRequestPayment}
              />
            )}
          </View>
        )}
      </ScrollView>

      {!isRacquetRemoved && (
        <Pressable
          style={styles.fab}
          onPress={() =>
            navigation.navigate('AddServiceRequest', {
              racquet: racquet?.raw,
              racquets: racquets.map(r => r.raw),
            })
          }
          hitSlop={8}>
          <PlusSvg color={myColors.white} />
        </Pressable>
      )}
    </SafeAreaView>
  );
};

export default MyRacquets;

const styles = StyleSheet.create({
  headerAddBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    height: normalize(40),
    paddingHorizontal: normalize(16),
    marginRight: normalize(16),
  },
  container: { flex: 1, paddingHorizontal: normalize(16) },
  contentContainer: { paddingTop: normalize(12), paddingBottom: normalize(100) },
  selectRacquetField: {
    width: '100%',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingTop: normalize(6),
    paddingBottom: normalize(6),
    backgroundColor: myColors.neutral95,
    marginBottom: normalize(16),
  },
  selectRacquetValueRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryCard: {
    backgroundColor: myColors.primary40,
    borderWidth: 2,
    borderColor: myColors.primary90,
    borderRadius: normalize(4),
    padding: normalize(16),
    gap: normalize(8),
    marginBottom: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 3,
  },
  summaryHeaderRow: {
    alignItems: 'center',
    gap: normalize(8),
  },
  avatarBox: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary95,
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitleWrap: {
    flex: 1,
  },
  kebabBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    alignSelf: 'flex-start',
    height: normalize(32),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: '#F0FFDA',
    borderWidth: 1,
    borderColor: '#DEFFAE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOverdue: {
    backgroundColor: myColors.error95,
    borderColor: myColors.error80,
  },
  removedPill: {
    height: normalize(28),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
    borderWidth: 1,
    borderColor: myColors.error80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removedBanner: {
    backgroundColor: myColors.error95,
    borderWidth: 1,
    borderColor: myColors.error80,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginTop: normalize(12),
  },
  summaryRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    flexShrink: 0,
  },
  summaryValue: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: normalize(8),
  },
  divider: {
    height: 1,
    width: '100%',
    backgroundColor: myColors.neutral90,
  },
  tabBar: {
    height: normalize(40),
    marginBottom: normalize(16),
    flexGrow: 0,
  },
  tabBtn: {
    minWidth: normalize(90),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  tabBtnActive: {
    backgroundColor: myColors.primary99,
  },
  tabBtnFirst: {
    borderTopLeftRadius: normalize(4),
  },
  tabBtnLast: {
    borderTopRightRadius: normalize(4),
  },
  overviewContainer: {
    gap: normalize(12),
  },
  dateFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  dateFilterFieldWrap: {
    flex: 1,
  },
  dateFilterField: {
    width: '100%',
    height: normalize(40),
    borderWidth: 0,
    borderRadius: normalize(4),
    paddingLeft: normalize(12),
    paddingRight: normalize(4),
    paddingTop: 0,
    paddingBottom: 0,
  },
  dateFilterText: {
    color: myColors.neutral30,
    lineHeight: normalize(24),
  },
  dateFilterIconBox: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateFilterClearBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyContainer: {
    gap: normalize(12),
  },
  logCard: {
    gap: normalize(8),
  },
  logRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  logRowShaded: {
    backgroundColor: myColors.primary40,
  },
  logValueRow: {
    alignItems: 'center',
    gap: normalize(8),
  },
  currentBadge: {
    height: normalize(22),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    borderWidth: 1,
    borderColor: myColors.primary90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceListGap: {
    gap: normalize(12),
  },
  serviceCard: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(12),
    gap: normalize(10),
    borderWidth: 1,
    borderColor: 'transparent',
  },
  serviceCardActive: {
    backgroundColor: myColors.primary40,
    borderColor: myColors.primary90,
  },
  serviceHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.primary40,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    marginHorizontal: normalize(-12),
    marginTop: normalize(-12),
  },
  serviceRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serviceTagsRow: {
    alignItems: 'center',
    gap: normalize(8),
  },
  serviceTag: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.lightGreen,
    borderWidth: 1,
    borderColor: myColors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceTagGrip: {
    backgroundColor: myColors.lightAliceBlue,
    borderColor: myColors.darkAliceBlue,
  },
  statusBadge: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  paymentBadge: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtn: {
    height: normalize(24),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHistory: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(90),
  },
  setupCard: {
    backgroundColor: myColors.primary40,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
    gap: normalize(4),
  },
  cardHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reminderInline: {
    alignItems: 'center',
    gap: normalize(6),
  },
  notesRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  notesText: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(24),
    paddingHorizontal: normalize(32),
  },
  emptyBlob: {
    width: normalize(190),
    height: normalize(160),
    borderRadius: normalize(80),
    backgroundColor: myColors.primary95,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  fab: {
    position: 'absolute',
    right: normalize(20),
    bottom: normalize(24),
    width: normalize(52),
    height: normalize(52),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
});
