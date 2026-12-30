import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import ResetLayout from './ResetLayout';
import authStyles from './style';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { LogoSvg, SuccessSvg } from '../../assets/icons';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';

function ResetSuccessScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { account } = useRoute<RouteProp<StackNavigatorParamList, 'ResetSuccess'>>().params;

  const handleGoToLogin = useCallback(() => navigation.navigate('Login'), [navigation]);

  const isFamilyMember = !!account && !account.isPrimary;
  const resultTxt = account
    ? t('reset_success_name', { name: account.name })
    : t('reset_success_generic');
  const signInTxt = isFamilyMember
    ? t('reset_success_family_signin', { firstName: account.firstName || account.name })
    : t('reset_success_generic_signin');

  return (
    <ResetLayout>
      <LogoSvg />
      <Text style={[authStyles.logoTxt, styles.title]}>{t('set_new_password')}</Text>
      <View style={styles.badge}>
        <SuccessSvg width={normalize(40)} height={normalize(40)} />
      </View>
      <Text style={styles.bodyTxt}>{resultTxt}</Text>
      <Text style={[styles.bodyTxt, styles.signInTxt]}>{signInTxt}</Text>
      <Pressable onPress={handleGoToLogin} style={styles.loginLink} hitSlop={8}>
        <Text style={[authStyles.actionTxt, styles.linkTxt]}>{t('go_to_login')}</Text>
      </Pressable>
    </ResetLayout>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: normalize(16),
  },
  badge: {
    marginTop: normalize(24),
    marginBottom: normalize(16),
  },
  bodyTxt: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    paddingHorizontal: normalize(24),
  },
  signInTxt: {
    marginTop: normalize(28),
  },
  loginLink: {
    marginTop: normalize(24),
  },
  linkTxt: {
    fontSize: normalize(14),
    fontFamily: font[700],
  },
});

export default ResetSuccessScreen;
