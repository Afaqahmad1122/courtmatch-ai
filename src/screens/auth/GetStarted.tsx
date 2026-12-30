import React from 'react';
import {useTranslation} from 'react-i18next';
import {
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

import styles from './style';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {normalize} from '../../utils/responsive';
import {ScreenProp} from '../../navigation/types';
import ScrollLayout from '../../components/ScrollLayout';
import {useGlobalStyles} from '../../constants/golobalStyle';
import {LogoSvg} from '../../assets/icons';

const {width: SCREEN_W} = Dimensions.get('window');
const WEDGE_FILL = '#EEEDFF';

type Choice = {
  image: any;
  title: string;
  desc: string;
  cta: string;
  onPress: () => void;
};

function GetStartedScreen() {
  const {t} = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const choices: Choice[] = [
    {
      image: require('../../assets/images/getStartedClub.png'),
      title: t('im_a_club'),
      desc: t('club_signup_desc'),
      cta: t('request_a_demo'),
      onPress: () => navigation.navigate('BookDemo'),
    },
    {
      image: require('../../assets/images/getStartedPlayer.png'),
      title: t('im_a_player'),
      desc: t('player_signup_desc'),
      cta: t('find_or_join_club'),
      onPress: () => navigation.navigate('Signup'),
    },
  ];

  return (
    <SafeAreaView style={[globalStyles.safeArea, {backgroundColor: '#F9F9FF'}]}>
      {/* Figma diagonal wedge shapes behind the content */}
      <View style={wedgeStyles.layer} pointerEvents="none">
        <Svg
          style={[wedgeStyles.top, {transform: [{rotate: '-2.75deg'}]}]}
          width={SCREEN_W * 1.06}
          height={normalize(90)}
          viewBox="0 0 1436.56 142.609"
          preserveAspectRatio="none">
          <Path
            d="M0 0L1436.56 106.204L1434.8 142.609L0 0Z"
            fill={WEDGE_FILL}
          />
        </Svg>
        <Svg
          style={[wedgeStyles.bottom, {transform: [{scaleY: -1}]}]}
          width={SCREEN_W * 1.06}
          height={normalize(120)}
          viewBox="0 0 1434.17 188.108"
          preserveAspectRatio="none">
          <Path
            d="M0.292912 0L1434.17 141.062L1431.91 188.108L0 6.09318L0.292912 0Z"
            fill={WEDGE_FILL}
          />
        </Svg>
      </View>

      <ScrollLayout>
        <View style={globalStyles.container}>
          <View style={styles.logoContainer}>
            <LogoSvg width={normalize(86)} height={normalize(96)} />
            <Text style={cardStyles.welcome}>
              {t('welcome_to')}{' '}
              <Text style={{color: myColors.primary}}>COURT</Text>
              <Text style={{color: myColors.neutral30}}>MATCH</Text>
            </Text>
          </View>

          <View style={{gap: normalize(24)}}>
            {choices.map((c, i) => (
              <View key={i} style={cardStyles.card}>
                <View style={cardStyles.imageWrap}>
                  <Image
                    source={c.image}
                    style={cardStyles.image}
                    resizeMode="contain"
                  />
                </View>
                <Text style={cardStyles.title}>{c.title}</Text>
                <Text style={cardStyles.desc}>{c.desc}</Text>
                <Button
                  title={c.cta}
                  onPress={c.onPress}
                  style={cardStyles.cta}
                  textStyle={cardStyles.ctaTxt}
                />
              </View>
            ))}
          </View>

          <View style={styles.questionContainer}>
            <Text style={styles.generalTxt}>{t('have_account')}</Text>
            <Pressable
              style={styles.actionContainer}
              onPress={() => navigation.navigate('Login')}>
              <Text style={styles.actionTxt}>{t('login')}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollLayout>
    </SafeAreaView>
  );
}

const wedgeStyles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  top: {
    position: 'absolute',
    top: normalize(70),
    left: -(SCREEN_W * 0.03),
  },
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: -(SCREEN_W * 0.03),
  },
});

const cardStyles = StyleSheet.create({
  welcome: {
    textAlign: 'center',
    fontFamily: font[800],
    fontSize: normalize(28),
    lineHeight: normalize(34),
    color: myColors.neutral,
  },
  card: {
    borderRadius: 4,
    paddingHorizontal: normalize(20),
    paddingTop: normalize(12),
    paddingBottom: normalize(24),
    backgroundColor: myColors.white,
    shadowColor: '#5D558E',
    shadowOffset: {width: 0, height: 7},
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 4,
  },
  imageWrap: {
    height: normalize(165),
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: normalize(155),
  },
  title: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(28),
    lineHeight: normalize(34),
    color: myColors.neutral40,
  },
  desc: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
    marginTop: normalize(12),
  },
  cta: {
    width: '100%',
    height: normalize(48),
    marginTop: normalize(20),
    marginVertical: 0,
    backgroundColor: myColors.primary,
  },
  ctaTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
  },
});

export default GetStartedScreen;
