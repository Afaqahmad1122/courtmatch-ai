import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { calendarAssetsHandler, sportColors } from '../../constants/data';
import { ScreenProp } from '../../navigation/types';
import {
  addUserToProgramAction,
  cancelEventWithRefundAction,
  CancellationRefundSource,
  CancelEventReason,
  checkinClubAction,
  confirmUserCardAction,
  getCreditBalanceAction,
  getEventWaitlistAction,
  getLeagueAction,
  getResourcesCourtsAction,
  getUserCardsAction,
  initiateSplitPaymentAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
  removeUserFromProgramAction,
  setupSelfCardAction,
  updatePaymentAction,
} from '../../services/V1/actions';
import {useWaiverGate} from '../../hooks/useWaiverGate';
import {useFamilyEnroll} from '../../hooks/useFamilyEnroll';
import {useFamilyWaiverGate} from '../../hooks/useFamilyWaiverGate';
import type {FamilyPeopleById} from '../../hooks/useFamilyWaiverGate';
import FamilyEnrollModal from '../../components/FamilyEnrollModal';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import useTaxQuote from '../../hooks/useTaxQuote';
import { createChat } from '../../services/V1/Chat';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import EventLinkPasswordGate from '../../components/EventLinkPasswordGate';
import { useEventLinkAccessGate } from '../../hooks/useEventLinkAccessGate';
import { useRefetchOnForeground } from '../../hooks/useRefetchOnForeground';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useFacilityPermission } from '../../utils/useFacilityPermission';
import ManageWaitlistModal from '../../components/ManageWaitlistModal';
import WaitlistPreferenceModal from '../../components/WaitlistPreferenceModal';
import RemoveAndRefundModal from '../../components/RemoveAndRefundModal';
import LeaveOccurrenceConfirmModal, {
  LeaveRefundPreview,
  getLeaveRefundToast,
  getRefundableAmount,
} from '../../components/LeaveOccurrenceConfirmModal';
import { getEnrollSuccessToast } from '../../utils/enrollmentToast';
import { buildProgramCancelSummary, hasPaidProgram } from '../../utils/programCancelSummary';
import { hasEventEnded } from '../../utils/waitlistEvents';
import { getErrorMessage } from '../../utils/functions';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  BillSvg,
  ChartSvg,
  ChatBubbleSvg,
  ChevronDownSvg,
  CourtSvg,
  EditSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  TrashSvg,
  WaitlistSvg,
} from '../../assets/icons';
import DocSvg from '../../assets/images/Doc.svg';
import Plus from '../../assets/icons/svg/Plus';
import Spinner from '../../components/Spinner';
import Checkbox from '../../components/CheckBox';
import {
  initPaymentSheet,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import FastImage from '@d11/react-native-fast-image';

const RECURRING_CATEGORY_ID = 8;

type Session = {
  id: number;
  eventCategoryId?: number;
  classification?: string;
  startDateString?: string;
  endDateString?: string;
  capacity?: number;
  enrolledCount?: number;
  cost?: number;
  lunchIncluded?: number | boolean;
  weekIndex?: number;
  weekName?: string;
  userEvents?: { userId: number; isCheckedIn?: boolean; checkedIn?: boolean }[];
  userWaitlist?: { userId: number }[];
};

type Discount = {
  id?: number;
  type?: number;
  percent?: number | string;
  from?: number | string;
  to?: number | string;
  classification?: string;
};


function countDistinctWeeks(allSessions: Session[], selectedSessionIds: number[]): number {
  const byWeek = new Map<string, Session[]>();
  allSessions.forEach(s => {
    const m = s.startDateString ? moment(s.startDateString) : null;
    if (!m || !m.isValid()) { return; }
    const key = m.clone().startOf('isoWeek').format('YYYY-MM-DD');
    if (!byWeek.has(key)) { byWeek.set(key, []); }
    byWeek.get(key)!.push(s);
  });
  let count = 0;
  byWeek.forEach(weekSessions => {
    if (weekSessions.every(s => selectedSessionIds.includes(s.id))) { count++; }
  });
  return count;
}

interface RecurringTotal {
  total: number;
  sessionsSubtotal: number;
  lunchSubtotal: number;
  programDiscount: number;
  membershipDiscount: number;
}

function getRecurringTotal(
  sessions: Session[],
  discounts: Discount[],
  selectedSessionIds: number[],
  selectedLunchIds: number[],
  membershipDiscountPercent?: number,
): RecurringTotal {
  const isWeeklyProgram = sessions.some(s => s.weekIndex != null);
  const recurringSessions = sessions.filter(s => s.eventCategoryId === RECURRING_CATEGORY_ID);
  const lunchSessions = isWeeklyProgram
    ? []
    : sessions.filter(s => s.eventCategoryId !== RECURRING_CATEGORY_ID);
  const selectedRecurring = recurringSessions.filter(s => selectedSessionIds.includes(s.id));
  const sessionsSubtotal = selectedRecurring.reduce((sum, s) => sum + Number(s.cost ?? 0), 0);
  const lunchSubtotal = lunchSessions
    .filter(s => selectedLunchIds.includes(s.id))
    .reduce((sum, s) => sum + Number(s.cost ?? 0), 0);
  const originalTotal = sessionsSubtotal + lunchSubtotal;

  let totalDiscount = 0;
  if (discounts.length && sessionsSubtotal) {
    // Type 1: count-based
    const type1 = discounts.filter(d => d.type === 1);
    if (type1.length && selectedRecurring.length) {
      const count = selectedRecurring.length;
      let best = 0;
      type1.forEach(d => {
        const from = d.from != null ? Number(d.from) : NaN;
        const to = d.to != null ? Number(d.to) : from;
        const pct = d.percent != null ? Number(d.percent) : 0;
        if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) { return; }
        if (count >= from && (!Number.isFinite(to) || to <= 0 || count <= to)) {
          best = Math.max(best, pct);
        }
      });
      if (best > 0) { totalDiscount += (sessionsSubtotal * best) / 100; }
    }
    // Type 2: early bird
    const type2 = discounts.filter(d => d.type === 2);
    if (type2.length && selectedRecurring.length) {
      const now = moment();
      const moments = selectedRecurring
        .map(s => (s.startDateString ? moment(s.startDateString) : null))
        .filter((m): m is moment.Moment => m != null && m.isValid());
      if (moments.length) {
        const daysInAdvance = moment.min(moments).diff(now, 'days');
        let best = 0;
        type2.forEach(d => {
          const from = d.from != null ? Number(d.from) : NaN;
          const to = d.to != null ? Number(d.to) : NaN;
          const pct = d.percent != null ? Number(d.percent) : 0;
          if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) { return; }
          // Matches the backend's isDaysInAdvanceWithinDiscountRange: an unset/non-positive
          // `to` means "from" is a single upper bound (book within `from` days), not a floor.
          const matches = !Number.isFinite(to) || to <= 0
            ? daysInAdvance <= from
            : daysInAdvance >= Math.min(from, to) && daysInAdvance <= Math.max(from, to);
          if (matches) { best = Math.max(best, pct); }
        });
        if (best > 0) { totalDiscount += (sessionsSubtotal * best) / 100; }
      }
    }
    // Type 3: classification-based
    const type3 = discounts.filter(d => d.type === 3 && d.classification);
    if (type3.length && selectedRecurring.length) {
      type3.forEach(d => {
        if (!d.classification || !d.percent) { return; }
        const classGroup = recurringSessions.filter(s => s.classification === d.classification);
        if (!classGroup.length || !classGroup.every(s => selectedSessionIds.includes(s.id))) { return; }
        const subtotal = classGroup.reduce((sum, s) => sum + Number(s.cost ?? 0), 0);
        if (subtotal > 0) { totalDiscount += (subtotal * Number(d.percent)) / 100; }
      });
    }
    // Type 4: number-of-weeks-based
    const type4 = discounts.filter(d => d.type === 4);
    if (type4.length && selectedRecurring.length) {
      const weekCount = countDistinctWeeks(recurringSessions, selectedSessionIds);
      if (weekCount > 0) {
        let best = 0;
        type4.forEach(d => {
          const from = d.from != null ? Number(d.from) : NaN;
          const to = d.to != null ? Number(d.to) : from;
          const pct = d.percent != null ? Number(d.percent) : 0;
          if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) { return; }
          if (weekCount >= from && (!Number.isFinite(to) || to <= 0 || weekCount <= to)) {
            best = Math.max(best, pct);
          }
        });
        if (best > 0) { totalDiscount += (sessionsSubtotal * best) / 100; }
      }
    }
  }

  const afterProgramDiscount = Math.max(0, originalTotal - totalDiscount);
  const programDiscount = Number((originalTotal - afterProgramDiscount).toFixed(2));
  const membershipDiscount =
    membershipDiscountPercent && membershipDiscountPercent > 0
      ? Number(((afterProgramDiscount * membershipDiscountPercent) / 100).toFixed(2))
      : 0;
  const total = Number(Math.max(0, afterProgramDiscount - membershipDiscount).toFixed(2));
  return {
    total,
    sessionsSubtotal,
    lunchSubtotal,
    programDiscount,
    membershipDiscount,
  };
}

interface SessionAvailabilityProps {
  isFull?: boolean;
  isSignupOpen?: boolean;
  opensAtLabel?: string;
  onWaitlist?: boolean;
  waitlistBusy?: boolean;
  onJoinWaitlist?: (id: number) => void;
  onLeaveWaitlist?: (id: number) => void;
}

function SessionAvailabilityControl({
  session,
  isSelected,
  hideCheckbox,
  isFull,
  isSignupOpen,
  opensAtLabel,
  onWaitlist,
  waitlistBusy,
  onJoinWaitlist,
  onLeaveWaitlist,
}: SessionAvailabilityProps & {session: Session; isSelected: boolean; hideCheckbox?: boolean}) {
  const {t} = useTranslation();
  if (hideCheckbox) {
    return null;
  }
  if (onWaitlist) {
    return (
      <Pressable
        disabled={waitlistBusy}
        onPress={() => onLeaveWaitlist?.(session.id)}
        style={styles.waitlistPill}>
        {waitlistBusy ? (
          <ActivityIndicator size="small" color={myColors.success30} />
        ) : (
          <Text style={[styles.waitlistPillTxt, {color: myColors.success30}]}>
            {t('joined_waitlist_button') || 'On Waitlist'}
          </Text>
        )}
      </Pressable>
    );
  }
  if (isFull && !isSelected) {
    return (
      <Pressable
        disabled={waitlistBusy}
        onPress={() => onJoinWaitlist?.(session.id)}
        style={[styles.waitlistPill, styles.waitlistPillOutline]}>
        {waitlistBusy ? (
          <ActivityIndicator size="small" color={myColors.primary} />
        ) : (
          <Text style={[styles.waitlistPillTxt, {color: myColors.primary}]}>
            {t('join_waitlist') || 'Join Waitlist'}
          </Text>
        )}
      </Pressable>
    );
  }
  if (!isSignupOpen && !isSelected) {
    return (
      <Text style={styles.notOpenYetTxt}>
        {opensAtLabel ? t('opens_on', {date: opensAtLabel}) : 'Not open yet'}
      </Text>
    );
  }
  return (
    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
      {isSelected && <Text style={styles.checkmark}>✓</Text>}
    </View>
  );
}

const RecurringSessionCard = React.memo(function RecurringSessionCard({
  session,
  isSelected,
  isDisabled,
  onToggle,
  hideCheckbox,
  isFull,
  isSignupOpen,
  opensAtLabel,
  onWaitlist,
  waitlistBusy,
  onJoinWaitlist,
  onLeaveWaitlist,
}: {
  session: Session;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: (id: number) => void;
  hideCheckbox?: boolean;
} & SessionAvailabilityProps) {
  const start = moment(session.startDateString);
  const end = moment(session.endDateString);
  const dateLabel = start.isValid() ? start.format('MMM DD') : '';
  const timeLabel =
    start.isValid() && end.isValid()
      ? `${start.format('hh:mm A')} - ${end.format('hh:mm A')}`
      : '';
  const remaining = session.capacity ? session.capacity - (session.enrolledCount ?? 0) : null;
  const classificationLabel =
    session.classification === 'morning'
      ? 'Morning'
      : session.classification === 'afternoon'
      ? 'Afternoon'
      : session.classification === 'fullDay'
      ? 'Full Day'
      : '';
  const badgeLabel = classificationLabel + (session.lunchIncluded ? ' + Lunch' : '');
  const blocksSelection = !hideCheckbox && ((isFull && !isSelected) || (isSignupOpen === false && !isSelected));

  return (
    <Pressable
      onPress={() => !hideCheckbox && !blocksSelection && onToggle(session.id)}
      style={[styles.sessionCard, isSelected && styles.sessionCardSelected, blocksSelection && styles.sessionCardDisabled]}
      disabled={isDisabled || hideCheckbox || blocksSelection}>
      <View style={styles.sessionCardLeft}>
        <View style={styles.sessionDateRow}>
          <Text style={styles.sessionDateTime}>
            {dateLabel}, {timeLabel}
          </Text>
          {!!badgeLabel && (
            <View style={styles.classificationBadge}>
              <Text style={styles.classificationBadgeTxt}>{badgeLabel}</Text>
            </View>
          )}
        </View>
        <Text style={styles.sessionCapacity}>
          {remaining !== null ? `👥 ${session.capacity} - ${remaining} Remaining` : '👥 Unlimited'}
        </Text>
      </View>
      <View style={styles.sessionCardRight}>
        <Text style={styles.sessionCost}>${Number(session.cost ?? 0).toFixed(2)}</Text>
        <SessionAvailabilityControl
          session={session}
          isSelected={isSelected}
          hideCheckbox={hideCheckbox}
          isFull={isFull}
          isSignupOpen={isSignupOpen}
          opensAtLabel={opensAtLabel}
          onWaitlist={onWaitlist}
          waitlistBusy={waitlistBusy}
          onJoinWaitlist={onJoinWaitlist}
          onLeaveWaitlist={onLeaveWaitlist}
        />
      </View>
    </Pressable>
  );
});

const LunchSessionCard = React.memo(function LunchSessionCard({
  session,
  isSelected,
  isDisabled,
  onToggle,
  hideCheckbox,
  isFull,
  isSignupOpen,
  opensAtLabel,
  onWaitlist,
  waitlistBusy,
  onJoinWaitlist,
  onLeaveWaitlist,
}: {
  session: Session;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: (id: number) => void;
  hideCheckbox?: boolean;
} & SessionAvailabilityProps) {
  const start = moment(session.startDateString);
  const end = moment(session.endDateString);
  const dateLabel = start.isValid() ? start.format('MMM DD') : '';
  const timeLabel =
    start.isValid() && end.isValid()
      ? `${start.format('hh:mm A')} - ${end.format('hh:mm A')}`
      : '';
  const blocksSelection = !hideCheckbox && ((isFull && !isSelected) || (isSignupOpen === false && !isSelected));

  return (
    <Pressable
      onPress={() => !hideCheckbox && !blocksSelection && onToggle(session.id)}
      style={[styles.sessionCard, isSelected && styles.sessionCardSelected, blocksSelection && styles.sessionCardDisabled]}
      disabled={isDisabled || hideCheckbox || blocksSelection}>
      <View style={styles.sessionCardLeft}>
        <Text style={styles.sessionDateTime}>
          🍽️ Lunch - {dateLabel}, {timeLabel}
        </Text>
      </View>
      <View style={styles.sessionCardRight}>
        <Text style={styles.sessionCost}>${Number(session.cost ?? 0).toFixed(2)}</Text>
        <SessionAvailabilityControl
          session={session}
          isSelected={isSelected}
          hideCheckbox={hideCheckbox}
          isFull={isFull}
          isSignupOpen={isSignupOpen}
          opensAtLabel={opensAtLabel}
          onWaitlist={onWaitlist}
          waitlistBusy={waitlistBusy}
          onJoinWaitlist={onJoinWaitlist}
          onLeaveWaitlist={onLeaveWaitlist}
        />
      </View>
    </Pressable>
  );
});

const DiscountBadge = React.memo(function DiscountBadge({
  label,
  active,
}: {
  label: string;
  active: boolean;
}) {
  return (
    <View style={active ? styles.badgeActive : styles.badgeInactive}>
      <Text style={active ? styles.badgeActiveTxt : styles.badgeInactiveTxt}>
        {active ? `${label} ✓` : label}
      </Text>
    </View>
  );
});

const AmountLine = React.memo(function AmountLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.discountRow}>
      <Text style={styles.discountLabel}>{label}:</Text>
      <Text style={styles.discountValue}>{value}</Text>
    </View>
  );
});

const toTitleCase = (v?: string) =>
  v ? v.charAt(0).toUpperCase() + v.slice(1) : '';

function DiscountBreakdown({
  recurringTotal,
  discounts,
  userEvent,
  isEarlyBirdDiscountActive,
  isClassificationDiscountActive,
  isCountDiscountActive,
  isWeekCountDiscountActive,
  addedTax = 0,
}: {
  recurringTotal: RecurringTotal;
  discounts: Discount[];
  userEvent?: any;
  isEarlyBirdDiscountActive: (from?: number | string, to?: number | string) => boolean;
  isClassificationDiscountActive: (classification?: string) => boolean;
  isCountDiscountActive: (from?: number | string, to?: number | string) => boolean;
  isWeekCountDiscountActive: (from?: number | string, to?: number | string) => boolean;
  addedTax?: number;
}) {
  const {t} = useTranslation();
  const originalTotal = recurringTotal.sessionsSubtotal + recurringTotal.lunchSubtotal;
  const earlyBird = discounts.filter(d => d.type === 2);
  const classification = discounts.filter(d => d.type === 3);
  const count = discounts.filter(d => d.type === 1);
  const weeks = discounts.filter(d => d.type === 4);
  return (
    <View style={styles.discountSummary}>
      {userEvent && <Text style={styles.enrolledLabel}>Enrolled</Text>}
      <AmountLine label="Sessions" value={`$${recurringTotal.sessionsSubtotal.toFixed(2)}`} />
      <AmountLine label="Lunch" value={`$${recurringTotal.lunchSubtotal.toFixed(2)}`} />
      {recurringTotal.programDiscount > 0 && (
        <AmountLine label="Discount" value={`-$${recurringTotal.programDiscount.toFixed(2)}`} />
      )}
      {recurringTotal.membershipDiscount > 0 && (
        <AmountLine
          label={t('membership_discount')}
          value={`-$${recurringTotal.membershipDiscount.toFixed(2)}`}
        />
      )}
      {addedTax > 0 && <AmountLine label={t('tax')} value={`$${addedTax.toFixed(2)}`} />}
      {discounts.length > 0 && (
        <View style={styles.badgeRow}>
          {earlyBird.map((d, idx) => (
            <DiscountBadge
              key={d.id ?? `eb${idx}`}
              label={`🐦 Early Bird ${d.percent}%`}
              active={isEarlyBirdDiscountActive(d.from, d.to)}
            />
          ))}
          {classification.map((d, idx) => (
            <DiscountBadge
              key={d.id ?? `cl${idx}`}
              label={`All ${toTitleCase(d.classification)} Sessions ${d.percent}%`}
              active={isClassificationDiscountActive(d.classification)}
            />
          ))}
          {count.map((d, idx) => (
            <DiscountBadge
              key={d.id ?? `ct${idx}`}
              label={`#${d.from}+ Sessions ${d.percent}%`}
              active={isCountDiscountActive(d.from, d.to)}
            />
          ))}
          {weeks.map((d, idx) => (
            <DiscountBadge
              key={d.id ?? `wk${idx}`}
              label={`#${d.from}+ Weeks ${d.percent}%`}
              active={isWeekCountDiscountActive(d.from, d.to)}
            />
          ))}
        </View>
      )}
      <View style={[styles.discountRow, {marginTop: normalize(4)}]}>
        <Text style={styles.totalLabel}>Total:</Text>
        <View style={styles.totalAmountRow}>
          {originalTotal > recurringTotal.total && (
            <Text style={styles.strikethrough}>${originalTotal.toFixed(2)}</Text>
          )}
          <Text style={styles.totalValue}>${(recurringTotal.total + addedTax).toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );
}

const PersonRow = React.memo(function PersonRow({
  user,
  fallback,
  flexDirection,
  extraStyle,
  trailing,
}: {
  user: any;
  fallback: { firstName?: string; lastName?: string; profileImage?: string };
  flexDirection: any;
  extraStyle?: any;
  trailing?: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.row,
        { flexDirection },
        trailing ? { justifyContent: 'space-between' } : null,
        extraStyle,
      ]}>
      <View style={[styles.row, { flexDirection, marginBottom: 0 }]}>
        {user?.profileImage || fallback.profileImage ? (
          <FastImage
            source={{ uri: user?.profileImage || fallback.profileImage }}
            style={styles.managerImg}
          />
        ) : (
          <View style={[styles.managerImg, styles.avatarPlaceholder]}>
            <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
          </View>
        )}
        <Text style={styles.managerTxt}>
          {[user?.firstName ?? fallback.firstName, user?.lastName ?? fallback.lastName]
            .filter(Boolean)
            .join(' ')}
        </Text>
      </View>
      {trailing}
    </View>
  );
});

const ProgramDetailContent = ({
  route,
}: {
  route: { params: { id: number; openWaiver?: boolean } };
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { clubInfo, sports } = useAppSelector(state => state.clubReducer);
  const { userInfo, userMemberships, userClubs } = useAppSelector(state => state.userReducer);
  const { canManageProgram } = useFacilityPermission();
  const isInstructor =
    Number(userClubs?.find((x: any) => x.facilityId == clubInfo?.id)?.roleId) === 9;
  const id = route?.params?.id;
  const [programItem, setProgramItem] = useState<any>(null);
  const [userInfoMap, setUserInfoMap] = useState<any[]>([]);
  const [courtResources, setCourtResources] = useState<any[]>([]);
  const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([]);
  const [selectedLunchIds, setSelectedLunchIds] = useState<number[]>([]);
  const [waitlistVisible, setWaitlistVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [waitlistCount, setWaitlistCount] = useState(0);

  async function fetchData() {
    const leagueRes = await getLeagueAction(id);
    if (leagueRes?.data) {
      setProgramItem(leagueRes.data[0]);
      setUserInfoMap(leagueRes.config?.userInfo ?? []);
    }
  }

  const loadWaitlistCount = useCallback(async () => {
    if (!id) return;
    const res: any = await getEventWaitlistAction(id);
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    setWaitlistCount(list.length);
  }, [id]);

  const getCourtName = (item: any): string | null => {
    if (item?.resources?.length > 0) {
      return item.resources
        .map((r: any) => courtResources.find((c: any) => c.id === r.resourceId)?.name)
        .filter(Boolean)
        .join(', ');
    }
    if (item?.resourceName) {
      return item.resourceName;
    }
    if (item?.resourceId) {
      return (
        courtResources.find((c: any) => c.id === item.resourceId)?.name ?? null
      );
    }
    return null;
  };

  const userInfoById = useMemo(() => {
    const map = new Map<number, any>();
    (userInfoMap ?? []).forEach((u: any) => map.set(u.id, u));
    return map;
  }, [userInfoMap]);

  const getUser = useCallback(
    (userId: number) => userInfoById.get(userId),
    [userInfoById],
  );

  useEffect(() => {
    fetchData();
    if (clubInfo?.id) {
      getResourcesCourtsAction({clubId: clubInfo.id}).then(res => {
        if (res?.data) {
          setCourtResources(res.data);
        }
      });
    }
    if (canManageProgram) {
      loadWaitlistCount();
    }
  }, []);

  // The waitlist count badge above only reflects the mount-time fetch above,
  // so it goes stale after a member joins/leaves the waitlist elsewhere while
  // this screen sits in the nav stack. Refetch (silently) on every later focus
  // — skips the very first focus since the mount effect already covers it.
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      fetchData();
      if (canManageProgram) loadWaitlistCount();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canManageProgram, loadWaitlistCount]),
  );

  useRefetchOnForeground(
    () => Promise.all([fetchData(), canManageProgram ? loadWaitlistCount() : undefined]),
    () => navigation.isFocused(),
  );

  useFocusEffect(
    useCallback(() => {
      if (!canManageProgram || !id) return;
      const interval = setInterval(loadWaitlistCount, 30000);
      return () => clearInterval(interval);
    }, [canManageProgram, id, loadWaitlistCount]),
  );

  const isRecurring = programItem?.recurring === 2;

  // Matches web (SelectSessionsModal.tsx / program.tsx): gate strictly on the
  // raw value, partial-day is allowed whenever individual-day is allowed too.
  const individualDayRegistrationFlag = !!programItem?.individualRegistration;
  const partialDayRegistrationFlag =
    individualDayRegistrationFlag || !!programItem?.partialDayRegistration;
  const flagOn = (v: any) => v == null || Number(v) === 1;
  const individualWeekRegistrationFlag = flagOn(programItem?.individualWeekRegistration);

  const { sportColor, sportName, sportIcon } = useMemo(() => {
    const sportColor = sportColors.find(x => x.sportId == programItem?.sportId);
    const sportName = sports?.find((x: any) => x.id == programItem?.sportId)?.name || '';
    const { icon: sportIcon } = calendarAssetsHandler(programItem?.sportId);
    return { sportColor, sportName, sportIcon };
  }, [programItem?.sportId, sports]);

  const formatLabel =
    programItem?.facilityEventTypeName ||
    (typeof programItem?.eventType === 'string' ? programItem.eventType : '') ||
    programItem?.eventTypeName ||
    '';

  const sessionsList: Session[] = programItem?.sessions ?? [];

  
  const recurringCapacity = sessionsList.reduce((sum, s) => sum + (s.capacity ?? 0), 0);
  const recurringEnrolled = sessionsList.reduce((sum, s) => sum + (s.enrolledCount ?? 0), 0);

  const allowClubCredit =
    (clubInfo?.paymentModelId ?? 0) !== 1 && clubInfo?.allowClubCredit !== false;

  const membershipInfo = useMemo(() => {
    const match = userMemberships?.find(
      (x: any) => x.membership.facilityMembership.facilityId === clubInfo?.id,
    );
    return match && match.endTime > moment().unix()
      ? match.membership?.facilityMembership
      : null;
  }, [userMemberships, clubInfo?.id]);

  
  const timeBasedDiscountPercent = useMemo(() => {
    const discounts: Discount[] = programItem?.discounts ?? [];
    const type2 = discounts.filter(d => d.type === 2);
    if (!type2.length || !programItem?.startDate) return 0;
    const daysInAdvance = moment.unix(programItem.startDate).diff(moment(), 'days');
    let best = 0;
    type2.forEach(d => {
      const from = d.from != null ? Number(d.from) : NaN;
      const to = d.to != null ? Number(d.to) : NaN;
      const pct = d.percent != null ? Number(d.percent) : 0;
      if (!Number.isFinite(from) || !Number.isFinite(pct) || pct <= 0) return;
      const matches = !Number.isFinite(to) || to <= 0
        ? daysInAdvance <= from
        : daysInAdvance >= Math.min(from, to) && daysInAdvance <= Math.max(from, to);
      if (matches) best = Math.max(best, pct);
    });
    return best;
  }, [programItem?.discounts, programItem?.startDate]);

  const amount = useMemo(() => {
    let amt = programItem?.cost;
    if (membershipInfo) {
      amt = ((100 - membershipInfo?.discountProgram) * amt) / 100;
    }
    if (timeBasedDiscountPercent > 0) {
      amt = (amt * (100 - timeBasedDiscountPercent)) / 100;
    }
    return amt;
  }, [programItem?.cost, timeBasedDiscountPercent, membershipInfo]);

  const {
    recurringSessions,
    lunchSessions,
    userEvent,
    enrolledSessionIds,
    enrolledLunchIds,
    activeSessionIds,
    activeLunchIds,
    discounts,
    activeRecurringSessions,
    recurringTotal,
    weekIndexed,
    weekGroups,
  } = useMemo(() => {
    const isWeeklyProgram = sessionsList.some(s => s.weekIndex != null);
    const recurringSessions = sessionsList.filter(s => s.eventCategoryId === RECURRING_CATEGORY_ID);
    const lunchSessions = isWeeklyProgram
      ? []
      : sessionsList.filter(s => s.eventCategoryId !== RECURRING_CATEGORY_ID);

    const weekGroups = isWeeklyProgram
      ? Array.from(
          recurringSessions
            .filter(s => s.weekIndex != null)
            .reduce((map: Map<number, Session[]>, s) => {
              const idx = Number(s.weekIndex);
              if (!map.has(idx)) map.set(idx, []);
              map.get(idx)!.push(s);
              return map;
            }, new Map<number, Session[]>())
            .entries(),
        )
          .sort((a, b) => a[0] - b[0])
          .map(([weekIndex, rows]) => ({
            weekIndex,
            weekName: rows[0]?.weekName || `Week ${weekIndex + 1}`,
            rows: rows
              .slice()
              .sort((a, b) => moment(a.startDateString).diff(moment(b.startDateString))),
          }))
      : [];

    const userEvents: any[] = programItem?.userEvents?.length > 0 ? [...programItem.userEvents] : [];
    const userEvent = userEvents?.find(x => x.userId === userInfo?.userId);

    const enrolledSessionIds =
      userEvent && isRecurring
        ? recurringSessions
            .filter(
              s =>
                Array.isArray(s.userEvents) &&
                s.userEvents.some(ue => ue.userId === userInfo?.userId),
            )
            .map(s => s.id)
        : [];
    const enrolledLunchIds =
      userEvent && isRecurring
        ? lunchSessions
            .filter(
              s =>
                Array.isArray(s.userEvents) &&
                s.userEvents.some(ue => ue.userId === userInfo?.userId),
            )
            .map(s => s.id)
        : [];

    const activeSessionIds = userEvent && isRecurring ? enrolledSessionIds : selectedSessionIds;
    const activeLunchIds = userEvent && isRecurring ? enrolledLunchIds : selectedLunchIds;

    const discounts: Discount[] = programItem?.discounts ?? [];
    const activeRecurringSessions = recurringSessions.filter(s =>
      activeSessionIds.includes(s.id),
    );

    const recurringTotal = isRecurring
      ? getRecurringTotal(
          sessionsList,
          discounts,
          activeSessionIds,
          activeLunchIds,
          membershipInfo?.discountProgram,
        )
      : null;

    return {
      recurringSessions,
      lunchSessions,
      userEvent,
      enrolledSessionIds,
      enrolledLunchIds,
      activeSessionIds,
      activeLunchIds,
      discounts,
      activeRecurringSessions,
      recurringTotal,
      weekIndexed: isWeeklyProgram,
      weekGroups,
    };
  }, [sessionsList, programItem?.userEvents, programItem?.discounts, userInfo?.userId, isRecurring, selectedSessionIds, selectedLunchIds, membershipInfo]);

  const isCountDiscountActive = (from?: number | string, to?: number | string) => {
    const count = activeRecurringSessions.length;
    if (!count) { return false; }
    const fromNum = from != null ? Number(from) : NaN;
    const toNum = to != null ? Number(to) : fromNum;
    if (!Number.isFinite(fromNum)) { return false; }
    return (
      count >= fromNum &&
      (!Number.isFinite(toNum) || toNum <= 0 || count <= toNum)
    );
  };

  const isEarlyBirdDiscountActive = (from?: number | string, to?: number | string) => {
    if (!activeRecurringSessions.length) { return false; }
    const now = moment();
    const moments = activeRecurringSessions
      .map(s => (s.startDateString ? moment(s.startDateString) : null))
      .filter((m): m is moment.Moment => m != null && m.isValid());
    if (!moments.length) { return false; }
    const daysInAdvance = moment.min(moments).diff(now, 'days');
    const fromNum = from != null ? Number(from) : NaN;
    const toNum = to != null ? Number(to) : NaN;
    if (!Number.isFinite(fromNum)) { return false; }
    return !Number.isFinite(toNum) || toNum <= 0
      ? daysInAdvance <= fromNum
      : daysInAdvance >= Math.min(fromNum, toNum) && daysInAdvance <= Math.max(fromNum, toNum);
  };

  const isClassificationDiscountActive = (classification?: string) => {
    if (!classification || !activeRecurringSessions.length) { return false; }
    const group = recurringSessions.filter(s => s.classification === classification);
    return (
      group.length > 0 && group.every(s => activeSessionIds.includes(s.id))
    );
  };

  const isWeekCountDiscountActive = (from?: number | string, to?: number | string) => {
    const weekCount = countDistinctWeeks(recurringSessions, activeSessionIds);
    const fromNum = from != null ? Number(from) : NaN;
    const toNum = to != null ? Number(to) : fromNum;
    if (!Number.isFinite(fromNum)) { return false; }
    return weekCount >= fromNum && (!Number.isFinite(toNum) || toNum <= 0 || weekCount <= toNum);
  };

  const toggleSession = useCallback((sId: number) => {
    if (userEvent) { return; }
    setSelectedSessionIds(prev =>
      prev.includes(sId) ? prev.filter(x => x !== sId) : [...prev, sId],
    );
  }, [userEvent]);

  const toggleLunch = useCallback((sId: number) => {
    if (userEvent) { return; }
    setSelectedLunchIds(prev =>
      prev.includes(sId) ? prev.filter(x => x !== sId) : [...prev, sId],
    );
  }, [userEvent]);

  const allSessionIds = useMemo(() => recurringSessions.map(s => s.id), [recurringSessions]);
  const allSessionsSelected =
    allSessionIds.length > 0 && allSessionIds.every(id => selectedSessionIds.includes(id));
  const toggleAllSessions = useCallback(() => {
    if (userEvent) { return; }
    setSelectedSessionIds(allSessionsSelected ? [] : allSessionIds);
  }, [userEvent, allSessionsSelected, allSessionIds]);

  const allLunchIds = useMemo(() => lunchSessions.map(s => s.id), [lunchSessions]);
  const allLunchSelected =
    allLunchIds.length > 0 && allLunchIds.every(id => selectedLunchIds.includes(id));
  const toggleAllLunch = useCallback(() => {
    if (userEvent) { return; }
    setSelectedLunchIds(allLunchSelected ? [] : allLunchIds);
  }, [userEvent, allLunchSelected, allLunchIds]);

  const isSessionSignupOpen = useCallback(
    (session: Session) => {
      if (!programItem?.earlySignupLimitEnabled) {
        return true;
      }
      const opensAt = moment(session.startDateString)
        .subtract(programItem.earlySignupDaysBefore || 0, 'days')
        .subtract(programItem.earlySignupHoursBefore || 0, 'hours');
      return moment().isSameOrAfter(opensAt);
    },
    [programItem?.earlySignupLimitEnabled, programItem?.earlySignupDaysBefore, programItem?.earlySignupHoursBefore],
  );

  const isSessionFull = useCallback((session: Session) => {
    const remaining = session.capacity ? session.capacity - (session.enrolledCount ?? 0) : null;
    return remaining !== null && remaining <= 0;
  }, []);

  const getSessionOpensAtLabel = useCallback(
    (session: Session) => {
      if (!programItem?.earlySignupLimitEnabled) {
        return undefined;
      }
      return moment(session.startDateString)
        .subtract(programItem.earlySignupDaysBefore || 0, 'days')
        .subtract(programItem.earlySignupHoursBefore || 0, 'hours')
        .format('MMM DD');
    },
    [programItem?.earlySignupLimitEnabled, programItem?.earlySignupDaysBefore, programItem?.earlySignupHoursBefore],
  );

  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({});
  const toggleWeekExpanded = useCallback((weekIndex: number) => {
    setExpandedWeeks(prev => ({...prev, [weekIndex]: !prev[weekIndex]}));
  }, []);

  const weekSelectableIds = useCallback(
    (weekIndex: number) => {
      const week = weekGroups.find(w => w.weekIndex === weekIndex);
      if (!week) { return []; }
      return week.rows
        .filter(s => !isSessionFull(s) && isSessionSignupOpen(s))
        .map(s => s.id);
    },
    [weekGroups, isSessionFull, isSessionSignupOpen],
  );

  const isWeekChecked = useCallback(
    (weekIndex: number) => {
      const ids = weekSelectableIds(weekIndex);
      return ids.length > 0 && ids.every(id => selectedSessionIds.includes(id));
    },
    [weekSelectableIds, selectedSessionIds],
  );

  const toggleWeekSelection = useCallback(
    (weekIndex: number) => {
      if (userEvent) { return; }
      if (!individualWeekRegistrationFlag) {
        toggleAllSessions();
        return;
      }
      const ids = weekSelectableIds(weekIndex);
      const allSelected = ids.length > 0 && ids.every(id => selectedSessionIds.includes(id));
      setSelectedSessionIds(prev =>
        allSelected
          ? prev.filter(id => !ids.includes(id))
          : Array.from(new Set([...prev, ...ids])),
      );
    },
    [userEvent, individualWeekRegistrationFlag, weekSelectableIds, selectedSessionIds, toggleAllSessions],
  );

  const [waitlistBusyId, setWaitlistBusyId] = useState<number | null>(null);
  const [sessionWaitlistedIds, setSessionWaitlistedIds] = useState<number[]>([]);
  const [waitlistPrefSessionId, setWaitlistPrefSessionId] = useState<number | null>(null);
  const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto');

  useEffect(() => {
    setSessionWaitlistedIds(
      sessionsList
        .filter(s => s.userWaitlist?.some(u => u.userId === userInfo?.userId))
        .map(s => s.id),
    );
  }, [sessionsList, userInfo?.userId]);

  // Opens the preference dialog first - the actual join only fires once, on
  // Save, with whichever preference (auto-book vs notify) was picked there.
  const requestJoinSessionWaitlist = (sessionId: number) => {
    setWaitlistPreference('auto');
    setWaitlistPrefSessionId(sessionId);
  };

  const saveSessionWaitlistPreference = async () => {
    const sessionId = waitlistPrefSessionId;
    if (!userInfo?.userId || sessionId == null) { return; }
    setWaitlistBusyId(sessionId);
    try {
      const res = await joinEventWaitlistAction({
        userIds: [userInfo.userId],
        eventId: sessionId,
        autoBook: waitlistPreference === 'auto',
      });
      if (res && !(res as any).error) {
        setSessionWaitlistedIds(prev => [...prev, sessionId]);
        setWaitlistPrefSessionId(null);
      } else {
        const msg = (res as any)?.error || t('error_occurred');
        if (String(msg).toLowerCase().includes('waitlist')) {
          setSessionWaitlistedIds(prev => [...prev, sessionId]);
          setWaitlistPrefSessionId(null);
        } else {
          Toast.show({ type: 'error', text2: msg });
        }
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };

  const handleLeaveSessionWaitlist = async (sessionId: number) => {
    if (!userInfo?.userId) { return; }
    setWaitlistBusyId(sessionId);
    try {
      const res = await leaveEventWaitlistAction(sessionId);
      if (res && !(res as any).error) {
        setSessionWaitlistedIds(prev => prev.filter(id => id !== sessionId));
      } else {
        Toast.show({ type: 'error', text2: (res as any)?.error || t('error_occurred') });
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };


  const setup = async (customer: string | null, ephemeralKey: string | null, paymentIntent: string) => {
    const { error } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      ...(customer ? {customerId: customer} : {}),
      returnURL: 'courtmatch://payment',
      ...(ephemeralKey ? {customerEphemeralKeySecret: ephemeralKey} : {}),
      paymentIntentClientSecret: paymentIntent,
      applePay: { merchantCountryCode: 'US' },
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: { name: userInfo?.firstName, email: userInfo?.email },
    });
    if (error) { console.log('initPaymentSheet error', error); }
  };

  const [isSubmit, setIsSubmit] = useState(false);
  const [useCredit, setUseCredit] = useState(false);
  const [creditBalance, setCreditBalance] = useState(0);
  const [isCreditLoading, setIsCreditLoading] = useState(false);

  useEffect(() => {
    if (!allowClubCredit || !clubInfo?.id) return;
    setIsCreditLoading(true);
    getCreditBalanceAction(clubInfo.id)
      .then(b => setCreditBalance(Number(b) || 0))
      .finally(() => setIsCreditLoading(false));
  }, [clubInfo?.id, allowClubCredit]);

  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const fetchSavedCards = () => {
    if (!userInfo?.userId) {
      return;
    }
    setIsLoadingCards(true);
    getUserCardsAction(userInfo.userId)
      .then(data => {
        const list = (data as any)?.data ?? data;
        setSavedCards(Array.isArray(list) ? list : []);
      })
      .finally(() => setIsLoadingCards(false));
  };

  const payAmount = isRecurring && recurringTotal ? recurringTotal.total : amount;
  const {taxAmount, included: taxIncluded} = useTaxQuote(
    clubInfo?.id,
    payAmount > 0 ? [{category: 'programs', amount: payAmount}] : [],
  );
  const displayCost = payAmount + (taxIncluded ? 0 : taxAmount);

  useEffect(() => {
    setSelectedCard(null);
    if (payAmount > 0 && userInfo?.userId && clubInfo?.id) {
      fetchSavedCards();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payAmount > 0, userInfo?.userId, clubInfo?.id]);

  const handleAddCard = async () => {
    if (!userInfo?.userId || isAddingCard) {
      return;
    }
    setIsAddingCard(true);
    try {
      const setupData = await setupSelfCardAction();
      const clientSecret = setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;

      if (!clientSecret) {
        Toast.show({type: 'error', text2: t('payment_failed')});
        return;
      }

      const {error: initError} = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: {merchantCountryCode: 'US'},
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({type: 'error', text2: initError.message});
        return;
      }

      const {error: presentError} = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({type: 'error', text2: presentError.message});
        }
        return;
      }

      const {setupIntent} = await retrieveSetupIntent(clientSecret);
      if (setupIntent?.paymentMethodId) {
        const confirmResult = await confirmUserCardAction(userInfo.userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({type: 'error', text2: t('payment_failed')});
          return;
        }
        fetchSavedCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const [creatingChat, setCreatingChat] = useState(false);

  const startChat = async (userIds: number[]) => {
    if (creatingChat || userIds.length === 0) return;
    setCreatingChat(true);
    try {
      const participants = userIds.map(uid => ({userId: uid}));
      const res: any = await createChat({
        participants,
        facilityId: clubInfo?.id,
        eventId: programItem?.id,
      });
      if (res?.status?.toString().startsWith('2') && res?.data?._id) {
        (navigation as any).navigate('MessageIndex', {id: res.data._id});
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setCreatingChat(false);
    }
  };

  const [isCheckingIn, setIsCheckingIn] = useState(false);

 
  const todaysSession = isRecurring
    ? recurringSessions.find(
        s =>
          enrolledSessionIds.includes(s.id) &&
          s.startDateString &&
          moment(s.startDateString).isSame(moment(), 'day'),
      )
    : undefined;
  const todaysSessionUserEvent = todaysSession?.userEvents?.find(
    (u: any) => u.userId === userInfo?.userId,
  );

  const isCheckedIn = isRecurring
    ? !!(todaysSessionUserEvent?.isCheckedIn ?? todaysSessionUserEvent?.checkedIn)
    : !!(userEvent?.isCheckedIn ?? userEvent?.checkedIn);

  const isEventToday = isRecurring
    ? !!todaysSession
    : !!programItem?.startDate && moment.unix(programItem.startDate).isSame(moment(), 'day');

  const canCheckIn = !!userEvent && isEventToday;

  const checkInHandler = async () => {
    const checkInEventId = isRecurring ? todaysSession?.id : programItem?.id;
    if (!userInfo?.userId || !clubInfo?.id || !checkInEventId) { return; }
    setIsCheckingIn(true);
    try {
      const res = await checkinClubAction({
        clubId: clubInfo.id,
        userId: userInfo.userId,
        guests: null,
        eventId: checkInEventId,
      });
      if (res) {
        Toast.show({ type: 'success', text2: t('checked_in_successfully') });
        fetchData();
      }
    } catch (err: any) {
      const message = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      Toast.show({ type: 'error', text2: message || t('error_occurred') || 'An error occurred' });
    } finally {
      setIsCheckingIn(false);
    }
  };

  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);

  const refundableAmount = getRefundableAmount(userEvent, amount, clubInfo?.paymentModelId);

  const leaveHandler = () => {
    if (refundableAmount > 0) {
      setLeaveConfirmVisible(true);
      return;
    }
    unenrollHandler();
  };

  const unenrollHandler = async (preview?: LeaveRefundPreview | null) => {
    if (!userInfo?.userId) { return; }
    setIsSubmit(true);
    try {
      const res = await removeUserFromProgramAction({
        userIds: [userInfo.userId],
        eventId: programItem?.id,
      });
      setLeaveConfirmVisible(false);
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'Failed to leave program' });
        return;
      }
      Toast.show({ type: 'success', text2: getLeaveRefundToast(t, refundableAmount, preview) });
      fetchData();
    } catch (err: any) {
      setLeaveConfirmVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to leave program'),
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const submitEnroll = async (ids?: number[]) => {
    if (!userInfo?.userId) {
      return;
    }
    const enrollIds = ids ?? [userInfo.userId];
    const onBehalf = enrollIds.length !== 1 || enrollIds[0] !== userInfo.userId;
    const payload: any = { userIds: enrollIds, eventId: programItem?.id };
    if (isRecurring && selectedSessionIds.length) {
      payload.selectedSessionIds = selectedSessionIds;
    }
    if (isRecurring && selectedLunchIds.length) {
      payload.selectedLunchIds = selectedLunchIds;
    }

    const isSplitPayment = !onBehalf && useCredit && creditBalance > 0 && payAmount > 0;
    const useSavedCard = !isSplitPayment && payAmount > 0 && !!selectedCard;

    if (payAmount > 0) {
      setIsSubmit(true);
      try {
        if (useSavedCard) {
          const res = await updatePaymentAction({
            payload: {
              ...payload,
              eventType: 'PROGRAM',
              amount: payAmount,
              stripeCustomerId: selectedCard.stripeCustomerId,
              stripePaymentMethodId: selectedCard.stripePaymentMethodId,
              clubId: clubInfo?.id,
            },
            clubId: clubInfo?.id,
          });
          const cardPaid = (res as any)?.data?.cardPaid;
          if (cardPaid) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
          } else {
            Toast.show({ type: 'error', text2: t('payment_failed') });
          }
        } else if (isSplitPayment) {
          // Split: credit covers part, Stripe handles remainder
          const pendingRes = await updatePaymentAction({
            payload: {
              ...payload,
              eventType: 'PROGRAM',
              amount: payAmount,
              createPendingOnly: true,
              clubId: clubInfo?.id,
            },
            clubId: clubInfo?.id,
          });
          const pendingId = (pendingRes as any)?.data?.id;
          if (!pendingRes || !pendingId) {
            Toast.show({ type: 'error', text2: t('payment_failed') });
            return;
          }

          const creditToApply = Math.min(creditBalance, displayCost);
          const splitRes = await initiateSplitPaymentAction({
            paymentId: pendingId,
            eventId: programItem?.id,
            creditAmount: creditToApply,
            app: payAmount > 0,
            selectedSessionIds: isRecurring ? selectedSessionIds : undefined,
            selectedLunchIds: isRecurring ? selectedLunchIds : undefined,
          });
          if (splitRes.fullyPaidByCredit) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
          } else if (splitRes.paymentIntent) {
            await setup(null, null, splitRes.paymentIntent);
            const { error } = await presentPaymentSheet();
            if (error) {
              Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
            } else {
              Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
              fetchData();
            }
          }
        } else {
          // Full Stripe payment
          payload.sessionId = null;
          payload.eventType = 'PROGRAM';
          payload.amount = payAmount;
          payload.app = true;

          const res: any = await updatePaymentAction({
            payload: { ...payload, clubId: clubInfo?.id },
            clubId: clubInfo?.id,
          });
          if (res?.data === true) {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
            return;
          }
          const paymentIntent = res?.data?.paymentIntent;
          if (!paymentIntent) {
            Toast.show({ type: 'error', text2: res?.error || t('payment_failed') });
            return;
          }
          await setup(null, null, paymentIntent);
          const { error } = await presentPaymentSheet();
          if (error) {
            Toast.show({ type: 'error', text2: error.message ?? t('payment_failed') });
          } else {
            Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
            fetchData();
          }
        }
      } catch (err: any) {
        const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
        const message = Array.isArray(raw) ? raw.join(', ') : raw;
        Toast.show({ type: 'error', text2: message || t('payment_failed') });
      } finally {
        setIsSubmit(false);
      }
      return;
    }

    setIsSubmit(true);
    try {
      const res = await addUserToProgramAction(payload);
      if (res) {
        Toast.show({ type: 'success', text2: getEnrollSuccessToast(t, enrollIds.length) });
        fetchData();
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to enroll'),
      });
    } finally {
      setIsSubmit(false);
    }
  };

  const waiverGate = useWaiverGate({
    eventId: id,
    userId: userInfo?.userId,
    firstName: userInfo?.firstName,
    lastName: userInfo?.lastName,
    email: userInfo?.email,
    phone: userInfo?.phone,
    gender: userInfo?.gender,
    dob: userInfo?.dob,
    facilityId: clubInfo?.id,
    clubName: clubInfo?.name,
    skip: !!userEvent,
    eager: true,
    onProceed: () => submitEnroll(),
  });

  const openWaiverRequestedRef = useRef(!!route?.params?.openWaiver);
  useEffect(() => {
    if (!openWaiverRequestedRef.current || !waiverGate.pendingWaiver) return;
    openWaiverRequestedRef.current = false;
    waiverGate.openWaiverModalWithoutProceeding();
  }, [waiverGate.pendingWaiver]);

  const familyWaiver = useFamilyWaiverGate();
  const [isCheckingFamilyWaiver, setIsCheckingFamilyWaiver] = useState(false);

  const enrollUsers = async (userIds: number[], people?: FamilyPeopleById) => {
    if (userIds.length === 1 && userIds[0] === userInfo?.userId) {
      await waiverGate.gate();
      return;
    }
    setIsCheckingFamilyWaiver(true);
    let signed = false;
    try {
      signed = await familyWaiver.gateUsers(Number(programItem?.id ?? id), userIds, people);
    } finally {
      setIsCheckingFamilyWaiver(false);
    }
    if (!signed) { return; }
    await submitEnroll(userIds);
  };

  const familyEnroll = useFamilyEnroll(enrollUsers);

  const enrollHandler = async () => {
    if (!userInfo?.userId) { return; }
    familyEnroll.start();
  };

  const enrollDisabled =
    (isRecurring && selectedSessionIds.length === 0 && !userEvent) ||
    (!!programItem?.capacity && programItem.capacity - (programItem?.enrolledCount ?? 0) < 1 && !isRecurring);

  const [cancelProgramVisible, setCancelProgramVisible] = useState(false);

  const cancelProgramSummary = useMemo(
    () => buildProgramCancelSummary(programItem, clubInfo?.timeFormat),
    [programItem, clubInfo?.timeFormat],
  );

  const cancelProgramWithRefund = async ({
    waiveFee,
    refundSource,
    reason,
    deleteRecurring = 0,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
    deleteRecurring?: 0 | 1;
  }) => {
    if (!reason) return;
    setIsDeleting(true);
    try {
      const res = await cancelEventWithRefundAction(id, {
        deleteRecurring,
        reason,
        waiveFee,
        refundSource,
      });
      setCancelProgramVisible(false);
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'Failed to cancel program' });
        return;
      }
      Toast.show({
        type: 'success',
        text2:
          refundSource === 'cash' || refundSource === 'external_billing'
            ? t('event_cancelled_refunds_pending')
            : t('event_cancelled') || 'Event cancelled',
      });
      if (refundSource !== 'no_refund') {
        (navigation as any).replace('ReservationRefundTracking', {
          eventId: id,
          eventName: programItem?.name,
          startDateString: programItem?.startDateString,
          endDateString: programItem?.endDateString,
          includeSeries: deleteRecurring === 1,
        });
      } else {
        navigation.goBack();
      }
    } catch (err: any) {
      setCancelProgramVisible(false);
      Toast.show({
        type: 'error',
        text2: getErrorMessage(err, t('error_occurred') || 'Failed to cancel program'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDelete = () => {
    setCancelProgramVisible(true);
  };

  if (!programItem) {
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
        <ActivityIndicator size="large" color={myColors.primary} />
      </View>
    );
  }

  const instructorsBlock = programItem?.instructors?.length > 0 ? (
    <View style={{ marginTop: normalize(24) }}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.headTitle}>{t('instructors')}</Text>
      </View>
      {programItem?.instructors?.map((i: any) => (
        <PersonRow
          key={i.instructorId}
          user={getUser(i.instructorId)}
          fallback={{
            firstName: i.firstName,
            lastName: i.lastName,
            profileImage: i.profileImage,
          }}
          flexDirection={langStyle.flexDirection}
          extraStyle={{ marginTop: normalize(8) }}
          trailing={
            <Pressable
              onPress={() =>
                startChat(programItem.instructors.map((ins: any) => ins.instructorId))
              }
              disabled={creatingChat}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              {creatingChat ? (
                <ActivityIndicator color={myColors.primary} size="small" />
              ) : (
                <ChatBubbleSvg />
              )}
            </Pressable>
          }
        />
      ))}
    </View>
  ) : null;

  const aboutBlock = programItem?.description ? (
    <View style={{ marginTop: normalize(24), gap: normalize(8) }}>
      <Text style={styles.headTitle}>{t('about')}</Text>
      <Text style={styles.about}>
        {descriptionExpanded || programItem.description.length <= 300
          ? programItem.description
          : `${programItem.description.slice(0, 300)}...`}
      </Text>
      {programItem.description.length > 300 && (
        <Pressable onPress={() => setDescriptionExpanded(value => !value)}>
          <Text style={styles.descriptionToggleTxt}>
            {descriptionExpanded ? 'Less' : 'More'}
          </Text>
        </Pressable>
      )}
    </View>
  ) : null;

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={programItem?.name} icon="back" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ paddingTop: normalize(16), paddingHorizontal: normalize(16) }}>
        <View style={styles.coverImgWrap}>
          <FastImage
            style={styles.coverImg}
            source={
              programItem?.imageLinks?.files?.[0]?.link
                ? { uri: programItem?.imageLinks?.files?.[0]?.link }
                : require('../../assets/images/program.png')
            }
          />
          {canManageProgram ? (
            <View style={styles.overlayActions}>
              <Pressable
                style={styles.overlayBtn}
                onPress={() =>
                  navigation.navigate('AddProgram' as never, {
                    activeId: programItem,
                    onDone: fetchData,
                  } as never)
                }>
                <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
              </Pressable>
              <Pressable
                style={[styles.overlayBtn, styles.overlayBtnDanger]}
                disabled={isDeleting}
                onPress={confirmDelete}>
                {isDeleting ? (
                  <ActivityIndicator size="small" color={myColors.error} />
                ) : (
                  <TrashSvg width={normalize(16)} height={normalize(16)} color={myColors.error} />
                )}
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={{ marginVertical: normalize(8) }}>
          <Text style={styles.clubTxt} numberOfLines={2} ellipsizeMode="tail">
            {programItem?.name}
          </Text>

          {sportName || formatLabel ? (
            <View style={styles.sportBadgeRow}>
              {sportName ? (
                <View
                  style={[
                    styles.sportBadge,
                    {backgroundColor: sportColor?.bgColor || myColors.neutral95},
                  ]}>
                  {sportIcon}
                  <Text
                    style={[
                      styles.sportBadgeTxt,
                      {color: sportColor?.textColor || myColors.neutral30},
                    ]}>
                    {sportName}
                  </Text>
                </View>
              ) : null}
              {formatLabel ? (
                <View style={styles.formatBadge}>
                  <Text style={styles.formatBadgeTxt}>{formatLabel}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={{ marginTop: normalize(16) }}>
            {!isRecurring && (
              <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <ProgramCalendarSvg />
                <Text style={styles.baseRowTxt}>
                  {moment.unix(programItem?.startDate).format('ddd, MMM DD - hh:mm A ')}
                  {' - '}
                  {moment.unix(programItem?.endDate).format(' hh:mm A')}
                </Text>
              </View>
            )}

            {/* <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <CourtSvg />
              <Text style={styles.baseRowTxt}>{programItem?.facility?.name}</Text>
            </View> */}

            {(() => {
              const courtName = getCourtName(programItem);
              return courtName ? (
                <View
                  style={[
                    styles.row,
                    {flexDirection: langStyle.flexDirection},
                  ]}>
                  <CourtSvg />
                  <Text style={styles.baseRowTxt}>{courtName}</Text>
                </View>
              ) : null;
            })()}

            <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <ChartSvg />
              <Text style={styles.baseRowTxt}>
                NTRP{' '}
                {programItem?.levelMinId || programItem?.levelMaxId
                  ? `${programItem?.levelMinId ? programItem.levelMinId + ' - ' : ''}${programItem?.levelMaxId ?? ''}`
                  : '-'}
              </Text>
            </View>

            {waiverGate.pendingWaiver ? (
              <Pressable
                style={[styles.row, { flexDirection: langStyle.flexDirection }]}
                onPress={waiverGate.openWaiverModal}>
                <DocSvg width={normalize(18)} height={normalize(18)} />
                <Text style={styles.waiverLinkTxt}>{waiverGate.pendingWaiver.name}</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Sessions & Lunch — only the recurring==2 sessions/lunch program type;
              recurring==1 occurrences belong solely in the card-level dropdown. */}
          {isRecurring && sessionsList.length > 0 && (
            <View style={{ marginTop: normalize(24) }}>
              <Text style={styles.headTitle}>Sessions & Lunch</Text>
              <View style={{ marginTop: normalize(12), gap: normalize(8) }}>
                {weekIndexed ? (
                  <>
                    {!canManageProgram && !userEvent && !individualWeekRegistrationFlag && recurringSessions.length > 0 && (
                      <Checkbox
                        label={t('select_entire_program') || 'Select entire program'}
                        checked={allSessionsSelected}
                        onPress={toggleAllSessions}
                      />
                    )}
                    {weekGroups.map(week => {
                      const weekExpanded = !!expandedWeeks[week.weekIndex];
                      const weekStart = moment(week.rows[0]?.startDateString);
                      const weekEnd = moment(week.rows[week.rows.length - 1]?.startDateString);
                      const weekdays = Array.from(
                        new Set(week.rows.map(r => moment(r.startDateString).format('ddd'))),
                      );
                      const weekTotal = week.rows.reduce((sum, s) => sum + Number(s.cost ?? 0), 0);
                      const weekChecked = isWeekChecked(week.weekIndex);
                      return (
                        <View key={week.weekIndex} style={styles.weekGroupCard}>
                          <Pressable
                            style={styles.weekGroupHeader}
                            onPress={() => toggleWeekExpanded(week.weekIndex)}>
                            {!canManageProgram && !userEvent && individualWeekRegistrationFlag ? (
                              <Pressable
                                hitSlop={8}
                                onPress={() => toggleWeekSelection(week.weekIndex)}
                                style={[styles.checkbox, weekChecked && styles.checkboxSelected]}>
                                {weekChecked && <Text style={styles.checkmark}>✓</Text>}
                              </Pressable>
                            ) : null}
                            <View style={{ flex: 1 }}>
                              <Text style={styles.weekGroupTitle}>{week.weekName}</Text>
                              <Text style={styles.weekGroupSubtitle}>
                                {weekStart.format('MMM D')} - {weekEnd.format('MMM D, YYYY')} · {weekdays.join(', ')}
                              </Text>
                            </View>
                            <Text style={styles.weekGroupPriceTxt}>${weekTotal.toFixed(2)}</Text>
                            <ChevronDownSvg
                              color={myColors.primary}
                              style={weekExpanded ? { transform: [{ rotate: '180deg' }] } : undefined}
                            />
                          </Pressable>
                          {weekExpanded && (
                            <View style={styles.weekGroupBody}>
                              {week.rows.map((s, index) => (
                                <RecurringSessionCard
                                  key={s.id ?? index}
                                  session={s}
                                  isSelected={activeSessionIds.includes(s.id)}
                                  isDisabled={!!userEvent}
                                  onToggle={toggleSession}
                                  hideCheckbox={canManageProgram || !individualDayRegistrationFlag}
                                  isFull={isSessionFull(s)}
                                  isSignupOpen={isSessionSignupOpen(s)}
                                  opensAtLabel={getSessionOpensAtLabel(s)}
                                  onWaitlist={sessionWaitlistedIds.includes(s.id)}
                                  waitlistBusy={waitlistBusyId === s.id}
                                  onJoinWaitlist={requestJoinSessionWaitlist}
                                  onLeaveWaitlist={handleLeaveSessionWaitlist}
                                />
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {!canManageProgram && !userEvent && !individualDayRegistrationFlag && recurringSessions.length > 0 && (
                      <Checkbox
                        label={t('select_all_available') || 'Select all available'}
                        checked={allSessionsSelected}
                        onPress={toggleAllSessions}
                      />
                    )}
                    {recurringSessions.map((s, index) => (
                      <RecurringSessionCard
                        key={s.id ?? index}
                        session={s}
                        isSelected={activeSessionIds.includes(s.id)}
                        isDisabled={!!userEvent}
                        onToggle={toggleSession}
                        hideCheckbox={canManageProgram || !individualDayRegistrationFlag}
                        isFull={isSessionFull(s)}
                        isSignupOpen={isSessionSignupOpen(s)}
                        opensAtLabel={getSessionOpensAtLabel(s)}
                        onWaitlist={sessionWaitlistedIds.includes(s.id)}
                        waitlistBusy={waitlistBusyId === s.id}
                        onJoinWaitlist={requestJoinSessionWaitlist}
                        onLeaveWaitlist={handleLeaveSessionWaitlist}
                      />
                    ))}
                  </>
                )}

                {!canManageProgram && !userEvent && !partialDayRegistrationFlag && lunchSessions.length > 0 && (
                  <Checkbox
                    label={t('select_all_available') || 'Select all available'}
                    checked={allLunchSelected}
                    onPress={toggleAllLunch}
                  />
                )}
                {lunchSessions.map((s, index) => (
                  <LunchSessionCard
                    key={s.id ?? index}
                    session={s}
                    isSelected={activeLunchIds.includes(s.id)}
                    isDisabled={!!userEvent}
                    onToggle={toggleLunch}
                    hideCheckbox={canManageProgram || !partialDayRegistrationFlag}
                    isFull={isSessionFull(s)}
                    isSignupOpen={isSessionSignupOpen(s)}
                    opensAtLabel={getSessionOpensAtLabel(s)}
                    onWaitlist={sessionWaitlistedIds.includes(s.id)}
                    waitlistBusy={waitlistBusyId === s.id}
                    onJoinWaitlist={requestJoinSessionWaitlist}
                    onLeaveWaitlist={handleLeaveSessionWaitlist}
                  />
                ))}

              </View>
            </View>
          )}

          {canManageProgram ? (
            <>
              {instructorsBlock}

              <View style={{ marginTop: normalize(24), gap: normalize(8) }}>
                <View style={[styles.sectionHeaderRow, { justifyContent: 'flex-start' }]}>
                  <Text style={styles.headTitle}>Participants</Text>
                  <Pressable
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ marginLeft: normalize(8) }}
                    onPress={() => setWaitlistVisible(true)}>
                    <Text style={styles.waitlistLinkTxt}>
                      {`${t('waitlist')} (${waitlistCount})`}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.sectionHeaderRow}>
                  {programItem?.userEvents?.length > 0 ? (
                    <View style={styles.avatarStackRow}>
                      {programItem.userEvents.slice(0, 4).map((i: any, index: number) => {
                        const avatarUri = getUser(i.userId)?.profileImage || i.profileImage;
                        const stackStyle = [
                          styles.stackAvatar,
                          index > 0 && { marginLeft: -normalize(10) },
                        ];
                        return avatarUri ? (
                          <FastImage key={index} source={{ uri: avatarUri }} style={stackStyle} />
                        ) : (
                          <View key={index} style={[stackStyle, styles.avatarPlaceholder]}>
                            <ProfilePlaceholder width={normalize(20)} height={normalize(20)} />
                          </View>
                        );
                      })}
                      {programItem.userEvents.length > 4 ? (
                        <Text style={styles.stackMoreTxt}>
                          {`+${programItem.userEvents.length - 4}`}
                        </Text>
                      ) : null}
                      <Pressable
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ marginLeft: normalize(8) }}
                        onPress={() =>
                          navigation.navigate('ManageLeaguePlayers' as never, {
                            eventId: id,
                            capacity: programItem?.capacity,
                            eventType: 'program',
                            onDone: fetchData,
                          } as never)
                        }>
                        <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.avatarStackRow}>
                      <Text style={styles.noAttendeesTxt}>
                        {t('no_attendees') || 'No attendees yet'}
                      </Text>
                      <Pressable
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ marginLeft: normalize(8) }}
                        onPress={() =>
                          navigation.navigate('ManageLeaguePlayers' as never, {
                            eventId: id,
                            capacity: programItem?.capacity,
                            eventType: 'program',
                            onDone: fetchData,
                          } as never)
                        }>
                        <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                      </Pressable>
                    </View>
                  )}
                  {programItem?.userEvents?.length > 0 ? (
                    <View style={[styles.row, { flexDirection: langStyle.flexDirection, marginBottom: 0, gap: normalize(16) }]}>
                      <Pressable
                        onPress={() => setWaitlistVisible(true)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <WaitlistSvg />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          startChat(programItem.userEvents.map((i: any) => i.userId))
                        }
                        disabled={creatingChat}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        {creatingChat ? (
                          <ActivityIndicator color={myColors.primary} size="small" />
                        ) : (
                          <ChatBubbleSvg />
                        )}
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>

              {aboutBlock}

              {!isRecurring && (
                <View style={styles.enrollBox}>
                  <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                    <BillSvg />
                    <Text style={styles.priceTxt}>${programItem?.cost}</Text>
                  </View>
                  <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                    <PeopleSvg />
                    <Text style={styles.baseRowTxt}>
                      {programItem?.capacity
                        ? `${programItem.capacity - (programItem?.enrolledCount ?? 0)} of ${programItem.capacity} ${t('remained')}`
                        : t('unlimited')}
                    </Text>
                  </View>

                  <View style={styles.actionBtnRow}>
                    <Button
                      title={t('cancel_program')}
                      disabled={isDeleting}
                      onPress={confirmDelete}
                      style={styles.cancelProgramBtn}
                      textStyle={styles.cancelProgramBtnTxt}
                    />
                    <Button
                      title={t('edit_program')}
                      onPress={() =>
                        navigation.navigate('AddProgram' as never, {
                          activeId: programItem,
                          onDone: fetchData,
                        } as never)
                      }
                      style={styles.editProgramBtn}
                      textStyle={styles.editProgramBtnTxt}
                    />
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
              {instructorsBlock}

              {aboutBlock}

              {!isRecurring && (
                <View style={styles.enrollBox}>
                  <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                    <BillSvg />
                    <Text style={styles.priceTxt}>${programItem?.cost}</Text>
                  </View>
                  <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                    <PeopleSvg />
                    <Text style={styles.baseRowTxt}>
                      {programItem?.capacity
                        ? `${programItem.capacity - (programItem?.enrolledCount ?? 0)} of ${programItem.capacity} ${t('remained')}`
                        : t('unlimited')}
                    </Text>
                  </View>

                  {isInstructor ? null : userEvent ? (
                    canCheckIn ? (
                      <View style={styles.actionBtnRow}>
                        <Button title={t('leave')} isLoading={isSubmit} onPress={leaveHandler} style={styles.halfBtn} />
                        <Button
                          title={isCheckedIn ? t('checked_in') : t('check_in')}
                          isLoading={isCheckingIn}
                          onPress={checkInHandler}
                          disabled={isCheckedIn}
                          style={styles.halfBtn}
                        />
                      </View>
                    ) : (
                      <Button title={t('leave')} isLoading={isSubmit} onPress={leaveHandler} />
                    )
                  ) : null}
                </View>
              )}

              <View style={{ marginTop: normalize(24), gap: normalize(8) }}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.headTitle}>Participants</Text>
                  {programItem?.userEvents?.length > 0 ? (
                    <Pressable
                      onPress={() =>
                        startChat(programItem.userEvents.map((i: any) => i.userId))
                      }
                      disabled={creatingChat}
                      hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                      {creatingChat ? (
                        <ActivityIndicator color={myColors.primary} size="small" />
                      ) : (
                        <ChatBubbleSvg />
                      )}
                    </Pressable>
                  ) : null}
                </View>
                <View style={{ marginTop: normalize(16) }}>
                  {!programItem?.userEvents?.length ? (
                    <Text style={styles.noAttendeesTxt}>
                      {t('no_attendees') || 'No attendees yet'}
                    </Text>
                  ) : null}
                  {programItem?.userEvents?.map((i: any, index: number) => (
                    <PersonRow
                      key={index}
                      user={getUser(i.userId)}
                      fallback={{
                        firstName: i.firstName,
                        lastName: i.lastName,
                        profileImage: i.profileImage,
                      }}
                      flexDirection={langStyle.flexDirection}
                      extraStyle={{ marginBottom: normalize(12) }}
                    />
                  ))}
                </View>
              </View>
            </>
          )}
        </View>

        {isRecurring && (
          <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
          {!canManageProgram && recurringTotal && (
            selectedSessionIds.length === 0 && !userEvent ? (
              <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
                <BillSvg />
                <Text style={styles.priceTxt}>${recurringTotal.total.toFixed(2)}</Text>
                <Text style={styles.selectHint}> — select sessions above</Text>
              </View>
            ) : (
              <DiscountBreakdown
                recurringTotal={recurringTotal}
                discounts={discounts}
                userEvent={userEvent}
                isEarlyBirdDiscountActive={isEarlyBirdDiscountActive}
                isClassificationDiscountActive={isClassificationDiscountActive}
                isCountDiscountActive={isCountDiscountActive}
                isWeekCountDiscountActive={isWeekCountDiscountActive}
                addedTax={userEvent || taxIncluded ? 0 : taxAmount}
              />
            )
          )}

          {canManageProgram && (
            <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
              <PeopleSvg />
              <Text style={styles.baseRowTxt}>
                {recurringCapacity
                  ? `${recurringCapacity - recurringEnrolled} of ${recurringCapacity} ${t('remained')}`
                  : t('unlimited')}
              </Text>
            </View>
          )}

          {!userEvent && allowClubCredit && creditBalance > 0 && displayCost > 0 && (
            <View style={styles.creditRow}>
              <View style={styles.creditLabelGroup}>
                <Text style={styles.creditLabel}>{t('club_credit')}</Text>
                <Text style={styles.creditAvailable}>
                  {' '}(${creditBalance.toFixed(2)} {t('credit_available')})
                </Text>
              </View>
              <Switch
                trackColor={{false: myColors.neutral, true: myColors.primary}}
                thumbColor={myColors.white}
                ios_backgroundColor={myColors.neutral}
                onValueChange={setUseCredit}
                value={useCredit}
                disabled={isCreditLoading}
              />
            </View>
          )}
          {!userEvent && useCredit && creditBalance > 0 && displayCost > 0 && (
            <Text style={styles.creditBreakdown}>
              {Math.min(creditBalance, displayCost) >= displayCost
                ? t('fully_covered_by_credit')
                : `${t('using_credit', {amount: Math.min(creditBalance, displayCost).toFixed(2)})} — ${t('remaining_to_pay', {amount: (displayCost - Math.min(creditBalance, displayCost)).toFixed(2)})}`}
            </Text>
          )}

          {!canManageProgram &&
          !isInstructor &&
          !userEvent &&
          displayCost > 0 &&
          !(useCredit && creditBalance >= displayCost) ? (
            <View style={styles.cardSection}>
              <View style={styles.paymentCardHeaderRow}>
                <View style={{flex: 1}}>
                  <Text style={styles.instructorSectionTitle}>
                    {t('payment_card') || 'Payment card'}
                  </Text>
                  <Text style={styles.paymentCardSubtitle}>
                    {t('payment_card_subtitle') ||
                      'Use a saved card or pay with the form below.'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleAddCard}
                  disabled={isAddingCard}
                  style={styles.addNewCardBtn}>
                  <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                  <Text style={styles.addNewCardText}>{t('add_new') || 'Add new'}</Text>
                </Pressable>
              </View>

              {isLoadingCards || isAddingCard ? (
                <Spinner color={myColors.primary} />
              ) : savedCards.length ? (
                <>
                  {savedCards.map((card: any) => {
                    const isSelected = selectedCard?.id === card.id;
                    return (
                      <Pressable
                        key={card.id}
                        onPress={() => setSelectedCard(isSelected ? null : card)}
                        style={[
                          styles.matchLinkRow,
                          isSelected && styles.matchLinkRowSelected,
                        ]}>
                        <View style={styles.matchRadioOuter}>
                          {isSelected ? <View style={styles.matchRadioInner} /> : null}
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.paymentCardLabel}>
                            {card.label ?? `•••• ${card.last4}`}
                          </Text>
                          {card.exp ? (
                            <Text style={styles.paymentCardExpiry}>
                              {t('expires') || 'Expires'} {card.exp}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                  {selectedCard ? (
                    <View style={styles.cardConfirmRow}>
                      <Text style={styles.cardConfirmText}>
                        ✓{' '}
                        {t('card_selected_confirm_enroll') ||
                          'Card selected — will be charged on Enroll.'}
                      </Text>
                      <Pressable onPress={() => setSelectedCard(null)}>
                        <Text style={styles.useFormInsteadText}>
                          {t('use_form_instead') || 'Use form instead'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={styles.instructorEmptyText}>
                  {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                </Text>
              )}
            </View>
          ) : null}

          {!userEvent && !canManageProgram && !isInstructor && !isRecurring && taxAmount > 0 ? (
            <Text style={styles.taxNote}>
              {taxIncluded
                ? t('tax_included')
                : t('includes_tax_amount', {amount: taxAmount.toFixed(2)})}
            </Text>
          ) : null}

          {canManageProgram ? (
            <View style={styles.actionBtnRow}>
              <Button
                title={t('cancel_program')}
                disabled={isDeleting}
                onPress={confirmDelete}
                style={styles.cancelProgramBtn}
                textStyle={styles.cancelProgramBtnTxt}
              />
              <Button
                title={t('edit_program')}
                onPress={() =>
                  navigation.navigate('AddProgram' as never, {
                    activeId: programItem,
                    onDone: fetchData,
                  } as never)
                }
                style={styles.editProgramBtn}
                textStyle={styles.editProgramBtnTxt}
              />
            </View>
          ) : isInstructor ? null : userEvent ? (
            canCheckIn ? (
              <View style={styles.actionBtnRow}>
                <Button title={t('leave')} isLoading={isSubmit} onPress={leaveHandler} style={styles.halfBtn} />
                <Button
                  title={isCheckedIn ? t('checked_in') : t('check_in')}
                  isLoading={isCheckingIn}
                  onPress={checkInHandler}
                  disabled={isCheckedIn}
                  style={styles.halfBtn}
                />
              </View>
            ) : (
              <Button title={t('leave')} isLoading={isSubmit} onPress={leaveHandler} />
            )
          ) : hasEventEnded(programItem) ? null : (
            <Button
              title={
                displayCost > 0 ? `${t('enroll')} for $${displayCost.toFixed(2)}` : t('enroll')
              }
              isLoading={isSubmit || waiverGate.checkingWaiver || isCheckingFamilyWaiver}
              disabled={enrollDisabled}
              onPress={enrollHandler}
            />
          )}
          </View>
        )}

        <View style={{ height: normalize(24) }} />
      </ScrollView>

      {waiverGate.WaiverModal}
      {familyWaiver.FamilyWaiverModal}
      <FamilyEnrollModal
        visible={familyEnroll.showModal}
        onClose={familyEnroll.closeModal}
        membershipId={familyEnroll.ownerMembershipId}
        onContinue={familyEnroll.onContinue}
        enrolledUserIds={(programItem?.userEvents ?? []).map((x: any) => Number(x.userId))}
      />

      <ManageWaitlistModal
        visible={waitlistVisible}
        eventId={id}
        onClose={() => {
          setWaitlistVisible(false);
          loadWaitlistCount();
        }}
        onChanged={() => {
          fetchData();
          loadWaitlistCount();
        }}
      />

      <WaitlistPreferenceModal
        visible={waitlistPrefSessionId != null}
        preference={waitlistPreference}
        onChangePreference={setWaitlistPreference}
        isSaving={waitlistBusyId === waitlistPrefSessionId}
        onCancel={() => setWaitlistPrefSessionId(null)}
        onSave={saveSessionWaitlistPreference}
      />

      <LeaveOccurrenceConfirmModal
        visible={leaveConfirmVisible}
        dateLabel={programItem?.name ?? ''}
        clubName={clubInfo?.name ?? ''}
        amountPaid={refundableAmount}
        facilityId={clubInfo?.id}
        startDateString={programItem?.startDateString}
        domain="program"
        title={t('leave_this_program')}
        body={t('leave_program_confirm_body', { date: programItem?.name ?? '' })}
        isSubmitting={isSubmit}
        onClose={() => setLeaveConfirmVisible(false)}
        onConfirm={unenrollHandler}
      />

      <RemoveAndRefundModal
        visible={cancelProgramVisible}
        variant="cancelProgram"
        programSummary={cancelProgramSummary}
        defaultRefundSource={programItem?.defaultRefundSource ?? 'no_refund'}
        isPaid={hasPaidProgram(programItem)}
        memberName={programItem?.name ?? ''}
        domain="program"
        isSubmitting={isDeleting}
        onClose={() => setCancelProgramVisible(false)}
        onConfirm={cancelProgramWithRefund}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  coverImgWrap: {
    width: '100%',
    position: 'relative',
  },
  coverImg: {
    width: '100%',
    overflow: 'hidden',
    height: normalize(184),
    borderRadius: normalize(6),
  },
  overlayActions: {
    right: normalize(11),
    top: normalize(9),
    position: 'absolute',
    flexDirection: 'row',
    gap: normalize(8),
  },
  overlayBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayBtnDanger: {
    backgroundColor: myColors.toastErrorBg,
  },
  clubTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(20),
    color: myColors.neutral40,
  },
  sportBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  sportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
  },
  sportBadgeTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  formatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  formatBadgeTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  baseRowTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  managerImg: {
    borderRadius: 90,
    width: normalize(40),
    height: normalize(40),
  },
  avatarPlaceholder: {
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  managerTxt: {
    fontFamily: font[600],
    fontWeight: '600',
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  priceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  headTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
  },
  about: {
    fontFamily: font[400],
    fontWeight: '400',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary10,
  },
  descriptionToggleTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  noAttendeesTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  footer: {
    marginTop: normalize(16),
    padding: normalize(16),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary20,
  },
  enrollBox: {
    marginTop: normalize(24),
    padding: normalize(16),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
    gap: normalize(8),
  },
  manageWaitlistBtn: {
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  manageWaitlistBtnTxt: {
    color: myColors.primary,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: normalize(16),
  },
  halfBtn: {
    flex: 1,
    marginVertical: 0,
  },
  cancelProgramBtn: {
    flex: 1,
    marginVertical: 0,
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.error,
  },
  cancelProgramBtnTxt: {
    color: myColors.error,
  },
  editProgramBtn: {
    flex: 1,
    marginVertical: 0,
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  editProgramBtnTxt: {
    color: myColors.primary,
  },
  waitlistLinkTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.primary,
  },
  avatarStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    borderWidth: 2,
    borderColor: myColors.white,
  },
  stackMoreTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginLeft: normalize(8),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  waiverLinkTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  weekGroupCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  weekGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    padding: normalize(12),
  },
  weekGroupTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  weekGroupSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  weekGroupPriceTxt: {
    fontFamily: font[800],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  weekGroupBody: {
    padding: normalize(10),
    gap: normalize(8),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: normalize(6),
    padding: normalize(12),
    shadowColor: '#7D7979',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  sessionCardSelected: {
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  sessionCardDisabled: {
    opacity: 0.6,
  },
  sessionCardLeft: {
    flex: 1,
    gap: normalize(4),
  },
  sessionCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  sessionDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  sessionDateTime: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  classificationBadge: {
    backgroundColor: myColors.primary95,
    borderRadius: normalize(20),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(3),
  },
  classificationBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  sessionCapacity: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
    marginTop: normalize(2),
  },
  sessionCost: {
    fontFamily: font[800],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  checkbox: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(4),
    borderWidth: 1.5,
    borderColor: myColors.neutral40,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  checkmark: {
    color: '#fff',
    fontSize: normalize(12),
    fontFamily: font[700],
    lineHeight: normalize(16),
  },
  waitlistPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
    borderRadius: normalize(20),
    backgroundColor: myColors.success95,
  },
  waitlistPillOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  waitlistPillTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
  },
  notOpenYetTxt: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  discountSummary: {
    marginTop: normalize(12),
    backgroundColor: '#F2F1FF',
    borderRadius: normalize(6),
    padding: normalize(12),
    gap: normalize(4),
  },
  enrolledLabel: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral,
    marginBottom: normalize(4),
  },
  discountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  discountLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  discountValue: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  totalLabel: {
    fontFamily: font[800],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  totalValue: {
    fontFamily: font[800],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  strikethrough: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral,
    textDecorationLine: 'line-through',
    opacity: 0.5,
  },
  selectHint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
    opacity: 0.6,
  },
  creditRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: normalize(8),
  },
  creditLabelGroup: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flex: 1,
  },
  creditLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  creditAvailable: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  creditBreakdown: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.primary,
    marginBottom: normalize(8),
  },
  cardSection: {
    marginBottom: normalize(12),
    gap: normalize(8),
  },
  instructorSectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(4),
  },
  instructorEmptyText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  paymentCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  taxNote: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginBottom: normalize(8),
    textAlign: 'right',
  },
  paymentCardSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  addNewCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    paddingTop: normalize(2),
  },
  addNewCardText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  paymentCardLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  paymentCardExpiry: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  cardConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(2),
  },
  cardConfirmText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.success40,
    flexShrink: 1,
  },
  useFormInsteadText: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral30,
    textDecorationLine: 'underline',
  },
  matchLinkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: normalize(10),
  },
  matchLinkRowSelected: {
    backgroundColor: '#EDECFF',
    borderColor: myColors.primary,
  },
  matchRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(2),
  },
  matchRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: 100,
    backgroundColor: myColors.primary,
  },
  more: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.primary,
    lineHeight: normalize(24),
  },
  totalAmountRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: normalize(6),
  },
  badgeRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: normalize(6),
    marginTop: normalize(8),
  },
  badgeActive: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(5),
    backgroundColor: myColors.success95,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  badgeActiveTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.success30,
  },
  badgeInactive: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(5),
    backgroundColor: myColors.error95,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  badgeInactiveTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.error40,
  },
});

const ProgramDetail = ({
  route,
}: {
  route: { params: { id: number; linkToken?: string; token?: string; openWaiver?: boolean } };
}) => {
  const gate = useEventLinkAccessGate(route?.params?.linkToken ?? route?.params?.token);

  if (gate.status === 'locked' || gate.status === 'invalid') {
    return (
      <EventLinkPasswordGate
        password={gate.password}
        onChangePassword={gate.onChangePassword}
        isVerifying={gate.isVerifying}
        verifyError={gate.verifyError}
        onSubmit={gate.verify}
      />
    );
  }

  return <ProgramDetailContent route={route} />;
};

export default ProgramDetail;
