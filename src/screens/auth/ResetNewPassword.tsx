import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import ResetLayout from './ResetLayout';
import { AccountAvatar } from './AccountChooser';
import authStyles from './style';
import Button from '../../components/Button';
import Input from '../../components/TextInput';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { validatePassword } from '../../utils/functions';
import { LoginErrorSquareSvg, LogoSvg } from '../../assets/icons';
import { resetPasswordByTokenAction } from '../../services/V1/actions';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';

function ResetNewPasswordScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { token, account } =
    useRoute<RouteProp<StackNavigatorParamList, 'ResetNewPassword'>>().params;

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErr, setPasswordErr] = useState('');
  const [confirmErr, setConfirmErr] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePasswordChange = useCallback((val: string) => {
    setPassword(val);
    setPasswordErr('');
    setErrorMsg('');
  }, []);

  const handleConfirmChange = useCallback((val: string) => {
    setConfirmPassword(val);
    setConfirmErr('');
    setErrorMsg('');
  }, []);

  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    if (!validatePassword(password)) {
      setPasswordErr(t('invalid_password'));
      return;
    }
    if (password !== confirmPassword) {
      setConfirmErr(t('passwords_not_match'));
      return;
    }
    setIsSubmitting(true);
    const res = await resetPasswordByTokenAction({
      token,
      newPassword: password,
      userId: account?.userId,
    });
    setIsSubmitting(false);
    if (res.success) {
      navigation.replace('ResetSuccess', { account });
    } else {
      setErrorMsg(res.message || t('error_occurred'));
    }
  }, [account, confirmPassword, isSubmitting, navigation, password, t, token]);

  const handleGoToLogin = useCallback(() => navigation.navigate('Login'), [navigation]);

  return (
    <ResetLayout>
      <LogoSvg />
      <Text style={[authStyles.logoTxt, styles.title]}>{t('set_new_password')}</Text>

      {account ? (
        <>
          <Text style={styles.subtitle}>{t('resetting_password_for')}</Text>
          <View style={styles.member}>
            <AccountAvatar name={account.name} colorIndex={account.colorIndex} />
            <Text style={styles.memberName}>{account.name}</Text>
            <Text style={styles.memberLabel}>
              {account.isPrimary ? t('primary_profile') : t('family_member')}
            </Text>
          </View>
        </>
      ) : null}

      <View style={styles.form}>
        {!!errorMsg && (
          <View style={authStyles.errorBox}>
            <LoginErrorSquareSvg width={normalize(24)} height={normalize(24)} />
            <Text style={authStyles.errorBoxTxt}>{errorMsg}</Text>
          </View>
        )}
        <View style={styles.fields}>
          <Input
            maxLength={255}
            value={password}
            errTxt={passwordErr}
            isSecureTextEntry
            placeholder={t('new_password')}
            onChangeText={handlePasswordChange}
          />
          <Input
            maxLength={255}
            value={confirmPassword}
            errTxt={confirmErr}
            isSecureTextEntry
            placeholder={t('confirm_password')}
            onChangeText={handleConfirmChange}
          />
        </View>
        <Button
          title={t('reset_password_btn')}
          isLoading={isSubmitting}
          disabled={isSubmitting || !password || !confirmPassword}
          onPress={handleSubmit}
          style={styles.button}
        />
      </View>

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
  subtitle: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(8),
  },
  member: {
    alignItems: 'center',
    marginTop: normalize(12),
  },
  memberName: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
    marginTop: normalize(12),
  },
  memberLabel: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  form: {
    width: '100%',
    marginTop: normalize(28),
  },
  fields: {
    gap: normalize(16),
  },
  button: {
    marginTop: normalize(24),
  },
  loginLink: {
    marginTop: normalize(24),
  },
  linkTxt: {
    fontSize: normalize(14),
    fontFamily: font[700],
  },
});

export default ResetNewPasswordScreen;
