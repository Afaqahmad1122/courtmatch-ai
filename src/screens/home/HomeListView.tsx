import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform,
  FlatList,
  TextInput,
} from 'react-native';
import { RectButton, RefreshControl } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { useGlobalStyles } from '../../constants/golobalStyle';
import TopTab from '../../components/TopTab';
import HeaderRight from '../../components/HeaderRight';
import BookingCard from '../../components/BookingCard';
import LessonCard from '../../components/LessonCard';
import RentalCard from '../../components/RentalCard';
import MatchCard from '../../components/MatchCard';
import ProgramCard from '../../components/ProgramCard';
import LeagueCard from '../../components/LeagueCard';
import {
  ProgramCalendarSvg,
  EmptyBookingSvg,
  EmptyRentalBookingSvg,
  FiltersSvg,
  ListViewSvg,
  SearchSvg,
} from '../../assets/icons';
import Scanner from '../../assets/icons/svg/Scanner';
import FastImage from '@d11/react-native-fast-image';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import { FlashList } from '@shopify/flash-list'
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import { SetDetailParams } from '../../components/BookingCalendar';
import { SheetManager } from 'react-native-actions-sheet';
import moment from 'moment';
import { isPastReservation, isUpcomingReservation } from './lessonTabUtils';
import { isProgramPast } from '../../utils/programTabs';

export type ActiveTab = 'bookings' | 'lessons' | 'rentals' | 'matches' | 'programs' | 'leagues' | 'schedulings';

export type SchedulingSubTab = 'all' | 'lessons' | 'programs' | 'leagues';

export const MY_BOOKINGS_LIMIT = 50;

const matchesSearch = (item: any, query: string, userInfoList?: any[]) => {
  if (!query) return true;
  const q = query.toLowerCase().trim();
  const info = item?.user ?? userInfoList?.find((u: any) => u.id === item?.userId);
  const fullName = `${info?.firstName ?? ''} ${info?.lastName ?? ''}`.trim().toLowerCase();
  return (
    String(item?.id ?? '').includes(query) ||
    q.split(/\s+/).every(word => fullName.includes(word))
  );
};


export interface HomeListViewProps {
  activeTab: ActiveTab;
  myBookings: any[];
  lessons: { data: any[] } | undefined;
  rentals: { data: any[] } | undefined;
  myMatches: any[];
  myPrograms: any[];
  myLeagues: any[];
  myBookingsTotal: number;
  isLoadingReservation: boolean;
  isLoadingLessons: boolean;
  isLoadingRentals: boolean;
  isLoading: boolean;
  isLoadingMatches: boolean;
  isLoadingPrograms: boolean;
  isLoadingLeagues: boolean;
  fetchData: () => void;
  fetchMyMatches: () => void;
  fetchMyPrograms: () => void;
  fetchMyLeagues: () => void;
  refetchLessons: () => void;
  refetchRentals: () => void;
  setIsResDetail: (v: boolean) => void;
  setSelectedRes: (v: SetDetailParams) => void;
  setIsResDetailRental: (v: boolean) => void;
  setSelectedResRental: (v: SetDetailParams) => void;
  setIsCancelReservationRental: (v: boolean) => void;
  onLoadMoreBookings: () => void;
  isLoadingMoreBookings: boolean;
  onListScroll?: (event: any) => void;
  listHeader?: React.ReactElement;
  // Instructor "Schedulings" tab
  schedulingSubTab: SchedulingSubTab;
  instructorLessons: any[];
  instructorPrograms: any[];
  instructorLeagues: any[];
  isLoadingInstructorLessons: boolean;
  isLoadingInstructorPrograms: boolean;
  isLoadingInstructorLeagues: boolean;
  fetchInstructorLessons: () => void;
  fetchInstructorPrograms: () => void;
  fetchInstructorLeagues: () => void;
  searchQuery?: string;
  // "My Lessons" sub-tab, mirroring web's MyLessonsReservations.tsx
  lessonSubTab?: 'upcoming' | 'requested' | 'past';
  // Member's own lesson-waitlist entries, shown on the "Requested" sub-tab.
  lessonWaitlist?: any[];
  isLoadingLessonWaitlist?: boolean;
  // Member's "My Court Reservations" upcoming/past sub-tab (no sub-tabs for admin).
  bookingSubTab?: 'upcoming' | 'past';
  leagueSubTab?: 'upcoming' | 'past';
  programSubTab?: 'upcoming' | 'past';
  myUserId?: number;
}

const S = SkeletonPlaceholder.Item;
const SKL_BG = '#E1E9EE';
const SKL_HL = '#F2F8FC';

const BookingSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S margin={16} marginBottom={0} padding={16} borderRadius={12}>
      {/* date + status badge */}
      <S flexDirection="row" justifyContent="space-between" marginBottom={10}>
        <S height={13} width={130} borderRadius={6} />
        <S height={22} width={72} borderRadius={11} />
      </S>
      {/* court name */}
      <S flexDirection="row" alignItems="center" marginBottom={8}>
        <S height={14} width={14} borderRadius={7} marginRight={6} />
        <S height={13} width={150} borderRadius={6} />
      </S>
      {/* avatars + price */}
      <S flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={12}>
        <S flexDirection="row">
          <S height={32} width={32} borderRadius={16} />
          <S height={32} width={32} borderRadius={16} marginLeft={-8} />
          <S height={32} width={32} borderRadius={16} marginLeft={-8} />
        </S>
        <S height={20} width={60} borderRadius={6} />
      </S>
      {/* action buttons */}
      <S flexDirection="row" gap={8}>
        <S height={36} flex={1} borderRadius={8} />
        <S height={36} flex={1} borderRadius={8} />
      </S>
    </S>
  </SkeletonPlaceholder>
);

const RentalSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S margin={16} marginBottom={0} padding={16} borderRadius={12}>
      {/* icon + name + menu */}
      <S flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={12}>
        <S flexDirection="row" alignItems="center">
          <S height={36} width={36} borderRadius={8} marginRight={10} />
          <S height={14} width={120} borderRadius={6} />
        </S>
        <S height={20} width={20} borderRadius={4} />
      </S>
      {/* status badge */}
      <S height={22} width={80} borderRadius={11} marginBottom={12} />
      {/* timer + price */}
      <S flexDirection="row" justifyContent="space-between" alignItems="center">
        <S height={14} width={100} borderRadius={6} />
        <S height={20} width={60} borderRadius={6} />
      </S>
    </S>
  </SkeletonPlaceholder>
);

const MatchSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S margin={16} marginBottom={0} padding={16} borderRadius={12}>
      {/* date + time */}
      <S flexDirection="row" gap={16} marginBottom={12}>
        <S height={13} width={100} borderRadius={6} />
        <S height={13} width={80} borderRadius={6} />
      </S>
      {/* sport / gender / level badges */}
      <S flexDirection="row" gap={8} marginBottom={12}>
        <S height={24} width={70} borderRadius={12} />
        <S height={24} width={60} borderRadius={12} />
        <S height={24} width={50} borderRadius={12} />
      </S>
      {/* creator + players */}
      <S flexDirection="row" alignItems="center" marginBottom={12}>
        <S height={32} width={32} borderRadius={16} marginRight={8} />
        <S height={13} width={90} borderRadius={6} marginRight={16} />
        <S height={32} width={32} borderRadius={16} marginLeft={-4} />
        <S height={32} width={32} borderRadius={16} marginLeft={-8} />
        <S height={32} width={32} borderRadius={16} marginLeft={-8} />
        <S height={32} width={32} borderRadius={16} marginLeft={-8} />
      </S>
      {/* join button */}
      <S height={36} borderRadius={8} />
    </S>
  </SkeletonPlaceholder>
);

const ProgramSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S margin={16} marginBottom={0} borderRadius={12} overflow="hidden">
      {/* cover image */}
      <S height={140} borderRadius={0} marginBottom={0} />
      <S padding={12}>
        {/* title */}
        <S height={16} width={200} borderRadius={6} marginBottom={10} />
        {/* detail rows */}
        <S flexDirection="row" alignItems="center" marginBottom={8}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={140} borderRadius={6} />
        </S>
        <S flexDirection="row" alignItems="center" marginBottom={8}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={120} borderRadius={6} />
        </S>
        <S flexDirection="row" alignItems="center" marginBottom={12}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={90} borderRadius={6} />
        </S>
        {/* enroll button */}
        <S height={36} borderRadius={8} />
      </S>
    </S>
  </SkeletonPlaceholder>
);

const LeagueSkeleton = () => (
  <SkeletonPlaceholder backgroundColor={SKL_BG} highlightColor={SKL_HL}>
    <S margin={16} marginBottom={0} borderRadius={12} overflow="hidden">
      {/* cover image */}
      <S height={120} borderRadius={0} />
      <S padding={12}>
        {/* title */}
        <S height={16} width={180} borderRadius={6} marginBottom={10} />
        {/* badges */}
        <S flexDirection="row" gap={8} marginBottom={10}>
          <S height={22} width={70} borderRadius={11} />
          <S height={22} width={60} borderRadius={11} />
        </S>
        {/* detail rows */}
        <S flexDirection="row" alignItems="center" marginBottom={8}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={150} borderRadius={6} />
        </S>
        <S flexDirection="row" alignItems="center" marginBottom={8}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={90} borderRadius={6} />
        </S>
        <S flexDirection="row" alignItems="center" marginBottom={12}>
          <S height={14} width={14} borderRadius={7} marginRight={8} />
          <S height={13} width={70} borderRadius={6} />
        </S>
        {/* enroll button */}
        <S height={36} borderRadius={8} />
      </S>
    </S>
  </SkeletonPlaceholder>
);

const SKELETON_MAP: Record<string, () => React.ReactElement> = {
  bookings: BookingSkeleton,
  rentals: RentalSkeleton,
  matches: MatchSkeleton,
  programs: ProgramSkeleton,
  leagues: LeagueSkeleton,
};

const ListSkeleton = ({ activeTab }: { activeTab: string }) => {
  const Item = SKELETON_MAP[activeTab] ?? BookingSkeleton;
  return (
    <View>
      {Array.from({ length: 5 }).map((_, i) => <Item key={i} />)}
    </View>
  );
};

// Module-level memo wrappers — defined once, never recreated on parent re-render.
const BookingItem = memo(({ item, onRefetch, onOpenDetail }: {
  item: any;
  onRefetch: () => void;
  onOpenDetail: (it: SetDetailParams) => void;
}) => (
  <BookingCard
    {...{ refetch: onRefetch } as any}
    item={item}
    setDetail={onOpenDetail}
  />
));

const RentalItem = memo(({ item, onRefetch, onOpenDetail, userInfoList }: {
  item: any;
  onRefetch: () => void;
  onOpenDetail: (it: SetDetailParams) => void;
  userInfoList?: any[];
}) => (
  <RentalCard
    {...{ refetch: onRefetch } as any}
    item={item}
    setDetailRental={onOpenDetail}
    userInfo={(userId: number) => userInfoList?.find((u: any) => u.id === userId)}
  />
));

const MatchItem = memo(({ item, onUpdate, onDelete }: {
  item: any;
  onUpdate: () => void;
  onDelete: () => void;
}) => (
  <View className='p-4'>
    <MatchCard
      item={item}
      onUpdate={onUpdate}
      onDelete={onDelete}
    />
  </View>
));

const LessonItem = memo(({ item, onRefetch, onOpenDetail }: {
  item: any;
  onRefetch: () => void;
  onOpenDetail: (it: SetDetailParams) => void;
}) => (
  <LessonCard
    {...{ refetch: onRefetch } as any}
    item={item}
    setDetail={onOpenDetail}
  />
));

// Waitlist status labels/colors — separate from getStatusColors (reservation
// status is numeric while lesson-waitlist history uses string states).
const WAITLIST_STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Waiting', bg: '#FFF9ED', color: '#E06C00' },
  CLAIM_OFFERED: { label: 'Slot Found', bg: '#E7F6FD', color: '#0369A1' },
  FULFILLED: { label: 'Booked', bg: '#E8F8F3', color: '#047857' },
  CANCELLED: { label: 'Cancelled', bg: '#FFEDEF', color: '#BE123C' },
  WAITING: { label: 'Waiting', bg: '#FFF9ED', color: '#E06C00' },
  OFFERED: { label: 'Offered', bg: '#E7F6FD', color: '#0369A1' },
  CLAIMED: { label: 'Claimed', bg: '#E8F8F3', color: '#047857' },
  EXPIRED: { label: 'Expired', bg: '#FFEDEF', color: '#BE123C' },
  CANCELED: { label: 'Canceled', bg: '#FFEDEF', color: '#BE123C' },
};

const WAITLIST_MODE_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  AUTOBOOK: { label: 'Auto-Book', bg: '#E8F8F3', color: '#047857' },
  NOTIFY: { label: 'Notify Me', bg: '#FFF9ED', color: '#7A5B00' },
};

const formatRequestedWindow = (window: any) => {
  const date = moment(window?.requestDate);
  const start = moment(window?.startTime, ['HH:mm:ss', 'HH:mm']);
  const end = moment(window?.endTime, ['HH:mm:ss', 'HH:mm']);
  if (!date.isValid()) return null;

  const timeLabel = start.isValid() && end.isValid()
    ? `, ${start.format('h:mm A')} - ${end.format('h:mm A')}`
    : '';
  return `${date.format('ddd, MMM D')}${timeLabel}`;
};

// Lesson-waitlist entries ("Requested" sub-tab) don't have the same shape as a
// confirmed reservation, so this reads every field defensively instead of
// reusing LessonCard (which assumes item.startTime/status/payments exist and
// renders "Invalid date" when they don't).
export const WaitlistItem = memo(({ item }: { item: any }) => {
  const statusKey = String(item?.status ?? '').toUpperCase();
  const statusStyle = WAITLIST_STATUS_STYLE[statusKey] ?? { label: item?.status ?? 'Requested', bg: '#F5F5F5', color: myColors.neutral70 };
  const modeKey = String(item?.mode ?? '').toUpperCase();
  const modeStyle = WAITLIST_MODE_STYLE[modeKey] ?? {
    label: item?.mode ?? 'Requested',
    bg: '#F5F5F5',
    color: myColors.neutral70,
  };
  const duration = Number(item?.durationMinutes);
  const durationLabel = Number.isFinite(duration)
    ? duration % 60 === 0 ? `${duration / 60}h` : `${duration}m`
    : null;
  const title = item?.sportName
    ? `${item.sportName}${durationLabel ? ` • ${durationLabel}` : ''}`
    : item?.lessonName ?? item?.title ?? item?.scheduling?.title ?? item?.court?.name ?? item?.resource?.name ?? 'Lesson';
  const requestedTimes = useMemo(
    () => (item?.windows ?? []).map(formatRequestedWindow).filter(Boolean).join('\n'),
    [item?.windows],
  );
  const instructorLabel = item?.instructorName || 'All Instructors';
  const createdRaw = item?.createdAt ?? item?.requestedAt;
  const createdM = createdRaw ? moment(createdRaw) : null;
  const createdLabel = createdM?.isValid() ? createdM.format('MMM D, YYYY') : null;

  return (
    <View style={styles.waitlistCard}>
      <View style={styles.waitlistHeaderRow}>
        <Text style={styles.waitlistTitle} numberOfLines={1}>{title}</Text>
        <View style={[styles.waitlistBadge, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.waitlistBadgeTxt, { color: statusStyle.color }]}>{statusStyle.label}</Text>
        </View>
      </View>
      <View style={styles.waitlistDetailRow}>
        <Text style={styles.waitlistDetailLabel}>Preferred instructor</Text>
        <Text style={styles.waitlistDetailValue}>{instructorLabel}</Text>
      </View>
      {requestedTimes ? (
        <View style={styles.waitlistDetailRow}>
          <Text style={styles.waitlistDetailLabel}>Preferred times</Text>
          <Text style={styles.waitlistDetailValue}>{requestedTimes}</Text>
        </View>
      ) : null}
      <View style={styles.waitlistFooterRow}>
        {createdLabel ? <Text style={styles.waitlistMetaTxt}>Requested on {createdLabel}</Text> : <View />}
        <View style={[styles.waitlistBadge, { backgroundColor: modeStyle.bg }]}>
          <Text style={[styles.waitlistBadgeTxt, { color: modeStyle.color }]}>{modeStyle.label}</Text>
        </View>
      </View>
    </View>
  );
});

const ProgramItem = memo(({ item, onRefresh, hideEnroll }: { item: any; onRefresh: () => void; hideEnroll?: boolean }) => (
  <View className='p-4'>
    <ProgramCard setIsRefreshing={onRefresh} item={item} hideEnroll={hideEnroll} />
  </View>
));

const LeagueItem = memo(({ item, onRefresh, hideEnroll }: { item: any; onRefresh: () => void; hideEnroll?: boolean }) => (
  <View className='p-4'>
    <LeagueCard setIsRefreshing={onRefresh} item={item} hideEnroll={hideEnroll} />
  </View>
));

// Reusable status sub-tab row (Upcoming/Requested/Past, Upcoming/Past, etc.) shown
// under a top-level tab, mirroring web's reservation sub-tab pills.
export interface SubTabItem<T extends string = string> { key: T; title: string; count?: number }
function SubTabPillsInner<T extends string>({ data, activeKey, onSelect }: {
  data: SubTabItem<T>[];
  activeKey: T;
  onSelect: (key: T) => void;
}) {
  return (
  <FlatList
    data={data}
    horizontal
    showsHorizontalScrollIndicator={false}
    keyExtractor={item => item.key}
    style={{ marginTop: normalize(8), marginHorizontal: normalize(16) }}
    contentContainerStyle={{ gap: normalize(8), alignItems: 'center' }}
    renderItem={({ item }) => {
      const active = activeKey === item.key;
      return (
        <Pressable
          onPress={() => onSelect(item.key)}
          style={[
            styles.pill,
            styles.subtabPill,
            active ? styles.pillActive : styles.pillInactive,
          ]}>
          <Text style={[styles.pillTxt, active ? styles.pillTxtActive : styles.pillTxtInactive]}>
            {item.title}
          </Text>
          {item.count != null ? (
            <View style={[styles.subtabBadge, active ? styles.subtabBadgeActive : styles.subtabBadgeInactive]}>
              <Text style={styles.subtabBadgeTxt}>{item.count}</Text>
            </View>
          ) : null}
        </Pressable>
      );
    }}
  />
  );
}
export const SubTabPills = memo(SubTabPillsInner) as typeof SubTabPillsInner;

export interface HomeListHeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  myBookings: any[];
  lessons: { data: any[] } | undefined;
  rentals: { data: any[] } | undefined;
  myMatches: any[];
  myPrograms: any[];
  myLeagues: any[];
  isLoadingMatches: boolean;
  isLoadingPrograms: boolean;
  isLoadingLeagues: boolean;
  fetchMyMatches: () => void;
  fetchMyPrograms: () => void;
  fetchMyLeagues: () => void;
  selectedDate: any;
  setSelectedDate: any;
  courtsDropdown: any;
  selectedCourtId: any;
  setSelectedCourtId: any;
  sportsDropdown: any;
  selectedSportId: any;
  setSelectedSportId: any;
  courtTypesDropdown: any;
  selectedCourtTypeId: any;
  setSelectedCourtTypeId: any;
  courtMaterialsDropdown: any;
  selectedCourtMaterialId: any;
  setSelectedCourtMaterialId: any;
  lightsDropdown: any;
  selectedLightsId: any;
  setSelectedLightsId: any;
  overlayInstructorAvailability: any;
  setOverlayInstructorAvailability: any;
  reserveStatus: any;
  setReserveStatus: any;
  onFilterResetPress: any;
  onFilterPress: any;
  rentalsDropdown: any;
  levelDropdown: any;
  selectedLevelId: any;
  setSelectedLevelId: any;
  matchTypeDropdown: any;
  selectedMatchTypeId: any;
  setSelectedMatchTypeId: any;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  isListView: boolean;
  setIsListView: (v: boolean) => void;
  isAdmin: boolean;
  canManageReservation: boolean;
  clubInfo: any;
  onClubCheckinPress: () => void;
  onFamilyCheckinPress: () => void;
  isFamilyPlan: boolean;
  familyMembers: any[];
  // Instructor "Schedulings" tab
  isInstructor: boolean;
  schedulingSubTab: SchedulingSubTab;
  setSchedulingSubTab: (t: SchedulingSubTab) => void;
  instructorLessons: any[];
  instructorPrograms: any[];
  instructorLeagues: any[];
  reservationCounts: { courts: number; lessons: number; rentals: number } | undefined;
  lessonSubTab: 'upcoming' | 'requested' | 'past';
  setLessonSubTab: (t: 'upcoming' | 'requested' | 'past') => void;
  
  lessonSubTabCounts: { upcoming: number; past: number; requested: number };
  // "My Rentals Reservations" sub-tabs, mirroring web's rentals reservation tab
  rentalSubTab: 'upcoming' | 'past';
  setRentalSubTab: (t: 'upcoming' | 'past') => void;
  rentalSubTabCounts: { upcoming: number; past: number };
  // "My Court Reservations" upcoming/past sub-tabs (member-only, no admin equivalent)
  bookingSubTab: 'upcoming' | 'past';
  setBookingSubTab: (t: 'upcoming' | 'past') => void;
  bookingSubTabCounts: { upcoming: number; past: number };
  leagueSubTab: 'upcoming' | 'past';
  setLeagueSubTab: (t: 'upcoming' | 'past') => void;
  leagueSubTabCounts: { upcoming: number; past: number };
  programSubTab: 'upcoming' | 'past';
  setProgramSubTab: (t: 'upcoming' | 'past') => void;
  programSubTabCounts: { upcoming: number; past: number };
}

export const HomeListHeader = memo(({
  activeTab, setActiveTab,
  myBookings, lessons, rentals, myMatches, myPrograms, myLeagues,
  isLoadingMatches, isLoadingPrograms, isLoadingLeagues,
  fetchMyMatches, fetchMyPrograms, fetchMyLeagues,
  selectedDate, setSelectedDate, courtsDropdown,
  selectedCourtId, setSelectedCourtId,
  sportsDropdown, selectedSportId, setSelectedSportId,
  courtTypesDropdown, selectedCourtTypeId, setSelectedCourtTypeId,
  courtMaterialsDropdown, selectedCourtMaterialId, setSelectedCourtMaterialId,
  lightsDropdown, selectedLightsId, setSelectedLightsId,
  overlayInstructorAvailability, setOverlayInstructorAvailability,
  reserveStatus, setReserveStatus,
  onFilterResetPress, onFilterPress,
  rentalsDropdown, levelDropdown, selectedLevelId, setSelectedLevelId,
  matchTypeDropdown, selectedMatchTypeId, setSelectedMatchTypeId,
  searchQuery, setSearchQuery,
  isListView, setIsListView,
  isAdmin,
  canManageReservation,
  clubInfo,
  onClubCheckinPress,
  onFamilyCheckinPress,
  isFamilyPlan,
  familyMembers,
  isInstructor, schedulingSubTab, setSchedulingSubTab,
  instructorLessons, instructorPrograms, instructorLeagues,
  reservationCounts,
  lessonSubTab, setLessonSubTab, lessonSubTabCounts,
  rentalSubTab, setRentalSubTab, rentalSubTabCounts,
  bookingSubTab, setBookingSubTab, bookingSubTabCounts,
  leagueSubTab, setLeagueSubTab, leagueSubTabCounts,
  programSubTab, setProgramSubTab, programSubTabCounts,
}: HomeListHeaderProps) => {
  const { t } = useTranslation();
  const tabScrollRef = useRef<any>(null);
  const lastScrolledTab = useRef<string | null>(null);

  // Admin has hidden court selection for this facility — plain members can't
  // switch to the calendar, so hide the toggle that would let them try.
  const isCourtSelectionGated = !!clubInfo?.hideCourtSelection && !isAdmin && !isInstructor;

  const ALL_TABS: { key: ActiveTab; title: string; count: number; onPress: () => void }[] = [
    { key: 'bookings', title: 'My bookings', count: reservationCounts?.courts ?? (myBookings?.filter((x: any) => x?.status !== -1).length || 0), onPress: () => setActiveTab('bookings') },
    { key: 'lessons', title: 'Lessons', count: reservationCounts?.lessons ?? (lessons?.data?.filter((x: any) => x?.status !== -1).length || 0), onPress: () => setActiveTab('lessons') },
    { key: 'rentals', title: 'Rentals', count: reservationCounts?.rentals ?? (rentals?.data?.filter((x: any) => x?.status !== -1).length || 0), onPress: () => setActiveTab('rentals') },
    { key: 'matches', title: 'My Matches', count: myMatches?.length || 0, onPress: () => { setActiveTab('matches'); if (myMatches.length === 0 && !isLoadingMatches) fetchMyMatches(); } },
    { key: 'programs', title: 'My Programs', count: isAdmin ? (myPrograms?.length || 0) : programSubTabCounts.upcoming, onPress: () => { setActiveTab('programs'); if (myPrograms.length === 0 && !isLoadingPrograms) fetchMyPrograms(); } },
    { key: 'leagues', title: 'My Leagues', count: myLeagues?.length || 0, onPress: () => { setActiveTab('leagues'); if (myLeagues.length === 0 && !isLoadingLeagues) fetchMyLeagues(); } },
  ];

  
  const baseTabs = canManageReservation && !isInstructor
    ? ALL_TABS
        .filter(tab => tab.key === 'bookings' || tab.key === 'lessons' || tab.key === 'rentals')
        .map(tab => (tab.key === 'bookings' ? { ...tab, title: 'Courts' } : tab))
 
    : ALL_TABS
        .map(tab => ({
          ...tab,
          count: (tab.key === 'bookings' || tab.key === 'lessons' || tab.key === 'rentals') ? 0 : tab.count,
          title:
            tab.key === 'bookings' ? 'My Court Reservations' :
              tab.key === 'lessons' ? 'My Lessons' :
              tab.key === 'rentals' ? 'My Rentals Reservations' :
                tab.title,
        }));

  // Instructors (roleId 9) get an extra "Schedulings" top-tab alongside the rest.
  const schedulingCount =
    (instructorLessons?.length || 0) +
    (instructorPrograms?.length || 0) +
    (instructorLeagues?.length || 0);
  const TABS = isInstructor
    ? [
        {
          key: 'schedulings' as ActiveTab,
          title: 'Schedulings',
          count: schedulingSubTab === 'all' ? schedulingCount : 0,
          onPress: () => setActiveTab('schedulings'),
        },
        ...baseTabs,
      ]
    : baseTabs;

  const SCHEDULING_SUBTABS: { key: SchedulingSubTab; title: string; count: number }[] = [
    { key: 'all', title: 'All', count: schedulingCount },
    { key: 'lessons', title: 'Lessons', count: instructorLessons?.length || 0 },
    { key: 'programs', title: 'Programs', count: instructorPrograms?.length || 0 },
    { key: 'leagues', title: 'Leagues', count: instructorLeagues?.length || 0 },
  ];

  const isReservationAdmin = canManageReservation && !isInstructor;

  const LESSON_SUBTABS: SubTabItem<'upcoming' | 'requested' | 'past'>[] = isReservationAdmin
    ? [
      { key: 'upcoming', title: t('upcoming'), count: lessonSubTabCounts.upcoming },
      { key: 'past', title: t('past'), count: lessonSubTabCounts.past },
    ]
    : [
      { key: 'upcoming', title: t('upcoming'), count: lessonSubTabCounts.upcoming },
      { key: 'requested', title: t('requested'), count: lessonSubTabCounts.requested },
      { key: 'past', title: t('past_lessons'), count: lessonSubTabCounts.past },
    ];

  const RENTAL_SUBTABS: SubTabItem<'upcoming' | 'past'>[] = [
    { key: 'upcoming', title: t('upcoming'), count: rentalSubTabCounts.upcoming },
    { key: 'past', title: t('past'), count: rentalSubTabCounts.past },
  ];

  const BOOKING_SUBTABS: SubTabItem<'upcoming' | 'past'>[] = [
    { key: 'upcoming', title: t('upcoming'), count: bookingSubTabCounts.upcoming },
    { key: 'past', title: t('past'), count: bookingSubTabCounts.past },
  ];

  const LEAGUE_SUBTABS: SubTabItem<'upcoming' | 'past'>[] = [
    { key: 'upcoming', title: t('upcoming'), count: leagueSubTabCounts.upcoming },
    { key: 'past', title: t('past'), count: leagueSubTabCounts.past },
  ];

  const PROGRAM_SUBTABS: SubTabItem<'upcoming' | 'past'>[] = [
    { key: 'upcoming', title: t('upcoming'), count: programSubTabCounts.upcoming },
    { key: 'past', title: t('past'), count: programSubTabCounts.past },
  ];

 

  return (
    <View style={{ backgroundColor: '#fff' }}>
      <FlatList
        ref={tabScrollRef}
        data={TABS}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={item => item.key}
        style={{ marginTop: normalize(8), marginHorizontal: normalize(16) }}
        contentContainerStyle={{ height: normalize(56) }}
        onScrollToIndexFailed={() => { }}
        renderItem={({ item }) => (
          <TopTab
            title={item.title}
            count={item.count}
            isRentalsActive={activeTab === item.key}
            onPress={item.onPress}
            style={{}}
          />
        )}
      />

      {activeTab === 'schedulings' ? (
        <FlatList
          data={SCHEDULING_SUBTABS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={item => item.key}
          style={{ marginVertical: normalize(8), marginHorizontal: normalize(16) }}
          contentContainerStyle={{ gap: normalize(8), alignItems: 'center' }}
          renderItem={({ item }) => {
            const active = schedulingSubTab === item.key;
            return (
              <Pressable
                onPress={() => setSchedulingSubTab(item.key)}
                style={[styles.pill, active ? styles.pillActive : styles.pillInactive]}>
                <Text style={[styles.pillTxt, active ? styles.pillTxtActive : styles.pillTxtInactive]}>
                  {item.title}{item.count ? ` (${item.count})` : ''}
                </Text>
              </Pressable>
            );
          }}
        />
      ) : (
        <>
          {activeTab === 'bookings' ? (
            <SubTabPills data={BOOKING_SUBTABS} activeKey={bookingSubTab} onSelect={setBookingSubTab} />
          ) : activeTab === 'lessons' ? (
            <SubTabPills data={LESSON_SUBTABS} activeKey={lessonSubTab} onSelect={setLessonSubTab} />
          ) : activeTab === 'rentals' ? (
            <SubTabPills data={RENTAL_SUBTABS} activeKey={rentalSubTab} onSelect={setRentalSubTab} />
          ) : isAdmin ? null : activeTab === 'leagues' ? (
            <SubTabPills data={LEAGUE_SUBTABS} activeKey={leagueSubTab} onSelect={setLeagueSubTab} />
          ) : activeTab === 'programs' ? (
            <SubTabPills data={PROGRAM_SUBTABS} activeKey={programSubTab} onSelect={setProgramSubTab} />
          ) : null}
          <View style={styles.filterContainer}>
          <RectButton style={styles.filterBtn} onPress={() => {
            SheetManager.show('reservation-filter-sheet', {
              payload: {
                setSelectedDate, selectedDate, courtsDropdown, setSelectedCourtId, selectedCourtId,
                sportsDropdown, selectedSportId, setSelectedSportId,
                courtTypesDropdown, selectedCourtTypeId, setSelectedCourtTypeId,
                courtMaterialsDropdown, selectedCourtMaterialId, setSelectedCourtMaterialId,
                lightsDropdown, selectedLightsId, setSelectedLightsId,
                overlayInstructorAvailability, setOverlayInstructorAvailability,
                reserveStatus, setReserveStatus, onFilterResetPress, onFilterPress,
                isListView,

                ...(!(canManageReservation && !isInstructor) ? {
                  activeTab, rentalsDropdown, levelDropdown, selectedLevelId, setSelectedLevelId,
                  matchTypeDropdown, selectedMatchTypeId, setSelectedMatchTypeId,
                } : {}),
              }
            });
          }}>
            <FiltersSvg style={{}} />
            <Text style={styles.filterTxt}>{t('filters')}</Text>
          </RectButton>
          {activeTab !== 'rentals' && !isCourtSelectionGated ? (
            <HeaderRight
              style={{ width: 150, justifyContent: 'flex-end' }}
              onPress={() => setIsListView(!isListView)}
              title={t(isListView ? 'calendar_view' : 'list_view')}
              icon={isListView ? <ProgramCalendarSvg color={myColors.primary} /> : <ListViewSvg />}
            />
          ) : null}
          </View>
        </>
      )}

      {(activeTab === 'bookings' || activeTab === 'lessons') && (
        <View style={styles.searchContainer}>
          <SearchSvg width={normalize(18)} height={normalize(18)} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search name or ID"
            placeholderTextColor={myColors.neutral70}
          />
        </View>
      )}

      {!isAdmin && activeTab !== 'schedulings' && activeTab !== 'rentals' ? (
        <View style={styles.memberCheckinRow}>
          <RectButton style={styles.clubCheckinBtn} onPress={onClubCheckinPress}>
            <View style={styles.clubCheckinIcon}>
              <Scanner color={myColors.white} width={normalize(21.5)} height={normalize(21.5)} />
            </View>
            <Text style={styles.clubCheckinTxt}>Club Check-in</Text>
          </RectButton>

          {isFamilyPlan ? (
            <RectButton style={styles.familyCheckinBtn} onPress={onFamilyCheckinPress}>
              {(() => {
                const avatarList = familyMembers.length > 0 ? familyMembers.slice(0, 2) : [null, null];
                return (
                  <View style={styles.familyCheckinAvatars}>
                    {avatarList.map(
                      (member, idx) =>
                        member?.profileImage ? (
                          <FastImage
                            key={member.id}
                            style={[
                              styles.familyCheckinAvatar,
                              idx === 0 && avatarList.length > 1 && { marginRight: -normalize(10) },
                            ]}
                            source={{ uri: member.profileImage }}
                          />
                        ) : (
                          <View
                            key={member?.id ?? idx}
                            style={[
                              styles.familyCheckinAvatar,
                              styles.familyCheckinAvatarPlaceholder,
                              idx === 0 && avatarList.length > 1 && { marginRight: -normalize(10) },
                            ]}>
                            <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                          </View>
                        ),
                    )}
                  </View>
                );
              })()}
              <Text style={styles.familyCheckinTxt}>Check-in Family Members</Text>
            </RectButton>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const HomeListView: React.FC<HomeListViewProps> = ({
  myUserId,
  activeTab,
  isAdmin,
  myBookings,
  lessons,
  rentals,
  myMatches,
  myPrograms,
  myLeagues,
  myBookingsTotal,
  isLoadingReservation,
  isLoadingLessons,
  isLoadingRentals,
  isLoading,
  isLoadingMatches,
  isLoadingPrograms,
  isLoadingLeagues,
  fetchData,
  fetchMyMatches,
  fetchMyPrograms,
  fetchMyLeagues,
  refetchLessons,
  refetchRentals,
  setIsResDetail,
  setSelectedRes,
  setIsResDetailRental,
  setSelectedResRental,
  onLoadMoreBookings,
  isLoadingMoreBookings,
  onListScroll,
  listHeader,
  schedulingSubTab,
  instructorLessons,
  instructorPrograms,
  instructorLeagues,
  isLoadingInstructorLessons,
  isLoadingInstructorPrograms,
  isLoadingInstructorLeagues,
  fetchInstructorLessons,
  fetchInstructorPrograms,
  fetchInstructorLeagues,
  searchQuery,
  lessonSubTab,
  lessonWaitlist,
  isLoadingLessonWaitlist,
  bookingSubTab,
  leagueSubTab,
  programSubTab,
}) => {
  const globalStyles = useGlobalStyles();

  // Loading flag for the active Schedulings sub-tab ("all" waits on all three).
  const isSchedulingLoading = useMemo(() =>
    schedulingSubTab === 'lessons' ? isLoadingInstructorLessons :
      schedulingSubTab === 'programs' ? isLoadingInstructorPrograms :
        schedulingSubTab === 'leagues' ? isLoadingInstructorLeagues :
          (isLoadingInstructorLessons || isLoadingInstructorPrograms || isLoadingInstructorLeagues),
    [schedulingSubTab, isLoadingInstructorLessons, isLoadingInstructorPrograms, isLoadingInstructorLeagues],
  );

  const isCurrentTabLoading = useMemo(() =>
    activeTab === 'schedulings' ? isSchedulingLoading :
      activeTab === 'bookings' ? (isLoadingReservation || isLoading) :
        activeTab === 'lessons' ? (lessonSubTab === 'requested' ? !!isLoadingLessonWaitlist : isLoadingLessons) :
          activeTab === 'rentals' ? isLoadingRentals :
            activeTab === 'matches' ? isLoadingMatches :
              activeTab === 'programs' ? isLoadingPrograms :
                isLoadingLeagues,
    [activeTab, lessonSubTab, isSchedulingLoading, isLoadingReservation, isLoading, isLoadingLessons, isLoadingLessonWaitlist, isLoadingRentals, isLoadingMatches, isLoadingPrograms, isLoadingLeagues],
  );

  // Schedulings items are tagged with __kind so the renderer picks the right card.
  const schedulingData = useMemo(() => {
    const lessons = (instructorLessons ?? []).map((x: any) => ({ ...x, __kind: 'lesson' }));
    const programs = (instructorPrograms ?? []).map((x: any) => ({ ...x, __kind: 'program' }));
    const leagues = (instructorLeagues ?? []).map((x: any) => ({ ...x, __kind: 'league' }));
    return schedulingSubTab === 'lessons' ? lessons :
      schedulingSubTab === 'programs' ? programs :
        schedulingSubTab === 'leagues' ? leagues :
          [...lessons, ...programs, ...leagues];
  }, [schedulingSubTab, instructorLessons, instructorPrograms, instructorLeagues]);

  const listData = useMemo(() => {
    let items =
      activeTab === 'schedulings' ? schedulingData :
        activeTab === 'bookings' ? myBookings :
          activeTab === 'lessons' ? (lessonSubTab === 'requested' ? lessonWaitlist : lessons?.data) :
            activeTab === 'rentals' ? rentals?.data :
              activeTab === 'matches' ? myMatches :
                activeTab === 'programs' ? myPrograms :
                  myLeagues;
   
    if (activeTab === 'bookings' && isAdmin) {
      const todayStart = moment().startOf('day').valueOf();
      items = (items ?? []).filter((item: any) =>
        bookingSubTab === 'past'
          ? item.status === -1 || moment(item.startTime).valueOf() < todayStart
          : item.status !== -1 && moment(item.startTime).valueOf() >= todayStart,
      );
    } else if (activeTab === 'bookings') {
      const now = Date.now();
      items = (items ?? []).filter((item: any) =>
        bookingSubTab === 'past' ? isPastReservation(item, now) : isUpcomingReservation(item, now),
      );
    }
    if (activeTab === 'leagues' && !isAdmin) {
      const now = moment().unix();
      items = (items ?? []).filter((item: any) =>
        leagueSubTab === 'past'
          ? (item?.endDate ?? item?.startDate) < now
          : (item?.endDate ?? item?.startDate) >= now,
      );
    }
    if (activeTab === 'programs' && !isAdmin) {
      const now = moment().unix();
      items = (items ?? []).filter((item: any) =>
        isProgramPast(item, now, myUserId) === (programSubTab === 'past'),
      );
    }
    if (searchQuery && (activeTab === 'bookings' || activeTab === 'lessons' || activeTab === 'rentals')) {
      const userInfoList = activeTab === 'rentals' ? (rentals as any)?.config?.userInfo : undefined;
      items = (items ?? []).filter((item: any) => matchesSearch(item, searchQuery, userInfoList));
    }
    if (!isCurrentTabLoading && !items?.length) return [{ type: '__empty__' }];
    return items ?? [];
  }, [activeTab, isCurrentTabLoading, schedulingData, myBookings, lessons?.data, rentals, myMatches, myPrograms, myLeagues, searchQuery, lessonSubTab, lessonWaitlist, isAdmin, bookingSubTab, leagueSubTab, programSubTab, myUserId]);

  const listRefreshing = useMemo(
    () =>
      activeTab === 'schedulings' ? isSchedulingLoading :
        activeTab === 'bookings' ? isLoading :
          activeTab === 'lessons' ? (lessonSubTab === 'requested' ? !!isLoadingLessonWaitlist : isLoadingLessons) :
            activeTab === 'rentals' ? isLoadingRentals :
              activeTab === 'matches' ? isLoadingMatches :
                activeTab === 'programs' ? isLoadingPrograms :
                  isLoadingLeagues,
    [activeTab, lessonSubTab, isSchedulingLoading, isLoading, isLoadingLessons, isLoadingLessonWaitlist, isLoadingRentals, isLoadingMatches, isLoadingPrograms, isLoadingLeagues],
  );

  const onRefresh = useCallback(() => {
    if (activeTab === 'schedulings') {
      if (schedulingSubTab === 'lessons' || schedulingSubTab === 'all') fetchInstructorLessons();
      if (schedulingSubTab === 'programs' || schedulingSubTab === 'all') fetchInstructorPrograms();
      if (schedulingSubTab === 'leagues' || schedulingSubTab === 'all') fetchInstructorLeagues();
    }
    else if (activeTab === 'bookings') fetchData();
    else if (activeTab === 'matches') fetchMyMatches();
    else if (activeTab === 'lessons') refetchLessons();
    else if (activeTab === 'rentals') refetchRentals();
    else if (activeTab === 'programs') fetchMyPrograms();
    else fetchMyLeagues();
  }, [activeTab, schedulingSubTab, fetchInstructorLessons, fetchInstructorPrograms, fetchInstructorLeagues, fetchData, fetchMyMatches, refetchLessons, refetchRentals, fetchMyPrograms, fetchMyLeagues]);

  const fetchDataRef = useRef(fetchData);
  fetchDataRef.current = fetchData;
  const stableFetchData = useCallback(() => fetchDataRef.current(), []);

  const refetchLessonsRef = useRef(refetchLessons);
  refetchLessonsRef.current = refetchLessons;
  const stableRefetchLessons = useCallback(() => refetchLessonsRef.current(), []);

  const fetchMyMatchesRef = useRef(fetchMyMatches);
  fetchMyMatchesRef.current = fetchMyMatches;
  const stableFetchMyMatches = useCallback(() => fetchMyMatchesRef.current(), []);

  const fetchMyProgramsRef = useRef(fetchMyPrograms);
  fetchMyProgramsRef.current = fetchMyPrograms;
  const stableFetchMyPrograms = useCallback(() => fetchMyProgramsRef.current(), []);

  const fetchMyLeaguesRef = useRef(fetchMyLeagues);
  fetchMyLeaguesRef.current = fetchMyLeagues;
  const stableFetchMyLeagues = useCallback(() => fetchMyLeaguesRef.current(), []);

  const fetchInstructorLessonsRef = useRef(fetchInstructorLessons);
  fetchInstructorLessonsRef.current = fetchInstructorLessons;
  const stableFetchInstructorLessons = useCallback(() => fetchInstructorLessonsRef.current(), []);

  const fetchInstructorProgramsRef = useRef(fetchInstructorPrograms);
  fetchInstructorProgramsRef.current = fetchInstructorPrograms;
  const stableFetchInstructorPrograms = useCallback(() => fetchInstructorProgramsRef.current(), []);

  const fetchInstructorLeaguesRef = useRef(fetchInstructorLeagues);
  fetchInstructorLeaguesRef.current = fetchInstructorLeagues;
  const stableFetchInstructorLeagues = useCallback(() => fetchInstructorLeaguesRef.current(), []);

  const stableSetDetail = useCallback((it: SetDetailParams) => {
    setIsResDetail(true);
    setSelectedRes(it);
  }, []);

  
  const stableSetDetailRental = useCallback((it: SetDetailParams) => {
    setSelectedResRental(it);
    setIsResDetailRental(true);
  }, []);

  const { t } = useTranslation();

  const renderItem = useCallback(({ item }: { item: any }) => {
    if (item.type === '__empty__') return <ListEmpty />;
    if (activeTab === 'schedulings') {
      // Instructor content is tagged with __kind and reuses the member cards.
      if (item.__kind === 'lesson') {
        return <LessonItem item={item} onRefetch={stableFetchInstructorLessons} onOpenDetail={stableSetDetail} />;
      } else if (item.__kind === 'program') {
        return <ProgramItem item={item} onRefresh={stableFetchInstructorPrograms} hideEnroll />;
      } else {
        return <LeagueItem item={item} onRefresh={stableFetchInstructorLeagues} hideEnroll />;
      }
    }
    if (activeTab === 'lessons') {
      if (lessonSubTab === 'requested') return <WaitlistItem item={item} />;
      return <LessonItem item={item} onRefetch={stableRefetchLessons} onOpenDetail={stableSetDetail} />;
    } else if (activeTab === 'rentals') {
      return (
        <RentalItem
          item={item}
          onRefetch={stableFetchData}
          onOpenDetail={stableSetDetailRental}
          userInfoList={(rentals as any)?.config?.userInfo}
        />
      );
    } else if (activeTab === 'bookings') {
      return <BookingItem item={item} onRefetch={stableFetchData} onOpenDetail={stableSetDetail} />;
    } else if (activeTab === 'matches') {
      return <MatchItem item={item} onUpdate={stableFetchMyMatches} onDelete={stableFetchMyMatches} />;
    } else if (activeTab === 'programs') {
      return <ProgramItem item={item} onRefresh={stableFetchMyPrograms} />;
    } else {
      return <LeagueItem item={item} onRefresh={stableFetchMyLeagues} />;
    }
  }, [activeTab, lessonSubTab, stableFetchData, stableRefetchLessons, stableSetDetail, stableSetDetailRental,
    stableFetchMyMatches, stableFetchMyPrograms, stableFetchMyLeagues, rentals,
    stableFetchInstructorLessons, stableFetchInstructorPrograms, stableFetchInstructorLeagues]);

  const keyExtractor = useCallback((item: any) =>
    item.type === '__empty__' ? '__empty__' : `${item.__kind ?? ''}-${item.id}`, []);

  const ListEmpty = useCallback(() => (
    <View style={globalStyles.emptyContainer}>
      {activeTab === 'rentals' ? <EmptyRentalBookingSvg /> : <EmptyBookingSvg />}
      <Text style={globalStyles.emptyTxt}>
        {activeTab === 'schedulings' ? t('schedulings_empty_text') :
          activeTab === 'programs' ? t('programs_empty_text') :
            activeTab === 'leagues' ? t('leagues_empty_text') :
              activeTab === 'matches' ? t('matches_empty_text') :
                activeTab === 'rentals' ? t('rentals_empty_text') :
                  activeTab === 'lessons' ? t('lessons_empty_text') :
                    t('booking_empty_text')}
      </Text>
    </View>
  ), [activeTab, globalStyles, t]);

  const ListFooter = useCallback(() =>
    (activeTab === 'bookings' || activeTab === 'lessons' || activeTab === 'rentals') && myBookingsTotal >= MY_BOOKINGS_LIMIT ? (
      <Pressable
        onPress={onLoadMoreBookings}
        style={{ alignItems: 'center', paddingVertical: normalize(12) }}>
        {isLoadingMoreBookings ? (
          <ActivityIndicator color={myColors.primary} />
        ) : (
          <Text style={{ color: myColors.primary, fontFamily: font[600], fontSize: normalize(14) }}>
            Load More
          </Text>
        )}
      </Pressable>
    ) : null,
    [activeTab, myBookingsTotal, isLoadingMoreBookings, onLoadMoreBookings],
  );

  return (
    <View style={styles.flatListContainer}>
      {isCurrentTabLoading && !listData.length ? (
        <>
          {listHeader}
          <ListSkeleton activeTab={activeTab} />
        </>
      ) : (
        <Animated.FlatList
          data={listData}
          refreshControl={
            <RefreshControl refreshing={listRefreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContent}
          renderItem={renderItem}
          ListHeaderComponent={listHeader}
          ListFooterComponent={ListFooter}
          onScroll={onListScroll}
          scrollEventThrottle={16}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  waitlistCard: {
    marginHorizontal: normalize(16),
    marginTop: normalize(12),
    padding: normalize(16),
    borderRadius: normalize(12),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral95,
  },
  waitlistHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  waitlistTitle: {
    flex: 1,
    marginRight: normalize(8),
    fontFamily: font[600],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  waitlistBadge: {
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(999),
  },
  waitlistBadgeTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
  },
  waitlistDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: normalize(10),
  },
  waitlistDetailLabel: {
    flexShrink: 0,
    marginRight: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  waitlistDetailValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: font[500],
    fontSize: normalize(13),
    lineHeight: normalize(19),
    color: myColors.neutral30,
  },
  waitlistFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(12),
  },
  waitlistMetaTxt: {
    flex: 1,
    marginRight: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  pill: {
    paddingHorizontal: normalize(18),
    paddingVertical: normalize(10),
    borderRadius: normalize(999),
  },
  pillActive: {
    backgroundColor: myColors.primary95,
  },
  pillInactive: {
    backgroundColor: myColors.neutral95,
  },
  pillTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
  },
  pillTxtActive: {
    color: myColors.primary,
  },
  pillTxtInactive: {
    color: myColors.neutral70,
  },
  subtabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    borderRadius: normalize(4),
  },
  subtabBadge: {
    minWidth: normalize(20),
    height: normalize(20),
    borderRadius: normalize(6),
    paddingHorizontal: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtabBadgeActive: {
    backgroundColor: myColors.primary,
  },
  subtabBadgeInactive: {
    backgroundColor: myColors.neutral40,
  },
  subtabBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(11),
    color: myColors.white,
  },
  filterContainer: {
    borderBottomWidth: 1,
    height: normalize(56),
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    borderBottomColor: myColors.neutral90,
    flexDirection: 'row',
  },
  filterBtn: {
    height: '100%',
    gap: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(10),
  },
  filterTxt: {
    textAlign: 'center',
    fontFamily: font[600],
    color: myColors.neutral,
    marginStart: normalize(8),
    textAlignVertical: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: normalize(16),
    marginTop: normalize(12),
    paddingHorizontal: normalize(14),
    height: normalize(44),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    gap: normalize(10),
  },
  searchInput: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral,
    padding: 0,
  },
  memberCheckinRow: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
    paddingBottom: normalize(12),
    gap: normalize(10),
  },
  clubCheckinBtn: {
    backgroundColor: myColors.primary,
    borderRadius: 28,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    paddingStart: normalize(4),
    paddingEnd: normalize(16),
    paddingVertical: normalize(8),
    shadowColor: '#595959',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 3,
  },
  clubCheckinIcon: {
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  clubCheckinTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.white,
  },
  familyCheckinBtn: {
    backgroundColor: myColors.white,
    borderRadius: 100,
    borderWidth: 1.5,
    borderColor: myColors.primary,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    paddingStart: normalize(12),
    paddingEnd: normalize(16),
    paddingVertical: normalize(8),
  },
  familyCheckinAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  familyCheckinAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: 2,
    borderColor: myColors.white,
  },
  familyCheckinAvatarPlaceholder: {
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  familyCheckinTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  flatListContainer: {
    flex: 1,
  },
  listContent: {
    paddingTop: normalize(0),
    paddingBottom: normalize(70),
  },
});

export default HomeListView;
