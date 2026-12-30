import React from 'react';

import { Dimensions, Pressable, TouchableOpacity, View } from 'react-native';

import moment from 'moment';
import FastImage from '@d11/react-native-fast-image';
import ROW from '../../../components/ROW';
import { useAppSelector } from '../../../redux/hooks';
import font from '../../../constants/font.style';
import { ChatSingleTickIcon } from '../../../assets/icons/svg/ChatSingleTickIcon';
import { ChatTickIcon } from '../../../assets/icons/svg/ChatTickIcon';
import { myColors } from '../../../constants/theme';
import TitleText from '../../../components/TitleText';
import { trigger } from 'react-native-haptic-feedback';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupReactions } from '../../../constants/reactions';

const MyBubble = ({
  item,
  index,
  getUserInfo,
  setActiveMessage,
  setMenuShow,
  setMenuTop,
  onToggleReaction,
}) => {
  const { userInfo } = useAppSelector(state => state.userReducer);
  const insets = useSafeAreaInsets();
  const read1 = item?.recipients?.find(x => x.userId != userInfo?.userId);
  const read = read1 ? (read1.readAt === 0 ? 2 : 3) : 1;

  //const [animate,setAnimate] = useState(false)
  /*  let animate = false
    useEffect(() => {

        if (item?.animated) {

            animate = true
        } else {
            animate = false
        }

    }, [item?.animated]) */
  /* useEffect(()=>{
        setAnimate(false)
    },[animate]) */
  const Content = () => {
    const reactionGroups = groupReactions(item.reactions);
    return (
      <ROW w={'100%'} style={{ maxWidth: 260 }}>
        <ROW style={{ maxWidth: 260 }}>
          <ROW row flex justifyend>
            <Pressable
              pointerEvents="box-only"
              onPress={e => {
                trigger('impactHeavy', {
                  ignoreAndroidSystemSettings: true,
                  enableVibrateFallback: true
                })
                setActiveMessage(item);

                setMenuShow(true);

                const menuHeight = 290;
                const bottomBuffer = insets.bottom + 90;
                const diff =
                  Dimensions.get('screen').height -
                  e.nativeEvent.pageY +
                  e.nativeEvent.locationY;
                if (diff < menuHeight + bottomBuffer) {
                  setMenuTop(
                    e.nativeEvent.pageY -
                    e.nativeEvent.locationY -
                    (menuHeight + bottomBuffer - diff),
                  );
                } else {
                  setMenuTop(e.nativeEvent.pageY - e.nativeEvent.locationY);
                }
              }}>
              <ROW
                justifycenter
                ph={16}
                pv={8}
                bg={myColors.primary}
                style={{
                  minHeight: 40,
                  borderRadius: 4,
                  borderBottomRightRadius: 4,
                }}>
                {item.replyTo && (
                  <ROW row pv={8}>
                    <ROW w={2} br={40} bg={'#fff'}></ROW>
                    <ROW pl={6} alingstart>
                      <ROW flex>
                        <TitleText
                          color={'#fff'}
                          style={{
                            fontSize: (12),
                            lineHeight: (18),
                            fontFamily: font[600]
                          }}>{`${getUserInfo(item.replyTo.userId).firstName ?? 'N/A'
                            }`}</TitleText>

                        <TitleText
                          numberOfLines={1}
                          style={{
                            fontSize: (12),
                            lineHeight: (18),
                            fontFamily: font[400]
                          }}
                          color={'#E5F5ED'}>
                          {item?.replyTo.body}
                        </TitleText>
                      </ROW>
                    </ROW>
                  </ROW>
                )}
                {item?.attachments?.length > 0 && (
                  <ROW mb={item?.text ? 6 : 0}>
                    {item.attachments.map((a, i) => (
                      <FastImage
                        key={a?.path ?? i}
                        source={{ uri: a?.link }}
                        style={{
                          width: 220,
                          height: 180,
                          borderRadius: 8,
                          marginBottom: 4,
                        }}
                        resizeMode={FastImage.resizeMode.cover}
                      />
                    ))}
                  </ROW>
                )}
                {!!item?.text && (
                  <TitleText
                    numberOfLines={1000}
                    style={{
                      fontSize: (15),
                      lineHeight: (22),
                      fontFamily: font[400]
                    }}
                    color={'#fff'}>
                    {item?.text}
                  </TitleText>
                )}

                <ROW alingend rowr mt={-3}>
                  {read == 1 && <ROW h={16} w={21}></ROW>}
                  {read == 2 && (
                    <ROW ml={2} w={19}>
                      <ChatSingleTickIcon color={'#fff'} size={16} />
                    </ROW>
                  )}
                  {read == 3 && (
                    <ROW ml={5} w={16}>
                      <ChatTickIcon color={'#fff'} size={16} />
                    </ROW>
                  )}
                  <ROW row aligncenter justifyend>
                    <TitleText
                      style={{
                        fontSize: (10),
                        lineHeight: (12),
                        fontFamily: font[400]
                      }}
                      color={'#fff'}>
                      {moment(item?.sentAt).format('hh:mm A')}
                    </TitleText>
                  </ROW>
                </ROW>
              </ROW>
            </Pressable>
          </ROW>
          <ROW row justifyend aligncenter style={{ top: -5 }}>
            {reactionGroups.length > 0 && (
              <ROW row h={32} aligncenter style={{ gap: 4 }}>
                {reactionGroups.map(g => (
                  <TouchableOpacity
                    key={String(g.reactId)}
                    onPress={() => onToggleReaction?.(item._id, g.reactId)}>
                    <ROW
                      row
                      aligncenter
                      justifycenter
                      h={32}
                      ph={10}
                      bg={'#fff'}
                      br={16}
                      style={{
                        borderWidth: 1,
                        borderColor: myColors.neutral90,
                      }}>
                      <TitleText style={{ fontSize: 16 }}>{g.icon}</TitleText>
                      {g.count > 1 && (
                        <TitleText
                          style={{
                            fontSize: 13,
                            color: '#5E5D66',
                            marginLeft: 3,
                          }}>
                          {g.count}
                        </TitleText>
                      )}
                    </ROW>
                  </TouchableOpacity>
                ))}
              </ROW>
            )}
          </ROW>
        </ROW>
      </ROW>
    );
  };
  if (index == 0) {
    return (
      <>
        <View
        //style={{ alignItems: 'flex-end' }}
        //entering={item?.animated ? SlideInDown.duration(300) : null}
        //entering={animate ? SlideInDown.duration(400) : null}
        //layout={Layout}
        //exiting={props.item.animated ? BounceOutRight : null}
        >
          {Content()}
        </View>
      </>
    );
  } else {
    return (
      <>
        <View
        //style={{ alignItems: 'flex-end' }}
        //entering={item?.animated ? SlideInDown.duration(400) : null}
        //entering={animate ? SlideInDown.duration(400) : null}
        //layout={Layout}
        //exiting={props.item.animated ? BounceOutRight : null}
        >
          {Content()}
        </View>
      </>
    );
  }
};
export default React.memo(MyBubble);
