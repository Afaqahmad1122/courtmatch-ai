import { useNavigation } from '@react-navigation/native';
import moment from 'moment';
import React from 'react';
import { Image, Pressable, TouchableHighlight, View } from 'react-native';

import ROW from '../../components/ROW';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import TitleText from '../../components/TitleText';
import CommentOffIcon from '../../assets/icons/svg/CommentOffIcon';
import AppleStyleSwipeableRow from './Messages/AppleStyleSwipeableRow';
import { useAppSelector } from '../../redux/hooks';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import MuteIcon from '../../assets/icons/svg/MuteIcon';
import ChatGroupIcon from '../../assets/icons/svg/ChatGroupIcon';
import FastImage from '@d11/react-native-fast-image';

const ChatItem = ({
  blockUser,
  unblockUser,
  deleteChat,
  muteChat,
  unmuteChat,
  selected,
  setSelected,
  userInfo,
  getUserInfo,
  item,
}: any) => {
  const navigation = useNavigation();

  const { userInfo: userStore } = useAppSelector(state => state.userReducer);

  let group = item?.participants?.length > 2 ? true : false;

  let groupImage =
    item?.imageLinks?.files?.length > 0
      ? item?.imageLinks?.files?.[0]?.link
      : null;
  const participant = item?.participants?.find(
    x => x.userId != userStore?.userId,
  );
  const participantMe = item?.participants?.find(
    x => x.userId == userStore?.userId,
  );

  const isOnlineStatus = !group
    ? userInfo?.find(x => x.id == participant?.userId)?.activity
    : null;
  const isOnline = isOnlineStatus
    ? isOnlineStatus.activityStarted
      ? 1
      : 2
    : 3;
  const user = getUserInfo(participant?.userId);
  const iscurrentDate = moment(item?.updatedAt).isSame(new Date(), 'day');
  const blocked = userStore?.blocked?.flat();
  const blockedUser = blocked?.find(x => x?.userId == user?.id) ? true : false;

  return (
    <>
      <AppleStyleSwipeableRow
        user={user}
        item={item}
        group={group}
        blocked={blockedUser}
        block={blockUser}
        unblock={unblockUser}
        muted={participantMe?.muted}
        delete={deleteChat}
        mute={muteChat}
        unmute={unmuteChat}>
        <TouchableHighlight
          underlayColor={'#f7f7f7'}
          activeOpacity={1}
          onPress={() => {
            navigation.navigate('MessageIndex', {
              id: item._id,
              user: user,
              group: group,
              groupImage: groupImage,
              isOnlineStatus: isOnlineStatus,
            });
          }}
          onLongPress={() => {
            setSelected({
              id: item._id,
              user: user,
              group: group,
              groupImage: groupImage,
              isOnlineStatus: isOnlineStatus,
              muted: participantMe?.muted,
              blocked: blockedUser,
            });
          }}>
          <ROW row pv={10} ph={16}>
            <ROW row flex>
              {group ? (
                <View>
                  <ROW
                    br={200}
                    style={{ overflow: 'hidden' }}
                    row
                    wrap
                    justifycenter
                    w={48}>
                    {groupImage ? (
                      <FastImage
                        style={{ width: 48, height: 48 }}
                        source={{ uri: groupImage }}
                      />
                    ) : (
                      <ProfilePlaceholder width={48} height={48} />
                    )}
                  </ROW>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    user.id == userStore?.userId
                      ? navigation.navigate('ProfileUser', {
                        data: userStore,
                        user: userStore,
                      })
                      : navigation.navigate('ProfileUser', {
                        data: user,
                        user: user,
                      });
                  }}>
                  <ROW>
                    {user?.profileImage ? (
                      <FastImage
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 100,
                        }}
                        source={{ uri: user?.profileImage }}
                      />
                    ) : (
                      <>
                        <ProfilePlaceholder width={48} height={48} />
                        {/* <ProfilePlaceholder width={48} height={48} /> */}
                      </>
                    )}
                    {isOnline == 1 && (
                      <ROW
                        style={{
                          position: 'absolute',
                          right: 2,
                          bottom: 0,
                          borderWidth: 1,
                          borderColor: '#fff',
                        }}
                        br={50}
                        w={12}
                        h={12}
                        bg={'#0ea960'}></ROW>
                    )}
                    {isOnline == 2 && (
                      <ROW
                        style={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          borderWidth: 1,
                          borderColor: '#fff',
                        }}
                        br={50}
                        w={12}
                        h={12}
                        bg={'#c9c9c9'}></ROW>
                    )}
                  </ROW>
                </Pressable>
              )}
              <ROW ml={12} flex>
                <ROW row>
                  <ROW flex row style={{ gap: 4 }} aligncenter>
                    <TitleText
                      numberOfLines={1}
                      style={{
                        lineHeight: 24,
                        fontSize: 15,
                        fontFamily: font[700],
                        maxWidth: 180,
                      }}
                      color={'#000'}>
                      {group ? item?.title ?? 'N/A' : user?.firstName ?? 'N/A'}
                    </TitleText>
                    {group && <ChatGroupIcon width={20} height={20} />}
                  </ROW>
                  <TitleText
                    style={[
                      { color: '#000' },
                      {
                        lineHeight: 16,
                        fontSize: 12,
                        fontFamily: font[400],
                      },
                    ]}>
                    {iscurrentDate
                      ? moment(item?.updatedAt).format('HH:mm')
                      : moment(item?.updatedAt).format('MMM D')}{' '}
                  </TitleText>
                </ROW>
                <ROW row>
                  <ROW flex mr={16}>
                    <TitleText
                      numberOfLines={1}
                      style={
                        participantMe?.unreadCount > 0
                          ? {
                            lineHeight: 20,
                            fontSize: 14,
                            fontFamily: font[700],
                          }
                          : {
                            lineHeight: 20,
                            fontSize: 14,
                            fontFamily: font[400],
                            textAlign: 'left',
                            direction: 'ltr',
                          }
                      }
                      color={'#000'}
                      bold={participantMe?.unreadCount > 0 ? 1 : 4}>
                      {item?.lastMessage}
                    </TitleText>
                  </ROW>
                  {participantMe?.unreadCount > 0 && (
                    <ROW
                      mt={8}
                      aligncenter
                      justifycenter
                      bg={
                        participantMe?.unreadCount > 0
                          ? myColors.primary
                          : '#fff'
                      }
                      w={8}
                      h={8}
                      br={50}></ROW>
                  )}
                  {participantMe?.muted && <MuteIcon color={'#8F8F8F'} />}
                  {blockedUser && !group && (
                    <CommentOffIcon width={20} height={20} color={'#8F8F8F'} />
                  )}
                </ROW>
              </ROW>
            </ROW>
          </ROW>
        </TouchableHighlight>
      </AppleStyleSwipeableRow>
    </>
  );
};
export default ChatItem;
