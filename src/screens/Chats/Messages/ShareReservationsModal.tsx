import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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
import {
  getReservationAction,
  getReservationStatusAction,
} from '../../../services/V1/actions';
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
  onSend: (reservations: any[]) => void;
}

const ShareReservationsModal: React.FC<Props> = ({
  visible,
  onClose,
  onSend,
}) => {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const {clubInfo, sports, clubCourts} = useAppSelector(
    state => state.clubReducer,
  );
  const {userInfo: me, userClubs} = useAppSelector(
    state => state.userReducer,
  );

  const [isLoading, setIsLoading] = useState(false);
  const [reservations, setReservations] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const currentClubUser = userClubs?.find(
    (x: any) => x.facilityId === clubInfo?.id,
  );
  const isAdmin = currentClubUser?.admin === 1;

  useEffect(() => {
    if (visible && clubInfo?.id) {
      loadReservations();
    }
    if (!visible) {
      setSelectedIds([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, clubInfo?.id]);

  const loadReservations = async () => {
    setIsLoading(true);
    try {
      const res = await getReservationAction({clubId: clubInfo.id});
      const list = res?.data || [];
      const filtered = isAdmin
        ? list
        : list.filter((x: any) => x.userId === me?.userId);

      const statuses = await Promise.all(
        filtered.map((x: any) => getReservationStatusAction(x.id)),
      );
      const withStatus = filtered.map((x: any, i: number) => ({
        ...x,
        ...(statuses[i] || {}),
      }));

      setReservations(withStatus);
    } catch (err) {
      if (!axios.isCancel(err)) {
        Logger({data: err, code: 'load reservations (share reservations modal)'});
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );
  };

  const timeFormat = clubInfo?.timeFormat == '12' ? 'h:mm A' : 'HH:mm';

  const getSportName = (sportId: number) =>
    sports?.find((x: any) => x.id == sportId)?.name || '';

  const buildCourtsDropdown = () => {
    const courts: any[] = [
      {id: 0, label: 'All', value: 'All', availabilities: {}, prices: [], linked: []},
    ];
    (clubCourts || []).forEach((c: any) => {
      courts.push({
        id: c.id,
        cost: c.cost,
        label: c.name,
        value: c.name,
        sportId: c.sportId,
        maxReservation: c.maxReservation,
        availabilities: c.availabilities?.[0],
        prices: c.prices,
        linked: c.linked,
      });
    });
    return courts;
  };

  const onAddNewReservation = () => {
    onClose();
    (navigation as any).navigate('ReserveCourt', {
      courtsDropdown: buildCourtsDropdown(),
      refetch: loadReservations,
    });
  };

  const handleSend = () => {
    const selected = reservations.filter(x => selectedIds.includes(x.id));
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
            {t('share_your_reservations') || 'Share Your Reservations'}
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
        ) : reservations.length === 0 ? (
          <Text style={styles.emptyTxt}>
            {t('no_reservations_yet') || 'No reservations yet'}
          </Text>
        ) : (
          <ScrollView
            style={{marginTop: normalize(16), maxHeight: Dimensions.get('window').height * 0.5}}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled>
            {reservations.map(item => {
              const isSelected = selectedIds.includes(item.id);
              const sportColor = sportColors.find(
                x => x.sportId == item.resource?.sportId,
              );
              const genderSpots = item.genderSpots
                ? Object.values(item.genderSpots).filter(
                    (v: any) => v?.total > 0,
                  )
                : [];
              const capacity =
                genderSpots.length > 0
                  ? genderSpots.reduce((s, g: any) => s + g.total, 0)
                  : item.capacity ?? item.resource?.capacity ?? 0;
              const joined =
                genderSpots.length > 0
                  ? genderSpots.reduce((s, g: any) => s + g.filled, 0)
                  : item.users?.length || 0;
              const spotsRemaining = Math.max(capacity - joined, 0);
              const isLow = capacity > 0 && spotsRemaining <= capacity / 2;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  onPress={() => toggleSelect(item.id)}
                  style={[styles.card, isSelected && styles.cardSelected]}>
                  <View style={{flex: 1}}>
                    <View style={styles.metaRow}>
                      <ProgramCalendarSvg width={14} height={14} />
                      <Text style={styles.dateTxt}>
                        {moment(item.startTime).format('dddd MMM DD')}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <ClockIcon width={14} height={14} />
                      <Text style={styles.timeTxt}>
                        {moment(item.startTime).format(timeFormat)} -{' '}
                        {moment(item.endTime).format(timeFormat)}
                      </Text>
                    </View>

                    <View style={styles.badgesRow}>
                      {getSportName(item.resource?.sportId) ? (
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
                            {getSportName(item.resource?.sportId)}
                          </Text>
                        </View>
                      ) : null}
                      {item.resource?.name ? (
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
                            {item.resource.name}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {capacity > 0 && (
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
                              ? `${spotsRemaining} of ${capacity}`
                              : t('no_open_spots') || 'No open spots'}
                          </Text>
                        </View>
                        {spotsRemaining > 0 && (
                          <Text style={styles.spotsLabel}>
                            {t('spots_remaining') || 'spots remaining'}
                          </Text>
                        )}
                      </View>
                    )}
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
          onPress={onAddNewReservation}>
          <View style={styles.addNewIcon}>
            <Plus color={myColors.primary} width={12} height={12} />
          </View>
          <Text style={styles.addNewTxt}>
            {t('add_new_reservation') || 'Add new Reservation'}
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

export default ShareReservationsModal;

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
