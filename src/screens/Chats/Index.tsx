import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';

import ChatItem from './ChatItem';
import MessagePopup from './Messages/Popup';

import AsyncStorage from '@react-native-async-storage/async-storage';
import ROW from '../../components/ROW';
import { BackSvg, ChatEmptyIconSvg, PlusSvg } from '../../assets/icons';
import Input from '../../components/TextInput';
import TitleText from '../../components/TitleText';
import { useAppSelector } from '../../redux/hooks';
import { useAbortOnUnmount } from '../../hooks/useAbortOnUnmount';
import {
  blockFriendApi,
  createChat,
  deleteChat,
  getAllUserChatsRpc,
  muteChat,
  unblockFriendApi,
  unmuteChat,
} from '../../services/V1/Chat';
import { getUserSocket } from '../../services/socket';
import { BlurView } from '@react-native-community/blur';
import SearchIcon from '../../assets/icons/svg/SearchIcon';
import font from '../../constants/font.style';
import { setChatList, setChatListUser } from '../../redux/actions/generalActions';
import { myColors } from '../../constants/theme';
import TrashIcon from '../../assets/icons/svg/TrashIcon';
import UnmuteIcon from '../../assets/icons/svg/UnmuteIcon';
import MuteIcon from '../../assets/icons/svg/MuteIcon';
import CommentOffIcon from '../../assets/icons/svg/CommentOffIcon';
import ScreenView from '../../components/ScreenView';
import { ChevronLeft } from '../../assets/icons/svg/ChevronLeft';
import Button from '../../components/Button';
import Plus from '../../assets/icons/svg/Plus';
import BottomSheetModalLayout from '../../components/BottomSheetModalLayout';
import MultiSelected from '../../components/modal/MultiSelected';
import { t } from 'i18next';
import {
  getFacilityMembersAction,
  getFacilityMembersSearchAction,
  userProfileAction,
} from '../../services/V1/actions';
import { memberResType } from '../../services/V1/response';
import FabBtn from '../../components/FloatingButton';
import NewChat from '../../assets/icons/svg/NewChat';
import NewGroup from '../../assets/icons/svg/NewGroup';
import { setUserInfo } from '../../redux/actions/userActions';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import MyHeader from '../../components/MyHeader';
import { useRoute } from '@react-navigation/native';
import CreateEventFab from '../../components/CreateEventFab';

const ChatsIndex = ({ navigation }) => {
  const route = useRoute();
  const back = route.params?.back ?? false;
  const abortSignal = useAbortOnUnmount();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { chatId, chatUser, chatList, chatListUser } =
    useAppSelector(state => state.generalReducer);
  const [refreshChat, setRefreshChat] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [selected, setSelected] = useState(null);
  const [showDelete, setShowDelete] = useState(false);
  const [showBlock, setShowBlock] = useState(false);
  const [showUnBlock, setShowUnBlock] = useState(false);

  const [List, setList] = useState([]);

  // silent=true is for background refreshes (e.g. the "chat" socket event
  // firing on every message send) — they must update chatList without
  // flipping isLoading, otherwise the skeleton/pull-spinner flashes on the
  // list every time a message goes out in whichever conversation is open.
  function loadData(silent = false) {
    if (!silent) setIsLoading(true);
    getAllUserChatsRpc({ userId: userInfo?.userId, clubId: clubInfo?.id, signal: abortSignal })
      .then(res => {
        setChatListUser(res?.data?.config?.userInfo);
        setChatList(res?.data?.data);
      })
      .catch(() => {
        // Superseded (aborted, e.g. by a rapid chatMessages-triggered refetch)
        // or failed requests must still clear the loading flags — otherwise a
        // canceled request leaves the skeleton stuck forever even though a
        // later request already loaded real data.
      })
      .finally(() => {
        if (!silent) setIsLoading(false);
        setRefreshChat(false);
      });
  }

  useEffect(() => {
    loadData();
  }, [clubInfo?.id]);

  // Chat list activity (new message, added to a group, etc.) is pushed over
  // this user's socket as a "chat" event — refetch on that instead of on
  // every local chatMessages mutation, which fired on your own sends inside
  // whichever conversation happens to be open, not just chats relevant to
  // this list.
  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onChat = (data: any) => {
      if (
        data?.category === 'started_typing' ||
        data?.category === 'stopped_typing'
      ) {
        return;
      }
      loadData(true);
    };
    socket.on('chat', onChat);
    return () => {
      socket.off('chat', onChat);
    };
  }, [userInfo?.userId]);

  const getUserInfo = useCallback(
    id => {
      return (
        chatListUser?.find(x => x.id === id) ?? {
          email: 'deleted@gmail.com',
          firstName: 'N/A',
          id: 0,
          //lastName: "User",
          profileImage: '',
        }
      );
    },
    [List, chatList, chatListUser],
  );

  const blockUserBtn = async data => {
    blockFriendApi({ id: data }).then(async res => {
      const uinfo = await userProfileAction();
      if (uinfo) {
        setUserInfo(uinfo);
      }
      loadData();
      setSelected(null);
    });
    //setShowBlock(true);
  };
  const unblockUserBtn = async data => {
    unblockFriendApi({ id: data }).then(async res => {
      const uinfo = await userProfileAction();
      if (uinfo) {
        setUserInfo(uinfo);
      }
      loadData();
      setSelected(null);
    });
  };
  const muteChatBtn = async data => {
    muteChat(data).then(res => {
      loadData();
    });
  };
  const unmuteChatBtn = async data => {
    unmuteChat(data).then(res => {
      loadData();
    });
  };
  const deleteChatBtn = async data => {
    await deleteChat(data).then(res => {
      loadData();
      setSelected(null);
    });
  };

  /* if (isLoading || isFetching) {
        return <BallLoading />
    } */
  const [isLoadingPlayers, setIsLoadingPlayers] = useState(false);

  async function loadMembers(query: any, signal) {
    setIsLoadingPlayers(true);
    const facilityMember = await getFacilityMembersSearchAction({
      clubId: clubInfo.id,
      query,
      signal,
    });
    if (facilityMember?.config) {
      setIsLoadingPlayers(false);
      return (
        facilityMember &&
        facilityMember?.config?.userInfo?.filter(x => x.id != userInfo?.userId)
      );
    } else {
      setIsLoadingPlayers(false);
      return [];
    }
  }

  useEffect(() => { }, []);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [isLoadingCreateChat, setIsLoadingCreateChat] = useState(false);
  const [search, setSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState([]);
  useEffect(() => {
    if (searchQuery != '') {
      let infos = chatListUser;
      let ids = infos
        ?.filter(x =>
          x.firstName?.toLowerCase()?.includes(searchQuery.toLocaleLowerCase()),
        )
        ?.map(x => x.id);

      let res = chatList?.filter(x =>
        x?.participants?.some(
          y =>
            ids?.includes(y?.userId) ||
            x?.title
              ?.toLocaleLowerCase()
              ?.includes(searchQuery.toLocaleLowerCase()),
        ),
      );

      setSearchResult(res);
    } else {
      setSearchResult([]);
    }
  }, [searchQuery]);

  const onSelectPlayerHandler = (item: memberResType) => {
    const index = selectedPlayers.findIndex(i => i.id === item.id);

    if (index > -1) {
      const newData = [...selectedPlayers];
      newData.splice(index, 1);
      setSelectedPlayers(newData);
    } else {
      setSelectedPlayers([...selectedPlayers, item]);
    }
  };

  return (
    <ScreenView>
      <BottomSheetModalLayout
        isBottomSheetOpen={modalVisible}
        onDismiss={() => setModalVisible(false)}>
        <MultiSelected
          data={[]}
          modalVisible={modalVisible}
          placeholder={t('chat_with_players')}
          selectedItems={selectedPlayers}
          onChangeSelect={onSelectPlayerHandler}
          isLoadingSearch={isLoadingPlayers}
          isLoading={isLoadingCreateChat}
          search={loadMembers}
          onClose={async () => {
            setIsLoadingCreateChat(true);
            let users = selectedPlayers?.map(x => ({ userId: x.id }));
            const res = await createChat({
              participants: users,
              messages: '',
              facilityId: +clubInfo?.id,
              eventId: null,
            });
            setSelectedPlayers([]);
            console.log(res?.data);
            navigation.navigate('MessageIndex', { id: res?.data?._id });
            setIsLoadingCreateChat(false);
            setModalVisible(false);
          }}
        />
      </BottomSheetModalLayout>
      <ROW flex bg={'#fff'}>
        <MyHeader title={t('chats')} profile icon={back ? 'back' : undefined} />

        <ROW p={16}>
          <Input
            title={'Search'}
            value={searchQuery}
            isSearch
            onChangeText={setSearchQuery}
          />
        </ROW>

        {isLoading && refreshChat ? (
          <SkeletonPlaceholder
            backgroundColor={'#E1E9EE'}
            highlightColor={'#F2F8FC'}
            borderRadius={0}>
            {Array.from(Array(15)).map((x, i) => {
              return (
                <View key={i}>
                  <View
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      marginBottom: 0,
                    }}>
                    <SkeletonPlaceholder.Item
                      height={48}
                      width={48}
                      borderRadius={100}
                    />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          marginBottom: 5,
                          justifyContent: 'space-between',
                        }}>
                        <SkeletonPlaceholder.Item
                          height={15}
                          width={100}
                          borderRadius={8}
                        />
                        <SkeletonPlaceholder.Item
                          height={15}
                          width={40}
                          borderRadius={8}
                        />
                      </View>
                      <SkeletonPlaceholder.Item
                        height={15}
                        width={150}
                        borderRadius={8}
                      />
                    </View>
                  </View>
                  <SkeletonPlaceholder.Item
                    height={1}
                    width={'100%'}
                    borderRadius={8}
                  />
                </View>
              );
            })}
          </SkeletonPlaceholder>
        ) : null}

        {isLoading && chatList.length == 0 && (
          <SkeletonPlaceholder
            backgroundColor={'#E1E9EE'}
            highlightColor={'#F2F8FC'}
            borderRadius={0}>
            {Array.from(Array(15)).map((x, i) => {
              return (
                <View key={i}>
                  <View
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      marginBottom: 0,
                    }}>
                    <SkeletonPlaceholder.Item
                      height={48}
                      width={48}
                      borderRadius={100}
                    />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          marginBottom: 5,
                          justifyContent: 'space-between',
                        }}>
                        <SkeletonPlaceholder.Item
                          height={15}
                          width={100}
                          borderRadius={0}
                        />
                        <SkeletonPlaceholder.Item
                          height={15}
                          width={40}
                          borderRadius={0}
                        />
                      </View>
                      <SkeletonPlaceholder.Item
                        height={15}
                        width={150}
                        borderRadius={0}
                      />
                    </View>
                  </View>
                  <SkeletonPlaceholder.Item
                    height={1}
                    width={'100%'}
                    borderRadius={0}
                  />
                </View>
              );
            })}
          </SkeletonPlaceholder>
        )}

        <FlatList
          ListEmptyComponent={() => (
            <ROW
              aligncenter
              justifycenter
              h={Dimensions.get('window').height / 1.8}>
              <ChatEmptyIconSvg />
              <TitleText
                style={{
                  fontFamily: font[700],
                  fontSize: 16,
                  lineHeight: 28,
                  marginTop: 8
                }}
                color={'#74747E'}>
                Let’s Start Chatting
              </TitleText>
            </ROW>
          )}
          renderItem={({ item, index }) => (
            <View key={item?._id}>
              <ChatItem
                blockUser={blockUserBtn}
                unblockUser={unblockUserBtn}
                deleteChat={deleteChatBtn}
                unmuteChat={unmuteChatBtn}
                muteChat={muteChatBtn}
                selected={selected}
                setSelected={setSelected}
                item={item}
                userInfo={chatListUser}
                getUserInfo={getUserInfo}
              />
            </View>
          )}
          ItemSeparatorComponent={() => (
            <ROW h={0.4} alingend w={'100%'}>
              <ROW h={0.4} w={'80%'} bg={myColors.neutral80}></ROW>
            </ROW>
          )}
          onRefresh={() => {
            setRefreshChat(true);
            loadData();
          }}
          keyExtractor={item => item._id}
          refreshing={isLoading && refreshChat}
          data={searchQuery != '' ? searchResult : chatList}
          extraData={searchQuery != '' ? searchResult : chatList}
          contentContainerStyle={{ backgroundColor: '#fff', paddingTop: 8 }}
        />
        {selected != null && (
          <>
            <Pressable
              onPress={() => setSelected(null)}
              style={{
                top: 0,
                left: 0,
                position: 'absolute',
                width: '100%',
                height: Dimensions.get('window').height,
                zIndex: 998,
              }}></Pressable>
            <BlurView
              style={{
                backgroundColor: 'rgba(0,0,0,0.1)',
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
              }}
              blurType="light"
              blurAmount={5}
            />

            <Animatable.View
              duration={400}
              animation={{
                1: {
                  opacity: 1,
                  scale: 1,
                  flex: 1,
                  width: Dimensions.get('window').width - 32,
                },
                0.5: {
                  opacity: 1,
                  scale: 0.5,
                  width: Dimensions.get('window').width / 2,
                },
                0: {
                  opacity: 0,
                  scale: 0,
                  flex: 0,
                  width: 0,
                },
              }}
              style={{
                zIndex: 999,
                position: 'absolute',
                top: 10,
                left: 16,
                right: 16,
                height: '60%',
                borderRadius: 12,
              }}>
              <MessagePopup {...selected} />
            </Animatable.View>
            <Animatable.View
              duration={400}
              animation={{
                1: {
                  opacity: 1,
                  scale: 1,
                  flex: 1,
                  width: Dimensions.get('window').width - 200,
                },
                0.5: {
                  opacity: 1,
                  scale: 0.5,
                  width: Dimensions.get('window').width / 2,
                },
                0: {
                  opacity: 0,
                  scale: 0,
                  flex: 0,
                  width: 0,
                },
              }}
              style={{
                width: 160,
                zIndex: 999,
                position: 'absolute',
                top: '63%',
                left: 16,
                right: 16,
                height: '100%',
                borderRadius: 12,
              }}>
              <ROW
                bg={'#fff'}
                br={20}
                pv={16}
                pl={20}
                pr={16}
                style={{ position: 'absolute' }}>
                <ROW pv={10}>
                  <TouchableOpacity
                    onPress={() => {
                      deleteChatBtn({ id: selected?.id });
                    }}>
                    <ROW row aligncenter>
                      <TrashIcon color={'#000'} />
                      <TitleText
                        color={'#000'}
                        style={{
                          fontSize: 16,
                          marginLeft: 16,
                          lineHeight: 24,
                          fontFamily: font[400],
                        }}>
                        Delete
                      </TitleText>
                    </ROW>
                  </TouchableOpacity>
                </ROW>

                <ROW pv={10}>
                  <TouchableOpacity
                    onPress={() => {
                      selected.muted
                        ? unmuteChat({ id: selected.id }).then(res => {
                          loadData();
                          setSelected(null);
                        })
                        : muteChat({ id: selected.id }).then(res => {
                          loadData();
                          setSelected(null);
                        });
                    }}>
                    {selected.muted ? (
                      <ROW row aligncenter>
                        <UnmuteIcon color={'#000'} />
                        <TitleText
                          color={'#000'}
                          style={{
                            fontSize: 16,
                            marginLeft: 16,
                            lineHeight: 24,
                            fontFamily: font[400],
                          }}>
                          Unmute
                        </TitleText>
                      </ROW>
                    ) : (
                      <ROW row aligncenter>
                        <MuteIcon color={'#000'} />
                        <TitleText
                          color={'#000'}
                          style={{
                            fontSize: 16,
                            marginLeft: 16,
                            lineHeight: 24,
                            fontFamily: font[400],
                          }}>
                          Mute
                        </TitleText>
                      </ROW>
                    )}
                  </TouchableOpacity>
                </ROW>

                <ROW pv={10}>
                  <TouchableOpacity
                    onPress={async () => {
                      console.log(selected);
                      if (selected?.blocked) {
                        unblockFriendApi({ id: selected.user.id }).then(
                          async res => {
                            const uinfo = await userProfileAction();
                            if (uinfo) {
                              setUserInfo(uinfo);
                            }
                            loadData();
                            setSelected(null);
                          },
                        );

                        //setShowUnBlock(true);
                      } else {
                        blockFriendApi({ id: selected.user.id }).then(
                          async res => {
                            const uinfo = await userProfileAction();
                            if (uinfo) {
                              setUserInfo(uinfo);
                            }
                            loadData();
                            setSelected(null);
                          },
                        );
                        //setShowBlock(true);
                      }

                      //replyMessageBtn(activeMessage._id, activeMessage.text)
                    }}>
                    <ROW row aligncenter>
                      <CommentOffIcon
                        color={selected?.blocked ? '#000' : 'red'}
                      />
                      <TitleText
                        color={selected?.blocked ? '#000' : 'red'}
                        style={{
                          fontSize: 16,
                          marginLeft: 16,
                          lineHeight: 24,
                          fontFamily: font[400],
                        }}>
                        {selected?.blocked ? 'Unblock' : 'Block'}
                      </TitleText>
                    </ROW>
                  </TouchableOpacity>
                </ROW>
              </ROW>
            </Animatable.View>
          </>
        )}
      </ROW>
      <CreateEventFab
        options={[
          {
            key: 'chat',
            label: 'New Chat',
            onPress: () =>
              navigation.navigate('NewChat', {
                type: 'single',
              })
          },
          {
            key: 'group',
            label: 'New Group',
            onPress: () =>
              navigation.navigate('NewChat', {
                type: 'group',
              })
          },
        ]}
      />

    </ScreenView>
  );
};
export default ChatsIndex;
