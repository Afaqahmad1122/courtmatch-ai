import React from 'react';
import Animated from 'react-native-reanimated';

import { Dimensions, Pressable, TouchableOpacity, View } from 'react-native';

import moment from 'moment';
import FastImage from '@d11/react-native-fast-image';
import ROW from '../../../components/ROW';
import TitleText from '../../../components/TitleText';
import { myColors } from '../../../constants/theme';
import font from '../../../constants/font.style';
import { trigger } from 'react-native-haptic-feedback';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupReactions } from '../../../constants/reactions';
const UserBubble = ({
  index,
  item,
  getUserInfo,
  setActiveMessage,
  setMenuShow,
  setMenuTop,
  sameDay,
  sameUser,
  onToggleReaction,
  group,
}) => {
  const insets = useSafeAreaInsets();
  const Content = () => {
    const reactionGroups = groupReactions(item.reactions);
    return (
      <ROW style={{ maxWidth: 230 }}>
        <ROW row flex>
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
              bg={'#fff'}
              style={{
                minHeight: 40,
                borderRadius: 4,
                borderBottomLeftRadius: 4,
              }}>
              {item.replyTo && (
                <ROW row pv={8}>
                  <ROW w={2} br={40} bg={myColors.primary}></ROW>
                  <ROW pl={6} alignstart>
                    <ROW flex>
                      <TitleText
                        style={{
                          fontSize: 12,
                          lineHeight: 18,
                          fontFamily: font[600],
                        }}
                        color={'#000'}>{`${getUserInfo(item?.replyTo.userId)?.firstName ?? 'N/A'
                          }`}</TitleText>

                      <TitleText
                        style={{
                          fontSize: 12,
                          lineHeight: 18,
                          fontFamily: font[400],
                        }}
                        numberOfLines={1}
                        color={myColors.neutral30}>
                        {item?.replyTo.body}
                      </TitleText>
                    </ROW>
                  </ROW>
                </ROW>
              )}
              {group && !sameUser && sameDay && (
                <TitleText
                  style={{
                    fontSize: 12,
                    lineHeight: 22,
                    fontFamily: font[400],
                  }}
                  numberOfLines={1000}
                  color={'#000'}>
                  {getUserInfo(item.user._id)?.firstName}
                </TitleText>
              )}
              {item?.attachments?.length > 0 && (
                <ROW mb={item?.text ? 6 : 0}>
                  {item.attachments.map((a, i) => (
                    <FastImage
                      key={a?.path ?? i}
                      source={{ uri: a?.link }}
                      style={{
                        width: 200,
                        height: 160,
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
                  style={{
                    fontSize: 15,
                    lineHeight: 22,
                    fontFamily: font[400],
                  }}
                  numberOfLines={1000}
                  color={'#000'}>
                  {item.text}
                </TitleText>
              )}

              <ROW row alignstart style={{ position: 'relative' }}>
                <TitleText
                  style={{
                    fontSize: 10,
                    lineHeight: 12,
                    fontFamily: font[400],
                  }}
                  color={'#000'}>
                  {moment(item?.sentAt).format('hh:mm A')}
                </TitleText>
              </ROW>
            </ROW>
          </Pressable>
        </ROW>

        <ROW row aligncenter style={{ top: -5 }}>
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
    );
  };

  if (index == 0) {
    return (
      <Animated.View

      //entering={item?.animated ? SlideInDown : null}
      //exiting={item.animated ? BounceOutRight : null}
      >
        {Content()}
      </Animated.View>
    );
  } else {
    return (
      <View

      //entering={item?.animated ? SlideInDown.duration(500) : null}
      //exiting={item.animated ? BounceOutRight : null}
      >
        {Content()}
      </View>
    );
  }
};
export default React.memo(UserBubble);
