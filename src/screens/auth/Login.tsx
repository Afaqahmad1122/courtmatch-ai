import styles from './style';
import Button from '../../components/Button';
import { useTranslation } from 'react-i18next';
import Input from '../../components/TextInput';
import Checkbox from '../../components/CheckBox';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import React, { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '../../redux/hooks';
import { ScreenProp } from '../../navigation/types';
import ScrollLayout from '../../components/ScrollLayout';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { setIsLogin } from '../../redux/actions/generalActions';
import { AppleSvg, GoogleSvg, LoginErrorSquareSvg, LogoSvg } from '../../assets/icons';
import { validateEmail, validatePassword, Logger } from '../../utils/functions';
import { getMessaging, getToken } from '@react-native-firebase/messaging';
import {
  Linking,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  setClubInfo,
  setSports,
  setSportsLevel,
} from '../../redux/actions/clubActions';
import {
  setSavePassword,
  setToken,
  setUserClubs,
  setUserMemberships,
  setUserInfo,
  setImpersonate,
  setFamilyLogin,
  setActAs,
} from '../../redux/actions/userActions';
import {
  checkEmailAction,
  getFacilityAction,
  getSportsAction,
  getSportsLevelAction,
  getSSOLinkAction,
  logInAction,
  loginGoogleSSOAction,
  registerPushAction,
  userClubsAction,
  userMembershipsAction,
  userProfileAction,
} from '../../services/V1/actions';

import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import InAppBrowser from 'react-native-inappbrowser-reborn';
import { BASE_URL } from '../../services/V1/axios';
import AccountChooser from './AccountChooser';
import { AccountChoice, getAccountChoices } from './accountChoices';

const rnBiometrics = new ReactNativeBiometrics();

type LoginTabKey = 'email' | 'courtmatch_id';
const LOGIN_TABS: readonly LoginTabKey[] = ['email', 'courtmatch_id'];

const LoginTab = React.memo(function LoginTab({
  tab,
  label,
  active,
  onSelect,
}: {
  tab: LoginTabKey;
  label: string;
  active: boolean;
  onSelect: (tab: LoginTabKey) => void;
}) {
  return (
    <Pressable
      style={active ? styles.tabActiveItem : styles.tab}
      onPress={() => onSelect(tab)}>
      <Text numberOfLines={1} style={active ? styles.tabTxtActiveItem : styles.tabTxt}>
        {label}
      </Text>
    </Pressable>
  );
});

function LoginScreen() {
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const [biometric, setBiometric] = useState(false);
  const [biometricType, setBiometricType] = useState('');
  const { saved_password, userInfo } = useAppSelector(state => state.userReducer);

  const [email, setEmail] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [password, setPassword] = useState('');
  const [passwordErr, setPasswordErr] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRememberMe, setIsRememberMe] = useState(false);
  const [loginTab, setLoginTab] = useState<LoginTabKey>('email');
  const [courtmatchId, setCourtmatchId] = useState('');
  const [accountChoices, setAccountChoices] = useState<AccountChoice[] | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [isSelectingAccount, setIsSelectingAccount] = useState(false);

  const [emailValidationMessage, setEmailValidationMessage] = useState<{ type: 'info' | 'warning'; text: string } | null>(null);
  const [isValidatingEmail, setIsValidatingEmail] = useState(false);
  const [isLoginDisabled, setIsLoginDisabled] = useState(false);

  const handleEmailBlur = async () => {
    if (email.includes(':')) {
      setEmailValidationMessage(null);
      setIsLoginDisabled(false);
      return;
    }
    if (!email || !email.includes('@')) return;

    setIsValidatingEmail(true);
    setEmailValidationMessage(null);
    setIsLoginDisabled(false);

    try {
      const res = await checkEmailAction(email);
      if (res?.exists) {
        if (res.provider === 'cognito') {
          setEmailValidationMessage(null);
          setIsLoginDisabled(false);
        } else if (res.provider === 'google') {
          setEmailValidationMessage({ type: 'warning', text: t('login_use_google_signin') });
          setIsLoginDisabled(true);
        } else if (res.provider === 'apple') {
          setEmailValidationMessage({ type: 'warning', text: t('login_use_apple_signin') });
          setIsLoginDisabled(true);
        } else if (res.provider === 'guest') {
          setEmailValidationMessage({ type: 'warning', text: t('login_use_guest_signup') });
          setIsLoginDisabled(true);
        } else {
          setEmailValidationMessage({ type: 'warning', text: t('login_use_sso_signin') });
          setIsLoginDisabled(true);
        }
      } else {
        setEmailValidationMessage({ type: 'warning', text: t('login_use_create_account') });
        setIsLoginDisabled(true);
      }
    } catch {
      setEmailValidationMessage(null);
    } finally {
      setIsValidatingEmail(false);
    }
  };

  useEffect(() => {
    rnBiometrics.isSensorAvailable().then(resultObject => {
      const { available, biometryType } = resultObject;
      setBiometricType(biometryType);
      if (
        available &&
        (biometryType === BiometryTypes.TouchID ||
          biometryType === BiometryTypes.FaceID ||
          biometryType === BiometryTypes.Biometrics)
      ) {
        setBiometric(true);
      } else {
        setBiometric(false);
      }
    });
  }, []);

  const getPersistData = () => {
    if (saved_password) {
      //setIsRememberMe(true);
      //setPassword(saved_password);
      setEmail(userInfo?.email ?? '');
    }
  };
  useEffect(() => {
    getPersistData();
  }, []);

  const [showVerifyEmailMsg, setShowVerifyEmailMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (route.params?.verifyEmailToast) {
      setShowVerifyEmailMsg(true);
      navigation.setParams({ verifyEmailToast: undefined });
      const timer = setTimeout(() => setShowVerifyEmailMsg(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [route.params?.verifyEmailToast]);

  useEffect(() => {
    if (route.params?.email) {
      setEmail(route.params.email);
      setShowVerifyEmailMsg(true);
      navigation.setParams({ email: undefined });
      const timer = setTimeout(() => setShowVerifyEmailMsg(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [route.params?.email]);

  const loginByBiometric = () => {
    if (userInfo?.email && biometric) {
      rnBiometrics
        .simplePrompt({ promptMessage: 'Login with biometric' })
        .then(async resultObject => {
          const { success } = resultObject;

          if (success) {
            setIsLoading(true);
            setErrorMsg('');
            try {
              setActAs(undefined);
              const res = await logInAction(userInfo.email, saved_password);
              if (res.success) {
                const [memberships, clubs, sports, profile, levels] =
                  await Promise.all([
                    userMembershipsAction(),
                    userClubsAction(),
                    getSportsAction(),
                    userProfileAction(),
                    getSportsLevelAction(),
                  ]);

                if (clubs.filter(x => x.confirmed == 1).length == 1) {
                  let fid = clubs.find(x => x.confirmed == 1).facilityId;
                  let facility = await getFacilityAction(fid);
                  setClubInfo(facility);
                }

                setUserMemberships(memberships);
                setUserClubs(clubs);
                console.log(profile);

                setUserInfo(profile);
                setSports(sports);
                setSportsLevel(levels);
                try {
                  const fcmToken = await getToken(getMessaging());
                  if (profile?.userId) {
                    await registerPushAction({
                      userId: profile.userId,
                      token: fcmToken,
                      platform: Platform.OS === 'ios' ? 'ios' : 'android',
                    });
                  }
                } catch (pushErr) {
                  Logger({ data: pushErr, code: 'push registration' });
                }
                await finishLogin(memberships, profile);
              } else {
                setErrorMsg(res.message || t('login_failed'));
              }
            } finally {
              setIsLoading(false);
            }
          }
        })
        .catch(() => { });
    }
  };

  const finishLogin = async (memberships: any, profile: any) => {
    const accounts = await getAccountChoices(memberships, profile);
    if (accounts) {
      setAccountChoices(accounts);
    } else {
      setIsLogin(true);
    }
  };

  const selectAccount = useCallback(async (account: AccountChoice) => {
    setSelectedUserId(account.userId);
    if (account.isPrimary) {
      setActAs(undefined);
      setIsLogin(true);
      return;
    }
    setIsSelectingAccount(true);
    setErrorMsg('');
    setActAs(account.email);
    try {
      const [memberships, clubs, profile] = await Promise.all([
        userMembershipsAction(),
        userClubsAction(),
        userProfileAction(),
      ]);
      setClubInfo(undefined);
      if (clubs?.filter((x: any) => x.confirmed == 1).length == 1) {
        const facility = await getFacilityAction(
          clubs.find((x: any) => x.confirmed == 1).facilityId,
        );
        setClubInfo(facility);
      }
      setUserMemberships(memberships);
      setUserClubs(clubs);
      setUserInfo(profile);
      setIsLogin(true);
    } catch (err) {
      Logger({ data: err, code: 'select account' });
      setActAs(undefined);
      setSelectedUserId(null);
      setErrorMsg(t('error_occurred'));
    } finally {
      setIsSelectingAccount(false);
    }
  }, [t]);

  const isIdMode = loginTab === 'courtmatch_id';

  const handleTabSelect = useCallback((tab: LoginTabKey) => {
    setLoginTab(tab);
    setErrorMsg('');
    setEmailErr('');
    setPasswordErr('');
    setEmailValidationMessage(null);
    setIsLoginDisabled(false);
  }, []);

  const login = async (overrideEmail?: string, overridePassword?: string) => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      setActAs(undefined);
      const idLogin = isIdMode && overrideEmail === undefined;
      const loginEmail = overrideEmail ?? email;
      const loginPassword = overridePassword ?? password;
      const res = await logInAction(
        loginEmail,
        loginPassword,
        idLogin ? courtmatchId.trim() : undefined,
      );
      console.log('res', res)
      if (res.success) {
        // A fresh login must never inherit a stale impersonate target left
        // over from a previous, possibly failed, impersonation session.
        setImpersonate(undefined);
        if (
          !idLogin &&
          biometric &&
          (!userInfo?.email || userInfo?.email != loginEmail)
        ) {
          rnBiometrics
            .simplePrompt({
              promptMessage: 'Using biometric authentication next time?',
            })
            .then(async resultObject => {
              const { success } = resultObject;

              if (success) {
                setSavePassword(password);
                console.log('rrrr', userInfo);

                //setUserInfo({...userInfo, email: email});
              }
            })
            .catch(() => { });
        }
        const [memberships, clubs, sports, profile, levels] = await Promise.all(
          [
            userMembershipsAction(),
            userClubsAction(),
            getSportsAction(),
            userProfileAction(),
            getSportsLevelAction(),
          ],
        );

        const familyFacilityId = res.familyLogin?.facilityId;
        setFamilyLogin(familyFacilityId ? res.familyLogin : undefined);
        if (familyFacilityId) {
          const facility = await getFacilityAction(familyFacilityId);
          setClubInfo(facility);
        } else if (clubs?.filter(x => x.confirmed == 1).length == 1) {
          let fid = clubs.find(x => x.confirmed == 1).facilityId;
          let facility = await getFacilityAction(fid);
          setClubInfo(facility);
        }

        setUserMemberships(memberships);
        setUserClubs(clubs);
        setUserInfo(profile);
        setSports(sports);
        setSportsLevel(levels);

        // Register FCM push token using freshly-fetched profile
        try {
          const fcmToken = await getToken(getMessaging());
          if (profile?.userId) {
            await registerPushAction({
              userId: profile.userId,
              token: fcmToken,
              platform: Platform.OS === 'ios' ? 'ios' : 'android',
            });
          }
        } catch (pushErr) {
          Logger({ data: pushErr, code: 'push registration' });
        }

        await finishLogin(memberships, profile);
      }
      if (!res.success) {
        setErrorMsg(
          res.invalidCredentials
            ? t('login_invalid_credentials')
            : res.message || t('error_occurred'),
        )
      }

    } catch (err) {
      Logger({ data: err, code: 'login' });
      setErrorMsg(t('error_occurred'));
    } finally {
      setIsLoading(false);
    }
  };

  const loginHandler = () => {
    if (isValidatingEmail || isLoginDisabled) return;
    if (isIdMode) {
      if (!courtmatchId.trim() || !password) {
        setErrorMsg(t('courtmatch_id_password_required'));
      } else {
        login();
      }
    } else if (!validateEmail(email) && email.split(':').length < 2) {
      setEmailErr(t('email_not_valid'));
    } else if (!validatePassword(password)) {
      setPasswordErr(t('invalid_password'));
    } else {
      login();
    }
  };

  const ssoLoginHandler = async (type: 'google' | 'apple') => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await getSSOLinkAction();
      const url =
        type === 'apple' ? res?.apple_courtmatch : res?.google_courtmatch;
      if (url) {
        if (await InAppBrowser.isAvailable()) {
          InAppBrowser.closeAuth();
          InAppBrowser.openAuth(url, '', {
            ephemeralWebSession: false,

            forceCloseOnRedirection: true,
            showTitle: false,
            enableUrlBarHiding: true,
            enableDefaultShare: true,
          }).then(response => {
            if (response.type === 'success' && response.url) {
              let x = response.url;
              let y = x.replace('#', '');
              console.log(response.url);
              InAppBrowser.closeAuth();
              console.log(y);

              Linking.openURL(y);
            }
          });
        } else {
          console.log(url);

          //Linking.openURL(url)
          await Linking.openURL(url);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const processedSsoCode = React.useRef<string | null>(null);

  useEffect(() => {
    const handleDeepLink = async ({ url }: { url: string }) => {
      const code = url?.split('?code=')[1];
      if (!code) return;
      if (processedSsoCode.current === code) return;
      processedSsoCode.current = code;
      setIsLoading(true);
      setErrorMsg('');
      try {
        setActAs(undefined);
        const res = await loginGoogleSSOAction(code);
        if (res.success) {
          setToken({
            id_token: res.data.id_token,
            refresh_token: res.data.refresh_token,
            access_token: res.data.access_token,
          });
          const [memberships, clubs, sports, profile, levels] =
            await Promise.all([
              userMembershipsAction(),
              userClubsAction(),
              getSportsAction(),
              userProfileAction(),
              getSportsLevelAction(),
            ]);

          if (clubs.filter(x => x.confirmed == 1).length == 1) {
            let fid = clubs.find(x => x.confirmed == 1).facilityId;
            let facility = await getFacilityAction(fid);
            setClubInfo(facility);
          }

          setUserMemberships(memberships);
          setUserClubs(clubs);
          setUserInfo(profile);
          setSports(sports);
          setSportsLevel(levels);
          try {
            const fcmToken = await getToken(getMessaging());
            if (profile?.userId) {
              await registerPushAction({
                userId: profile.userId,
                token: fcmToken,
                platform: Platform.OS === 'ios' ? 'ios' : 'android',
              });
            }
          } catch (pushErr) {
            Logger({ data: pushErr, code: 'push registration' });
          }
          await finishLogin(memberships, profile);
        } else {
          setErrorMsg(res.message || t('login_failed'));
        }
      } finally {
        setIsLoading(false);
      }
    };
    const subscription = Linking.addListener('url', handleDeepLink);
    return () => {
      subscription.remove();
    };
  }, []);

  if (accountChoices) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <ScrollLayout>
          <View style={globalStyles.container}>
            <View style={styles.chooserLogo}>
              <LogoSvg />
              <Text style={styles.logoTxt}>{t('login')}</Text>
            </View>
            {!!errorMsg && (
              <View style={styles.errorBox}>
                <LoginErrorSquareSvg width={normalize(24)} height={normalize(24)} />
                <Text style={styles.errorBoxTxt}>{errorMsg}</Text>
              </View>
            )}
            <AccountChooser
              accounts={accountChoices}
              selectedUserId={selectedUserId}
              disabled={isSelectingAccount}
              onSelect={selectAccount}
            />
          </View>
        </ScrollLayout>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollLayout>
        <View style={globalStyles.container}>
          <Text style={styles.welcomeTxt}>
            {t('welcome_to')} <Text style={styles.welcomeMidTxt}>COURT</Text>
            <Text style={{ color: myColors.neutral30 }}>MATCH</Text>
          </Text>

          <Pressable
            style={styles.logoContainer}
            onPress={() => {
              if (BASE_URL?.startsWith('http://')) {
                const devEmail = 'smjmtsmg+tennis2@gmail.com';
                const devPass = 'Ss48283083';
                //setEmail(devEmail);
                //setPassword(devPass);
                setEmailErr('');
                setPasswordErr('');
                login(devEmail, devPass);
              }
            }}>
            <LogoSvg />
            <Text style={styles.logoTxt}>{t('login')}</Text>
          </Pressable>

          <Text style={styles.loginWithTxt}>{t('login_with')}</Text>
          <View style={styles.tabsContainer}>
            {LOGIN_TABS.map(tab => (
              <LoginTab
                key={tab}
                tab={tab}
                label={t(tab)}
                active={loginTab === tab}
                onSelect={handleTabSelect}
              />
            ))}
          </View>

          {showVerifyEmailMsg && (
            <View
              style={{
                marginTop: normalize(16),
                marginBottom: normalize(16),
                padding: normalize(12),
                borderRadius: 4,
                backgroundColor: myColors.lightGreen,
              }}>
              <Text style={{ color: myColors.darkGreen, fontSize: normalize(14) }}>
                {t('verify_email_before_login')}
              </Text>
            </View>
          )}

          {!!errorMsg && (
            <View style={styles.errorBox}>
              <LoginErrorSquareSvg width={normalize(24)} height={normalize(24)} />
              <Text style={styles.errorBoxTxt}>{errorMsg}</Text>
            </View>
          )}

          {emailValidationMessage && (
            <View
              style={{
                marginTop: normalize(16),
                marginBottom: normalize(16),
                padding: normalize(12),
                borderRadius: 4,
                backgroundColor:
                  emailValidationMessage.type === 'info'
                    ? myColors.lightGreen
                    : myColors.warning,
              }}>
              <Text
                style={{
                  fontSize: normalize(14),
                  color:
                    emailValidationMessage.type === 'info'
                      ? myColors.darkGreen
                      : myColors.warningDark,
                }}>
                {emailValidationMessage.text}
              </Text>
            </View>
          )}

          <View style={{ gap: normalize(12) }}>
            {isIdMode ? (
              <Input
                value={courtmatchId}
                maxLength={32}
                placeholder={t('courtmatch_id_placeholder')}
                onChangeText={val => {
                  setCourtmatchId(val);
                  setErrorMsg('');
                }}
              />
            ) : (
              <Input
                value={email}
                maxLength={255}
                errTxt={emailErr}
                placeholder={t('email')}
                isBiometricEnabled={biometric && userInfo?.email}
                onBiometric={loginByBiometric}
                onChangeText={val => {
                  setEmail(val.trim());
                  setEmailErr('');
                  setEmailValidationMessage(null);
                  setIsLoginDisabled(false);
                }}
                onBlur={handleEmailBlur}
              />
            )}

            <Input
              maxLength={255}
              value={password}
              errTxt={passwordErr}
              isSecureTextEntry={true}
              placeholder={t('password')}
              onChangeText={val => {
                setPassword(val);
                setPasswordErr('');
                setErrorMsg('');
              }}
            />
          </View>

          <View style={globalStyles.rowBetween}>
            {/* <Checkbox
              checked={isRememberMe}
              label={t('remember_me')}
              onPress={() => setIsRememberMe(!isRememberMe)}
            /> */}
            <View style={{ marginTop: 8 }}></View>
            <Pressable
              disabled={isLoading}
              style={{ marginTop: 12 }}
              onPress={() => navigation.navigate('ForgetPass')}>
              <Text style={styles.actionTxt}>{t('forgot_password')}</Text>
            </Pressable>
          </View>

          <Button
            title={t('login')}
            isLoading={isLoading || isValidatingEmail}
            disabled={isLoginDisabled}
            onPress={loginHandler}
          />

          <View style={styles.orContainer}>
            <View style={globalStyles.line} />
            <Text style={styles.orTxt}>{t('or')}</Text>
            <View style={globalStyles.line} />
          </View>

          <View style={styles.ssoBtnContainer}>
            <Pressable
              disabled={isLoading || isValidatingEmail}
              style={styles.ssoBtn}
              onPress={() => ssoLoginHandler('google')}>
              <GoogleSvg />
              <Text style={styles.ssoBtnTxt}>{t('login_with_google')}</Text>
            </Pressable>

            <Pressable
              disabled={isLoading || isValidatingEmail}
              style={styles.ssoBtn}
              onPress={() => ssoLoginHandler('apple')}>
              <AppleSvg />
              <Text style={styles.ssoBtnTxt}>{t('login_with_apple')}</Text>
            </Pressable>
          </View>

          <View style={styles.questionContainer}>
            <Text style={styles.generalTxt}>{t('no_account')}</Text>
            <Pressable
              style={styles.actionContainer}
              onPress={() => navigation.navigate('GetStarted')}>
              <Text style={styles.actionTxt}>{t('sign_up')}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollLayout>
    </SafeAreaView>
  );
}

export default LoginScreen;
