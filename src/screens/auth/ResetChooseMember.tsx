import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import ResetLayout from './ResetLayout';
import AccountChooser from './AccountChooser';
import authStyles from './style';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { LogoSvg } from '../../assets/icons';
import { displayName, ResetAccount } from './accountChoices';
import { getResetPasswordAccountsAction } from '../../services/V1/actions';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';

function ResetChooseMemberScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { token } = useRoute<RouteProp<StackNavigatorParamList, 'ResetChooseMember'>>().params;
  const [accounts, setAccounts] = useState<ResetAccount[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await getResetPasswordAccountsAction(token);
      if (cancelled) return;
      if (!list) {
        setHasError(true);
        return;
      }
      if (list.length <= 1) {
        navigation.replace('ResetNewPassword', { token });
        return;
      }
      setAccounts(
        list.map((account, index) => ({
          userId: account.userId,
          name: displayName(account) || `Member ${account.userId}`,
          firstName: String(account.firstName ?? '').trim(),
          isPrimary: account.isPrimary,
          colorIndex: index,
        })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [token, navigation]);

  const handleSelect = useCallback(
    (account: ResetAccount) => {
      setSelectedUserId(account.userId);
      navigation.navigate('ResetNewPassword', { token, account });
    },
    [navigation, token],
  );

  const handleGoToLogin = useCallback(() => navigation.navigate('Login'), [navigation]);

  return (
    <ResetLayout>
      <LogoSvg />
      {accounts ? (
        <>
          <Text style={[authStyles.logoTxt, styles.title]}>{t('reset_family_title')}</Text>
          <Text style={styles.subtitle}>{t('reset_family_subtitle')}</Text>
          <AccountChooser
            showHeader={false}
            accounts={accounts}
            selectedUserId={selectedUserId}
            onSelect={handleSelect}
          />
        </>
      ) : (
        <View style={styles.status}>
          {hasError ? (
            <Text style={styles.errorTxt}>{t('reset_link_invalid')}</Text>
          ) : (
            <ActivityIndicator color={myColors.primary} />
          )}
        </View>
      )}
      <Pressable onPress={handleGoToLogin} style={styles.loginLink} hitSlop={8}>
        <Text style={[authStyles.actionTxt, styles.linkTxt]}>{t('go_to_login')}</Text>
      </Pressable>
    </ResetLayout>
  );
}

const styles = StyleSheet.create({
  title: {
    maxWidth: normalize(250),
    marginTop: normalize(16),
  },
  subtitle: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(32),
    marginBottom: normalize(20),
    paddingHorizontal: normalize(24),
  },
  status: {
    marginTop: normalize(32),
    alignItems: 'center',
  },
  errorTxt: {
    textAlign: 'center',
    fontFamily: font[500],
    fontSize: normalize(16),
    color: myColors.error,
  },
  loginLink: {
    marginTop: normalize(56),
  },
  linkTxt: {
    fontSize: normalize(14),
    fontFamily: font[700],
  },
});

export default ResetChooseMemberScreen;
