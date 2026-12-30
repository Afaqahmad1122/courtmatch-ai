import moment from 'moment';
import Button from './Button';
import React, { useEffect, useState } from 'react';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { normalize } from '../utils/responsive';
import { useAppSelector } from '../redux/hooks';
import { getEventsResType } from '../services/V1/response';
import { useLanguageStyles } from '../constants/golobalStyle';
import { useNavigation } from '@react-navigation/native';
import {
  addUserToEventAction,
  cancelEventAction,
  ensureGameForEventAction,
  getTournamentGamesAction,
  joinEventWaitlistAction,
  leaveEventWaitlistAction,
  removeUserFromMatchAction,
} from '../services/V1/actions';
import { createChat } from '../services/V1/Chat';
import { checkImageUri } from '../utils/functions';
import { getGenderMismatch } from '../utils/eventGender';
import { openReserveCourtForMatch } from '../screens/tournaments/scheduleReserve';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import RNModal from 'react-native-modal';
import {
  CourtSvg,
  ProgramCalendarSvg,
  ChartSvg,
  PeopleSvg,
  CloseSvg,
  SuccessSvg,
} from '../assets/icons';
import ClockIcon from '../assets/icons/svg/ClockIcon';
import MenuChat from '../assets/icons/svg/MenuChat';
import WaitlistIcon from '../assets/icons/svg/WaitlistIcon';
import BottomSheetModalLayout from './BottomSheetModalLayout';
import { calendarAssetsHandler } from '../constants/data';
import MatchPlayerPlaceholder from '../assets/icons/svg/MatchPlayerPlaceholder';
import { ActivityIndicator } from 'react-native-paper';
import { Logger } from '../utils/functions';
import InitialsAvatar from './InitialsAvatar';
import SubmitScoreModal from './SubmitScoreModal';
import FastImage from '@d11/react-native-fast-image';

interface Props {
  item: getEventsResType['data'][0];
  userInfo?: (userId: number) => any;
  onUpdate: (updatedItem: getEventsResType['data'][0]) => void;
  onDelete?: (eventId: number) => void;
}

const SPORT_COLORS = [
  { sportId: 1, bgColor: '#10B9811A', textColor: '#047857' },
  { sportId: 2, bgColor: '#0EA5E91A', textColor: '#0369A1' },
  { sportId: 3, bgColor: '#8B5CF61A', textColor: '#6D28D9' },
  { sportId: 4, bgColor: '#FFE4E6', textColor: '#BE123C' },
  { sportId: 7, bgColor: '#F59E0B1A', textColor: '#B45309' },
  { sportId: 18, bgColor: '#E6ECEA', textColor: '#0D4231' },
];

const MatchCard: React.FC<Props> = ({ item, onUpdate, onDelete }) => {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const navigation = useNavigation();
  const { clubInfo, sports, sportsLevel: levels } = useAppSelector(state => state.clubReducer);
  const { userInfo: me, userClubs } = useAppSelector(state => state.userReducer);
  const currentClub = userClubs?.find((x: any) => x.facilityId == clubInfo?.id);
  const isAdminRole = currentClub?.roleId === 4 || currentClub?.roleId === 8;

  const [isSubmit, setIsSubmit] = useState(false);
  const [isOpeningChat, setIsOpeningChat] = useState(false);
  const [isEnsuringGame, setIsEnsuringGame] = useState(false);
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [isOnWaitlist, setIsOnWaitlist] = useState(false);
  const [showWaitlistSuccessModal, setShowWaitlistSuccessModal] = useState(false);
  const [waitlistPreference, setWaitlistPreference] = useState<'auto' | 'notify'>('auto');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [hasExistingScore, setHasExistingScore] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [showJoinSuccessModal, setShowJoinSuccessModal] = useState(false);
  // Avatar URIs that failed to load at runtime (e.g. expired/broken link) — falls
  // back to the placeholder icon instead of leaving FastImage stuck blank.
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const markImageFailed = (uri: string) =>
    setFailedImages(prev => (prev.has(uri) ? prev : new Set(prev).add(uri)));

  const timeFormat = clubInfo?.timeFormat == 24 ? 'HH:mm' : 'h:mm A';
  const creator = item.users.find(x => x.userId === item?.createdBy);
  
  const players = item.teamSize == 1 ? 2 : 4;
  const eventPlayers = item?.userEvents?.length || 0;
  const spotsRemaining = players - eventPlayers;
  const isPast = moment.unix(item?.endDate).isBefore(moment());

  const sportColor = SPORT_COLORS.find(x => x.sportId == item?.sportId);
  const sportName = sports?.find((x: any) => x.id == item?.sportId)?.name || '';

  const {icon} = calendarAssetsHandler(sportName);

  const levelMin = levels?.find(
    (x: any) => x.sportId == item.sportId && x.id == item.levelMinId,
  );
  const levelMax = levels?.find(
    (x: any) => x.sportId == item.sportId && x.id == item.levelMaxId,
  );
  const levelText =
    levelMin && levelMax
      ? `${levelMin.name} - ${levelMax.name}`
      : levelMin
      ? levelMin.name
      : '';

  const isCreator = me?.userId == item.createdBy;
  const isJoined = item.userEvents?.find(
    (x: any) => x.userId === me?.userId,
  );
  const canChat = isCreator || !!isJoined || isAdminRole || !isPast;
  const hasLeaveAction = !isAdminRole && !isCreator && !!isJoined;
  const canJoin =
    !isAdminRole && !isCreator && !isJoined && !isPast && spotsRemaining > 0;

  useEffect(() => {
    if (!isAdminRole && !isCreator) return;
    if (!item?.id) return;
    let cancelled = false;
    (async () => {
      const res = await getTournamentGamesAction(item.id);
      if (cancelled) return;
      const games = Array.isArray(res) ? res : res?.data ?? [];
      const hasScore = games.some(
        (g: any) =>
          (g?.teams?.[0]?.scores?.[0]?.setData?.length || 0) > 0 ||
          (g?.teams?.[1]?.scores?.[0]?.setData?.length || 0) > 0,
      );
      setHasExistingScore(hasScore);
    })();
    return () => {
      cancelled = true;
    };
  }, [item?.id, isAdminRole, isCreator]);

  const chatHandler = async () => {
    if (!me?.userId || !clubInfo?.id) {
      return;
    }
    setIsOpeningChat(true);
    try {
      const participantIds = new Set<number>();
      (item.userEvents || []).forEach((x: any) => participantIds.add(x.userId));
      if (item.createdBy) participantIds.add(item.createdBy);
      participantIds.add(me.userId);
      const participants = Array.from(participantIds).map(userId => ({ userId }));

      const res: any = await createChat({
        participants,
        messages: '',
        facilityId: clubInfo.id,
        eventId: item.id,
      });
      const chatId = res?.data?._id;
      if (chatId) {
        (navigation as any).navigate('MessageIndex', { id: chatId });
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (err) {
      Logger({ data: err, code: 'open match chat' });
      Toast.show({
        type: 'error',
        text2: t('error_occurred') || 'An error occurred',
      });
    } finally {
      setIsOpeningChat(false);
    }
  };

  const reserveCourtHandler = async () => {
    setIsEnsuringGame(true);
    try {
      const game = await ensureGameForEventAction(item.id);
      if (!game || !(game as any)?.id) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
        return;
      }
      setIsMenuOpen(false);
      // Matches don't track team/side pairing (unlike tournaments), so split
      // creator vs. the rest — gives a correct 1v1 for singles and a sane
      // default for doubles instead of stacking everyone on one side.
      const allPlayerIds = (item.userEvents || []).map((u: any) => u.userId);
      const opponentIds = allPlayerIds.filter((id: number) => id !== item.createdBy);
      const toTeam = (ids: number[]) => ids.map(id => ({ id, userId: id }));
      await openReserveCourtForMatch({
        navigation,
        match: {
          id: (game as any).id,
          teams: [
            { users: toTeam([item.createdBy]) },
            { users: toTeam(opponentIds) },
          ],
        },
        userInfo: item.users || [],
        clubId: clubInfo?.id,
        onDone: () => onUpdate(item),
      });
    } finally {
      setIsEnsuringGame(false);
    }
  };

  const joinHandler = async () => {
    console.log('joinHandler');
    if (!me?.userId) {
      return;
    }
    const genderMismatch = getGenderMismatch(item.genderCode, me.gender);
    if (genderMismatch) {
      Toast.show({
        type: 'error',
        text2: t('gender_restricted_event', {
          gender: t(genderMismatch === 'M' ? 'men' : 'women'),
        }),
      });
      return;
    }
    setIsSubmit(true);
    try {
      const res = await addUserToEventAction({
        userIds: [me.userId],
        eventId: item.id,
      });
      if (res && !(res as any).error) {
        const newUserEvent = {
          userId: me.userId,
          confirmed: 1 as 0 | 1,
          firstName: me.firstName,
          lastName: me.lastName,
          profileImage: me.profileImage,
        };
        onUpdate({
          ...item,
          userEvents: [...(item.userEvents || []), newUserEvent],
        });
        setShowJoinSuccessModal(true);
      } else {
        const msg =
          (res as any)?.error || t('error_occurred') || 'An error occurred';
        Toast.show({type: 'error', text2: msg});
      }
    } finally {
      setIsSubmit(false);
    }
  };

  const joinWaitlistHandler = async () => {
    if (!me?.userId) {
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const res = await joinEventWaitlistAction({
        userIds: [me.userId],
        eventId: item.id,
        autoBook: false,
      });
      if (res && !(res as any).error) {
        setIsOnWaitlist(true);
        setShowWaitlistSuccessModal(true);
      } else {
        const msg =
          (res as any)?.error || t('error_occurred') || 'An error occurred';
        if (String(msg).toLowerCase().includes('waitlist')) {
          setIsOnWaitlist(true);
          Toast.show({
            type: 'info',
            text2: t('already_on_waitlist') || "You're already on the waitlist",
          });
        } else {
          Toast.show({type: 'error', text2: msg});
        }
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const leaveWaitlistHandler = async () => {
    if (!me?.userId) {
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      const res = await leaveEventWaitlistAction(item.id);
      if (res && !(res as any).error) {
        setIsOnWaitlist(false);
        Toast.show({
          type: 'success',
          text2: t('left_waitlist') || 'You left the waitlist',
        });
      } else {
        const msg =
          (res as any)?.error || t('error_occurred') || 'An error occurred';
        Toast.show({type: 'error', text2: msg});
      }
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  const leaveHandler = async () => {
    if (!me?.userId) {
      return;
    }
    setIsSubmit(true);
    try {
      const res = await removeUserFromMatchAction({
        userIds: [me.userId],
        eventId: item.id,
      });
      if (res && !(res as any).error) {
        onUpdate({
          ...item,
          userEvents: (item.userEvents || []).filter(
            (x: any) => x.userId !== me.userId,
          ),
        });
        Toast.show({
          type: 'success',
          text2: t('left_match') || 'You left the match successfully',
        });
      } else {
        Toast.show({
          type: 'error',
          text2:
            (res as any)?.error || t('error_occurred') || 'An error occurred',
        });
      }
    } finally {
      setIsSubmit(false);
    }
  };

  const editHandler = () => {
    setIsMenuOpen(false);
    (navigation as any).navigate('AddMatch', { activeId: item });
  };

  const deleteHandler = async () => {
    if (!clubInfo?.id) return;
    setIsDeleting(true);
    try {
      const res = await cancelEventAction(item.id);
      if (res && res?.status?.toString().startsWith('2')) {
        setIsMenuOpen(false);
        onDelete?.(item.id);
        Toast.show({
          type: 'success',
          text2: t('match_deleted') || 'Match deleted',
        });
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: t('error_occurred') || 'An error occurred',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const otherPlayers = item.userEvents?.filter(
    (x: any) => x.userId != item.createdBy,
  ) || [];



  return (
    <View style={styles.container}>
      {/* Date and Time */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.headerActions,
            hasLeaveAction && styles.headerActionsBesideButton,
          ]}>
          {canChat ? (
            <Pressable
              hitSlop={8}
              disabled={isOpeningChat}
              onPress={chatHandler}
              style={styles.chatButton}>
              {isOpeningChat ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <MenuChat width={24} height={24} color={myColors.primary} />
              )}
            </Pressable>
          ) : null}
          {isAdminRole || isCreator ? (
            <Pressable
              hitSlop={8}
              onPress={() => setIsMenuOpen(true)}
              style={styles.adminMenuButton}>
              <Text style={styles.adminMenuDots}>•••</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
          <ProgramCalendarSvg />
          <Text style={styles.baseRowTxt}>
            {moment.unix(item?.startDate).format('dddd MMM DD')}
          </Text>
        </View>
        <View style={[styles.row, { flexDirection: langStyle.flexDirection, marginTop: 8 }]}>
          <ClockIcon />
          <Text style={styles.baseRowTxt}>
            {moment.unix(item?.startDate).format(timeFormat)} -{' '}
            {moment.unix(item?.endDate).format(timeFormat)}
          </Text>
        </View>
      </View>

      <Modal
        transparent
        visible={isDeleteConfirmOpen}
        animationType="fade"
        onRequestClose={() => setIsDeleteConfirmOpen(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIsDeleteConfirmOpen(false)}>
          <Pressable style={styles.confirmModal} onPress={() => { }}>
            <Text style={styles.confirmTitle}>
              {t('confirm_delete_match_title') || 'Delete match?'}
            </Text>
            <Text style={styles.confirmDesc}>
              {t('confirm_delete_match_desc') ||
                'This action cannot be undone.'}
            </Text>

            <View style={styles.confirmActions}>
              <Pressable
                style={styles.confirmCancelBtn}
                onPress={() => setIsDeleteConfirmOpen(false)}>
                <Text style={styles.confirmCancelText}>
                  {t('cancel') || 'Cancel'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.confirmDeleteBtn}
                disabled={isDeleting}
                onPress={async () => {
                  setIsDeleteConfirmOpen(false);
                  await deleteHandler();
                }}>
                <Text style={styles.confirmDeleteText}>
                  {t('confirm_delete') || 'Delete'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <RNModal
        useNativeDriver={true}
        animationInTiming={300}
        animationOutTiming={300}
        animationIn="fadeIn"
        animationOut="fadeOut"
        isVisible={showJoinSuccessModal}
        backdropOpacity={0.5}
        style={styles.joinSuccessModal}
      >
        <View style={styles.joinSuccessModalContent}>
          <View style={styles.joinSuccessModalHeader}>
            <Text style={styles.joinSuccessModalTitle}>
              {t('you_re_in') || "You're In!"}
            </Text>
            <Pressable
              onPress={() => setShowJoinSuccessModal(false)}
              style={styles.joinSuccessModalClose}
              hitSlop={12}
            >
              <CloseSvg />
            </Pressable>
          </View>
          <View style={styles.joinSuccessIconWrapper}>
            <View style={styles.joinSuccessIconOuter}>
              <SuccessSvg width={normalize(48)} height={normalize(48)} />
            </View>
          </View>
          <View style={styles.joinSuccessChipsRow}>
            {sportName && (
              <View
                style={[
                  styles.joinSuccessChip,
                  {
                    backgroundColor: sportColor?.bgColor || myColors.lightBlue,
                    flexDirection: 'row',
                    gap: 4,
                  },
                ]}
              >
                {icon}
                <Text
                  style={[
                    styles.joinSuccessChipText,
                    { color: sportColor?.textColor || myColors.darkBlue },
                  ]}
                >
                  {sportName}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.joinSuccessChip,
                {
                  backgroundColor: sportColor?.bgColor || myColors.lightBlue,
                },
              ]}
            >
              <Text
                style={[
                  styles.joinSuccessChipText,
                  { color: sportColor?.textColor || myColors.darkBlue },
                ]}
              >
                {item.teamSize == 1 ? 'Singles' : 'Doubles'}
              </Text>
            </View>
            {levelText ? (
              <View
                style={[
                  styles.joinSuccessChip,
                  {
                    backgroundColor: sportColor?.bgColor || myColors.lightBlue,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.joinSuccessChipText,
                    { color: sportColor?.textColor || myColors.darkBlue },
                  ]}
                >
                  {levelText}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.joinSuccessDetailRow, { flexDirection: langStyle.flexDirection }]}>
            <ProgramCalendarSvg />
            <Text style={styles.joinSuccessDetailText}>
              {moment.unix(item?.startDate).format('dddd MMM DD')}
            </Text>
          </View>
          <View style={[styles.joinSuccessDetailRow, { flexDirection: langStyle.flexDirection }]}>
            <ClockIcon />
            <Text style={styles.joinSuccessDetailText}>
              {moment.unix(item?.startDate).format(timeFormat)} -{' '}
              {moment.unix(item?.endDate).format(timeFormat)}
            </Text>
          </View>
          <Text style={styles.joinSuccessMessage}>
            {t('successfully_added_to_matches') ||
              'Successfully added to your matches.'}
          </Text>
          <Pressable
            onPress={() => setShowJoinSuccessModal(false)}
            style={styles.joinSuccessOkayBtn}
          >
            <Text style={styles.joinSuccessOkayText}>
              {t('okay') || 'Okay'}
            </Text>
          </Pressable>
        </View>
      </RNModal>

      <RNModal
        useNativeDriver={true}
        animationInTiming={300}
        animationOutTiming={300}
        animationIn="fadeIn"
        animationOut="fadeOut"
        isVisible={showWaitlistSuccessModal}
        backdropOpacity={0.5}
        style={styles.waitlistModal}
      >
        <View style={styles.waitlistModalContent}>
          <View style={styles.waitlistModalHeader}>
            <Text style={styles.waitlistModalTitle}>
              {t('joined_the_waitlist') || 'Joined the Waitlist'}
            </Text>
            <Pressable
              onPress={() => setShowWaitlistSuccessModal(false)}
              style={styles.joinSuccessModalClose}
              hitSlop={12}
            >
              <CloseSvg />
            </Pressable>
          </View>

          <View style={styles.waitlistSuccessIconWrapper}>
            <View style={styles.waitlistSuccessIcon}>
              <Text style={styles.waitlistSuccessCheck}>{'✓'}</Text>
            </View>
          </View>
          <Text style={styles.waitlistSuccessMessage}>
            {t('successfully_joined_waitlist') || 'Successfully Joined the Waitlist'}
          </Text>
          <Text style={styles.waitlistSuccessDate}>
            {moment.unix(item?.startDate).format('dddd MMM DD')} -{' '}
            {moment.unix(item?.startDate).format(timeFormat)} -{' '}
            {moment.unix(item?.endDate).format(timeFormat)}
          </Text>

          <View style={styles.waitlistDivider} />

          <Text style={styles.waitlistSectionLabel}>
            {t('when_my_name_comes_up') || 'When my name comes up on a waitlist'}
          </Text>

          <Pressable
            onPress={() => setWaitlistPreference('auto')}
            style={[
              styles.waitlistOptionCard,
              waitlistPreference === 'auto' && styles.waitlistOptionCardSelected,
            ]}
          >
            <View style={styles.waitlistOptionRow}>
              <View
                style={[
                  styles.waitlistRadioOuter,
                  waitlistPreference === 'auto' && styles.waitlistRadioOuterSelected,
                ]}
              >
                {waitlistPreference === 'auto' ? (
                  <View style={styles.waitlistRadioInner} />
                ) : null}
              </View>
              <View style={styles.waitlistOptionTextWrapper}>
                <View style={styles.waitlistOptionTitleRow}>
                  <Text style={styles.waitlistOptionTitle}>
                    {t('book_me_automatically') || 'Book me automatically'}
                  </Text>
                  <View style={styles.waitlistRecommendedChip}>
                    <Text style={styles.waitlistRecommendedChipText}>
                      {t('recommended') || 'Recommended'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.waitlistOptionDesc}>
                  {t('book_me_automatically_desc') ||
                    "I'll be added to the event without needing to confirm."}
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setWaitlistPreference('notify')}
            style={[
              styles.waitlistOptionCard,
              waitlistPreference === 'notify' && styles.waitlistOptionCardSelected,
            ]}
          >
            <View style={styles.waitlistOptionRow}>
              <View
                style={[
                  styles.waitlistRadioOuter,
                  waitlistPreference === 'notify' && styles.waitlistRadioOuterSelected,
                ]}
              >
                {waitlistPreference === 'notify' ? (
                  <View style={styles.waitlistRadioInner} />
                ) : null}
              </View>
              <View style={styles.waitlistOptionTextWrapper}>
                <Text style={styles.waitlistOptionTitle}>
                  {t('send_me_notification_first') || 'Send me a notification first'}
                </Text>
                <Text style={styles.waitlistOptionDesc}>
                  {t('send_me_notification_first_desc') ||
                    "I'll get a time-limited alert to claim my spot."}
                </Text>
                <View style={styles.waitlistTimeChip}>
                  <Text style={styles.waitlistTimeChipText}>
                    {t('waitlist_time_window') || '1 hours away - 1 hours to Confirm'}
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>

          <View style={styles.waitlistModalFooter}>
            <Pressable
              onPress={() => setShowWaitlistSuccessModal(false)}
              style={styles.waitlistCancelBtn}
            >
              <Text style={styles.waitlistCancelBtnText}>
                {t('cancel') || 'Cancel'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setShowWaitlistSuccessModal(false)}
              style={styles.waitlistSaveBtn}
            >
              <Text style={styles.waitlistSaveBtnText}>
                {t('save') || 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>
      </RNModal>

      {(isAdminRole || isCreator) && (
      <BottomSheetModalLayout
        isBottomSheetOpen={isMenuOpen}
        onDismiss={() => setIsMenuOpen(false)}>
        <View style={styles.adminSheetContent}>
          <Pressable
            onPress={() => {
              setIsMenuOpen(false);
              (navigation as any).navigate('ManageLeaguePlayers', {
                eventId: item.id,
                capacity: players,
                teamSize: item.teamSize,
                eventGenderCode: item.genderCode,
                eventType: 'match',
                onDone: () => onUpdate(item),
              });
            }}
            style={styles.adminSheetItem}>
            <Text style={styles.adminSheetItemText}>
              {t('manage_players') || 'Manage Players'}
            </Text>
          </Pressable>
          <View style={styles.menuDivider} />
          <Pressable
            disabled={isEnsuringGame}
            onPress={reserveCourtHandler}
            style={styles.adminSheetItem}>
            <View style={styles.adminSheetItemRow}>
              <Text style={styles.adminSheetItemText}>
                {t('reserve_court') || 'Reserve Court'}
              </Text>
              {isEnsuringGame ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : null}
            </View>
          </Pressable>
          <View style={styles.menuDivider} />
          <Pressable
            onPress={() => {
              setIsMenuOpen(false);
              setShowScoreModal(true);
            }}
            style={styles.adminSheetItem}>
            <Text style={styles.adminSheetItemText}>
              {hasExistingScore
                ? t('edit_score') || 'Edit Score'
                : t('submit_score') || 'Submit Score'}
            </Text>
          </Pressable>
          <View style={styles.menuDivider} />
          <Pressable
            onPress={() => {
              setIsMenuOpen(false);
              editHandler();
            }}
            style={styles.adminSheetItem}>
            <Text style={styles.adminSheetItemText}>
              {t('edit_match') || 'Edit Match'}
            </Text>
          </Pressable>
          <View style={styles.menuDivider} />
          <Pressable
            onPress={() => {
              setIsMenuOpen(false);
              setIsDeleteConfirmOpen(true);
            }}
            disabled={isDeleting}
            style={styles.adminSheetItem}>
            <Text style={styles.menuItemDanger}>
              {t('cancel_match') || 'Cancel Match'}
            </Text>
          </Pressable>
        </View>
      </BottomSheetModalLayout>
      )}

      <SubmitScoreModal
        visible={showScoreModal}
        item={item}
        onClose={() => setShowScoreModal(false)}
        onSuccess={() => {
          setHasExistingScore(true);
          onUpdate(item);
        }}
      />

      {/* Sport, Type, Gender, Level */}
      <View style={styles.badgesContainer}>
        {sportName && (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: sportColor?.bgColor || myColors.neutral95,
                flexDirection: 'row',
                gap: 4
              },
            ]}>
            {icon}
            <Text
              style={[
                styles.badgeText,
                { color: sportColor?.textColor || myColors.neutral40 },
              ]}>
              {sportName}
            </Text>
          </View>
        )}
        <View
          style={[
            styles.badge,
            {
              backgroundColor: sportColor?.bgColor || myColors.neutral95,
            },
          ]}>
          <Text
            style={[
              styles.badgeText,
              { color: sportColor?.textColor || myColors.neutral40 },
            ]}>
            {item.genderCode == 'M'
              ? `Men's ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
              : item.genderCode == 'F'
              ? `Women's ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
              : item.genderCode == 'A'
              ? `Mixed ${item.teamSize == 1 ? 'Singles' : 'Doubles'}`
              : item.teamSize == 1
              ? 'Singles'
              : 'Doubles'}
          </Text>
        </View>
        {levelText && (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: sportColor?.bgColor || myColors.neutral95,
              },
            ]}>
            <Text
              style={[
                styles.badgeText,
                { color: sportColor?.textColor || myColors.neutral40 },
              ]}>
              {levelText}
            </Text>
          </View>
        )}
      </View>

      {/* Created By */}
      <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
        <Text style={styles.labelTxt}>By </Text>
        {checkImageUri(creator?.profileImage ?? undefined) && !failedImages.has(creator.profileImage) ? (
          <FastImage
            source={{ uri: creator.profileImage }}
            style={styles.profileImage}
            onError={() => markImageFailed(creator.profileImage)}
          />
        ) : (
          <InitialsAvatar
            userId={creator?.userId ?? item.createdBy}
            firstName={creator?.firstName}
            lastName={creator?.lastName}
            size={40}
          />
        )}
        <Text style={[styles.baseRowTxt, { fontFamily: font[400] }]}>
          {isCreator ? 'You' : creator?.firstName || 'Unknown'}
        </Text>
        {/* Players */}
        <View style={styles.playersContainer}>
          <View style={styles.playersRow}>
            {otherPlayers.map((player: any, index: number) => {
              const playerData = item.users.find((p: any) => p.userId === player.userId);
              return (
                <View key={index} style={styles.playerImageWrapper}>
                  {checkImageUri(playerData?.profileImage ?? undefined) && !failedImages.has(playerData.profileImage) ? (
                    <FastImage
                      source={{ uri: playerData.profileImage }}
                      style={styles.playerImage}
                      onError={() => markImageFailed(playerData.profileImage)}
                    />
                  ) : (
                    <InitialsAvatar
                      userId={player.userId}
                      firstName={playerData?.firstName ?? player.firstName}
                      lastName={playerData?.lastName ?? player.lastName}
                      size={40}
                    />
                  )}
                </View>
              );
            })}
            {Array.from({ length: spotsRemaining }, (_, i) => (
              <View key={`placeholder-${i}`} style={styles.playerImageWrapper}>
                <MatchPlayerPlaceholder width={(40)} height={(40)} />
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Spots Remaining */}
      <View style={styles.spotsContainer}>
        {isPast ? (
          <View style={styles.completedBadge}>
            <Text style={styles.completedBadgeText}>
              {t('completed') || 'Completed'}
            </Text>
          </View>
        ) : spotsRemaining > 0 ? (
          <View style={styles.spotsRow}>
            <View
              style={[
                styles.spotsBadge,
                spotsRemaining > players / 2
                  ? styles.spotsBadgeGood
                  : styles.spotsBadgeWarning,
              ]}>
              <Text style={[styles.spotsText, spotsRemaining > players / 2 ? styles.spotsBadgeGoodText : styles.spotsBadgeWarningText]}>{spotsRemaining}</Text>
            </View>
            <Text style={styles.spotsLabel}> of </Text>
            <View style={styles.spotsTotalBadge}>
              <Text style={styles.spotsText}>{players}</Text>
            </View>
            <Text style={styles.spotsLabel}> spots remaining</Text>
          </View>
        ) : (
          <View className='w-full'>
            <View className='w-[120px] rounded bg-[#FCEEEE] h-[24px] items-center justify-center px-2'>
              <Text style={styles.spotsTextFull} className='text-xs font-normal'>No open spots</Text>
            </View>
          </View>
        )}
        {!isPast && !isAdminRole && !isCreator && !isJoined && spotsRemaining <= 0 ? (
          <Pressable
            disabled={isJoiningWaitlist}
            onPress={isOnWaitlist ? leaveWaitlistHandler : joinWaitlistHandler}
            style={[
              styles.joinWaitlistButton,
              isOnWaitlist && styles.joinedWaitlistButton,
            ]}>
            {isJoiningWaitlist ? (
              <ActivityIndicator
                size="small"
                color={isOnWaitlist ? myColors.success30 : myColors.primary}
              />
            ) : (
              <WaitlistIcon
                width={18}
                height={18}
                color={isOnWaitlist ? myColors.success30 : myColors.primary}
              />
            )}
            <Text
              style={[
                styles.joinWaitlistButtonText,
                isOnWaitlist && styles.joinedWaitlistButtonText,
              ]}>
              {isOnWaitlist
                ? t('joined_waitlist_button') || 'Joined Waitlist'
                : t('join_waitlist') || 'Join Waitlist'}
            </Text>
          </Pressable>
        ) : null}
        {canJoin ? (
          <Pressable
            disabled={isSubmit}
            onPress={joinHandler}
            style={styles.joinButton}>
            {isSubmit ? <ActivityIndicator size="small" color={myColors.primary} /> : null}
            <Text style={styles.joinButtonText}>{t('join') || 'Join'}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        {hasLeaveAction ? (
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={isSubmit}
            onPress={leaveHandler}
            style={styles.leaveButton}>
            {isSubmit ? <ActivityIndicator size="small" color={'#BE123C'} /> : null}
            <Text style={styles.leaveButtonText}>{t('leave') || 'Leave'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

export default React.memo(MatchCard);

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',


    marginVertical: normalize(16),


  },
  headerRow: {
    marginBottom: normalize(12),
    position: 'relative',
    zIndex: 1000,
    elevation: 10,
  },
  headerActions: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  headerActionsBesideButton: {
    top: -16,
    right: 108,
  },
  menuItemDanger: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: '#DC2626',
  },
  menuDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    paddingHorizontal: normalize(20),
  },
  confirmModal: {
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(16),
  },
  confirmTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginBottom: normalize(6),
  },
  confirmDesc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
    marginBottom: normalize(14),
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: normalize(10),
  },
  confirmCancelBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  confirmDeleteBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(6),
    justifyContent: 'flex-start',
  },
  baseRowTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
    marginBottom: normalize(12),
  },
  badge: {
    height: normalize(24),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(14),
  },
  labelTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
    marginRight: normalize(4),
  },
  profileImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: normalize(4),
  },
  playersContainer: {
    marginBottom: normalize(12),
    marginLeft: 12
  },
  playersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(8),
  },
  playerImageWrapper: {
    marginLeft: normalize(-12),
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: normalize(20),
  },
  playerImage: {
    width: (40),
    height: (40),
    borderRadius: normalize(20),
  },
  spotsContainer: {
    marginBottom: normalize(12),
    gap: normalize(18),
  },
  joinWaitlistButton: {
    width: '100%',
    height: normalize(40),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(4),
  },
  joinedWaitlistButton: {
    backgroundColor: myColors.success95,
    borderColor: myColors.success95,
  },
  joinWaitlistButtonText: {
    color: myColors.primary,
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    textTransform: 'capitalize',
  },
  joinedWaitlistButtonText: {
    color: myColors.success30,
  },
  spotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spotsBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(4),
    justifyContent: 'center',
    alignItems: 'center',
  },
  spotsBadgeGoodText: {
    color: myColors['neutral40']
  },
  spotsBadgeWarningText: {
    color: myColors['error40']
  },
  spotsBadgeGood: {
    backgroundColor: '#EAFAF6',
  },
  spotsBadgeWarning: {
    backgroundColor: '#FCEEEE',
  },
  spotsBadgeFull: {
    backgroundColor: '#FCEEEE',
    paddingHorizontal: normalize(8),
  },
  spotsText: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(14),
  },
  completedBadge: {
    alignSelf: 'flex-start',
    height: normalize(24),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: '#E6F4F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedBadgeText: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(14),
    color: '#0369A1',
  },
  spotsTextFull: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(14),
    color: '#BE123C',
  },
  spotsTotalBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: normalize(4),
  },
  spotsLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  actionsContainer: {
    marginTop: normalize(8),
    position: 'absolute',
    top: -20,
    right: 0,
    zIndex: 99999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  chatButton: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminMenuButton: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminMenuDots: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.primary,
    letterSpacing: 1,
  },
  adminSheetContent: {
    paddingHorizontal: normalize(20),
    paddingTop: normalize(8),
    paddingBottom: normalize(28),
  },
  adminSheetItem: {
    paddingVertical: normalize(16),
  },
  adminSheetItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adminSheetItemText: {
    fontFamily: font[400],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  editButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: myColors.primary,
  },
  editButtonText: {
    color: myColors.primary,
  },
  leaveButton: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    width: 100,
    height: 40,
    borderWidth: 1,
    borderColor: '#BE123C',
    gap: normalize(8),
  },
  leaveButtonText: {
    color: '#BE123C',
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(16),
  },

  joinButton: {
    backgroundColor: '#fff',
    width: '100%',
    height: normalize(40),
    borderWidth: 1,
    borderRadius: normalize(4),
    borderColor: myColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
  },
  joinButtonText: {
    color: myColors.primary,
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(16),
  },
  joinSuccessModal: {
    margin: normalize(24),
    justifyContent: 'center',
    alignItems: 'center',
  },
  joinSuccessModalContent: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(24),
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    width: '100%',
    maxWidth: normalize(340),
    alignItems: 'center',
  },
  joinSuccessModalHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(16),
  },
  joinSuccessModalTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
    flex: 1,
  },
  joinSuccessModalClose: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(18),
    backgroundColor: myColors.gray60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinSuccessIconWrapper: {
    marginBottom: normalize(16),
  },
  joinSuccessIconOuter: {
    width: normalize(88),
    height: normalize(88),
    borderRadius: normalize(44),
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: myColors.lightGreen,
    backgroundColor: myColors.success99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinSuccessChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginBottom: normalize(16),
    justifyContent: 'center',
  },
  joinSuccessChip: {
    height: normalize(28),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(6),
    justifyContent: 'center',
    alignItems: 'center',
  },
  joinSuccessChipText: {
    fontFamily: font[500],
    fontSize: normalize(13),
  },
  joinSuccessDetailRow: {
    gap: normalize(6),
    alignItems: 'center',
    marginBottom: normalize(8),
    alignSelf: 'flex-start',
  },
  joinSuccessDetailText: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  joinSuccessMessage: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
    textAlign: 'center',
    lineHeight: normalize(22),
    marginBottom: normalize(24),
    marginTop: normalize(8),
  },
  joinSuccessOkayBtn: {
    alignSelf: 'flex-end',
    backgroundColor: myColors.primary,
    paddingHorizontal: normalize(24),
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
  },
  joinSuccessOkayText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
  waitlistModal: {
    margin: normalize(24),
    justifyContent: 'center',
    alignItems: 'center',
  },
  waitlistModalContent: {
    backgroundColor: myColors.white,
    borderRadius: normalize(16),
    paddingHorizontal: normalize(20),
    paddingTop: normalize(20),
    paddingBottom: normalize(20),
    width: '100%',
    maxWidth: normalize(360),
  },
  waitlistModalHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(16),
  },
  waitlistModalTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral30,
    flex: 1,
  },
  waitlistSuccessIconWrapper: {
    alignItems: 'center',
    marginBottom: normalize(12),
  },
  waitlistSuccessIcon: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(12),
    backgroundColor: myColors.success40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitlistSuccessCheck: {
    color: myColors.white,
    fontSize: normalize(24),
    fontFamily: font[700],
  },
  waitlistSuccessMessage: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.success30,
    textAlign: 'center',
    marginBottom: normalize(6),
  },
  waitlistSuccessDate: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
    textAlign: 'center',
    marginBottom: normalize(16),
  },
  waitlistDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
    marginBottom: normalize(16),
  },
  waitlistSectionLabel: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
    textAlign: 'center',
    marginBottom: normalize(12),
  },
  waitlistOptionCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(10),
  },
  waitlistOptionCardSelected: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  waitlistOptionRow: {
    flexDirection: 'row',
    gap: normalize(10),
  },
  waitlistRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(2),
  },
  waitlistRadioOuterSelected: {
    borderColor: myColors.primary,
  },
  waitlistRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  waitlistOptionTextWrapper: {
    flex: 1,
  },
  waitlistOptionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginBottom: normalize(4),
  },
  waitlistOptionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  waitlistRecommendedChip: {
    backgroundColor: myColors.primary95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
  },
  waitlistRecommendedChipText: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  waitlistOptionDesc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
    lineHeight: normalize(18),
  },
  waitlistTimeChip: {
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    marginTop: normalize(8),
    alignSelf: 'flex-start',
  },
  waitlistTimeChipText: {
    fontFamily: font[500],
    fontSize: normalize(11),
    color: myColors.neutral40,
  },
  waitlistModalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: normalize(16),
    marginTop: normalize(12),
  },
  waitlistCancelBtn: {
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(8),
  },
  waitlistCancelBtnText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  waitlistSaveBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(8),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(20),
  },
  waitlistSaveBtnText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
