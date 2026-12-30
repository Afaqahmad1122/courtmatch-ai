import React from 'react';
import Button from './Button';
import { ImageSvg } from '../assets/icons';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { useAppSelector } from '../redux/hooks';
import { ScreenProp } from '../navigation/types';
import { useNavigation } from '@react-navigation/native';
import { GetClubsResType } from '../services/V1/response';
import { useLanguageStyles } from '../constants/golobalStyle';
import { StyleSheet, Text, View, Image, Pressable } from 'react-native';
import FastImage from '@d11/react-native-fast-image';

interface Props {
  seletedId?: number;
  isLoading: boolean;
  item: GetClubsResType;
  onButtonPress: (item: GetClubsResType) => void;
}

const ClubCard: React.FC<Props> = ({
  item,
  onButtonPress,
  isLoading,
  seletedId,
}) => {
  const { t } = useTranslation();
  const langStyles = useLanguageStyles();
  const navigation = useNavigation<ScreenProp>();
  const { userClubs } = useAppSelector(state => state.userReducer);
  const user = userClubs?.find(x => x.facilityId == item.id);


  /**
        autoJoin =1 -> Join
        autoJoin =0 -> request to join
        user.confirmed =1 -> reserve    
        user.confirmed =0 -> requested
     */
  const titleHandler = (): string => {
    if (user?.confirmed === 1 && user?.admin === 0) {
      return t('select');
    } else if (user?.confirmed == 1 && user?.admin === 1) {
      return t('manage');
    } else if (user?.confirmed === 0) {
      return t('requested');
    } else if (user?.confirmed === 2) {
      return t('rejected');
    } else if (item?.autoJoin === 1) {
      return t('join');
    } else if (item?.autoJoin === 0) {
      return t('request_join');
    } else {
      return t('disable');
    }
  };

  const bgHandler = () => {
    switch (user?.confirmed) {
      case 2:
        return myColors.pending;
      case 0:
        return myColors.pending;
      case 1:
        return myColors.success30;
      default:
        return myColors.primary;
    }
  };
  const textHandler = () => {
    switch (user?.confirmed) {
      case 2:
        return '#fff';
      case 1:
        return '#fff';
      case 0:
        return '#fff';
      default:
        return '#fff';
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => navigation.navigate('ClubDetail', { item })}
        style={[styles.detailCon, { flexDirection: langStyles.flexDirection }]}>
        <View style={styles.imgCon}>
          {item.logoLinks?.files?.[0] ? (
            <FastImage
              source={{ uri: item.logoLinks?.files?.[0]?.link }}
              style={styles.img}
            />
          ) : (
            <FastImage
              style={styles.img}
              source={require('../assets/images/courtdefaultnew.png')}
            />
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.address}>{item?.address?.line1}</Text>
        </View>
      </Pressable>

      <Button
        title={titleHandler()}
        onPress={() => onButtonPress(item)}
        disabled={user && user?.confirmed !== 1}
        isLoading={isLoading && seletedId === item.id}
        style={{
          height: normalize(40),
          marginTop: 10,
          marginBottom: 0,
          backgroundColor: bgHandler(),
        }}
        textStyle={{ color: textHandler() }}
      />
    </View>
  );
};

export default ClubCard;

const styles = StyleSheet.create({
  container: {
    paddingVertical: normalize(12),
  },
  detailCon: {
    flex: 1,
    gap: normalize(12),
    alignItems: 'center',
    paddingBottom: normalize(6),
    justifyContent: 'space-between',
  },
  imgCon: {
    borderRadius: 90,
    alignItems: 'center',
    width: normalize(64),
    height: normalize(64),
    padding: normalize(0),
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  img: {
    width: '100%',
    height: '100%',
    borderRadius: 90,
  },
  title: {
    fontFamily: font[600],
    fontSize: normalize(16),
    color: myColors.neutral,
  },
  address: {
    fontFamily: font[400],
    color: myColors.neutral,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
});
