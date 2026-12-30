import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  ListRenderItem,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  FlatList as FlatListOrg,
} from 'react-native';

import { Clipboard, Platform, Text } from 'react-native';
import ContextMenu from 'react-native-context-menu-view';

//import Animated, { BounceInLeft, BounceOutRight, FadeIn, Layout, SlideInDown, SlideInLeft, SlideInRight, SlideInUp, Transition, ZoomInDown, diff, enableLayoutAnimations } from 'react-native-reanimated'
import { UIManager } from 'react-native';

import dayjs from 'dayjs';
import Composer from './Composer';
import MyBubble from './MyBubble';
import UserBubble from './UserBubble';
import SharedItemCard from './SharedItemCard';
import { EMOJIES } from '../../../constants/reactions';
import { getUserSocket, emitWithAck } from '../../../services/socket';
import { consumePendingCommentDeepLink } from '../../../services/pendingCommentDeepLink';
import { SheetManager } from 'react-native-actions-sheet';

/* const audioRecorderPlayer = new AudioRecorderPlayer();
audioRecorderPlayer.setSubscriptionDuration(0.1); // optional. Default is 0.5
 */
import * as Animatable from 'react-native-animatable';
import moment from 'moment';
import ROW from '../../../components/ROW';
import {
  RectButton,
  ScrollView,
  TouchableHighlight,
} from 'react-native-gesture-handler';
import { useAppSelector } from '../../../redux/hooks';
import {
  setChatId,
  setChatList,
  setChatMessages,
  setChatUser,
} from '../../../redux/actions/generalActions';
import Spinner from '../../../components/Spinner';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  blockFriendApi,
  createAttachment,
  createMessage,
  deleteChat,
  deleteMessage,
  deleteReact,
  endPoll,
  getChatMessages,
  getEventChatMessages,
  muteChat,
  reactMessage,
  replyMessage,
  resumePoll,
  unblockFriendApi,
  unmuteChat,
  updateGroupChat,
  updateMessage,
} from '../../../services/V1/Chat';
import generateUUID from '../../../utils/UUID';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import {
  BackSvg,
  ImageSvg,
  MoreSvg,
  SearchSvg,
  TickSvg,
} from '../../../assets/icons';
import ChatBackground from '../../../assets/icons/svg/ChatBackground';
import CopyIcon from '../../../assets/icons/svg/CopyIcon';
import TrashIcon from '../../../assets/icons/svg/TrashIcon';
import EditIcon from '../../../assets/icons/svg/EditIcon';
import FlagIcon from '../../../assets/icons/svg/FlagIcon';
import ReplyIcon from '../../../assets/icons/svg/ReplyIcon';
import CommentOffIcon from '../../../assets/icons/svg/CommentOffIcon';
import CommentsIcon from '../../../assets/icons/svg/CommentsIcon';
import { myColors } from '../../../constants/theme';
import { FlatList } from 'react-native-bidirectional-infinite-scroll';
import TitleText from '../../../components/TitleText';
import font from '../../../constants/font.style';
import { fontScale } from 'nativewind';
import LoadingOverlay from '../../../components/loading/LoadingOverlay';
import MuteIcon from '../../../assets/icons/svg/MuteIcon';
import { BlurView } from '@react-native-community/blur';
import { trigger } from 'react-native-haptic-feedback';
import {
  getFacilityMembersSearchAction,
  userProfileAction,
} from '../../../services/V1/actions';
import { useFamilyChatAccess } from '../../../hooks/useFamilyChatAccess';
import ChatAccessCard from './ChatAccessCard';
import { setUserInfo } from '../../../redux/actions/userActions';
import AddMembers from '../../../assets/icons/svg/AddMembers';
import Input from '../../../components/TextInput';
import { normalize } from '../../../utils/responsive';
import ImageCropPicker from 'react-native-image-crop-picker';
import Toast from 'react-native-toast-message';
import { Logger } from '../../../utils/functions';
import { usePreventRemoveContext } from '@react-navigation/native';
import componentStyles from '../../../components/style';
import { memberResType } from '../../../services/V1/response';
import { ShadowedView } from 'react-native-fast-shadow';
import FastImage from '@d11/react-native-fast-image';

const MessageIndex = ({ navigation, route }) => {
  const { id } = route.params;
  //console.log('chat_id', id);
  const [user, setUser] = useState();
  const [chatInfo, setChatInfo] = useState('');

  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const isAdmin =
    userClubs?.find((x: any) => x.facilityId === clubInfo?.id)?.admin === 1;
  const { chatId, chatMessages, chatUser, chatList } = useAppSelector(
    state => state.generalReducer,
  );

  if (Platform.OS === 'android') {
    if (UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(false);
    }
  }

  //enableLayoutAnimations(true)
  //LayoutAnimation.easeInEaseOut()
  const [focusInput, setFocusInput] = useState(false);
  const inputRef = useRef();
  useEffect(() => {
    return () => {
      cursorRef.current = null;
      setChatMessages([]);
      //chatMessages = [];
      //stopTypingChatApi({id: id});
      setChatId('');
      setChatUser([]);
      //setActiveChat('');
    };
  }, []);

  const [moreMenu, setMoreMenu] = useState(false);
  // Cursor pagination (sentAt + _id of the oldest loaded message) instead of
  // page numbers — a page number shifts/duplicates rows if messages arrive
  // between fetches, a cursor derived from the last row doesn't.
  const cursorRef = useRef<{ sentAt: number; id: string } | null>(null);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [menuTop, setMenuTop] = useState(0);
  const [activeMessage, setActiveMessage] = useState();
  const [reply, setReply] = useState(false);
  const [edit, setEdit] = useState(false);

  const [showMenu, setMenuShow] = useState(false);
  const [showUnblock, setShowUnblock] = useState(false);

  const [messageInput, setMessageInput] = React.useState('');

  const [mt, setMt] = useState();
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoadingUpdate, setIsLoadingUpdate] = useState(false);
  const mapMessageRow = (x, userInfoList) => {
    let uinfo = userInfoList?.find(w => w.id === x?.sender);
    return {
      key: generateUUID(),
      _id: x._id,
      text: x.body,
      type: x.type,
      matches: x.matches,
      reservations: x.reservations,
      poll: x.poll,
      attachments: x.attachments,
      sentAt: x.sentAt,
      reactions: x.reactions,
      commentsCount: x.commentsCount ?? 0,
      recipients: x.recipients,
      replyTo: x?.replyTo,
      animated: x?.animated,
      user: {
        _id: x?.sender,
        name: uinfo?.firstName,
        avatar: uinfo?.profileImage,
      },
    };
  };

  async function loadData(reset = false) {
    if (reset) {
      cursorRef.current = null;
      setHasMoreMessages(true);
    }
    setChatId(id);
    if (reset) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }

    let payload;
    try {
      payload = await emitWithAck(getUserSocket(userInfo.userId), 'getMessages', {
        chatId: id,
        take: 12,
        cursor: cursorRef.current,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      Logger({ data: err, code: 'loadData getMessages socket — falling back to REST' });
      const fallbackPage = reset ? 0 : Math.floor(chatMessages.length / 12);
      const res = await getChatMessages(id, fallbackPage, 12);
      payload = res?.data;
    }

    setChatInfo(payload?.config?.chatInfo);
    console.log('222', payload?.config?.chatInfo);

    const rows = payload?.data ?? [];
    const mapped = rows.map(x => mapMessageRow(x, payload?.config?.userInfo));

    if (rows.length) {
      const last = rows[rows.length - 1];
      cursorRef.current = { sentAt: last.sentAt, id: last._id };
    }
    if (rows.length < 12) {
      setHasMoreMessages(false);
    }

    if (reset) {
      setChatMessages(mapped);
      setChatUser(payload?.config?.userInfo ?? []);
    } else {
      setChatMessages([...chatMessages, ...mapped]);
      setChatUser([...chatUser, ...(payload?.config?.userInfo ?? [])]);
    }

    if (reset) {
      setIsLoading(false);
    } else {
      setIsLoadingMore(false);
    }
  }
  useEffect(() => {
    loadData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getUserInfo = useCallback(
    id => {
      return chatUser?.find(x => x.id == id);
    },
    [chatUser],
  );

  const chatMessagesStateRef = useRef(chatMessages);
  // Synchronous, not a useEffect: RenderMessage below is memoized without
  // chatMessages as a dependency (see there for why) and reads this ref
  // during the very same render that adds a message, so it needs to already
  // be current by then — an effect would only update it after that render
  // commits, one paint too late for that row's same-user/same-day grouping.
  chatMessagesStateRef.current = chatMessages;

  // setChatMessages is a Redux action creator (not a useState setter), so it
  // needs the actual next array — not a functional updater — hence the ref.
  const updateChatMessageItem = useCallback(updatedItem => {
    const next = chatMessagesStateRef.current.map(x =>
      x._id == updatedItem._id ? updatedItem : x,
    );
    chatMessagesStateRef.current = next;
    setChatMessages(next);
  }, []);

  // The chats list screen otherwise only updates its preview/order on the
  // server-pushed "chat" socket event, which lags a couple seconds behind
  // the optimistic bubble already shown here — bump it locally the moment
  // we send so the list reflects it immediately; the later socket event
  // just re-confirms the same state.
  const bumpChatListPreview = useCallback(
    (text: string) => {
      const existing = chatList?.find((x: any) => x._id == id);
      if (!existing) return;
      const updated = {
        ...existing,
        lastMessage: text,
        updatedAt: new Date().toISOString(),
      };
      setChatList([updated, ...chatList.filter((x: any) => x._id != id)]);
    },
    [chatList, id],
  );

  // Tapping a reaction pill under a message toggles the current user's own
  // reaction: same emoji removes it, a different emoji switches to it.
  const toggleReactionForMessage = useCallback(
    async (messageId, code) => {
      const current = chatMessagesStateRef.current.find(
        x => x._id == messageId,
      );
      if (!current) return;
      const prevReactions = current.reactions ?? [];
      const isSameReaction =
        prevReactions.find(x => x.userId == userInfo?.userId)?.reactId ==
        code;
      const nextReactions = isSameReaction
        ? prevReactions.filter(x => x.userId != userInfo?.userId)
        : [
          ...prevReactions.filter(x => x.userId != userInfo?.userId),
          { reactId: code, userId: userInfo?.userId },
        ];

      updateChatMessageItem({ ...current, reactions: nextReactions });

      try {
        if (isSameReaction) {
          await emitWithAck(getUserSocket(userInfo.userId), 'unreactMessage', {
            chatId: id,
            id: messageId,
            facilityId: clubInfo?.id,
          });
        } else {
          await emitWithAck(getUserSocket(userInfo.userId), 'reactMessage', {
            chatId: id,
            id: messageId,
            code,
            facilityId: clubInfo?.id,
          });
        }
      } catch (e) {
        try {
          if (isSameReaction) {
            await deleteReact({ chatId: id, id: messageId });
          } else {
            await reactMessage({ chatId: id, id: messageId, code });
          }
        } catch (restErr) {
          updateChatMessageItem({ ...current, reactions: prevReactions });
        }
      }
    },
    [id, userInfo?.userId, clubInfo?.id, updateChatMessageItem],
  );

  const patchCommentsCount = useCallback(
    (messageId, delta) => {
      const current = chatMessagesStateRef.current.find(
        x => x._id == messageId,
      );
      if (!current) return;
      updateChatMessageItem({
        ...current,
        commentsCount: Math.max(0, (current.commentsCount ?? 0) + delta),
      });
    },
    [updateChatMessageItem],
  );

  // The +1/-1 socket delta above drifts permanently if a single new_comment/
  // comment_deleted event is missed. CommentsSheet reports its own exact list
  // length back through this whenever it's open, correcting any drift.
  const onCommentsCountChange = useCallback(
    (messageId, count) => {
      const current = chatMessagesStateRef.current.find(
        x => x._id == messageId,
      );
      if (!current || current.commentsCount === count) return;
      updateChatMessageItem({ ...current, commentsCount: count });
    },
    [updateChatMessageItem],
  );


  useEffect(() => {
    if (!chatUser?.length) return;
    const pendingMessageId = consumePendingCommentDeepLink(id);
    if (!pendingMessageId) return;
    SheetManager.show('comments-sheet', {
      payload: {
        messageId: pendingMessageId,
        chatUser,
        userId: userInfo?.userId,
        isAdmin,
        onCountChange: count => onCommentsCountChange(pendingMessageId, count),
      },
    });
  }, [id, chatUser, userInfo?.userId, isAdmin, onCommentsCountChange]);

  // CommentsSheet keeps its own local comment list while open and doesn't
  // write back into chatMessages, so this can patch the count unconditionally
  // without a "sheet is open for this message" guard.
  useEffect(() => {
    if (!userInfo?.userId) return;
    const socket = getUserSocket(userInfo.userId);
    const onNewComment = data => {
      const mid = data?.messageId ?? data?.mid;
      if (mid) patchCommentsCount(mid, 1);
    };
    const onCommentDeleted = data => {
      const mid = data?.messageId ?? data?.mid;
      if (mid) patchCommentsCount(mid, -1);
    };

    const onReconnect = () => loadData();
    socket.on('new_comment', onNewComment);
    socket.on('comment_deleted', onCommentDeleted);
    socket.on('connect', onReconnect);
    return () => {
      socket.off('new_comment', onNewComment);
      socket.off('comment_deleted', onCommentDeleted);
      socket.off('connect', onReconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInfo?.userId, patchCommentsCount]);

  const submitMessage = async (text, extra = {}) => {
    console.log('[timing] submitMessage start', Date.now());
    const { matchIds, reservationIds, poll, image } = extra;
    if (text.trim() == '' && !image) {
      return;
    }
    //queryClient.cancelQueries(['chats', id])

    if (edit) {
      let te = text.trim();
      let o = [...chatMessages];
      const index = o.findIndex(x => x._id == activeMessage?._id);
      const item = o.find(x => x._id == activeMessage?._id);

      let x = { ...item, text: te };
      o[index] = x;
      setChatMessages(o);

      try {
        await emitWithAck(getUserSocket(userInfo.userId), 'editMessage', {
          chatId: id,
          _id: activeMessage?._id,
          body: te,
          facilityId: clubInfo?.id,
        });
      } catch (err) {
        Logger({ data: err, code: 'submitMessage editMessage socket — fallback to REST' });
        try {
          await updateMessage({ chatId: id, mId: activeMessage?._id, body: te });
        } catch (restErr) {
          Logger({ data: restErr, code: 'submitMessage updateMessage REST failed' });
        }
      }
    } else {
      //let te = messageInput
      let te = text.trim();
      if (reply) {
        let rid = activeMessage._id;
        let rtext = activeMessage.text;
        let ruser = activeMessage.user._id;

        let newTodo = {
          key: generateUUID(),
          _id: generateUUID() + '2',
          chatId: id,
          body: te,
          sentAt: new Date().getTime(),
          sender: userInfo?.userId,
          replyTo: { messageId: rid, body: rtext, userId: ruser },
          animated: true,
          recipients: [],
          reactions: [],
          __v: 0,
        };
        let newTodo2 = {
          key: newTodo.key,
          _id: newTodo._id,
          text: newTodo.body,
          sentAt: newTodo.sentAt,
          reactions: newTodo.reactions,
          recipients: newTodo.recipients,
          replyTo: newTodo?.replyTo,
          animated: newTodo?.animated,
          user: {
            _id: newTodo?.sender,
            name: userInfo?.firstName,
            avatar: userInfo?.profileImage,
          },
        };

        let o = [...chatMessages];
        o.unshift(newTodo2);
        setChatMessages(o);
        bumpChatListPreview(te);
        setReply(false);
        setMessageInput('');

        let replyRes: any;
        let replyErr: any;
        try {
          replyRes = await emitWithAck(getUserSocket(userInfo.userId), 'sendMessage', {
            chatId: id,
            body: te,
            replyTo: { messageId: rid, body: rtext, userId: ruser },
            facilityId: clubInfo?.id,
          });
        } catch (err) {
          replyErr = err;
          Logger({ data: err, code: 'submitMessage replyMessage socket — fallback to REST' });
          try {
            const restRes = await replyMessage({
              chatId: id,
              body: te,
              replyTo: { messageId: rid, body: rtext, userId: ruser },
            });
            replyRes = restRes?.data;
          } catch (restErr) {
            replyErr = restErr;
            Logger({ data: restErr, code: 'submitMessage replyMessage REST failed' });
          }
        }

        const server = Array.isArray(replyRes) ? replyRes[0] : replyRes;
        if (server?._id) {
          const next = chatMessagesStateRef.current.map((m: any) =>
            m.key === newTodo2.key ? { ...m, _id: server._id } : m,
          );
          chatMessagesStateRef.current = next;
          setChatMessages(next);
        } else if (!replyRes) {
          const next = chatMessagesStateRef.current.filter((m: any) => m.key !== newTodo2.key);
          chatMessagesStateRef.current = next;
          setChatMessages(next);
          Toast.show({ type: 'error', text2: (replyErr as any)?.message ?? 'Could not send message' });
        }
      } else {
        const messageType = matchIds
          ? 'match_share'
          : reservationIds
            ? 'reservation_share'
            : poll
              ? 'poll'
              : 'message';
        let newTodo = {
          key: generateUUID(),
          _id: generateUUID() + '2',
          chatId: id,
          body: te,
          type: messageType,
          poll,
          sentAt: new Date().getTime(),
          sender: userInfo?.userId,
          recipients: [
            { userId: userInfo.userId, readAt: moment().unix() * 1000 },
            { userId: userInfo.id, readAt: 0 },
          ],
          reactions: [],
          animated: true,
          __v: 0,
        };
        let newTodo2 = {
          key: newTodo.key,
          _id: newTodo._id,
          text: newTodo.body,
          type: newTodo.type,
          poll: newTodo.poll,
          sentAt: newTodo.sentAt,
          reactions: newTodo.reactions,
          recipients: newTodo.recipients,
          replyTo: newTodo?.replyTo,
          animated: newTodo?.animated,
          attachments: image
            ? [{ path: image.filename ?? image.path, link: image.path }]
            : undefined,
          user: {
            _id: newTodo?.sender,
            name: userInfo?.firstName,
            avatar: userInfo?.profileImage,
          },
        };
        //console.log(newTodo)

        //console.log(userStore?.listChat[id]);

        //setTimeout(()=>{
        //  userStore.listChat[id][0].animated = false
        //},2000)
        //console.log(userStore?.listChat[id]?.length);

        setTimeout(() => {
          chatlist.current?.scrollToOffset({
            offset: 0,
          });
        }, 50);
        /* chatlist.current?.scrollToIndex({
                    index: 0,
                    animated: true,
                }) */
        let o = [...chatMessages];
        o.unshift(newTodo2);
        setChatMessages(o);
        chatMessagesStateRef.current = o;
        bumpChatListPreview(te || (image ? 'Photo' : te));
        setMessageInput('');
        console.log('[timing] optimistic dispatch done key=', newTodo2.key, Date.now());

        let res;
        let sendErr: any;
        try {
          res = await emitWithAck(getUserSocket(userInfo.userId), 'sendMessage', {
            chatId: id,
            body: te || (image ? ' ' : te),
            matchIds,
            reservationIds,
            poll,
            facilityId: clubInfo?.id,
          });
        } catch (err) {
          sendErr = err;
          Logger({ data: err, code: 'submitMessage createMessage socket — fallback to REST' });
          try {
            const restRes = await createMessage({
              chatId: id,
              body: te || (image ? ' ' : te),
              matchIds,
              reservationIds,
              poll,
            });
            res = restRes?.data;
          } catch (restErr) {
            sendErr = restErr;
            Logger({ data: restErr, code: 'submitMessage createMessage REST failed' });
          }
        }

        if (res) {
          const serverMsg = Array.isArray(res) ? res[0] : res;
          const next = chatMessagesStateRef.current.map((m: any) =>
            m.key === newTodo2.key
              ? {
                ...m,
                _id: serverMsg?._id,
                type: serverMsg?.type ?? m.type,
                matches: serverMsg?.matches,
                reservations: serverMsg?.reservations,
                poll: serverMsg?.poll ?? m.poll,
              }
              : m,
          );
          chatMessagesStateRef.current = next;
          setChatMessages(next);

          if (image) {
            try {
              const imageUri = image.path?.startsWith('file://')
                ? image.path
                : `file://${image.path}`;
              const formData = new FormData();
              formData.append('files', {
                uri: imageUri,
                type: image.mime,
                name: image.filename ?? `photo_${Date.now()}.jpg`,
              });
              const attRes = await createAttachment({
                messageId: serverMsg?._id,
                data: formData,
              });
              if (!attRes) {
                Toast.show({
                  type: 'error',
                  text2: 'Message sent, but image upload failed',
                });
              }
            } catch (err) {
              if (__DEV__) {
                console.log(
                  'submitMessage createAttachment error:',
                  err?.message ?? err,
                  err?.statusCode ?? err?.status,
                );
              }
              Logger({data: err, code: 'submitMessage createAttachment'});
              Toast.show({
                type: 'error',
                text2: 'Message sent, but image upload failed',
              });
            }
          }
        } else {
          const next = chatMessagesStateRef.current.filter(
            (m: any) => m.key !== newTodo2.key,
          );
          chatMessagesStateRef.current = next;
          setChatMessages(next);
          Toast.show({ type: 'error', text2: sendErr?.message ?? 'Could not send message' });
          refreshChatAccess();
        }
      }
    }

    //setStopTyping();

    //setLoading(false)
    setMessageInput('');
  };

  const replyMessageBtn = (rid, rtext) => {
    // queryClient.cancelQueries(['chats', id]);
    /* if (userStore.chatInputSave == "") {
            setLoading(false)
            return;
        } */
    /* if (userStore.editChatState) {
            let te = userStore.chatInputSave
            updateBody(te).then(res => {
                queryClient.invalidateQueries(['chats', chatId])
                userStore.endEditChat()
                setLoading(false)
            })
        } else { */

    let te = messageInput;
    let newTodo = {
      key: generateUUID(),
      _id: Math.random() + Date.now() + '2',
      chatId: id,
      body: te,
      sentAt: new Date().getTime(),
      sender: userInfo?.userId,
      replyTo: { messageId: rid, body: rtext },
      recipients: [],
      reactions: [],
      __v: 0,
    };

    //listChat[id]?.unshift(newTodo);
    //replyMessageFn({text: te, replyTo: {messageId: rid, body: rtext}});

    //setLoading(false)
    setMessageInput('');
  };

  /* const getUserInfo = useCallback(
    id => {
      return (
        List?.data?.config?.userInfo?.find(x => x.id === id) ?? {
          email: 'deleted@gmail.com',
          firstName: 'Deleted',
          id: 0,
          //lastName: "User",
          profileImage: 'https://www.gravatar.com/avatar/?d=mp&s=250',
        }
      );
    },
    [List],
  ); */

  const [activeChatInfo, setActiveChatInfo] = useState(false);
  const [editChatInfo, setEditChatInfo] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchData, setSearchData] = useState([]);
  const [addMember, setAddMember] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState(false);
  const [chatImage, setChatImage] = useState('');
  const [chatTitle, setChatTitle] = useState('');
  const [groupImage, setGroupImage] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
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
        facilityMember?.config?.userInfo?.filter(x => x?.id != userInfo?.userId)
      );
    } else {
      setIsLoadingPlayers(false);
      return [];
    }
  }

  const searchMembers = async (q: any, signal) => {
    const res = await loadMembers(q, signal);
    return res;
  };

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    const loadSearchData = async () => {
      if (!searchText) {
        setSearchData([]);
        return;
      }

      try {
        const newData = await searchMembers(searchText, signal); // Pass signal to handle abort
        setSearchData(newData);
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Search error:', error);
        }
      }
    };

    // Debounce: Wait 300ms before making the API request
    const delay = setTimeout(loadSearchData, 500);

    return () => {
      clearTimeout(delay); // Cleanup debounce timer
      controller.abort(); // Cancel previous API request
    };
  }, [searchText]);

  useEffect(() => {
    //console.log(List?.data?.participants,List?.data?.config?.userInfo);

    const participants = chatUser;
    //const participants = List?.data?.participants;
    //console.log(participants);

    const u = participants?.find(x => x.id !== userInfo?.userId);

    setUser(u);
    console.log('chatInfo', chatInfo);

    if (chatInfo?.participants?.length > 2) {
      setChatTitle(chatInfo?.title);
      setChatImage(chatInfo?.imageLinks?.files?.[0]?.link);
      setGroupTitle(chatInfo?.title);
      setGroupImage(chatInfo?.imageLinks?.files?.[0]?.link);
    } else {
      console.log(chatUser?.find(x => x?.id == u?.id));

      let us = chatUser?.find(x => x?.id == u?.id);
      setChatTitle(us?.firstName);
      setChatImage(us?.profileImage);
    }

    //const isOnline = !group ? getUserInfo(u?.id)?.activity : null;
    //setIsOnlineStatus(isOnline);
  }, [chatUser, userInfo, chatInfo]);

  /*  const lastOnline = group
    ? ''
    : isOnlineStatus != null
    ? isOnlineStatus?.activityStarted && !isOnlineStatus?.activityStopped
      ? appText('online')
      : ''
    : ''; */

  //const user = getUserInfo(participant?.userId);
  //const iscurrentDate = moment(item?.updatedAt).isSame(new Date(), 'day');
  const group = chatInfo?.participants?.length > 2;
  const participantMe = chatInfo?.participants?.find(
    x => x.userId == userInfo?.userId,
  );
  const blocked = userInfo.blocked.flat();

  const blocker = userInfo.blockers.flat();
  const blockedUser = blocked.find(x => x.userId == user?.id) ? true : false;
  const blockerUser = blocker.find(x => x.userId == user?.id) ? true : false;

  const {
    access: chatAccess,
    sending: sendingChatRequest,
    sendRequest: sendChatRequest,
    refresh: refreshChatAccess,
  } = useFamilyChatAccess(
    chatInfo?.participants?.length === 2 ? user?.id : undefined,
  );
  const isChatMemberChild = useMemo(
    () => !!userInfo?.dob && moment().diff(moment(userInfo.dob), 'years') < 18,
    [userInfo?.dob],
  );
  const chatAccessStatus = chatAccess?.status;
  const chatComposerDisabled =
    chatAccessStatus === 'blocked' ||
    chatAccessStatus === 'pending' ||
    chatAccessStatus === 'denied';
  const showChatAccessCard =
    chatComposerDisabled ||
    (chatAccessStatus === 'approved' && !chatMessages?.length);

  const setDelete = async () => {
    setMenuShow(false);

    const mid = activeMessage._id;
    const cid = id;
    const payload = {
      chatId: cid,
      id: mid,
    };

    let o = [...chatMessages];
    o = o.filter(x => x._id != mid);
    setChatMessages(o);
    //chatMessages = chatMessages.filter(x => x._id != id);
    try {
      await emitWithAck(getUserSocket(userInfo.userId), 'deleteMessage', {
        ...payload,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      Logger({ data: err, code: 'deleteMessage socket — fallback to REST' });
      try {
        await deleteMessage({ chatId: cid, id: mid });
      } catch (restErr) {
        Logger({ data: restErr, code: 'deleteMessage REST failed' });
      }
    }
  };

  const handleEndResumePoll = async () => {
    setMenuShow(false);
    const item = activeMessage;
    if (!item?.poll) {
      return;
    }
    const ended = !!item.poll.endedAt;
    const prevPoll = item.poll;
    updateChatMessageItem({
      ...item,
      poll: { ...prevPoll, endedAt: ended ? null : new Date().toISOString() },
    });
    try {
      let res;
      try {
        res = ended
          ? await emitWithAck(getUserSocket(userInfo.userId), 'resumePoll', {
            id: item._id,
            facilityId: clubInfo?.id,
          })
          : await emitWithAck(getUserSocket(userInfo.userId), 'endPoll', {
            id: item._id,
            facilityId: clubInfo?.id,
          });
      } catch (err) {
        Logger({ data: err, code: 'handleEndResumePoll socket — fallback to REST' });
        try {
          const restRes = ended
            ? await resumePoll({ id: item._id })
            : await endPoll({ id: item._id });
          res = restRes?.data ?? true;
        } catch (restErr) {
          Logger({ data: restErr, code: 'handleEndResumePoll REST failed' });
        }
      }
      if (!res) {
        updateChatMessageItem({ ...item, poll: prevPoll });
        Toast.show({
          type: 'error',
          text2: ended ? 'Could not resume poll' : 'Could not end poll',
        });
      }
    } catch (err) {
      Logger({ data: err, code: 'handleEndResumePoll' });
      updateChatMessageItem({ ...item, poll: prevPoll });
      Toast.show({
        type: 'error',
        text2: ended ? 'Could not resume poll' : 'Could not end poll',
      });
    }
  };

  const [text, setText] = useState('');
  /*  const handleOnPress = useCallbackOne(() => {
    if (text && submitMessage) {
      submitMessage(text.trim());
      setText('');
    }
  }, [text, submitMessage]); */

  function isSameDay(currentMessage, diffMessage) {
    if (!diffMessage || !diffMessage.sentAt) {
      return false;
    }

    const currentCreatedAt = dayjs(currentMessage.sentAt);
    const diffCreatedAt = dayjs(diffMessage.sentAt);

    if (!currentCreatedAt.isValid() || !diffCreatedAt.isValid()) {
      return false;
    }
    return currentCreatedAt.isSame(diffCreatedAt, 'day');
  }
  function isSameUser(currentMessage, diffMessage) {
    return !!(
      diffMessage &&
      diffMessage?.user?._id &&
      currentMessage?.user?._id &&
      diffMessage?.user?._id === currentMessage?.user?._id
    );
  }

  const RenderDay = ({
    currentMessage,
    dateFormat,
    getLocale,
    previousMessage,
  }) => {
    if (currentMessage == null || isSameDay(currentMessage, previousMessage)) {
      return null;
    }
    return (
      <ROW aligncenter pv={8}>
        <View>
          <TitleText
            style={{
              color: '#000',
              fontFamily: 'Poppins-Regular',
              fontSize: 12,
              lineHeight: 16,
            }}>
            {dayjs(currentMessage.sentAt).locale('en').format(dateFormat)}
          </TitleText>
        </View>
      </ROW>
    );
  };

  const RenderAvatar = ({ item, currentMessage, previousMessage }) => {
    // In a 1:1 DM there's only ever one "other side" — no need to label
    // each of their bubbles with an avatar, unlike a group chat.
    if (!group || currentMessage?.user?._id == userInfo?.userId) {
      return null;
    }
    if (
      isSameUser(currentMessage, previousMessage) &&
      isSameDay(currentMessage, previousMessage)
    ) {
      //return <></>;
      return (
        <>
          <View
            style={[
              { width: 40, height: 40, borderRadius: 100, marginRight: 8 },
            ]}></View>
        </>
      );
    } else {
      //return <></>;
      return item?.user?.avatar ? (
        <FastImage
          style={[{ width: 40, height: 40, borderRadius: 100, marginRight: 8 }]}
          source={{ uri: item?.user?.avatar }}
        />
      ) : (
        <ProfilePlaceholder style={{ marginRight: 8 }} width={40} height={40} />
      );
    }
  };

  // Memoized so its identity only changes when something it actually renders
  // from changes — not on every keystroke/menu/modal state elsewhere in this
  // screen. Defining a component inline without this makes it a brand-new
  // component reference on every parent re-render; the FlatList then sees a
  // different component "type" at each row and fully unmounts+remounts every
  // row (not just re-renders them), restarting every SharedItemCard's
  // mount-time effects — including the match live-refresh interval and the
  // reservation status fetch — far more often than intended.
  const RenderMessage = useCallback(({ item, index }) => {
    // Read via the ref, not the chatMessages state value directly — this
    // callback's own identity must not depend on chatMessages (see below),
    // since it changes on every single message sent/received and would
    // otherwise remount every row (and every SharedItemCard's live-refresh
    // effects) on every message instead of once per chat-screen visit.
    const messages = chatMessagesStateRef.current;
    if (index === 0) {
      console.log('[timing] RenderMessage index=0 key=', item?.key, Date.now());
    }
    const inverted = true;
    const currentMessage = messages[index];
    const previousMessage = inverted
      ? messages[index + 1]
      : messages[index - 1];
    const nextMessage = inverted ? messages[index - 1] : messages[index + 1];

    const sameUser = isSameUser(currentMessage, previousMessage);
    const sameDay = isSameDay(currentMessage, previousMessage);

    let data = {
      currentMessage,
      previousMessage,
      nextMessage,
      dateFormat: 'MMM D',
    };
    //console.log(item);

    const isShareType =
      item?.type && item.type !== 'message' && item.type !== 'system';

    return (
      <ROW key={item?.key}>
        <RenderDay {...data} />

        {isShareType ? (
          <ROW row justifyend={item?.user?._id == userInfo?.userId}>
            <RenderAvatar item={item} {...data} />
            <SharedItemCard
              item={item}
              getUserInfo={getUserInfo}
              setActiveMessage={setActiveMessage}
              setMenuShow={setMenuShow}
              setMenuTop={setMenuTop}
              currentUserId={userInfo?.userId}
              onToggleReaction={toggleReactionForMessage}
              onUpdateItem={updateChatMessageItem}
              group={group}
            />
          </ROW>
        ) : item?.user?._id == userInfo?.userId ? (
          <ROW rowr>
            <RenderAvatar item={item} {...data} />
            {/* {MyBubble({ emojies, item, getUserInfo, setActiveMessage, setMenuShow, setMenuTop })} */}
            <MyBubble
              index={index}
              item={item}
              getUserInfo={getUserInfo}
              setActiveMessage={setActiveMessage}
              setMenuShow={setMenuShow}
              setMenuTop={setMenuTop}
              onToggleReaction={toggleReactionForMessage}
            />
            {/* {index % 2 == 0 ?
                            <MyBubble emojies={emojies} item={item} getUserInfo={getUserInfo} setActiveMessage={setActiveMessage} setMenuShow={setMenuShow} setMenuTop={setMenuTop} />
                            :
                            <VoiceBubble audioRecorderPlayer={audioRecorderPlayer} item={{ link: 'https://dl.next1.ir/files/2023/06/tak/MajidRazavi-OkDemo-128%28www.Next1.ir%29.mp3' }} />
                        } */}
          </ROW>
        ) : (
          <ROW row alingend>
            <RenderAvatar item={item} {...data} />
            <UserBubble
              index={index}
              item={item}
              sameUser={sameUser}
              sameDay={sameDay}
              getUserInfo={getUserInfo}
              setActiveMessage={setActiveMessage}
              setMenuShow={setMenuShow}
              setMenuTop={setMenuTop}
              onToggleReaction={toggleReactionForMessage}
              group={group}
            />
          </ROW>
        )}
      </ROW>
    );
  }, [
    chatUser,
    userInfo?.userId,
    isAdmin,
    getUserInfo,
    setActiveMessage,
    setMenuShow,
    setMenuTop,
    onCommentsCountChange,
    toggleReactionForMessage,
    updateChatMessageItem,
    group,
  ]);
  const [hasScrolled, setHasScrolled] = useState(false);
  const onEndReached = async () => {
    if (!isLoadingMore && hasMoreMessages) {
      await loadData(false);
    }
    return null;
  };
  const handleOnScroll = event => {
    const {
      nativeEvent: {
        contentOffset: { y: contentOffsetY },
        contentSize: { height: contentSizeHeight },
        layoutMeasurement: { height: layoutMeasurementHeight },
      },
    } = event;

    if (contentOffsetY > 200) {
      setHasScrolled(true);
    } else {
      setHasScrolled(true);
    }
  };
  const _ref = useRef({
    scrollTimeOut: setTimeout(() => { }, 0),
    text: '',
    preventNextScrollToEnd: false,
  });

  const renderHeaderWrapper = () =>
    isLoadingMore && (
      <View>
        <ROW aligncenter bg={'#fff'}>
          <Spinner color={myColors.primary} />
        </ROW>
      </View>
    );

  const blockUserBtn = async data => {
    try {
      await emitWithAck(getUserSocket(userInfo.userId), 'blockFriend', {
        id: data,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      await blockFriendApi({ id: data });
    }
    const uinfo = await userProfileAction();
    if (uinfo) {
      setUserInfo(uinfo);
    }
  };
  const unblockUserBtn = async data => {
    try {
      await emitWithAck(getUserSocket(userInfo.userId), 'unblockFriend', {
        id: data,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      await unblockFriendApi({ id: data });
    }
    const uinfo = await userProfileAction();
    if (uinfo) {
      setUserInfo(uinfo);
    }
  };
  const muteChatBtn = async data => {
    try {
      await emitWithAck(getUserSocket(userInfo.userId), 'muteChat', {
        ...data,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      await muteChat({ id: data?.id ?? data });
    }
    loadData();
  };
  const unmuteChatBtn = async data => {
    try {
      await emitWithAck(getUserSocket(userInfo.userId), 'unmuteChat', {
        ...data,
        facilityId: clubInfo?.id,
      });
    } catch (err) {
      await unmuteChat({ id: data?.id ?? data });
    }
    loadData();
  };
  const deleteChatBtn = async data => {
    await deleteChat(data).then(res => {
      loadData();
    });
  };

  const chatlist = useRef(null);

  const [show, setShow] = useState(false);

  const { height: DEVICE_HEIGHT } = Dimensions.get('screen');
  const insets = useSafeAreaInsets();
  const [screenHeight, setScreenHeight] = useState(0);
  const modalOffsetFromTop = DEVICE_HEIGHT - screenHeight;

  /*  React.useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        // Prevent default behavior of leaving the screen
        e.preventDefault();

        // Prompt the user before leaving the screen
        if (activeChatInfo) {
          if (editChatInfo) {
            setEditChatInfo(false);
            return;
          } else {
            setActiveChatInfo(false);
            return;
          }
        } else {
          navigation.goBack();
          return;
        }
      }),
    [navigation, activeChatInfo, editChatInfo],
  ); */

  useEffect(() => {
    const backAction = () => {
      if (activeChatInfo) {
        if (editChatInfo) {
          setEditChatInfo(false);
        } else {
          setActiveChatInfo(false);
        }
      } else {
        navigation.goBack();
      }
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => {
      backHandler.remove();
    };
  }, [activeChatInfo, editChatInfo]);

  const renderItem: ListRenderItem<memberResType> = ({ item, index }) => (
    <Pressable
      onPress={() => {
        let l = [...selectedMembers];
        if (l?.find(x => x.id === item.id)) {
          l = l.filter(x => x.id !== item.id);
        } else {
          l.push(item);
        }
        setSelectedMembers(l);
      }}
      style={[styles.itemContainer, {}]}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: normalize(10),
        }}>
        {item?.profileImage ? (
          <FastImage source={{ uri: item.profileImage }} style={styles.playerImg} />
        ) : (
          <View style={styles.playerImg}>
            <ProfilePlaceholder width={48} height={48} />
          </View>
        )}
        <Text style={componentStyles.text14reg40}>{item.firstName}</Text>
      </View>

      <View
        style={[
          styles.checkbox,
          {
            borderColor: selectedMembers.find((x, i) => x.id === item.id)
              ? myColors.primary60
              : '#E6E7E8',
            backgroundColor: selectedMembers.find((x, i) => x.id === item.id)
              ? myColors.primary60
              : 'transparent',
          },
        ]}>
        {selectedMembers.find((x, i) => x.id === item.id) ? (
          <TickSvg color={'white'} />
        ) : (
          <></>
        )}
      </View>
    </Pressable>
  );

  const addMemberToChat = async () => {
    try {
      setIsLoadingUpdate(true);
      const formData = new FormData();
      formData.append('_id', id);
      formData.append(
        'participants',
        JSON.stringify(selectedMembers?.map(x => ({ userId: +x.id }))),
      );
      console.log(formData);

      const res = await updateGroupChat(formData);
      if (res?.status.toString().startsWith(2)) {
        Toast.show({
          type: 'success',
          text2: 'Members added successfully!',
        });

        setIsLoadingUpdate(false);
        loadData();
        setAddMember(false);
      }
    } catch (e) {
      console.log(e.message);

      setIsLoadingUpdate(false);
    }
  };

  const updateChatInfo = async () => {
    try {
      setIsLoadingUpdate(true);
      const formData = new FormData();
      formData.append('_id', id);
      formData.append(
        'participants',
        JSON.stringify([{ userId: userInfo?.userId }]),
      );

      if (groupImage?.path) {
        console.log(groupImage, groupImage?.path);
        formData.append('files', {
          uri: groupImage?.path,
          name: groupImage?.filename ?? 'chatgroup.jpg',
          type: groupImage?.mime ?? 'image/jpeg',
        });
      }

      if (groupTitle && groupTitle != chatTitle) {
        formData.append('title', groupTitle);
      }
      console.log(formData);

      const res = await updateGroupChat(formData);
      if (res?.status.toString().startsWith(2)) {
        Toast.show({
          type: 'success',
          text2: 'Chat updated successfully!',
        });

        setIsLoadingUpdate(false);
        loadData();
      }
    } catch (e) {
      console.log(e.message);

      setIsLoadingUpdate(false);
    }
  };

  if (activeChatInfo) {
    if (addMember) {
      return (
        <SafeAreaView style={{ flex: 1 }}>
          <ROW bg={'#fff'}>
            <ROW row aligncenter justifybetween h={60} bg={'#fff'}>
              <ROW row aligncenter h={60} bg={'#fff'}>
                <Pressable
                  style={{ marginHorizontal: 16 }}
                  onPress={() => {
                    setSelectedMembers([]);
                    setSearchText('');
                    setSearchData([]);
                    setAddMember(false);
                    setIsLoadingUpdate(false);
                  }}>
                  <BackSvg />
                </Pressable>
                <TitleText
                  color={'#505050'}
                  style={{ fontFamily: font[600] }}
                  size={16}>
                  Add members
                </TitleText>
              </ROW>
            </ROW>
            <ROW p={16} h={'100%'}>
              <View style={styles.inputContainer}>
                <SearchSvg />
                <Input
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder={'Search'}
                  placeholderTextColor={myColors.neutral}
                  style={{
                    flex: 1,
                    height: normalize(48),
                    color: myColors.neutral30,
                  }}
                />
              </View>

              <FlatListOrg
                data={[
                  ...selectedMembers,
                  ...searchData
                    .filter(x => !selectedMembers?.find(y => y.id == x.id))
                    .filter(
                      x => !chatInfo?.participants?.find(y => y.userId == x.id),
                    ),
                ]}
                extraData={selectedMembers}
                renderItem={renderItem}
                removeClippedSubviews
                showsVerticalScrollIndicator={false}
                ItemSeparatorComponent={() => (
                  <ROW h={1} w={'100%'} bg={'#EFF1F6'} mv={12}></ROW>
                )}
                keyExtractor={item => String(item.id)}
                contentContainerStyle={{
                  paddingTop: 8,
                  paddingBottom: 150,
                }}
                ListEmptyComponent={() =>
                  !isLoadingPlayers ? (
                    <View>
                      <Text style={[styles.emptyText]}>
                        {'Search for a member'}
                      </Text>
                    </View>
                  ) : (
                    <ROW h={200} aligncenter justifycenter>
                      <ActivityIndicator color={myColors.primary} />
                    </ROW>
                  )
                }
              />
            </ROW>
            <Pressable
              style={{
                backgroundColor: myColors.primary,
                width: 58,
                height: 48,
                position: 'absolute',
                bottom:
                  Platform.OS == 'ios'
                    ? insets.bottom + 16
                    : insets.bottom + 64,
                right: 16,
                borderRadius: 4,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 12,
              }}
              disabled={isLoadingUpdate}
              onPress={() => {
                if (selectedMembers.length > 0) {
                  addMemberToChat();
                }
              }}>
              {isLoadingUpdate ? (
                <ActivityIndicator color={'#fff'} />
              ) : (
                <TitleText
                  size={14}
                  color={'#fff'}
                  style={{ fontFamily: font[700] }}>
                  Add
                </TitleText>
              )}
            </Pressable>
          </ROW>
        </SafeAreaView>
      );
    }
    if (editChatInfo) {
      return (
        <SafeAreaView style={{ flex: 1 }}>
          <ROW bg={'#fff'}>
            <ROW row aligncenter justifybetween h={60} bg={'#fff'}>
              <ROW row aligncenter h={60} bg={'#fff'}>
                <Pressable
                  style={{ marginHorizontal: 16 }}
                  onPress={() => setEditChatInfo(false)}>
                  <BackSvg />
                </Pressable>
                <TitleText
                  color={'#505050'}
                  style={{ fontFamily: font[600] }}
                  size={16}>
                  Edit
                </TitleText>
              </ROW>
              <Pressable
                style={{ marginHorizontal: 16 }}
                disabled={isLoadingUpdate}
                onPress={() => {
                  updateChatInfo();
                }}>
                {isLoadingUpdate ? (
                  <ActivityIndicator />
                ) : (
                  <TitleText
                    size={14}
                    style={{ fontFamily: font[700] }}
                    color={myColors.primary}>
                    Save
                  </TitleText>
                )}
              </Pressable>
            </ROW>
            <ROW row aligncenter mb={0} p={16}>
              <ROW
                br={200}
                bg={'#f7f7f7'}
                w={72}
                h={72}
                aligncenter
                justifycenter
                mr={32}>
                {groupImage ? (
                  <FastImage
                    style={{ width: 72, height: 72, borderRadius: 200 }}
                    source={{ uri: groupImage?.path }}
                  />
                ) : (
                  <ImageSvg width={22} height={22} />
                )}
              </ROW>
              <ROW row>
                <Pressable
                  onPress={async () => {
                    const res = await ImageCropPicker.openPicker({
                      mediaType: 'photo',
                      cropping: true,
                      maxFiles: 1,
                      width: 500,
                      height: 500,
                      compressImageQuality: 0.8,
                      cropperCircleOverlay: true,
                    });
                    console.log(res);

                    setGroupImage(res);
                  }}>
                  <TitleText color={myColors.primary}>Choose Image</TitleText>
                </Pressable>
                <ROW w={32}></ROW>
                {groupImage && (
                  <Pressable
                    onPress={() => {
                      setGroupImage('');
                    }}>
                    <TitleText color={myColors.neutral80}>Remove</TitleText>
                  </Pressable>
                )}
              </ROW>
            </ROW>
            <ROW p={16}>
              <View style={styles.inputContainer}>
                <Input
                  value={groupTitle}
                  onChangeText={setGroupTitle}
                  placeholder={'Group Name'}
                  placeholderTextColor={myColors.neutral}
                />
              </View>
            </ROW>
          </ROW>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <ROW bg={'#fff'}>
          <ROW row aligncenter h={60} bg={'#fff'}>
            <Pressable
              style={{ marginHorizontal: 16 }}
              onPress={() => setActiveChatInfo(false)}>
              <BackSvg />
            </Pressable>
          </ROW>
          <ROW ml={0} p={16} aligncenter row justifybetween>
            <ROW row aligncenter>
              {chatImage ? (
                <FastImage
                  style={{ width: 56, height: 56, borderRadius: 100 }}
                  source={{ uri: chatImage }}
                />
              ) : (
                <ProfilePlaceholder width={56} height={56} />
              )}
              <ROW ml={8}>
                <TitleText
                  style={{ fontFamily: font[700], lineHeight: 24 }}
                  size={16}
                  color={myColors.neutral}>
                  {chatTitle}
                </TitleText>
              </ROW>
            </ROW>
            <RectButton
              onPress={() => {
                setEditChatInfo(true);
              }}
              style={{
                borderRadius: 100,
                width: 42,
                height: 42,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <EditIcon color={'#000'} />
            </RectButton>
          </ROW>

          <ROW mt={8} style={{ gap: 12 }} m={16}>
            <ROW mt={8} justifybetween aligncenter row>
              <TitleText
                style={{ fontFamily: font[800], lineHeight: 24 }}
                size={20}
                color={myColors.neutral60}>
                Members ({chatInfo?.participants?.length})
              </TitleText>
              <RectButton
                onPress={() => {
                  setSelectedMembers([]);
                  setAddMember(true);
                }}
                style={{
                  borderRadius: 100,
                  width: 42,
                  height: 42,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <AddMembers />
              </RectButton>
            </ROW>
            <FlatList
              data={chatInfo?.participants}
              ItemSeparatorComponent={() => (
                <ROW h={1} w={'100%'} mv={8} bg={'#f7f7f7'}></ROW>
              )}
              contentContainerStyle={{ height: '100%' }}
              renderItem={({ item, index }) => {
                let ui = getUserInfo(item.userId);
                return (
                  <ROW row aligncenter style={{ gap: 8 }}>
                    {ui?.profileImage ? (
                      <FastImage
                        style={{ width: 48, height: 48, borderRadius: 100 }}
                        source={{ uri: ui?.profileImage }}
                      />
                    ) : (
                      <ProfilePlaceholder width={48} height={48} />
                    )}
                    <TitleText
                      size={15}
                      color={myColors.neutral}
                      style={{ fontFamily: font[700] }}>
                      {ui?.firstName}
                    </TitleText>
                  </ROW>
                );
              }}
            />
          </ROW>
        </ROW>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return <LoadingOverlay visible={true} />;
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ChatBackground>
        {moreMenu && (
          <>
            <Pressable
              onPress={() => {
                setMoreMenu(false);
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                bottom: 0,
                right: 0,
                zIndex: 1,
              }}></Pressable>

            <Animatable.View
              duration={500}
              style={{
                backgroundColor: '#fff',
                borderRadius: 16,
                position: 'absolute',
                zIndex: 99999,
                top: Platform.OS == 'ios' ? 92 : 52,
                right: 16,
                width: 144,
              }}
              animation={{
                from: {
                  top: Platform.OS == 'ios' ? 92 : 52,
                  right: 16,
                },
                to: {
                  top: Platform.OS == 'ios' ? 92 : 52,
                  right: 16,
                },
              }}>
              <ShadowedView
                style={{
                  shadowColor: '#000',
                  shadowOffset: { height: 0, width: 0 },
                  shadowOpacity: 0.1,
                  shadowRadius: 10,
                  borderRadius: 16,
                  backgroundColor: '#fff'
                }}>
                <View >
                  <TouchableHighlight
                    onPress={() => {
                      trigger('impactHeavy');
                      setMoreMenu(false);
                      if (participantMe.muted) {
                        unmuteChatBtn({ id });
                      } else {
                        muteChatBtn({ id });
                      }
                    }}
                    underlayColor={'#f7f7f7'}>
                    <ROW row style={{ gap: 12 }} p={12} aligncenter>
                      {participantMe?.muted ? (
                        <>
                          <MuteIcon color={'#000'} />
                          <TitleText size={14} color={myColors.neutral30}>
                            {'Unmute chat'}
                          </TitleText>
                        </>
                      ) : (
                        <>
                          <MuteIcon color={'#000'} />
                          <TitleText size={14} color={myColors.neutral30}>
                            {'Mute chat'}
                          </TitleText>
                        </>
                      )}
                    </ROW>
                  </TouchableHighlight>
                  <TouchableHighlight
                    onPress={() => {
                      trigger('impactHeavy');
                      setMoreMenu(false);
                      deleteChatBtn({ id });
                      navigation.goBack();
                    }}
                    underlayColor={'#f7f7f7'}>
                    <ROW row style={{ gap: 12 }} p={12} aligncenter>
                      <TrashIcon color={'#000'} />
                      <TitleText size={14} color={myColors.neutral30}>
                        Delete chat
                      </TitleText>
                    </ROW>
                  </TouchableHighlight>
                  {!group && (
                    <TouchableHighlight
                      onPress={() => {
                        trigger('impactHeavy');
                        setMoreMenu(false);
                        if (blockedUser) {
                          unblockUserBtn(
                            chatInfo?.participants?.find(
                              x => x.userId != userInfo?.userId,
                            ).userId,
                          );
                        } else {
                          blockUserBtn(
                            chatInfo?.participants?.find(
                              x => x.userId != userInfo?.userId,
                            ).userId,
                          );
                        }
                      }}
                      underlayColor={'#f7f7f7'}>
                      <ROW row style={{ gap: 12 }} p={12} aligncenter>
                        <CommentOffIcon color={myColors.error} />
                        <TitleText size={14} color={myColors.error}>
                          {!blockedUser ? 'Block user' : 'Unblock user'}
                        </TitleText>
                      </ROW>
                    </TouchableHighlight>
                  )}
                </View>
              </ShadowedView>
            </Animatable.View>

          </>
        )}
        <ROW
          flex
          onLayout={event => {
            setScreenHeight(event.nativeEvent.layout.height);
          }}>
          <ROW row aligncenter h={60} bg={'#fff'} justifybetween>
            <ROW row aligncenter h={60} bg={'#fff'}>
              <Pressable
                style={{ marginHorizontal: 16 }}
                onPress={() => navigation.goBack()}>
                <BackSvg />
              </Pressable>
              <Pressable
                onPress={() => {
                  group && setActiveChatInfo(true);
                }}>
                <ROW flex row aligncenter style={{ gap: 8 }}>
                  {chatImage ? (
                    <FastImage
                      style={{ width: 32, height: 32, borderRadius: 100 }}
                      source={{ uri: chatImage }}
                    />
                  ) : (
                    <ProfilePlaceholder width={32} height={32} />
                  )}
                  <TitleText
                    style={{ fontFamilty: font[700] }}
                    size={15}
                    color={myColors.neutral}>
                    {chatTitle}
                  </TitleText>
                  {participantMe?.muted && (
                    <MuteIcon width={18} color={'#8F8F8F'} />
                  )}
                </ROW>
              </Pressable>
            </ROW>

            <RectButton
              onPress={() => {
                trigger('impactHeavy');
                setMoreMenu(true);
              }}
              style={{
                borderRadius: 100,
                width: 38,
                height: 38,
                marginRight: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <MoreSvg />
            </RectButton>
          </ROW>
          {/* <ROW bg={ChatsHeaderSeprator} h={1} style={{
                shadowColor: ChatsHeaderSeprator,
                shado style={{borderRadius:100,}}wOffset: {
                    width: 0,
                    height: 1,
                },
                shadowOpacity: 0.18,
                shadowRadius: 1.00,

                elevation: 1,
            }}></ROW> */}

          <ROW flex>
            <KeyboardAwareScrollView
              contentContainerStyle={{ flex: 1 }}
              scrollEnabled={false}
              keyboardShouldPersistTaps={'handled'}>
              <View style={{ flex: 1, ...styles.inboxContainer }}>

                <FlatList
                  estimatedItemSize={60}
                  /* maintainVisibleContentPosition={{
                                    autoscrollToTopThreshold: 10,
                                    minIndexForVisible: 1,
                                }} */
                  enableAutoscrollToTop={true}
                  showDefaultLoadingIndicators={true}
                  extraData={chatMessages}
                  keyboardShouldPersistTaps="handled"
                  //viewabilityConfig={flatListViewabilityConfig}
                  ref={chatlist}
                  //onScroll={handleOnScroll}
                  //onLayout={onContentSizeChanged}
                  onRefresh={() => {
                    loadData(true);
                  }}
                  refreshing={isLoading}
                  inverted={chatMessages?.length > 0}
                  /* ListEmptyComponent={() => !isLoading && <View style={{ height: '100%', width: '100%', zIndex: 9999 }}><ROW style={{ position: 'absolute', bottom: 0, right: 0, left: 0, marginBottom: 24, backgroundColor: ChatsEmptyBackground, borderRadius: (20) }} colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}><ROW aligncenter m={20} p={20}  >
                                <View style={{ transform: [{ rotateX: '180deg' }], alignItems: 'center' }}>
                                    <TitleText color={ChatsEmptyTitle} bold={2} size={(16)} style={{ lineHeight: (24) }}>{appText('chat_rules')}</TitleText>
                                    <CommentOffIcon style={{ marginVertical: (18) }} width={32} height={32} color={ChatsEmptyIcon} />
                                    <ROW >
                                        <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ lineHeight: (20) }}>{appText('chat_rule_1')}</TitleText>
                                        <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ marginVertical: (8), lineHeight: (20) }}>{appText('chat_rule_2')}</TitleText>
                                        <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ lineHeight: (20) }}>{appText('chat_rule_3')}</TitleText>
                                    </ROW>

                                </View>
                            </ROW></ROW></View>
                            } */
                  ListEmptyComponent={() =>
                    showChatAccessCard ? null : !isLoading ? (
                      <ROW>
                        <View style={{ height: 140, flex: 1, zIndex: 9999 }}>
                          <ROW
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              right: 0,
                              left: 0,
                              marginBottom: 24,
                              backgroundColor: '#fff',
                              borderRadius: 20,
                            }}
                            colors={[
                              'rgba(255,255,255,0.05)',
                              'rgba(255,255,255,0.05)',
                            ]}>
                            <ROW aligncenter m={20} p={20}>
                              <TitleText>No Message Yet</TitleText>
                            </ROW>
                          </ROW>
                        </View>
                      </ROW>
                    ) : (
                      <ActivityIndicator size={'large'} color={'#fff'} />
                    )
                  }
                  keyExtractor={(item: any) => String(item?.key)}
                  ItemSeparatorComponent={() => (
                    <View style={{ height: 10 }}></View>
                  )}
                  //automaticallyAdjustKeyboardInsets={false}
                  contentContainerStyle={{
                    //    flexGrow: 1,
                    justifyContent: 'flex-start',
                    //padding: (16),
                    paddingHorizontal: 16,
                    paddingTop: 10,
                  }}
                  ListFooterComponent={renderHeaderWrapper}
                  renderItem={props => <RenderMessage {...props} />}
                  data={chatMessages}
                  onEndReached={onEndReached}
                />

              </View>
            </KeyboardAwareScrollView>
          </ROW>
          {showMenu && (
            <>
              <Pressable
                style={{
                  backgroundColor: '#00000010',
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                }}
                onPress={() => setMenuShow(false)}></Pressable>

              <Animatable.View
                duration={300}
                animation={{
                  1: {
                    opacity: 1,
                    scale: 1,
                    flex: 1,
                    width: 64,
                  },
                  0.5: {
                    opacity: 1,
                    scale: 0.5,
                    //width: figmaScale(32)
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
                  top: menuTop,
                  left: 64,
                }}>
                <View>
                  <ROW
                    aligncenter
                    justifybetween
                    ph={16}
                    row
                    mb={8}
                    w={264}
                    h={48}
                    bg={'#fff'}
                    br={32}
                    style={styles.menuStyle}>
                    {EMOJIES?.map(x => (
                      <Pressable
                        onPress={() => {
                          setMenuShow(false);
                          toggleReactionForMessage(activeMessage._id, x.code);
                        }}>
                        <ROW
                          style={
                            activeMessage?.reactions?.find(
                              x => x.userId == userInfo?.userId,
                            )?.reactId == x.code
                              ? {
                                backgroundColor: '#e9e9e9',
                                paddingLeft: 3,
                                paddingBottom: 3,
                                borderRadius: 100,
                              }
                              : {}
                          }>
                          <Text numberOfLines={1000} style={[styles.emojiStyle]}>
                            {x.icon}
                          </Text>
                        </ROW>
                      </Pressable>
                    ))}
                  </ROW>
                </View>
                <ROW
                  w={172}
                  bg={'#fff'}
                  br={20}
                  pv={12}
                  pl={20}
                  pr={16}
                  style={styles.menuStyle}>
                  <ROW pv={8}>
                    <TouchableOpacity
                      onPress={() => {
                        setFocusInput(false);
                        setReply(true);
                        setMenuShow(false);

                        //replyMessageBtn(activeMessage._id, activeMessage.text)
                      }}>
                      <ROW row aligncenter>
                        <ReplyIcon color={'#000'} />
                        <TitleText
                          size={14}
                          style={{ marginLeft: 20, lineHeight: 20 }}
                          color={'#000'}
                          bold={4}>
                          Reply
                        </TitleText>
                      </ROW>
                    </TouchableOpacity>
                  </ROW>
                  {activeMessage?.user?._id == userInfo?.userId && (
                    <ROW pv={8}>
                      <TouchableOpacity
                        onPress={() => {
                          setFocusInput(false);
                          setEdit(true);
                          setMenuShow(false);

                          //replyMessageBtn(activeMessage._id, activeMessage.text)
                        }}>
                        <ROW row aligncenter>
                          <EditIcon color={'#000'} />
                          <TitleText
                            size={14}
                            style={{ marginLeft: 20, lineHeight: 20 }}
                            color={'#000'}
                            bold={4}>
                            Edit
                          </TitleText>
                        </ROW>
                      </TouchableOpacity>
                    </ROW>
                  )}

                  <ROW pv={8}>
                    <TouchableOpacity
                      onPress={() => {
                        Clipboard.setString(activeMessage.text);
                        /* toast.show(appText('chat_copy_msg'), {
                        type: 'success_type',
                      }); */
                        setMenuShow(false);
                      }}>
                      <ROW row aligncenter>
                        <CopyIcon color={'#000'} />
                        <TitleText
                          size={14}
                          style={{ marginLeft: 20, lineHeight: 20 }}
                          color={'#000'}
                          bold={4}>
                          Copy
                        </TitleText>
                      </ROW>
                    </TouchableOpacity>
                  </ROW>
                  <ROW pv={8}>
                    <TouchableOpacity
                      onPress={() => {
                        const messageId = (activeMessage as any)?._id;
                        setMenuShow(false);
                        if (!messageId) return;
                        SheetManager.show('comments-sheet', {
                          payload: {
                            messageId,
                            chatUser,
                            userId: userInfo?.userId,
                            isAdmin,
                            onCountChange: count =>
                              onCommentsCountChange(messageId, count),
                          },
                        });
                      }}>
                      <ROW row aligncenter>
                        <CommentsIcon width={20} height={20} />
                        <TitleText
                          size={14}
                          style={{ marginLeft: 20, lineHeight: 20 }}
                          color={'#000'}
                          bold={4}>
                          Add comment
                        </TitleText>
                      </ROW>
                    </TouchableOpacity>
                  </ROW>
                  {activeMessage?.type === 'poll' &&
                    (activeMessage?.user?._id == userInfo?.userId || isAdmin) && (
                      <ROW pv={8}>
                        <TouchableOpacity onPress={handleEndResumePoll}>
                          <ROW row aligncenter>
                            <FlagIcon color={'#000'} />
                            <TitleText
                              size={14}
                              style={{ marginLeft: 20, lineHeight: 20 }}
                              color={'#000'}
                              bold={4}>
                              {activeMessage?.poll?.endedAt
                                ? 'Resume poll'
                                : 'End poll'}
                            </TitleText>
                          </ROW>
                        </TouchableOpacity>
                      </ROW>
                    )}
                  {activeMessage?.user?._id == userInfo?.userId && (
                    <ROW pv={10}>
                      <TouchableOpacity
                        onPress={() => {
                          setShow(true);
                          Alert.alert('Delete message', 'Are you sure?', [
                            {
                              text: 'Cancel',
                              onPress: () => true,
                              style: 'cancel',
                            },
                            {
                              text: 'Confirm',
                              onPress: () => {
                                setDelete();
                              },
                            },
                          ]);
                        }}>
                        <ROW row aligncenter>
                          <TrashIcon color={'#000'} />
                          <TitleText
                            size={14}
                            style={{ marginLeft: 20, lineHeight: 20 }}
                            color={'#000'}
                            bold={4}>
                            Delete
                          </TitleText>
                        </ROW>
                      </TouchableOpacity>
                    </ROW>
                  )}
                </ROW>
              </Animatable.View>
            </>
          )}
          <KeyboardAvoidingView
            behavior={Platform.OS == 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={modalOffsetFromTop - insets.bottom}>
            {showChatAccessCard && chatAccessStatus !== 'allowed' ? (
              <ChatAccessCard
                status={chatAccessStatus}
                targetName={chatAccess?.targetName || user?.firstName || ''}
                approverName={chatAccess?.approverName}
                isChild={isChatMemberChild}
                sending={sendingChatRequest}
                onSendRequest={sendChatRequest}
              />
            ) : null}
            <Composer
              disabled={chatComposerDisabled}
              blocked={!group && blockedUser}
              blocker={!group && blockerUser}
              unblock={() => {
                setShowUnblock(true);
              }}
              startTyping={false}
              chatId={id}
              activeMessage={activeMessage}
              setFocusInput={setFocusInput}
              edit={edit}
              setEdit={setEdit}
              reply={reply}
              setReply={setReply}
              submitMessage={submitMessage}
              getUserInfo={getUserInfo}
            />
          </KeyboardAvoidingView>
        </ROW>
      </ChatBackground>
    </SafeAreaView>
  );
};
export default MessageIndex;

const styles = StyleSheet.create({
  menuStyle: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,

    elevation: 2,
  },
  inboxContainer: {
    height: '100%',
    width: '100%',
    //position: 'absolute',
    zIndex: -1,
    bottom: 0,
    left: 0,
  },
  messagesContainer: {
    backgroundColor: '#fff',
    width: '100%',
    height: Dimensions.get('window').height - 60,
    paddingTop: 0,
  },
  msgInputWrapper: {},
  emojiStyle: {
    height: 40,
    width: 40,
    fontSize: 30,
  },

  centeredView: {
    flex: 1,
    justifyContent: 'center',
  },
  inputContainer: {},
  input: {
    padding: 8,
    marginTop: 8,
    fontSize: 16,
    lineHeight: 20,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(151, 151, 151, 0.25)',
  },
  itemContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(50),
    borderBottomColor: '#EFF1F6',
    justifyContent: 'space-between',
  },
  itemTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    height: 50,
    marginTop: 0,
    marginVertical: 10,
  },
  searchInput: {
    borderColor: 'transparent',
    backgroundColor: '#F5F7FC',
  },
  modalView: {
    borderRadius: 10,
    marginBottom: 40,
    backgroundColor: '#fff',
    minHeight: normalize(500),
    padding: 16,
  },
  confirmBtn: {
    borderRadius: 10,
    alignItems: 'center',
    height: normalize(48),
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  confirmTxt: {
    fontSize: 14,
    width: '100%',
    textAlign: 'center',
    fontFamily: font[700],
    color: myColors.white,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 10,
    textAlign: 'center',
    color: myColors.neutral30,
  },
  playerImg: {
    borderRadius: 90,
    width: normalize(48),
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
});
