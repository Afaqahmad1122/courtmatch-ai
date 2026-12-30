import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';
import moment from 'moment';
import axios from 'axios';
import {useTranslation} from 'react-i18next';
import {useNavigation} from '@react-navigation/native';
import BottomSheetModalLayout from '../../../components/BottomSheetModalLayout';
import Button from '../../../components/Button';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {normalize} from '../../../utils/responsive';
import {useAppSelector} from '../../../redux/hooks';
import {getMatchesAction} from '../../../services/V1/actions';
import {Logger} from '../../../utils/functions';
import {TickSvg, ProgramCalendarSvg, CloseSvg} from '../../../assets/icons';
import ClockIcon from '../../../assets/icons/svg/ClockIcon';
import Plus from '../../../assets/icons/svg/Plus';

const sportColors = [
  {sportId: 1, bgColor: '#10B9811A', textColor: '#047857'},
  {sportId: 2, bgColor: '#0EA5E91A', textColor: '#0369A1'},
  {sportId: 3, bgColor: '#8B5CF61A', textColor: '#6D28D9'},
  {sportId: 4, bgColor: '#FFE4E6', textColor: '#BE123C'},
  {sportId: 7, bgColor: '#F59E0B1A', textColor: '#B45309'},
  {sportId: 18, bgColor: '#E6ECEA', textColor: '#0D4231'},
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onSend: (matches: any[]) => void;
  onReopen?: () => void;
}

const ShareMatchesModal: React.FC<Props> = ({
  visible,
  onClose,
  onSend,
  onReopen,
}) => {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const {clubInfo, sports, sportsLevel} = useAppSelector(
    state => state.clubReducer,
  );
  const {userInfo: me, userClubs} = useAppSelector(
    state => state.userReducer,
  );

  const [isLoading, setIsLoading] = useState(false);
  const [matches, setMatches] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [pendingMatchId, setPendingMatchId] = useState<number | null>(null);

  const currentClubUser = userClubs?.find(
    (x: any) => x.facilityId === clubInfo?.id,
  );
  const isAdmin = currentClubUser?.admin === 1;

  useEffect(() => {
    if (!visible) {
      setSelectedIds([]);
      return;
    }
    if (!clubInfo?.id) {
      return;
    }
    const controller = new AbortController();
    loadMatches(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, clubInfo?.id]);

  const loadMatches = async (signal?: AbortSignal) => {
    setIsLoading(true);
    try {
      const pageSize = 100;
      const maxPages = 20;
      let list: any[] = [];
      for (let page = 0; page < maxPages; page++) {
        const res = await getMatchesAction(
          clubInfo.id,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          page,
          pageSize,
          signal,
          false,
        );
        const rows = res?.data || [];
        list = list.concat(rows);
        if (rows.length < pageSize) {
          break;
        }
      }
      const filtered = isAdmin
        ? list
        : list.filter((x: any) => Number(x.createdBy) === Number(me?.userId));
      setMatches(filtered);
    } catch (err) {
      if (!axios.isCancel(err)) {
        Logger({data: err, code: 'load matches (share matches modal)'});
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-select a match just created via "Add new Match" once it shows up
  // in the reloaded list, so the user doesn't have to find and re-tap it.
  useEffect(() => {
    if (pendingMatchId && matches.some((m: any) => m.id === pendingMatchId)) {
      setSelectedIds(prev =>
        prev.includes(pendingMatchId) ? prev : [...prev, pendingMatchId],
      );
      setPendingMatchId(null);
    }
  }, [matches, pendingMatchId]);

  const toggleSelect = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );
  };

  const timeFormat = clubInfo?.timeFormat == '12' ? 'h:mm A' : 'HH:mm';

  const getSportName = (sportId: number) =>
    sports?.find((x: any) => x.id == sportId)?.name || '';

  const getLevelText = (item: any) => {
    const levelMin = sportsLevel?.find(
      (x: any) => x.sportId == item.sportId && x.id == item.levelMinId,
    );
    const levelMax = sportsLevel?.find(
      (x: any) => x.sportId == item.sportId && x.id == item.levelMaxId,
    );
    return levelMin && levelMax
      ? `${levelMin.name} - ${levelMax.name}`
      : levelMin
      ? levelMin.name
      : '';
  };

  const getTypeText = (item: any) => {
    const genderLabel =
      item.genderCode == 'M'
        ? "Men's"
        : item.genderCode == 'F'
        ? "Women's"
        : 'Mixed';
    const sizeLabel = item.teamSize == 1 ? 'Singles' : 'Doubles';
    return `${genderLabel} ${sizeLabel}`;
  };

  const handleSend = () => {
    const selected = matches.filter(x => selectedIds.includes(x.id));
    if (selected.length === 0) {
      return;
    }
    onSend(selected);
    onClose();
  };

  return (
    <BottomSheetModalLayout isBottomSheetOpen={visible} onDismiss={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {t('share_your_matches') || 'Share Your Matches'}
          </Text>
          <Pressable
            hitSlop={10}
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button">
            <CloseSvg width={14} height={14} />
          </Pressable>
        </View>

        {isLoading ? (
          <ActivityIndicator
            style={{marginVertical: normalize(32)}}
            color={myColors.primary}
          />
        ) : matches.length === 0 ? (
          <Text style={styles.emptyTxt}>
            {t('no_matches_yet') || 'No matches yet'}
          </Text>
        ) : (
          <ScrollView
            style={{
              marginTop: normalize(16),
              maxHeight: Dimensions.get('window').height * 0.5,
            }}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled>
            {matches.map(item => {
              const isSelected = selectedIds.includes(item.id);
              const sportColor = sportColors.find(
                x => x.sportId == item.sportId,
              );
              const players = item.teamSize == 1 ? 2 : 4;
              const spotsRemaining = players - (item.userEvents?.length || 0);
              const isLow = spotsRemaining <= players / 2;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  onPress={() => toggleSelect(item.id)}
                  style={[
                    styles.card,
                    isSelected && styles.cardSelected,
                  ]}>
                  <View style={{flex: 1}}>
                    <View style={styles.metaRow}>
                      <ProgramCalendarSvg width={14} height={14} />
                      <Text style={styles.dateTxt}>
                        {moment.unix(item.startDate).format('dddd MMM DD')}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <ClockIcon width={14} height={14} />
                      <Text style={styles.timeTxt}>
                        {moment.unix(item.startDate).format(timeFormat)} -{' '}
                        {moment.unix(item.endDate).format(timeFormat)}
                      </Text>
                    </View>

                    <View style={styles.badgesRow}>
                      {getSportName(item.sportId) ? (
                        <View
                          style={[
                            styles.badge,
                            {
                              backgroundColor:
                                sportColor?.bgColor || myColors.neutral95,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.badgeTxt,
                              {
                                color:
                                  sportColor?.textColor || myColors.neutral40,
                              },
                            ]}>
                            {getSportName(item.sportId)}
                          </Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor:
                              sportColor?.bgColor || myColors.neutral95,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.badgeTxt,
                            {
                              color:
                                sportColor?.textColor || myColors.neutral40,
                            },
                          ]}>
                          {getTypeText(item)}
                        </Text>
                      </View>
                      {getLevelText(item) ? (
                        <View
                          style={[
                            styles.badge,
                            {
                              backgroundColor:
                                sportColor?.bgColor || myColors.neutral95,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.badgeTxt,
                              {
                                color:
                                  sportColor?.textColor || myColors.neutral40,
                              },
                            ]}>
                            {getLevelText(item)}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.spotsRow}>
                      <View
                        style={[
                          styles.spotsPill,
                          {
                            backgroundColor: isLow
                              ? '#FCEEEE'
                              : myColors.success95,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.spotsPillTxt,
                            {color: isLow ? '#BE123C' : myColors.success40},
                          ]}>
                          {spotsRemaining > 0
                            ? `${spotsRemaining} of ${players}`
                            : t('no_open_spots') || 'No open spots'}
                        </Text>
                      </View>
                      {spotsRemaining > 0 && (
                        <Text style={styles.spotsLabel}>
                          {t('spots_remaining') || 'spots remaining'}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.checkbox,
                      isSelected && styles.checkboxChecked,
                    ]}>
                    {isSelected && <TickSvg width={12} height={12} color={myColors.white} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.addNewRow}
          onPress={() => {
            onClose();
            (navigation as any).navigate('AddMatch', {
              onMatchCreated: (createdMatch: any) => {
                setPendingMatchId(createdMatch?.id ?? null);
                onReopen?.();
              },
            });
          }}>
          <View style={styles.addNewIcon}>
            <Plus color={myColors.primary} width={12} height={12} />
          </View>
          <Text style={styles.addNewTxt}>
            {t('add_new_match') || 'Add new Match'}
          </Text>
        </TouchableOpacity>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.cancelBtn}
            activeOpacity={0.7}
            onPress={onClose}>
            <Text style={styles.cancelTxt}>{t('cancel') || 'Cancel'}</Text>
          </TouchableOpacity>
          <Button
            title={t('send') || 'Send'}
            disabled={selectedIds.length === 0}
            onPress={handleSend}
            style={styles.sendBtn}
          />
        </View>
      </View>
    </BottomSheetModalLayout>
  );
};

export default ShareMatchesModal;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: normalize(20),
    paddingTop: normalize(20),
    paddingBottom: normalize(28),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral70,
    textAlign: 'center',
    marginVertical: normalize(28),
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(14),
    padding: normalize(14),
    marginBottom: normalize(12),
  },
  cardSelected: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary40,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    marginBottom: normalize(4),
  },
  dateTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  timeTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
    marginTop: normalize(8),
  },
  badge: {
    height: normalize(22),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(6),
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeTxt: {
    fontFamily: font[500],
    fontSize: normalize(11),
  },
  spotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(10),
  },
  spotsPill: {
    height: normalize(22),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(6),
    justifyContent: 'center',
    alignItems: 'center',
  },
  spotsPillTxt: {
    fontFamily: font[600],
    fontSize: normalize(11),
  },
  spotsLabel: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral70,
    marginLeft: normalize(6),
  },
  checkbox: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral80,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: normalize(12),
  },
  checkboxChecked: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  addNewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
  },
  addNewIcon: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addNewTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: normalize(12),
    marginTop: normalize(8),
  },
  cancelBtn: {
    height: normalize(48),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  sendBtn: {
    marginVertical: 0,
    paddingHorizontal: normalize(24),
    minWidth: normalize(110),
  },
});
