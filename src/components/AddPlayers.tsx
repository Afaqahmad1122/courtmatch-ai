import React, { useEffect, useRef, useState } from 'react';
import componentStyles from './style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { memberResType } from '../services/V1/response';
import { CrossSvg, ProfilePlaceholderSvg, SearchSvg } from '../assets/icons';
import { useLanguageStyles } from '../constants/golobalStyle';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { useAppSelector } from '../redux/hooks';
import moment from 'moment';
import ROW from './ROW';

interface Props {
  selectedItems: memberResType[];
  onPressRemove: (item: memberResType) => void;
  onSelect: (item: memberResType) => void;
  search: (query: string, signal: AbortSignal) => Promise<memberResType[]>;
  checkMembership: (item: any) => Promise<boolean>;
  lockedInstructor?: { name: string; profileImage?: string | null } | null;
}

const getFullName = (item: memberResType) =>
  `${item.firstName ?? ''} ${item.lastName ?? ''}`.trim();

const maskEmail = (email: string) => {
  const [local, domain] = email.split('@');
  if (!domain || local.length <= 6) {
    return `${local}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain ?? ''}`;
  }
  const start = local.slice(0, 3);
  const end = local.slice(-3);
  const stars = '*'.repeat(local.length - 6);
  return `${start}${stars}${end}@${domain}`;
};

const AddPlayers: React.FC<Props> = ({
  selectedItems,
  onPressRemove,
  onSelect,
  search,
  checkMembership,
  lockedInstructor = null,
}) => {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<memberResType[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  // null = not yet checked (shows spinner per row), true/false = resolved
  const [membershipCache, setMembershipCache] = useState<Record<number, boolean | null>>({});
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    if (!searchText.trim()) {
      setResults([]);
      setShowDropdown(false);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(async () => {
      try {
        const data = await search(searchText, controller.signal);
        if (controller.signal.aborted) return;
        const list = data ?? [];
        // Mark uncached items as pending (null)
        const pending: Record<number, null> = {};
        list.forEach(r => {
          if (!(r.id in membershipCache)) pending[r.id] = null;
        });
        setMembershipCache(prev => ({ ...prev, ...pending }));
        setResults(list);
        setIsSearching(false);
        setShowDropdown(true);
        // Resolve membership for items not yet resolved (null = pending, undefined = not fetched)
        const uncached = list.filter(r => membershipCache[r.id] !== true && membershipCache[r.id] !== false);
        if (uncached.length > 0) {
          const checks = await Promise.all(
            uncached.map(async r => ({
              id: r.id,
              has: await checkMembership(r),
            })),
          );
          if (!controller.signal.aborted) {
            setMembershipCache(prev => {
              const next = { ...prev };
              checks.forEach(c => {
                next[c.id] = c.has;
              });
              return next;
            });
          }
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          setResults([]);
          setIsSearching(false);
        }
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText]);

  const handleSelect = (item: memberResType) => {
    onSelect(item);
    setSearchText('');
    setResults([]);
    setShowDropdown(false);
  };

  const filtered = results
    .filter(r => !selectedItems.some(s => s.id === (r.id ?? r.userId)))
    .slice()
    .sort((a, b) => getFullName(a).localeCompare(getFullName(b)));

  return (
    <View style={{ marginTop: normalize(16) }}>
      {/* Search input */}
      <View style={styles.inputRow}>
        <SearchSvg />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder={t('add_players')}
          placeholderTextColor={myColors.neutral}
          style={styles.input}
        />
        {isSearching ? (
          <ActivityIndicator size="small" color={myColors.primary} />
        ) : searchText.length > 0 ? (
          <Pressable
            hitSlop={8}
            onPress={() => {
              setSearchText('');
              setResults([]);
              setShowDropdown(false);
            }}>
            <CrossSvg width={16} color={myColors.neutral} />
          </Pressable>
        ) : null}
      </View>

      {/* Dropdown results */}
      {showDropdown && !isSearching && (
        <View style={styles.dropdown}>
          {filtered.length === 0 ? (
            <View style={styles.loadingBox}>
              <Text style={componentStyles.text14reg40}>{t('no_items')}</Text>
            </View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: normalize(220) }}
              nestedScrollEnabled>
              {filtered.map((item, i) => {
                const membership = item.membership?.find(
                  (x: any) => x.membership.facilityMembership.facilityId == clubInfo?.id && x.endTime > moment().unix()
                );
                const hasMembership = !!membership;
                return (
                  <Pressable
                    key={item.id ?? i}
                    onPress={() => handleSelect(item)}
                    style={({ pressed }) => [
                      {
                        backgroundColor: pressed ? '#F5F5FF' : '#fff',
                      },
                    ]}>
                    <ROW
                      style={[
                        styles.resultItem,
                        { borderBottomWidth: i < filtered.length - 1 ? 1 : 0 },
                      ]}>
                      {item?.profileImage ? (
                        <FastImage
                          source={{ uri: item.profileImage }}
                          style={styles.avatar}
                        />
                      ) : (
                        <View style={styles.avatar}>
                          <ProfilePlaceholderSvg />
                        </View>
                      )}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={componentStyles.text14reg40}
                          numberOfLines={1}>
                          {item.firstName} {item.lastName ?? ''}
                        </Text>
                        {item.email ? (
                          <Text style={styles.emailText} numberOfLines={1}>
                            {maskEmail(item.email)}
                          </Text>
                        ) : null}
                      </View>
                      {!hasMembership ? (
                        <View style={styles.noMembershipBadge}>
                          <Text style={styles.noMembershipText}>
                            No membership
                          </Text>
                        </View>
                      ) : null}
                    </ROW>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}

      {/* Selected player badges */}
      {(selectedItems.length > 0 || !!lockedInstructor) && (
        <View style={styles.badgesWrap}>
          {lockedInstructor ? (
            <View
              style={[
                styles.badge,
                styles.instructorBadge,
                { flexDirection: langStyle.flexDirection },
              ]}>
              {lockedInstructor.profileImage ? (
                <FastImage
                  source={{ uri: lockedInstructor.profileImage }}
                  style={styles.badgeAvatar}
                />
              ) : (
                <View style={styles.badgeAvatar}>
                  <ProfilePlaceholderSvg />
                </View>
              )}
              <Text style={componentStyles.text14reg40} numberOfLines={1}>
                {lockedInstructor.name}
              </Text>
              <View style={styles.instructorTag}>
                <Text style={styles.instructorTagTxt}>{t('instructor')}</Text>
              </View>
            </View>
          ) : null}
          {selectedItems.map(item => (
            <View
              key={item.id}
              style={[styles.badge, { flexDirection: langStyle.flexDirection }]}>
              {item?.profileImage ? (
                <FastImage
                  source={{ uri: item.profileImage }}
                  style={styles.badgeAvatar}
                />
              ) : (
                <View style={styles.badgeAvatar}>
                  <ProfilePlaceholderSvg />
                </View>
              )}
              <Text style={componentStyles.text14reg40} numberOfLines={1}>
                {item.firstName}
              </Text>
              <Pressable
                hitSlop={6}
                style={styles.removeBtn}
                onPress={() => onPressRemove(item)}>
                <CrossSvg width={12} color="#fff" />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

export default AddPlayers;

const styles = StyleSheet.create({
  instructorBadge: {
    backgroundColor: myColors.success95,
  },
  instructorTag: {
    backgroundColor: myColors.success95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
  },
  instructorTagTxt: {
    fontSize: normalize(10),
    fontWeight: '700',
    color: myColors.success30,
  },
  emailText: {
    fontSize: normalize(12),
    color: myColors.neutral,
    marginTop: normalize(2),
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    height: normalize(48),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    backgroundColor: myColors.neutral95,
  },
  input: {
    flex: 1,
    height: normalize(48),
    color: myColors.neutral30,
    fontSize: normalize(14),
  },
  dropdown: {
    marginTop: normalize(4),
    borderRadius: normalize(6),
    backgroundColor: '#fff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    zIndex: 20,
  },
  loadingBox: {
    height: normalize(80),
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultItem: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    height: normalize(48),
    paddingHorizontal: normalize(12),
    gap: normalize(10),
    borderBottomColor: '#EFF1F6',
  },
  avatar: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(18),
    flexShrink: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  noMembershipBadge: {
    flexShrink: 0,
    borderRadius: 4,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    backgroundColor: '#FCEEEE',
  },
  noMembershipText: {
    fontSize: normalize(11),
    fontWeight: '600',
    color: '#B3261E',
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(12),
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    height: normalize(40),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    backgroundColor: '#F5F5FF',
  },
  badgeAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  removeBtn: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary60,
    marginLeft: normalize(2),
  },
});
