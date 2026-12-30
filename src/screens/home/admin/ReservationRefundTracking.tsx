import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {TextInput as RNTextInput} from 'react-native-gesture-handler';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {SheetManager} from 'react-native-actions-sheet';

import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {Logger, formatFullName} from '../../../utils/functions';
import {useFacilityPermission} from '../../../utils/useFacilityPermission';
import {useAppSelector} from '../../../redux/hooks';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import MyHeader from '../../../components/MyHeader';
import Input from '../../../components/TextInput';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import Checkbox from '../../../components/CheckBox';
import Button from '../../../components/Button';
import DropdownComponent, {DropdownItem} from '../../../components/DropdownComponent';
import {ChevronDownSvg, CloseDarkSvg, MoreSvg} from '../../../assets/icons';
import {
  getReservationInfoAction,
  getReservationRefundsAction,
  bulkUpdateReservationRefundStatusAction,
  updateReservationRefundAction,
  getEventRefundsAction,
  getFacilityRefundsAction,
  bulkUpdateEventRefundStatusAction,
  updateEventRefundAction,
  ReservationRefundTrackingRow,
  EventRefundTrackingRow,
  FacilityRefundTrackingRow,
  RefundTrackingStatus,
  CancellationRefundSource,
} from '../../../services/V1/actions';
import {
  RefundSummary,
  getWithheldFee,
  normalizeServerSummary,
  summarizeRefundRows,
} from '../../../utils/refundSummary';

const STATUS_META: Record<
  RefundTrackingStatus,
  {labelKey: string; fallback: string; bg: string; text: string}
> = {
  pending: {labelKey: 'pending', fallback: 'Pending', bg: myColors.warning, text: myColors.warningDark},
  refunded: {labelKey: 'refunded', fallback: 'Refunded', bg: myColors.success95, text: myColors.success30},
  partial: {labelKey: 'partial', fallback: 'Partial', bg: myColors.loghtBlue, text: myColors.darkBlue},
  waived: {labelKey: 'waived', fallback: 'Waived', bg: myColors.neutral90, text: myColors.neutral30},
};

const STATUS_ORDER: RefundTrackingStatus[] = ['pending', 'refunded', 'partial', 'waived'];

const REFUND_SOURCE_LABELS: Record<CancellationRefundSource, {labelKey: string; fallback: string}> = {
  club_credit: {labelKey: 'club_credit', fallback: 'Club Credit'},
  original_card: {labelKey: 'original_card', fallback: 'Original Card'},
  cash: {labelKey: 'cash', fallback: 'Cash'},
  external_billing: {labelKey: 'external_billing', fallback: 'External Billing System'},
  no_refund: {labelKey: 'no_refunds', fallback: 'No Refunds'},
};

const formatMoney = (n: number) => {
  const val = Number(n) || 0;
  return Number.isInteger(val) ? `$${val}` : `$${val.toFixed(2)}`;
};

const Avatar = ({uri, size = 32}: {uri?: string | null; size?: number}) =>
  uri ? (
    <FastImage
      style={{width: normalize(size), height: normalize(size), borderRadius: normalize(size / 2)}}
      source={{uri}}
    />
  ) : (
    <ProfilePlaceholder width={normalize(size)} height={normalize(size)} />
  );

type RefundRow = ReservationRefundTrackingRow | EventRefundTrackingRow | FacilityRefundTrackingRow;

const DOMAIN_FILTER_KEYS = ['program', 'league', 'tournament', 'ladder', 'reservation', 'lesson'];

const rowKey = (row: RefundRow) =>
  `${(row as {reservationId?: number}).reservationId != null ? 'r' : 'e'}-${row.id}`;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const resolveStatusAmount = (status: RefundTrackingStatus, amount: string) =>
  // Backend only special-cases 'waived'/'refunded' — for any other target
  // status (incl. 'pending'), an omitted amount defaults to the FULL
  // remaining balance server-side, which would silently refund it in
  // full instead of resetting to pending. Always send an explicit
  // amount for those so 0 means "no change".
  status === 'partial' ? Number(amount) : status === 'pending' ? 0 : undefined;

const isValidPartialAmount = (amount: string, max: number) => {
  const cents = Math.round(Number(amount) * 100);
  return Number.isFinite(cents) && cents >= 1 && cents <= Math.round(max * 100);
};

type StatusModalState = {visible: boolean; ids: string[]};

export default function ReservationRefundTracking() {
  const {t} = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const globalStyles = useGlobalStyles();
  const {canManageReservation, canManageProgram, canManageLeague, canManageLadder, canManageTournament} =
    useFacilityPermission();
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userInfo} = useAppSelector(state => state.userReducer);

  const reservationId: number | undefined = route.params?.reservationId;
  const eventId: number | undefined = route.params?.eventId;
  const isEventMode = !!eventId;
  const isFacilityMode = !eventId && !reservationId;
  const canManageEvents = canManageProgram || canManageLeague || canManageLadder || canManageTournament;
  const canManage = isFacilityMode
    ? canManageEvents || canManageReservation
    : isEventMode
    ? canManageEvents
    : canManageReservation;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [serverSummary, setServerSummary] = useState<RefundSummary | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reservation, setReservation] = useState<any>(null);
  const [bookerName, setBookerName] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RefundTrackingStatus>('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [statusModal, setStatusModal] = useState<StatusModalState>({visible: false, ids: []});
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [editRow, setEditRow] = useState<RefundRow | null>(null);

  useEffect(() => {
    if (clubInfo?.id && !canManage) {
      Toast.show({type: 'error', text1: t('access_denied') || 'Access denied'});
      navigation.goBack();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubInfo?.id, canManage]);

  const loadSummary = useCallback(async () => {
    if (isEventMode || !reservationId) return;
    try {
      const res: any = await getReservationInfoAction(reservationId);
      const detail = Array.isArray(res) ? res[1] : null;
      const userInfoList = Array.isArray(res) ? res[0] ?? [] : [];
      setReservation(detail ?? null);
      const booker = (userInfoList ?? []).find((u: any) => u?.id === detail?.userId);
      setBookerName(formatFullName(booker));
    } catch (err) {
      Logger({data: err, code: 'reservation refund tracking summary', toast: false});
    }
  }, [reservationId, isEventMode]);

  const includeSeries: boolean | undefined = route.params?.includeSeries;

  const facilityStatus = isFacilityMode && statusFilter !== 'all' ? statusFilter : undefined;

  const loadRows = useCallback(async () => {
    if (isFacilityMode && !clubInfo?.id) return;
    try {
      const res: any = isFacilityMode
        ? await getFacilityRefundsAction(clubInfo?.id as number, {
            domain: domainFilter === 'all' ? undefined : domainFilter,
            status: facilityStatus,
          })
        : eventId
        ? await getEventRefundsAction(eventId, includeSeries)
        : await getReservationRefundsAction(reservationId as number);
      setRows(Array.isArray(res?.rows) ? res.rows.filter((r: unknown) => r && typeof r === 'object') : []);
      setServerSummary(normalizeServerSummary(res?.summary));
      setLoadError(false);
    } catch (err) {
      Logger({data: err, code: 'get refunds action', toast: false});
      setRows([]);
      setServerSummary(null);
      setLoadError(true);
    }
  }, [reservationId, eventId, includeSeries, isFacilityMode, clubInfo?.id, domainFilter, facilityStatus]);

  useEffect(() => {
    (async () => {
      await Promise.all([loadSummary(), loadRows()]);
      setLoading(false);
    })();
  }, [loadSummary, loadRows]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadSummary(), loadRows()]);
    setRefreshing(false);
  }, [loadSummary, loadRows]);

  const timeFmt = clubInfo?.timeFormat === 24 ? 'HH:mm' : 'h:mm A';
  const eventStart = route.params?.startDateString;
  const eventEnd = route.params?.endDateString;
  const dateRangeLabel = isEventMode
    ? eventStart
      ? `${moment(eventStart).format(`ddd, MMM D, ${timeFmt}`)}${
          eventEnd ? ` - ${moment(eventEnd).format(timeFmt)}` : ''
        }`
      : ''
    : reservation?.startTime && reservation?.endTime
    ? `${moment(reservation.startTime).format(`MMM D, ${timeFmt}`)} - ${moment(
        reservation.endTime,
      ).format(timeFmt)}`
    : '';

  const headerRefundSource: CancellationRefundSource | undefined = rows[0]?.refundSource;
  const refundSourceLabel = headerRefundSource
    ? t(REFUND_SOURCE_LABELS[headerRefundSource].labelKey) ||
      REFUND_SOURCE_LABELS[headerRefundSource].fallback
    : '';

  const summary = useMemo(() => serverSummary ?? summarizeRefundRows(rows), [serverSummary, rows]);
  const {
    totalParticipants,
    totalRefundDue,
    refundedCount: refundedSoFarCount,
    refundedAmount: refundedSoFarAmount,
    remainingCount,
    remainingAmount,
  } = summary;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(r => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !(r.participant?.name ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, statusFilter]);

  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every(r => selectedIds.has(rowKey(r)));

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredRows.forEach(r => next.delete(rowKey(r)));
      } else {
        filteredRows.forEach(r => next.add(rowKey(r)));
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submitStatusUpdate = async (status: RefundTrackingStatus, amount?: number) => {
    const targets = rows.filter(r => statusModal.ids.includes(rowKey(r)));
    if (!targets.length) return;
    setSubmittingStatus(true);
    try {
      const payload = {status, ...(amount != null ? {amountRefunded: amount} : {})};
      const updateGroup = (isReservation: boolean, recordId: number, ids: number[]) =>
        isReservation
          ? ids.length === 1
            ? updateReservationRefundAction(recordId, ids[0], payload)
            : bulkUpdateReservationRefundStatusAction(recordId, {ids, ...payload})
          : ids.length === 1
          ? updateEventRefundAction(recordId, ids[0], payload)
          : bulkUpdateEventRefundStatusAction(recordId, {ids, ...payload});
      const groups = new Map<string, {isReservation: boolean; recordId: number; ids: number[]}>();
      targets.forEach(row => {
        const {reservationId: rowReservationId, eventId: rowEventId} = row as {
          reservationId?: number;
          eventId?: number;
        };
        const isReservation = isFacilityMode ? rowReservationId != null : !eventId;
        const recordId = (
          isFacilityMode ? (isReservation ? rowReservationId : rowEventId) : eventId ?? reservationId
        ) as number;
        const key = `${isReservation ? 'r' : 'e'}-${recordId}`;
        const group = groups.get(key) ?? {isReservation, recordId, ids: []};
        group.ids.push(row.id);
        groups.set(key, group);
      });
      const groupList = Array.from(groups.values());
      const results = await Promise.all(
        groupList.map(g => updateGroup(g.isReservation, g.recordId, g.ids)),
      );
      const res = results.every(Boolean);
      const partial = results.some(
        (r: any, i) => Array.isArray(r?.data) && r.data.length < groupList[i].ids.length,
      );
      if (res && partial) {
        Toast.show({type: 'error', text2: t('refund_status_partially_updated')});
        setStatusModal({visible: false, ids: []});
        setEditRow(null);
        setSelectedIds(new Set());
        await loadRows();
      } else if (res) {
        Toast.show({type: 'success', text2: t('refund_status_updated') || 'Refund status updated'});
        setStatusModal({visible: false, ids: []});
        setEditRow(null);
        setSelectedIds(new Set());
        await loadRows();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (err: any) {
      Logger({data: err, code: 'update reservation refund status'});
      Toast.show({
        type: 'error',
        text2: err?.response?.data?.message || err?.message || t('error_occurred') || 'An error occurred',
      });
    } finally {
      setSubmittingStatus(false);
    }
  };

  const statusModalMaxAmount = useMemo(() => {
    const amounts = rows
      .filter(r => statusModal.ids.includes(rowKey(r)))
      .map(r => Math.max(0, Number(r.amountDue) || 0));
    return amounts.length ? Math.min(...amounts) : 0;
  }, [rows, statusModal.ids]);

  const openBulkActions = () => {
    const ids = Array.from(selectedIds);
    SheetManager.show('admin-occurrence-menu-sheet', {
      payload: {
        title: t('bulk_actions') || 'Bulk Actions',
        editLabel: t('change_status') || 'Change Status',
        onEdit: () => setStatusModal({visible: true, ids}),
      },
    });
  };

  const statusFilterOptions: DropdownItem<string>[] = [
    {value: 'all', label: t('all') || 'All'},
    {value: 'pending', label: t('pending') || 'Pending'},
    {value: 'refunded', label: t('refunded') || 'Refunded'},
    {value: 'partial', label: t('partial') || 'Partial'},
    {value: 'waived', label: t('waived') || 'Waived'},
  ];

  const getDomainLabel = useCallback(
    (domain: string) =>
      capitalize(t(domain === 'reservation' ? 'reservation_domain' : domain, {defaultValue: domain})),
    [t],
  );

  const domainFilterOptions: DropdownItem<string>[] = useMemo(
    () => [
      {value: 'all', label: t('all') || 'All'},
      ...DOMAIN_FILTER_KEYS.map(key => ({value: key, label: getDomainLabel(key)})),
    ],
    [t, getDomainLabel],
  );

  const getHandledByLabel = (item: RefundRow) =>
    item.handledByUserId
      ? item.handledByUserId === userInfo?.userId
        ? t('you') || 'You'
        : item.handledByName || '-'
      : '-';

  const renderRow = ({item}: {item: RefundRow}) => {
    const meta = STATUS_META[item.status] ?? STATUS_META.pending;
    const selected = selectedIds.has(rowKey(item));
    const handledByLabel = getHandledByLabel(item);
    const statusLabel =
      item.status === 'partial'
        ? `${t('partial') || 'Partial'} ${formatMoney(
            Math.max(0, (Number(item.refundDue) || 0) - (Number(item.amountDue) || 0)),
          )}`
        : t(meta.labelKey) || meta.fallback;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Checkbox
              label=""
              checked={selected}
              onPress={() => toggleSelectRow(rowKey(item))}
              style={styles.checkboxTight}
            />
            <Avatar uri={item.participant?.profileImage} />
            <View style={styles.participantCol}>
              <Text style={styles.participantName} numberOfLines={1}>
                {item.participant?.name}
              </Text>
              {isFacilityMode && (item as FacilityRefundTrackingRow).domain ? (
                <Text style={styles.participantMeta} numberOfLines={1}>
                  {[
                    getDomainLabel((item as FacilityRefundTrackingRow).domain),
                    (item as FacilityRefundTrackingRow).label,
                  ]
                    .filter(Boolean)
                    .join(' . ')}
                </Text>
              ) : null}
            </View>
          </View>
          <View>
            <Pressable
              style={styles.moreBtn}
              hitSlop={8}
              onPress={() => setOpenMenuId(openMenuId === rowKey(item) ? null : rowKey(item))}>
              <MoreSvg width={normalize(20)} height={normalize(20)} />
            </Pressable>
            {openMenuId === rowKey(item) ? (
              <View style={styles.menuDropdown}>
                <Pressable
                  style={styles.menuItem}
                  onPress={() => {
                    setOpenMenuId(null);
                    setEditRow(item);
                    setStatusModal({visible: false, ids: [rowKey(item)]});
                  }}>
                  <Text style={styles.menuItemTxt}>{t('edit') || 'Edit'}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('paid') || 'Paid'}:</Text>
            <Text style={styles.detailValue}>{formatMoney(item.paid)}</Text>
          </View>
          {(isEventMode || isFacilityMode) && getWithheldFee(item) > 0 ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t('cancellation_fee') || 'Cancellation Fee'}:</Text>
              <Text style={[styles.detailValue, {color: myColors.error}]}>
                {`-${formatMoney(getWithheldFee(item))} ${t('fee') || 'fee'}`}
              </Text>
            </View>
          ) : null}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('amount_due') || 'Amount Due'}:</Text>
            <Text style={styles.detailValue}>
              {formatMoney(item.status === 'waived' ? 0 : item.amountDue)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('handled_by') || 'Handled By'}:</Text>
            <View style={styles.handledByWrap}>
              <Avatar uri={undefined} size={24} />
              <Text style={styles.handledByName}>{handledByLabel}</Text>
            </View>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('status') || 'Status'}:</Text>
            <Pressable
              style={[styles.statusPill, {backgroundColor: meta.bg}]}
              onPress={() =>
                setStatusModal({visible: true, ids: [rowKey(item)]})
              }>
              <Text style={[styles.statusPillTxt, {color: meta.text}]} numberOfLines={1}>
                {statusLabel}
              </Text>
              <ChevronDownSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  const listHeader = (
    <View>
      {isFacilityMode ? null : (
        <Text style={styles.subtitle}>
          <Text style={styles.subtitleBold}>
            {isEventMode
              ? route.params?.eventName ?? ''
              : t('user_reservation_title', {name: bookerName || t('member') || 'Member'}) ||
                `${bookerName}'s Reservation`}
          </Text>
          {dateRangeLabel ? <Text style={styles.subtitleRegular}>{` . ${dateRangeLabel}`}</Text> : null}
          {refundSourceLabel ? (
            <Text style={styles.subtitleRegular}>{`  ·  ${refundSourceLabel}`}</Text>
          ) : null}
        </Text>
      )}

      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>{t('total_participants') || 'Total Participants'}</Text>
            <Text style={styles.statValue}>{totalParticipants}</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>{t('total_refund_due') || 'Total refund due'}</Text>
            <Text style={styles.statValue}>{formatMoney(totalRefundDue)}</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>
              {`${t('refunded_so_far') || 'Refunded so far'} (${refundedSoFarCount})`}
            </Text>
            <Text style={[styles.statValue, {color: myColors.success30}]}>
              {formatMoney(refundedSoFarAmount)}
            </Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statLabel}>{`${t('remaining') || 'Remaining'} (${remainingCount})`}</Text>
            <Text style={[styles.statValue, {color: myColors.warningDark}]}>
              {formatMoney(remainingAmount)}
            </Text>
          </View>
        </View>
      </View>

      <Input
        isSearch
        value={query}
        onChangeText={setQuery}
        placeholder={t('search_players') || 'Search Players'}
        containerStyle={styles.searchInput}
      />

      {isFacilityMode ? (
        <DropdownComponent
          labelInside
          disabled={false}
          data={domainFilterOptions}
          value={domainFilterOptions.find(o => o.value === domainFilter)}
          label={t('refund_domain') || 'Domain'}
          onValueChange={item => setDomainFilter(item.value)}
          containerStyle={styles.filterDropdown}
        />
      ) : null}

      <DropdownComponent
        labelInside
        disabled={false}
        data={statusFilterOptions}
        value={statusFilterOptions.find(o => o.value === statusFilter)}
        label={t('refund_status') || 'Refund Status'}
        onValueChange={item => setStatusFilter(item.value as 'all' | RefundTrackingStatus)}
        containerStyle={styles.filterDropdown}
      />

      <View style={styles.selectAllRow}>
        <Checkbox
          label=""
          checked={allFilteredSelected}
          onPress={toggleSelectAll}
          style={styles.checkboxTight}
        />
        <Text style={styles.selectAllTxt}>
          <Text style={styles.selectAllBold}>{`${t('select_all') || 'Select All'} . `}</Text>
          <Text style={styles.selectAllBold}>{filteredRows.length}</Text>
          <Text>{` ${t('participants') || 'Participants'}`}</Text>
        </Text>
        {selectedIds.size > 0 ? (
          <Pressable style={styles.moreBtn} hitSlop={8} onPress={openBulkActions}>
            <MoreSvg width={normalize(20)} height={normalize(20)} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('refund_tracking') || 'Refund Tracking'} icon="back" />
      {loading ? (
        <ActivityIndicator color={myColors.primary} style={{marginTop: normalize(24)}} />
      ) : (
        <FlatList
          data={filteredRows}
          keyExtractor={rowKey}
          renderItem={renderRow}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[myColors.primary]} />
          }
          ListEmptyComponent={
            loadError ? (
              <Pressable onPress={onRefresh} style={styles.emptyRetry}>
                <Text style={styles.empty}>{t('something_went_wrong')}</Text>
              </Pressable>
            ) : (
              <Text style={styles.empty}>{t('no_refund_rows') || 'No refund rows found'}</Text>
            )
          }
        />
      )}

      <RefundStatusModal
        visible={statusModal.visible}
        maxAmount={statusModalMaxAmount}
        submitting={submittingStatus}
        onClose={() => (submittingStatus ? null : setStatusModal({visible: false, ids: []}))}
        onSubmit={submitStatusUpdate}
      />
      <EditRefundModal
        row={editRow}
        submitting={submittingStatus}
        onClose={() => {
          if (submittingStatus) return;
          setEditRow(null);
          setStatusModal({visible: false, ids: []});
        }}
        onSubmit={submitStatusUpdate}
      />
    </SafeAreaView>
  );
}

function ReadOnlyField({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.fieldBox}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

function EditRefundModal({
  row,
  submitting,
  onClose,
  onSubmit,
}: {
  row: RefundRow | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (status: RefundTrackingStatus, amount?: number) => void;
}) {
  const {t} = useTranslation();
  const [status, setStatus] = useState<RefundTrackingStatus>('pending');
  const [amount, setAmount] = useState('');
  const remaining = Math.max(0, Number(row?.amountDue) || 0);
  const noRefundable = remaining <= 0;

  useEffect(() => {
    if (row) {
      setStatus(row.status);
      setAmount('');
    }
  }, [row]);

  const statusOptions: DropdownItem<string>[] = STATUS_ORDER.filter(
    opt => !(noRefundable && opt === 'partial' && status !== 'partial'),
  ).map(opt => ({
    value: opt,
    label: t(STATUS_META[opt].labelKey) || STATUS_META[opt].fallback,
  }));
  const amountInvalid = status === 'partial' && !isValidPartialAmount(amount, remaining);
  const confirmDisabled = submitting || amountInvalid;

  return (
    <Modal visible={!!row} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.editContainer}>
        <KeyboardAvoidingView
          style={styles.editFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.editFlex}
            contentContainerStyle={styles.editContent}
            keyboardShouldPersistTaps="handled">
            <View style={styles.editHeader}>
              <Text style={styles.editTitle}>{t('edit_refund') || 'Edit Refund'}</Text>
              <Pressable hitSlop={8} onPress={onClose} style={styles.editCloseBtn}>
                <CloseDarkSvg width={normalize(20)} height={normalize(20)} />
              </Pressable>
            </View>
            <View style={styles.editMember}>
              <Avatar uri={row?.participant?.profileImage} />
              <Text style={styles.participantName} numberOfLines={1}>
                {row?.participant?.name}
              </Text>
            </View>
            <ReadOnlyField label={t('paid') || 'Paid'} value={formatMoney(row?.paid ?? 0)} />
            <ReadOnlyField
              label={t('cancellation_fee') || 'Cancellation Fee'}
              value={formatMoney(row ? getWithheldFee(row) : 0)}
            />
            <ReadOnlyField
              label={t('amount_due') || 'Amount Due'}
              value={formatMoney(row?.amountDue ?? 0)}
            />
            <DropdownComponent
              labelInside
              disabled={submitting}
              data={statusOptions}
              value={statusOptions.find(o => o.value === status)}
              label={t('status') || 'Status'}
              onValueChange={item => setStatus(item.value as RefundTrackingStatus)}
            />
            {status === 'partial' ? (
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>{t('amount') || 'Amount'}</Text>
                <RNTextInput
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder={t('enter_amount') || 'Enter amount'}
                  placeholderTextColor={myColors.neutral60}
                  style={styles.fieldInput}
                />
                {noRefundable || (amount !== '' && amountInvalid) ? (
                  <Text style={styles.fieldError}>
                    {noRefundable
                      ? t('no_refundable_amount')
                      : t('refund_amount_range', {max: formatMoney(remaining)})}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
          <View style={styles.editFooter}>
            <Button
              title={t('send_changes') || 'Send Changes'}
              isLoading={submitting}
              disabled={confirmDisabled}
              onPress={() => onSubmit(status, resolveStatusAmount(status, amount))}
              style={styles.editSendBtn}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function RefundStatusModal({
  visible,
  maxAmount,
  submitting,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  maxAmount: number;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (status: RefundTrackingStatus, amount?: number) => void;
}) {
  const {t} = useTranslation();
  const [partialOpen, setPartialOpen] = useState(false);
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (visible) {
      setPartialOpen(false);
      setAmount('');
    }
  }, [visible]);

  const onSelect = (opt: RefundTrackingStatus) => {
    if (submitting) return;
    if (opt === 'partial') {
      setPartialOpen(true);
      return;
    }
    onSubmit(opt, resolveStatusAmount(opt, ''));
  };

  const amountInvalid = !isValidPartialAmount(amount, maxAmount);

  const submitPartial = () => {
    if (submitting || amountInvalid) return;
    onSubmit('partial', resolveStatusAmount('partial', amount));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flexFill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.statusOverlay} onPress={onClose}>
          <Pressable style={styles.statusCard} onPress={() => {}}>
            {STATUS_ORDER.filter(opt => !(opt === 'partial' && maxAmount <= 0)).map(opt => (
              <Pressable
                key={opt}
                style={[styles.statusChip, {backgroundColor: STATUS_META[opt].bg}]}
                onPress={() => onSelect(opt)}>
                <Text style={[styles.statusChipTxt, {color: STATUS_META[opt].text}]}>
                  {t(STATUS_META[opt].labelKey) || STATUS_META[opt].fallback}
                </Text>
              </Pressable>
            ))}
            {partialOpen ? (
              <>
                <View style={styles.statusDivider} />
                <View style={styles.fieldBox}>
                  <Text style={styles.fieldLabel}>{t('amount') || 'Amount'}</Text>
                  <RNTextInput
                    autoFocus
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    onSubmitEditing={submitPartial}
                    placeholder={t('enter_amount') || 'Enter amount'}
                    placeholderTextColor={myColors.neutral60}
                    style={styles.fieldInput}
                  />
                  {amount !== '' && amountInvalid ? (
                    <Text style={styles.fieldError}>
                      {t('refund_amount_range', {max: formatMoney(maxAmount)})}
                    </Text>
                  ) : null}
                </View>
                <Button
                  title={t('send_changes') || 'Send Changes'}
                  isLoading={submitting}
                  disabled={submitting || amountInvalid}
                  onPress={submitPartial}
                  style={styles.editSendBtn}
                />
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  listContent: {padding: normalize(16), paddingBottom: normalize(32)},
  subtitle: {marginBottom: normalize(16)},
  subtitleBold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  subtitleRegular: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  statsGrid: {gap: normalize(16), marginBottom: normalize(16)},
  statsRow: {flexDirection: 'row', gap: normalize(16)},
  statTile: {
    flex: 1,
    minHeight: normalize(72),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.primary99,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingTop: normalize(12),
    paddingBottom: normalize(16),
    gap: normalize(8),
  },
  statLabel: {fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral30},
  statValue: {fontFamily: font[800], fontSize: normalize(18), color: myColors.neutral30},
  searchInput: {marginBottom: normalize(8), borderRadius: normalize(4)},
  filterDropdown: {marginBottom: normalize(16)},
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  checkboxTight: {marginVertical: 0, marginRight: normalize(4)},
  selectAllTxt: {fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral30},
  selectAllBold: {fontFamily: font[700]},
  card: {
    marginBottom: normalize(16),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.primary99,
    borderRadius: normalize(4),
    paddingLeft: normalize(4),
    paddingRight: normalize(12),
    paddingVertical: normalize(4),
    minHeight: normalize(40),
  },
  cardHeaderLeft: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: normalize(6)},
  participantCol: {flexShrink: 1},
  participantName: {
    flexShrink: 1,
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  participantMeta: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  moreBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuDropdown: {
    position: 'absolute',
    right: 0,
    top: normalize(36),
    backgroundColor: myColors.white,
    borderRadius: normalize(8),
    paddingVertical: normalize(4),
    minWidth: normalize(160),
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    zIndex: 10,
  },
  menuItem: {paddingHorizontal: normalize(14), paddingVertical: normalize(10)},
  menuItemTxt: {fontFamily: font[500], fontSize: normalize(13), color: myColors.neutral30},
  cardBody: {paddingTop: normalize(12), gap: normalize(8)},
  detailRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  detailLabel: {fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral30},
  detailValue: {fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral30},
  handledByWrap: {flexDirection: 'row', alignItems: 'center', gap: normalize(4)},
  handledByName: {fontFamily: font[700], fontSize: normalize(14), color: myColors.neutral30},
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(32),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
  },
  statusPillTxt: {fontFamily: font[400], fontSize: normalize(14)},
  emptyRetry: {alignSelf: 'stretch'},
  empty: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    marginTop: normalize(24),
  },
  editContainer: {flex: 1, backgroundColor: myColors.white},
  editFlex: {flex: 1},
  editContent: {padding: normalize(16), gap: normalize(16)},
  editHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  editTitle: {fontFamily: font[700], fontSize: normalize(18), color: myColors.neutral},
  editCloseBtn: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  editMember: {flexDirection: 'row', alignItems: 'center', gap: normalize(6)},
  fieldBox: {
    minHeight: normalize(48),
    justifyContent: 'center',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  fieldLabel: {fontFamily: font[400], fontSize: normalize(10), color: myColors.neutral},
  fieldError: {fontFamily: font[400], fontSize: normalize(12), color: myColors.error, marginTop: normalize(4)},
  fieldValue: {fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral30},
  fieldInput: {
    padding: 0,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  editFooter: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
    backgroundColor: myColors.white,
    elevation: 8,
    shadowColor: 'rgba(109, 109, 109, 1)',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: {width: 2, height: -2},
  },
  editSendBtn: {marginVertical: 0},
  flexFill: {flex: 1},
  statusOverlay: {
    flex: 1,
    backgroundColor: '#00000070',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusCard: {
    width: normalize(296),
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(16),
    gap: normalize(12),
  },
  statusChip: {
    alignSelf: 'flex-start',
    height: normalize(28),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
    justifyContent: 'center',
  },
  statusChipTxt: {fontFamily: font[400], fontSize: normalize(14)},
  statusDivider: {height: 1, backgroundColor: myColors.neutral90},
});
