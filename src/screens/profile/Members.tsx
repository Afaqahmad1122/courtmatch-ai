import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import MyHeader from '../../components/MyHeader';
import Input from '../../components/TextInput';
import TitleText from '../../components/TitleText';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import ChatsIcon from '../../assets/icons/svg/ChatsIcon';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { useGlobalStyles } from '../../constants/golobalStyle';
import {
  getFacilityDirectoryAction,
  getFacilityInstructorsAction,
} from '../../services/V1/actions';
import { createChat } from '../../services/V1/Chat';
import { ScreenProp } from '../../navigation/types';
import { getSportColors, getSportId, getSportLabel } from '../../constants/sportColors';

type TabKey = 'members' | 'instructors';

const CARD_COLORS = [
  { cover: '#EEF6FF', avatar: '#D7EAFE', text: '#1D4ED8' },
  { cover: '#ECFDF5', avatar: '#CFFAE6', text: '#047857' },
  { cover: '#FFF7ED', avatar: '#FED7AA', text: '#C2410C' },
  { cover: '#F5F3FF', avatar: '#DDD6FE', text: '#6D28D9' },
  { cover: '#FDF2F8', avatar: '#FBCFE8', text: '#BE185D' },
  { cover: '#F0FDFA', avatar: '#CCFBF1', text: '#0F766E' },
];
const getCardColors = (id: number) => CARD_COLORS[Math.abs(Number(id) || 0) % CARD_COLORS.length];

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  inactive: { bg: '#F4F4F5', text: '#71717A', label: 'Inactive' },
  warming_up: { bg: '#FFF0EB', text: '#FF7A5A', label: 'Warming Up' },
  active: { bg: '#ECFDF5', text: '#10B981', label: 'Active' },
  super_active: { bg: '#F5F3FF', text: '#8B5CF6', label: 'Super Active' },
  fire: { bg: '#FFF1F2', text: '#EF4444', label: 'On Fire' },
};

const getGenderCode = (g: any): string | undefined => (typeof g === 'string' ? g : g?.code);

const normalizeRow = (row: any, userInfo: any[]) => {
  const info = userInfo.find((u: any) => u?.id === (row?.userId ?? row?.id));
  return {
    ...row,
    id: row?.userId ?? row?.instructorId ?? row?.id,
    fullName: row?.fullName ?? `${info?.firstName ?? ''} ${info?.lastName ?? ''}`.trim(),
    avatar: row?.avatar ?? info?.profileImage,
    gender: getGenderCode(row?.gender) ?? getGenderCode(info?.gender),
  };
};

const Members = () => {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const { clubInfo, sports } = useAppSelector(state => state.clubReducer);

  const [tab, setTab] = useState<TabKey>('members');
  const [list, setList] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedSport, setSelectedSport] = useState<DropdownItem<string> | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [chatLoadingId, setChatLoadingId] = useState<number | null>(null);

  const sportsDropdown: DropdownItem<string>[] = useMemo(() => {
    const options = (sports ?? [])
      .filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      .map((x: any) => ({ id: x.id, value: x.name, label: x.name }));
    return [{ id: 0, label: t('all'), value: 'All' }, ...options];
  }, [sports, clubInfo?.sports, t]);

  const loadList = useCallback(
    async (query?: string, sportId?: number, signal?: AbortSignal) => {
      if (!clubInfo?.id) return;
      setIsLoading(true);
      const res =
        tab === 'members'
          ? await getFacilityDirectoryAction({ clubId: clubInfo.id, sportId, search: query, signal })
          : await getFacilityInstructorsAction({ clubId: clubInfo.id, sportId, search: query, signal });
      const userInfo = res?.config?.userInfo ?? [];
      const rawList = Array.isArray(res?.data)
        ? res.data
        : res?.data?.members ?? res?.data?.instructors ?? res?.data?.data ?? [];
      setList(rawList.map((row: any) => normalizeRow(row, userInfo)));
      setIsLoading(false);
    },
    [clubInfo?.id, tab],
  );

  const prevSearchRef = useRef(search);

  useEffect(() => {
    const sportId = selectedSport?.id && selectedSport.id !== 0 ? selectedSport.id : undefined;
   
    const isSearchChange = prevSearchRef.current !== search;
    prevSearchRef.current = search;
    const query = search.replace(/\s+/g, ' ').trim() || undefined;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        loadList(query, sportId, controller.signal).catch(() => {});
      },
      isSearchChange ? 350 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedSport, loadList]);

  const startChat = async (userId: number) => {
    if (!clubInfo?.id) return;
    setChatLoadingId(userId);
    try {
      const res = await createChat({
        participants: [{ userId }],
        facilityId: clubInfo.id,
        messages: undefined,
        eventId: undefined,
      });
      const chatId = res?.data?._id;
      if (chatId) {
        (navigation as any).navigate('MessageIndex', { id: chatId });
      }
    } finally {
      setChatLoadingId(null);
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const colors = getCardColors(item.id);
    const status = STATUS_STYLES[item.activityStatus] ?? null;
    const allSports: any[] = item.sports ?? [];
    const visibleSports = tab === 'members' ? allSports : allSports.slice(0, 2);
    const extraCount =
      tab === 'members'
        ? Number(item.extraSportsCount ?? 0)
        : Math.max(allSports.length - 2, 0);
    const secondaryText =
      tab === 'members'
        ? item.joinedText
        : item.joinedText ?? item.tenureText ?? '2+ yrs at CourtMatch';
    const runningCount =
      tab === 'members'
        ? Number(item.runningMatchesCount ?? 0)
        : Number(
            item.runningProgramsCount ??
              item.programCount ??
              item.runningPrograms ??
              item.programsCount ??
              item.programs?.length ??
              0,
          );
    const runningLabel = tab === 'members' ? t('running_matches') : t('running_programs');
    const price = item.hourlyRate ?? item.startingPrice;

    return (
      <Pressable
        style={styles.card}
        onPress={() => (navigation as any).navigate('MemberDetail', { member: item, tab })}>
        <View style={[styles.cover, { backgroundColor: colors.cover }]}>
          {item.avatar ? (
            <Image source={{ uri: item.avatar }} style={StyleSheet.absoluteFillObject} blurRadius={14} />
          ) : null}

          {status ? (
            <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: status.text }]} />
              <TitleText color={status.text} size={11} weight={600}>
                {status.label}
              </TitleText>
            </View>
          ) : null}
        </View>

        {item.avatar ? (
          <FastImage style={styles.avatar} source={{ uri: item.avatar }} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.avatar }]}>
            <ProfilePlaceholder width={normalize(76)} height={normalize(76)} />
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.nameRow}>
            <TitleText color={myColors.neutral30} weight={700} size={16}>
              {item.fullName || '-'}
            </TitleText>
            <Pressable
              style={styles.chatBtn}
              disabled={chatLoadingId === item.id}
              onPress={() => startChat(item.id)}>
              {chatLoadingId === item.id ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <ChatsIcon width={16} height={16} />
              )}
            </Pressable>
          </View>

          {!!secondaryText && (
            <TitleText color={myColors.neutral60} size={12}>
              {secondaryText}
            </TitleText>
          )}

          {!!price && (
            <TitleText color={myColors.neutral40} size={12} weight={600}>
              {`${t('starting_at')} $${price}/h`}
            </TitleText>
          )}

          {(visibleSports.length > 0 || extraCount > 0) && (
            <View style={styles.chipRow}>
              {visibleSports.map((s: any, idx: number) => {
                const sc = getSportColors(getSportId(s));
                return (
                  <View key={idx} style={[styles.chip, { backgroundColor: sc.bg }]}>
                    <TitleText color={sc.text} size={11} weight={600}>
                      {getSportLabel(s)}
                    </TitleText>
                  </View>
                );
              })}
              {extraCount > 0 && (
                <View style={styles.chip}>
                  <TitleText color={myColors.neutral40} size={11} weight={600}>
                    {`+${extraCount}`}
                  </TitleText>
                </View>
              )}
            </View>
          )}

          <View style={styles.matchesRow}>
            <View style={styles.matchesDot} />
            <TitleText color={myColors.neutral40} size={12}>
              {`${runningCount} ${runningLabel}`}
            </TitleText>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('members')} icon="back" />

      <View style={styles.tabRow}>
        <Pressable
          style={[styles.tabBtn, tab === 'instructors' && styles.tabBtnActive]}
          onPress={() => setTab('instructors')}>
          <TitleText color={tab === 'instructors' ? myColors.primary : myColors.neutral60} weight={700} size={14}>
            {t('instructors')}
          </TitleText>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === 'members' && styles.tabBtnActive]}
          onPress={() => setTab('members')}>
          <TitleText color={tab === 'members' ? myColors.primary : myColors.neutral60} weight={700} size={14}>
            {t('members')}
          </TitleText>
        </Pressable>
      </View>

      <View style={styles.filtersContainer}>
        <Input isSearch value={search} onChangeText={setSearch} placeholder={t('search_members')} />
        <DropdownComponent
          data={sportsDropdown}
          value={selectedSport}
          disabled={false}
          placeHolder={t('sport')}
          containerStyle={{ marginTop: normalize(10) }}
          onValueChange={setSelectedSport}
        />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={myColors.primary} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item, idx) => String(item?.id ?? idx)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.empty}>{t('no_members_found')}</Text>}
        />
      )}
    </SafeAreaView>
  );
};

export default Members;

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
  },
  tabBtn: {
    flex: 1,
    height: normalize(40),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  tabBtnActive: { backgroundColor: myColors.primary99 },
  filtersContainer: { paddingHorizontal: normalize(16), paddingTop: normalize(12) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: normalize(16), gap: normalize(16) },
  card: {
    borderRadius: normalize(16),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    overflow: 'hidden',
    paddingBottom: normalize(16),
  },
  cover: { height: normalize(72), overflow: 'hidden' },
  statusBadge: {
    position: 'absolute',
    top: normalize(10),
    left: normalize(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    borderRadius: normalize(20),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
  },
  statusDot: { width: normalize(6), height: normalize(6), borderRadius: normalize(3) },
  avatar: {
    width: normalize(76),
    height: normalize(76),
    borderRadius: normalize(38),
    borderWidth: 3,
    borderColor: myColors.white,
    alignSelf: 'center',
    marginTop: normalize(-38),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardBody: { alignItems: 'center', marginTop: normalize(10), gap: normalize(6), paddingHorizontal: normalize(16) },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  chatBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
    justifyContent: 'center',
    marginTop: normalize(2),
  },
  chip: {
    borderRadius: normalize(20),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  matchesRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6), marginTop: normalize(4) },
  matchesDot: { width: normalize(6), height: normalize(6), borderRadius: normalize(3), backgroundColor: myColors.primary },
  empty: {
    textAlign: 'center',
    marginTop: normalize(40),
    color: myColors.neutral,
    fontSize: normalize(14),
  },
});
