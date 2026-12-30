import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Share,
  Clipboard,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { pick, types, isErrorWithCode, errorCodes, saveDocuments } from '@react-native-documents/picker';
import Modal from 'react-native-modal';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import { TextInput } from 'react-native-gesture-handler';
import FastImage from '@d11/react-native-fast-image';
import ImagePicker from 'react-native-image-crop-picker';
import Toast from 'react-native-toast-message';
import moment from 'moment';
import { normalize } from '../../../utils/responsive';
import { myColors } from '../../../constants/theme';
import font from '../../../constants/font.style';
import Button from '../../../components/Button';
import Input from '../../../components/TextInput';
import Toggle from '../../../components/Toggle';
import NeedsReviewBanner from '../../../components/NeedsReviewBanner';
import PublishConflictsBanner, { PublishConflict } from '../../../components/PublishConflictsBanner';
import { filterUnresolvedConflicts, getPublishBlockMessage, getSeriesConflicts } from '../../../utils/publishConflicts';
import { mapInstructorSearchResults } from '../../../utils/instructorRole';
import { canViewSignedWaiver } from '../../../utils/programEnrollmentWaiver';
import { useFacilityMembershipTypes } from '../../../hooks/useFacilityMembershipTypes';
import EventVisibilitySection, {
  EventVisibilityValue,
} from '../../../components/EventVisibilitySection';
import Checkbox from '../../../components/CheckBox';
import CopyIcon from '../../../assets/icons/svg/CopyIcon';
import ImportIcon from '../../../assets/icons/svg/ImportIcon';
import ExportIcon from '../../../assets/icons/svg/ExportIcon';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import TournamentStepper from '../../tournaments/admin/TournamentStepper';
import DropdownComponent, { DropdownItem } from '../../../components/DropdownComponent';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import RemoveAndRefundModal, {
  getRemoveRefundToast,
} from '../../../components/RemoveAndRefundModal';
import DateField from '../../../components/DateField';
import TimeField from '../../../components/TimeField';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import {
  WeekEntry,
  WeekSlot,
  WeekDayAssignment,
  createWeek,
  getWeekActiveDates,
  isWeekComplete,
  getWeekIssues,
  flattenWeeksToSessions,
  reconstructWeeksFromSessions,
} from '../../../utils/programWeeks';
import { useAppSelector } from '../../../redux/hooks';
import {
  BackSvg,
  CrossSvg,
  SearchSvg,
  CloseSvg,
  MoreSvg,
  PlusSvg,
  TrashSvg,
  EditSvg,
  ChevronDownSvg,
  ProgramCalendarSvg,
  TickSvg,
  ToastInfoSvg,
  EyeOnSvg,
  LinkIconSvg,
} from '../../../assets/icons';
import UploadImageIcon from '../../../assets/images/Image.png';
import {
  getFacilityMembersSearchAction,
  getResourcesCourtsAction,
  getReservedCourtTimesAction,
  getProgramRescheduleInfoAction,
  getLeagueAction,
  updateProgramCapacityAction,
  createAdditionalWaiverAction,
  updateAdditionalWaiverAction,
  deleteAdditionalWaiverAction,
  getAdditionalWaiversAction,
  getWaiverSubmissionsAction,
  exportSignedWaiversPdfAction,
  generateProgramPublicLinkAction,
  generateEventAccessLinkAction,
  removeUserFromProgramWithRefundAction,
  CancellationRefundSource,
  markProgramAttendeesRegisteredAction,
  downloadUserWaiverPdfAction,
  sendMemberWaiverAction,
  checkinClubAction,
  getEventWaiverReportAction,
  importRegistrantsCsvAction,
  addEventAction,
  editEventAction,
  addEventImageAction,
  publishProgramAction,
  getBulkScheduleConflictsAction,
  getEventPublishConflictsAction,
} from '../../../services/V1/actions';
import { WEB_APP_URL } from '../../../services/V1/axios';
import { Buffer } from 'buffer';
import { generateCourtTime, generateCourtTime2, getErrorMessage, mergeAvailabilityWindows } from '../../../utils/functions';
import { isReservationOnlySport } from '../../../utils/sportRestrictions';
import { hasPaidProgram } from '../../../utils/programCancelSummary';
import { expandProgramOccurrenceDates, isRepeatableDraftProgram, resolveProgramRecurrenceRule, resolveRecurringFlag } from '../../../utils/programRecurrence';

const WAIVER_RENEWAL_OPTIONS: DropdownItem<'first_check_in' | 'per_check_in'>[] = [
  { value: 'first_check_in', label: 'First Check-In' },
  { value: 'per_check_in', label: 'Per Check-In' },
];

const SCHEDULE_TYPE_OPTIONS: { value: 'recurring' | 'sessions' | 'public'; label: string }[] = [
  { value: 'recurring', label: 'Recurring' },
  { value: 'sessions', label: 'Sessions' },
  { value: 'public', label: 'Public Program' },
];

type RepeatType = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekday';
type RecurringEditScope = 'thisOnly' | 'updateRecurring' | 'rescheduleFromHere';

const REPEAT_OPTIONS: DropdownItem<RepeatType>[] = [
  { value: 'none', label: 'Do not repeat' },
  { value: 'daily', label: 'Repeat daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Annually' },
  { value: 'weekday', label: 'Every weekday (Mon to Fri)' },
];

const CLASSIFICATION_OPTIONS: DropdownItem<string>[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
];

const PROGRAM_NAME_MAX_LENGTH = 100;
const PROGRAM_DESCRIPTION_MAX_LENGTH = 2000;

const flagEnabled = (value: any, fallback = false): boolean => {
  if (value == null) return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string' && value.toLowerCase() === 'true') return true;
  return Number(value) === 1;
};

const mapEventParticipants = (event: any, userInfo: any[] = []) => {
  const infoMap: Record<number, any> = {};
  userInfo.forEach((user: any) => (infoMap[user.id] = user));
  return (event?.userEvents ?? []).map((userEvent: any) => {
    const user = infoMap[userEvent.userId] ?? {};
    return {
      userId: userEvent.userId,
      name:
        `${user.firstName ?? userEvent.firstName ?? ''} ${user.lastName ?? userEvent.lastName ?? ''}`.trim() ||
        user.email ||
        `#${userEvent.userId}`,
      email: user.email ?? userEvent.email ?? '',
      profileImage: user.profileImage ?? userEvent.profileImage,
      gender: user.gender?.code ?? user.genderCode ?? userEvent.gender,
      registered: userEvent.registered,
      nameMatch: userEvent.nameMatch,
      isCheckedIn: !!(userEvent.isCheckedIn ?? userEvent.checkedIn),
      phone: user.phone ?? user.phoneNumber ?? userEvent.phone,
      address: user.address
        ? [user.address.city, user.address.stateProvinceCode].filter(Boolean).join(', ')
        : undefined,
    };
  });
};

const timeToMinutes = (t: string) => {
  const [hh, mm] = t.split(':').map(Number);
  return hh * 60 + mm;
};
const slotEndMinutes = (t: string) => (t === '00:00' || t === '00:00:00' ? 24 * 60 : timeToMinutes(t));

const isEndAfterStart = (from?: string, to?: string): boolean => {
  if (!from || !to) return false;
  const start = moment(from, ['HH:mm', 'HH:mm:ss'], true);
  const end = moment(to, ['HH:mm', 'HH:mm:ss'], true);
  if (!start.isValid() || !end.isValid()) return false;
  return slotEndMinutes(end.format('HH:mm')) > timeToMinutes(start.format('HH:mm'));
};

/** Mirrors the web wizard's ordinalOfDateInMonth — used only for the "Monthly" recurrence rule. */
const ordinalOfDateInMonth = (m: moment.Moment): 'first' | 'second' | 'third' | 'fourth' | 'last' => {
  const nth = Math.ceil(m.date() / 7);
  return (['first', 'second', 'third', 'fourth'][nth - 1] ?? 'last') as any;
};

/** Mirrors the web wizard's buildRecurrenceRule (event.create.dto.ts `recurrenceRule` shape). */
const buildRecurrenceRule = (type: RepeatType, startDateStr: string) => {
  const startD = moment(startDateStr, ['YYYY-MM-DD']);
  if (!startD.isValid()) return null;
  switch (type) {
    case 'daily':
      return { frequency: 'day' as const, interval: 1 };
    case 'weekday':
      return { frequency: 'week' as const, interval: 1, daysOfWeek: [1, 2, 3, 4, 5] };
    case 'weekly':
      return { frequency: 'week' as const, interval: 1, daysOfWeek: [startD.day()] };
    case 'monthly':
      return {
        frequency: 'month' as const,
        interval: 1,
        monthMode: 'weekday' as const,
        monthOrdinal: ordinalOfDateInMonth(startD),
        monthWeekday: startD.day(),
      };
    case 'yearly':
      return { frequency: 'year' as const, interval: 1 };
    default:
      return null;
  }
};

/** Counts repeat dates after the anchor, matching the web wizard preview. */
const countRecurringDates = (
  startDateStr: string,
  endDateStr: string,
  type: RepeatType,
): number => {
  const start = moment(startDateStr, 'YYYY-MM-DD', true).startOf('day');
  const end = moment(endDateStr, 'YYYY-MM-DD', true).startOf('day');
  if (!start.isValid() || !end.isValid() || end.isBefore(start) || type === 'none') {
    return 0;
  }

  let count = 0;
  if (type === 'daily') {
    for (let current = start.clone().add(1, 'day'); !current.isAfter(end); current.add(1, 'day')) {
      count += 1;
    }
  } else if (type === 'weekly') {
    for (let current = start.clone().add(1, 'week'); !current.isAfter(end); current.add(1, 'week')) {
      count += 1;
    }
  } else if (type === 'monthly') {
    const dayOfMonth = start.date();
    let current = start.clone().add(1, 'month');
    current.date(Math.min(dayOfMonth, current.daysInMonth()));
    while (!current.isAfter(end)) {
      count += 1;
      current = current.clone().add(1, 'month');
      current.date(Math.min(dayOfMonth, current.daysInMonth()));
    }
  } else if (type === 'yearly') {
    const monthDay = start.format('MM-DD');
    for (let current = start.clone().add(1, 'year'); !current.isAfter(end); current.add(1, 'year')) {
      if (current.format('MM-DD') === monthDay) count += 1;
    }
  } else if (type === 'weekday') {
    for (let current = start.clone().add(1, 'day'); !current.isAfter(end); current.add(1, 'day')) {
      if (current.day() >= 1 && current.day() <= 5) count += 1;
    }
  }
  return count;
};

const emptySessionForm = { date: '', from: '', to: '', capacity: '', cost: '', classification: undefined as string | undefined };

const getInitials = (name?: string) => {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
};
const emptyLunchForm = { date: '', from: '', to: '', cost: '' };

// A failed `arraybuffer`-responseType request (e.g. downloadUserWaiverPdfAction)
// rejects with the raw error bytes, not parsed JSON — axios applies responseType
// to error bodies too — so the backend's actual NestJS message (e.g. "PDF not
// available for this submission") has to be decoded by hand instead of reading
// `err.description` like every other action in this app.
const readArrayBufferErrorMessage = (err: any): string | undefined => {
  if (!(err instanceof ArrayBuffer)) return undefined;
  try {
    const parsed = JSON.parse(Buffer.from(err).toString('utf-8'));
    const message = parsed?.description ?? parsed?.message;
    return Array.isArray(message) ? message.join(', ') : message;
  } catch {
    return undefined;
  }
};

/** Small green square badge used for Registered / Match rows (checkmark or dash when unset). */
const StatusCheckBadge = ({ checked }: { checked?: boolean }) => (
  <View style={[styles.statusCheckBadge, checked && styles.statusCheckBadgeSuccess]}>
    {checked ? (
      <TickSvg width={normalize(12)} height={normalize(12)} color={myColors.success30} />
    ) : (
      <CrossSvg width={normalize(12)} height={normalize(12)} color={myColors.error40} />
    )}
  </View>
);

/** Card layout for a single participant, per Figma node 25586:315923. */
const ParticipantCard = React.memo(function ParticipantCard({
  participant: p,
  hasProgramWaiver,
  signed,
  signerInfo,
  selected,
  onToggleSelect,
  onAction,
}: {
  participant: any;
  hasProgramWaiver: boolean;
  signed: boolean;
  signerInfo?: { signedBy: 'self' | 'parent'; guardianName?: string; relationship?: string };
  selected: boolean;
  onToggleSelect: (userId: number) => void;
  onAction: (p: any) => void;
}) {
  const waiverLabel = !hasProgramWaiver ? 'No Waiver Required' : signed ? 'Signed Waiver' : 'Missing Waiver';
  const signedByLabel =
    !hasProgramWaiver || !signed
      ? '-'
      : signerInfo?.signedBy !== 'parent'
        ? 'Self'
        : signerInfo?.guardianName
          ? `${signerInfo.guardianName}${signerInfo.relationship ? ` (${signerInfo.relationship})` : ''}`
          : 'Parent/Guardian';
  return (
    <View style={styles.participantCard}>
      <View style={styles.participantCardHeader}>
        <View style={styles.participantCardHeaderLeft}>
          <Checkbox label="" checked={selected} onPress={() => onToggleSelect(p.userId)} style={styles.participantCardCheckbox} />
          {p.profileImage ? (
            <FastImage source={{ uri: p.profileImage }} style={styles.participantCardAvatar} />
          ) : (
            <View style={styles.participantCardAvatar}>
              <Text style={styles.participantAvatarTxt}>{getInitials(p.name) || '?'}</Text>
            </View>
          )}
          <Text style={styles.participantCardName} numberOfLines={1}>
            {p.name}
          </Text>
        </View>
        <Pressable hitSlop={8} onPress={() => onAction(p)}>
          <MoreSvg width={normalize(20)} height={normalize(20)} color={myColors.neutral40} />
        </Pressable>
      </View>
      <View style={styles.participantCardBody}>
        <View style={styles.participantCardRow}>
          <Text style={styles.participantCardLabel}>Email:</Text>
          <Text style={styles.participantCardValue} numberOfLines={1}>
            {p.email || '-'}
          </Text>
        </View>
        <View style={styles.participantCardRow}>
          <Text style={styles.participantCardLabel}>Registered:</Text>
          <StatusCheckBadge checked={!!p.registered} />
        </View>
        <View style={styles.participantCardRow}>
          <Text style={styles.participantCardLabel}>Waiver Status:</Text>
          <View
            style={[
              styles.waiverPill,
              hasProgramWaiver && (signed ? styles.waiverPillSigned : styles.waiverPillMissing),
            ]}>
            {hasProgramWaiver && signed && (
              <TickSvg width={normalize(10)} height={normalize(10)} color={myColors.success40} />
            )}
            <Text style={styles.waiverPillTxt}>{waiverLabel}</Text>
          </View>
        </View>
        <View style={styles.participantCardRow}>
          <Text style={styles.participantCardLabel}>Signed By:</Text>
          <Text style={styles.participantCardValue} numberOfLines={1}>
            {signedByLabel}
          </Text>
        </View>
      </View>
    </View>
  );
});

export default function AddProgram() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();
  const { clubInfo, sports, sportsLevel } = useAppSelector(s => s.clubReducer);

  const activeId = route.params?.activeId ?? null;
  const isEdit = !!activeId;
 
  const editOccurrenceId = route.params?.editOccurrenceId ?? null;
  const parentProgramId = Number(
    route.params?.parentProgramId ?? activeId?.parentId ?? activeId?.id ?? 0,
  );
  const isRecurringSeriesEdit =
    isEdit && Number(activeId?.recurring) === 1 && parentProgramId > 0;
  const selectedOccurrenceId = editOccurrenceId ?? activeId?.id;
  const parentStartDateString: string | undefined =
    route.params?.parentStartDateString ??
    (Number(activeId?.id) === parentProgramId
      ? activeId?.startDateString
      : undefined);
  const rescheduleAnchorDateString: string | undefined =
    route.params?.rescheduleAnchorDateString ?? activeId?.startDateString;
  const waiverOwnerId = isRecurringSeriesEdit ? parentProgramId : activeId?.id;
  const existingProgramIsPublic =
    Number(activeId?.private) === 1 || Number(activeId?.recurring) === 3;
  const isPublishedPublicEdit =
    isEdit && existingProgramIsPublic && String(activeId?.status) === '1';
  const isPublishedEdit = isEdit && String(activeId?.status) === '1';
  const editScheduleType: 'recurring' | 'sessions' | 'public' =
    existingProgramIsPublic
      ? 'public'
      : Number(activeId?.recurring) === 2
      ? 'sessions'
      : 'recurring';

  const [name, setName] = useState(activeId?.name ?? '');
  const [programType, setProgramType] = useState<'private' | 'public'>(
    existingProgramIsPublic ? 'public' : 'private',
  );
  const [eventVisibility, setEventVisibility] = useState<EventVisibilityValue>({
    visibleToAllMembers: true,
    membershipTypeIds: [],
    enrollmentLinkEnabled: false,
    enrollmentLinkPassword: '',
  });
  const [enrollmentLinkToken, setEnrollmentLinkToken] = useState<string | null>(null);
  const [isGeneratingEventAccessLink, setIsGeneratingEventAccessLink] = useState(false);
  const { membershipTypes, isLoading: isLoadingMembershipTypes } =
    useFacilityMembershipTypes(clubInfo?.id);
  const [showAttendeesPublicly, setShowAttendeesPublicly] = useState(
    activeId?.showAttendeesPublicly == null
      ? true
      : flagEnabled(activeId.showAttendeesPublicly),
  );
  const [genderBalance, setGenderBalance] = useState<'equal' | 'any'>(
    String(activeId?.genderBalance).toLowerCase() === 'any' ? 'any' : 'equal',
  );
  const [sport, setSport] = useState<string | undefined>(
    activeId?.sportId != null ? String(activeId.sportId) : undefined,
  );
  const [type, setType] = useState<string | undefined>(
    activeId?.facilityEventTypeId != null ? String(activeId.facilityEventTypeId) : undefined,
  );
  const [levelFrom, setLevelFrom] = useState<string | undefined>(
    activeId?.levelMinId != null ? String(activeId.levelMinId) : undefined,
  );
  const [levelTo, setLevelTo] = useState<string | undefined>(
    activeId?.levelMaxId != null ? String(activeId.levelMaxId) : undefined,
  );
  const [rules, setRules] = useState(activeId?.description ?? '');
  const [imageUri, setImageUri] = useState<string | undefined>(
    activeId?.imageLinks?.files?.[0]?.link,
  );
  const [limitEarlySignup, setLimitEarlySignup] = useState(
    flagEnabled(activeId?.earlySignupLimitEnabled),
  );
  const [daysBefore, setDaysBefore] = useState(
    activeId?.earlySignupDaysBefore != null ? String(activeId.earlySignupDaysBefore) : '',
  );
  const [hoursBefore, setHoursBefore] = useState(
    activeId?.earlySignupHoursBefore != null ? String(activeId.earlySignupHoursBefore) : '',
  );
  const [waiver, setWaiver] = useState<any>(null);

  // Additional waivers are stored separately from the event itself. Hydrate the
  // event-level waiver when editing so it survives the create/edit round trip.
  useEffect(() => {
    if (!waiverOwnerId) return;
    (async () => {
      try {
        const list = await getAdditionalWaiversAction({ clubId: clubInfo?.id });
        const match = (list ?? []).find((w: any) => {
          const appliedToType = w.appliedTo?.type ?? w.appliedToType;
          const appliedToId = w.appliedTo?.id ?? w.appliedToId;
          return appliedToType === 'program' && Number(appliedToId) === Number(waiverOwnerId);
        });
        setWaiver(match ?? null);
      } catch {
        // Waiver is optional; leave the editor usable if this lookup fails.
      }
    })();
  }, [waiverOwnerId, clubInfo?.id]);

  // Editing one occurrence is a scheduling action. Match the web flow by
  // opening that route directly on Scheduling, while full-program edits and
  // new programs continue to start on Basic Info.
  const [step, setStep] = useState(editOccurrenceId ? 1 : 0);
  const [furthestStep, setFurthestStep] = useState(isEdit ? 3 : editOccurrenceId ? 1 : 0);
  const [stepMenuVisible, setStepMenuVisible] = useState(false);
  const [infoTooltip, setInfoTooltip] = useState<{ title: string; text: string } | null>(null);
  const TIME_BASED_INFO = {
    title: 'Time-based',
    text: 'Members get a discount when they enroll in advance, such as a month ahead.',
  };
  const STEP_LABELS = [t('basic_info'), t('scheduling'), 'Participants', 'Pricing'];
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const setError = (key: string, v: boolean) => setErrors(prev => ({ ...prev, [key]: v }));

  const [selectedInstructors, setSelectedInstructors] = useState<any[]>(
    (activeId?.instructors ?? []).map((i: any) => ({
      id: i.instructorId,
      firstName: i.firstName,
      profileImage: i.profileImage,
    })),
  );
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Step 2: Scheduling
  const [scheduleType, setScheduleType] = useState<'recurring' | 'sessions' | 'public'>(editScheduleType);
  const [startDate, setStartDate] = useState(
    isEdit && editScheduleType === 'recurring' && activeId?.startDate
      ? moment.unix(activeId.startDate).format('YYYY-MM-DD')
      : '',
  );
  const [cutoffDate, setCutoffDate] = useState(() => {
    const value = activeId?.cutOffDateString ?? activeId?.cutOffDate;
    if (!isEdit || !value) return '';
    const parsed = typeof value === 'number' ? moment.unix(value) : moment(value);
    return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
  });
  const [cutoffTime, setCutoffTime] = useState(() => {
    const value = activeId?.cutOffDateString ?? activeId?.cutOffDate;
    if (!isEdit || !value) return '';
    const parsed = typeof value === 'number' ? moment.unix(value) : moment(value);
    return parsed.isValid() ? parsed.format('HH:mm') : '';
  });
  const [fromTime, setFromTime] = useState(
    isEdit && editScheduleType === 'recurring' && activeId?.startDate
      ? moment.unix(activeId.startDate).format('HH:mm')
      : '',
  );
  const [toTime, setToTime] = useState(
    isEdit && editScheduleType === 'recurring' && activeId?.endDate
      ? moment.unix(activeId.endDate).format('HH:mm')
      : '',
  );
  const [repeatType, setRepeatType] = useState<RepeatType>('none');
  const [recurringEditScope, setRecurringEditScope] =
    useState<RecurringEditScope>('thisOnly');
  const recurringScopeAppliedRef = useRef(false);
  const [neverEnds, setNeverEnds] = useState(false);
  const [untilDate, setUntilDate] = useState('');
  const [futureOccurrencesCount, setFutureOccurrencesCount] = useState<number | null>(null);
  const [loadingRescheduleInfo, setLoadingRescheduleInfo] = useState(false);
  const isUpdateRecurringMode =
    isRecurringSeriesEdit && recurringEditScope === 'updateRecurring';
  const isRescheduleFromHereMode =
    isRecurringSeriesEdit && recurringEditScope === 'rescheduleFromHere';
  const isVirtualRecurringSeries =
    isRecurringSeriesEdit &&
    ((Array.isArray(activeId?.daysOfWeek) && activeId.daysOfWeek.length > 0) ||
      activeId?.recurrenceRule != null);
  const isRepeatableDraft = isEdit && isRepeatableDraftProgram(activeId);
  const showRepeatControls =
    !isEdit || isRescheduleFromHereMode || isRepeatableDraft;

  useEffect(() => {
    if (!isRescheduleFromHereMode || !parentProgramId) {
      setFutureOccurrencesCount(null);
      return;
    }
    let cancelled = false;
    setLoadingRescheduleInfo(true);
    getProgramRescheduleInfoAction(parentProgramId)
      .then(info => {
        if (cancelled || !info) return;
        setFutureOccurrencesCount(info.count);
        if (info.lastOccurrenceDate) {
          setUntilDate(current =>
            current || moment(info.lastOccurrenceDate).format('YYYY-MM-DD'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRescheduleInfo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isRescheduleFromHereMode, parentProgramId]);

  const reschedulePreview = useMemo(() => {
    if (!isRescheduleFromHereMode || futureOccurrencesCount == null) return null;
    const newCount =
      1 + countRecurringDates(startDate, untilDate, repeatType);
    return {
      existing: futureOccurrencesCount,
      updated: Math.min(futureOccurrencesCount, newCount),
      created: Math.max(0, newCount - futureOccurrencesCount),
      canceled: Math.max(0, futureOccurrencesCount - newCount),
    };
  }, [
    futureOccurrencesCount,
    isRescheduleFromHereMode,
    repeatType,
    startDate,
    untilDate,
  ]);
  const [courts, setCourts] = useState<any[]>([]);
  const [selectedCourtIds, setSelectedCourtIds] = useState<number[]>(
    activeId?.resources?.length > 0
      ? activeId.resources.map((r: any) => r.resourceId)
      : activeId?.resourceId
        ? [activeId.resourceId]
        : [],
  );
  const [courtsPanelOpen, setCourtsPanelOpen] = useState(false);
  const [courtHours, setCourtHours] = useState<{ time: string; from: string; to: string; reserved: boolean }[]>([]);
  const [loadingCourtHours, setLoadingCourtHours] = useState(false);

  // Sessions scheduling type
  const [sessions, setSessions] = useState<any[]>(
    isEdit && editScheduleType === 'sessions' && Array.isArray(activeId?.sessions)
      ? activeId.sessions
          .filter((s: any) => s.weekIndex == null)
          .map((s: any, i: number) => ({
            id: s.id,
            tempId: s.id != null ? `existing-${s.id}` : `s${i}`,
            type: s.eventCategoryId === 9 ? 'lunch' : 'session',
            date: s.startDateString?.split(' ')[0] ?? moment.unix(s.startDate).format('YYYY-MM-DD'),
            from: s.startDateString?.split(' ')[1]?.substring(0, 5) ?? moment.unix(s.startDate).format('HH:mm'),
            to: s.endDateString?.split(' ')[1]?.substring(0, 5) ?? moment.unix(s.endDate).format('HH:mm'),
            capacity: s.capacity != null ? String(s.capacity) : '',
            cost: s.cost != null ? String(s.cost) : '',
            classification: s.classification,
          }))
      : [],
  );
  const [individualRegistration, setIndividualRegistration] = useState(
    flagEnabled(activeId?.individualRegistration, true),
  );
  const isEditMultiWeek =
    isEdit &&
    editScheduleType === 'sessions' &&
    Array.isArray(activeId?.sessions) &&
    activeId.sessions.some((s: any) => s.weekIndex != null);
  const [sessionsFormat, setSessionsFormat] = useState<'multiDay' | 'multiWeek'>(
    isEditMultiWeek ? 'multiWeek' : 'multiDay',
  );
  const [individualWeekRegistration, setIndividualWeekRegistration] = useState(
    activeId?.individualWeekRegistration != null ? !!Number(activeId.individualWeekRegistration) : true,
  );
  const [partialDayRegistration, setPartialDayRegistration] = useState(
    activeId?.partialDayRegistration != null ? !!Number(activeId.partialDayRegistration) : true,
  );

  const [weeks, setWeeks] = useState<WeekEntry[]>(
    isEditMultiWeek ? reconstructWeeksFromSessions(activeId.sessions) : [],
  );

  const [attemptedWeekIds, setAttemptedWeekIds] = useState<string[]>([]);
  const markWeekAttempted = (id: string) =>
    setAttemptedWeekIds(prev => (prev.includes(id) ? prev : [...prev, id]));

  const addWeek = () => setWeeks(prev => [...prev, createWeek()]);
  const removeWeek = (id: string) => setWeeks(prev => prev.filter(w => w.id !== id));
  const duplicateWeek = (id: string) =>
    setWeeks(prev => {
      const idx = prev.findIndex(w => w.id === id);
      if (idx === -1) return prev;
      const clone: WeekEntry = { ...prev[idx], id: createWeek().id, expanded: true };
      const next = prev.slice();
      next.splice(idx + 1, 0, clone);
      return next;
    });
  const toggleWeekExpanded = (id: string) =>
    setWeeks(prev => prev.map(w => (w.id === id ? { ...w, expanded: !w.expanded } : w)));
  const updateWeek = (id: string, patch: Partial<WeekEntry>) =>
    setWeeks(prev => prev.map(w => (w.id === id ? { ...w, ...patch } : w)));
  const updateWeekSlot = (
    id: string,
    slot: 'morning' | 'afternoon',
    patch: Partial<WeekSlot>,
  ) =>
    setWeeks(prev =>
      prev.map(w => (w.id === id ? { ...w, [slot]: { ...w[slot], ...patch } } : w)),
    );
  const toggleWeekday = (id: string, day: number) =>
    setWeeks(prev =>
      prev.map(w =>
        w.id === id
          ? {
              ...w,
              activeWeekdays: w.activeWeekdays.includes(day)
                ? w.activeWeekdays.filter(d => d !== day)
                : [...w.activeWeekdays, day].sort(),
            }
          : w,
      ),
    );
  const updateDayAssignment = (id: string, date: string, slot: WeekDayAssignment) =>
    setWeeks(prev =>
      prev.map(w =>
        w.id === id ? { ...w, dayAssignments: { ...w.dayAssignments, [date]: slot } } : w,
      ),
    );
  const WEEKDAY_SHORT_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekDateRangeLabel = (w: WeekEntry) => {
    const range =
      w.startDate && w.endDate
        ? `${moment(w.startDate).format('MMM D')} - ${moment(w.endDate).format('MMM D, YYYY')}`
        : 'No dates set';
    const days = [...w.activeWeekdays]
      .sort((a, b) => a - b)
      .map(d => WEEKDAY_SHORT_NAMES[d])
      .join(', ');
    return days ? `${range} • ${days}` : range;
  };
  const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

 
  useEffect(() => {
    if (scheduleType !== 'sessions' || sessionsFormat !== 'multiWeek') {
      setSessions(prev => (prev.some((s: any) => s.weekIndex != null) ? prev.filter((s: any) => s.weekIndex == null) : prev));
      return;
    }
    const weekRows = flattenWeeksToSessions(weeks).map(r => ({
      ...r,
      tempId: `week-${r.weekIndex}-${r.date}`,
    }));
    setSessions(prev => [...prev.filter((s: any) => s.weekIndex == null), ...weekRows]);
  }, [weeks, sessionsFormat, scheduleType]);

  
  const [selectedSessionKey, setSelectedSessionKey] = useState<string | null>(null);
  const sessionCapacityRows = useMemo(
    () =>
      sessions
        .filter((s: any) => s.type === 'session' && s.date && s.from)
        .slice()
        .sort((a: any, b: any) => moment(`${a.date} ${a.from}`).diff(moment(`${b.date} ${b.from}`))),
    [sessions],
  );
  useEffect(() => {
    if (scheduleType !== 'sessions') return;
    if (!selectedSessionKey || !sessionCapacityRows.some((s: any) => s.tempId === selectedSessionKey)) {
      setSelectedSessionKey(sessionCapacityRows[0]?.tempId ?? null);
    }
  }, [sessions, scheduleType]);
  const selectedSessionRow = sessionCapacityRows.find((s: any) => s.tempId === selectedSessionKey);
  const updateSelectedSessionCapacity = (v: string) => {
    if (!selectedSessionKey) return;
    setSessions(prev => prev.map((s: any) => (s.tempId === selectedSessionKey ? { ...s, capacity: v } : s)));
  };
  const sessionCapacityDropdownData = useMemo(
    () =>
      sessionCapacityRows.map((s: any) => ({
        value: s.tempId,
        label: `${s.weekName ? s.weekName + ' — ' : ''}${moment(s.date).format('MMM D, YYYY')} · ${s.from}-${s.to}`,
      })),
    [sessionCapacityRows],
  );

  const [sessionForm, setSessionForm] = useState(emptySessionForm);
  const [lunchForm, setLunchForm] = useState(emptyLunchForm);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [showLunchForm, setShowLunchForm] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  // Public program scheduling type
  const [publicStartDate, setPublicStartDate] = useState(
    isEdit && editScheduleType === 'public' && activeId?.startDate
      ? moment.unix(activeId.startDate).format('YYYY-MM-DD')
      : '',
  );
  const [publicEndDate, setPublicEndDate] = useState(
    isEdit && editScheduleType === 'public' && activeId?.endDate
      ? moment.unix(activeId.endDate).format('YYYY-MM-DD')
      : '',
  );


  const [programId, setProgramId] = useState<number | undefined>(activeId?.id);
  const [isHydratingEdit, setIsHydratingEdit] = useState(isEdit);
  const [needsReview, setNeedsReview] = useState<unknown>(activeId?.needsReview);

  // Step 3: Participants
  const [programCapacity, setProgramCapacity] = useState(
    activeId?.capacity != null ? String(activeId.capacity) : '',
  );
  const [participantsTab, setParticipantsTab] = useState<'all' | 'missing' | 'unmatched'>('all');
  const isPublicEnrollment = programType === 'public';
  const [fallbackPublicToken, setFallbackPublicToken] = useState<string | undefined>();
  const publicEnrollToken = activeId?.publicToken || fallbackPublicToken;
  const eventLinkTargetId = isRecurringSeriesEdit ? parentProgramId : programId;
  const enrollmentLinkUrl =
    enrollmentLinkToken && eventLinkTargetId
      ? `${WEB_APP_URL}/facility/program/?id=${eventLinkTargetId}&token=${enrollmentLinkToken}`
      : null;
  const publicEnrollLink = publicEnrollToken
    ? `${WEB_APP_URL}/facility/programs/public/?token=${publicEnrollToken}`
    : '';

  useEffect(() => {
    if (!isPublicEnrollment || !programId || activeId?.publicToken || fallbackPublicToken) return;
    generateProgramPublicLinkAction({ eventId: programId })
      .then((res: any) => setFallbackPublicToken(res?.publicToken ?? res?.token ?? res?.data?.publicToken ?? res?.data?.token))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicEnrollment, programId, activeId?.publicToken]);
  const showPublishFirst = () =>
    Toast.show({ type: 'info', text2: t('public_link_publish_first') });
  const copyEnrollLink = () => {
    if (!publicEnrollLink) return;
    if (programStatus !== '1') {
      showPublishFirst();
      return;
    }
    Clipboard.setString(publicEnrollLink);
    Toast.show({ type: 'success', text2: 'Link copied' });
  };
  const previewEnrollPage = () => {
    if (!publicEnrollToken) return;
    if (programStatus !== '1') {
      showPublishFirst();
      return;
    }
    (navigation as any).navigate('PublicProgram', { token: publicEnrollToken });
  };
  const [unmatchedSigners, setUnmatchedSigners] = useState<
    { id: string; userId?: number; guestWaiverId?: number; name: string; email?: string; waiverStatus?: string; paymentStatus?: string }[]
  >([]);
  const [programParticipants, setProgramParticipants] = useState<
    {
      userId: number;
      name: string;
      email: string;
      profileImage?: string;
      gender?: string;
      registered?: boolean;
      nameMatch?: boolean;
      phone?: string;
      address?: string;
      isCheckedIn?: boolean;
    }[]
  >([]);
  const [isLoadingParticipants, setIsLoadingParticipants] = useState(false);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!isEdit || !activeId?.id) {
      setIsHydratingEdit(false);
      return;
    }

    let cancelled = false;
    setIsHydratingEdit(true);
    (async () => {
      try {
        const response: any = await getLeagueAction(activeId.id);
        if (cancelled) return;
        const event = response?.data?.[0] ?? response?.data ?? response;
        if (!event) return;

        setNeedsReview(event.needsReview);
        setProgramCapacity(event.capacity != null ? String(event.capacity) : '');
        if (event.genderBalance != null) {
          setGenderBalance(String(event.genderBalance).toLowerCase() === 'any' ? 'any' : 'equal');
        }
        if (event.individualRegistration != null) {
          setIndividualRegistration(flagEnabled(event.individualRegistration, true));
        }
        if (event.individualWeekRegistration != null) {
          setIndividualWeekRegistration(flagEnabled(event.individualWeekRegistration, true));
        }
        if (event.partialDayRegistration != null) {
          setPartialDayRegistration(flagEnabled(event.partialDayRegistration, true));
        }
        if (event.earlySignupLimitEnabled != null) {
          setLimitEarlySignup(flagEnabled(event.earlySignupLimitEnabled));
        }
        if (event.showAttendeesPublicly != null) {
          setShowAttendeesPublicly(flagEnabled(event.showAttendeesPublicly));
        }
        setEventVisibility({
          visibleToAllMembers: event.visibilityMode !== 'MEMBERSHIP_TYPES',
          membershipTypeIds: Array.isArray(event.membershipTypeIds)
            ? event.membershipTypeIds.map(Number)
            : [],
          enrollmentLinkEnabled: flagEnabled(event.linkAccessEnabled),
          enrollmentLinkPassword: event.linkAccessPassword ?? '',
        });
        setEnrollmentLinkToken(event.linkAccessToken ?? null);
        if (Object.prototype.hasOwnProperty.call(event, 'earlySignupDaysBefore')) {
          setDaysBefore(event.earlySignupDaysBefore != null ? String(event.earlySignupDaysBefore) : '');
        }
        if (Object.prototype.hasOwnProperty.call(event, 'earlySignupHoursBefore')) {
          setHoursBefore(event.earlySignupHoursBefore != null ? String(event.earlySignupHoursBefore) : '');
        }
        const userInfo = response?.config?.userInfo ?? event?.config?.userInfo ?? [];
        if (Array.isArray(event.instructors)) {
          const infoById = new Map(userInfo.map((u: any) => [u.id, u]));
          setSelectedInstructors(
            event.instructors.map((i: any) => ({
              id: i.instructorId,
              firstName: infoById.get(i.instructorId)?.firstName ?? i.firstName,
              profileImage: infoById.get(i.instructorId)?.profileImage ?? i.profileImage,
            })),
          );
        }
        if (Array.isArray(event.userEvents)) {
          setProgramParticipants(mapEventParticipants(event, userInfo));
        }
      } catch {
        // Keep the route snapshot intact if the detail refresh fails.
      } finally {
        if (!cancelled) setIsHydratingEdit(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeId?.id, isEdit]);
  const toggleParticipantSelect = useCallback((userId: number) => {
    setSelectedParticipantIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }, []);
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantsMenuVisible, setParticipantsMenuVisible] = useState(false);
  const openImportAfterMenuRef = useRef(false);
  const handleParticipantsMenuHidden = useCallback(() => {
    if (!openImportAfterMenuRef.current) return;
    openImportAfterMenuRef.current = false;
    setImportModalVisible(true);
  }, []);

  // Step 4: Pricing
  const [priceTiers, setPriceTiers] = useState<
    { id: string; price: string; from: string; to: string }[]
  >(() => {
    if (Array.isArray(activeId?.priceTiers) && activeId.priceTiers.length > 0) {
      return activeId.priceTiers.map((tier: any, i: number) => ({
        id: `pt${i}`,
        price: tier.price != null ? String(tier.price) : '',
        from: tier.from != null ? String(tier.from) : '',
        to: tier.to != null ? String(tier.to) : '',
      }));
    }
    if (activeId?.cost != null) {
      return [{ id: 'pt0', price: String(activeId.cost), from: '', to: '' }];
    }
    return [];
  });
  const [discounts, setDiscounts] = useState<
    { id: string; originalId?: number; from: string; to: string; discount: string }[]
  >(() =>
    Array.isArray(activeId?.discounts)
      ? activeId.discounts
          .filter((d: any) => d.type === 2)
          .map((d: any, i: number) => ({
            id: `d${i}`,
            originalId: d.id,
            from: d.from != null ? String(d.from) : '',
            to: d.to != null ? String(d.to) : '',
            discount: d.percent != null ? String(d.percent) : '',
          }))
      : [],
  );

  const addPriceTier = () =>
    setPriceTiers(prev => [...prev, { id: `pt${Date.now()}`, price: '', from: '', to: '' }]);
  const removePriceTier = (id: string) => setPriceTiers(prev => prev.filter(p => p.id !== id));
  const updatePriceTier = (id: string, patch: Partial<{ price: string; from: string; to: string }>) =>
    setPriceTiers(prev => prev.map(p => (p.id === id ? { ...p, ...patch } : p)));
  const updatePublicPrice = (v: string) =>
    setPriceTiers(prev =>
      prev.length > 0
        ? prev.map((p, i) => (i === 0 ? { ...p, price: v } : p))
        : [{ id: 'pt0', price: v, from: '', to: '' }],
    );

  const addDiscount = () =>
    setDiscounts(prev => [...prev, { id: `d${Date.now()}`, from: '', to: '', discount: '' }]);
  const removeDiscount = (id: string) => setDiscounts(prev => prev.filter(d => d.id !== id));
  const updateDiscount = (
    id: string,
    patch: Partial<{ from: string; to: string; discount: string }>,
  ) => setDiscounts(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));

  // Sessions-only discount type 1 (session-count tier): "Number of Sessions" discount.
  const [sessionCountDiscounts, setSessionCountDiscounts] = useState<
    { id: string; originalId?: number; from: string; to: string; discount: string }[]
  >(() =>
    Array.isArray(activeId?.discounts)
      ? activeId.discounts
          .filter((d: any) => d.type === 1)
          .map((d: any, i: number) => ({
            id: `sc${i}`,
            originalId: d.id,
            from: d.from != null ? String(d.from) : '',
            to: d.to != null ? String(d.to) : '',
            discount: d.percent != null ? String(d.percent) : '',
          }))
      : [],
  );
  const addSessionCountDiscount = () =>
    setSessionCountDiscounts(prev => [...prev, { id: `sc${Date.now()}`, from: '', to: '', discount: '' }]);
  const removeSessionCountDiscount = (id: string) =>
    setSessionCountDiscounts(prev => prev.filter(d => d.id !== id));
  const updateSessionCountDiscount = (
    id: string,
    patch: Partial<{ from: string; to: string; discount: string }>,
  ) => setSessionCountDiscounts(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));

  // Multi-Week-only discount: "Number of Weeks" tier (type 4) — same shape as the
  // session-count tier (type 1) but keyed on distinct week count instead of session count.
  const [weekCountDiscounts, setWeekCountDiscounts] = useState<
    { id: string; originalId?: number; from: string; to: string; discount: string }[]
  >(() =>
    Array.isArray(activeId?.discounts)
      ? activeId.discounts
          .filter((d: any) => d.type === 4)
          .map((d: any, i: number) => ({
            id: `wc${i}`,
            originalId: d.id,
            from: d.from != null ? String(d.from) : '',
            to: d.to != null ? String(d.to) : '',
            discount: d.percent != null ? String(d.percent) : '',
          }))
      : [],
  );
  const addWeekCountDiscount = () =>
    setWeekCountDiscounts(prev => [...prev, { id: `wc${Date.now()}`, from: '', to: '', discount: '' }]);
  const removeWeekCountDiscount = (id: string) =>
    setWeekCountDiscounts(prev => prev.filter(d => d.id !== id));
  const updateWeekCountDiscount = (
    id: string,
    patch: Partial<{ from: string; to: string; discount: string }>,
  ) => setWeekCountDiscounts(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));

  // Sessions-only discount type 3 (classification-based): "Collective" discount.
  const [collectiveDiscounts, setCollectiveDiscounts] = useState<
    { id: string; originalId?: number; classification: string | undefined; discount: string }[]
  >(() =>
    Array.isArray(activeId?.discounts)
      ? activeId.discounts
          .filter((d: any) => d.type === 3)
          .map((d: any, i: number) => ({
            id: `cd${i}`,
            originalId: d.id,
            classification: d.classification,
            discount: d.percent != null ? String(d.percent) : '',
          }))
      : [],
  );
  const addCollectiveDiscount = () =>
    setCollectiveDiscounts(prev => [...prev, { id: `cd${Date.now()}`, classification: undefined, discount: '' }]);
  const removeCollectiveDiscount = (id: string) =>
    setCollectiveDiscounts(prev => prev.filter(d => d.id !== id));
  const updateCollectiveDiscount = (
    id: string,
    patch: Partial<{ classification: string | undefined; discount: string }>,
  ) => setCollectiveDiscounts(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));

  const [programStatus, setProgramStatus] = useState<string>(
    activeId?.status != null ? String(activeId.status) : '2',
  );
  const [publishConflicts, setPublishConflicts] = useState<PublishConflict[]>([]);

  const conflictsRequestId = useRef(0);
  const isDraftEdit = isEdit && !!activeId?.id && programStatus === '2';
  const hasFilledDates =
    scheduleType === 'public'
      ? !!publicStartDate && !!publicEndDate
      : scheduleType === 'sessions'
      ? sessions.length > 0
      : !!startDate && !!fromTime && !!toTime;
  const hasFilledSport = !!sport;
  const unresolvedConflicts = useMemo(
    () =>
      filterUnresolvedConflicts(publishConflicts, {
        hasSport: hasFilledSport,
        hasDates: hasFilledDates,
      }),
    [publishConflicts, hasFilledSport, hasFilledDates],
  );
  const seriesPublishConflicts = useMemo(
    () => getSeriesConflicts(unresolvedConflicts, Number(activeId?.id)),
    [unresolvedConflicts, activeId?.id],
  );
  const hasPublishConflicts = isDraftEdit && unresolvedConflicts.length > 0;
  const hasSportConflict = publishConflicts.some(
    c => /sport/i.test(c.field ?? '') || /sport/i.test(c.message),
  );
  const showSportFields =
    programType !== 'public' ||
    (isDraftEdit && (hasSportConflict || !!sport));

  const refreshPublishConflicts = useCallback(async () => {
    const requestId = ++conflictsRequestId.current;
    if (!isDraftEdit) {
      setPublishConflicts([]);
      return;
    }
    const list = await getEventPublishConflictsAction(activeId.id);
    if (requestId === conflictsRequestId.current) setPublishConflicts(list);
  }, [isDraftEdit, activeId?.id]);

  useEffect(() => {
    refreshPublishConflicts();
    return navigation.addListener('focus', refreshPublishConflicts);
  }, [refreshPublishConflicts, navigation]);

  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [isSavingChanges, setIsSavingChanges] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const publishRequestInFlight = useRef(false);
  const editRequestInFlight = useRef(false);
  const saveRequestInFlight = useRef(false);
  const [imageFile, setImageFile] = useState<{ uri: string; type: string; name: string } | undefined>(undefined);

  const loadProgramParticipants = useCallback(async () => {
    if (!programId) return;
    setIsLoadingParticipants(true);
    try {
      const res: any = await getLeagueAction(programId);
      const ev = res?.data?.[0] ?? res?.data ?? res;
      const info = res?.config?.userInfo ?? ev?.config?.userInfo ?? [];
      setProgramParticipants(mapEventParticipants(ev, info));
    } catch {
      // Preserve the last known participant list on a transient refresh failure.
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setIsLoadingParticipants(false);
    }
  }, [programId, t]);

  const [signedWaiverKeys, setSignedWaiverKeys] = useState<Set<string>>(new Set());
  const [signerInfoByKey, setSignerInfoByKey] = useState<
    Record<
      string,
      { signedBy: 'self' | 'parent'; guardianName?: string; relationship?: string; submissionId?: number }
    >
  >({});
  const [hasProgramWaiver, setHasProgramWaiver] = useState(false);
  const [programWaiverId, setProgramWaiverId] = useState<number | undefined>(undefined);
  const reportProgramId = isRecurringSeriesEdit ? parentProgramId : programId;

  const loadWaiverStatus = useCallback(async () => {
    if (!reportProgramId) return;
    try {
      const waivers = await getAdditionalWaiversAction({ clubId: clubInfo?.id });
      const match = waivers?.find((w: any) => {
        const appliedToType = w.appliedTo?.type ?? w.appliedToType;
        const appliedToId = w.appliedTo?.id ?? w.appliedToId;
        return appliedToType === 'program' && Number(appliedToId) === Number(reportProgramId);
      });
      if (!match?.id) {
        setHasProgramWaiver(false);
        setSignedWaiverKeys(new Set());
        setSignerInfoByKey({});
        setProgramWaiverId(undefined);
        return;
      }
      setHasProgramWaiver(true);
      setProgramWaiverId(match.id);
      const submissions = await getWaiverSubmissionsAction({ waiverId: match.id });
      const keys = new Set<string>();
      const signerInfo: Record<
        string,
        { signedBy: 'self' | 'parent'; guardianName?: string; relationship?: string; submissionId?: number }
      > = {};
      (submissions ?? []).forEach((s: any) => {
        const uid = Number(s.userId ?? s.user?.id);
        const email = (s.user?.email ?? s.guestEmail ?? '').toLowerCase();
        const filled = s.filledData ?? {};
        const guardianName = [filled.guardianFirstName, filled.guardianLastName]
          .filter(Boolean)
          .join(' ')
          .trim();
        const info = {
          signedBy: (filled.signingFor === 'minor' ? 'parent' : 'self') as 'self' | 'parent',
          guardianName: guardianName || undefined,
          relationship: filled.guardianRelationship || undefined,
          submissionId: s.id ?? s.submissionId ?? s._id,
        };
        // Submissions aren't guaranteed to arrive in chronological order; when a
        // participant has re-signed, keep whichever submission has the higher id
        // (most recently created) so the admin always views the latest waiver.
        const isNewer = (key: string) =>
          !signerInfo[key]?.submissionId || (info.submissionId ?? 0) >= (signerInfo[key].submissionId ?? 0);
        if (Number.isFinite(uid)) {
          keys.add(`u:${uid}`);
          if (isNewer(`u:${uid}`)) signerInfo[`u:${uid}`] = info;
        }
        if (email) {
          keys.add(`e:${email}`);
          if (isNewer(`e:${email}`)) signerInfo[`e:${email}`] = info;
        }
      });
      setSignedWaiverKeys(keys);
      setSignerInfoByKey(signerInfo);
    } catch {
      setHasProgramWaiver(false);
      setSignedWaiverKeys(new Set());
      setSignerInfoByKey({});
      setProgramWaiverId(undefined);
    }
  }, [reportProgramId, clubInfo?.id]);

  const isWaiverSigned = useCallback(
    (p: { userId: number; email: string }) =>
      signedWaiverKeys.has(`u:${p.userId}`) || signedWaiverKeys.has(`e:${p.email?.toLowerCase()}`),
    [signedWaiverKeys],
  );

  const getSignerInfo = useCallback(
    (p: { userId: number; email: string }) =>
      signerInfoByKey[`u:${p.userId}`] ?? signerInfoByKey[`e:${p.email?.toLowerCase()}`],
    [signerInfoByKey],
  );

  const [paymentStatusByEmail, setPaymentStatusByEmail] = useState<Record<string, string>>({});

  const loadWaiverReport = useCallback(async () => {
    if (!reportProgramId) {
      setUnmatchedSigners([]);
      setPaymentStatusByEmail({});
      return;
    }
    try {
      const report = await getEventWaiverReportAction({ eventId: reportProgramId });
      const unmatched = isPublicEnrollment
        ? (report?.unmatched ?? []).map((u: any, i: number) => ({
            id: `${u.userId ?? u.guestWaiverId ?? i}`,
            userId: u.userId,
            guestWaiverId: u.guestWaiverId,
            name: u.name,
            email: u.email,
            waiverStatus: u.waiverStatus,
            paymentStatus: u.paymentStatus,
          }))
        : [];
      setUnmatchedSigners(unmatched);

      const payMap: Record<string, string> = {};
      [...(report?.missing ?? []), ...(report?.unmatched ?? [])].forEach((r: any) => {
        if (r.email && r.paymentStatus) payMap[String(r.email).toLowerCase()] = r.paymentStatus;
      });
      setPaymentStatusByEmail(payMap);
    } catch {
      setUnmatchedSigners([]);
      setPaymentStatusByEmail({});
    }
  }, [reportProgramId, isPublicEnrollment]);

  useEffect(() => {
    if (step === 2) {
      loadProgramParticipants();
      loadWaiverStatus();
      loadWaiverReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const { visibleProgramParticipants, missingWaiverCount, hasSignedWaiver } = useMemo(() => {
    const missing = programParticipants.filter(p => !isWaiverSigned(p));
    const base = participantsTab === 'missing' ? missing : programParticipants;
    const q = participantSearch.trim().toLowerCase();
    const searched = q
      ? base.filter(
          p => p.name?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q),
        )
      : base;
    return {
      visibleProgramParticipants: searched,
      missingWaiverCount: missing.length,
      hasSignedWaiver: programParticipants.some(p => isWaiverSigned(p)),
    };
  }, [programParticipants, participantsTab, isWaiverSigned, participantSearch]);

  const participantGenderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of programParticipants) {
      if (p.gender) counts[p.gender] = (counts[p.gender] ?? 0) + 1;
    }
    return counts;
  }, [programParticipants]);

  const visibleUnmatchedSigners = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    if (!q) return unmatchedSigners;
    return unmatchedSigners.filter(
      u => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q),
    );
  }, [unmatchedSigners, participantSearch]);

  const visibleParticipantIds = useMemo(
    () => visibleProgramParticipants.map(p => p.userId),
    [visibleProgramParticipants],
  );
  const allVisibleParticipantsSelected =
    visibleParticipantIds.length > 0 &&
    visibleParticipantIds.every(id => selectedParticipantIds.has(id));
  const toggleSelectAllVisible = useCallback(() => {
    setSelectedParticipantIds(prev => {
      const next = new Set(prev);
      if (allVisibleParticipantsSelected) {
        visibleParticipantIds.forEach(id => next.delete(id));
      } else {
        visibleParticipantIds.forEach(id => next.add(id));
      }
      return next;
    });
  }, [allVisibleParticipantsSelected, visibleParticipantIds]);

  const [removingParticipant, setRemovingParticipant] = useState(false);

  const removeProgramParticipant = async ({
    waiveFee,
    refundSource,
  }: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
  }) => {
    if (!programId || !deleteConfirm.participant) return;
    setRemovingParticipant(true);
    try {
      const res = await removeUserFromProgramWithRefundAction({
        userIds: [deleteConfirm.participant.userId],
        eventId: programId,
        waiveFee,
        refundSource,
      });
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') });
        return;
      }
      Toast.show({ type: 'success', text2: getRemoveRefundToast(t, refundSource) });
      setDeleteConfirm({ visible: false });
      loadProgramParticipants();
    } catch (err: any) {
      Toast.show({ type: 'error', text2: getErrorMessage(err, t('error_occurred')) });
    } finally {
      setRemovingParticipant(false);
    }
  };

  const sendWaiverEmail = async (userId: number) => {
    if (!programWaiverId) return;
    try {
      const res = await sendMemberWaiverAction({
        waiverId: programWaiverId,
        userId,
        deliveryMethod: 'email',
      });
      if (res) {
        Toast.show({ type: 'success', text2: 'Waiver sent' });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
  };

  const checkInParticipant = async (userId: number) => {
    if (!clubInfo?.id) return;
    try {
      const res = await checkinClubAction({
        clubId: clubInfo.id,
        userId,
        guests: null,
        eventId: programId,
      });
      if (res) {
        setProgramParticipants(prev =>
          prev.map(p => (p.userId === userId ? { ...p, isCheckedIn: true } : p)),
        );
        Toast.show({ type: 'success', text2: 'Checked in' });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
  };

  const [markingRegisteredId, setMarkingRegisteredId] = useState<number | null>(null);

  const markParticipantRegistered = async (userId: number) => {
    if (!programId || markingRegisteredId) return;
    setMarkingRegisteredId(userId);
    try {
      const res = await markProgramAttendeesRegisteredAction({
        eventId: programId,
        userIds: [userId],
        registered: true,
      });
      if (res) {
        setProgramParticipants(prev =>
          prev.map(p => (p.userId === userId ? { ...p, registered: true } : p)),
        );
        Toast.show({ type: 'success', text2: 'Marked as registered' });
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setMarkingRegisteredId(null);
    }
  };

  const [downloadingWaiverId, setDownloadingWaiverId] = useState<number | null>(null);


  const registerDownload = async (path: string, fileName: string, mime: string) => {
    if (Platform.OS !== 'android') return;
    try {
      await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
        { name: fileName, mimeType: mime, parentFolder: '' },
        'Download',
        path,
      );
    } catch (err) {
      console.log('[download] copyToMediaStore threw (non-fatal)', err);
    }
  };

  // Downloads the signed waiver, writes it to a local cache file, then hands
  // it to the OS's own viewer instead of a custom in-app WebView: a base64
  // PDF handed to WebView as a data: URI can cross Android's Binder
  // transaction size limit and kill the app outright, and Android's WebView
  // has no built-in PDF renderer anyway. Opening the cached file with the
  // native viewer sidesteps both problems and gives real view + save/share
  // controls for free.
  const viewDownloadParticipantWaiver = async (userId: number) => {
    if (downloadingWaiverId) return;
    const participant = programParticipants.find(p => p.userId === userId);
    const submissionId = participant ? getSignerInfo(participant)?.submissionId : undefined;
    if (!submissionId) {
      Toast.show({ type: 'error', text2: 'No signed waiver found for this participant' });
      return;
    }
    setDownloadingWaiverId(submissionId);
    let path: string;
    try {
      
      const buffer = await downloadUserWaiverPdfAction(submissionId);
      if (!buffer || buffer.byteLength === 0) {
        Toast.show({ type: 'error', text2: 'Waiver file could not be found' });
        setDownloadingWaiverId(null);
        return;
      }
      const base64 = Buffer.from(buffer).toString('base64');
      path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/waiver-${submissionId}.pdf`;
      await ReactNativeBlobUtil.fs.writeFile(path, base64, 'base64');
    } catch (err: any) {
      console.log('[waiver] fetch threw', err);
      const detail = err?.message || err?.toString?.() || JSON.stringify(err);
      Toast.show({ type: 'error', text1: 'Could not download the waiver file', text2: String(detail).slice(0, 120) });
      setDownloadingWaiverId(null);
      return;
    }
    await registerDownload(path, `waiver-${participant?.name ?? submissionId}.pdf`, 'application/pdf');
    // Deliberately not awaited: actionViewIntent's promise only resolves once
    // the app regains foreground focus (its native onHostResume listener),
    // which can be seconds later. Keeping this function's promise chain (and
    // its `finally`) alive across that backgrounding transition raced with
    // the Fabric surface being torn down as the external viewer opened,
    // segfaulting Hermes on the JS thread. Firing it and moving on avoids
    // holding any JS continuation across that transition.
    if (Platform.OS === 'ios') {
      ReactNativeBlobUtil.ios.previewDocument(path);
    } else {
      ReactNativeBlobUtil.android.actionViewIntent(path, 'application/pdf').catch(err => {
        console.log('[waiver] open threw', err);
        Toast.show({ type: 'error', text2: 'Could not open the waiver file' });
      });
    }
    setDownloadingWaiverId(null);
  };

  const [participantActionModal, setParticipantActionModal] = useState<{
    visible: boolean;
    participant?: { userId: number; name: string; email: string };
  }>({ visible: false });

  const isSelectedParticipantCheckedIn = !!programParticipants.find(
    p => p.userId === participantActionModal.participant?.userId,
  )?.isCheckedIn;

  const isSelectedParticipantRegistered = !!programParticipants.find(
    p => p.userId === participantActionModal.participant?.userId,
  )?.registered;

  const openParticipantActions = useCallback((p: { userId: number; name: string; email: string }) => {
    setParticipantActionModal({ visible: true, participant: p });
  }, []);

  const closeParticipantActions = () => setParticipantActionModal({ visible: false });

  const [deleteConfirm, setDeleteConfirm] = useState<{
    visible: boolean;
    participant?: { userId: number; name: string };
  }>({ visible: false });

  const closeDeleteConfirm = () => setDeleteConfirm({ visible: false });

  const canSendWaiver =
    !!participantActionModal.participant &&
    hasProgramWaiver &&
    !!programWaiverId &&
    !isWaiverSigned(participantActionModal.participant);

  const canViewWaiver =
    !!participantActionModal.participant &&
    canViewSignedWaiver(
      isWaiverSigned(participantActionModal.participant),
      getSignerInfo(participantActionModal.participant)?.submissionId,
    );

  const [exportingCsv, setExportingCsv] = useState(false);

  const escapeCsvCell = (value: unknown) => {
    const str = String(value ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const saveExportFile = async (
    data: string,
    encoding: 'utf8' | 'base64',
    fileName: string,
    mime: string,
  ) => {
    const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${fileName}`;
    await ReactNativeBlobUtil.fs.writeFile(path, data, encoding);
    if (Platform.OS === 'android') {
      await registerDownload(path, fileName, mime);
      Toast.show({ type: 'success', text2: 'Downloaded to your Downloads folder' });
    } else {
      await saveDocuments({ sourceUris: [`file://${encodeURI(path)}`], fileName, mimeType: mime });
    }
  };

  const exportParticipantsCsv = async () => {
    if (!programId || programParticipants.length === 0 || exportingCsv) return;
    setExportingCsv(true);
    try {
      const headers = [
        'Participant',
        'Email',
        'Registered',
        'Waiver Status',
        'Signed By',
        'Guardian Relationship',
      ];
      const rows = programParticipants.map(p => {
        const signed = isWaiverSigned(p);
        const info = getSignerInfo(p);
        const signedBy =
          !signed || info?.signedBy !== 'parent' ? (signed ? 'Self' : '') : info?.guardianName || 'Parent/Guardian';
        return [
          p.name,
          p.email,
          p.registered ? 'Yes' : 'No',
          signed ? 'Signed Waiver' : 'Missing Waiver',
          signedBy,
          signed && info?.signedBy === 'parent' ? info?.relationship ?? '' : '',
        ];
      });
      const csv = [headers, ...rows].map(row => row.map(escapeCsvCell).join(',')).join('\n');
      await saveExportFile(csv, 'utf8', `participants-${programId}.csv`, 'text/csv');
    } catch (err) {
      console.log('[export] csv threw', err);
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setExportingCsv(false);
    }
  };

  const [exportingPdf, setExportingPdf] = useState(false);

  const exportWaiversPdf = async () => {
    if (!programId || exportingPdf) return;
    setExportingPdf(true);
    try {
      const buffer = await exportSignedWaiversPdfAction({ eventId: programId });
      if (!buffer) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
        return;
      }
      const base64 = Buffer.from(buffer).toString('base64');
      await saveExportFile(base64, 'base64', `event-${programId}-signed-waivers.pdf`, 'application/pdf');
    } catch (err) {
      console.log('[export] pdf threw', err);
      Toast.show({ type: 'error', text2: readArrayBufferErrorMessage(err) || t('error_occurred') || 'An error occurred' });
    }
    setExportingPdf(false);
  };

  const [importingCsv, setImportingCsv] = useState(false);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importFile, setImportFile] = useState<{ uri: string; name: string; size?: number } | null>(null);
  const [importResult, setImportResult] = useState<{
    addedCount?: number;
    updatedCount?: number;
    skippedRows?: { row: number; reason: string }[];
  } | null>(null);

  const MAX_IMPORT_CSV_BYTES = 5 * 1024 * 1024;

  const closeImportModal = () => {
    setImportModalVisible(false);
    setImportFile(null);
    setImportResult(null);
  };

  const pickImportFile = async () => {
    try {
      const [file] = await pick({ type: [types.csv, types.plainText] });
      if ((file.size ?? 0) > MAX_IMPORT_CSV_BYTES) {
        Toast.show({ type: 'error', text2: 'File is larger than 5MB' });
        return;
      }
      setImportResult(null);
      setImportFile({ uri: file.uri, name: file.name ?? 'registrants.csv', size: file.size ?? undefined });
    } catch (err: any) {
      if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) return;
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
  };

  const SAMPLE_REGISTRANTS_CSV =
    'Name,Last Name,Gender,Waiver status,Date of birth,Email,Phone\n' +
    'John,Doe,M,Not signed,1990-01-15,john.doe@example.com,555-123-4567';

  const downloadSampleCsv = async () => {
    try {
      await Share.share({ message: SAMPLE_REGISTRANTS_CSV, title: 'registrants-sample.csv' });
    } catch {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    }
  };

  const parseCsv = (text: string): string[][] => {
    return text
      .split(/\r?\n/)
      .filter(line => line.trim().length > 0)
      .map(line => line.split(',').map(cell => cell.trim().replace(/^"|"$/g, '')));
  };

  const importRegistrantsCsv = async () => {
    if (!programId || importingCsv || !importFile) return;
    setImportingCsv(true);
    try {
      const text = await (await fetch(importFile.uri)).text();
      const [header, ...dataLines] = parseCsv(text);
      const colIndex = (name: string) =>
        header.findIndex(h => h.toLowerCase().replace(/\s+/g, '') === name);
      const emailIdx = colIndex('email');
      if (emailIdx === -1) {
        Toast.show({ type: 'error', text2: 'CSV must include an email column' });
        return;
      }
      const firstNameIdx = colIndex('firstname') !== -1 ? colIndex('firstname') : colIndex('name');
      const lastNameIdx = colIndex('lastname');
      const phoneIdx = colIndex('phone');
      const genderIdx = colIndex('gender');
      const rows = dataLines
        .map(cols => ({
          email: cols[emailIdx],
          firstName: firstNameIdx !== -1 ? cols[firstNameIdx] : undefined,
          lastName: lastNameIdx !== -1 ? cols[lastNameIdx] : undefined,
          phone: phoneIdx !== -1 ? cols[phoneIdx] : undefined,
          gender: genderIdx !== -1 ? cols[genderIdx] : undefined,
        }))
        .filter(r => !!r.email);
      if (rows.length === 0) {
        Toast.show({ type: 'error', text2: 'No valid rows found in CSV' });
        return;
      }
      const res: any = await importRegistrantsCsvAction({ eventId: programId, rows });
      if (res) {
        setImportResult({
          addedCount: res.addedCount,
          updatedCount: res.updatedCount,
          skippedRows: res.skippedRows,
        });
        loadProgramParticipants();
        loadWaiverStatus();
        loadWaiverReport();
      } else {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      }
    } catch (err: any) {
      if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) return;
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setImportingCsv(false);
    }
  };

  const saveProgramCapacity = useCallback(async () => {
    if (!programId) return;
    const newCapacity = programCapacity ? parseInt(programCapacity, 10) : undefined;
    if (newCapacity == null || newCapacity === activeId?.capacity) return;
    const res = await updateProgramCapacityAction({ eventId: programId, capacity: newCapacity });
    if (!res) {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
      return;
    }
    if (activeId) activeId.capacity = newCapacity;
  }, [activeId, programId, programCapacity, t]);

  const courtsLabel = useMemo(
    () =>
      selectedCourtIds.length === 0
        ? t('select_courts') || 'Select courts'
        : courts
            .filter(c => selectedCourtIds.includes(c.id))
            .map(c => c.name)
            .join(', '),
    [selectedCourtIds, courts, t],
  );

  const toggleCourt = (id: number) => {
    setSelectedCourtIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    setFromTime('');
    setToTime('');
    setError('courts', false);
  };

  React.useEffect(() => {
    if (step !== 1 || courts.length > 0) return;
    (async () => {
      try {
        const res: any = await getResourcesCourtsAction({ clubId: clubInfo?.id || 0 });
        setCourts((res?.data ?? []).filter((c: any) => c.status === 1));
      } catch (e) {
        setCourts([]);
      }
    })();
  }, [step]);

  React.useEffect(() => {
    const isSessions = scheduleType === 'sessions';
    if ((scheduleType !== 'recurring' && !isSessions) || selectedCourtIds.length === 0) {
      setCourtHours([]);
      return;
    }
    if (isSessions && !sessionForm.date) {
      setCourtHours([]);
      return;
    }
    const selectedCourts = courts.filter(c => selectedCourtIds.includes(c.id));
    if (selectedCourts.length === 0) return;

    const dayMoment = moment(isSessions ? sessionForm.date : startDate || undefined, 'YYYY-MM-DD');
    const dayStr = dayMoment.format('YYYY-MM-DD');
    const dayKey = dayMoment.format('dddd').toLowerCase();
    const resourceIds = selectedCourtIds.map(String);

    (async () => {
      setLoadingCourtHours(true);
      try {
        const items =
          (await getReservedCourtTimesAction({
            startTime: dayMoment.clone().startOf('day').format('YYYY-MM-DD 00:00:00'),
            endTime: dayMoment.clone().endOf('day').format('YYYY-MM-DD 23:59:59'),
          })) || [];

        const reservations: any[] = [];
        const schedulings: any[] = [];
        const programs: any[] = [];
        const tournamentGames: any[] = [];

        (Array.isArray(items) ? items : []).forEach((i: any) => {
          if (i.type !== undefined && (i.type === 1 || i.type === 2 || i.type === 3) && i.facilityId !== undefined && i.title !== undefined) {
            schedulings.push(i);
          } else if (i.teams !== undefined && (Array.isArray(i.teams) || typeof i.teams === 'object')) {
            tournamentGames.push(i);
          } else if (i.startTime && i.endTime && !i.startDate && !i.endDate && (i.users !== undefined || i.userId !== undefined)) {
            reservations.push(i);
          } else if (i.eventCategoryId !== undefined && i.startDate !== undefined && typeof i.startDate === 'number') {
            programs.push(i);
          }
        });

        const dayOfWeek = dayMoment.day();
        const reservedLabels = new Set<string>();
        const addSlots = (start: number, end: number) =>
          generateCourtTime2(start, end, clubInfo?.timeFormat, clubInfo?.cellDivisionCount ?? 2).forEach(l => reservedLabels.add(l));

        reservations
          .filter(r => resourceIds.includes(String(r.resourceId)) && moment(r.startTime).format('YYYY-MM-DD') === dayStr)
          .forEach(r => addSlots(r.startTime, r.endTime));

        schedulings
          .filter(s => {
            if (s.status !== 1 || !s.resourceId || !resourceIds.includes(String(s.resourceId))) return false;
            if (s.type === 1 && s.dayOfWeek?.includes(dayOfWeek)) return true;
            if (s.type === 2 && s.specificDate === dayStr) return true;
            return false;
          })
          .forEach(s => {
            addSlots(
              moment(`${dayStr} ${s.startTime}`, 'YYYY-MM-DD HH:mm:ss').valueOf(),
              moment(`${dayStr} ${s.endTime}`, 'YYYY-MM-DD HH:mm:ss').valueOf(),
            );
          });

        programs
          .filter(p => {
            if (
              isRecurringSeriesEdit &&
              (String(p.eventId) === String(parentProgramId) ||
                String(p.id) === String(parentProgramId))
            ) {
              return false;
            }
            if (!p.resourceId || !resourceIds.includes(String(p.resourceId))) return false;
            const pStart = p.startDateString ? moment(p.startDateString).format('YYYY-MM-DD') : null;
            const pEnd = p.endDateString ? moment(p.endDateString).format('YYYY-MM-DD') : null;
            return pStart && pEnd && dayStr >= pStart && dayStr <= pEnd;
          })
          .forEach(p => addSlots(moment(p.startDateString).valueOf(), moment(p.endDateString).valueOf()));

        tournamentGames
          .filter(g => {
            if (!g.resourceId || !resourceIds.includes(String(g.resourceId))) return false;
            const gStart = g.startDateString ? moment(g.startDateString).format('YYYY-MM-DD') : null;
            const gEnd = g.endDateString ? moment(g.endDateString).format('YYYY-MM-DD') : null;
            return gStart && gEnd && dayStr >= gStart && dayStr <= gEnd;
          })
          .forEach(g => addSlots(moment(g.startDateString).valueOf(), moment(g.endDateString).valueOf()));

        const facilitySchedule = clubInfo?.workHours?.[0];
        const getDayHours = (schedule: any): { from: string; to: string } | null => {
          const from = schedule?.[`${dayKey}From`];
          const to = schedule?.[`${dayKey}To`];
          return from && to ? { from, to } : null;
        };

        const courtRanges = selectedCourts
          .map(c => getDayHours(mergeAvailabilityWindows(c.availabilities)) ?? getDayHours(facilitySchedule))
          .filter((r): r is { from: string; to: string } => !!r);

        let workHours: Record<string, any>;
        if (courtRanges.length) {
          const from = courtRanges.reduce(
            (max, r) => (timeToMinutes(r.from) > timeToMinutes(max) ? r.from : max),
            courtRanges[0].from,
          );
          const to = courtRanges.reduce(
            (min, r) => (slotEndMinutes(r.to) < slotEndMinutes(min) ? r.to : min),
            courtRanges[0].to,
          );
          workHours = { [`${dayKey}From`]: from, [`${dayKey}To`]: slotEndMinutes(to) > timeToMinutes(from) ? to : from };
        } else {
          const facilityDay = getDayHours(facilitySchedule);
          workHours = facilityDay
            ? { [`${dayKey}From`]: facilityDay.from, [`${dayKey}To`]: facilityDay.to }
            : { [`${dayKey}From`]: '00:00:00', [`${dayKey}To`]: '23:59:00' };
        }

        const { formattedTimes } = generateCourtTime(dayKey, workHours, clubInfo?.timeFormat, clubInfo?.cellDivisionCount ?? 2);
        setCourtHours(formattedTimes.map(slot => ({ ...slot, reserved: reservedLabels.has(slot.time) })));
      } catch (e) {
        setCourtHours([]);
      } finally {
        setLoadingCourtHours(false);
      }
    })();
  }, [
    selectedCourtIds,
    startDate,
    sessionForm.date,
    courts,
    clubInfo,
    scheduleType,
    isRecurringSeriesEdit,
    parentProgramId,
  ]);

  const handleHourSlotPress = (slot: { from: string; to: string }) => {
    if (fromTime && toTime && slot.from === fromTime && slot.to === toTime) {
      setFromTime('');
      setToTime('');
      return;
    }
    if (fromTime && toTime && slot.from === toTime) {
      setToTime(slot.to);
      return;
    }
    setFromTime(slot.from);
    setToTime(slot.to);
    setError('timeSlot', false);
  };

  const handleSessionHourSlotPress = (slot: { from: string; to: string }) => {
    if (sessionForm.from && sessionForm.to && slot.from === sessionForm.from && slot.to === sessionForm.to) {
      setSessionForm(f => ({ ...f, from: '', to: '' }));
      return;
    }
    if (sessionForm.from && sessionForm.to && slot.from === sessionForm.to) {
      setSessionForm(f => ({ ...f, to: slot.to }));
      return;
    }
    setSessionForm(f => ({ ...f, from: slot.from, to: slot.to }));
  };

  const resetSessionForm = () => {
    setSessionForm(emptySessionForm);
    setShowSessionForm(false);
    setEditingSessionId(null);
  };
  const resetLunchForm = () => {
    setLunchForm(emptyLunchForm);
    setShowLunchForm(false);
    setEditingSessionId(null);
  };

  const isSessionFormComplete = !!(
    sessionForm.date &&
    sessionForm.capacity &&
    sessionForm.from &&
    sessionForm.to &&
    isEndAfterStart(sessionForm.from, sessionForm.to) &&
    sessionForm.classification &&
    sessionForm.cost
  );

  const isLunchFormComplete = !!(
    lunchForm.date &&
    lunchForm.from &&
    lunchForm.to &&
    isEndAfterStart(lunchForm.from, lunchForm.to)
  );

  const hasInvalidSessionTime = sessions.some(
    (session: any) => session.from && session.to && !isEndAfterStart(session.from, session.to),
  );
  const hasInvalidWeekTime = weeks.some(
    week =>
      (week.morning.from && week.morning.to && !isEndAfterStart(week.morning.from, week.morning.to)) ||
      (week.afternoon.from &&
        week.afternoon.to &&
        !isEndAfterStart(week.afternoon.from, week.afternoon.to)) ||
      (Object.values(week.dayAssignments).includes('fullDay') &&
        week.morning.from &&
        week.afternoon.to &&
        !isEndAfterStart(week.morning.from, week.afternoon.to)),
  );
  const hasInvalidProgramTime =
    (scheduleType === 'recurring' &&
      !!fromTime &&
      !!toTime &&
      !isEndAfterStart(fromTime, toTime)) ||
    (scheduleType === 'sessions' &&
      (sessionsFormat === 'multiWeek' ? hasInvalidWeekTime : hasInvalidSessionTime));

  const submitSessionForm = () => {
    if (!isSessionFormComplete) return;
    if (editingSessionId) {
      setSessions(prev => prev.map(s => (s.tempId === editingSessionId ? { ...s, type: 'session', ...sessionForm } : s)));
    } else {
      setSessions(prev => [...prev, { tempId: `s${Date.now()}`, type: 'session', ...sessionForm }]);
    }
    setError('sessions', false);
    resetSessionForm();
  };

  const submitLunchForm = () => {
    if (!isLunchFormComplete) return;
    if (editingSessionId) {
      setSessions(prev => prev.map(s => (s.tempId === editingSessionId ? { ...s, type: 'lunch', ...lunchForm } : s)));
    } else {
      setSessions(prev => [...prev, { tempId: `l${Date.now()}`, type: 'lunch', ...lunchForm }]);
    }
    resetLunchForm();
  };

  const editSession = (s: any) => {
    setEditingSessionId(s.tempId);
    if (s.type === 'session') {
      setSessionForm({ date: s.date, from: s.from, to: s.to, capacity: s.capacity, cost: s.cost, classification: s.classification });
      setShowSessionForm(true);
      setShowLunchForm(false);
    } else {
      setLunchForm({ date: s.date, from: s.from, to: s.to, cost: s.cost });
      setShowLunchForm(true);
      setShowSessionForm(false);
    }
  };

  const removeSession = (tempId: string) => setSessions(prev => prev.filter(s => s.tempId !== tempId));

  /** Scheduling-related POST /event/program fields for the current step's state (create-flow shape). */
  const buildSchedulingPayload = ({
    applyRecurringScope = false,
  }: {
    applyRecurringScope?: boolean;
  } = {}) => {
    const fields: Record<string, any> = {};
    let recurring = 0;
    // `sessions` already carries week-derived rows — kept in sync by the effect above
    // whenever `weeks` changes, mirroring web's single-array model.
    const allSessionRows = sessions;

    if (scheduleType === 'recurring') {
      // Editing a plain/non-recurring program must preserve recurring=0. The
      // scheduling screen is also used for those records, but that alone must
      // never convert them into a recurring series.
      recurring = resolveRecurringFlag({
        isEdit,
        currentRecurring: activeId?.recurring,
        isRepeatableDraft,
        hasRecurrenceRule: false,
      });
      if ((!isEdit || isRepeatableDraft) && repeatType !== 'none' && startDate) {
        const rule = buildRecurrenceRule(repeatType, startDate);
        if (rule) {
          fields.recurrenceRule = rule;
          recurring = resolveRecurringFlag({
            isEdit,
            currentRecurring: activeId?.recurring,
            isRepeatableDraft,
            hasRecurrenceRule: true,
          });
          if (!neverEnds && untilDate) {
            fields.untilDate = moment(untilDate).endOf('day').unix();
          }
        }
      }
    } else if (scheduleType === 'sessions' && allSessionRows.length > 0) {
      recurring = 2;
    } else if (scheduleType === 'public') {
      recurring = 3;
    }
    fields.recurring = isPublishedPublicEdit ? 3 : recurring;

    if (scheduleType === 'public') {
      if (publicStartDate) {
        const startM = moment(publicStartDate).startOf('day');
        fields.startDate = startM.unix();
        fields.startDateString = startM.format('YYYY-MM-DD HH:mm');
      }
      if (publicEndDate) {
        const endM = moment(publicEndDate).endOf('day').milliseconds(0);
        fields.endDate = endM.unix();
        fields.endDateString = endM.format('YYYY-MM-DD HH:mm');
      }
    }

    if (scheduleType === 'sessions' && allSessionRows.length > 0) {
      fields.sessions = allSessionRows.map((s: any) => {
        const from = `${s.date} ${s.from}`;
        const to = `${s.date} ${s.to}`;
        return {
          ...(s.id != null ? { id: s.id } : {}),
          ...(s.weekIndex != null ? { weekIndex: s.weekIndex, weekName: s.weekName } : {}),
          ...(s.lunchIncluded != null ? { lunchIncluded: s.lunchIncluded } : {}),
          type: s.type,
          eventCategoryId: s.type === 'session' ? 8 : 9,
          capacity: s.capacity ? Number(s.capacity) : undefined,
          classification: s.classification,
          cost: s.cost,
          startDate: moment(from).unix(),
          endDate: moment(to).unix(),
          startDateString: moment(from).format('YYYY-MM-DD HH:mm'),
          endDateString: moment(to).format('YYYY-MM-DD HH:mm'),
        };
      });
      fields.individualRegistration = individualRegistration ? 1 : 0;
      if (sessionsFormat === 'multiWeek') {
        fields.individualWeekRegistration = individualWeekRegistration ? 1 : 0;
        fields.partialDayRegistration = partialDayRegistration ? 1 : 0;
      }
    }

    if (selectedCourtIds.length > 0) {
      fields.resourceIds = selectedCourtIds;
    }

    if (scheduleType === 'recurring') {
      const originalSeriesDate = parentStartDateString
        ? moment(parentStartDateString).format('YYYY-MM-DD')
        : startDate;
      if (applyRecurringScope && isRescheduleFromHereMode) {
        fields.untilDate = untilDate
          ? moment(untilDate).endOf('day').unix()
          : '';
      }
      if (cutoffDate) {
        const cutoffM = cutoffTime ? moment(`${cutoffDate} ${cutoffTime}`) : moment(cutoffDate);
        fields.cutOffDate = cutoffM.unix();
        fields.cutOffDateString = cutoffM.format('YYYY-MM-DD HH:mm');
      }
      if (startDate && fromTime) {
        const effectiveStartDate =
          applyRecurringScope && isUpdateRecurringMode
            ? originalSeriesDate
            : startDate;
        const from = `${effectiveStartDate} ${fromTime}`;
        fields.startDate = moment(from).unix();
        fields.startDateString = moment(from).format('YYYY-MM-DD HH:mm');
      }
      if (startDate && toTime) {
        const effectiveStartDate =
          applyRecurringScope && isUpdateRecurringMode
            ? originalSeriesDate
            : startDate;
        const toMoment = moment(`${effectiveStartDate} ${toTime}`);
        if (toTime === '00:00' || toTime === '00:00:00') toMoment.add(1, 'day');
        fields.endDate = toMoment.unix();
        fields.endDateString = toMoment.format('YYYY-MM-DD HH:mm');
      }

      if (applyRecurringScope && isRecurringSeriesEdit) {
        if (recurringEditScope === 'updateRecurring') {
          fields.updateRecurring = '1';
          fields.rescheduleFromHere = '0';
        } else if (recurringEditScope === 'rescheduleFromHere') {
          fields.updateRecurring = '0';
          fields.rescheduleFromHere = '1';
          if (rescheduleAnchorDateString) {
            fields.rescheduleAnchorDateString = rescheduleAnchorDateString;
          }
        }
        // "This only" intentionally sends none of the parent-series scope,
        // recurrence-rule, until-date, or anchor fields, matching web.
      }
    } else if (scheduleType === 'sessions' && allSessionRows.length > 0) {
      const sorted = allSessionRows
        .filter((s: any) => s.type === 'session')
        .slice()
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      if (first) {
        fields.startDate = moment(`${first.date} ${first.from}`).unix();
        fields.startDateString = moment(`${first.date} ${first.from}`).format('YYYY-MM-DD HH:mm');
      }
      if (last) {
        const toMoment = moment(`${last.date} ${last.to}`);
        if (last.to === '00:00' || last.to === '00:00:00') toMoment.add(1, 'day');
        fields.endDate = toMoment.unix();
        fields.endDateString = toMoment.format('YYYY-MM-DD HH:mm');
      }
    }

    return fields;
  };

  const showApiError = (e: any) => {
    const serverMsg =
      e?.response?.data?.message ||
      e?.response?.data?.errors?.error ||
      (e?.response?.data?.errors && JSON.stringify(e.response.data.errors)) ||
      e?.message;
    Toast.show({
      type: 'error',
      text2: serverMsg || t('error_occurred') || 'An error occurred',
      visibilityTime: 7000,
      props: { text2Lines: 8 },
    });
  };

  const PRICE_RE = /^\d+(\.\d{1,2})?$/;
  const COUNT_RE = /^\d+$/;

const validatePricingFields = (): string | null => {
  if (scheduleType === 'public') {
    const publicPrice = priceTiers[0]?.price?.trim() ?? '';
    if (publicPrice && !PRICE_RE.test(publicPrice)) {
      return 'Enter a valid price (up to 2 decimals)';
    }
    } else if (scheduleType === 'recurring') {
      for (const tier of priceTiers) {
        if (!PRICE_RE.test(tier.price)) return 'Enter a valid price for each price tier';
        if (!COUNT_RE.test(tier.from) || !COUNT_RE.test(tier.to)) {
          return 'Enter a valid participant range for each price tier';
        }
      }
    }
    if (scheduleType === 'sessions') {
      for (const d of sessionCountDiscounts) {
        if (!COUNT_RE.test(d.from) || !COUNT_RE.test(d.to)) return 'Enter a valid session count range for each discount';
        if (!PRICE_RE.test(d.discount)) return 'Enter a valid discount percentage';
      }
      for (const d of discounts) {
        if (!COUNT_RE.test(d.from) || !COUNT_RE.test(d.to)) return 'Enter valid days for each discount';
        if (!PRICE_RE.test(d.discount)) return 'Enter a valid discount percentage';
      }
      for (const d of collectiveDiscounts) {
        if (!d.classification) return 'Select a classification for each collective discount';
        if (!PRICE_RE.test(d.discount)) return 'Enter a valid discount percentage';
      }
      if (sessionsFormat === 'multiWeek') {
        for (const d of weekCountDiscounts) {
          if (!COUNT_RE.test(d.from) || !COUNT_RE.test(d.to)) return 'Enter a valid week count range for each discount';
          if (!PRICE_RE.test(d.discount)) return 'Enter a valid discount percentage';
        }
      }
    } else {
      for (const d of discounts) {
        if (!COUNT_RE.test(d.from) || !COUNT_RE.test(d.to)) return 'Enter valid days for each discount';
        if (!PRICE_RE.test(d.discount)) return 'Enter a valid discount percentage';
      }
    }
    return null;
  };

  /** Pricing fields for the current scheduling type — mirrors the web wizard's per-type pricing shape. */
  const buildPricingPayload = () => {
    const fields: Record<string, any> = {};
    if (scheduleType === 'public') {
      fields.cost = priceTiers[0]?.price || '0';
    } else if (scheduleType === 'recurring') {
      fields.priceTiers = JSON.stringify(
        priceTiers.map(tier => ({
          price: tier.price,
          from: tier.from,
          to: tier.to,
        })),
      );
    }
   
  
    const withId = <T extends { originalId?: number }>(d: T, rest: Record<string, any>) => ({
      ...(d.originalId != null ? { id: d.originalId } : {}),
      ...rest,
    });
    if (scheduleType === 'sessions') {
      fields.discounts = JSON.stringify([
        ...sessionCountDiscounts.map(d => withId(d, { type: 1, from: d.from, to: d.to, percent: d.discount })),
        ...discounts.map(d => withId(d, { type: 2, from: d.from, to: d.to, percent: d.discount })),
        ...collectiveDiscounts.map(d => withId(d, { type: 3, classification: d.classification, percent: d.discount })),
        ...(sessionsFormat === 'multiWeek'
          ? weekCountDiscounts.map(d => withId(d, { type: 4, from: d.from, to: d.to, percent: d.discount }))
          : []),
      ]);
    } else {
      // Only "Time Based" discounts apply outside Sessions programs.
      fields.discounts = JSON.stringify(
        discounts.map(d => withId(d, { type: 2, from: d.from, to: d.to, percent: d.discount })),
      );
    }
    return fields;
  };

  /** Full create/edit body for the accumulated wizard state — every step folds into one POST/PUT /event call. */
  const buildPayload = (
    status: 1 | 2,
    {
      includeStatus = true,
      includeScheduling = true,
      applyRecurringScope = false,
    }: {
      includeStatus?: boolean;
      includeScheduling?: boolean;
      applyRecurringScope?: boolean;
    } = {},
  ) => ({
    name: name.trim(),
    description: rules,
    // A published Public Program can never be converted back to Private.
    // Enforce this in the payload as well as the UI lock below.
    private: isPublishedPublicEdit || programType === 'public' ? 1 : 0,
    eventCategoryId: 4,
    facilityEventTypeId: type ? parseInt(type, 10) : undefined,
    sportId: parseInt(sport || '0', 10),
    levelMinId: parseInt(levelFrom || '0', 10),
    levelMaxId: parseInt(levelTo || '0', 10),
    instructorIds: selectedInstructors.map(i => i.id),
    ...(includeStatus ? {status: String(status)} : {}),
    earlySignupLimitEnabled: limitEarlySignup,
    earlySignupDaysBefore: daysBefore !== '' ? parseInt(daysBefore, 10) : null,
    earlySignupHoursBefore: hoursBefore !== '' ? parseInt(hoursBefore, 10) : null,
    capacity: programCapacity ? parseInt(programCapacity, 10) : undefined,
    ...(isPublicEnrollment
      ? {showAttendeesPublicly: showAttendeesPublicly ? 1 : 0}
      : {}),
    ...(isPublicEnrollment ? { genderCode: 'A', genderBalance } : {}),
    visibilityMode: eventVisibility.visibleToAllMembers ? 'ALL' : 'MEMBERSHIP_TYPES',
    membershipTypeIds: eventVisibility.membershipTypeIds,
    linkAccessEnabled: eventVisibility.enrollmentLinkEnabled,
    linkAccessPassword: eventVisibility.enrollmentLinkEnabled
      ? eventVisibility.enrollmentLinkPassword
      : '',
    ...(includeScheduling
      ? buildSchedulingPayload({applyRecurringScope})
      : {}),
    ...buildPricingPayload(),
  });

  /** Only needed for the very first POST /event (before a programId exists) — later saves PUT the plain payload. */
  const buildFormData = (
    base: Record<string, any>,
    {includeImage = true}: {includeImage?: boolean} = {},
  ) => {
    const form = new FormData();
    Object.entries(base).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (key === 'resourceIds') {
        form.append(key, JSON.stringify(value));
        return;
      }
      if (key === 'instructorIds' || key === 'membershipTypeIds') {
        (value as any[]).forEach(id => form.append(`${key}[]`, String(id)));
        return;
      }
      if (typeof value === 'object') {
        form.append(key, JSON.stringify(value));
        return;
      }
      form.append(
        key,
        typeof value === 'boolean' ? (value ? '1' : '0') : String(value),
      );
    });
    form.append('facilityId', String(clubInfo?.id || ''));
    if (includeImage && imageFile) form.append('files', imageFile);
    return form;
  };

  const buildExistingEditRequest = (
    status: 1 | 2,
    {
      applyRecurringScope,
      includeStatus = false,
    }: {applyRecurringScope: boolean; includeStatus?: boolean},
  ) => {
    const targetId = isRecurringSeriesEdit
      ? recurringEditScope === 'thisOnly'
        ? selectedOccurrenceId ?? parentProgramId
        : parentProgramId
      : programId!;
    const payload = buildPayload(status, {
      includeStatus,
      // Once the one-time recurring scope mutation has run, later wizard-step
      // saves carry shared fields/pricing only. This prevents a reschedule from
      // splitting the same series again on every Continue.
      includeScheduling: !isRecurringSeriesEdit || applyRecurringScope,
      applyRecurringScope,
    });
    return {
      targetId,
      data: isRecurringSeriesEdit
        ? buildFormData(payload, {includeImage: false})
        : payload,
    };
  };

  const persistWaiver = async (eventId: number): Promise<boolean> => {
    if (!waiver) return true;
    const data = {
      name: waiver.name,
      content: waiver.content,
      memberWaiverRule: waiver.memberWaiverRule,
      guestWaiverRule: waiver.guestWaiverRule,
      appliedToType: 'program' as const,
      appliedToId: eventId,
    };

    try {
      if (waiver.id) {
        await updateAdditionalWaiverAction({
          clubId: clubInfo?.id,
          waiverId: waiver.id,
          data,
        });
      } else {
        const res: any = await createAdditionalWaiverAction({
          clubId: clubInfo?.id,
          data,
        });
        const waiverId = res?.id ?? res?.data?.id;
        if (waiverId) setWaiver((current: any) => ({ ...current, id: waiverId }));
      }
      return true;
    } catch (error: any) {
      showApiError(error);
      return false;
    }
  };

  const persistEnrollmentLink = async (id?: number | string) => {
    if (
      !id ||
      eventVisibility.visibleToAllMembers ||
      !eventVisibility.enrollmentLinkEnabled
    ) {
      return;
    }
    try {
      const res: any = await generateEventAccessLinkAction({
        eventId: id,
        password: eventVisibility.enrollmentLinkPassword || undefined,
      });
      const token = res?.linkAccessToken ?? res?.data?.linkAccessToken;
      if (token) setEnrollmentLinkToken(token);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('enrollment_link_save_failed'),
      });
    }
  };

  const handleGenerateEventAccessLink = async () => {
    if (!eventLinkTargetId) return;
    setIsGeneratingEventAccessLink(true);
    try {
      const res: any = await generateEventAccessLinkAction({
        eventId: eventLinkTargetId,
        password: eventVisibility.enrollmentLinkPassword || undefined,
      });
      const token = res?.linkAccessToken ?? res?.data?.linkAccessToken;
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
      setIsGeneratingEventAccessLink(false);
    }
  };

  const ensureProgramId = async (): Promise<number | undefined> => {
    if (programId) return programId;
    setIsCreatingDraft(true);
    try {
      const payload = buildPayload(2);
      const res: any = await addEventAction({ clubId: clubInfo?.id || 0, data: buildFormData(payload) });
      const newId = res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
      if (!newId) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
        return undefined;
      }
      setProgramId(newId);
      setImageFile(undefined);
      if (!(await persistWaiver(newId))) return undefined;
      await persistEnrollmentLink(newId);
      return newId;
    } catch (e: any) {
      showApiError(e);
      return undefined;
    } finally {
      setIsCreatingDraft(false);
    }
  };

  /** Re-syncs local session tempIds with backend-assigned ids after a save, so the
   * next save updates existing rows instead of re-creating duplicates. */
  const refreshSessionIds = async (id: number) => {
    try {
      const res: any = await getLeagueAction(id);
      const ev = res?.data?.[0] ?? res?.data ?? res;
      const backendSessions: any[] = ev?.sessions ?? [];
      if (!backendSessions.length) return;
      setSessions(prev =>
        prev.map(s => {
          const from = `${s.date} ${s.from}`;
          const to = `${s.date} ${s.to}`;
          const match = backendSessions.find(
            (bs: any) =>
              bs.startDate === moment(from).unix() &&
              bs.endDate === moment(to).unix() &&
              bs.eventCategoryId === (s.type === 'session' ? 8 : 9),
          );
          return match ? { ...s, id: match.id } : s;
        }),
      );
    } catch (e) {
      // best-effort id sync — local session data stays usable even if this fails
    }
  };

  /** Persists the step being left. Creates the program on first save, otherwise PUTs the full payload — preserves current published/draft status. */
  const persistStep = async ({
    forceRecurringScope = false,
    statusOverride,
    includeStatus = false,
  }: {
    forceRecurringScope?: boolean;
    statusOverride?: 1 | 2;
    includeStatus?: boolean;
  } = {}): Promise<boolean> => {
    if (!programId) {
      const id = await ensureProgramId();
      return !!id;
    }
    if (editRequestInFlight.current) return false;
    editRequestInFlight.current = true;
    setIsCreatingDraft(true);
    try {
      const applyRecurringScope =
        isRecurringSeriesEdit &&
        !recurringScopeAppliedRef.current &&
        (forceRecurringScope || step === 1);
      const status = statusOverride ?? (programStatus === '1' ? 1 : 2);
      const request = buildExistingEditRequest(status, {
        applyRecurringScope,
        includeStatus,
      });
      const res = await editEventAction({
        clubId: clubInfo?.id || 0,
        eventId: request.targetId,
        data: request.data,
      });
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
        return false;
      }
      // The recurring mutation has already succeeded at this point. Mark it
      // before secondary image/waiver requests so retrying one of those cannot
      // split/reschedule the series a second time.
      if (applyRecurringScope) recurringScopeAppliedRef.current = true;
      if (imageFile) {
        await addEventImageAction(
          isRecurringSeriesEdit ? parentProgramId : programId,
          imageFile,
        );
        setImageFile(undefined);
      }
      if (scheduleType === 'sessions' && sessions.length > 0) {
        await refreshSessionIds(programId);
      }
      if (!(await persistWaiver(isRecurringSeriesEdit ? parentProgramId : programId))) {
        return false;
      }
      await persistEnrollmentLink(isRecurringSeriesEdit ? parentProgramId : programId);
      refreshPublishConflicts();
      return true;
    } catch (e: any) {
      showApiError(e);
      return false;
    } finally {
      editRequestInFlight.current = false;
      setIsCreatingDraft(false);
    }
  };

  const sportOptions: DropdownItem<string>[] = useMemo(
    () =>
      sports
        ?.filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
        ?.filter((x: any) => !isReservationOnlySport(x.id))
        ?.map((x: any) => ({ value: x.id.toString(), label: x.name })) ?? [],
    [sports, clubInfo?.sports],
  );
  const typeOptions: DropdownItem<string>[] = useMemo(
    () => clubInfo?.eventTypes?.map(x => ({ value: x.id.toString(), label: x.name })) ?? [],
    [clubInfo?.eventTypes],
  );
  const levelOptions: DropdownItem<string>[] = useMemo(
    () =>
      sportsLevel
        ?.filter((x: any) => x.sportId == parseInt(sport || '0', 10))
        ?.map((x: any) => ({ value: x.id.toString(), label: x.name }))
        ?.sort((a: DropdownItem<string>, b: DropdownItem<string>) =>
          a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }),
        ) ?? [],
    [sportsLevel, sport],
  );

  React.useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const res: any = await getFacilityMembersSearchAction({
          clubId: clubInfo?.id || 0,
          query: search.trim(),
          signal: controller.signal,
        });
        const mapped = mapInstructorSearchResults(res);
        setResults(mapped);
      } catch (e) {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [search]);

  const addInstructor = (ins: any) => {
    if (selectedInstructors.some(s => s.id === ins.id)) return;
    setSelectedInstructors([...selectedInstructors, ins]);
    setSearch('');
    setResults([]);
  };

  const removeInstructor = (id: number) => {
    setSelectedInstructors(selectedInstructors.filter(s => s.id !== id));
  };

  const pickImage = () => {
    ImagePicker.openPicker({
      width: 1200,
      height: 800,
      cropping: true,
      freeStyleCropEnabled: true,
    })
      .then((image: any) => {
        setImageUri(image.path);
        setImageFile({ uri: image.path, type: image.mime || 'image/jpeg', name: image.filename || 'program.jpg' });
      })
      .catch(() => {});
  };

  const validateStep = (): string | null => {
    if (step === 0) {
      const next: Record<string, boolean> = {};
      if (!name.trim()) next.name = true;
      if (programType !== 'public' && !sport) next.sport = true;
      if (programType !== 'public' && !type) next.type = true;
      setErrors(next);
      return Object.keys(next).length ? t('please_fill_all_fields') || 'Please fill all required fields' : null;
    }
    if (step === 1) {
      const next: Record<string, boolean> = {};
      let dateRangeError = false;
      let timeRangeError = false;
      let rescheduleRepeatError = false;
      if (scheduleType === 'recurring') {
        if (!startDate) next.startDate = true;
        if (selectedCourtIds.length === 0) next.courts = true;
        if (!fromTime || !toTime) next.timeSlot = true;
        if (fromTime && toTime && !isEndAfterStart(fromTime, toTime)) {
          next.timeSlot = true;
          timeRangeError = true;
        }
        if (
          isRescheduleFromHereMode &&
          !isVirtualRecurringSeries &&
          (repeatType === 'none' || !untilDate)
        ) {
          next.repeat = true;
          rescheduleRepeatError = true;
        }
      } else if (scheduleType === 'sessions') {
        if (sessionsFormat === 'multiWeek') {
          if (weeks.length === 0 || weeks.some(w => !isWeekComplete(w))) next.weeks = true;
          if (hasInvalidWeekTime) {
            next.weeks = true;
            timeRangeError = true;
          }
        } else if (sessions.length === 0) {
          next.sessions = true;
        }
        if (sessionsFormat === 'multiDay' && hasInvalidSessionTime) {
          next.sessions = true;
          timeRangeError = true;
        }
        if (selectedCourtIds.length === 0) next.courts = true;
      } else if (scheduleType === 'public') {
        if (!publicStartDate) next.publicStartDate = true;
        if (!publicEndDate) next.publicEndDate = true;
        if (
          publicStartDate &&
          publicEndDate &&
          moment(publicStartDate, 'YYYY-MM-DD', true).isAfter(
            moment(publicEndDate, 'YYYY-MM-DD', true),
            'day',
          )
        ) {
          next.publicEndDate = true;
          dateRangeError = true;
        }
      }
      setErrors(next);
      if (dateRangeError) return 'Start Date cannot be after End Date';
      if (timeRangeError) return 'End Time must be after Start Time';
      if (rescheduleRepeatError) {
        return 'Please pick a repeat and an until date before rescheduling.';
      }
      return Object.keys(next).length ? t('please_fill_all_fields') || 'Please fill all required fields' : null;
    }
    if (step === 2) {
      const next: Record<string, boolean> = {};
      
      if (!isPublicEnrollment && scheduleType !== 'sessions' && !programCapacity) next.programCapacity = true;
      setErrors(next);
      return Object.keys(next).length ? t('please_fill_all_fields') || 'Please fill all required fields' : null;
    }
    setErrors({});
    if (step === 3) {
      return validatePricingFields();
    }
    return null;
  };

  const validateBeforeSave = (): boolean => {
    if (isHydratingEdit) return false;
    const error = validateStep();
    if (error) {
      Toast.show({ type: 'error', text2: error });
      return false;
    }
    if (hasInvalidProgramTime) {
      Toast.show({ type: 'error', text2: 'End Time must be after Start Time' });
      return false;
    }
    if (
      !eventVisibility.visibleToAllMembers &&
      eventVisibility.enrollmentLinkEnabled &&
      !eventVisibility.enrollmentLinkPassword.trim()
    ) {
      Toast.show({ type: 'error', text2: t('enrollment_link_password_required') });
      return false;
    }
    return true;
  };

  const refreshPreviousScreenAndGoBack = async () => {
    try {
      await route.params?.onDone?.();
    } catch {
      // A list refresh failure must never trap the user in the editor after a
      // successful save; the cached Programs list remains available as fallback.
    }
    navigation.goBack();
  };

  const advanceStep = () => {
    setStep(s => {
      const next = s + 1;
      setFurthestStep(f => Math.max(f, next));
      return next;
    });
  };

  const handleContinue = async () => {
    if (!validateBeforeSave()) return;
    if (step < 3) {
      // A recurring-series edit is committed from Scheduling once the admin
      // has chosen its scope. Basic Info stays local until that point.
      if (isRecurringSeriesEdit && step === 0) {
        advanceStep();
        return;
      }
      if (!programId) {
        const id = await ensureProgramId();
        if (!id) return;
        advanceStep();
        return;
      }
      const ok = await persistStep();
      if (!ok) return;
      advanceStep();
      return;
    }
    const ok = await persistStep();
    if (ok) {
      await refreshPreviousScreenAndGoBack();
    }
  };

  const handleDraft = async () => {
    if (saveRequestInFlight.current) return;
    if (!validateBeforeSave()) return;
    saveRequestInFlight.current = true;
    setIsSavingChanges(true);
    try {
      let id = programId;
      if (!id) {
        id = await ensureProgramId();
        if (!id) return;
      } else {
        const res = await editEventAction({ clubId: clubInfo?.id || 0, eventId: id, data: buildPayload(2) });
        if (!res) {
          Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
          return;
        }
        if (imageFile) {
          await addEventImageAction(id, imageFile);
          setImageFile(undefined);
        }
        if (scheduleType === 'sessions' && sessions.length > 0) {
          await refreshSessionIds(id);
        }
        if (!(await persistWaiver(id))) return;
        await persistEnrollmentLink(id);
      }
      setProgramStatus('2');
      Toast.show({ type: 'success', text2: t('draft_saved') || 'Draft saved' });
      await refreshPreviousScreenAndGoBack();
    } catch (e: any) {
      showApiError(e);
    } finally {
      saveRequestInFlight.current = false;
      setIsSavingChanges(false);
    }
  };

  // Last-step "Save Changes" — persists edits without touching publish status
  // (unlike handleDraft, which always forces status back to draft).
  const handleSaveChanges = async () => {
    if (saveRequestInFlight.current) return;
    if (!validateBeforeSave()) return;
    saveRequestInFlight.current = true;
    setIsSavingChanges(true);
    try {
      if (isEdit) {
        const ok = await persistStep({forceRecurringScope: true});
        if (!ok) return;
        Toast.show({ type: 'success', text2: 'Changes saved' });
        await refreshPreviousScreenAndGoBack();
        return;
      }
      let id = programId;
      if (!id) {
        id = await ensureProgramId();
        if (!id) return;
      } else {
        const res = await editEventAction({
          clubId: clubInfo?.id || 0,
          eventId: id,
          data: buildPayload((Number(programStatus) as 1 | 2) || 2),
        });
        if (!res) {
          Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
          return;
        }
        if (imageFile) {
          await addEventImageAction(id, imageFile);
          setImageFile(undefined);
        }
        if (scheduleType === 'sessions' && sessions.length > 0) {
          await refreshSessionIds(id);
        }
        if (!(await persistWaiver(id))) return;
        await persistEnrollmentLink(id);
      }
      Toast.show({ type: 'success', text2: 'Changes saved' });
      await refreshPreviousScreenAndGoBack();
    } catch (e: any) {
      showApiError(e);
    } finally {
      saveRequestInFlight.current = false;
      setIsSavingChanges(false);
    }
  };

  // Unpublish is symmetric across all program types — always a plain
  // PUT /event/{id} with status back to draft (no dedicated endpoint).
  const handleUnpublish = async () => {
    if (!programId || publishRequestInFlight.current) return;
    publishRequestInFlight.current = true;
    setIsPublishing(true);
    try {
      const ok = await persistStep({
        forceRecurringScope: true,
        statusOverride: 2,
        includeStatus: true,
      });
      if (!ok) return;
      setProgramStatus('2');
      Toast.show({ type: 'success', text2: 'Program unpublished' });
      await refreshPreviousScreenAndGoBack();
    } catch (e: any) {
      showApiError(e);
    } finally {
      publishRequestInFlight.current = false;
      setIsPublishing(false);
    }
  };

  const getPublishUntilUnix = (): number | null => {
    if (showRepeatControls) {
      return !neverEnds && untilDate
        ? moment(untilDate, 'YYYY-MM-DD', true).endOf('day').unix()
        : null;
    }
    return Number(activeId?.untilDate) || null;
  };

  const getPublishDateError = (): string | null => {
    const today = moment().startOf('day');
    if (scheduleType === 'recurring') {
      const start = moment(startDate, 'YYYY-MM-DD', true);
      if (start.isValid() && start.isBefore(today, 'day')) {
        return 'Start Date has passed. Please choose a valid future date before publishing.';
      }
      const untilUnix = getPublishUntilUnix();
      if (untilUnix) {
        const end = moment.unix(untilUnix);
        if (end.isBefore(today, 'day')) {
          return 'End Date has passed. Please choose a valid future date before publishing.';
        }
        if (start.isValid() && end.isBefore(start, 'day')) {
          return 'End Date cannot be before Start Date';
        }
      }
    } else if (scheduleType === 'public') {
      const end = moment(publicEndDate, 'YYYY-MM-DD', true);
      if (end.isValid() && end.isBefore(today, 'day')) {
        return 'End Date has passed. Please choose a valid future date before publishing.';
      }
    }
    return null;
  };

  const getPublishConflictError = async (): Promise<string | null> => {
    if (
      scheduleType !== 'recurring' ||
      !clubInfo?.id ||
      selectedCourtIds.length === 0 ||
      !startDate ||
      !fromTime ||
      !toTime
    ) {
      return null;
    }
    const rule =
      showRepeatControls && repeatType !== 'none'
        ? buildRecurrenceRule(repeatType, startDate)
        : isEdit && Number(activeId?.recurring) === 1
        ? resolveProgramRecurrenceRule(activeId)
        : null;
    if (!rule) return null;
    const dates = expandProgramOccurrenceDates(
      rule,
      startDate,
      getPublishUntilUnix(),
      activeId?.cancelledDates,
    );
    if (dates.length === 0) return null;
    const res: any = await getBulkScheduleConflictsAction({
      facilityId: clubInfo.id,
      startDate: dates[0],
      endDate: dates[dates.length - 1],
      resourceIds: selectedCourtIds,
    });
    const reservations: any[] = res?.data ?? (Array.isArray(res) ? res : []);
    if (reservations.length === 0) return null;
    const occurrenceDates = new Set(dates);
    const conflictDates = new Set<string>();
    reservations.forEach(r => {
      const reservationStart = moment(r.startTime);
      const reservationEnd = moment(r.endTime);
      const key = reservationStart.format('YYYY-MM-DD');
      if (!occurrenceDates.has(key) || conflictDates.has(key)) return;
      const occurrenceStart = moment(`${key} ${fromTime}`);
      const occurrenceEnd = moment(`${key} ${toTime}`);
      if (
        reservationStart.isBefore(occurrenceEnd) &&
        reservationEnd.isAfter(occurrenceStart)
      ) {
        conflictDates.add(key);
      }
    });
    if (conflictDates.size === 0) return null;
    const sorted = Array.from(conflictDates).sort();
    const preview = sorted
      .slice(0, 3)
      .map(d => moment(d).format('MMM D'))
      .join(', ');
    const more = sorted.length > 3 ? ` and ${sorted.length - 3} more` : '';
    return `Selected courts have reservations on ${sorted.length} date(s) (${preview}${more}). Cancel or move them, or pick other courts.`;
  };

  const handlePublish = async () => {
    if (publishRequestInFlight.current) return;
    if (!validateBeforeSave()) return;
    const publishDateError = getPublishDateError();
    if (publishDateError) {
      Toast.show({ type: 'error', text2: publishDateError });
      return;
    }
    publishRequestInFlight.current = true;
    setIsPublishing(true);
    try {
      const publishConflictError = await getPublishConflictError();
      if (publishConflictError) {
        Toast.show({ type: 'error', text2: publishConflictError });
        return;
      }
      if (programId && programStatus === '2') {
        let serverConflicts: PublishConflict[];
        try {
          serverConflicts = await getEventPublishConflictsAction(programId, true);
        } catch {
          Toast.show({
            type: 'error',
            text2: 'Could not verify scheduling conflicts. Please try again.',
          });
          return;
        }
        setPublishConflicts(serverConflicts);
        const blockMessage = getPublishBlockMessage(
          filterUnresolvedConflicts(serverConflicts, {
            hasSport: hasFilledSport,
            hasDates: hasFilledDates,
          }),
        );
        if (blockMessage) {
          Toast.show({ type: 'error', text2: blockMessage });
          return;
        }
      }
      let id = programId;
      // Public programs must exist (as a draft) before the dedicated
      // POST /event/:id/publish endpoint can flip their status.
      const payload = buildPayload(scheduleType === 'public' ? 2 : 1);
      const isFreshCreate = !id;
      if (!id) {
        const res: any = await addEventAction({ clubId: clubInfo?.id || 0, data: buildFormData(payload) });
        id = res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;
        if (!id) {
          Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
          return;
        }
        setProgramId(id);
        setImageFile(undefined);
      } else {
        const ok = await persistStep({
          forceRecurringScope: true,
          statusOverride: scheduleType === 'public' ? 2 : 1,
          includeStatus: true,
        });
        if (!ok) return;
        if (scheduleType === 'sessions' && sessions.length > 0) {
          await refreshSessionIds(id);
        }
      }
      // persistStep (the existing-id branch above) already persists the waiver;
      // only the fresh-create branch still needs it done here.
      if (isFreshCreate && !isEdit && !(await persistWaiver(id))) return;
      if (isFreshCreate) await persistEnrollmentLink(id);
      if (scheduleType === 'public') {
        const pub = await publishProgramAction(id);
        if (!pub) {
          Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
          return;
        }
      }
      setProgramStatus('1');
      Toast.show({ type: 'success', text2: 'Program published' });
      await refreshPreviousScreenAndGoBack();
    } catch (e: any) {
      showApiError(e);
      if (programId) {
        refreshPublishConflicts();
      }
    } finally {
      publishRequestInFlight.current = false;
      setIsPublishing(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{isEdit ? 'Edit Program' : t('add_a_new_program')}</Text>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
          <CloseSvg />
        </Pressable>
      </View>

      {(step === 2 || step === 3) && (
        <Pressable style={styles.backToProgramsBtn} onPress={() => navigation.goBack()}>
          <BackSvg />
          <Text style={styles.backToProgramsTxt}>Back to Programs</Text>
        </Pressable>
      )}

      <Pressable onPress={() => setStepMenuVisible(true)} style={styles.stepperWrap}>
        <TournamentStepper
          current={step + 1}
          total={4}
          currentLabel={STEP_LABELS[step]}
          nextLabel={STEP_LABELS[step + 1]}
          readyLabel="Your Program is Ready!"
        />
      </Pressable>

      <ScrollView
        pointerEvents={isHydratingEdit ? 'none' : 'auto'}
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: normalize(76) + insets.bottom }]}>
        {step === 1 ? (
          <>
            <Text style={styles.stepHeading}>{t('scheduling') || 'Scheduling'}</Text>

            <View style={styles.scheduleTypeRow}>
              {SCHEDULE_TYPE_OPTIONS.map(opt => {
                // Mirrors the web wizard: Program Type (Basic Info) and Scheduling
                // type are the same Public/Private concept on two steps, kept in
                // sync — Recurring/Sessions are disabled while Program Type is
                // Public, and Public Program is disabled while it's Private.
                const isDisabled = programType === 'public' ? opt.value !== 'public' : opt.value === 'public';
                return (
                  <Pressable
                    key={opt.value}
                    disabled={isDisabled}
                    style={styles.scheduleTypeOption}
                    onPress={() => {
                      setScheduleType(opt.value);
                      setProgramType(opt.value === 'public' ? 'public' : 'private');
                    }}>
                    <View
                      style={[
                        styles.radioOuterSm,
                        scheduleType === opt.value && styles.radioOuterSmActive,
                        isDisabled && styles.radioOuterSmDisabled,
                      ]}>
                      {scheduleType === opt.value ? <View style={styles.radioInnerSm} /> : null}
                    </View>
                    <Text style={[styles.scheduleTypeLabel, isDisabled && styles.scheduleTypeLabelDisabled]}>
                      {opt.value === 'recurring' ? t('recurring') : opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.toggleHint}>
              {scheduleType === 'recurring'
                ? 'Auto-repeat programs daily, weekly, or monthly to create a consistent schedule for your members.'
                : scheduleType === 'sessions'
                ? 'Add multiple dates to one program so members can choose to attend individual slots or the full series.'
                : 'Set the start and end dates. Members can register anytime while the program is active.'}
            </Text>

            {scheduleType === 'sessions' && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: normalize(20) }]}>Sessions Format</Text>
                <View style={styles.scheduleTypeRow}>
                  {(
                    [
                      { value: 'multiDay', label: 'Multi-Day' },
                      { value: 'multiWeek', label: 'Multi-Week' },
                    ] as const
                  ).map(opt => (
                    <Pressable
                      key={opt.value}
                      style={styles.scheduleTypeOption}
                      onPress={() => setSessionsFormat(opt.value)}>
                      <View
                        style={[
                          styles.radioOuterSm,
                          sessionsFormat === opt.value && styles.radioOuterSmActive,
                        ]}>
                        {sessionsFormat === opt.value ? <View style={styles.radioInnerSm} /> : null}
                      </View>
                      <Text style={styles.scheduleTypeLabel}>{opt.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {scheduleType === 'recurring' && (
              <>
                <View style={[styles.section, { marginTop: normalize(20) }]}>
                  <DateField
                    value={startDate}
                    disabled={isUpdateRecurringMode}
                    onChange={v => {
                      setStartDate(v);
                      setFromTime('');
                      setToTime('');
                      setError('startDate', false);
                      if (untilDate && moment(untilDate).isBefore(v, 'day')) {
                        setUntilDate('');
                      }
                    }}
                    label={t('start_date') || 'Start Date'}
                    placeholder="mm/dd/yyyy"
                    labelInside
                    minDate={moment().format('YYYY-MM-DD')}
                    isInvalid={errors.startDate}
                    icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                    fieldStyle={styles.scheduleFieldBox}
                  />
                  {errors.startDate && (
                    <Text style={styles.errorText}>{t('start_date') || 'Please select a start date'}</Text>
                  )}
                </View>

                <View style={styles.section}>
                  <Text style={styles.registrationCutoffLabel}>Registration Cutoff</Text>
                  <View style={styles.row}>
                    <View style={styles.rowItem}>
                      <DateField
                        value={cutoffDate}
                        disabled={isUpdateRecurringMode}
                        onChange={setCutoffDate}
                        placeholder="mm/dd/yyyy"
                        maxDate={startDate || undefined}
                        icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                        fieldStyle={styles.scheduleFieldBox}
                      />
                    </View>
                    <View style={styles.rowItem}>
                      <TimeField
                        value={cutoffTime}
                        disabled={isUpdateRecurringMode}
                        onChange={setCutoffTime}
                        placeholder="--:-- AM"
                        icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />}
                        fieldStyle={styles.scheduleFieldBox}
                      />
                    </View>
                  </View>
                </View>

                {showRepeatControls && (
                  <>
                    <View style={styles.section}>
                      <DropdownComponent
                        labelInside
                        label="Repeat"
                        data={REPEAT_OPTIONS}
                        value={REPEAT_OPTIONS.find(o => o.value === repeatType)}
                        onValueChange={item => setRepeatType(item.value as RepeatType)}
                        disabled={false}
                      />
                    </View>

                    {repeatType !== 'none' && (
                      <View style={styles.section}>
                        <Pressable
                          style={styles.neverEndsRow}
                          onPress={() => {
                            setNeverEnds(v => !v);
                            if (!neverEnds) setUntilDate('');
                          }}>
                          <View style={[styles.checkboxSm, neverEnds && styles.checkboxSmActive]}>
                            {neverEnds ? <TickSvg width={normalize(10)} height={normalize(10)} color={myColors.white} /> : null}
                          </View>
                          <Text style={styles.neverEndsTxt}>Never ends</Text>
                        </Pressable>
                        {!neverEnds && (
                          <View style={{ marginTop: normalize(10) }}>
                            <DateField
                              value={untilDate}
                              onChange={setUntilDate}
                              label="Until"
                              placeholder="mm/dd/yyyy"
                              labelInside
                              minDate={startDate || moment().format('YYYY-MM-DD')}
                              icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />}
                              fieldStyle={styles.scheduleFieldBox}
                            />
                          </View>
                        )}
                      </View>
                    )}
                  </>
                )}

              </>
            )}

            {scheduleType !== 'public' && !!sport && (
              <>
                <View style={[styles.section, styles.courtsFieldWrap]}>
                  <Pressable style={styles.courtsFieldBox} onPress={() => setCourtsPanelOpen(o => !o)}>
                    <Text
                      style={[styles.courtsFieldValue, selectedCourtIds.length === 0 && styles.courtsFieldPlaceholder]}
                      numberOfLines={1}>
                      {courtsLabel}
                    </Text>
                    <ChevronDownSvg
                      width={normalize(16)}
                      height={normalize(16)}
                      color={myColors.primary}
                      style={courtsPanelOpen ? styles.chevronFlipped : undefined}
                    />
                  </Pressable>

                  {selectedCourtIds.length > 0 && (
                    <View style={styles.selectedCourtsRow}>
                      {courts
                        .filter(c => selectedCourtIds.includes(c.id))
                        .map(c => (
                          <View key={c.id} style={styles.selectedCourtChip}>
                            <FastImage
                              source={
                                c?.imageLinks?.files?.[0]?.link
                                  ? { uri: c.imageLinks.files[0].link }
                                  : require('../../../assets/images/court.jpeg')
                              }
                              style={styles.selectedCourtChipImage}
                            />
                            <Text style={styles.selectedCourtChipTxt} numberOfLines={1}>
                              {c.name}
                            </Text>
                            <Pressable
                              style={styles.selectedCourtChipRemove}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              onPress={() => toggleCourt(c.id)}>
                              <CrossSvg width={normalize(10)} height={normalize(10)} color={myColors.white} />
                            </Pressable>
                          </View>
                        ))}
                    </View>
                  )}

                  {courtsPanelOpen && (
                    <View style={styles.courtsPanel}>
                      <ScrollView nestedScrollEnabled style={{ maxHeight: normalize(240) }}>
                        {courts.map(c => (
                          <Pressable
                            key={c.id}
                            style={[styles.courtRow, selectedCourtIds.includes(c.id) && styles.courtRowActive]}
                            onPress={() => toggleCourt(c.id)}>
                            <FastImage
                              source={
                                c?.imageLinks?.files?.[0]?.link
                                  ? { uri: c.imageLinks.files[0].link }
                                  : require('../../../assets/images/court.jpeg')
                              }
                              style={styles.courtRowImage}
                            />
                            <Text style={styles.courtRowTxt} numberOfLines={1}>
                              {c.name}
                            </Text>
                          </Pressable>
                        ))}
                        {courts.length === 0 && (
                          <Text style={styles.courtRowTxt}>{t('no_courts_found') || 'No courts found'}</Text>
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>
                {errors.courts && (
                  <Text style={[styles.errorText, styles.section]}>
                    {t('no_courts_found') || 'Please select at least one court'}
                  </Text>
                )}
              </>
            )}

            {isRecurringSeriesEdit && scheduleType === 'recurring' && (
              <View style={styles.recurringEditScopeSection}>
                <View style={[styles.scheduleTypeRow, styles.recurringEditScopeRow]}>
                  {(
                    [
                      {value: 'thisOnly', label: 'This only'},
                      {value: 'updateRecurring', label: 'Update recurring'},
                      {value: 'rescheduleFromHere', label: 'Reschedule from here'},
                    ] as const
                  ).map(option => {
                    const selected = recurringEditScope === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{selected}}
                        style={styles.scheduleTypeOption}
                        onPress={() => setRecurringEditScope(option.value)}>
                        <View
                          style={[
                            styles.radioOuterSm,
                            selected && styles.radioOuterSmActive,
                          ]}>
                          {selected ? <View style={styles.radioInnerSm} /> : null}
                        </View>
                        <Text style={styles.scheduleTypeLabel}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {isRescheduleFromHereMode && (
                  <View style={styles.reschedulePreviewBox}>
                    {loadingRescheduleInfo ? (
                      <ActivityIndicator size="small" color={myColors.primary} />
                    ) : reschedulePreview ? (
                      <Text style={styles.reschedulePreviewText}>
                        {reschedulePreview.existing} existing program
                        {reschedulePreview.existing === 1 ? '' : 's'} from this date forward
                        {' → '}
                        <Text style={styles.reschedulePreviewStrong}>
                          {reschedulePreview.updated}
                        </Text>{' '}
                        updated with new date
                        {reschedulePreview.created > 0 ? (
                          <Text style={styles.reschedulePreviewCreated}>
                            {`, ${reschedulePreview.created} new will be created`}
                          </Text>
                        ) : null}
                        {reschedulePreview.canceled > 0 ? (
                          <Text style={styles.reschedulePreviewCanceled}>
                            {`, ${reschedulePreview.canceled} will be canceled`}
                          </Text>
                        ) : null}
                        .
                      </Text>
                    ) : (
                      <Text style={styles.reschedulePreviewText}>
                        Impact preview is unavailable. You can still reschedule this series.
                      </Text>
                    )}
                  </View>
                )}
              </View>
            )}

            {scheduleType === 'recurring' && selectedCourtIds.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('available_hours_on_selected_courts') ||
                    'Available hours on selected courts'}
                </Text>
                {loadingCourtHours ? (
                  <ActivityIndicator color={myColors.primary} />
                ) : (
                  <View style={styles.hoursGrid}>
                    {courtHours.map(h => {
                      const selected =
                        !!fromTime &&
                        !!toTime &&
                        timeToMinutes(h.from) >= timeToMinutes(fromTime) &&
                        slotEndMinutes(h.to) <= slotEndMinutes(toTime);
                      return (
                        <Pressable
                          key={h.time}
                          disabled={h.reserved}
                          onPress={() => handleHourSlotPress(h)}
                          style={[
                            styles.hourBox,
                            h.reserved && styles.hourBoxReserved,
                            selected && styles.hourBoxSelected,
                          ]}>
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.7}
                            style={[
                              styles.hourBoxTxt,
                              h.reserved && styles.hourBoxTxtReserved,
                              selected && styles.hourBoxTxtSelected,
                            ]}>
                            {h.time}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {courtHours.length === 0 && (
                      <Text style={styles.courtRowTxt}>
                        No available hours for this date
                      </Text>
                    )}
                  </View>
                )}
                {errors.timeSlot && (
                  <Text style={styles.errorText}>
                    {fromTime && toTime && !isEndAfterStart(fromTime, toTime)
                      ? 'End Time must be after Start Time'
                      : 'Please select a time slot'}
                  </Text>
                )}
              </View>
            )}

            {scheduleType === 'sessions' && sessionsFormat === 'multiDay' && (
              <View style={{ marginTop: normalize(20) }}>
                {sessions.filter(s => s.type === 'session').length > 0 && (
                  <View style={styles.section}>
                    {sessions
                      .filter(s => s.type === 'session')
                      .map(s => (
                        <View key={s.tempId} style={styles.sessionCard}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sessionCardTitle}>
                              {s.date} · {s.from}–{s.to}
                            </Text>
                            <Text style={styles.sessionCardSub}>
                              {s.classification ? `${s.classification} · ` : ''}
                              Capacity: {s.capacity || '-'} · ${s.cost || '0'}
                            </Text>
                          </View>
                          <Pressable style={styles.sessionActionBtn} hitSlop={8} onPress={() => editSession(s)}>
                            <EditSvg width={normalize(14)} height={normalize(14)} />
                          </Pressable>
                          <Pressable
                            style={[styles.sessionActionBtn, { marginLeft: normalize(6) }]}
                            hitSlop={8}
                            onPress={() => removeSession(s.tempId)}>
                            <TrashSvg width={normalize(14)} height={normalize(14)} />
                          </Pressable>
                        </View>
                      ))}
                  </View>
                )}

                {showSessionForm && (
                  <View style={[styles.sessionForm, styles.section]}>
                    <View style={styles.sessionFormFields}>
                      <View style={[styles.row, { marginBottom: normalize(10) }]}>
                        <View style={styles.rowItem}>
                          <DateField
                            value={sessionForm.date}
                            onChange={v => setSessionForm(f => ({ ...f, date: v }))}
                            label='Date'
                            labelInside
                            required
                            icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                            fieldStyle={styles.scheduleFieldBox}
                          />
                        </View>
                        <View style={styles.rowItem}>
                          <Input
                            value={sessionForm.capacity}
                            onChangeText={v => /^\d*$/.test(v) && setSessionForm(f => ({ ...f, capacity: v }))}
                            keyboardType="number-pad"
                            placeholder="Capacity *"
                          />
                        </View>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.rowItem}>
                          <DropdownComponent
                            labelInside
                            label="Classification"
                            required
                            placeHolder="Select"
                            data={CLASSIFICATION_OPTIONS}
                            value={CLASSIFICATION_OPTIONS.find(o => o.value === sessionForm.classification)}
                            onValueChange={item => setSessionForm(f => ({ ...f, classification: item.value }))}
                            disabled={false}
                          />
                        </View>
                        <View style={styles.rowItem}>
                          <Input
                            value={sessionForm.cost}
                            onChangeText={v => /^\d*\.?\d*$/.test(v) && setSessionForm(f => ({ ...f, cost: v }))}
                            keyboardType="decimal-pad"
                            placeholder="Price *"
                          />
                        </View>
                      </View>
                      {sessionForm.date && selectedCourtIds.length > 0 && (
                        <View style={styles.section}>
                          <Text style={styles.sectionTitle}>{t('available_hours_on_selected_courts') || 'Available hours on selected courts'}</Text>
                          {loadingCourtHours ? (
                            <ActivityIndicator color={myColors.primary} />
                          ) : (
                            <View style={styles.hoursGrid}>
                              {courtHours.map(h => {
                                const selected =
                                  !!sessionForm.from &&
                                  !!sessionForm.to &&
                                  timeToMinutes(h.from) >= timeToMinutes(sessionForm.from) &&
                                  slotEndMinutes(h.to) <= slotEndMinutes(sessionForm.to);
                                return (
                                  <Pressable
                                    key={h.time}
                                    disabled={h.reserved}
                                    onPress={() => handleSessionHourSlotPress(h)}
                                    style={[
                                      styles.hourBox,
                                      h.reserved && styles.hourBoxReserved,
                                      selected && styles.hourBoxSelected,
                                    ]}>
                                    <Text
                                      numberOfLines={1}
                                      adjustsFontSizeToFit
                                      minimumFontScale={0.7}
                                      style={[
                                        styles.hourBoxTxt,
                                        h.reserved && styles.hourBoxTxtReserved,
                                        selected && styles.hourBoxTxtSelected,
                                      ]}>
                                      {h.time}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                              {courtHours.length === 0 && (
                                <Text style={styles.courtRowTxt}>No available hours for this date</Text>
                              )}
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                    <View style={styles.sessionFormButtons}>
                      <Pressable
                        style={[
                          styles.sessionFormSaveBtn,
                          !isSessionFormComplete && styles.sessionFormSaveBtnDisabled,
                        ]}
                        disabled={!isSessionFormComplete}
                        onPress={submitSessionForm}>
                        <TickSvg width={normalize(14)} height={normalize(14)} color={myColors.white} />
                      </Pressable>
                      <Pressable style={styles.sessionFormCancelBtn} onPress={resetSessionForm}>
                        <CloseSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                      </Pressable>
                    </View>
                  </View>
                )}

                <Pressable
                  style={styles.addWaiverBtn}
                  onPress={() => {
                    setShowLunchForm(false);
                    setShowSessionForm(true);
                  }}>
                  <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                  <Text style={styles.addWaiverTxt}>
                    {sessions.filter(s => s.type === 'session').length > 0 ? 'Add another Session' : 'Add a Session'}
                  </Text>
                </Pressable>
                {errors.sessions && (
                  <Text style={styles.errorText}>
                    {hasInvalidSessionTime
                      ? 'End Time must be after Start Time'
                      : 'Please add at least one session'}
                  </Text>
                )}

                {sessions.filter(s => s.type === 'lunch').length > 0 && (
                  <View style={[styles.section, { marginTop: normalize(16) }]}>
                    {sessions
                      .filter(s => s.type === 'lunch')
                      .map(s => (
                        <View key={s.tempId} style={styles.sessionCard}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sessionCardTitle}>
                              {s.date} · {s.from}–{s.to}
                            </Text>
                            <Text style={styles.sessionCardSub}>${s.cost || '0'}</Text>
                          </View>
                          <Pressable style={styles.sessionActionBtn} hitSlop={8} onPress={() => editSession(s)}>
                            <EditSvg width={normalize(14)} height={normalize(14)} />
                          </Pressable>
                          <Pressable
                            style={[styles.sessionActionBtn, { marginLeft: normalize(6) }]}
                            hitSlop={8}
                            onPress={() => removeSession(s.tempId)}>
                            <TrashSvg width={normalize(14)} height={normalize(14)} />
                          </Pressable>
                        </View>
                      ))}
                  </View>
                )}

                {showLunchForm && (
                  <View style={[styles.sessionForm, styles.section, { marginTop: normalize(16) }]}>
                    <View style={styles.sessionFormFields}>
                      <View style={[styles.row, { marginBottom: normalize(10) }]}>
                        <View style={styles.rowItem}>
                          <DateField
                            value={lunchForm.date}
                            onChange={v => setLunchForm(f => ({ ...f, date: v }))}
                            label='Date'
                            labelInside
                            icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                            fieldStyle={styles.scheduleFieldBox}
                          />
                        </View>
                        <View style={styles.rowItem}>
                          <Input
                            value={lunchForm.cost}
                            onChangeText={v => /^\d*\.?\d*$/.test(v) && setLunchForm(f => ({ ...f, cost: v }))}
                            keyboardType="decimal-pad"
                            placeholder="Price"
                          />
                        </View>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.rowItem}>
                          <TimeField
                            value={lunchForm.from}
                            onChange={v => setLunchForm(f => ({ ...f, from: v, to: f.to && f.to <= v ? '' : f.to }))}
                            label={t('from') || 'From'}
                            labelInside
                            icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />}
                            fieldStyle={styles.scheduleFieldBox}
                          />
                        </View>
                        <View style={styles.rowItem}>
                          <TimeField
                            value={lunchForm.to}
                            onChange={v => setLunchForm(f => ({ ...f, to: v }))}
                            label={'To'}
                            labelInside
                            minTime={lunchForm.from || undefined}
                            icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />}
                            fieldStyle={styles.scheduleFieldBox}
                          />
                        </View>
                      </View>
                    </View>
                    <View style={styles.sessionFormButtons}>
                      <Pressable
                        style={[
                          styles.sessionFormSaveBtn,
                          !isLunchFormComplete && styles.sessionFormSaveBtnDisabled,
                        ]}
                        disabled={!isLunchFormComplete}
                        onPress={submitLunchForm}>
                        <TickSvg width={normalize(14)} height={normalize(14)} color={myColors.white} />
                      </Pressable>
                      <Pressable style={styles.sessionFormCancelBtn} onPress={resetLunchForm}>
                        <CloseSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                      </Pressable>
                    </View>
                  </View>
                )}

                <Pressable
                  style={[styles.addWaiverBtn, { marginTop: normalize(16) }]}
                  onPress={() => {
                    setShowSessionForm(false);
                    setShowLunchForm(true);
                  }}>
                  <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                  <Text style={styles.addWaiverTxt}>
                    {sessions.filter(s => s.type === 'lunch').length > 0 ? 'Add another Lunch Session' : 'Add a Lunch Session'}
                  </Text>
                </Pressable>

                <View style={[styles.toggleRow, { marginTop: normalize(20) }]}>
                  <View style={{ flex: 1, paddingRight: normalize(12) }}>
                    <Text style={styles.individualRegLabel}>Allow Individual Day Registration</Text>
                  </View>
                  <Toggle value={individualRegistration} onValueChange={setIndividualRegistration} />
                </View>
              </View>
            )}

            {scheduleType === 'sessions' && sessionsFormat === 'multiWeek' && (
              <View style={{ marginTop: normalize(20) }}>
                {weeks.map((w, idx) => {
                  const activeDates = getWeekActiveDates(w);
                  const complete = isWeekComplete(w);
                  const weekIssues =
                    !complete && (errors.weeks || attemptedWeekIds.includes(w.id))
                      ? getWeekIssues(w)
                      : [];
                  return (
                  <View key={w.id} style={styles.weekCard}>
                    <Pressable style={styles.weekCardHeader} onPress={() => toggleWeekExpanded(w.id)}>
                      <View style={styles.weekCardTopRow}>
                        <View style={[styles.weekBadge, !w.expanded && styles.weekBadgeCollapsed]}>
                          <Text style={[styles.weekBadgeTxt, !w.expanded && styles.weekBadgeTxtCollapsed]}>
                            {idx + 1}
                          </Text>
                        </View>
                        <Text style={[styles.weekCardTitle, { flex: 1 }]} numberOfLines={1}>
                          {w.name || `Week ${idx + 1}`}
                        </Text>
                        <Pressable
                          style={styles.weekIconBtn}
                          hitSlop={8}
                          onPress={() => duplicateWeek(w.id)}>
                          <CopyIcon width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                        </Pressable>
                        {w.expanded ? (
                          <Pressable
                            style={styles.weekSaveBtn}
                            hitSlop={8}
                            onPress={() =>
                              complete ? toggleWeekExpanded(w.id) : markWeekAttempted(w.id)
                            }>
                            <Text style={styles.weekSaveBtnTxt}>Save</Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            style={styles.weekIconBtn}
                            hitSlop={8}
                            onPress={() => toggleWeekExpanded(w.id)}>
                            <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                          </Pressable>
                        )}
                        <Pressable
                          style={[styles.weekIconBtn, styles.weekIconBtnDanger]}
                          hitSlop={8}
                          onPress={() => removeWeek(w.id)}>
                          <TrashSvg width={normalize(16)} height={normalize(16)} color={myColors.error} />
                        </Pressable>
                      </View>
                      <Text style={styles.weekCardSubtitle}>{weekDateRangeLabel(w)}</Text>
                    </Pressable>

                    {w.expanded && (
                      <View style={styles.weekCardBody}>
                        {weekIssues.length > 0 && (
                          <View style={styles.weekIssueBox}>
                            {weekIssues.map(issue => (
                              <Text key={issue} style={styles.weekIssueTxt}>
                                {'\u2022 '}
                                {issue}
                              </Text>
                            ))}
                          </View>
                        )}
                        <View style={{ marginBottom: normalize(10) }}>
                          <Input
                            value={w.name}
                            onChangeText={v => updateWeek(w.id, { name: v })}
                            placeholder="Week Name"
                          />
                        </View>
                        <View style={{ marginBottom: normalize(10) }}>
                          <Input
                            value={w.participantsPerSession}
                            onChangeText={v =>
                              /^\d*$/.test(v) && updateWeek(w.id, { participantsPerSession: v })
                            }
                            keyboardType="number-pad"
                            placeholder="Participant per Session"
                          />
                        </View>

                        <View style={[styles.row, { marginBottom: normalize(16) }]}>
                          <View style={styles.rowItem}>
                            <DateField
                              value={w.startDate}
                              onChange={v => {
                                updateWeek(w.id, { startDate: v });
                                if (w.endDate && moment(w.endDate).isBefore(v, 'day')) {
                                  updateWeek(w.id, { endDate: '' });
                                }
                              }}
                              label="Start Date"
                              placeholder="mm/dd/yyyy"
                              labelInside
                              minDate={moment().format('YYYY-MM-DD')}
                              icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                              fieldStyle={styles.scheduleFieldBox}
                            />
                          </View>
                          <View style={styles.rowItem}>
                            <DateField
                              value={w.endDate}
                              onChange={v => updateWeek(w.id, { endDate: v })}
                              label="End Date"
                              placeholder="mm/dd/yyyy"
                              labelInside
                              minDate={w.startDate || moment().format('YYYY-MM-DD')}
                              icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                              fieldStyle={styles.scheduleFieldBox}
                            />
                          </View>
                        </View>

                        <Text style={styles.sectionTitle}>Session Times & Pricing</Text>

                        <View style={{ marginTop: normalize(14) }}>
                          <Text style={styles.weekSlotLabel}>Morning</Text>
                          <View style={{ marginTop: normalize(8), gap: normalize(8) }}>
                            <TimeField
                              value={w.morning.from}
                              onChange={v =>
                                updateWeekSlot(w.id, 'morning', {
                                  from: v,
                                  to: w.morning.to && w.morning.to <= v ? '' : w.morning.to,
                                })
                              }
                              label="From"
                              labelInside
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <TimeField
                              value={w.morning.to}
                              onChange={v => updateWeekSlot(w.id, 'morning', { to: v })}
                              label="To"
                              labelInside
                              minTime={w.morning.from || undefined}
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <Input
                              value={w.morning.price}
                              onChangeText={v =>
                                /^\d*\.?\d*$/.test(v) && updateWeekSlot(w.id, 'morning', { price: v })
                              }
                              keyboardType="decimal-pad"
                              placeholder="Price"
                            />
                            <Checkbox
                              label="Lunch Included"
                              checked={w.morning.lunchIncluded}
                              onPress={() =>
                                updateWeekSlot(w.id, 'morning', { lunchIncluded: !w.morning.lunchIncluded })
                              }
                              style={styles.weekLunchCheck}
                            />
                          </View>
                        </View>

                        <View style={{ marginTop: normalize(16) }}>
                          <Text style={styles.weekSlotLabel}>Afternoon</Text>
                          <View style={{ marginTop: normalize(8), gap: normalize(8) }}>
                            <TimeField
                              value={w.afternoon.from}
                              onChange={v =>
                                updateWeekSlot(w.id, 'afternoon', {
                                  from: v,
                                  to: w.afternoon.to && w.afternoon.to <= v ? '' : w.afternoon.to,
                                })
                              }
                              label="From"
                              labelInside
                              minTime={w.morning.to || undefined}
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <TimeField
                              value={w.afternoon.to}
                              onChange={v => updateWeekSlot(w.id, 'afternoon', { to: v })}
                              label="To"
                              labelInside
                              minTime={w.afternoon.from || undefined}
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <Input
                              value={w.afternoon.price}
                              onChangeText={v =>
                                /^\d*\.?\d*$/.test(v) && updateWeekSlot(w.id, 'afternoon', { price: v })
                              }
                              keyboardType="decimal-pad"
                              placeholder="Price"
                            />
                            <Checkbox
                              label="Lunch Included"
                              checked={w.afternoon.lunchIncluded}
                              onPress={() =>
                                updateWeekSlot(w.id, 'afternoon', {
                                  lunchIncluded: !w.afternoon.lunchIncluded,
                                })
                              }
                              style={styles.weekLunchCheck}
                            />
                          </View>
                        </View>

                        <View style={{ marginTop: normalize(16) }}>
                          <Text style={styles.weekSlotLabel}>Full day</Text>
                          <View style={{ marginTop: normalize(8), gap: normalize(8) }}>
                            <TimeField
                              value={w.morning.from}
                              onChange={() => {}}
                              disabled
                              label="From"
                              labelInside
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <TimeField
                              value={w.afternoon.to}
                              onChange={() => {}}
                              disabled
                              label="To"
                              labelInside
                              icon={
                                <ChevronDownSvg
                                  width={normalize(16)}
                                  height={normalize(16)}
                                  color={myColors.primary}
                                />
                              }
                              fieldStyle={styles.scheduleFieldBox}
                            />
                            <Input
                              value={w.fullDayPrice}
                              onChangeText={v =>
                                /^\d*\.?\d*$/.test(v) && updateWeek(w.id, { fullDayPrice: v })
                              }
                              keyboardType="decimal-pad"
                              placeholder="Price"
                            />
                            <Checkbox
                              label="Lunch Included"
                              checked={w.fullDayLunchIncluded}
                              onPress={() =>
                                updateWeek(w.id, { fullDayLunchIncluded: !w.fullDayLunchIncluded })
                              }
                              style={styles.weekLunchCheck}
                            />
                          </View>
                        </View>

                        <Text style={[styles.sectionTitle, { marginTop: normalize(20) }]}>
                          Days This Week Runs
                        </Text>
                        <View style={styles.weekdayRow}>
                          {WEEKDAY_LETTERS.map((label, day) => {
                            const active = w.activeWeekdays.includes(day);
                            return (
                              <Pressable
                                key={day}
                                style={[styles.weekdayBtn, active && styles.weekdayBtnActive]}
                                onPress={() => toggleWeekday(w.id, day)}>
                                <Text style={[styles.weekdayTxt, active && styles.weekdayTxtActive]}>
                                  {label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        {activeDates.length > 0 && (
                          <View style={{ marginTop: normalize(20) }}>
                            <Text style={styles.sectionTitle}>Assign Sessions</Text>
                            {activeDates.map(date => {
                              const assignedKey = w.dayAssignments[date];
                              const assignedPrice =
                                assignedKey === 'morning'
                                  ? w.morning.price
                                  : assignedKey === 'afternoon'
                                  ? w.afternoon.price
                                  : assignedKey === 'fullDay'
                                  ? w.fullDayPrice
                                  : '';
                              return (
                              <View key={date} style={styles.dayAssignRow}>
                                <View style={styles.dayAssignDateRow}>
                                  <Text style={styles.dayAssignDate}>{moment(date).format('ddd • MMM D')}</Text>
                                  {assignedPrice ? (
                                    <Text style={styles.dayAssignPrice}>${assignedPrice}</Text>
                                  ) : null}
                                </View>
                                <View style={styles.dayAssignBtnGroup}>
                                  {(
                                    [
                                      { key: 'morning', label: 'Morning' },
                                      { key: 'afternoon', label: 'Afternoon' },
                                      { key: 'fullDay', label: 'Full day' },
                                    ] as const
                                  ).map(opt => {
                                    const active = w.dayAssignments[date] === opt.key;
                                    return (
                                      <Pressable
                                        key={opt.key}
                                        style={[styles.dayAssignBtn, active && styles.dayAssignBtnActive]}
                                        onPress={() => updateDayAssignment(w.id, date, opt.key)}>
                                        <Text
                                          style={[
                                            styles.dayAssignBtnTxt,
                                            active && styles.dayAssignBtnTxtActive,
                                          ]}>
                                          {opt.label}
                                        </Text>
                                      </Pressable>
                                    );
                                  })}
                                </View>
                              </View>
                              );
                            })}
                          </View>
                        )}

                        <View style={styles.weekSectionDivider} />
                      </View>
                    )}
                  </View>
                  );
                })}

                <Pressable
                  style={[styles.addWaiverBtn, styles.addWeekBtn, weeks.length > 0 && { marginTop: normalize(4) }]}
                  onPress={addWeek}>
                  <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                  <Text style={styles.addWaiverTxt}>
                    {weeks.length > 0 ? 'Add another Week' : 'Add a Week'}
                  </Text>
                </Pressable>
                {errors.weeks && (
                  <Text style={[styles.errorText, { marginTop: normalize(8) }]}>
                    {hasInvalidWeekTime
                      ? 'End Time must be after Start Time'
                      : weeks.length === 0
                      ? 'Please add at least one week'
                      : 'Finish and save every week before continuing'}
                  </Text>
                )}

                <Text style={[styles.sectionTitle, { marginTop: normalize(24) }]}>
                  Registration Settings
                </Text>
                <View style={styles.weekToggleGroup}>
                  <View style={[styles.toggleRow, styles.weekToggleRow]}>
                    <View style={{ flex: 1, paddingRight: normalize(12) }}>
                      <Text style={styles.individualRegLabel}>Allow Individual Day Registration</Text>
                    </View>
                    <Toggle value={individualRegistration} onValueChange={setIndividualRegistration} />
                  </View>
                  <View style={[styles.toggleRow, styles.weekToggleRow]}>
                    <View style={{ flex: 1, paddingRight: normalize(12) }}>
                      <Text style={styles.individualRegLabel}>Allow Individual Week Registration</Text>
                    </View>
                    <Toggle value={individualWeekRegistration} onValueChange={setIndividualWeekRegistration} />
                  </View>
                  <View style={[styles.toggleRow, styles.weekToggleRow, styles.weekToggleRowLast]}>
                    <View style={{ flex: 1, paddingRight: normalize(12) }}>
                      <Text style={styles.individualRegLabel}>Allow Partial-Day Registration</Text>
                    </View>
                    <Toggle value={partialDayRegistration} onValueChange={setPartialDayRegistration} />
                  </View>
                </View>
              </View>
            )}

            {scheduleType === 'public' && (
              <>
                <View style={[styles.section, { marginTop: normalize(20) }]}>
                  <DateField
                    value={publicStartDate}
                    onChange={v => {
                      setPublicStartDate(v);
                      setError('publicStartDate', false);
                      if (publicEndDate && moment(publicEndDate).isBefore(v, 'day')) {
                        setPublicEndDate('');
                      }
                    }}
                    label={t('start_date') || 'Start Date'}
                    placeholder="mm/dd/yyyy"
                    labelInside
                    minDate={moment().format('YYYY-MM-DD')}
                    maxDate={publicEndDate || undefined}
                    isInvalid={errors.publicStartDate}
                    icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                    fieldStyle={styles.scheduleFieldBox}
                  />
                  {errors.publicStartDate && (
                    <Text style={styles.errorText}>{t('start_date') || 'Please select a start date'}</Text>
                  )}
                </View>
                <View style={styles.section}>
                  <DateField
                    value={publicEndDate}
                    onChange={v => {
                      setPublicEndDate(v);
                      setError('publicEndDate', false);
                    }}
                    label="End Date"
                    placeholder="mm/dd/yyyy"
                    labelInside
                    minDate={publicStartDate || moment().format('YYYY-MM-DD')}
                    isInvalid={errors.publicEndDate}
                    icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} color={myColors.neutral60} />}
                    fieldStyle={styles.scheduleFieldBox}
                  />
                  {errors.publicEndDate && (
                    <Text style={styles.errorText}>
                      {publicStartDate &&
                      publicEndDate &&
                      moment(publicStartDate, 'YYYY-MM-DD', true).isAfter(
                        moment(publicEndDate, 'YYYY-MM-DD', true),
                        'day',
                      )
                        ? 'Start Date cannot be after End Date'
                        : 'End Date is required'}
                    </Text>
                  )}
                </View>
              </>
            )}
          </>
        ) : step === 2 ? (
          <>
            {isPublicEnrollment && (
              <View style={{ marginTop: normalize(16) }}>
                <Text style={styles.publicLinkTitle}>Enrollment Link</Text>
                <Text style={styles.publicLinkHint}>
                  Share this link so people can enroll and sign the waiver.
                </Text>
                <View style={styles.publicLinkBox}>
                  <View style={styles.publicLinkBoxLeft}>
                    <LinkIconSvg width={normalize(20)} height={normalize(20)} color={myColors.neutral30} />
                    <Text style={styles.publicLinkTxt} numberOfLines={1}>
                      {publicEnrollLink || '—'}
                    </Text>
                  </View>
                  <Pressable onPress={copyEnrollLink} hitSlop={8}>
                    <CopyIcon
                      width={normalize(20)}
                      height={normalize(20)}
                      color={programStatus === '1' ? myColors.primary : myColors.neutral80}
                    />
                  </Pressable>
                </View>
                <Pressable style={styles.previewLinkBtn} onPress={previewEnrollPage}>
                  <EyeOnSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                  <Text style={styles.previewLinkBtnTxt}>Preview Enrollment Page</Text>
                </Pressable>

                <View style={styles.genderBalanceSection}>
                  <Text style={styles.genderBalanceTitle}>Gender Balance:</Text>
                  {(
                    [
                      { value: 'equal', label: 'Equal gender count' },
                      { value: 'any', label: 'Any gender mix' },
                    ] as const
                  ).map(opt => (
                    <Pressable
                      key={opt.value}
                      style={styles.genderBalanceOption}
                      onPress={() => setGenderBalance(opt.value)}>
                      <View
                        style={[
                          styles.radioOuter,
                          styles.genderRadioOuter,
                          genderBalance === opt.value && styles.radioOuterActive,
                        ]}>
                        {genderBalance === opt.value ? <View style={styles.radioInner} /> : null}
                      </View>
                      <Text style={styles.genderBalanceOptionTxt}>{opt.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <Text style={[styles.stepHeading, { marginTop: normalize(20), marginBottom: 0 }]}>Players</Text>
            <View style={{ marginTop: normalize(20) }}>
              {scheduleType === 'sessions' ? (
                <>
                  {sessionCapacityDropdownData.length > 0 && (
                    <View style={{ marginBottom: normalize(12) }}>
                      <DropdownComponent
                        labelInside
                        label="Session"
                        data={sessionCapacityDropdownData}
                        value={sessionCapacityDropdownData.find(d => d.value === selectedSessionKey)}
                        onValueChange={dItem => setSelectedSessionKey(dItem.value)}
                        disabled={false}
                      />
                    </View>
                  )}
                  <Input
                    value={selectedSessionRow?.capacity ?? ''}
                    onChangeText={v => /^\d*$/.test(v) && updateSelectedSessionCapacity(v.replace(/^0+(?=\d)/, ''))}
                    keyboardType="number-pad"
                    placeholder="Number Of Participants"
                  />
                  <Text style={styles.fieldHint}>Leave blank for unlimited participants.</Text>
                </>
              ) : (
                <>
                  <Input
                    value={programCapacity}
                    onChangeText={v => {
                      if (/^\d*$/.test(v)) setProgramCapacity(v.replace(/^0+(?=\d)/, ''));
                      setError('programCapacity', false);
                    }}
                    onBlur={saveProgramCapacity}
                    keyboardType="number-pad"
                    placeholder="Number Of Participants"
                    errTxt={errors.programCapacity ? t('error_occurred') || 'Please enter number of participants' : undefined}
                  />
                  <Text style={styles.fieldHint}>Leave blank for unlimited participants.</Text>
                </>
              )}
            </View>
            <View style={{ marginTop: normalize(12) }}>
              {isPublicEnrollment && genderBalance === 'equal' ? (
                <View style={{ gap: normalize(10) }}>
                  {(
                    [
                      { code: 'F', label: 'Female' },
                      { code: 'M', label: 'Male' },
                    ] as const
                  ).map(g => (
                    <Pressable
                      key={g.code}
                      style={styles.participantsBox}
                      disabled={!programId}
                      onPress={async () => {
                        await saveProgramCapacity();
                        const newCapacity = programCapacity ? parseInt(programCapacity, 10) : activeId?.capacity;
                        navigation.navigate('ManageLeaguePlayers', {
                          eventId: programId,
                          capacity: newCapacity,
                          eventType: 'program',
                          onDone: () => {
                            loadProgramParticipants();
                            loadWaiverStatus();
                          },
                        });
                      }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                        <View style={styles.genderCountBadge}>
                          <Text style={styles.genderCountBadgeTxt}>
                            {participantGenderCounts[g.code] ?? 0}
                          </Text>
                        </View>
                        <View style={styles.genderPill}>
                          <Text style={styles.genderPillTxt}>{g.label}</Text>
                        </View>
                        <Text style={styles.participantsBoxTxt}>Players:</Text>
                      </View>
                      <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Pressable
                  style={styles.participantsBox}
                  disabled={!programId}
                  onPress={async () => {
                    await saveProgramCapacity();
                    const newCapacity = programCapacity ? parseInt(programCapacity, 10) : activeId?.capacity;
                    navigation.navigate('ManageLeaguePlayers', {
                      eventId: programId,
                      capacity: newCapacity,
                      eventType: 'program',
                      onDone: () => {
                        loadProgramParticipants();
                        loadWaiverStatus();
                      },
                    });
                  }}>
                  <Text style={styles.participantsBoxTxt}>Add Players:</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(10) }}>
                    {programParticipants.length > 0 ? (
                      <View style={{ flexDirection: 'row' }}>
                        {programParticipants.slice(0, 3).map((p, i) =>
                          p.profileImage ? (
                            <FastImage
                              key={p.userId}
                              source={{ uri: p.profileImage }}
                              style={[
                                styles.participantAvatar,
                                i > 0 && { marginLeft: -normalize(8) },
                              ]}
                            />
                          ) : (
                            <View
                              key={p.userId}
                              style={[
                                styles.participantAvatar,
                                i > 0 && { marginLeft: -normalize(8) },
                              ]}>
                              <Text style={styles.participantAvatarTxt}>
                                {getInitials(p.name) || '?'}
                              </Text>
                            </View>
                          ),
                        )}
                      </View>
                    ) : null}
                    <EditSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                  </View>
                </Pressable>
              )}
            </View>

            <View style={styles.participantsTabRow}>
              <Pressable
                style={[styles.participantsTab, participantsTab === 'all' && styles.participantsTabActive]}
                onPress={() => setParticipantsTab('all')}>
                <Text
                  style={[
                    styles.participantsTabTxt,
                    participantsTab === 'all' && styles.participantsTabTxtActive,
                  ]}>
                  All
                </Text>
                <View
                  style={[
                    styles.participantsTabBadge,
                    participantsTab === 'all' && styles.participantsTabBadgeActive,
                  ]}>
                  <Text style={styles.participantsTabBadgeTxt}>{programParticipants.length}</Text>
                </View>
              </Pressable>
              <Pressable
                style={[styles.participantsTab, participantsTab === 'missing' && styles.participantsTabActive]}
                onPress={() => setParticipantsTab('missing')}>
                <Text
                  style={[
                    styles.participantsTabTxt,
                    participantsTab === 'missing' && styles.participantsTabTxtActive,
                  ]}>
                  Missing Waiver
                </Text>
                <View
                  style={[
                    styles.participantsTabBadge,
                    participantsTab === 'missing' && styles.participantsTabBadgeActive,
                  ]}>
                  <Text style={styles.participantsTabBadgeTxt}>{missingWaiverCount}</Text>
                </View>
              </Pressable>
              {isPublicEnrollment && (
                <Pressable
                  style={[styles.participantsTab, participantsTab === 'unmatched' && styles.participantsTabActive]}
                  onPress={() => setParticipantsTab('unmatched')}>
                  <Text
                    style={[
                      styles.participantsTabTxt,
                      participantsTab === 'unmatched' && styles.participantsTabTxtActive,
                    ]}>
                    Unmatched Signer
                  </Text>
                  <View
                    style={[
                      styles.participantsTabBadge,
                      participantsTab === 'unmatched' && styles.participantsTabBadgeActive,
                    ]}>
                    <Text style={styles.participantsTabBadgeTxt}>{unmatchedSigners.length}</Text>
                  </View>
                </Pressable>
              )}
            </View>

            <View style={styles.participantsSearchRow}>
              <View style={styles.participantsSearchBox}>
                <SearchSvg width={normalize(16)} height={normalize(16)} />
                <TextInput
                  value={participantSearch}
                  onChangeText={setParticipantSearch}
                  placeholder="Search"
                  placeholderTextColor={myColors.neutral30}
                  style={styles.participantsSearchInput}
                />
              </View>
              <Pressable
                style={styles.participantsMenuBtn}
                onPress={() => setParticipantsMenuVisible(true)}>
                <MoreSvg
                  width={normalize(20)}
                  height={normalize(20)}
                  color={myColors.neutral30}
                  style={{ transform: [{ rotate: '90deg' }] }}
                />
              </Pressable>
            </View>

            {participantsTab !== 'unmatched' && (
              <Pressable style={styles.selectAllRow} onPress={toggleSelectAllVisible}>
                <Checkbox
                  label=""
                  checked={allVisibleParticipantsSelected}
                  onPress={toggleSelectAllVisible}
                  style={styles.selectAllCheckbox}
                />
                <Text style={styles.selectAllTxt}>
                  Select All ·{' '}
                  <Text style={styles.selectAllCount}>
                    {visibleParticipantIds.length} Participants
                  </Text>
                </Text>
              </Pressable>
            )}

            <View style={styles.participantsCardList}>
              {isLoadingParticipants ? (
                <View style={styles.participantsLoadingRow}>
                  <ActivityIndicator color={myColors.primary} />
                </View>
              ) : participantsTab === 'unmatched' ? (
                visibleUnmatchedSigners.length === 0 ? (
                  <View style={styles.participantsEmptyRow}>
                    <Text style={styles.participantsEmptyTxt}>No unmatched signers.</Text>
                  </View>
                ) : (
                  visibleUnmatchedSigners.map(u => (
                    <View key={u.id} style={styles.participantCard}>
                      <View style={styles.participantCardHeader}>
                        <View style={styles.participantCardHeaderLeft}>
                          <View style={styles.participantCardAvatar}>
                            <Text style={styles.participantAvatarTxt}>{getInitials(u.name) || '?'}</Text>
                          </View>
                          <Text style={styles.participantCardName} numberOfLines={1}>
                            {u.name}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.participantCardBody}>
                        <View style={styles.participantCardRow}>
                          <Text style={styles.participantCardLabel}>Email:</Text>
                          <Text style={styles.participantCardValue} numberOfLines={1}>
                            {u.email ?? '-'}
                          </Text>
                        </View>
                        <View style={styles.participantCardRow}>
                          <Text style={styles.participantCardLabel}>Registered:</Text>
                          <StatusCheckBadge checked={false} />
                        </View>
                        <View style={styles.participantCardRow}>
                          <Text style={styles.participantCardLabel}>Waiver Status:</Text>
                          <View style={[styles.waiverPill, styles.waiverPillSigned]}>
                            <TickSvg width={normalize(10)} height={normalize(10)} color={myColors.success40} />
                            <Text style={styles.waiverPillTxt}>Signed Waiver</Text>
                          </View>
                        </View>
                        <View style={styles.participantCardRow}>
                          <Text style={styles.participantCardLabel}>Signed By:</Text>
                          <Text style={styles.participantCardValue}>-</Text>
                        </View>
                        <View style={styles.participantCardRow}>
                          <Text style={styles.participantCardLabel}>Match:</Text>
                          <StatusCheckBadge checked={false} />
                        </View>
                      </View>
                    </View>
                  ))
                )
              ) : visibleProgramParticipants.length === 0 ? (
                <View style={styles.participantsEmptyRow}>
                  <Text style={styles.participantsEmptyTxt}>
                    {participantsTab === 'missing' ? 'No missing waivers.' : 'No participants yet.'}
                  </Text>
                </View>
              ) : (
                visibleProgramParticipants.map(p => {
                  const signed = isWaiverSigned(p);
                  return (
                    <ParticipantCard
                      key={p.userId}
                      participant={p}
                      hasProgramWaiver={hasProgramWaiver}
                      signed={signed}
                      signerInfo={getSignerInfo(p)}
                      selected={selectedParticipantIds.has(p.userId)}
                      onToggleSelect={toggleParticipantSelect}
                      onAction={openParticipantActions}
                    />
                  );
                })
              )}
            </View>
          </>
        ) : step === 3 ? (
          <>
            {scheduleType === 'public' && (
            <View style={[styles.section, { marginTop: normalize(20) }]}>
              <Input
                value={priceTiers[0]?.price ?? ''}
                onChangeText={updatePublicPrice}
                keyboardType="decimal-pad"
                placeholder="Price (USD)"
              />
            </View>
            )}

            {scheduleType === 'recurring' && (
            <View style={[styles.section, { marginTop: normalize(20) }]}>
              <Text style={styles.sectionTitle}>Pricing</Text>

              {priceTiers.map(tier => (
                <View key={tier.id} style={[styles.section, { marginTop: normalize(14) }]}>
                  <View style={{ marginBottom: normalize(10) }}>
                    <Input
                      value={tier.price}
                      onChangeText={v => updatePriceTier(tier.id, { price: v })}
                      keyboardType="decimal-pad"
                      placeholder="Price (USD)"
                    />
                  </View>
                  <View style={[styles.row, { marginBottom: normalize(10) }]}>
                    <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                      <Text style={styles.waiverRuleLabel}>From</Text>
                      <View style={{ flex: 1 }}>
                        <Input
                          value={tier.from}
                          onChangeText={v => updatePriceTier(tier.id, { from: v })}
                          keyboardType="number-pad"
                          placeholder="From"
                        />
                      </View>
                    </View>
                    <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                      <Text style={styles.waiverRuleLabel}>To</Text>
                      <View style={{ flex: 1 }}>
                        <Input
                          value={tier.to}
                          onChangeText={v => updatePriceTier(tier.id, { to: v })}
                          keyboardType="number-pad"
                          placeholder="To"
                        />
                      </View>
                    </View>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}>
                    <Text style={styles.waiverRuleLabel}>Participants</Text>
                    <Pressable
                      style={styles.waiverActionBtn}
                      hitSlop={8}
                      onPress={() => removePriceTier(tier.id)}>
                      <TrashSvg width={normalize(16)} height={normalize(16)} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <Pressable
                style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                onPress={addPriceTier}>
                <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                <Text style={styles.addWaiverTxt}>Add a price tier</Text>
              </Pressable>
            </View>
            )}

            {scheduleType === 'sessions' ? (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Pricing</Text>

                  <View style={styles.timeBasedRow}>
                    <Text style={styles.waiverRuleLabel}>Number of Sessions:</Text>
                    <View style={styles.infoIconBox}>
                      <ToastInfoSvg width={normalize(14)} height={normalize(14)} />
                    </View>
                  </View>

                  {sessionCountDiscounts.map(d => (
                    <View key={d.id} style={[styles.section, { marginTop: normalize(14) }]}>
                      <View style={[styles.row, { marginBottom: normalize(10) }]}>
                        <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                          <Text style={styles.waiverRuleLabel}>From</Text>
                          <View style={{ flex: 1 }}>
                            <Input
                              value={d.from}
                              onChangeText={v => updateSessionCountDiscount(d.id, { from: v })}
                              keyboardType="number-pad"
                              placeholder="Number of Sessions"
                            />
                          </View>
                        </View>
                        <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                          <Text style={styles.waiverRuleLabel}>To</Text>
                          <View style={{ flex: 1 }}>
                            <Input
                              value={d.to}
                              onChangeText={v => updateSessionCountDiscount(d.id, { to: v })}
                              keyboardType="number-pad"
                              placeholder="Number of Sessions"
                            />
                          </View>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                        <View style={{ flex: 1 }}>
                          <Input
                            value={d.discount}
                            onChangeText={v => updateSessionCountDiscount(d.id, { discount: v })}
                            keyboardType="decimal-pad"
                            placeholder="Discount %"
                          />
                        </View>
                        <Pressable
                          style={styles.waiverActionBtn}
                          hitSlop={8}
                          onPress={() => removeSessionCountDiscount(d.id)}>
                          <TrashSvg width={normalize(16)} height={normalize(16)} />
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <Pressable
                    style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                    onPress={addSessionCountDiscount}>
                    <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                    <Text style={styles.addWaiverTxt}>
                      {sessionCountDiscounts.length > 0 ? 'Add another Discount' : 'Add a Discount'}
                    </Text>
                  </Pressable>
                </View>

                {sessionsFormat === 'multiWeek' && (
                  <View style={styles.section}>
                    <View style={styles.timeBasedRow}>
                      <Text style={styles.waiverRuleLabel}>Number of Weeks:</Text>
                      <View style={styles.infoIconBox}>
                        <ToastInfoSvg width={normalize(14)} height={normalize(14)} />
                      </View>
                    </View>

                    {weekCountDiscounts.map(d => (
                      <View key={d.id} style={[styles.section, { marginTop: normalize(14) }]}>
                        <View style={[styles.row, { marginBottom: normalize(10) }]}>
                          <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                            <Text style={styles.waiverRuleLabel}>From</Text>
                            <View style={{ flex: 1 }}>
                              <Input
                                value={d.from}
                                onChangeText={v => updateWeekCountDiscount(d.id, { from: v })}
                                keyboardType="number-pad"
                                placeholder="Weeks"
                              />
                            </View>
                          </View>
                          <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                            <Text style={styles.waiverRuleLabel}>To</Text>
                            <View style={{ flex: 1 }}>
                              <Input
                                value={d.to}
                                onChangeText={v => updateWeekCountDiscount(d.id, { to: v })}
                                keyboardType="number-pad"
                                placeholder="Weeks"
                              />
                            </View>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                          <View style={{ flex: 1 }}>
                            <Input
                              value={d.discount}
                              onChangeText={v => updateWeekCountDiscount(d.id, { discount: v })}
                              keyboardType="decimal-pad"
                              placeholder="Discount %"
                            />
                          </View>
                          <Pressable
                            style={styles.waiverActionBtn}
                            hitSlop={8}
                            onPress={() => removeWeekCountDiscount(d.id)}>
                            <TrashSvg width={normalize(16)} height={normalize(16)} />
                          </Pressable>
                        </View>
                      </View>
                    ))}

                    <Pressable
                      style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                      onPress={addWeekCountDiscount}>
                      <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                      <Text style={styles.addWaiverTxt}>
                        {weekCountDiscounts.length > 0 ? 'Add another Discount' : 'Add a Discount'}
                      </Text>
                    </Pressable>
                  </View>
                )}

                <View style={styles.section}>
                  <View style={styles.timeBasedRow}>
                    <Text style={styles.waiverRuleLabel}>Time Based:</Text>
                    <Pressable style={styles.infoIconBox} onPress={() => setInfoTooltip(TIME_BASED_INFO)}>
                      <ToastInfoSvg width={normalize(14)} height={normalize(14)} />
                    </Pressable>
                  </View>

                  {discounts.map(d => (
                    <View key={d.id} style={[styles.section, { marginTop: normalize(14) }]}>
                      <View style={[styles.row, { marginBottom: normalize(10) }]}>
                        <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                          <Text style={styles.waiverRuleLabel}>From</Text>
                          <View style={{ flex: 1 }}>
                            <Input
                              value={d.from}
                              onChangeText={v => updateDiscount(d.id, { from: v })}
                              keyboardType="number-pad"
                              placeholder="Days In Advance"
                            />
                          </View>
                        </View>
                        <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                          <Text style={styles.waiverRuleLabel}>To</Text>
                          <View style={{ flex: 1 }}>
                            <Input
                              value={d.to}
                              onChangeText={v => updateDiscount(d.id, { to: v })}
                              keyboardType="number-pad"
                              placeholder="Days In Advance"
                            />
                          </View>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                        <View style={{ flex: 1 }}>
                          <Input
                            value={d.discount}
                            onChangeText={v => updateDiscount(d.id, { discount: v })}
                            keyboardType="decimal-pad"
                            placeholder="Discount %"
                          />
                        </View>
                        <Pressable
                          style={styles.waiverActionBtn}
                          hitSlop={8}
                          onPress={() => removeDiscount(d.id)}>
                          <TrashSvg width={normalize(16)} height={normalize(16)} />
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <Pressable
                    style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                    onPress={addDiscount}>
                    <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                    <Text style={styles.addWaiverTxt}>
                      {discounts.length > 0 ? 'Add another Discount' : 'Add a Discount'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.section}>
                  <View style={styles.timeBasedRow}>
                    <Text style={styles.waiverRuleLabel}>Collective:</Text>
                    <View style={styles.infoIconBox}>
                      <ToastInfoSvg width={normalize(14)} height={normalize(14)} />
                    </View>
                  </View>

                  {collectiveDiscounts.map(d => (
                    <View key={d.id} style={[styles.section, { marginTop: normalize(14) }]}>
                      <View style={{ marginBottom: normalize(10) }}>
                        <DropdownComponent
                          label="Classification"
                          placeHolder="Select"
                          data={CLASSIFICATION_OPTIONS}
                          value={CLASSIFICATION_OPTIONS.find(o => o.value === d.classification)}
                          onValueChange={item => updateCollectiveDiscount(d.id, { classification: item.value })}
                          disabled={false}
                        />
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: normalize(8) }}>
                        <View style={{ flex: 1 }}>
                          <Input
                            value={d.discount}
                            onChangeText={v => updateCollectiveDiscount(d.id, { discount: v })}
                            keyboardType="decimal-pad"
                            placeholder="Discount %"
                          />
                        </View>
                        <Pressable
                          style={styles.waiverActionBtn}
                          hitSlop={8}
                          onPress={() => removeCollectiveDiscount(d.id)}>
                          <TrashSvg width={normalize(16)} height={normalize(16)} />
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <Pressable
                    style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                    onPress={addCollectiveDiscount}>
                    <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                    <Text style={styles.addWaiverTxt}>
                      {collectiveDiscounts.length > 0 ? 'Add another Discount' : 'Add a Discount'}
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Discounts</Text>

              <View style={styles.timeBasedRow}>
                <Text style={styles.waiverRuleLabel}>Time Based:</Text>
                <Pressable style={styles.infoIconBox} onPress={() => setInfoTooltip(TIME_BASED_INFO)}>
                  <ToastInfoSvg width={normalize(14)} height={normalize(14)} />
                </Pressable>
              </View>

              {discounts.map(d => (
                <View key={d.id} style={[styles.section, { marginTop: normalize(14) }]}>
                  <View style={[styles.row, { alignItems: 'center', marginBottom: normalize(10) }]}>
                    <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                      <Text style={styles.waiverRuleLabel}>From</Text>
                      <View style={{ flex: 1 }}>
                        <Input
                          value={d.from}
                          onChangeText={v => updateDiscount(d.id, { from: v })}
                          keyboardType="number-pad"
                          placeholder="Days In Advance"
                        />
                      </View>
                    </View>
                    <Pressable
                      style={styles.waiverActionBtn}
                      hitSlop={8}
                      onPress={() => removeDiscount(d.id)}>
                      <TrashSvg width={normalize(16)} height={normalize(16)} />
                    </Pressable>
                  </View>
                  <View style={[styles.row, styles.rowItem, { alignItems: 'center', marginBottom: normalize(10) }]}>
                    <Text style={styles.waiverRuleLabel}>To</Text>
                    <View style={{ flex: 1 }}>
                      <Input
                        value={d.to}
                        onChangeText={v => updateDiscount(d.id, { to: v })}
                        keyboardType="number-pad"
                        placeholder="Days In Advance"
                      />
                    </View>
                  </View>
                  <View style={[styles.row, styles.rowItem, { alignItems: 'center' }]}>
                    <Text style={styles.waiverRuleLabel}>%</Text>
                    <View style={{ flex: 1 }}>
                      <Input
                        value={d.discount}
                        onChangeText={v => updateDiscount(d.id, { discount: v })}
                        keyboardType="decimal-pad"
                        placeholder="Discount %"
                      />
                    </View>
                  </View>
                </View>
              ))}

              <Pressable
                style={[styles.addWaiverBtn, { marginTop: normalize(14) }]}
                onPress={addDiscount}>
                <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
                <Text style={styles.addWaiverTxt}>
                  {discounts.length > 0 ? 'Add another Discount' : 'Add a Discount'}
                </Text>
              </Pressable>
            </View>
            )}
          </>
        ) : (
          <>
        <NeedsReviewBanner needsReview={needsReview} />
        <PublishConflictsBanner conflicts={seriesPublishConflicts} />
        {/* Program name */}
        <View style={[styles.section, styles.basicInfoGap]}>
          <Input
            value={name}
            onChangeText={v => {
              setName(v);
              setError('name', false);
            }}
            placeholder={t('program_name')}
            maxLength={PROGRAM_NAME_MAX_LENGTH}
            errTxt={errors.name ? t('program_name') || 'Program name is required' : undefined}
            containerStyle={styles.programNameInput}
          />
        </View>

        {/* Program type */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('program_type')}</Text>

          <Pressable
            disabled={isPublishedEdit}
            accessibilityState={{disabled: isPublishedEdit}}
            style={[
              styles.radioCard,
              programType === 'private' && styles.radioCardActive,
              isPublishedEdit && styles.programTypeLocked,
            ]}
            onPress={() => {
              setProgramType('private');
              setScheduleType(s => (s === 'public' ? 'recurring' : s));
            }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.radioTitle}>{t('private')}</Text>
              <Text style={styles.radioDesc}>{t('private_program_desc')}</Text>
            </View>
            <View style={[styles.radioOuter, programType === 'private' && styles.radioOuterActive]}>
              {programType === 'private' ? <View style={styles.radioInner} /> : null}
            </View>
          </Pressable>

          <Pressable
            disabled={isPublishedEdit}
            accessibilityState={{disabled: isPublishedEdit}}
            style={[
              styles.radioCard,
              programType === 'public' && styles.radioCardActive,
              isPublishedEdit && styles.programTypeLocked,
            ]}
            onPress={() => {
              setProgramType('public');
              setScheduleType('public');
            }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.radioTitle}>{t('public')}</Text>
              <Text style={styles.radioDesc}>{t('public_program_desc')}</Text>
            </View>
            <View style={[styles.radioOuter, programType === 'public' && styles.radioOuterActive]}>
              {programType === 'public' ? <View style={styles.radioInner} /> : null}
            </View>
          </Pressable>

          {programType === 'public' && (
            <Text style={styles.toggleHint}>{t('public_program_share_desc')}</Text>
          )}
          {isEdit && programType === 'public' && (
            <View style={styles.publicAttendeeToggleCard}>
              <View style={styles.publicAttendeeToggleText}>
                <Text style={styles.publicAttendeeToggleTitle}>
                  Show attendee list on public page
                </Text>
                <Text style={styles.publicAttendeeToggleDescription}>
                  Let visitors see who else has registered before they enroll.
                </Text>
              </View>
              <Toggle
                value={showAttendeesPublicly}
                onValueChange={setShowAttendeesPublicly}
              />
            </View>
          )}
          {isPublishedPublicEdit && (
            <Text style={styles.publicTypeLockedHint}>
              Published Public Programs cannot be changed to Private.
            </Text>
          )}
        </View>

        {programType !== 'public' && (
          <View style={styles.section}>
            <EventVisibilitySection
              value={eventVisibility}
              onChange={setEventVisibility}
              membershipTypes={membershipTypes}
              membershipTypesLoading={isLoadingMembershipTypes}
              canGenerateLink={!!eventLinkTargetId}
              isPublished={programStatus === '1'}
              enrollmentLinkUrl={enrollmentLinkUrl}
              isGeneratingLink={isGeneratingEventAccessLink}
              onGenerateLink={handleGenerateEventAccessLink}
            />
          </View>
        )}

        {/* Sport / Type / From-To level */}
        {showSportFields && (
          <View style={[styles.section, styles.basicInfoGap, styles.basicInfoFields]}>
            <View>
              <DropdownComponent
                labelInside
                label={t('sport')}
                data={sportOptions}
                value={sport ? sportOptions.find(x => x.value === sport) : undefined}
                onValueChange={item => {
                  setSport(item.value);
                  setLevelFrom(undefined);
                  setLevelTo(undefined);
                  setError('sport', false);
                }}
                disabled={false}
                placeHolder={t('select_sport')}
                containerStyle={errors.sport ? styles.inputError : undefined}
              />
              {errors.sport && (
                <Text style={styles.errorText}>{t('select_sport') || 'Please select a sport'}</Text>
              )}
            </View>
            {programType !== 'public' && (
              <>
            <View>
              <DropdownComponent
                labelInside
                label={t('type')}
                data={typeOptions}
                value={type ? typeOptions.find(x => x.value === type) : undefined}
                onValueChange={item => {
                  setType(item.value);
                  setError('type', false);
                }}
                disabled={false}
                placeHolder={t('type')}
                containerStyle={errors.type ? styles.inputError : undefined}
              />
              {errors.type && (
                <Text style={styles.errorText}>{t('type') || 'Please select a type'}</Text>
              )}
            </View>
            <View>
              <DropdownComponent
                labelInside
                label={t('level_from')}
                data={levelOptions}
                value={levelFrom ? levelOptions.find(x => x.value === levelFrom) : undefined}
                onValueChange={item => setLevelFrom(item.value)}
                disabled={!sport}
                placeHolder={t('select_level_from')}
              />
            </View>
            <View>
              <DropdownComponent
                labelInside
                label={t('level_to')}
                data={levelOptions.filter(x => parseInt(x.value, 10) >= parseInt(levelFrom || '0', 10))}
                value={levelTo ? levelOptions.find(x => x.value === levelTo) : undefined}
                onValueChange={item => setLevelTo(item.value)}
                disabled={!levelFrom}
                placeHolder={t('select_level_to')}
              />
            </View>
              </>
            )}
          </View>
        )}

        {/* Instructors */}
        <View style={[styles.section, styles.basicInfoGap]}>
          <View style={styles.instructorSearchWrap}>
            <SearchSvg width={normalize(16)} height={normalize(16)} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('add_instructor')}
              placeholderTextColor={myColors.neutral60}
              style={styles.searchInput}
            />
            {searching ? <ActivityIndicator size="small" color={myColors.primary} /> : null}
          </View>

          {results.length > 0 && (
            <View style={styles.dropdown}>
              {results
                .filter(r => !selectedInstructors.some(s => s.id === r.id))
                .map(r => (
                  <Pressable key={r.id} style={styles.dropdownRow} onPress={() => addInstructor(r)}>
                    {r.profileImage ? (
                      <FastImage source={{ uri: r.profileImage }} style={styles.avatar} />
                    ) : (
                      <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                    )}
                    <Text style={styles.dropdownName}>{r.firstName}</Text>
                  </Pressable>
                ))}
            </View>
          )}

          {selectedInstructors.length > 0 && (
            <View style={styles.chips}>
              {selectedInstructors.map(ins => (
                <View key={ins.id} style={styles.chip}>
                  <View style={styles.chipInfo}>
                    {ins.profileImage ? (
                      <FastImage source={{ uri: ins.profileImage }} style={styles.chipAvatar} />
                    ) : (
                      <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                    )}
                    <Text style={styles.chipTxt}>{ins.firstName}</Text>
                  </View>
                  <Pressable
                    style={styles.chipRemoveBtn}
                    onPress={() => removeInstructor(ins.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <CrossSvg width={normalize(12)} height={normalize(12)} color={myColors.white} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* About program */}
        <View style={styles.section}>
          <Input
            value={rules}
            onChangeText={setRules}
            title="About Program"
            multiline
            numberOfLines={4}
            maxLength={PROGRAM_DESCRIPTION_MAX_LENGTH}
            containerStyle={{ minHeight: normalize(96), paddingTop: normalize(12) }}
            contentStyle={{ textAlignVertical: 'top' }}
          />
        </View>

        {/* Image */}
        <View style={styles.section}>
          <Pressable style={styles.imageBox} onPress={pickImage}>
            {imageUri ? (
              <FastImage source={{ uri: imageUri }} style={styles.imagePreview} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Image
                  source={UploadImageIcon}
                  style={{ width: normalize(40), height: normalize(40) }}
                  resizeMode="contain"
                />
                <Text style={styles.uploadTxt}>{t('upload_image')}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Waiver */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('waiver')}</Text>

          {waiver ? (
            <>
              <View style={styles.waiverSavedRow}>
                <Pressable
                  onPress={() =>
                    navigation.navigate('AddEditEventWaiver', {
                      initialWaiver: waiver,
                      onSave: (w: any) => setWaiver(w),
                    })
                  }>
                  <Text style={styles.addWaiverTxt}>{waiver.name || t('waiver')}</Text>
                </Pressable>
                <View style={styles.waiverSavedActions}>
                  <Pressable
                    style={styles.waiverActionBtn}
                    hitSlop={8}
                    onPress={async () => {
                      if (waiver?.id) {
                        try {
                          await deleteAdditionalWaiverAction({
                            clubId: clubInfo?.id,
                            waiverId: waiver.id,
                          });
                        } catch (error: any) {
                          showApiError(error);
                          return;
                        }
                      }
                      setWaiver(null);
                    }}>
                    <TrashSvg width={normalize(16)} height={normalize(16)} />
                  </Pressable>
                  <Pressable
                    style={[styles.waiverActionBtn, styles.waiverEditBtn]}
                    hitSlop={8}
                    onPress={() =>
                      navigation.navigate('AddEditEventWaiver', {
                        initialWaiver: waiver,
                        onSave: (w: any) => setWaiver(w),
                      })
                    }>
                    <EditSvg width={normalize(16)} height={normalize(16)} />
                  </Pressable>
                </View>
              </View>

              <Text style={styles.waiverRuleHeading}>{t('waiver_rule') || 'Waiver Rule'}:</Text>
              <View style={styles.section}>
                <Text style={styles.waiverRuleLabel}>
                  {t('members_family_members') || 'Members & Family Members'}
                </Text>
                <DropdownComponent
                  label={t('renewal') || 'Renewal'}
                  data={WAIVER_RENEWAL_OPTIONS}
                  value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.memberWaiverRule)}
                  onValueChange={item =>
                    setWaiver((w: any) => ({ ...w, memberWaiverRule: item.value }))
                  }
                  disabled={false}
                />
              </View>
              <View style={styles.section}>
                <Text style={styles.waiverRuleLabel}>{t('guests') || 'Guests'}</Text>
                <DropdownComponent
                  label={t('renewal') || 'Renewal'}
                  data={WAIVER_RENEWAL_OPTIONS}
                  value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.guestWaiverRule)}
                  onValueChange={item =>
                    setWaiver((w: any) => ({ ...w, guestWaiverRule: item.value }))
                  }
                  disabled={false}
                />
              </View>
            </>
          ) : (
            <Pressable
              style={styles.addWaiverBtn}
              onPress={() =>
                navigation.navigate('AddEditEventWaiver', {
                  initialWaiver: waiver,
                  onSave: (w: any) => setWaiver(w),
                })
              }>
              <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
              <Text style={styles.addWaiverTxt}>{t('add_a_waiver')}</Text>
            </Pressable>
          )}
        </View>

        {/* Limit early sign-up */}
        <View style={styles.toggleRow}>
          <View style={{ flex: 1, paddingRight: normalize(12) }}>
            <Text style={styles.sectionTitle}>{t('limit_early_signup')}</Text>
          </View>
          <Toggle value={limitEarlySignup} onValueChange={setLimitEarlySignup} />
        </View>
        <Text style={styles.toggleHint}>{t('limit_early_signup_desc')}</Text>

        {limitEarlySignup && (
          <View style={[styles.section, { marginTop: normalize(26) }]}>
            <View style={styles.basicInfoGap}>
              <Input
                value={daysBefore}
                onChangeText={v => /^\d*$/.test(v) && setDaysBefore(v)}
                keyboardType="number-pad"
                placeholder={t('days_before')}
              />
            </View>
            <Input
              value={hoursBefore}
              onChangeText={v => /^\d*$/.test(v) && setHoursBefore(v)}
              keyboardType="number-pad"
              placeholder={t('hours_before')}
            />
          </View>
        )}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, normalize(10)) }]}>
        <Pressable
          onPress={() => (step > 0 ? setStep(step - 1) : navigation.goBack())}
          style={styles.backBtn}>
          <BackSvg />
        </Pressable>
        <View style={styles.footerActions}>
          {(!isEdit || step === 3) && (
            <Pressable
              style={[
                styles.draftBtn,
                (isSavingChanges || isPublishing || isCreatingDraft || isHydratingEdit) && styles.dtBtnDisabled,
              ]}
              disabled={isSavingChanges || isPublishing || isCreatingDraft || isHydratingEdit}
              onPress={step === 3 ? handleSaveChanges : handleDraft}>
              {isSavingChanges ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text style={styles.draftBtnTxt}>{step === 3 ? 'Save Changes' : t('draft')}</Text>
              )}
            </Pressable>
          )}
          <Pressable
            style={[
              styles.publishBtn,
              (isSavingChanges || isPublishing || isCreatingDraft || isHydratingEdit || hasPublishConflicts) && styles.dtBtnDisabled,
            ]}
            disabled={isSavingChanges || isPublishing || isCreatingDraft || isHydratingEdit || hasPublishConflicts}
            onPress={programStatus === '1' ? handleUnpublish : handlePublish}>
            {isPublishing ? (
              <ActivityIndicator size="small" color={myColors.white} />
            ) : (
              <Text style={styles.publishBtnTxt}>
                {programStatus === '1' ? 'Unpublish' : t('publish') || 'Publish'}
              </Text>
            )}
          </Pressable>
          {step < 3 && (
            <Button
              title={t('continue')}
              onPress={handleContinue}
              isLoading={isCreatingDraft || isHydratingEdit}
              disabled={isSavingChanges || isPublishing || isCreatingDraft || isHydratingEdit}
              style={{
                height: normalize(40),
                paddingVertical: normalize(8),
                paddingHorizontal: normalize(16),
                marginVertical: 0,
                gap: normalize(8),
              }}
              textStyle={{
                fontSize: normalize(14),
                lineHeight: normalize(24),
              }}
            />
          )}
        </View>
      </View>

      <Modal
        useNativeDriver={true}
        animationIn="slideInUp"
        animationOut="slideOutDown"
        isVisible={participantActionModal.visible}
        onBackdropPress={closeParticipantActions}
        onBackButtonPress={closeParticipantActions}
        style={styles.actionModalWrapper}>
        <View style={styles.actionModalContainer}>
          <View style={styles.actionModalHeader}>
            <Text style={styles.actionModalTitle} numberOfLines={1}>
              {participantActionModal.participant?.name}
            </Text>
            <Pressable onPress={closeParticipantActions}>
              <CloseSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
          </View>
          <Pressable
            style={[styles.actionModalOption, isSelectedParticipantCheckedIn && { opacity: 0.5 }]}
            disabled={isSelectedParticipantCheckedIn}
            onPress={() => {
              checkInParticipant(participantActionModal.participant!.userId);
              closeParticipantActions();
            }}>
            <Text style={styles.actionModalOptionTxt}>
              {isSelectedParticipantCheckedIn ? 'Checked In' : 'Check In'}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.actionModalOption, isSelectedParticipantRegistered && { opacity: 0.5 }]}
            disabled={isSelectedParticipantRegistered || !!markingRegisteredId}
            onPress={() => {
              markParticipantRegistered(participantActionModal.participant!.userId);
              closeParticipantActions();
            }}>
            <Text style={styles.actionModalOptionTxt}>
              {isSelectedParticipantRegistered ? 'Registered' : 'Mark as Registered'}
            </Text>
          </Pressable>
          {canSendWaiver && (
            <Pressable
              style={styles.actionModalOption}
              onPress={() => {
                sendWaiverEmail(participantActionModal.participant!.userId);
                closeParticipantActions();
              }}>
              <Text style={styles.actionModalOptionTxt}>Send Waiver via Email</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.actionModalOption, !canViewWaiver && { opacity: 0.5 }]}
            disabled={!canViewWaiver || !!downloadingWaiverId}
            onPress={() => {
              const userId = participantActionModal.participant!.userId;
              closeParticipantActions();
              viewDownloadParticipantWaiver(userId);
            }}>
            <Text style={styles.actionModalOptionTxt}>View & Download Waiver</Text>
          </Pressable>
          <Pressable
            style={styles.actionModalOption}
            onPress={() => {
              const participant = participantActionModal.participant!;
              closeParticipantActions();
              setDeleteConfirm({ visible: true, participant });
            }}>
            <Text style={[styles.actionModalOptionTxt, { color: myColors.error }]}>
              Remove from Program
            </Text>
          </Pressable>
          <Pressable style={styles.actionModalCancel} onPress={closeParticipantActions}>
            <Text style={styles.actionModalCancelTxt}>{t('cancel') || 'Cancel'}</Text>
          </Pressable>
        </View>
      </Modal>

      <Modal
        useNativeDriver={true}
        animationIn="slideInUp"
        animationOut="slideOutDown"
        isVisible={stepMenuVisible}
        onBackdropPress={() => setStepMenuVisible(false)}
        onBackButtonPress={() => setStepMenuVisible(false)}
        style={styles.actionModalWrapper}>
        <View style={styles.actionModalContainer}>
          <View style={styles.actionModalHeader}>
            <Text style={styles.actionModalTitle}>Steps</Text>
            <Pressable onPress={() => setStepMenuVisible(false)}>
              <CloseSvg width={normalize(16)} height={normalize(16)} />
            </Pressable>
          </View>
          {STEP_LABELS.map((label, index) => {
            const locked = index > furthestStep;
            return (
              <Pressable
                key={label + index}
                disabled={locked}
                style={styles.actionModalOption}
                onPress={() => {
                  setStep(index);
                  setStepMenuVisible(false);
                }}>
                <Text
                  style={[
                    styles.actionModalOptionTxt,
                    step === index && { color: myColors.primary, fontWeight: '600' },
                    locked && { opacity: 0.4 },
                  ]}>
                  {index + 1}. {label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable style={styles.actionModalCancel} onPress={() => setStepMenuVisible(false)}>
            <Text style={styles.actionModalCancelTxt}>{t('cancel') || 'Cancel'}</Text>
          </Pressable>
        </View>
      </Modal>

      <Modal
        useNativeDriver={true}
        animationIn="fadeIn"
        animationOut="fadeOut"
        isVisible={!!infoTooltip}
        onBackdropPress={() => setInfoTooltip(null)}
        onBackButtonPress={() => setInfoTooltip(null)}
        style={styles.infoTooltipWrapper}>
        <View style={styles.infoTooltipCard}>
          <Text style={styles.infoTooltipTitle}>{infoTooltip?.title}</Text>
          <Text style={styles.infoTooltipText}>{infoTooltip?.text}</Text>
        </View>
      </Modal>

      <Modal
        useNativeDriver={true}
        animationIn="slideInUp"
        animationOut="slideOutDown"
        isVisible={participantsMenuVisible}
        onModalHide={handleParticipantsMenuHidden}
        onBackdropPress={() => setParticipantsMenuVisible(false)}
        onBackButtonPress={() => setParticipantsMenuVisible(false)}
        style={styles.actionModalWrapper}>
        <View style={styles.actionModalContainer}>
          <View style={styles.actionModalHeader}>
            <Text style={styles.participantsMenuTitle}>Actions</Text>
            <Pressable style={styles.participantsMenuCloseBtn} onPress={() => setParticipantsMenuVisible(false)}>
              <CloseIcon width={normalize(14)} height={normalize(14)} color={myColors.white} />
            </Pressable>
          </View>
          {isPublicEnrollment && (
            <Pressable
              style={[styles.participantsMenuOption, (!programId || importingCsv) && { opacity: 0.5 }]}
              disabled={!programId || importingCsv}
              onPress={() => {
                openImportAfterMenuRef.current = true;
                setParticipantsMenuVisible(false);
              }}>
              <ImportIcon width={normalize(24)} height={normalize(24)} color={myColors.neutral30} />
              <View style={styles.participantsMenuOptionTextWrap}>
                <Text style={styles.actionModalOptionTxt}>
                  {importingCsv ? 'Importing...' : 'Import Registrants CSV'}
                </Text>
                <Text style={styles.participantsMenuOptionHint}>Add participants in Bulk</Text>
              </View>
            </Pressable>
          )}
          <Pressable
            style={[
              styles.participantsMenuOption,
              (!programId || programParticipants.length === 0 || exportingCsv) && { opacity: 0.5 },
            ]}
            disabled={!programId || programParticipants.length === 0 || exportingCsv}
            onPress={() => {
              setParticipantsMenuVisible(false);
              exportParticipantsCsv();
            }}>
            <ExportIcon width={normalize(24)} height={normalize(24)} color={myColors.neutral30} />
            <View style={styles.participantsMenuOptionTextWrap}>
              <Text style={styles.actionModalOptionTxt}>
                {exportingCsv ? 'Exporting...' : 'Export CSV'}
              </Text>
              <Text style={styles.participantsMenuOptionHint}>Download your participant list</Text>
            </View>
          </Pressable>
          <Pressable
            style={[styles.participantsMenuOption, (!programId || !hasSignedWaiver || exportingPdf) && { opacity: 0.5 }]}
            disabled={!programId || !hasSignedWaiver || exportingPdf}
            onPress={() => {
              setParticipantsMenuVisible(false);
              exportWaiversPdf();
            }}>
            <ExportIcon width={normalize(24)} height={normalize(24)} color={myColors.neutral30} />
            <View style={styles.participantsMenuOptionTextWrap}>
              <Text style={styles.actionModalOptionTxt}>
                {exportingPdf ? 'Exporting...' : 'Export Waivers PDF'}
              </Text>
              <Text style={styles.participantsMenuOptionHint}>Download waivers only</Text>
            </View>
          </Pressable>
        </View>
      </Modal>

      <RemoveAndRefundModal
        visible={deleteConfirm.visible}
        memberName={deleteConfirm.participant?.name ?? ''}
        genderLetter={(() => {
          const g = programParticipants.find(
            p => p.userId === deleteConfirm.participant?.userId,
          )?.gender;
          return g === 'M' || g === 'F' ? g : undefined;
        })()}
        domain="program"
        facilityId={clubInfo?.id}
        startTime={activeId?.startDateString}
        entryFee={Number(activeId?.cost) || undefined}
        isPaid={hasPaidProgram(activeId)}
        isSubmitting={removingParticipant}
        onClose={() => (removingParticipant ? null : closeDeleteConfirm())}
        onConfirm={removeProgramParticipant}
      />

      <Modal
        useNativeDriver={true}
        isVisible={importModalVisible}
        onBackdropPress={closeImportModal}
        onBackButtonPress={closeImportModal}
        style={styles.importModalWrapper}>
        <View style={styles.importModalContainer}>
          <View style={styles.importModalHeader}>
            <Text style={styles.importModalTitle}>Import registrants CSV</Text>
            <Pressable style={styles.importModalCloseBtn} onPress={closeImportModal}>
              <CrossSvg width={normalize(16)} height={normalize(16)} color={myColors.white} />
            </Pressable>
          </View>

          <Pressable style={styles.importUploadBox} onPress={pickImportFile}>
            <View style={styles.importUploadIconWrap}>
              <Text style={styles.importUploadIconTxt}>↑</Text>
            </View>
            <Text style={styles.importUploadLinkTxt} numberOfLines={1}>
              {importFile ? importFile.name : 'Upload your CSV File'}
            </Text>
            <Text style={styles.importUploadHintTxt}>Maximum file size: 5M</Text>
          </Pressable>

          <View style={styles.importSampleRow}>
            <Text style={styles.importSampleHintTxt}>Not sure how to configure your file?</Text>
            <Pressable onPress={downloadSampleCsv}>
              <Text style={styles.importSampleLinkTxt}>Download The Sample CSV</Text>
            </Pressable>
          </View>

          {importResult && (
            <View style={styles.importResultBox}>
              <Text style={styles.importResultTxt}>
                {`Added ${importResult.addedCount ?? 0} · Updated ${importResult.updatedCount ?? 0}`}
              </Text>
              {(importResult.skippedRows?.length ?? 0) > 0 && (
                <Text style={styles.importResultSkippedTxt}>
                  {`${importResult.skippedRows!.length} row(s) skipped`}
                </Text>
              )}
            </View>
          )}

          <View style={styles.importModalFooter}>
            <Pressable style={styles.importCancelBtn} onPress={closeImportModal}>
              <Text style={styles.importCancelTxt}>cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.importSubmitBtn, (!importFile || importingCsv) && { opacity: 0.6 }]}
              disabled={!importFile || importingCsv}
              onPress={importRegistrantsCsv}>
              {importingCsv ? (
                <ActivityIndicator size="small" color={myColors.white} />
              ) : (
                <Text style={styles.importSubmitTxt}>Import</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actionModalWrapper: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  actionModalContainer: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingVertical: normalize(16),
    paddingHorizontal: normalize(20),
  },
  actionModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  actionModalTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
    flex: 1,
    marginRight: normalize(12),
  },
  actionModalOption: {
    paddingVertical: normalize(14),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
  },
  participantsMenuTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral40,
    flex: 1,
    marginRight: normalize(12),
  },
  participantsMenuCloseBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantsMenuOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(12),
    paddingVertical: normalize(14),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
  },
  participantsMenuOptionTextWrap: {
    flex: 1,
  },
  participantsMenuOptionHint: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  actionModalOptionTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  actionModalCancel: {
    paddingVertical: normalize(14),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
    alignItems: 'center',
    marginTop: normalize(4),
  },
  actionModalCancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  importModalWrapper: {
    justifyContent: 'center',
    margin: normalize(20),
  },
  importModalContainer: {
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(20),
  },
  importModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(20),
  },
  importModalTitle: {
    fontFamily: font[700],
    fontSize: normalize(17),
    color: myColors.neutral30,
  },
  importModalCloseBtn: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importUploadBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(20),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral99,
    gap: normalize(4),
  },
  importUploadIconWrap: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
    marginBottom: normalize(4),
  },
  importUploadIconTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral60,
  },
  importUploadLinkTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  importUploadHintTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  importSampleRow: {
    alignItems: 'center',
    marginTop: normalize(20),
    gap: normalize(4),
  },
  importSampleHintTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  importSampleLinkTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  importResultBox: {
    marginTop: normalize(16),
    padding: normalize(12),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral99,
    gap: normalize(4),
  },
  importResultTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  importResultSkippedTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.error,
  },
  importModalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: normalize(20),
    marginTop: normalize(24),
  },
  importCancelBtn: {
    paddingVertical: normalize(8),
  },
  importCancelTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  importSubmitBtn: {
    height: normalize(38),
    paddingHorizontal: normalize(20),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  importSubmitTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
  deleteConfirmTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginTop: normalize(8),
  },
  deleteConfirmBtn: {
    height: normalize(38),
    paddingHorizontal: normalize(20),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.error,
  },
  container: { flex: 1, backgroundColor: myColors.white },
  content: { padding: normalize(16) },
  stepperWrap: {
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  backToProgramsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(16),
  },
  backToProgramsTxt: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
  },
  programNameInput: {
    height: normalize(48),
    paddingLeft: normalize(12),
    paddingRight: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    justifyContent: 'center',
  },
  basicInfoGap: { marginBottom: normalize(26) },
  basicInfoFields: { gap: normalize(16) },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  headerTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginBottom: normalize(20) },
  stepHeading: {
    fontFamily: font[700],
    fontSize: normalize(22),
    color: myColors.neutral40,
    marginBottom: normalize(16),
  },
  scheduleTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: normalize(20),
    rowGap: normalize(10),
    marginBottom: normalize(10),
  },
  scheduleTypeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  recurringEditScopeRow: {
    marginTop: normalize(2),
    marginBottom: 0,
    rowGap: normalize(16),
  },
  recurringEditScopeSection: {
    marginBottom: normalize(20),
  },
  reschedulePreviewBox: {
    marginTop: normalize(12),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
  },
  reschedulePreviewText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(19),
    color: myColors.neutral40,
  },
  reschedulePreviewStrong: {
    fontFamily: font[600],
    color: myColors.neutral30,
  },
  reschedulePreviewCreated: {
    fontFamily: font[600],
    color: myColors.success40,
  },
  reschedulePreviewCanceled: {
    fontFamily: font[600],
    color: myColors.error40,
  },
  radioOuterSm: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 2,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSmActive: { borderColor: myColors.primary },
  radioOuterSmDisabled: { borderColor: myColors.neutral90 },
  radioInnerSm: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  scheduleTypeLabel: {
    fontFamily: font[500],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  scheduleTypeLabelDisabled: {
    color: myColors.neutral80,
  },
  scheduleFieldBox: {
    borderRadius: normalize(4),
    borderWidth: 0,
  },
  neverEndsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  checkboxSm: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(4),
    borderWidth: 1.5,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSmActive: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  neverEndsTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(8),
  },
  sessionCardTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  sessionCardSub: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  sessionActionBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  sessionForm: {
    flexDirection: 'row',
    gap: normalize(10),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
  },
  sessionFormFields: {
    flex: 1,
  },
  sessionFormButtons: {
    flexDirection: 'column',
    gap: normalize(8),
  },
  sessionFormCancelBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionFormSaveBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionFormSaveBtnDisabled: {
    opacity: 0.5,
  },
  individualRegLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  participantsBox: {
    height: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(6),
    paddingHorizontal: normalize(12),
  },
  participantsBoxTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  genderCountBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderCountBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  genderPill: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
  },
  genderPillTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  participantAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  participantAvatarTxt: {
    fontFamily: font[700],
    fontSize: normalize(10),
    color: '#fff',
  },
  participantsCardList: {
    marginTop: normalize(16),
    gap: normalize(12),
  },
  participantCard: {
    borderWidth: 1,
    borderColor: myColors.neutral95,
    borderRadius: normalize(8),
    overflow: 'hidden',
  },
  participantCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.primary99,
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
  },
  participantCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    flex: 1,
    marginRight: normalize(8),
  },
  participantCardCheckbox: {
    marginVertical: 0,
    marginHorizontal: 0,
  },
  participantCardAvatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantCardName: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  participantCardBody: {
    gap: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  participantCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  participantCardLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  participantCardValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  statusCheckBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(6),
    backgroundColor: myColors.error95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCheckBadgeSuccess: {
    backgroundColor: myColors.success95,
  },
  waiverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  waiverPillSigned: {
    backgroundColor: myColors.success95,
  },
  waiverPillMissing: {
    backgroundColor: myColors.error95,
  },
  waiverPillTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  paymentBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: normalize(20),
  },
  paymentBadgePaid: {
    backgroundColor: myColors.success95,
  },
  paymentBadgePending: {
    backgroundColor: myColors.warning,
  },
  paymentBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.neutral30,
  },
  participantsTabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(20),
  },
  participantsTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(36),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
  },
  participantsTabActive: {
    backgroundColor: myColors.primary99,
  },
  participantsTabTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  participantsTabTxtActive: {
    color: myColors.primary,
  },
  participantsTabBadge: {
    backgroundColor: myColors.neutral80,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(6),
    minWidth: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantsTabBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.neutral20,
  },
  participantsTabBadgeActive: {
    backgroundColor: myColors.primary,
  },
  participantsSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(12),
  },
  participantsSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(40),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  participantsSearchInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  participantsMenuBtn: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(8),
  },
  selectAllCheckbox: {
    marginVertical: 0,
    marginRight: 0,
  },
  selectAllTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  selectAllCount: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  publicLinkTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(6),
  },
  publicLinkHint: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  publicLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: normalize(44),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral80,
    backgroundColor: myColors.neutral99,
    gap: normalize(8),
  },
  publicLinkBoxLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  publicLinkTxt: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  previewLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    height: normalize(40),
    marginTop: normalize(10),
    borderRadius: normalize(6),
    backgroundColor: myColors.primary99,
  },
  previewLinkBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  genderBalanceSection: {
    marginTop: normalize(20),
  },
  genderBalanceTitle: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral30,
    marginBottom: normalize(10),
  },
  genderBalanceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(12),
  },
  genderRadioOuter: {
    marginLeft: 0,
    marginRight: normalize(10),
  },
  genderBalanceOptionTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  participantsEmptyRow: {
    paddingVertical: normalize(28),
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantsLoadingRow: {
    paddingVertical: normalize(28),
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantsEmptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  courtsFieldWrap: {
    position: 'relative',
    zIndex: 20,
  },
  courtsFieldBox: {
    height: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
  },
  courtsFieldValue: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  courtsFieldPlaceholder: {
    color: myColors.neutral60,
    fontFamily: font[400],
  },
  chevronFlipped: {
    transform: [{ rotate: '180deg' }],
  },
  courtsPanel: {
    marginTop: normalize(8),
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    paddingVertical: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: normalize(16),
    elevation: 6,
  },
  courtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(8),
    marginHorizontal: normalize(4),
  },
  courtRowImage: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  selectedCourtsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(10),
  },
  selectedCourtChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(6),
    paddingVertical: normalize(6),
    paddingHorizontal: normalize(8),
  },
  selectedCourtChipImage: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  selectedCourtChipTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  selectedCourtChipRemove: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courtRowActive: {
    backgroundColor: myColors.primary99,
  },
  courtRowTxt: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  sectionTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginBottom: normalize(10),
  },
  hoursGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  hourBox: {
    width: '31%',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(6),
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: normalize(10),
  },
  hourBoxReserved: {
    backgroundColor: myColors.neutral95,
    borderColor: myColors.neutral95,
  },
  hourBoxTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  hourBoxTxtReserved: {
    color: myColors.neutral70,
  },
  hourBoxSelected: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  hourBoxTxtSelected: {
    color: myColors.white,
    fontFamily: font[700],
  },
  input: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  row: { flexDirection: 'row', gap: normalize(12) },
  rowItem: { flex: 1 },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    padding: normalize(14),
    marginBottom: normalize(10),
  },
  radioCardActive: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  programTypeLocked: {
    opacity: 0.5,
  },
  radioTitle: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  radioDesc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(4),
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 2,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: normalize(12),
  },
  radioOuterActive: { borderColor: myColors.primary },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: 0,
  },
  instructorSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(48),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  searchInput: {
    flex: 1,
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  dropdown: {
    marginTop: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  dropdownName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  avatar: { width: normalize(28), height: normalize(28), borderRadius: normalize(14) },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(10),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.primary40,
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(6),
    borderRadius: normalize(4),
  },
  chipInfo: { flexDirection: 'row', alignItems: 'center', gap: normalize(4) },
  chipAvatar: { width: normalize(28), height: normalize(28), borderRadius: normalize(14) },
  chipTxt: { fontFamily: font[400], fontSize: normalize(14), color: myColors.neutral40 },
  chipRemoveBtn: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary60,
  },
  imageBox: {
    height: normalize(144),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePreview: { width: '100%', height: '100%' },
  imagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  uploadTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
    marginTop: normalize(8),
  },
  addWaiverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  addWeekBtn: {
    justifyContent: 'center',
  },
  addWaiverTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  waiverSavedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  waiverSavedActions: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  waiverActionBtn: {
    width: normalize(48),
    height: normalize(48),
    padding: normalize(12),
    borderRadius: normalize(2),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.toastErrorBg,
  },
  waiverEditBtn: {
    backgroundColor: myColors.primary99,
  },
  waiverRuleHeading: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginTop: normalize(14),
    marginBottom: normalize(10),
  },
  waiverRuleLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(6),
  },
  timeBasedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(10),
  },
  infoIconBox: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary99,
  },
  infoTooltipWrapper: {
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    marginTop: normalize(80),
    marginHorizontal: normalize(16),
  },
  infoTooltipCard: {
    backgroundColor: myColors.warning,
    borderRadius: normalize(14),
    padding: normalize(16),
  },
  infoTooltipTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(6),
  },
  infoTooltipText: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
    lineHeight: normalize(20),
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(10),
    marginBottom: normalize(16),
    overflow: 'hidden',
  },
  weekCardHeader: {
    padding: normalize(14),
  },
  weekCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  weekBadge: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekBadgeCollapsed: {
    backgroundColor: myColors.neutral95,
  },
  weekBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  weekBadgeTxtCollapsed: {
    color: myColors.neutral40,
  },
  weekCardTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  weekCardSubtitle: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(8),
  },
  weekIconBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekIconBtnDanger: {
    backgroundColor: myColors.error95,
  },
  weekSaveBtn: {
    paddingHorizontal: normalize(14),
    height: normalize(32),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekSaveBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.white,
  },
  dayAssignRow: {
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  dayAssignDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  dayAssignDate: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  dayAssignPrice: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  dayAssignBtnGroup: {
    flexDirection: 'row',
    gap: normalize(4),
    backgroundColor: myColors.primary99,
    borderRadius: normalize(8),
    padding: normalize(4),
  },
  dayAssignBtn: {
    flex: 1,
    paddingVertical: normalize(8),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayAssignBtnActive: {
    backgroundColor: myColors.white,
    borderColor: myColors.primary,
  },
  dayAssignBtnTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  dayAssignBtnTxtActive: {
    fontFamily: font[700],
    color: myColors.primary,
  },
  weekSectionDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
    marginTop: normalize(20),
  },
  weekCardBody: {
    padding: normalize(14),
    paddingTop: normalize(16),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  weekIssueBox: {
    backgroundColor: '#FFF1F2',
    borderRadius: normalize(6),
    padding: normalize(10),
    marginBottom: normalize(12),
    gap: normalize(2),
  },
  weekIssueTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
  },
  weekHintTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(4),
  },
  weekSlotLabel: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  weekLunchCheckWrap: {
    justifyContent: 'center',
  },
  weekLunchCheck: {
    marginVertical: 0,
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: normalize(8),
    marginTop: normalize(10),
  },
  weekdayBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayBtnActive: {
    backgroundColor: myColors.primary,
  },
  weekdayTxt: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  weekdayTxtActive: {
    color: myColors.white,
  },
  weekValidationHint: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.error,
    marginTop: normalize(14),
  },
  weekToggleGroup: {
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  weekToggleRow: {
    paddingVertical: normalize(14),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  weekToggleRowLast: {
    borderBottomWidth: 0,
  },
  fieldHint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
    marginTop: normalize(4),
  },
  toggleHint: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(4),
  },
  publicAttendeeToggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(12),
    padding: normalize(14),
    marginTop: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  publicAttendeeToggleText: {
    flex: 1,
  },
  publicAttendeeToggleTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  publicAttendeeToggleDescription: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(18),
    color: myColors.neutral60,
    marginTop: normalize(3),
  },
  publicTypeLockedHint: {
    fontFamily: font[500],
    fontSize: normalize(12),
    lineHeight: normalize(18),
    color: myColors.neutral60,
    marginTop: normalize(6),
  },
  registrationCutoffLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(6),
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(10),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(10),
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  backBtn: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtn: {
    height: normalize(40),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(16),
    gap: normalize(8),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  publishBtn: {
    height: normalize(40),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
  dtBtnDisabled: { opacity: 0.5 },
  inputError: { borderWidth: 1, borderColor: '#BE123C', borderRadius: normalize(4) },
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(4),
  },
});
