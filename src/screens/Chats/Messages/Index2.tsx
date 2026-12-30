import React, { useCallback, useEffect, useRef, useState } from 'react'
import ROW from '../../../../components/shared/ROW'
import { Dimensions, FlatList, Image, Keyboard, KeyboardAvoidingView, LayoutAnimation, Pressable, StyleSheet, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native'
import figmaScale from '../../../../utils/figmaScale'
import TitleText from '../../../../components/shared/TitleText'
import useThemeColors from '../../../../context/theme/useTheme'
import { ChatSingleTickIcon, ChatTickIcon, ChevronLeft } from '../../../../components/shared/Icons'
import { Bubble, Composer, Day, GiftedChat, Send } from 'react-native-gifted-chat'
import userStore from '../../../../store/user.store'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createMessage, deleteMessage, getChatMessages, reactMessage, replyMessage, startTypingChat, stopTypingChat } from '../../../../services/Api/Chat'
import moment from 'moment'
import LinearGradient from 'react-native-linear-gradient'
import SendIcon from '../../../../components/shared/svgs/SendIcon'
import { TextInput } from 'react-native-paper'
import { Circle, Defs, Mask, Rect, Svg } from 'react-native-svg'
import TrashIcon from '../../../../components/shared/svgs/TrashIcon'
import { Text } from 'react-native'
import * as Animatable from 'react-native-animatable';
import Spinner from 'react-native-spinkit'
import CopyIcon from '../../../../components/shared/svgs/CopyIcon'
import ReplyIcon from '../../../../components/shared/svgs/ReplyIcon'
import { Clipboard } from 'react-native'
import { Alert } from 'react-native'
import { SheetManager } from 'react-native-actions-sheet'
import MoreIcon from '../../../../components/shared/svgs/MoreIcon'
import CommentOffIcon from '../../../../components/shared/svgs/CommentOffIcon'
import CloseIcon from '../../../../components/shared/svgs/CloseIcon'
import { deleteReact } from '../../../../services/Api/Chat'
import { Platform } from 'react-native'
import { observer } from 'mobx-react-lite'
import Animated, { BounceInLeft, BounceOutRight, SlideInDown, SlideInLeft, SlideInRight, SlideInUp, enableLayoutAnimations } from 'react-native-reanimated'
import { UIManager } from 'react-native'
import { useCallbackOne, useMemoOne } from 'use-memo-one';
import { SafeAreaView } from 'react-native-safe-area-context'
import FastImage from '@d11/react-native-fast-image'
const MessageIndex = ({ route, navigation }) => {
    const { id, user, group, groupImage, isOnlineStatus } = route.params
    const queryClient = useQueryClient()
    const {
        ChatsMessageMyBubbleBackground,
        ChatsMessageUserBubbleBackground,
        ChatsMessageUserBubbleText,
        ChatsMessageMyBubbleText,
        ChatsMessageDateText,

        ChatsMessageUserReplyTitle,
        ChatsMessageUserReplyText,
        ChatsMessageUserReplyLine,
        ChatsMessageMyReplyTitle,
        ChatsMessageMyReplyText,
        ChatsMessageMyReplyLine,
        ChatsComposerSeprator,

        ChatsEmptyBackground,
        ChatsEmptyTitle,
        ChatsEmptyIcon,
        ChatsEmptyRules,

        CommentSendIcon,
        CommunityBackground,
        CommentSendBackground,
        CommentSendText,
        ChatsHeaderSeprator,
        PostSeprator,
        PostMoreIcon,
        ChatsMessageSystemMessageText,
        ChatsMessageMenuBackground,
        ChatsMessageMenuText,
        ChatsUserName, ChatsMessageLastOnline, SearchTitleColor } = useThemeColors()


    if (Platform.OS === 'android') {
        if (UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
    }
    enableLayoutAnimations(true);

    const inputRef = useRef();
    useEffect(() => {


        return () => {

            stopTypingChatApi({ id: id })
            userStore.setActiveChat('')
            queryClient.invalidateQueries(['chats'])
        };
    }, []);

    const [page, setPage] = useState(0);
    const [menuTop, setMenuTop] = useState(0);
    const [activeMessage, setActiveMessage] = useState();
    const [reply, setReply] = useState(false);
    const [started, setStarted] = useState(false)
    const [showMenu, setMenuShow] = useState(false);
    const [focusInput, setFocusInput] = useState(false);
    const [messageInput, setMessageInput] = React.useState("");
    const { mutateAsync: deleteMessageFn } = useMutation((data) => deleteMessage(data))
    const { isLoading: isLoadingRM, mutateAsync: reactMessageFn } = useMutation((data) => reactMessage(data),)
    const { isLoading: isLoadingRRM, mutateAsync: removeReactMessageFn } = useMutation((data) => deleteReact(data),)
    const { isLoading: isLoadingNew, mutateAsync } = useMutation((text) => createMessage({ chatId: id, body: text }), {
        onSettled(res) {
            const snapshotOfPreviousTweets = queryClient.getQueryData(['chats', id])

            return {
                snapshotOfPreviousTweets
            }
        },
        onError: (error, { snapshotOfPreviousTweets }) => {

            queryClient.setQueryData(['chats', id], snapshotOfPreviousTweets)

        },
        onSuccess(res) {
            queryClient.invalidateQueries(['chats', id])

            //userStore.setChatInput("")
        }
    })

    const { isLoading: isLoadingReply, mutateAsync: replyMessageFn } = useMutation(({ text, replyTo }) => replyMessage({ chatId: id, body: text, replyTo }), {
        onSettled(res) {
            const snapshotOfPreviousTweets = queryClient.getQueryData(['chats', id])

            return {
                snapshotOfPreviousTweets
            }
        },
        onError: (error, { snapshotOfPreviousTweets }) => {

            queryClient.setQueryData(['chats', id], snapshotOfPreviousTweets)

        },
        onSuccess(res) {
            queryClient.invalidateQueries(['chats', id])

            //userStore.setChatInput("")
        }
    })
    const { isLoading, data: List, error, isFetching,
        isPreviousData, } = useQuery(['chats', id, page], ({ signal }) => getChatMessages(id, page, 25, signal), {
            onSuccess: (data) => {
                userStore.setActiveChat(id)


                if (page === 0) {



                    userStore.setListChat({ ...userStore.listChat, [id]: data?.data?.data })

                }
                else {
                    userStore.setListChat({ ...userStore.listChat, [id]: [...userStore.listChat[id], ...data?.data?.data] })
                }
                if (page === 0) {

                    //userStore.setChatItem([])

                    userStore.setChatUser(id, data?.data?.config?.userInfo);

                }

            },
            keepPreviousData: true,
            //enabled: false
        })

    useEffect(() => {




        let data = queryClient.getQueriesData(['chats', id, 0])

        data.map((x, i) => {
            if (i == 0) {
                userStore.setChatUser(id, x[1]?.data?.config?.userInfo);
                userStore.setListChat({ ...userStore.listChat, [id]: x[1]?.data?.data })
            }
            else {
                userStore.setListChat({ ...userStore.listChat, [id]: [...userStore.listChat[id], ...x[1]?.data?.data] })
            }

        })

    }, [])

    useEffect(() => {
        if (!userStore.network) {

            if (page == 0) {

                //userStore.setListChat({ ...userStore.listChat, [id]: List?.data?.data })
                userStore.setChatItem([])
                userStore.setActiveChat(id)
                userStore.setChatUser(id, List?.data?.config?.userInfo);
            }
            /* else {
                userStore.setListChat({ ...userStore.listChat, [id]: [...userStore.listChat[id], ...List?.data?.data] })
            } */
        }
    }, [List])

    const { mutateAsync: startTypingChatApi } = useMutation((data) => startTypingChat(data), {
        onSuccess: (data) => {

            //loadData()
        }
    })
    const { mutateAsync: stopTypingChatApi } = useMutation((data) => stopTypingChat(data), {
        onSuccess: (data) => {

            //loadData()
        }
    })

    const [mt, setMt] = useState();

    const setStartTyping = () => {
        setStarted(true)
        startTypingChatApi({ id: id })
    }

    const setStopTyping = () => {
        setStarted(false)
        clearTimeout(mt)
        stopTypingChatApi({ id: id })
    }

    const submitMessage = (text) => {

        queryClient.cancelQueries(['chats', id])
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


        //let te = messageInput
        let te = text
        if (reply) {
            let rid = activeMessage._id
            let rtext = activeMessage.text
            let newTodo = {
                "_id": Math.random() + Date.now() + "2",
                "chatId": id,
                "body": te,
                "sentAt": new Date().getTime(),
                "sender": userStore.user?.userId,
                "replyTo": { "messageId": rid, "body": rtext },
                "animated": true,
                "recipients": [],
                "reactions": [],
                "__v": 0

            };
            userStore?.listChat[id]?.unshift(newTodo)
            replyMessageFn({ text: te, replyTo: { "messageId": rid, "body": rtext } })

            setReply(false)
        }
        else {
            let newTodo = {
                "_id": Math.random() + Date.now() + "2",
                "chatId": id,
                "body": te,
                "sentAt": new Date().getTime(),
                "sender": userStore.user?.userId,
                "recipients": [],
                "reactions": [],
                "animated": true,
                "__v": 0

            };

            userStore?.listChat[id]?.unshift(newTodo)

            /* LayoutAnimation.configureNext({
                duration: 500,
                create: {
                    type: LayoutAnimation.Types.linear,
                    property: LayoutAnimation.Properties.scaleXY,
                    springDamping:0.7

                }
            }) */

            mutateAsync(te)

        }











        //setLoading(false)
        setMessageInput('')

    }

    const replyMessageBtn = (rid, rtext) => {


        queryClient.cancelQueries(['chats', id])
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


        let te = messageInput
        let newTodo = {
            "_id": Math.random() + Date.now() + "2",
            "chatId": id,
            "body": te,
            "sentAt": new Date().getTime(),
            "sender": userStore.user?.userId,
            "replyTo": { "messageId": rid, "body": rtext },
            "recipients": [],
            "reactions": [],
            "__v": 0

        };


        userStore?.listChat[id]?.unshift(newTodo)
        replyMessageFn({ text: te, replyTo: { "messageId": rid, "body": rtext } })

        //setLoading(false)
        setMessageInput('')

    }

    const getUserInfo = useCallback((id) => {

        return List?.data?.config?.userInfo?.find(x => x.id === id) ?? {
            email: "deleted@gmail.com",
            firstName: "Deleted",
            id: 0,
            //lastName: "User",
            profileImage: 'https://www.gravatar.com/avatar/?d=mp&s=250'
        };
    }, [List])


    const lastOnline = group ? '' : isOnlineStatus != null ? moment(isOnlineStatus.activityStarted).fromNow() : 'Long time ago'
    const MyBubble = useCallbackOne((props) => {

        const read1 = props.currentMessage.recipients.find(x => x.userId != userStore.user?.userId);
        const read = read1 ? (read1.readAt === 0 ? 2 : 3) : 1

        return (
            <>
                <Animated.View

                    entering={props.currentMessage.animated ? SlideInDown : null}
                //exiting={props.currentMessage.animated ? BounceOutRight : null}
                >
                    <ROW style={{ maxWidth: (260) }}>

                        <ROW style={{ maxWidth: (260) }}>




                            <ROW row flex justifyend>
                                <Pressable pointerEvents='box-only' onPress={(e) => {

                                    setActiveMessage(props?.currentMessage)
                                    setMenuShow(true)


                                    const diff = Dimensions.get('screen').height - e.nativeEvent.pageY - e.nativeEvent.locationY;
                                    if (diff < 290) {
                                        setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY - (290 - diff))
                                    }
                                    else {
                                        setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY)
                                    }


                                }}>
                                    <ROW justifycenter ph={16} pv={8} bg={ChatsMessageMyBubbleBackground} style={{ minHeight: (40), borderRadius: (12), borderBottomRightRadius: (4) }}>
                                        {props.currentMessage.replyTo &&

                                            <ROW row pv={8}>
                                                <ROW w={2} br={40} bg={ChatsMessageMyReplyLine}></ROW>
                                                <ROW pl={6} alingstart>


                                                    <ROW flex>

                                                        <TitleText bold={2} color={ChatsMessageMyReplyTitle} size={(12)} style={{ lineHeight: (18) }}>{`${getUserInfo(props.currentMessage.user._id).firstName ?? 'N/A'}`}</TitleText>


                                                        <TitleText numberOfLines={1} bold={4} size={(12)} style={{ lineHeight: (18) }} color={ChatsMessageMyReplyText}>
                                                            {props?.currentMessage?.replyTo.body}
                                                        </TitleText>

                                                    </ROW>



                                                </ROW>
                                            </ROW>

                                        }
                                        <TitleText numberOfLines={1000} bold={4} size={(15)} style={{ lineHeight: (22) }} color={ChatsMessageMyBubbleText}>
                                            {props?.currentMessage?.text}
                                        </TitleText>

                                        <ROW alingend rowr mt={-3}>
                                            {read == 1 && <ROW h={15}></ROW>}
                                            {read == 2 && <ROW ml={2}><ChatSingleTickIcon color={'#fff'} size={(16)} /></ROW>}
                                            {read == 3 && <ROW ml={5}><ChatTickIcon color={'#fff'} size={(16)} /></ROW>}
                                            <ROW row aligncenter justifyend><TitleText bold={4} size={(10)} style={{ lineHeight: (12) }} color={ChatsMessageMyBubbleText}>{moment(props.currentMessage?.createdAt).format('hh:mm A')}</TitleText></ROW>
                                        </ROW>
                                    </ROW>
                                </Pressable>
                            </ROW>
                            <ROW row justifyend style={{ top: -5 }}>
                                {props.currentMessage.reactions?.length > 0 &&
                                    <ROW row h={34} aligncenter>
                                        {props.currentMessage.reactions?.map(x => {


                                            return <ROW w={34} h={34} bg={CommunityBackground} pl={4} pt={3} br={100} ><Text style={{ color: '#000', fontSize: (20) }}>{emojies?.find(e => e.code == x.reactId)?.icon}</Text></ROW>
                                        })}
                                    </ROW>
                                }

                            </ROW>

                        </ROW>
                    </ROW>
                </Animated.View>
            </>
        )
    }, [userStore?.listChat[id]])
    const UserBubble = useCallbackOne((props) => {

        return (
            <Animated.View

                entering={props.currentMessage.animated ? SlideInDown : null}
            //exiting={props.currentMessage.animated ? BounceOutRight : null}
            >
                <ROW style={{ maxWidth: (230) }} >

                    <ROW row flex >
                        <Pressable pointerEvents='box-only' onPress={(e) => {
                            setActiveMessage(props.currentMessage)
                            setMenuShow(true)

                            const diff = Dimensions.get('screen').height - e.nativeEvent.pageY - e.nativeEvent.locationY;
                            if (diff < 290) {
                                setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY - (290 - diff))
                            }
                            else {
                                setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY)
                            }
                        }}>

                            <ROW justifycenter ph={16} pv={8} bg={ChatsMessageUserBubbleBackground} style={{ minHeight: (40), borderRadius: (12), borderBottomLeftRadius: (4) }}>
                                {props.currentMessage.replyTo &&
                                    <ROW row pv={8}>
                                        <ROW w={2} br={40} bg={ChatsMessageUserReplyLine}></ROW>
                                        <ROW pl={6} alignstart>


                                            <ROW flex>

                                                <TitleText bold={2} color={ChatsMessageUserReplyTitle} size={(12)} style={{ lineHeight: (18) }}>{`${getUserInfo(props.currentMessage.user._id).firstName ?? 'N/A'}`}</TitleText>


                                                <TitleText numberOfLines={1} bold={4} size={(12)} style={{ lineHeight: (18) }} color={ChatsMessageUserReplyText}>
                                                    {props?.currentMessage?.replyTo.body}
                                                </TitleText>

                                            </ROW>



                                        </ROW>
                                    </ROW>

                                }
                                <TitleText numberOfLines={1000} bold={4} size={(15)} style={{ lineHeight: (22) }} color={ChatsMessageUserBubbleText}>
                                    {props.currentMessage.text}
                                </TitleText>

                                <ROW row alignstart style={{ position: 'relative' }}><TitleText bold={4} size={(10)} style={{ lineHeight: (12) }} color={ChatsMessageDateText}>{moment(props.currentMessage?.createdAt).format('hh:mm A')}</TitleText></ROW>

                            </ROW>


                        </Pressable>
                    </ROW>

                    <ROW justifybetween style={{ top: -5 }}>
                        {props.currentMessage.reactions?.length > 0 &&
                            <ROW row h={34} aligncenter>
                                {props.currentMessage.reactions?.map(x => {


                                    return <ROW w={34} h={34} bg={CommunityBackground} pl={4} pt={3} br={100} ><Text style={{ color: '#000', fontSize: (20) }}>{emojies?.find(e => e.code == x.reactId)?.icon}</Text></ROW>
                                })}
                            </ROW>
                        }

                    </ROW>
                </ROW>
            </Animated.View>
        )
    }, [userStore?.listChat[id]])

    const emojies = [
        { id: 1, code: 11, icon: '😍' },
        { id: 2, code: 12, icon: '👍' },
        { id: 3, code: 13, icon: '😂' },
        { id: 4, code: 14, icon: '😔' },
        { id: 5, code: 15, icon: '😡' },
        { id: 6, code: 16, icon: '❤️' },
    ];

    const setDelete = useCallback(async () => {
        setMenuShow(false)
        const id = activeMessage._id;
        const cid = userStore.activeChat
        const payload = {
            chatId: cid,
            id: id
        }
        userStore.setListChat({ ...userStore.listChat, [cid]: userStore?.listChat[cid]?.filter(x => x._id != id) })
        deleteMessageFn(payload)
        toast.show('Message Deleted', {
            type: 'success_type'
        })


    }, [])

    const reactMessageBtn = (code) => {
        setMenuShow(false)

        let chat = userStore?.listChat[id];
        let messageI = chat?.findIndex(x => x._id == activeMessage._id)
        let message = chat?.find(x => x._id == activeMessage._id)
        let reactions = message.reactions;
        reactions = reactions?.filter(x => x.userId != userStore.user?.userId)
        reactions.push({
            reactId: code,
            userId: userStore.user?.userId
        })
        message.reactions = reactions
        chat[messageI] = message
        userStore.listChat[id] = chat
        reactMessageFn({ chatId: id, id: activeMessage._id, code }).then(res => {
            queryClient.invalidateQueries(['chats'])

        })

    }
    const removeReactMessageBtn = () => {
        setMenuShow(false)

        let chat = userStore?.listChat[id];
        let messageI = chat?.findIndex(x => x._id == activeMessage._id)
        let message = chat?.find(x => x._id == activeMessage._id)
        let reactions = message.reactions;
        reactions = reactions.filter(x => x.userId != userStore.user?.userId)
        message.reactions = reactions
        chat[messageI] = message
        userStore.listChat[id] = chat

        removeReactMessageFn({ id: activeMessage._id }).then(res => {
            queryClient.invalidateQueries(['chats'])

        })

    }




    return (
        <>

            <ROW row aligncenter h={60} bg={CommunityBackground}>
                <Pressable style={{ marginHorizontal: (16) }} onPress={() => navigation.goBack()}>
                    <ChevronLeft width={28} height={28} color={SearchTitleColor} />
                </Pressable>
                {group ?
                    <View  >
                        <ROW br={200} style={{ overflow: 'hidden' }} row wrap justifycenter w={(40)}>
                            {
                                groupImage?.map(x => {
                                    return (<FastImage key={x} style={{ width: '50%', height: (20) }}
                                        source={{ uri: x }} />)
                                }
                                )
                            }
                        </ROW>
                    </View>
                    :
                    <ROW >
                        <Pressable onPress={() => {
                            user.id == userStore.user?.userId ?
                                navigation.navigate('ProfileUser', {
                                    data: userStore.user,
                                    user: userStore.user
                                })
                                :
                                navigation.navigate('ProfileUser', {
                                    data: user,
                                    user: user
                                })
                        }}>
                            <FastImage style={{
                                width: figmaScale(40),
                                height: (40),
                                borderRadius: 100,
                            }}
                                source={{ uri: user?.profileImage }} />
                        </Pressable>
                    </ROW>
                }
                <ROW ml={(10)} flex>
                    <ROW row>
                        <ROW flex>
                            <TitleText style={{ lineHeight: (24) }} bold={2} size={(16)} color={ChatsUserName}>{group ? 'Group ' + user?.firstName ?? 'N/A' : user?.firstName ?? 'N/A'}</TitleText>

                            {group ?
                                <ROW>
                                    {userStore?.isTyping[id] != undefined && userStore?.isTyping[id]?.filter(x => x.isTyping == true).length > 0 ?
                                        <>
                                            {userStore?.isTyping[id]?.filter(x => x.isTyping == true).length >= 3 ?
                                                <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>
                                                    {userStore?.isTyping[id]?.filter(x => x.isTyping == true).length} user is typing
                                                </TitleText>
                                                :
                                                <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>

                                                    {userStore?.isTyping[id]?.map((x, ind) => {
                                                        let o = x.isTyping == true && userStore.chatUser[id]?.find(y => y.id == x.user)?.firstName;
                                                        if (userStore?.isTyping[id]?.filter(x => x.isTyping == true).length > 1) {
                                                            if (ind != userStore?.isTyping[id]?.filter(x => x.isTyping == true).length - 1) {
                                                                o += ", "
                                                            }
                                                        }
                                                        return o


                                                    }
                                                    )} is typing</TitleText>
                                            }
                                        </>
                                        :
                                        <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>{lastOnline}</TitleText>
                                    }
                                </ROW>
                                :
                                <>
                                    {userStore?.isTyping[id] != undefined && userStore?.isTyping[id]?.filter(x => x.isTyping == true).length > 0 ?
                                        userStore?.isTyping[id]?.map(x => {
                                            if (x.isTyping == true) {
                                                return <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>is typing</TitleText>
                                            }
                                            else {
                                                return <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>{lastOnline}</TitleText>
                                            }
                                        }
                                        )
                                        :
                                        <TitleText style={{ lineHeight: (16) }} size={(12)} color={ChatsMessageLastOnline} bold={4}>{lastOnline}</TitleText>
                                    }
                                </>
                            }

                        </ROW>

                    </ROW>


                </ROW>

                <Pressable style={{ marginRight: 16 }} onPress={() => {
                    SheetManager.show('chat-menu-sheet', {
                        payload: {
                            user: user,

                        },
                    })
                }}><MoreIcon color={PostMoreIcon} /></Pressable>
            </ROW>
            <ROW bg={ChatsHeaderSeprator} h={1} style={{
                shadowColor: ChatsHeaderSeprator,
                shadowOffset: {
                    width: 0,
                    height: 1,
                },
                shadowOpacity: 0.18,
                shadowRadius: 1.00,

                elevation: 1,
            }}></ROW>

            <ROW flex bg={CommunityBackground}>

                <GiftedChat
                    alignTop
                    renderChatEmpty={() => !isLoading && <LinearGradient style={{ marginBottom: 24, backgroundColor: ChatsEmptyBackground, borderRadius: (20) }} colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}><ROW aligncenter m={20} p={20}  >
                        <View style={{ transform: [{ rotateX: '180deg' }], alignItems: 'center' }}>
                            <TitleText color={ChatsEmptyTitle} bold={2} size={(16)} style={{ lineHeight: (24) }}>Chat Rules</TitleText>
                            <CommentOffIcon style={{ marginVertical: (18) }} width={32} height={32} color={ChatsEmptyIcon} />
                            <ROW >
                                <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ lineHeight: (20) }}>No harassment or sexual content.</TitleText>
                                <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ marginVertical: (8), lineHeight: (20) }}>No hate speech and disrespect.</TitleText>
                                <TitleText color={ChatsEmptyRules} bold={4} size={(14)} style={{ lineHeight: (20) }}>No advertising or self-promotion.</TitleText>
                            </ROW>

                        </View>
                    </ROW></LinearGradient>
                    }
                    renderLoading={() => <ROW bg={CommunityBackground} h={(120)} aligncenter>
                        <Spinner
                            isVisible={true}

                            type="Bounce"
                            color={'#0ea960'}
                        />
                    </ROW>}
                    onLoadEarlier={() => {
                        if (List?.data?.data?.length > 9)
                            setPage(p => p + 1)
                    }}
                    loadEarlier={(List?.data?.data?.length > 9) ? true : false}
                    isLoadingEarlier={false}
                    scrollToBottom
                    renderLoadEarlier={() => <>
                        <ROW bg={CommunityBackground} aligncenter>
                            <Spinner
                                isVisible={true}

                                type="Bounce"
                                color={'#0ea960'}
                            />
                        </ROW>
                    </>}
                    infiniteScroll
                    listViewProps={{ showsVerticalScrollIndicator: false, /* contentContainerStyle: { paddingTop: focusInput ? (reply ? (Platform.OS == "ios" ? 16 : 32) : (Platform.OS == "ios" ? 8 : 42)) : (reply ? (Platform.OS == "ios" ? 46 : 32) : 38) } */ }}

                    messagesContainerStyle={{ backgroundColor: CommunityBackground, paddingRight: (16), paddingLeft: (12) }}
                    messages={userStore?.listChat[id]?.map(x => {

                        return ({
                            _id: x._id,
                            text: x.body,
                            createdAt: x.sentAt,
                            reactions: x.reactions,
                            recipients: x.recipients,
                            replyTo: x?.replyTo,
                            animated: x?.animated,
                            user: {
                                _id: x.sender,
                                name: user.firstName,
                                avatar: user.profileImage,
                            },
                        })
                    })

                    }
                    renderDay={(props) => {
                        return <Day textStyle={{ color: ChatsMessageSystemMessageText, fontFamily: 'Poppins-Regular', fontSize: (12), lineHeight: (16) }} {...props} />
                    }}
                    dateFormat='MMM D'
                    renderBubble={(props) => {


                        if (props.currentMessage?.user?._id == userStore.user?.userId) {
                            return <MyBubble {...props} />
                        }
                        else {
                            return <UserBubble {...props} />
                        }

                    }}
                    renderAvatarOnTop
                    showAvatarForEveryMessage={false}
                    //onSend={messages => onSend(messages)}
                    user={{
                        _id: userStore.user?.userId,
                    }}
                    /*  renderSend={(props) => <Send figmaScale={figmaScale} theme={useThemeColors}  {...props} >
                         <SendIcon color={CommentSendIcon} />
                     </Send>} */


                    //isKeyboardInternallyHandled
                    minInputToolbarHeight={reply ? (96) : (64)}
                    placeholder='Message'


                    minComposerHeight={reply ? 64 : 64}
                    //disableComposer={true}
                    /* renderInputToolbar={() => {
                    return <KeyboardAvoidingView
                        behavior={"height"}
 
                        style={{ flex: 1 }}>
                        {reply &&
                            <LinearGradient style={{ backgroundColor: CommunityBackground }} colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']} >
                                <ROW row aligncenter pr={16}>
                                    <ROW flex ph={16} pv={8}>
                                        <TitleText bold={2} color={'#007A4D'} size={(14)} style={{ lineHeight: (20) }}>{`${getUserInfo(activeMessage.user._id).firstName ?? 'N/A'}`}</TitleText>
                                        <TitleText bold={4} color={SearchTitleColor} size={(13)} style={{ lineHeight: (20) }} numberOfLines={1}>{activeMessage.text}</TitleText>
                                    </ROW>
                                    <Pressable onPress={() => {
                                        setReply(false)
                                    }}>
                                        <CloseIcon color={SearchTitleColor} />
                                    </Pressable>
                                </ROW>
                                <ROW h={1} w={'100%'} bg={ChatsComposerSeprator}></ROW>
                            </LinearGradient>
                        }
 
                        <LinearGradient style={{ backgroundColor: CommunityBackground, paddingHorizontal: 16, paddingVertical: 8 }} colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']} >
 
                            <LinearGradient style={{ backgroundColor: CommentSendBackground, borderRadius: 12, minHeight: 48, maxHeight: 300 }} colors={['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.11)']} >
 
                                <ROW row aligncenter pr={8}>
                                    <ROW flex>
                                        <TextInput onBlur={() => {
                                            setStopTyping()
                                            setFocusInput(false)
                                        }}
                                            onEndEditing={() => setStopTyping()}
                                            onSubmitEditing={() => setStopTyping()}
                                            onFocus={() => setFocusInput(true)}
                                            numberOfLines={1} mode='outlined' outlineStyle={{ borderColor: 'transparent' }} multiline value={messageInput} onChangeText={(e) => {
                                                setMessageInput(e)
                                                if (!started) {
                                                    setStartTyping()
                                                }
                                                clearTimeout(mt)
                                                setMt(setTimeout(() => {
                                                    setStopTyping()
                                                }, 5000));
 
                                            }} style={{ backgroundColor: 'transparent', color: CommentSendText, fontSize: (16), lineHeight: Platform.OS == "ios" ? (14) : (24), maxHeight: (144), minHeight: (48) }} placeholderTextColor={CommentSendText} backgroundColor={'transparent'} placeholder='Message' />
                                    </ROW>
                                    {messageInput != '' &&
                                        <Pressable onPress={() => submitMessage()}>
                                            <SendIcon color={CommentSendIcon} />
                                        </Pressable>
                                    }
 
                                </ROW>
 
                            </LinearGradient>
 
                        </LinearGradient>
                    </KeyboardAvoidingView>
                }} */
                    renderComposer={(props) => <Composer
                        {...props}
                        reply={reply}
                        theme={useThemeColors}
                        ROW={ROW}
                        onSend={submitMessage}
                        figmaScale={figmaScale}
                        TitleText={TitleText}
                        CloseIcon={CloseIcon}
                        getUserInfo={getUserInfo}
                        activeMessage={activeMessage}
                        setReply={setReply}
                        sendIcon={<SendIcon color={CommentSendIcon} />}
                        setFocusInput={setFocusInput}
                        ref={inputRef}
                    />}
                    onSend={(e) => {
                        submitMessage(e[0].text)

                    }}
                />





            </ROW >
            {showMenu &&
                <>

                    <Pressable style={{ backgroundColor: '#00000010', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={() => setMenuShow(false)}>

                    </Pressable>


                    <Animatable.View duration={300} animation={{
                        1: {
                            opacity: 1,
                            scale: 1,
                            flex: 1,
                            width: figmaScale(64)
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
                            width: 0
                        },
                    }} style={{ zIndex: 999, position: 'absolute', top: menuTop, left: (64) }}>
                        <View>
                            <ROW aligncenter justifybetween ph={16} row mb={8} w={264} h={48} bg={ChatsMessageMenuBackground} br={32} style={styles.menuStyle}>
                                {emojies?.map(x => <Pressable onPress={() => activeMessage?.reactions?.find(x => x.userId == userStore.user?.userId)?.reactId == x.code ? removeReactMessageBtn() : reactMessageBtn(x.code)}><ROW style={activeMessage?.reactions?.find(x => x.userId == userStore.user?.userId)?.reactId == x.code ? { backgroundColor: '#e9e9e9', paddingLeft: 3, paddingBottom: 3, borderRadius: 100 } : {}}><Text numberOfLines={1000} style={[styles.emojiStyle]}>{x.icon}</Text></ROW></Pressable>)}
                            </ROW>
                        </View>
                        <ROW w={160} bg={ChatsMessageMenuBackground} br={20} pv={16} pl={25} pr={16} style={styles.menuStyle}>

                            <ROW pv={10}>
                                <TouchableOpacity onPress={() => {

                                    setFocusInput(false)
                                    setReply(true)
                                    setMenuShow(false)




                                    //replyMessageBtn(activeMessage._id, activeMessage.text)
                                }}>
                                    <ROW row aligncenter >
                                        <ReplyIcon color={ChatsMessageMenuText} />
                                        <TitleText size={(16)} style={{ marginLeft: (20), lineHeight: (24) }} color={ChatsMessageMenuText} bold={4} >Reply</TitleText>
                                    </ROW>
                                </TouchableOpacity>


                            </ROW>

                            <ROW pv={10}>

                                <TouchableOpacity onPress={() => {


                                    Clipboard.setString(activeMessage.text)
                                    toast.show('Text copied to the clipboard.')
                                    setMenuShow(false)

                                }}>
                                    <ROW row aligncenter >
                                        <CopyIcon color={ChatsMessageMenuText} />
                                        <TitleText size={(16)} style={{ marginLeft: (20), lineHeight: (24) }} color={ChatsMessageMenuText} bold={4} >Copy</TitleText>
                                    </ROW>
                                </TouchableOpacity>

                            </ROW>
                            {activeMessage?.user?._id == userStore.user?.userId &&
                                <ROW pv={10}>

                                    <TouchableOpacity onPress={() => {
                                        Alert.alert(`Delete message`, `This action cannot be undone.`, [
                                            {
                                                text: 'Cancel',
                                                onPress: () => true,
                                                style: 'cancel'
                                            },
                                            {
                                                text: 'Delete',
                                                onPress: () => {
                                                    setDelete()
                                                },

                                            }
                                        ])

                                    }}>
                                        <ROW row aligncenter >
                                            <TrashIcon color={ChatsMessageMenuText} />
                                            <TitleText size={(16)} style={{ marginLeft: (20), lineHeight: (24) }} color={ChatsMessageMenuText} bold={4} >Delete</TitleText>
                                        </ROW>
                                    </TouchableOpacity>

                                </ROW>
                            }
                        </ROW>
                    </Animatable.View>


                </>
            }
        </>
    )
}
export default observer(MessageIndex)

const styles = StyleSheet.create({
    menuStyle: {
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 1,
        },
        shadowOpacity: 0.20,
        shadowRadius: 1.41,

        elevation: 2,
    },
    emojiStyle: {
        height: 40,
        width: 40,
        fontSize: 30
    }
})