import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {useTranslation} from 'react-i18next';
import {useNavigation} from '@react-navigation/native';
import {lightTheme} from '../../constants/theme';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {ScreenProp} from '../../navigation/types';
import MyHeader from '../../components/MyHeader';
import ROW from '../../components/ROW';
import Button from '../../components/Button';
import HtmlText from '../../components/HtmlText';
import TitleText from '../../components/TitleText';
import SportPlaceholder from '../../components/SportPlaceholder';
import EventLinkPasswordGate from '../../components/EventLinkPasswordGate';
import {useEventLinkAccessGate} from '../../hooks/useEventLinkAccessGate';
import {useEventWaiver} from '../../hooks/useEventWaiver';
import {
  BillSvg,
  CatSvg,
  ChartSvg,
  CloseSvg,
  CourtSvg,
  PeopleSvg,
  ProgramCalendarSvg,
  RulesSvg,
} from '../../assets/icons';
import {
  getCalcuttaTournamentAction,
  getDoubleEliminationTournamentAction,
  getLeagueAction,
  getPlayOffTournamentAction,
  getRoundRobinRotateTournamentAction,
  getRoundRobinTournamentAction,
  getSingleEliminationTournamentAction,
  getTournamentGamesAction,
  deleteGameScoreAction,
} from '../../services/V1/actions';
import {useAppSelector} from '../../redux/hooks';
import {
  formatTournamentTypeName,
  mapTournamentDataToBracket,
} from '../../utils/tournamentUtils';
import TournamentStandingTab from './TournamentStandingTab';
import TournamentRoundsTab from './TournamentRoundsTab';
import TournamentSchedule from './TournamentSchedule';
import MatchDetailModal from './MatchDetailModal';
import LeagueCard from '../../components/LeagueCard';
import {useFacilityPermission} from '../../utils/useFacilityPermission';
import ScoreModal from './ScoreModal';
import {deleteScheduleForMatch, openReserveCourtForMatch} from './scheduleReserve';

type Tab = 'standing' | 'rounds' | 'schedules';

interface Props {
  route: {params: {id: number; name?: string; linkToken?: string; token?: string}};
}

const fetchTournamentData = async (
  eventId: number,
  tournamentType: string,
) => {
  switch (tournamentType) {
    case 'single_elimination':
      return getSingleEliminationTournamentAction(eventId);
    case 'double_elimination':
      return getDoubleEliminationTournamentAction(eventId);
    case 'round_robin':
      return getRoundRobinTournamentAction(eventId);
    case 'round_robin_rotate':
      return getRoundRobinRotateTournamentAction(eventId);
    case 'round_robin_single':
    case 'round_robin_double':
      return getPlayOffTournamentAction(eventId);
    case 'calcutta':
      return getCalcuttaTournamentAction(eventId);
    default:
      return getSingleEliminationTournamentAction(eventId);
  }
};

function TournamentDetailContent({route}: Props) {
  const colors = lightTheme.colors;
  const navigation = useNavigation<ScreenProp>();

  const {id, name} = route.params;

  const [activeTab, setActiveTab] = useState<Tab>('standing');
  const [showInfo, setShowInfo] = useState(false);
  const [event, setEvent] = useState<any>(null);
  const [tournamentData, setTournamentData] = useState<any>(null);
  const [bracketData, setBracketData] = useState<any>(null);
  const [games, setGames] = useState<any[]>([]);
  const [isLoadingEvent, setIsLoadingEvent] = useState(true);
  const [isLoadingBracket, setIsLoadingBracket] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [detailMatch, setDetailMatch] = useState<any>(null);
  const [scoreMatch, setScoreMatch] = useState<any>(null);

  const tournamentType: string =
    event?.tournamentType || event?.data?.[0]?.tournamentType || '';

  const loadEvent = useCallback(async () => {
    const res = await getLeagueAction(id);
    if (res?.data?.[0]) {
      setEvent(res.data[0]);
    }
  }, [id]);

  const loadBracket = useCallback(
    async (type: string) => {
      if (!type) {
        return;
      }
      setIsLoadingBracket(true);
      try {
        const [bracketRes, gamesRes] = await Promise.all([
          fetchTournamentData(id, type),
          getTournamentGamesAction(id),
        ]);
        if (bracketRes) {
          setTournamentData(bracketRes);
          setBracketData(mapTournamentDataToBracket(bracketRes));
        }
        if (gamesRes?.data) {
          setGames(gamesRes.data);
        } else if (Array.isArray(gamesRes)) {
          setGames(gamesRes);
        }
      } finally {
        setIsLoadingBracket(false);
      }
    },
    [id],
  );

  useEffect(() => {
    (async () => {
      setIsLoadingEvent(true);
      await loadEvent();
      setIsLoadingEvent(false);
    })();
  }, [loadEvent]);

  useEffect(() => {
    if (tournamentType) {
      loadBracket(tournamentType);
    }
  }, [tournamentType, loadBracket]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadEvent();
    if (tournamentType) {
      await loadBracket(tournamentType);
    }
    setIsRefreshing(false);
  }, [loadEvent, loadBracket, tournamentType]);

  const {userInfo: currentUser} = useAppSelector(state => state.userReducer);
  const currentUserId: number = currentUser?.userId;
  const {t} = useTranslation();
  const {canManageTournament} = useFacilityPermission();

  const handleDeleteScore = useCallback(
    (match: any) => {
      if (!match?.id) return;
      Alert.alert(
        t('delete_score') || 'Delete Score',
        t('delete_score_confirm') ||
          'Are you sure you want to delete this score?',
        [
          {text: t('cancel') || 'Cancel', style: 'cancel'},
          {
            text: t('delete') || 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteGameScoreAction(match.id);
                Toast.show({
                  type: 'success',
                  text1: t('score_deleted') || 'Score deleted successfully',
                });
                await onRefresh();
              } catch (e) {
                Toast.show({
                  type: 'error',
                  text1: t('failed_delete_score') || 'Failed to delete score',
                });
              }
            },
          },
        ],
      );
    },
    [t, onRefresh],
  );

  const userInfo: any[] = tournamentData?.config?.userInfo ?? [];

  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {waiver: eventWaiver} = useEventWaiver({eventId: id, clubId: clubInfo?.id});
  const [showWaiver, setShowWaiver] = useState(false);
  const handleSchedule = (match: any) =>
    openReserveCourtForMatch({
      navigation,
      match,
      userInfo,
      clubId: clubInfo?.id,
      onDone: onRefresh,
    });

  const handleDeleteSchedule = (match: any) => {
    Alert.alert(
      'Delete Schedule',
      'This will cancel the court reservation and remove the schedule for this match. Are you sure?',
      [
        {text: t('cancel') || 'Cancel', style: 'cancel'},
        {
          text: t('delete') || 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteScheduleForMatch({
                match,
                clubId: clubInfo?.id,
                onDone: onRefresh,
              });
              Toast.show({
                type: 'success',
                text1: 'Schedule deleted successfully',
              });
            } catch (e) {
              Toast.show({
                type: 'error',
                text1: 'Failed to delete schedule',
              });
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, {backgroundColor: colors.background}]}>
      <MyHeader title={event?.name || name || 'Tournament'} icon="back" />

      {/* Info drawer overlay */}
      {showInfo && (
        <>
          {/* Backdrop */}
          <Pressable
            style={styles.backdrop}
            onPress={() => setShowInfo(false)}
          />

          {/* Drawer */}
          <View
            style={[
              styles.drawer,
              {paddingTop: Platform.OS === 'ios' ? 48 : 16},
            ]}>
            {/* Drawer header */}
            <Pressable onPress={() => setShowInfo(false)}>
              <View style={styles.drawerHeader}>
                <TitleText style={styles.drawerTitle} numberOfLines={1}>
                  {event?.name}
                </TitleText>
                <CloseSvg />
              </View>
            </Pressable>

            {/* Cover image */}
            {event?.imageLinks?.files?.length > 0 ? (
              <FastImage
                style={styles.drawerImage}
                source={{uri: event.imageLinks.files[0].link}}
              />
            ) : (
              <ROW w={'100%'} style={styles.drawerImage} br={6}>
                <SportPlaceholder sportId={event?.sportId} />
              </ROW>
            )}

            <View style={styles.drawerInfo}>
              {/* Tournament format badge */}
              {tournamentType ? (
                <View style={styles.formatBadge}>
                  <Text style={styles.formatBadgeText}>
                    {formatTournamentTypeName(tournamentType)}
                  </Text>
                </View>
              ) : null}

              {/* Facility event type */}
              {event?.facilityEventTypeName ? (
                <View style={styles.typeBadge}>
                  <Text style={styles.typeBadgeText}>
                    {event.facilityEventTypeName}
                  </Text>
                </View>
              ) : null}

              <View style={styles.drawerRows}>
                {/* Dates */}
                <View style={styles.infoRow}>
                  <ProgramCalendarSvg />
                  <TitleText style={styles.infoRowText}>
                    {moment
                      .unix(event?.startDate)
                      .format(
                        moment.unix(event?.startDate).year() !== moment().year()
                          ? 'MMM DD, YYYY'
                          : 'MMM DD',
                      )}
                    {event?.endDate ? (
                      <>
                        {' – '}
                        {moment
                          .unix(event?.endDate)
                          .format(
                            moment.unix(event?.endDate).year() !== moment().year()
                              ? 'MMM DD, YYYY'
                              : 'MMM DD',
                          )}
                      </>
                    ) : null}
                  </TitleText>
                </View>

                {/* Facility */}
                {event?.facility?.name ? (
                  <View style={styles.infoRow}>
                    <CourtSvg />
                    <TitleText style={styles.infoRowText}>
                      {event.facility.name}
                    </TitleText>
                  </View>
                ) : null}

                {/* NTRP level */}
                {(event?.levelMinId || event?.levelMaxId) ? (
                  <View style={styles.infoRow}>
                    <ChartSvg />
                    <TitleText style={styles.infoRowText}>
                      NTRP{' '}
                      {event?.levelMinId ? event.levelMinId + ' – ' : ''}
                      {event?.levelMaxId}
                    </TitleText>
                  </View>
                ) : null}

                {/* Capacity */}
                {event?.capacity != null ? (
                  <View style={styles.infoRow}>
                    <PeopleSvg />
                    <TitleText style={styles.infoRowText}>
                      {event.capacity - (event.enrolledCount ?? 0)} of{' '}
                      {event.capacity} spots remaining
                    </TitleText>
                  </View>
                ) : null}

                {/* Cost */}
                {event?.cost != null ? (
                  <View style={styles.infoRow}>
                    <BillSvg />
                    <TitleText style={styles.infoRowText}>
                      {event.cost > 0 ? '$' + event.cost : 'Free'}
                    </TitleText>
                  </View>
                ) : null}

                {/* Singles / Doubles */}
                {event?.teamSize != null ? (
                  <View style={styles.infoRow}>
                    <PeopleSvg />
                    <TitleText style={styles.infoRowText}>
                      {event.teamSize === 1 ? 'Singles' : 'Doubles'}
                    </TitleText>
                  </View>
                ) : null}

                {eventWaiver ? (
                  <Pressable
                    style={styles.infoRow}
                    onPress={() => setShowWaiver(true)}>
                    <RulesSvg />
                    <TitleText style={styles.infoLinkText}>
                      {eventWaiver.name || t('waiver') || 'Waiver'}
                    </TitleText>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </>
      )}

      {/* Sub-header: info trigger row */}
      <ROW row justifybetween aligncenter ph={16}>
        <Pressable onPress={() => setShowInfo(true)}>
          <View style={styles.infoTrigger}>
            <CatSvg />
            <TitleText numberOfLines={1} style={styles.infoTriggerText}>
              {event?.name || name || 'Tournament'}
            </TitleText>
          </View>
        </Pressable>
      </ROW>

      <View style={styles.divider} />

      {/* Tab bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'standing' && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab('standing')}>
          <Text
            style={[
              styles.tabItemText,
              activeTab === 'standing' && styles.tabItemTextActive,
            ]}>
            Standing
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'rounds' && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab('rounds')}>
          <Text
            style={[
              styles.tabItemText,
              activeTab === 'rounds' && styles.tabItemTextActive,
            ]}>
            Rounds
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'schedules' && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab('schedules')}>
          <Text
            style={[
              styles.tabItemText,
              activeTab === 'schedules' && styles.tabItemTextActive,
            ]}>
            Schedules
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {isLoadingEvent ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      ) : (
        <View style={styles.content}>
          {activeTab === 'standing' && (
            <ScrollView
              style={styles.fill}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={onRefresh}
                  tintColor={myColors.primary}
                />
              }>
              {event && !canManageTournament ? (
                <View style={styles.enrollWrap}>
                  <LeagueCard
                    embedded
                    item={event}
                    setIsRefreshing={onRefresh}
                    getData={onRefresh}
                  />
                </View>
              ) : null}
              <TournamentStandingTab
                bracketData={bracketData}
                tournamentData={tournamentData}
                tournamentType={tournamentType}
                event={event}
                userInfo={userInfo}
                isLoading={isLoadingBracket}
              />
            </ScrollView>
          )}
          {activeTab === 'rounds' && (
            <ScrollView
              style={styles.fill}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={onRefresh}
                  tintColor={myColors.primary}
                />
              }>
              <TournamentRoundsTab
                bracketData={bracketData}
                tournamentType={tournamentType}
                userInfo={userInfo}
                isLoading={isLoadingBracket}
                maxSet={event?.maxSet}
                teamSize={event?.teamSize}
                onMatchPress={setDetailMatch}
              />
            </ScrollView>
          )}
          {activeTab === 'schedules' && (
            <TournamentSchedule
              games={games}
              userInfo={userInfo}
              isLoading={isLoadingBracket}
              tournamentType={tournamentType}
              event={event}
              bracketData={bracketData}
              isAdmin
              onRefresh={onRefresh}
            />
          )}
        </View>
      )}

      <MatchDetailModal
        visible={!!detailMatch}
        match={detailMatch}
        userInfo={userInfo}
        currentUserId={currentUserId}
        tournamentType={tournamentType}
        event={event}
        bracketData={bracketData}
        isAdmin
        onClose={() => setDetailMatch(null)}
        onSchedule={handleSchedule}
        onScore={m => setScoreMatch(m)}
        onDeleteScore={m => {
          setDetailMatch(null);
          handleDeleteScore(m);
        }}
        onDeleteSchedule={handleDeleteSchedule}
      />
      <Modal
        visible={showWaiver}
        transparent
        animationType="slide"
        onRequestClose={() => setShowWaiver(false)}>
        <SafeAreaView style={styles.waiverModalContainer}>
          <View style={styles.waiverModalHeader}>
            <TitleText style={styles.waiverModalTitle} numberOfLines={1}>
              {eventWaiver?.name || t('waiver') || 'Waiver'}
            </TitleText>
            <Pressable onPress={() => setShowWaiver(false)}>
              <CloseSvg />
            </Pressable>
          </View>
          <ScrollView style={styles.waiverModalBody}>
            {eventWaiver?.content ? (
              <HtmlText html={eventWaiver.content} />
            ) : (
              <Text style={styles.waiverEmptyText}>No content added yet.</Text>
            )}
          </ScrollView>
          <View style={styles.waiverModalFooter}>
            <Button
              title={t('close') || 'Close'}
              onPress={() => setShowWaiver(false)}
            />
          </View>
        </SafeAreaView>
      </Modal>
      <ScoreModal
        visible={!!scoreMatch}
        match={scoreMatch}
        userInfo={userInfo}
        tournamentType={tournamentType}
        maxSet={event?.maxSet ?? 3}
        event={event}
        onClose={() => setScoreMatch(null)}
        onSuccess={() => {
          setScoreMatch(null);
          onRefresh();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  enrollWrap: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
  },
  safe: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: normalize(40),
  },

  // Info drawer
  backdrop: {
    backgroundColor: '#00000070',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    zIndex: 99998,
  },
  drawer: {
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(24),
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#fff',
    zIndex: 99999,
    width: '80%',
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(16),
  },
  drawerTitle: {
    flex: 1,
    marginRight: normalize(8),
    fontSize: normalize(16),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  drawerImage: {
    width: '100%',
    aspectRatio: 3 / 2,
    borderRadius: normalize(6),
    overflow: 'hidden',
    position: 'relative',
  },
  drawerInfo: {
    marginTop: normalize(12),
    width: '90%',
  },
  formatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: '#EEEEFF',
    marginBottom: normalize(6),
  },
  formatBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.primary,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    marginBottom: normalize(6),
  },
  typeBadgeText: {
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.primary,
  },
  drawerRows: {
    marginTop: normalize(8),
    gap: normalize(8),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  infoRowText: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
    flex: 1,
  },
  infoLinkText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.primary,
    flex: 1,
  },
  waiverModalContainer: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  waiverModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEB',
  },
  waiverModalTitle: {
    flex: 1,
    marginRight: normalize(8),
    fontSize: normalize(18),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  waiverModalBody: {
    flex: 1,
    padding: normalize(16),
  },
  waiverModalFooter: {
    padding: normalize(16),
  },
  waiverEmptyText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },

  // Sub-header info trigger row
  infoTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(8),
  },
  infoTriggerText: {
    fontSize: normalize(14),
    fontFamily: font[500],
    color: myColors.neutral40,
    maxWidth: '85%',
  },
  divider: {
    backgroundColor: myColors.neutral90,
    height: 1,
    width: '100%',
    marginVertical: normalize(4),
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#ECECF5',
    backgroundColor: '#fff',
  },
  tabItem: {
    flex: 1,
    paddingVertical: normalize(12),
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: myColors.primary,
  },
  tabItemText: {
    fontSize: normalize(13),
    fontFamily: font[500],
    color: '#908F99',
  },
  tabItemTextActive: {
    color: myColors.primary,
    fontFamily: font[600],
  },
  content: {
    flex: 1,
  },
});

export default function TournamentDetail({route}: Props) {
  const gate = useEventLinkAccessGate(
    route?.params?.linkToken ?? route?.params?.token,
  );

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

  return <TournamentDetailContent route={route} />;
}
