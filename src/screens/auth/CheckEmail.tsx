import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import ResetLayout from './ResetLayout';
import authStyles from './style';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { LogoSvg, ReturnSvg } from '../../assets/icons';
import { forgotPassAction } from '../../services/V1/actions';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';

function CheckEmailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { email } = useRoute<RouteProp<StackNavigatorParamList, 'CheckEmail'>>().params;
  const [isResending, setIsResending] = useState(false);

  const handleResend = useCallback(async () => {
    if (isResending) return;
    setIsResending(true);
    const res = await forgotPassAction(email);
    setIsResending(false);
    Toast.show({
      type: res.success ? 'success' : 'error',
      text2: res.success ? t('reset_link_resent') : res.message || t('error_occurred'),
    });
  }, [email, isResending, t]);

  const handleBackToLogin = useCallback(() => navigation.navigate('Login'), [navigation]);

  return (
    <ResetLayout>
      <LogoSvg />
      <Text style={[authStyles.logoTxt, styles.title]}>{t('check_email')}</Text>
      <View style={styles.sentBlock}>
        <Text style={styles.bodyTxt}>{t('reset_check_email_sent')}</Text>
        <Text style={styles.emailTxt}>{email}</Text>
      </View>
      <Text style={[styles.bodyTxt, styles.noteTxt]}>{t('reset_check_email_family_note')}</Text>

      <View style={styles.resendRow}>
        <Text style={styles.resendTxt}>{t('email_not_received')}</Text>
        <Pressable disabled={isResending} onPress={handleResend} hitSlop={8}>
          <Text style={[authStyles.actionTxt, styles.linkTxt, isResending && styles.disabled]}>
            {t('click_to_resend_link')}
          </Text>
        </Pressable>
      </View>

      <Pressable onPress={handleBackToLogin} style={styles.backRow} hitSlop={8}>
        <ReturnSvg />
        <Text style={[authStyles.actionTxt, styles.linkTxt]}>{t('back_to_login')}</Text>
      </Pressable>
    </ResetLayout>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: normalize(16),
  },
  sentBlock: {
    alignItems: 'center',
    marginTop: normalize(8),
  },
  bodyTxt: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  emailTxt: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  noteTxt: {
    marginTop: normalize(32),
    paddingHorizontal: normalize(8),
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    marginTop: normalize(40),
  },
  resendTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  linkTxt: {
    fontSize: normalize(14),
    fontFamily: font[700],
  },
  disabled: {
    opacity: 0.5,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(8),
    marginTop: normalize(20),
  },
});

export default CheckEmailScreen;
