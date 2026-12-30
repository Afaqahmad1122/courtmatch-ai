import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import ProfilePlaceholder from '../components/ProfilePlaceholder';
import SimpleInput from '../components/SimpleTextInput';
import { CrossSvg, SearchSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import {
  addToDoNotMatchListAction,
  getDoNotMatchListAction,
  removeFromDoNotMatchListAction,
  searchFacilityMembersForDoNotMatchAction,
} from '../services/V1/actions';

const getDisplayName = (u: any) =>
  `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() || u?.username || `User #${u?.id ?? u?.userId}`;

function DoNotMatchListSheet(props: SheetProps<'do-not-match-list-sheet'>) {
  const { t } = useTranslation();
  
  const facilityId = props.payload?.facilityId;
  const currentUserId = props.payload?.currentUserId;

  const [searchText, setSearchText] = useState('');
  const [blockedList, setBlockedList] = useState<any[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

  const blockedIds = new Set(blockedList.map((b: any) => b.id ?? b.userId));

  const loadBlockedList = () => {
    setBlockedLoading(true);
    getDoNotMatchListAction().then(res => {
      const list = Array.isArray(res) ? res : res?.data ?? [];
      setBlockedList(list);
      setBlockedLoading(false);
    });
  };

  useEffect(() => {
    loadBlockedList();
  }, []);

  useEffect(() => {
    const query = searchText.trim();
    if (query.length < 2 || !facilityId) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchFacilityMembersForDoNotMatchAction({ clubId: facilityId, query, signal: controller.signal })
        .then(res => {
          const userInfo = res?.config?.userInfo ?? [];
          const rows = (res?.data ?? [])
            .map((row: any) => ({
              userId: row.userId,
              profile: userInfo.find((u: any) => u.id === row.userId),
            }))
            .filter((row: any) => row.userId !== currentUserId);
          setSearchResults(rows);
          setSearchLoading(false);
        })
        .catch(() => {});
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText, facilityId]);

  const handleAdd = async (targetUserId: number) => {
    setPendingId(targetUserId);
    try {
      await addToDoNotMatchListAction(targetUserId);
      Toast.show({ type: 'success', text2: t('added_to_do_not_match_list') });
      setSearchText('');
      setSearchResults([]);
      loadBlockedList();
    } catch {
      Toast.show({ type: 'error', text1: t('something_went_wrong') });
    } finally {
      setPendingId(null);
    }
  };

  const handleRemove = async (targetUserId: number) => {
    setPendingId(targetUserId);
    try {
      await removeFromDoNotMatchListAction(targetUserId);
      Toast.show({ type: 'success', text2: t('removed_from_do_not_match_list') });
      loadBlockedList();
    } catch {
      Toast.show({ type: 'error', text1: t('something_went_wrong') });
    } finally {
      setPendingId(null);
    }
  };

  const showingSearch = searchText.trim().length >= 2;

  return (
    <ActionSheet gestureEnabled isModal={false}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={17}>
            {t('do_not_match_list')}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={() => SheetManager.hide('do-not-match-list-sheet')}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        <TitleText color={myColors.neutral60} size={13} lh={20} numberOfLines={3} style={styles.desc}>
          {t('do_not_match_list_desc')}
        </TitleText>

        <SimpleInput
          value={searchText}
          leftIcon={<SearchSvg />}
          placeholder={t('add_members_to_list')}
          onChangeText={setSearchText}
          containerStyle={styles.searchContainer}
        />

        {showingSearch ? (
          searchLoading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={myColors.primary} />
            </View>
          ) : (
            <View style={styles.list}>
              {searchResults.map((row: any) => {
                const alreadyBlocked = blockedIds.has(row.userId);
                return (
                  <View key={row.userId} style={styles.row}>
                    {row.profile?.profileImage ? (
                      <FastImage style={styles.avatar} source={{ uri: row.profile.profileImage }} />
                    ) : (
                      <ProfilePlaceholder width={normalize(36)} height={normalize(36)} />
                    )}
                    <TitleText color={myColors.neutral30} size={14} style={{ flex: 1 }}>
                      {getDisplayName(row.profile ?? { id: row.userId })}
                    </TitleText>
                    {alreadyBlocked ? (
                      <TitleText color={myColors.neutral60} size={13}>
                        {t('already_added')}
                      </TitleText>
                    ) : (
                      <Pressable disabled={pendingId === row.userId} onPress={() => handleAdd(row.userId)}>
                        {pendingId === row.userId ? (
                          <ActivityIndicator size="small" color={myColors.primary} />
                        ) : (
                          <TitleText color={myColors.primary} weight={700} size={13}>
                            {t('dont_match')}
                          </TitleText>
                        )}
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          )
        ) : blockedLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={myColors.primary} />
          </View>
        ) : blockedList.length === 0 ? (
          <View style={styles.emptyState}>
            <TitleText color={myColors.neutral60} size={14}>
              {t('no_players_blocked_yet')}
            </TitleText>
          </View>
        ) : (
          <View style={styles.list}>
            {blockedList.map((b: any) => {
              const uid = b.id ?? b.userId;
              return (
                <View key={uid} style={styles.row}>
                  {b.profileImage ? (
                    <FastImage style={styles.avatar} source={{ uri: b.profileImage }} />
                  ) : (
                    <ProfilePlaceholder width={normalize(36)} height={normalize(36)} />
                  )}
                  <TitleText color={myColors.neutral30} size={14} style={{ flex: 1 }}>
                    {getDisplayName(b)}
                  </TitleText>
                  <Pressable disabled={pendingId === uid} onPress={() => handleRemove(uid)}>
                    {pendingId === uid ? (
                      <ActivityIndicator size="small" color={myColors.primary} />
                    ) : (
                      <TitleText color={myColors.primary} weight={700} size={13}>
                        {t('allow_match')}
                      </TitleText>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ActionSheet>
  );
}

export default DoNotMatchListSheet;

const styles = StyleSheet.create({
  container: { padding: normalize(16), paddingBottom: normalize(24) },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desc: { marginTop: normalize(8) },
  searchContainer: { marginTop: normalize(16) },
  emptyState: { alignItems: 'center', paddingVertical: normalize(40) },
  list: { marginTop: normalize(12), gap: normalize(12), maxHeight: normalize(320) },
  row: { flexDirection: 'row', alignItems: 'center', gap: normalize(10) },
  avatar: { width: normalize(36), height: normalize(36), borderRadius: normalize(18) },
});
