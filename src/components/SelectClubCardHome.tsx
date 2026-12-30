import React from 'react';
import font from '../constants/font.style';
import { ImageSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { GetClubsResType } from '../services/V1/response';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useGlobalStyles, useLanguageStyles } from '../constants/golobalStyle';
import FastImage from '@d11/react-native-fast-image';

interface Props {
  index: number;
  onPress: () => void;
  item: GetClubsResType;
  clubInfoId: number | undefined;
  isSwitching?: boolean;
  disabled?: boolean;
}

const SelectClubCardHome: React.FC<Props> = ({
  item,
  index,
  onPress,
  clubInfoId,
  isSwitching = false,
  disabled = false,
}) => {
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{
        disabled,
        busy: isSwitching,
        checked: item.id === clubInfoId,
      }}
      style={[
        globalStyles.rowBetween,
        styles.container,
        disabled && !isSwitching && styles.dimmed,
      ]}>
      <View style={[styles.imgName, { flexDirection: langStyle.flexDirection }]}>
        {item?.logoLinks?.files?.[0] ? (
          <FastImage
            source={{ uri: item.logoLinks?.files?.[0]?.link }}
            style={{
              width: normalize(45),
              height: normalize(45),
              borderRadius: 100,
            }}
          />
        ) : (
          <View style={styles.noImage}>
            <FastImage
              style={{
                width: normalize(45),
                height: normalize(45),
                borderRadius: 100,
              }}
              source={require('../assets/images/courtdefaultnew.png')}
            />
          </View>
        )}
        <Text style={styles.clubTxt}>{item.name}</Text>
      </View>

      {isSwitching ? (
        <ActivityIndicator size="small" color={myColors.primary} />
      ) : (
        <View
          style={[
            styles.radioBtn,
            {
              borderColor:
                item.id === clubInfoId ? myColors.primary : myColors.neutral70,
            },
          ]}>
          {item.id === clubInfoId && <View style={styles.radioBtnInside}></View>}
        </View>
      )}
    </Pressable>
  );
};

export default SelectClubCardHome;

const styles = StyleSheet.create({
  container: {
    //elevation: 2,
    //shadowRadius: 15,
    //shadowOpacity: 0.06,
    height: normalize(64),
    shadowColor: '#595959',
    borderRadius: normalize(4),
    //shadowOffset: {width: 0, height: 6},
  },
  dimmed: {
    opacity: 0.5,
  },
  imgName: {
    gap: normalize(10),
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  clubTxt: {
    fontFamily: font[500],
    color: myColors.neutral,
    fontSize: normalize(14),
  },
  radioBtn: {
    borderRadius: 90,
    alignItems: 'center',
    width: normalize(20),
    height: normalize(20),
    justifyContent: 'center',
    borderWidth: normalize(1),
  },
  radioBtnInside: {
    borderRadius: 90,
    width: normalize(12),
    height: normalize(12),
    backgroundColor: myColors.primary,
  },
  noImage: {
    borderRadius: 90,
    alignItems: 'center',
    width: normalize(45),
    height: normalize(45),
    justifyContent: 'center',
    backgroundColor: myColors.gray5,
  },
});
