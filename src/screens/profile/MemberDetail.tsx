import moment from 'moment';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import Svg, { Path, Circle } from 'react-native-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SheetManager } from 'react-native-actions-sheet';
import { useTranslation } from 'react-i18next';
import TitleText from '../../components/TitleText';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import ChatsIcon from '../../assets/icons/svg/ChatsIcon';
import ClockIcon from '../../assets/icons/svg/ClockIcon';
import { BackSvg, ProgramCalendarSvg } from '../../assets/icons';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { getSportColors } from '../../constants/sportColors';
import Toast from 'react-native-toast-message';
import {
  addUserToEventAction,
  getLookingForPlayersAction,
  getMemberLeaguesAction,
  getMemberMatchesAction,
  getMemberMatchHistoryAction,
  getMemberRatingAction,
  getMemberTrophiesAction,
} from '../../services/V1/actions';
import { createChat } from '../../services/V1/Chat';

/**
 * Fully wired to real APIs: header, favorite heart, chat, stat cards, Recent
 * Matches, Leagues & Tournaments, Trophies, and Looking for Players.
 * MEMBER_STUB below is only a display fallback when no `member` route param
 * is passed (e.g. deep link), not a data source.
 */
const MEMBER_STUB = { fullName: 'Pro User 2223', gender: 'M', joinedDate: 'Nov 2 2025' };
const SPORT_TABS: { id: number; name: string; ratingKey: 'tennis' | 'pickleball' | 'squash' }[] = [
  { id: 1, name: 'Tennis', ratingKey: 'tennis' },
  { id: 2, name: 'Pickleball', ratingKey: 'pickleball' },
  { id: 4, name: 'Squash', ratingKey: 'squash' },
];
const GiftSvg = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path d="M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7c-1.5-3-5.5-4-5.5-1S12 7 12 7Zm0 0c1.5-3 5.5-4 5.5-1S12 7 12 7Z"
      stroke="#0F766E" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
const ShareSvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Circle cx={18} cy={5} r={3} stroke={myColors.primary} strokeWidth={1.5} />
    <Circle cx={6} cy={12} r={3} stroke={myColors.primary} strokeWidth={1.5} />
    <Circle cx={18} cy={19} r={3} stroke={myColors.primary} strokeWidth={1.5} />
    <Path d="m8.6 10.5 6.8-3.9M8.6 13.5l6.8 3.9" stroke={myColors.primary} strokeWidth={1.5} />
  </Svg>
);
const PersonRemoveSvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Circle cx={9} cy={7} r={3.5} stroke={myColors.primary} strokeWidth={1.5} />
    <Path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M17 8l4 4m0-4-4 4"
      stroke={myColors.primary} strokeWidth={1.5} strokeLinecap="round" />
  </Svg>
);
const ShieldSvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Path d="M12 2 4 5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V5l-8-3Z" stroke={myColors.neutral40} strokeWidth={1.5} strokeLinejoin="round" />
    <Path d="m9 12 2 2 4-4" stroke={myColors.neutral40} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
const PulseSvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Path d="M2 12h4l2 7 4-14 2 7h8" stroke={myColors.neutral40} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
const TrophySvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z" stroke={myColors.neutral40} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" stroke={myColors.neutral40} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const MEDAL_COLORS = [
  { ring: '#FFBC00', inner: '#FFD965', text: '#EB8F00' },
  { ring: '#CBCBCB', inner: '#EBEBEB', text: '#969696' },
  { ring: '#E39D6B', inner: '#FFC499', text: '#BC7644' },
];
const getMedalColors = (rank: any) => MEDAL_COLORS[(rank ?? 1) - 1] ?? MEDAL_COLORS[2];

type DetailTab = 'overview' | 'matches' | 'leagues';

const StatCard = ({
  icon,
  label,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) => (
  <View style={styles.statCard}>
    <View style={styles.statCardHeader}>
      <View style={styles.statCardLabelRow}>
        {icon}
        <TitleText color={myColors.neutral60} size={11} weight={600}>
          {label.toUpperCase()}
        </TitleText>
      </View>
      <View style={styles.infoBtn}>
        <TitleText color={myColors.primary} weight={800} size={12} lh={14} style={styles.infoBtnText}>
          i
        </TitleText>
      </View>
    </View>
    {children}
  </View>
);

const EmptyState = ({ text }: { text: string }) => (
  <View style={styles.emptyState}>
    <View style={styles.emptyIconWrap}>
      <TrophySvg />
    </View>
    <TitleText color={myColors.neutral60} size={13} weight={600}>
      {text}
    </TitleText>
  </View>
);

const LeaguesSection = ({
  leagues,
  loading,
  sports,
  navigation,
}: {
  leagues: any[];
  loading: boolean;
  sports: any[];
  navigation: any;
}) => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();

  if (loading) {
    return (
      <View style={styles.emptyState}>
        <ActivityIndicator color={myColors.primary} />
      </View>
    );
  }
  if (leagues.length === 0) {
    return <EmptyState text={t('not_in_leagues')} />;
  }
  return (
    <View style={styles.sectionCard}>
      {leagues.map((l: any, idx: number) => {
        const sportName = sports?.find((s: any) => s.id === l.sportId)?.name ?? t('sport');
        const typeLabel =
          l.leagueType === 'tournament' ? t('tournament') : l.leagueType === 'ladder' ? t('ladder') : t('league');
        const detailRoute =
          l.leagueType === 'tournament' ? 'TournamentDetail' : l.leagueType === 'ladder' ? 'LadderDetail' : 'LeagueDetail';
        const teamSizeLabel =
          String(l.teamSize) === '1' ? t('singles') : String(l.teamSize) === '2' ? t('doubles') : null;
        const hasStart = l.startDateString && moment(l.startDateString).isValid();
        const dateRange = hasStart
          ? `${moment(l.startDateString).format('MMM DD, YYYY')} - ${
              l.endDateString ? moment(l.endDateString).format('MMM DD, YYYY') : ''
            }`
          : t('not_set_yet');
        return (
          <React.Fragment key={l.id}>
            <Pressable style={styles.leagueRow} onPress={() => navigation.navigate(detailRoute, { id: l.id })}>
              <TitleText color={myColors.neutral30} weight={700} size={14}>
                {l.name}
              </TitleText>
              <View style={styles.chipRow}>
                <View style={styles.chip}>
                  <TitleText color={myColors.neutral40} size={11} weight={700}>
                    {sportName}
                  </TitleText>
                </View>
                <View style={styles.chip}>
                  <TitleText color={myColors.neutral40} size={11} weight={700}>
                    {typeLabel}
                  </TitleText>
                </View>
                {l.tournamentType === 'calcutta' && (
                  <View style={styles.chip}>
                    <TitleText color={myColors.neutral40} size={11} weight={700}>
                      {t('calcutta')}
                    </TitleText>
                  </View>
                )}
                {!!teamSizeLabel && (
                  <View style={styles.chip}>
                    <TitleText color={myColors.neutral40} size={11} weight={700}>
                      {teamSizeLabel}
                    </TitleText>
                  </View>
                )}
              </View>
              <TitleText color={myColors.neutral60} size={12}>
                {dateRange}
              </TitleText>
            </Pressable>
            {idx < leagues.length - 1 && <View style={globalStyles.line} />}
          </React.Fragment>
        );
      })}
    </View>
  );
};

const MemberDetail = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { clubInfo, sports } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);
  const currentUserId = userInfo?.userId ?? userInfo?.id;

  const member = route.params?.member;
  const fullName = member?.fullName || MEMBER_STUB.fullName;
  const genderRaw = member?.gender;
  const gender = (typeof genderRaw === 'string' ? genderRaw : genderRaw?.code) || MEMBER_STUB.gender;
  const joinedText = member?.joinedText || `${t('joined')}: ${MEMBER_STUB.joinedDate}`;

  const [tab, setTab] = useState<DetailTab>('overview');
  const [selectedSportId, setSelectedSportId] = useState<number>(SPORT_TABS[0].id);
  const [matchType, setMatchType] = useState<'singles' | 'doubles'>('singles');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [ratingStats, setRatingStats] = useState<any>(null);
  const [matchHistory, setMatchHistory] = useState<any[] | null>(null);
  const [matchHistoryLoading, setMatchHistoryLoading] = useState(true);
  const [rawMatches, setRawMatches] = useState<any>(null);

  const selectedSport = SPORT_TABS.find(s => s.id === selectedSportId) ?? SPORT_TABS[0];

  // Per-(sport, matchType) cache so flipping back to a combo already viewed
  // this session (e.g. Tennis -> Pickleball -> Tennis) reads from memory
  // instead of re-hitting the network.
  const ratingCacheRef = useRef<Map<string, any>>(new Map());
  const matchHistoryCacheRef = useRef<Map<string, any[]>>(new Map());

  // Rating + match-history share the same (sport, matchType) trigger, so they're
  // fetched together, debounced (rapid sport/type taps collapse into one
  // network round-trip), and the in-flight request is actually aborted — not
  // just ignored — when the selection changes again before it resolves.
  useEffect(() => {
    if (!member?.id) return;
    const cacheKey = `${selectedSport.ratingKey}-${matchType}`;
    const cachedRating = ratingCacheRef.current.get(cacheKey);
    const cachedHistory = matchHistoryCacheRef.current.get(cacheKey);

    setRatingStats(cachedRating ?? null);
    if (cachedHistory) {
      setMatchHistory(cachedHistory);
      setMatchHistoryLoading(false);
    } else {
      setMatchHistoryLoading(true);
    }

    if (cachedRating !== undefined && cachedHistory !== undefined) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (cachedRating === undefined) {
        getMemberRatingAction({
          userId: member.id,
          sport: selectedSport.ratingKey,
          matchType,
          signal: controller.signal,
        })
          .then(res => {
            ratingCacheRef.current.set(cacheKey, res);
            setRatingStats(res);
          })
          .catch(() => {});
      }
      if (cachedHistory === undefined) {
        getMemberMatchHistoryAction({
          userId: member.id,
          sport: selectedSport.ratingKey,
          matchType,
          limit: 10,
          page: 0,
          signal: controller.signal,
        })
          .then(res => {
            const list = Array.isArray(res) ? res : res?.data ?? [];
            matchHistoryCacheRef.current.set(cacheKey, list);
            setMatchHistory(list);
            setMatchHistoryLoading(false);
          })
          .catch(() => {});
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [member?.id, selectedSport.ratingKey, matchType]);

  const [rawMatchesRequested, setRawMatchesRequested] = useState(false);

  // Fallback (raw past reservations) is only fetched the first time the
  // graded match history actually comes back empty — not in parallel on every
  // load — since it's wasted bandwidth whenever graded history exists.
  useEffect(() => {
    if (!member?.id || matchHistoryLoading || (matchHistory?.length ?? 0) > 0 || rawMatchesRequested) return;
    setRawMatchesRequested(true);
    const controller = new AbortController();
    getMemberMatchesAction({ userId: member.id, limit: 25, page: 0, signal: controller.signal })
      .then(res => setRawMatches(res))
      .catch(() => {});
    return () => controller.abort();
  }, [member?.id, matchHistoryLoading, matchHistory, rawMatchesRequested]);

  const [leaguesRaw, setLeaguesRaw] = useState<any[] | null>(null);
  const [leaguesLoading, setLeaguesLoading] = useState(true);

  useEffect(() => {
    if (!member?.id) return;
    const controller = new AbortController();
    setLeaguesLoading(true);
    getMemberLeaguesAction({ userId: member.id, signal: controller.signal })
      .then(res => {
        setLeaguesRaw(res?.data ?? []);
        setLeaguesLoading(false);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [member?.id]);

  const leagues = useMemo(() => {
    const now = moment();
    return (leaguesRaw ?? []).filter(
      (l: any) => !l.endDateString || moment(l.endDateString).isSameOrAfter(now, 'day'),
    );
  }, [leaguesRaw]);

  const [trophies, setTrophies] = useState<any[]>([]);
  const [trophiesLoading, setTrophiesLoading] = useState(true);
  const [showAllTrophies, setShowAllTrophies] = useState(false);

  useEffect(() => {
    if (!member?.id) return;
    const controller = new AbortController();
    setTrophiesLoading(true);
    getMemberTrophiesAction({ userId: member.id, signal: controller.signal })
      .then(res => {
        setTrophies(Array.isArray(res) ? res : res?.data ?? []);
        setTrophiesLoading(false);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [member?.id]);

  const visibleTrophies = showAllTrophies ? trophies : trophies.slice(0, 2);

  const [lookingForPlayers, setLookingForPlayers] = useState<any[]>([]);
  const [lfpLoading, setLfpLoading] = useState(true);
  const [joiningMatchId, setJoiningMatchId] = useState<number | null>(null);

  const loadLookingForPlayers = (signal?: AbortSignal) => {
    if (!member?.id) return;
    getLookingForPlayersAction({ userId: member.id, signal })
      .then(res => {
        setLookingForPlayers(res?.data ?? []);
        setLfpLoading(false);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!member?.id) return;
    const controller = new AbortController();
    setLfpLoading(true);
    loadLookingForPlayers(controller.signal);
    return () => controller.abort();
  }, [member?.id]);

  const joinLookingForPlayersMatch = async (item: any) => {
    if (!currentUserId) return;
    setJoiningMatchId(item.id);
    try {
      const res = await addUserToEventAction({ userIds: [currentUserId], eventId: item.id });
      if (res?.error) {
        Toast.show({ type: 'error', text1: res.error });
      } else {
        Toast.show({ type: 'success', text2: t('joined_match') });
        loadLookingForPlayers();
      }
    } finally {
      setJoiningMatchId(null);
    }
  };

  const showPrimaryMatches = matchHistoryLoading || (matchHistory?.length ?? 0) > 0;

  const fallbackMatches = useMemo(() => {
    const rows = rawMatches?.data ?? [];
    const userInfo = rawMatches?.config?.userInfo ?? [];
    const selectedTeamSize = matchType === 'doubles' ? 2 : 1;
    const now = moment();
    return rows
      .filter(
        (m: any) =>
          m.endDateString &&
          moment(m.endDateString).isBefore(now) &&
          m.sportId == selectedSport.id &&
          m.teamSize == selectedTeamSize,
      )
      .sort((a: any, b: any) => moment(b.endDateString).valueOf() - moment(a.endDateString).valueOf())
      .slice(0, 3)
      .map((m: any) => {
        const opponentEvent = (m.userEvents ?? []).find((ue: any) => String(ue.userId) !== String(member?.id));
        const opponentInfo = userInfo.find((u: any) => u.id === opponentEvent?.userId);
        return {
          id: String(m.id ?? `${m.startDateString}-${opponentEvent?.userId}`),
          date: m.startDateString,
          sportId: m.sportId,
          opponentName: opponentInfo
            ? `${opponentInfo.firstName ?? ''} ${opponentInfo.lastName ?? ''}`.trim()
            : undefined,
          opponentAvatar: opponentInfo?.profileImage,
          playerScore: undefined,
          opponentScore: undefined,
          result: undefined,
          ratingChange: undefined,
        };
      });
  }, [rawMatches, selectedSport.id, matchType, member?.id]);

  const recentMatches = useMemo(() => {
    if (showPrimaryMatches) {
      return (matchHistory ?? []).map((m: any) => ({
        id: String(m.id),
        date: m.date,
        sportId: m.sportId,
        sportName: m.sportName,
        opponentName: m.opponent?.name,
        opponentAvatar: m.opponent?.profileImage,
        playerScore: m.playerScore,
        opponentScore: m.opponentScore,
        result: m.result,
        ratingChange: m.ratingChange,
      }));
    }
    return fallbackMatches;
  }, [showPrimaryMatches, matchHistory, fallbackMatches]);

  const startChat = async () => {
    if (!member?.id || !clubInfo?.id) return;
    setIsChatLoading(true);
    try {
      const res = await createChat({
        participants: [{ userId: member.id }],
        facilityId: clubInfo.id,
        messages: undefined,
        eventId: undefined,
      });
      const chatId = res?.data?._id;
      if (chatId) {
        navigation.navigate('MessageIndex', { id: chatId });
      }
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.headerBg}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <BackSvg />
          </Pressable>

          {member?.avatar ? (
            <FastImage style={styles.avatarWrap} source={{ uri: member.avatar }} />
          ) : (
            <View style={styles.avatarWrap}>
              <ProfilePlaceholder width={normalize(100)} height={normalize(100)} />
            </View>
          )}

          <View style={styles.nameRow}>
            <TitleText color={myColors.neutral30} weight={700} size={20} lh={26}>
              {fullName}
            </TitleText>
            {!!gender && (
              <View style={styles.genderBadge}>
                <TitleText color={myColors.neutral30} weight={700} size={12}>
                  {gender}
                </TitleText>
              </View>
            )}
          </View>
          <TitleText color={myColors.neutral60} size={13}>
            {joinedText}
          </TitleText>

          <View style={styles.actionsRow}>
            <Pressable style={styles.giftBtn}>
              <GiftSvg />
              <TitleText color="#0F766E" weight={600} size={13}>
                {t('gift_guest_passes')}
              </TitleText>
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() =>
                SheetManager.show('do-not-match-list-sheet', {
                  payload: { facilityId: clubInfo?.id, currentUserId },
                })
              }>
              <PersonRemoveSvg />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() =>
                SheetManager.show('share-profile-sheet', {
                  payload: {
                    shareUrl: `https://uat.courtmatch.ai/facility/members/profile?id=${member?.id}`,
                    memberName: fullName,
                  },
                })
              }>
              <ShareSvg />
            </Pressable>
            <Pressable style={styles.iconBtn} disabled={isChatLoading} onPress={startChat}>
              <ChatsIcon width={16} height={16} />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}>
            {(
              [
                { key: 'overview', label: t('overview') },
                { key: 'matches', label: `${t('matches')} (0)` },
                { key: 'leagues', label: `${t('leagues_and_tournaments')} (${leagues.length})` },
              ] as { key: DetailTab; label: string }[]
            ).map((item, idx, arr) => (
              <Pressable
                key={item.key}
                style={[
                  styles.tabBtn,
                  tab === item.key && styles.tabBtnActive,
                  idx === 0 && styles.tabBtnFirst,
                  idx === arr.length - 1 && styles.tabBtnLast,
                ]}
                onPress={() => setTab(item.key)}>
                <TitleText
                  color={tab === item.key ? myColors.primary : myColors.neutral70}
                  weight={600}
                  size={14}
                  numberOfLines={1}>
                  {item.label}
                </TitleText>
              </Pressable>
            ))}
          </ScrollView>

          {tab === 'overview' ? (
            <>
              <View style={styles.sportChipsRow}>
                {SPORT_TABS.map(sport => {
                  const active = sport.id === selectedSportId;
                  const sc = getSportColors(sport.id);
                  return (
                    <Pressable
                      key={sport.id}
                      style={[
                        styles.sportChip,
                        active && { backgroundColor: sc.bg, borderColor: sc.text },
                      ]}
                      onPress={() => setSelectedSportId(sport.id)}>
                      <View style={[styles.sportDot, { backgroundColor: sc.text }]} />
                      <TitleText color={active ? sc.text : myColors.neutral60} weight={700} size={13}>
                        {sport.name}
                      </TitleText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.segmentRow}>
                <Pressable
                  style={[styles.segmentBtn, matchType === 'singles' && styles.segmentBtnActive]}
                  onPress={() => setMatchType('singles')}>
                  <TitleText color={matchType === 'singles' ? myColors.primary : myColors.neutral60} weight={700} size={13}>
                    {t('singles')}
                  </TitleText>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, matchType === 'doubles' && styles.segmentBtnActive]}
                  onPress={() => setMatchType('doubles')}>
                  <TitleText color={matchType === 'doubles' ? myColors.primary : myColors.neutral60} weight={700} size={13}>
                    {t('doubles')}
                  </TitleText>
                </Pressable>
              </View>

              <StatCard label={t('cmr_rating')}>
                <View style={styles.cmrRow}>
                  <TitleText color="#047857" weight={800} size={36} lh={44}>
                    {ratingStats ? Number(ratingStats.cmrRating).toFixed(1) : '-'}
                  </TitleText>
                  <View style={{ flex: 1 }}>
                    <TitleText color={myColors.neutral30} weight={700} size={14}>
                      {`${selectedSport.name} . ${matchType === 'singles' ? t('singles') : t('doubles')}`}
                    </TitleText>
                    {!!ratingStats && (
                      <View style={styles.pctPill}>
                        <TitleText color="#047857" size={11} weight={700}>
                          {`${ratingStats.ratingTrendPct >= 0 ? '↑' : '↓'} ${Math.abs(ratingStats.ratingTrendPct)}%`}
                        </TitleText>
                      </View>
                    )}
                  </View>
                </View>
              </StatCard>

              <StatCard icon={<ShieldSvg />} label={t('confidence')}>
                <TitleText color={myColors.neutral30} weight={800} size={22} lh={28}>
                  {ratingStats ? `${ratingStats.confidencePct}%` : '-'}
                </TitleText>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${ratingStats?.confidencePct ?? 0}%` }]} />
                </View>
                <TitleText color={myColors.neutral60} size={12}>
                  {`${t('based_on')} ${ratingStats?.matchesConsidered ?? 0} ${t('matches')}`}
                </TitleText>
              </StatCard>

              <StatCard icon={<PulseSvg />} label={t('form')}>
                <TitleText color={myColors.neutral30} weight={800} size={22} lh={28}>
                  {ratingStats ? ratingStats.form : '-'}
                </TitleText>
                <TitleText color={myColors.neutral60} size={12}>
                  {`${t('last')} ${ratingStats?.formSampleSize ?? 0} ${t('matches')}`}
                </TitleText>
              </StatCard>

              <StatCard icon={<TrophySvg />} label={t('win_loss')}>
                <TitleText color={myColors.neutral30} weight={800} size={22} lh={28}>
                  {ratingStats ? `${ratingStats.wins}-${ratingStats.losses}` : '-'}
                </TitleText>
                <TitleText color={myColors.neutral60} size={12}>
                  {`${t('win_streak')}: ${ratingStats?.winStreak ?? 0}`}
                </TitleText>
              </StatCard>

              <TitleText color={myColors.neutral30} weight={700} size={16} style={styles.sectionTitle}>
                {t('recent_matches')}
              </TitleText>
              {matchHistoryLoading && recentMatches.length === 0 ? (
                <View style={styles.emptyState}>
                  <ActivityIndicator color={myColors.primary} />
                </View>
              ) : recentMatches.length === 0 ? (
                <EmptyState text={t('no_matches_found')} />
              ) : (
                <View style={styles.sectionCard}>
                  {recentMatches.map((m: any, idx: number) => {
                    const sc = getSportColors(m.sportId);
                    const resultColor = m.result === 'Win' ? '#1B7C64' : '#BE123C';
                    return (
                      <React.Fragment key={m.id}>
                        <View style={styles.matchRow}>
                          <View style={styles.matchRowTop}>
                            <View style={styles.matchDateRow}>
                              <ProgramCalendarSvg color={myColors.neutral60} width={normalize(14)} height={normalize(14)} />
                              <TitleText color={myColors.neutral40} size={13}>
                                {moment(m.date).format('MMM D, YYYY')}
                              </TitleText>
                              {!!m.result && (
                                <TitleText color={resultColor} size={12} weight={700}>
                                  {m.result}
                                </TitleText>
                              )}
                              {m.ratingChange != null && (
                                <TitleText color={m.ratingChange >= 0 ? '#1B7C64' : '#BE123C'} size={12} weight={700}>
                                  {`${m.ratingChange >= 0 ? '↑' : '↓'} ${Math.abs(m.ratingChange)}`}
                                </TitleText>
                              )}
                            </View>
                            <View style={[styles.sportPill, { backgroundColor: sc.bg }]}>
                              <TitleText color={sc.text} size={11} weight={700}>
                                {m.sportName ?? SPORT_TABS.find(s => s.id === m.sportId)?.name ?? 'Sport'}
                              </TitleText>
                            </View>
                          </View>

                          <View style={styles.playerRow}>
                            {member?.avatar ? (
                              <FastImage style={styles.playerAvatar} source={{ uri: member.avatar }} />
                            ) : (
                              <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                            )}
                            <TitleText color={myColors.neutral30} size={13} style={{ flex: 1 }}>
                              {fullName}
                            </TitleText>
                            {m.playerScore != null && (
                              <TitleText color={myColors.neutral30} size={13} weight={700}>
                                {m.playerScore}
                              </TitleText>
                            )}
                          </View>
                          <View style={styles.playerRow}>
                            {m.opponentAvatar ? (
                              <FastImage style={styles.playerAvatar} source={{ uri: m.opponentAvatar }} />
                            ) : (
                              <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
                            )}
                            <TitleText color={myColors.neutral30} size={13} style={{ flex: 1 }}>
                              {m.opponentName || t('unknown')}
                            </TitleText>
                            {m.opponentScore != null && (
                              <TitleText color={myColors.neutral30} size={13} weight={700}>
                                {m.opponentScore}
                              </TitleText>
                            )}
                          </View>
                        </View>
                        {idx < recentMatches.length - 1 && <View style={globalStyles.line} />}
                      </React.Fragment>
                    );
                  })}
                </View>
              )}

              <TitleText color={myColors.neutral30} weight={700} size={16} style={styles.sectionTitle}>
                {t('leagues_and_tournaments')}
              </TitleText>
              <LeaguesSection leagues={leagues} loading={leaguesLoading} sports={sports} navigation={navigation} />

              {trophiesLoading ? (
                <View style={styles.trophyCard}>
                  <ActivityIndicator color={myColors.primary} />
                </View>
              ) : trophies.length > 0 ? (
                <View style={styles.trophyCard}>
                  <View style={styles.trophyHeaderRow}>
                    <TitleText color={myColors.neutral30} weight={700} size={16}>
                      {`${t('trophies')}:`}
                    </TitleText>
                    {trophies.length > 2 && (
                      <Pressable onPress={() => setShowAllTrophies(v => !v)}>
                        <TitleText color={myColors.primary} weight={700} size={13}>
                          {showAllTrophies ? t('show_less') : `${t('see_all')} ${trophies.length}`}
                        </TitleText>
                      </Pressable>
                    )}
                  </View>
                  <View style={{ gap: normalize(8) }}>
                    {visibleTrophies.map((trophy: any) => {
                      const mc = getMedalColors(trophy.rank);
                      const cardBg = trophy.type === 'gold' ? '#FFF5D9' : '#F6F6F6';
                      return (
                        <View key={trophy.id} style={[styles.trophyRow, { backgroundColor: cardBg }]}>
                          <View style={[styles.rankBadge, { backgroundColor: mc.inner, borderColor: mc.ring }]}>
                            <TitleText color={mc.text} weight={700} size={13}>
                              {trophy.rank}
                            </TitleText>
                          </View>
                          <View style={{ flex: 1 }}>
                            <TitleText color={myColors.neutral30} weight={700} size={13}>
                              {trophy.title}
                            </TitleText>
                            {!!trophy.subtitle && (
                              <TitleText color={myColors.neutral60} size={11}>
                                {trophy.subtitle}
                              </TitleText>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {lfpLoading || lookingForPlayers.length > 0 ? (
                <>
                  <TitleText color={myColors.neutral30} weight={700} size={16} style={styles.sectionTitle}>
                    {t('looking_for_players')}
                  </TitleText>
                  {lfpLoading ? (
                    <View style={styles.emptyState}>
                      <ActivityIndicator color={myColors.primary} />
                    </View>
                  ) : (
                    <View style={{ gap: normalize(12) }}>
                      {lookingForPlayers.map((lp: any) => {
                        const sportTab = SPORT_TABS.find(s => s.ratingKey === String(lp.sport).toLowerCase());
                        const sc = getSportColors(sportTab?.id);
                        return (
                          <View key={lp.id} style={styles.lookingCard}>
                            <View style={styles.chipRow}>
                              <View style={[styles.sportPill, { backgroundColor: sc.bg }]}>
                                <TitleText color={sc.text} size={11} weight={700}>
                                  {sportTab?.name ?? lp.sport}
                                </TitleText>
                              </View>
                              <View style={styles.chip}>
                                <TitleText color={myColors.neutral40} size={11} weight={700}>
                                  {lp.matchType}
                                </TitleText>
                              </View>
                              <View style={styles.chip}>
                                <TitleText color={myColors.neutral40} size={11} weight={700}>
                                  {lp.skillLevelRange}
                                </TitleText>
                              </View>
                            </View>
                            <View style={styles.metaRow}>
                              <ProgramCalendarSvg color={myColors.neutral60} width={normalize(14)} height={normalize(14)} />
                              <TitleText color={myColors.neutral40} size={12}>
                                {moment(lp.date).format('dddd MMM D')}
                              </TitleText>
                              <ClockIcon width={normalize(14)} height={normalize(14)} />
                              <TitleText color={myColors.neutral40} size={12}>
                                {`${moment(lp.startTime).format('h:mm A')} - ${moment(lp.endTime).format('h:mm A')}`}
                              </TitleText>
                            </View>
                            <Pressable
                              style={styles.joinBtn}
                              disabled={joiningMatchId === lp.id}
                              onPress={() => joinLookingForPlayersMatch(lp)}>
                              {joiningMatchId === lp.id ? (
                                <ActivityIndicator size="small" color={myColors.primary} />
                              ) : (
                                <TitleText color={myColors.primary} weight={700} size={14}>
                                  {t('join')}
                                </TitleText>
                              )}
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </>
              ) : null}
            </>
          ) : tab === 'leagues' ? (
            <LeaguesSection leagues={leagues} loading={leaguesLoading} sports={sports} navigation={navigation} />
          ) : (
            <EmptyState text={t('no_matches_found')} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default MemberDetail;

const styles = StyleSheet.create({
  headerBg: {
    backgroundColor: myColors.primary95,
    alignItems: 'center',
    paddingBottom: normalize(20),
    paddingTop: normalize(8),
  },
  backBtn: {
    position: 'absolute',
    top: normalize(8),
    left: normalize(16),
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  avatarWrap: {
    width: normalize(100),
    height: normalize(100),
    borderRadius: normalize(50),
    borderWidth: 3,
    borderColor: myColors.white,
    overflow: 'hidden',
    marginTop: normalize(28),
    backgroundColor: myColors.white,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(12),
  },
  genderBadge: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(16),
  },
  giftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: '#ECFDF5',
    borderRadius: normalize(8),
    paddingHorizontal: normalize(14),
    height: normalize(40),
  },
  iconBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(8),
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: normalize(16) },
  tabRow: { flexDirection: 'row' },
  tabBtn: {
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    backgroundColor: '#F7F7F7',
  },
  tabBtnActive: { backgroundColor: myColors.primary99 },
  tabBtnFirst: { borderTopLeftRadius: normalize(8) },
  tabBtnLast: { borderTopRightRadius: normalize(8) },
  sportChipsRow: {
    flexDirection: 'row',
    gap: normalize(16),
    marginTop: normalize(16),
    paddingBottom: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
    borderRadius: normalize(20),
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sportDot: { width: normalize(8), height: normalize(8), borderRadius: normalize(4) },
  segmentRow: {
    flexDirection: 'row',
    gap: normalize(8),
    marginTop: normalize(12),
  },
  segmentBtn: {
    flex: 1,
    height: normalize(38),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  segmentBtnActive: { backgroundColor: myColors.primary99 },
  statCard: {
    marginTop: normalize(12),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    padding: normalize(14),
    gap: normalize(6),
  },
  statCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statCardLabelRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6) },
  infoBtn: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(7),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnText: { fontStyle: 'italic' },
  cmrRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(14) },
  pctPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderRadius: normalize(20),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
    marginTop: normalize(4),
  },
  progressTrack: {
    height: normalize(6),
    borderRadius: normalize(3),
    backgroundColor: myColors.neutral90,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: myColors.primary },
  sectionTitle: { marginTop: normalize(20), marginBottom: normalize(10) },
  sectionCard: {
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(14),
  },
  matchRow: { paddingVertical: normalize(12), gap: normalize(8) },
  leagueRow: { paddingVertical: normalize(12), gap: normalize(6) },
  matchRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  matchDateRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6) },
  sportPill: { borderRadius: normalize(20), paddingHorizontal: normalize(10), paddingVertical: normalize(4) },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  playerAvatar: { width: normalize(24), height: normalize(24), borderRadius: normalize(12) },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(32),
    gap: normalize(10),
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  emptyIconWrap: {
    width: normalize(56),
    height: normalize(56),
    borderRadius: normalize(28),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyCard: {
    marginTop: normalize(20),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    padding: normalize(14),
  },
  trophyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  trophyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    borderRadius: normalize(10),
    padding: normalize(12),
  },
  rankBadge: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: normalize(2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  lookingCard: {
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    padding: normalize(14),
    gap: normalize(10),
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: normalize(6) },
  chip: {
    borderRadius: normalize(20),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6) },
  joinBtn: {
    height: normalize(44),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
