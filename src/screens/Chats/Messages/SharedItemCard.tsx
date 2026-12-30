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
import Toast from 'react-native-toast-message';
import {trigger} from 'react-native-haptic-feedback';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {groupReactions} from '../../../constants/reactions';
import {useAppSelector} from '../../../redux/hooks';
import {
  addUserToEventAction,
  removeUserFromMatchAction,
  joinEventWaitlistAction,
  getReservationInfoAction,
  getReservationStatusAction,
  joinReservationAction,
  leaveReservationAction,
} from '../../../services/V1/actions';
import {votePollOption, retractPollVote} from '../../../services/V1/Chat';
import {getUserSocket, emitWithAck} from '../../../services/socket';
import {Logger} from '../../../utils/functions';
import ChatMatchIcon from '../../../assets/icons/svg/ChatMatchIcon';
import JoinMatchSuccessModal from './JoinMatchSuccessModal';
import JoinReservationSuccessModal from './JoinReservationSuccessModal';
import PollResultsModal from './PollResultsModal';
import {ProgramCalendarSvg} from '../../../assets/icons';
import FastImage from '@d11/react-native-fast-image';

const EVENT_TYPES = [
  {id: 1, name: "Men's singles", gender: 'M', size: 1},
  {id: 2, name: "Men's doubles", gender: 'M', size: 2},
  {id: 3, name: "Women's singles", gender: 'F', size: 1},
  {id: 4, name: "Women's doubles", gender: 'F', size: 2},
  {id: 5, name: 'Mixed singles', gender: 'A', size: 1},
  {id: 6, name: 'Mixed doubles', gender: 'A', size: 2},
];

const getInitials = (name?: string) => {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
};

const buildReservationSpots = (reservation: any) => {
  const genderSpots = reservation?.genderSpots
    ? Object.entries(reservation.genderSpots)
        .filter(([, v]: any) => v?.total > 0)
        .map(([gender, v]: any) => ({
          gender,
          total: v.total,
          filled: v.filled,
          remaining: Math.max(0, v.total - v.filled),
        }))
    : [];

  if (genderSpots.length > 0) {
    const capacity = genderSpots.reduce((s, g) => s + g.total, 0);
    const joined = genderSpots.reduce((s, g) => s + g.filled, 0);
    const spotsRemaining = genderSpots.reduce((s, g) => s + g.remaining, 0);
    return {genderSpots, capacity, joined, spotsRemaining};
  }

  const eventType = EVENT_TYPES.find(e => e.id === reservation?.eventTypeId);
  const capacity =
    eventType?.size != null
      ? eventType.size * 2
      : reservation?.capacity ?? reservation?.count ?? 0;
  const joined = reservation?.users?.length || 0;
  const spotsRemaining = Math.max(capacity - joined, 0);
  return {genderSpots: [], capacity, joined, spotsRemaining};
};

const getSportColor = (sports: any[], sportId: any) => {
  const sport = sports?.find((x: any) => x.id == sportId);
  return sport?.cardBg
    ? {bgColor: sport.cardBg, textColor: sport.cardText}
    : undefined;
};

const buildMatchCard = (m: any, sports: any[], sportsLevel: any[]) => {
  const players = m.teamSize == 1 ? 2 : 4;
  const joined = m.userEvents?.length || 0;
  const totalRemaining = Math.max(players - joined, 0);
  const variant = totalRemaining > players / 2 ? 'ok' : 'low';
  const isPast = moment.unix(m.endDate).isBefore(moment());

  const sportName = sports?.find((x: any) => x.id == m.sportId)?.name || '';
  const levelMin = sportsLevel?.find(
    (x: any) => x.sportId == m.sportId && x.id == m.levelMinId,
  );
  const levelMax = sportsLevel?.find(
    (x: any) => x.sportId == m.sportId && x.id == m.levelMaxId,
  );
  const levelText =
    levelMin && levelMax
      ? `${levelMin.name} - ${levelMax.name}`
      : levelMin
      ? levelMin.name
      : '';
  const genderLabel =
    m.genderCode == 'M' ? "Men's" : m.genderCode == 'F' ? "Women's" : 'Mixed';
  const typeLabel = m.teamSize == 1 ? 'Singles' : 'Doubles';

  const durationHours =
    moment.unix(m.endDate).diff(moment.unix(m.startDate), 'minutes') / 60;
  const durationLabel = `${
    durationHours % 1 === 0 ? durationHours : durationHours.toFixed(1)
  } h`;

  let spots: {gender: string; count: number; of: number}[] = [];
  if (m.genderCode === 'A') {
    const perGenderCapacity = players / 2;
    const joinedIds = (m.userEvents || []).map((u: any) => u.userId);
    const joinedUsers = (m.users || []).filter((u: any) =>
      joinedIds.includes(u.userId),
    );
    const resolvedGenders = joinedUsers
      .map((u: any) => u.gender?.code)
      .filter(Boolean);
    if (resolvedGenders.length > 0) {
      const maleJoined = resolvedGenders.filter((g: string) => g === 'M').length;
      const femaleJoined = resolvedGenders.filter((g: string) => g === 'F').length;
      const maleRemaining = Math.max(perGenderCapacity - maleJoined, 0);
      const femaleRemaining = Math.max(perGenderCapacity - femaleJoined, 0);
      if (maleRemaining > 0) {
        spots.push({gender: 'Male', count: maleRemaining, of: perGenderCapacity});
      }
      if (femaleRemaining > 0) {
        spots.push({
          gender: 'Female',
          count: femaleRemaining,
          of: perGenderCapacity,
        });
      }
    } else if (totalRemaining > 0) {
      spots.push({gender: '', count: totalRemaining, of: players});
    }
  } else if (totalRemaining > 0) {
    spots.push({
      gender: m.genderCode == 'M' ? 'Male' : 'Female',
      count: totalRemaining,
      of: players,
    });
  }

  return {
    date: moment.unix(m.startDate).format('dddd MMM DD'),
    time: `${moment.unix(m.startDate).format('h:mm A')} - ${moment
      .unix(m.endDate)
      .format('h:mm A')}`,
    durationLabel,
    sportName,
    sportColor: getSportColor(sports, m.sportId),
    tags: [genderLabel, typeLabel, levelText].filter(Boolean),
    spots,
    variant,
    totalRemaining,
    players,
    isPast,
  };
};

const MatchRow = ({
  match,
  onJoinLeaveUpdated,
  getUserInfo,
}: {
  match: any;
  onJoinLeaveUpdated: (updated: any) => void;
  getUserInfo: (id: any) => any;
}) => {
  const {clubInfo, sports, sportsLevel} = useAppSelector(
    state => state.clubReducer,
  );
  const {userInfo: me, userClubs} = useAppSelector(
    state => state.userReducer,
  );
  const [liveMatch, setLiveMatch] = useState(match);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showJoinSuccess, setShowJoinSuccess] = useState(false);

  useEffect(() => {
    setLiveMatch(match);
  }, [match]);

  const card = buildMatchCard(liveMatch, sports, sportsLevel);

  const currentClubUser = userClubs?.find(
    (x: any) => x.facilityId === clubInfo?.id,
  );
  const isAdmin = currentClubUser?.admin === 1;
  const isCreator = Number(liveMatch.createdBy) === Number(me?.userId);
  const isViewerParticipant = liveMatch.userEvents?.some(
    (u: any) => Number(u.userId) === Number(me?.userId),
  );

  const handleJoinLeave = async () => {
    if (!me?.userId || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      if (isViewerParticipant) {
        const res = await removeUserFromMatchAction({
          userIds: [me.userId],
          eventId: liveMatch.id,
        });
        if (res && !(res as any).error) {
          const updated = {
            ...liveMatch,
            userEvents: (liveMatch.userEvents || []).filter(
              (u: any) => Number(u.userId) !== Number(me.userId),
            ),
          };
          setLiveMatch(updated);
          onJoinLeaveUpdated(updated);
          Toast.show({type: 'success', text2: 'You left the match'});
        } else {
          Toast.show({
            type: 'error',
            text2: (res as any)?.error || 'Could not leave match',
          });
        }
        return;
      }

      const isWaitlist = card.totalRemaining <= 0;
      const res = isWaitlist
        ? await joinEventWaitlistAction({
            userIds: [me.userId],
            eventId: liveMatch.id,
            autoBook: false,
          })
        : await addUserToEventAction({
            userIds: [me.userId],
            eventId: liveMatch.id,
          });

      if (res && !(res as any).error) {
        const updated = {
          ...liveMatch,
          userEvents: [
            ...(liveMatch.userEvents || []),
            {
              userId: me.userId,
              confirmed: 1,
              firstName: me.firstName,
              profileImage: me.profileImage,
            },
          ],
        };
        setLiveMatch(updated);
        onJoinLeaveUpdated(updated);
        if (!isWaitlist) {
          setShowJoinSuccess(true);
        } else {
          Toast.show({type: 'success', text2: 'Added to the waitlist'});
        }
      } else {
        Toast.show({
          type: 'error',
          text2: (res as any)?.error || 'Could not join match',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <View style={styles.card}>
      <View style={styles.dateRow}>
        <ChatMatchIcon width={16} height={16} color={myColors.neutral40} />
        <Text style={styles.dateTxt}>
          {card.date}, {card.time} ({card.durationLabel})
        </Text>
      </View>

      <View style={styles.badgesRow}>
        {card.sportName ? (
          <View
            style={[
              styles.badge,
              {backgroundColor: card.sportColor?.bgColor || myColors.lightBlue},
            ]}>
            <Text
              style={[
                styles.badgeTxt,
                {color: card.sportColor?.textColor || myColors.darkBlue},
              ]}>
              {card.sportName}
            </Text>
          </View>
        ) : null}
        {card.tags.map((tag, i) => (
          <View
            key={i}
            style={[
              styles.badge,
              {backgroundColor: card.sportColor?.bgColor || myColors.lightBlue},
            ]}>
            <Text
              style={[
                styles.badgeTxt,
                {color: card.sportColor?.textColor || myColors.darkBlue},
              ]}>
              {tag}
            </Text>
          </View>
        ))}
      </View>

      {card.spots.length > 0 ? (
        card.spots.map((s, i) => (
          <View key={i} style={styles.spotsRow}>
            <View
              style={[
                styles.spotsBadge,
                {backgroundColor: card.variant === 'ok' ? myColors.success95 : '#FCEEEE'},
              ]}>
              <Text
                style={[
                  styles.spotsBadgeTxt,
                  {color: card.variant === 'ok' ? myColors.success40 : '#BE123C'},
                ]}>
                {s.count}
              </Text>
            </View>
            <Text style={styles.spotsOfTxt}> of </Text>
            <View style={styles.spotsOfBadge}>
              <Text style={styles.spotsOfBadgeTxt}>{s.of}</Text>
            </View>
            <Text style={styles.spotsLabel}>
              {' '}
              {s.gender ? `${s.gender} ` : ''}spots remaining
            </Text>
          </View>
        ))
      ) : (
        <Text style={styles.noSpotsTxt}>No open spots</Text>
      )}

      {liveMatch.userEvents?.length > 0 && (
        <View style={styles.playersList}>
          {liveMatch.userEvents.map((u: any, i: number) => {
            
            const info =
              (liveMatch.users || []).find(
                (usr: any) => usr.userId == u.userId,
              ) ??
              getUserInfo?.(u.userId) ?? {
                firstName: u.firstName,
                profileImage: u.profileImage,
              };
            return (
              <View key={u.userId ?? i} style={styles.playerRow}>
                {info?.profileImage ? (
                  <FastImage
                    source={{uri: info.profileImage}}
                    style={styles.playerAvatar}
                  />
                ) : (
                  <View style={styles.playerAvatarInitials}>
                    <Text style={styles.playerAvatarInitialsTxt}>
                      {(info?.firstName || '?').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text style={styles.playerName}>
                  {info?.firstName || 'Player'}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {card.isPast ? (
        <View style={styles.endedBanner}>
          <Text style={styles.endedTxt}>Match ended</Text>
        </View>
      ) : isAdmin || isCreator ? null : (
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={isSubmitting}
          style={[
            styles.joinBtn,
            isViewerParticipant && styles.leaveBtn,
            isSubmitting && styles.joinBtnDisabled,
          ]}
          onPress={handleJoinLeave}>
          {isSubmitting ? (
            <ActivityIndicator
              size="small"
              color={isViewerParticipant ? '#BE123C' : myColors.primary}
            />
          ) : (
            <Text
              style={[
                styles.joinBtnTxt,
                isViewerParticipant && styles.leaveBtnTxt,
              ]}>
              {isViewerParticipant
                ? 'Leave'
                : card.totalRemaining > 0
                ? 'Join Match'
                : 'Join Waitlist'}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </View>

    <JoinMatchSuccessModal
      visible={showJoinSuccess}
      onClose={() => setShowJoinSuccess(false)}
    />
    </>
  );
};

const ReservationRow = ({
  reservation: reservationProp,
  onJoinLeaveUpdated,
}: {
  reservation: any;
  onJoinLeaveUpdated: (updated: any) => void;
}) => {
  const {clubInfo, sports} = useAppSelector(state => state.clubReducer);
  const {userInfo: me, userClubs} = useAppSelector(
    state => state.userReducer,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showJoinSuccess, setShowJoinSuccess] = useState(false);
  const [liveReservation, setLiveReservation] = useState(reservationProp);

  useEffect(() => {
    setLiveReservation(reservationProp);
  }, [reservationProp]);

  const reservation = liveReservation;

  const timeFormat = clubInfo?.timeFormat == '12' ? 'h:mm A' : 'h:mm A';
  const sportColor = getSportColor(sports, reservation.resource?.sportId);
  const sportName =
    sports?.find((x: any) => x.id == reservation.resource?.sportId)?.name ||
    '';
  const {genderSpots, capacity, joined, spotsRemaining} =
    buildReservationSpots(reservation);
  const variant = capacity > 0 && spotsRemaining <= capacity / 2 ? 'low' : 'ok';

  const currentClubUser = userClubs?.find(
    (x: any) => x.facilityId === clubInfo?.id,
  );
  const isAdmin = currentClubUser?.admin === 1;
  const isCreator = Number(reservation.userId) === Number(me?.userId);
  const isViewerParticipant = reservation.users?.some(
    (u: any) => u.userId === me?.userId,
  );
  const isPast = moment(reservation.endTime).isBefore(moment());

  const handleJoinLeave = async () => {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const res = isViewerParticipant
        ? await leaveReservationAction({id: reservation.id})
        : await joinReservationAction({id: reservation.id});

      if (res && !(res as any).error) {
        try {
          const [infoRes, status] = await Promise.all([
            getReservationInfoAction(reservation.id),
            getReservationStatusAction(reservation.id),
          ]);
        
          const userInfoList = Array.isArray(infoRes) ? infoRes[0] ?? [] : [];
          const fresh =
            Array.isArray(infoRes) ? infoRes[1] : infoRes || null;
          const freshWithProfiles =
            fresh && typeof fresh === 'object'
              ? {
                  ...fresh,
                  users: (fresh.users ?? []).map((u: any) => {
                    const profile = userInfoList.find(
                      (info: any) => info?.id == u.userId,
                    );
                    return {...profile, ...u};
                  }),
                }
              : fresh;
          const merged =
            freshWithProfiles && typeof freshWithProfiles === 'object'
              ? {...freshWithProfiles, ...(status && typeof status === 'object' ? status : {})}
              : status && typeof status === 'object'
              ? {...reservation, ...status}
              : null;
          if (merged) {
            setLiveReservation(merged);
            onJoinLeaveUpdated(merged);
          }
        } catch (err) {
          Logger({data: err, code: 'reservation refresh after join/leave'});
        }
        if (!isViewerParticipant) {
          setShowJoinSuccess(true);
        } else {
          Toast.show({type: 'success', text2: 'You left the reservation'});
        }
      } else {
        Toast.show({
          type: 'error',
          text2:
            (res as any)?.error ||
            (isViewerParticipant
              ? 'Could not leave reservation'
              : 'Could not join reservation'),
        });
      }
    } catch (err) {
      Logger({data: err, code: 'reservation join/leave'});
      Toast.show({
        type: 'error',
        text2: isViewerParticipant
          ? 'Could not leave reservation'
          : 'Could not join reservation',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <View style={styles.card}>
      <View style={styles.dateRow}>
        <ProgramCalendarSvg width={18} height={18} />
        <Text style={styles.dateTxt}>
          {moment(reservation.startTime).format('dddd MMM DD')},{' '}
          {moment(reservation.startTime).format(timeFormat)} -{' '}
          {moment(reservation.endTime).format(timeFormat)} (
          {(() => {
            const h =
              moment(reservation.endTime).diff(
                moment(reservation.startTime),
                'minutes',
              ) / 60;
            return h % 1 === 0 ? h : h.toFixed(1);
          })()}{' '}
          h)
        </Text>
      </View>

      <View style={styles.badgesRow}>
        {sportName ? (
          <View
            style={[
              styles.badge,
              {backgroundColor: sportColor?.bgColor || myColors.lightBlue},
            ]}>
            <Text
              style={[
                styles.badgeTxt,
                {color: sportColor?.textColor || myColors.darkBlue},
              ]}>
              {sportName}
            </Text>
          </View>
        ) : null}
      </View>

      {reservation.resource?.name ? (
        <View style={styles.badgesRow}>
          <View style={[styles.badge, {backgroundColor: myColors.primary20}]}>
            <Text style={[styles.badgeTxt, {color: myColors.primary}]}>
              {reservation.resource.name}
            </Text>
          </View>
        </View>
      ) : null}

      {genderSpots.length > 0
        ? genderSpots.map((g, i) => (
            <View key={i} style={styles.spotsRow}>
              <View
                style={[
                  styles.spotsBadge,
                  {
                    backgroundColor:
                      g.remaining > 0 ? myColors.success95 : '#FCEEEE',
                  },
                ]}>
                <Text
                  style={[
                    styles.spotsBadgeTxt,
                    {color: g.remaining > 0 ? myColors.success40 : '#BE123C'},
                  ]}>
                  {g.remaining}
                </Text>
              </View>
              <Text style={styles.spotsOfTxt}> of </Text>
              <View style={styles.spotsOfBadge}>
                <Text style={styles.spotsOfBadgeTxt}>{g.total}</Text>
              </View>
              <Text style={styles.spotsLabel}>
                {' '}
                {g.gender === 'M' ? 'Male' : g.gender === 'F' ? 'Female' : ''}{' '}
                spots remaining
              </Text>
            </View>
          ))
        : capacity > 0 && (
            <View style={styles.spotsRow}>
              <View
                style={[
                  styles.spotsBadge,
                  {backgroundColor: variant === 'ok' ? myColors.success95 : '#FCEEEE'},
                ]}>
                <Text
                  style={[
                    styles.spotsBadgeTxt,
                    {color: variant === 'ok' ? myColors.success40 : '#BE123C'},
                  ]}>
                  {spotsRemaining}
                </Text>
              </View>
              <Text style={styles.spotsOfTxt}> of </Text>
              <View style={styles.spotsOfBadge}>
                <Text style={styles.spotsOfBadgeTxt}>{capacity}</Text>
              </View>
              <Text style={styles.spotsLabel}> spots remaining</Text>
            </View>
          )}

      {reservation.users?.length > 0 && (
        <View style={styles.participantsRow}>
          {reservation.users?.map((u: any, i: number) => {
            const fullName = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
            return (
              <View
                key={`${u.id ?? u.userId}-${i}`}
                style={styles.participantChip}>
                {u.profileImage ? (
                  <FastImage
                    source={{uri: u.profileImage}}
                    style={styles.participantAvatar}
                  />
                ) : (
                  <View style={styles.participantAvatarInitials}>
                    <Text style={styles.participantAvatarInitialsTxt}>
                      {getInitials(fullName) || '?'}
                    </Text>
                  </View>
                )}
                <Text style={styles.participantName} numberOfLines={1}>
                  {fullName || 'Player'}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {isPast ? (
        <View style={styles.endedBanner}>
          <Text style={styles.endedTxt}>Reservation ended</Text>
        </View>
      ) : isAdmin || isCreator ? null : (
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={
            isSubmitting || (!isViewerParticipant && spotsRemaining <= 0)
          }
          style={[
            styles.joinBtn,
            isViewerParticipant && styles.leaveBtn,
            (isSubmitting || (!isViewerParticipant && spotsRemaining <= 0)) &&
              styles.joinBtnDisabled,
          ]}
          onPress={handleJoinLeave}>
          {isSubmitting ? (
            <ActivityIndicator
              size="small"
              color={isViewerParticipant ? '#BE123C' : myColors.primary}
            />
          ) : (
            <Text
              style={[
                styles.joinBtnTxt,
                isViewerParticipant && styles.leaveBtnTxt,
              ]}>
              {isViewerParticipant
                ? 'Leave'
                : spotsRemaining <= 0
                ? 'Full'
                : 'Join This Reservation'}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </View>

    <JoinReservationSuccessModal
      visible={showJoinSuccess}
      onClose={() => setShowJoinSuccess(false)}
    />
    </>
  );
};

const getPollOptionLabel = (o: any) =>
  typeof o === 'string' ? o : o?.label ?? o?.text ?? '';
const getPollOptionVotes = (o: any) =>
  typeof o === 'object' && o ? o.votes ?? o.voteCount ?? 0 : 0;
const getPollOptionId = (o: any, i: number) =>
  typeof o === 'object' && o ? o._id ?? o.id ?? String(i) : String(i);

const ReactionsRow = ({
  item,
  onToggleReaction,
}: {
  item: any;
  onToggleReaction?: (messageId: any, code: number) => void;
}) => (
  <View style={styles.reactionsRow}>
    {groupReactions(item.reactions).map(g => (
      <TouchableOpacity
        key={g.reactId}
        onPress={() => onToggleReaction?.(item._id, g.reactId)}>
        <View style={styles.reactionPill}>
          <Text style={styles.reactionTxt}>{g.icon}</Text>
          {g.count > 1 && (
            <Text style={styles.reactionCountTxt}>{g.count}</Text>
          )}
        </View>
      </TouchableOpacity>
    ))}
  </View>
);

const PollCard = ({
  item,
  getUserInfo,
  currentUserId,
  onToggleReaction,
  onUpdateItem,
  group,
}: {
  item: any;
  getUserInfo: (id: any) => any;
  currentUserId?: any;
  onToggleReaction?: (messageId: any, code: number) => void;
  onUpdateItem: (item: any) => void;
  group?: boolean;
}) => {
  const {userInfo: me} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [localPoll, setLocalPoll] = useState(item.poll);

  useEffect(() => {
    setLocalPoll(item.poll);
  }, [item.poll]);

  const poll = localPoll;
  const options = poll?.options || [];
  const voters = poll?.voters || [];
  const ended = !!poll?.endedAt;
  const totalVotes = options.reduce(
    (sum: number, o: any) => sum + getPollOptionVotes(o),
    0,
  );
  const myOptionId =
    poll?.myOptionId !== undefined
      ? poll.myOptionId
      : voters.find((v: any) => String(v.userId) === String(me?.userId))
          ?.optionId;
  const isOwnMessage =
    String(item.user?._id ?? item.sender) === String(currentUserId);
  const showSenderName = group || isOwnMessage;
  const senderName =
    getUserInfo(item.user?._id ?? item.sender)?.firstName ||
    item.user?.name ||
    '';

  const onVote = async (optionId: string) => {
    if (ended || isSubmitting || !me?.userId) {
      return;
    }
    setIsSubmitting(true);
    const prevPoll = poll;
    const isSame = String(myOptionId) === String(optionId);
    const hadVote = myOptionId !== undefined && myOptionId !== null;

    let nextOptions;
    let nextVoters;
    if (isSame) {
      nextVoters = voters.filter(
        (v: any) => String(v.userId) !== String(me.userId),
      );
      nextOptions = options.map((o: any, i: number) =>
        getPollOptionId(o, i) === optionId
          ? {...o, votes: Math.max((o.votes || 0) - 1, 0)}
          : o,
      );
    } else {
      nextVoters = [
        ...voters.filter((v: any) => String(v.userId) !== String(me.userId)),
        {userId: me.userId, optionId, votedAt: new Date().toISOString()},
      ];
      nextOptions = options.map((o: any, i: number) => {
        const oid = getPollOptionId(o, i);
        if (oid === optionId) {
          return {...o, votes: (o.votes || 0) + 1};
        }
        if (hadVote && oid === myOptionId) {
          return {...o, votes: Math.max((o.votes || 0) - 1, 0)};
        }
        return o;
      });
    }

    const nextPoll = {
      ...poll,
      voters: nextVoters,
      options: nextOptions,
      myOptionId: isSame ? undefined : optionId,
    };
    // Paint this card's own state first (separate tick) so the tap feels
    // instant, instead of being batched with the full chat-list re-render.
    setLocalPoll(nextPoll);
    setTimeout(() => onUpdateItem({...item, poll: nextPoll}), 0);

    let res;
    try {
      try {
        res = isSame
          ? await emitWithAck(getUserSocket(me.userId), 'retractPollVote', {
              id: item._id,
              facilityId: clubInfo?.id,
            })
          : await emitWithAck(getUserSocket(me.userId), 'votePoll', {
              id: item._id,
              optionId,
              facilityId: clubInfo?.id,
            });
      } catch (err) {
        Logger({data: err, code: 'poll vote socket — falling back to REST'});
        try {
          const restRes = isSame
            ? await retractPollVote({id: item._id})
            : await votePollOption({id: item._id, optionId});
          res = restRes?.data ?? true;
        } catch (restErr) {
          Logger({data: restErr, code: 'poll vote REST failed'});
          setLocalPoll(prevPoll);
          onUpdateItem({...item, poll: prevPoll});
          Toast.show({type: 'error', text2: 'Could not update your vote'});
          return;
        }
      }

      if (!res) {
        setLocalPoll(prevPoll);
        onUpdateItem({...item, poll: prevPoll});
        Toast.show({type: 'error', text2: 'Could not update your vote'});
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.pollCard}>
      <View style={styles.pollHeaderRow}>
        {showSenderName && (
          <Text style={styles.pollHeaderName}>{senderName}</Text>
        )}
        <Text style={styles.pollHeaderTime}>
          {moment(item.sentAt).fromNow()}
        </Text>
      </View>
      <Text style={styles.pollQuestion}>{poll?.question}</Text>

      {options.map((o: any, i: number) => {
        const optionId = getPollOptionId(o, i);
        const votes = getPollOptionVotes(o);
        const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
        const selected = String(myOptionId) === String(optionId);
        return (
          <TouchableOpacity
            key={optionId}
            activeOpacity={0.7}
            disabled={ended || isSubmitting}
            style={styles.pollOptionRow}
            onPress={() => onVote(optionId)}>
            <View style={[styles.pollRadio, selected && styles.pollRadioSelected]}>
              {selected && <Text style={styles.pollRadioTick}>✓</Text>}
            </View>
            <View style={styles.pollOptionBody}>
              <View style={styles.pollOptionLabelRow}>
                <Text style={styles.pollOptionLabel}>
                  {getPollOptionLabel(o)}
                </Text>
                <Text style={styles.pollOptionVotes}>{votes} votes</Text>
              </View>
              <View style={styles.pollBarTrack}>
                {pct > 0 && (
                  <View style={[styles.pollBarFill, {width: `${pct}%`}]}>
                    <Text style={styles.pollBarPct}>{pct}%</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        );
      })}

      <View style={styles.pollFooterRow}>
        <Text style={styles.pollTotalVotes}>{totalVotes} Votes</Text>
        <TouchableOpacity onPress={() => setShowResults(true)}>
          <Text style={styles.pollViewResults}>View results</Text>
        </TouchableOpacity>
      </View>

      {ended && (
        <View style={styles.endedBanner}>
          <Text style={styles.endedTxt}>Poll ended</Text>
        </View>
      )}

      <ReactionsRow item={item} onToggleReaction={onToggleReaction} />

      <PollResultsModal
        visible={showResults}
        messageId={item._id}
        fallbackOptions={options}
        onClose={() => setShowResults(false)}
      />
    </View>
  );
};

interface Props {
  item: any;
  getUserInfo: (id: any) => any;
  setActiveMessage: (item: any) => void;
  setMenuShow: (v: boolean) => void;
  setMenuTop: (v: number) => void;
  currentUserId?: any;
  onToggleReaction?: (messageId: any, code: number) => void;
  onUpdateItem: (item: any) => void;
  group?: boolean;
}

const SharedItemCard: React.FC<Props> = ({
  item,
  getUserInfo,
  setActiveMessage,
  setMenuShow,
  setMenuTop,
  currentUserId,
  onToggleReaction,
  onUpdateItem,
  group,
}) => {
  const onLongPress = (e: any) => {
    trigger('impactHeavy', {
      ignoreAndroidSystemSettings: true,
      enableVibrateFallback: true,
    });
    setActiveMessage(item);
    setMenuShow(true);
    const diff =
      Dimensions.get('screen').height -
      e.nativeEvent.pageY +
      e.nativeEvent.locationY;
    if (diff < 290) {
      setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY - (290 - diff));
    } else {
      setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY);
    }
  };

  return (
    <View style={styles.wrap}>
      {item.type === 'match_share' && item.matches?.length > 0 && (
        <ScrollView
          style={styles.matchesScroll}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}>
          {item.matches.map((m: any) => (
            <MatchRow
              key={m.id}
              match={m}
              getUserInfo={getUserInfo}
              onJoinLeaveUpdated={updated => {
                const newMatches = item.matches.map((mm: any) =>
                  mm.id === updated.id ? updated : mm,
                );
                onUpdateItem({...item, matches: newMatches});
              }}
            />
          ))}
        </ScrollView>
      )}

      <Pressable onLongPress={onLongPress}>
        {item.type === 'reservation_share' &&
          item.reservations?.map((r: any) => (
            <ReservationRow
              key={r.id}
              reservation={r}
              onJoinLeaveUpdated={updated => {
                const newReservations = item.reservations.map((rr: any) =>
                  rr.id === updated.id ? updated : rr,
                );
                onUpdateItem({...item, reservations: newReservations});
              }}
            />
          ))}

        {item.type === 'poll' && item.poll && (
          <PollCard
            item={item}
            getUserInfo={getUserInfo}
            currentUserId={currentUserId}
            onToggleReaction={onToggleReaction}
            onUpdateItem={onUpdateItem}
            group={group}
          />
        )}

        {item.type !== 'poll' && (
          <ReactionsRow item={item} onToggleReaction={onToggleReaction} />
        )}
      </Pressable>
    </View>
  );
};

export default React.memo(SharedItemCard);

const styles = StyleSheet.create({
  wrap: {
    width: 290,
  },
  matchesScroll: {
    maxHeight: 300,
  },
  participantsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  participantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 4,
    backgroundColor: '#F5F5FF',
  },
  participantAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  participantAvatarInitials: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: myColors.primary30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantAvatarInitialsTxt: {
    fontFamily: font[700],
    fontSize: 10,
    color: '#fff',
  },
  participantName: {
    fontFamily: font[500],
    fontSize: 12,
    color: myColors.neutral40,
    maxWidth: 90,
  },
  playersList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  playerAvatarInitials: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: myColors.primary30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerAvatarInitialsTxt: {
    fontFamily: font[700],
    fontSize: 11,
    color: '#fff',
  },
  playerName: {
    fontFamily: font[500],
    fontSize: 13,
    color: myColors.neutral40,
  },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateTxt: {
    fontFamily: font[700],
    fontSize: 16,
    lineHeight: 21,
    color: myColors.neutral40,
    flexShrink: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  badge: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeTxt: {
    fontFamily: font[500],
    fontSize: 13,
  },
  spotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  spotsBadge: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotsBadgeTxt: {
    fontFamily: font[600],
    fontSize: 14,
  },
  spotsOfTxt: {
    fontFamily: font[400],
    fontSize: 14,
    color: myColors.neutral40,
  },
  spotsOfBadge: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotsOfBadgeTxt: {
    fontFamily: font[600],
    fontSize: 14,
    color: myColors.neutral40,
  },
  spotsLabel: {
    fontFamily: font[700],
    fontSize: 14,
    color: myColors.neutral40,
  },
  noSpotsTxt: {
    fontFamily: font[500],
    fontSize: 13,
    color: '#BE123C',
    marginTop: 10,
  },
  endedBanner: {
    marginTop: 12,
    backgroundColor: myColors.neutral95,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  endedTxt: {
    fontFamily: font[600],
    fontSize: 13,
    color: myColors.neutral70,
  },
  joinBtn: {
    marginTop: 12,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnTxt: {
    fontFamily: font[700],
    fontSize: 15,
    color: myColors.primary,
  },
  leaveBtn: {
    borderColor: '#BE123C',
  },
  leaveBtnTxt: {
    color: '#BE123C',
  },
  joinBtnDisabled: {
    opacity: 0.5,
  },
  pollCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  pollHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pollHeaderName: {
    fontFamily: font[600],
    fontSize: 12,
    color: myColors.neutral30,
  },
  pollHeaderTime: {
    fontFamily: font[400],
    fontSize: 12,
    color: myColors.neutral,
  },
  pollQuestion: {
    fontFamily: font[700],
    fontSize: 14,
    lineHeight: 24,
    color: myColors.neutral30,
    marginTop: 8,
    marginBottom: 12,
  },
  pollOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  pollRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: myColors.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollRadioSelected: {
    borderWidth: 0,
    backgroundColor: myColors.primary60,
  },
  pollRadioTick: {
    color: '#fff',
    fontSize: 11,
    fontFamily: font[700],
  },
  pollOptionBody: {
    flex: 1,
  },
  pollOptionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pollOptionLabel: {
    fontFamily: font[400],
    fontSize: 14,
    color: myColors.neutral40,
  },
  pollOptionVotes: {
    fontFamily: font[400],
    fontSize: 14,
    color: myColors.neutral40,
  },
  pollBarTrack: {
    height: 16,
    borderRadius: 4,
    backgroundColor: '#EDEDFF',
    overflow: 'hidden',
  },
  pollBarFill: {
    height: 16,
    borderRadius: 4,
    backgroundColor: myColors.primary60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollBarPct: {
    fontFamily: font[700],
    fontSize: 12,
    color: '#fff',
  },
  pollFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  pollTotalVotes: {
    fontFamily: font[400],
    fontSize: 14,
    color: myColors.neutral40,
  },
  pollViewResults: {
    fontFamily: font[600],
    fontSize: 14,
    color: myColors.primary,
  },
  reactionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 32,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    justifyContent: 'center',
  },
  reactionTxt: {
    fontSize: 15,
  },
  reactionCountTxt: {
    fontSize: 11,
    color: myColors.neutral40,
    marginLeft: 3,
  },
});
