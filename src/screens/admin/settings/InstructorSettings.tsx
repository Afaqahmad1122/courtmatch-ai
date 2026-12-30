import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import MyHeader from '../../../components/MyHeader';
import { ScreenProp } from '../../../navigation/types';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { ChevronDownSvg, MoreSvg } from '../../../assets/icons';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import NotificationSwitch from '../../../components/NotificationSwitch';
import { InstructorCoach, useInstructorRankings } from './useInstructorRankings';

// Falls back through this palette (by sportId) when the sport has no chip color configured.
const FALLBACK_TAG_COLORS = [
  myColors.success40,
  myColors.primary,
  myColors.warningDark,
  myColors.error40,
];

const displayName = (coach: InstructorCoach) =>
  [coach.firstName, coach.lastName]
    .map(p => (p == null ? '' : String(p).trim()))
    .filter(p => p && p.toLowerCase() !== 'null' && p.toLowerCase() !== 'undefined')
    .join(' ') || 'Instructor';

const InstructorSettings = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const globalStyles = useGlobalStyles();
  const {
    loading,
    tabs,
    selectedSport,
    setSelectedSport,
    isSportView,
    visibleCoaches,
    sportEntryLabel,
    sportColor,
    toggleActive,
    moveRank,
    savingRank,
  } = useInstructorRankings();

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  const tagColor = (sportId: number, index: number) =>
    sportColor(sportId) || FALLBACK_TAG_COLORS[index % FALLBACK_TAG_COLORS.length];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('instructor_notif_setting') || 'Instructor settings'} icon="back" />

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator color={myColors.primary} />
        </View>
      ) : (
        <FlatList
          style={styles.list}
          data={visibleCoaches}
          keyExtractor={item => String(item.userId)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: normalize(12) }} />}
          ListHeaderComponent={
            <>
              <View style={styles.filterRow}>
                {tabs.map(item => {
                  const isActive = item.id === selectedSport;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setSelectedSport(item.id)}
                      style={[styles.filterChip, isActive && styles.filterChipActive]}>
                      <Text style={[styles.filterLabel, isActive && styles.filterLabelActive]}>
                        {item.label}
                      </Text>
                      <View style={[styles.countBadge, isActive && styles.countBadgeActive]}>
                        <Text style={[styles.countText, isActive && styles.countTextActive]}>
                          {item.count}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.helperText}>
                Select a sport to drag and reorder instructors. Rank is saved per sport.
                {savingRank ? ' Saving…' : ''}
              </Text>
            </>
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No instructors found.</Text>
          }
          renderItem={({ item, index }) => {
            const sports = item.sports ?? [];
            const visibleSports = sports.slice(0, 2);
            const overflow = sports.length - visibleSports.length;

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.nameRow}>
                    {item.profileImage ? (
                      <FastImage style={styles.avatar} source={{ uri: item.profileImage }} />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <ProfilePlaceholder width={normalize(28)} height={normalize(28)} />
                      </View>
                    )}
                    <Text style={styles.name} numberOfLines={1}>
                      {displayName(item)}
                    </Text>
                  </View>

                  <View style={styles.headerActions}>
                    {isSportView && (
                      <View style={styles.rankControls}>
                        <Pressable
                          disabled={index === 0}
                          onPress={() => moveRank(item.userId, -1)}
                          style={[styles.rankBtn, index === 0 && styles.rankBtnDisabled]}>
                          <ChevronDownSvg style={{ transform: [{ rotate: '180deg' }] }} />
                        </Pressable>
                        <Pressable
                          disabled={index === visibleCoaches.length - 1}
                          onPress={() => moveRank(item.userId, 1)}
                          style={[
                            styles.rankBtn,
                            index === visibleCoaches.length - 1 && styles.rankBtnDisabled,
                          ]}>
                          <ChevronDownSvg />
                        </Pressable>
                      </View>
                    )}

                    <View>
                      <Pressable
                        style={styles.moreBtn}
                        onPress={() =>
                          setOpenMenuId(openMenuId === item.userId ? null : item.userId)
                        }>
                        <MoreSvg />
                      </Pressable>

                      {openMenuId === item.userId && (
                        <View style={styles.menuDropdown}>
                          <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                              setOpenMenuId(null);
                              navigation.navigate('EditInstructor', {
                                userId: item.userId,
                                status: item.status,
                              });
                            }}>
                            <Text style={styles.menuItemText}>Edit</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email:</Text>
                  <Text style={styles.detailValue}>{item.email || '-'}</Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Sport:</Text>
                  <View style={styles.sportTagsWrap}>
                    {sports.length === 0 && <Text style={styles.detailValue}>-</Text>}
                    {visibleSports.map((sport, i) => (
                      <Text
                        key={sport.sportId}
                        style={[styles.sportTag, { color: tagColor(sport.sportId, i) }]}>
                        {sportEntryLabel(sport)}
                        {i < visibleSports.length - 1 ? ',  ' : ''}
                      </Text>
                    ))}
                    {overflow > 0 && <Text style={styles.sportOverflow}>  +{overflow}</Text>}
                  </View>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Active:</Text>
                  <View style={styles.switchWrap}>
                    <NotificationSwitch
                      value={item.status === 1}
                      onValueChange={() => toggleActive(item)}
                      size={28}
                    />
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {openMenuId !== null && (
        <Pressable
          style={StyleSheet.absoluteFillObject}
          onPress={() => setOpenMenuId(null)}
        />
      )}

      <Pressable style={styles.addBtn} onPress={() => navigation.navigate('EditInstructor')}>
        <Text style={styles.addBtnPlus}>+</Text>
        <Text style={styles.addBtnText}>New Instructor</Text>
      </Pressable>
    </SafeAreaView>
  );
};

export default InstructorSettings;

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: normalize(8),
    backgroundColor: myColors.primary,
    borderRadius: normalize(4),
    paddingLeft: normalize(8),
    paddingRight: normalize(16),
    paddingVertical: normalize(12),
    marginHorizontal: normalize(16),
    marginBottom: normalize(12),
  },
  addBtnPlus: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.white,
  },
  addBtnText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.white,
    textTransform: 'capitalize',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
  },
  filterChipActive: {
    backgroundColor: myColors.primary20,
  },
  filterLabel: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  filterLabelActive: {
    color: myColors.primary,
    fontFamily: font[700],
  },
  countBadge: {
    backgroundColor: myColors.neutral40,
    borderRadius: normalize(10),
    minWidth: normalize(20),
    height: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(4),
  },
  countBadgeActive: {
    backgroundColor: myColors.primary,
  },
  countText: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.white,
  },
  countTextActive: {
    color: myColors.white,
  },
  helperText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginTop: normalize(16),
    marginBottom: normalize(4),
  },
  emptyText: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
    textAlign: 'center',
    marginTop: normalize(40),
  },
  list: {
    flex: 1,
    width: '100%',
  },
  listContent: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(24),
    flexGrow: 1,
  },
  card: {
    width: '100%',
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: myColors.primary99,
    borderTopLeftRadius: normalize(8),
    borderTopRightRadius: normalize(8),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
    zIndex: 10,
  },
  nameRow: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  headerActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    marginLeft: normalize(8),
  },
  rankControls: {
    flexShrink: 0,
    flexDirection: 'row',
    gap: normalize(4),
  },
  rankBtn: {
    padding: normalize(4),
  },
  rankBtnDisabled: {
    opacity: 0.3,
  },
  moreBtn: {
    padding: normalize(4),
  },
  menuDropdown: {
    position: 'absolute',
    top: normalize(28),
    right: 0,
    minWidth: normalize(90),
    backgroundColor: myColors.white,
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    paddingVertical: normalize(4),
    zIndex: 20,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: normalize(6),
    shadowOffset: { width: 0, height: normalize(2) },
  },
  menuItem: {
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(12),
  },
  menuItemText: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  avatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  avatarPlaceholder: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    overflow: 'hidden',
  },
  name: {
    flexShrink: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    gap: normalize(8),
  },
  detailLabel: {
    flexShrink: 0,
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
    width: normalize(50),
  },
  detailValue: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral30,
    textAlign: 'right',
  },
  switchWrap: {
    flex: 1,
    flexShrink: 1,
    alignItems: 'flex-end',
    marginRight: normalize(12),
  },
  sportTagsWrap: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  sportTag: {
    fontFamily: font[500],
    fontSize: normalize(13),
  },
  sportOverflow: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
});
