import Button from './Button';
import React, { ReactNode, useReducer } from 'react';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { ScreenProp } from '../navigation/types';
import { BackSvg, CrossSvg } from '../assets/icons';
import { useNavigation } from '@react-navigation/native';
import {
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
  Pressable,
  Text,
  Image,
} from 'react-native';
import { goBackHandler } from '../utils/functions';
import { useAppSelector } from '../redux/hooks';
import ProfilePlaceholder from './ProfilePlaceholder';
import ChatsIcon from '../assets/icons/svg/ChatsIcon';
import MenuChat from '../assets/icons/svg/MenuChat';
import FastImage from '@d11/react-native-fast-image';

type Props = {
  title?: string;
  iconColor?: string;
  isLoadign?: boolean;
  headerTitle?: string;
  leftNode?: ReactNode;
  icon?: 'back' | 'cross';
  rightNode?: boolean | ReactNode;
  profile?: boolean | ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  onPressLeft?: (event: GestureResponderEvent) => void;
  onPressRight?: (event: GestureResponderEvent) => void;
};

const MyHeader = ({
  icon,
  title,
  leftNode,
  rightNode,
  isLoadign,
  onPressRight,
  containerStyle,
  profile,
}: Props) => {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { userInfo, token, userClubs } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const isAdmin = userClubs.find(x => x.facilityId == clubInfo?.id)?.admin && [4, 8].includes(userClubs.find(x => x.facilityId == clubInfo?.id)?.roleId ?? 0);

  return (
    <View style={[styles.container, containerStyle ?? {}]}>
      {leftNode === undefined ? null : leftNode === true ? (
        <Button
          title={t('save')}
          style={styles.btn}
          isLoading={isLoadign}
          onPress={onPressRight}
        />
      ) : (
        leftNode
      )}

      <View style={styles.leftContainer}>
        {icon !== undefined ? (
          <Pressable
            style={{ paddingStart: normalize(8) }}
            onPress={() => goBackHandler(navigation)}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
            {icon === 'cross' ? <CrossSvg /> : <BackSvg />}
          </Pressable>
        ) : (
          <View style={{ width: normalize(16) }} />
        )}

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </View>
      </View>

      {profile && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginRight: 16
          }}>
          {icon !== 'back' && isAdmin ? (
            <Pressable
              style={{ width: 32, height: 32, marginRight: 8 }}
              onPress={() => {
                navigation.navigate('Chats', { back: true });
              }}>
              <MenuChat width={32} height={32} />
            </Pressable>
          ) : null}
          <Pressable
            style={{ width: 40, height: 40 }}
            onPress={() => {
              navigation.navigate('ProfileScreen');
            }}>
            {userInfo?.profileImage ? (
              <FastImage
                style={{ width: 40, height: 40, borderRadius: 100 }}
                onError={(e) => {
                  console.log('error laod profile image', e.nativeEvent.error, userInfo?.profileImage);
                }}
                source={{
                  uri: userInfo?.profileImage,
                  headers: {
                    Authorization: `Bearer ${token?.id_token}`,
                  },
                }}
              />
            ) : (
              <ProfilePlaceholder width={40} height={40} />
            )}
          </Pressable>
        </View>
      )}

      {rightNode === undefined ? null : rightNode === true ? (
        <Button
          title={t('save')}
          style={styles.btn}
          isLoading={isLoadign}
          onPress={onPressRight}
        />
      ) : (
        rightNode
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: normalize(48),
    justifyContent: 'space-between',
  },
  leftContainer: {
    gap: 4,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    maxWidth: '90%',
    fontFamily: font[600],
    fontSize: normalize(16),
    color: myColors.headerTitle,
  },
  btn: {
    width: normalize(66),
    height: normalize(40),
    marginEnd: normalize(16),
  },
});

export default MyHeader;
