import styles from './style';
import Button from '../../components/Button';
import {useTranslation} from 'react-i18next';
import Input from '../../components/TextInput';
import React, {useEffect, useState} from 'react';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import {ScreenProp} from '../../navigation/types';
import ScrollLayout from '../../components/ScrollLayout';
import {useNavigation} from '@react-navigation/native';
import {useGlobalStyles} from '../../constants/golobalStyle';
import {setIsLogin} from '../../redux/actions/generalActions';
import {AppleSvg, BackSvg, GoogleSvg, LogoSvg} from '../../assets/icons';
import {validateEmail, validatePassword, Logger} from '../../utils/functions';
import {setToken, setUserInfo, setUserClubs, setUserMemberships} from '../../redux/actions/userActions';
import {setClubInfo, setSports, setSportsLevel} from '../../redux/actions/clubActions';
import {Linking, Platform, Pressable, Text, View} from 'react-native';
import { getMessaging, getToken } from '@react-native-firebase/messaging';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  checkEmailAction,
  getFacilityAction,
  getSportsAction,
  getSportsLevelAction,
  getSSOLinkAction,
  loginGoogleSSOAction,
  registerAction,
  registerPushAction,
  userClubsAction,
  userMembershipsAction,
  userProfileAction,
} from '../../services/V1/actions';
import InAppBrowser from 'react-native-inappbrowser-reborn';

function SignupScreen() {
  const {t} = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const [email, setEmail] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [emailErr, setEmailErr] = useState('');
  const [passwordErr, setPasswordErr] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [ssoWarning, setSsoWarning] = useState('');
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [isSignupDisabled, setIsSignupDisabled] = useState(false);

  const handleEmailBlur = async () => {
    if (!email || !email.includes('@')) return;
    setSsoWarning('');
    setIsSignupDisabled(false);
    setIsCheckingEmail(true);
    try {
      const res = await checkEmailAction(email);
      if (res?.exists) {
        if (res.provider === 'google') {
          setSsoWarning(t('email_exists_google'));
          setIsSignupDisabled(true);
        } else if (res.provider === 'apple') {
          setSsoWarning(t('email_exists_apple'));
          setIsSignupDisabled(true);
        } else if (res.provider === 'cognito') {
          setSsoWarning(t('email_exists_cognito'));
          setIsSignupDisabled(true);
        }
      }
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const signup = async () => {
    setIsLoading(true);
    setErrorMsg('');
    const res = await registerAction(firstName, lastName, email, password);
    if (res.success) {
      navigation.navigate('Login', { verifyEmailToast: true });
    } else {
      setErrorMsg(res.message || t('signup_failed'));
    }
    setIsLoading(false);
  };

  const signupHandler = () => {
    if (isCheckingEmail || isSignupDisabled) return;
    if (!validateEmail(email)) {
      setEmailErr(t('email_not_valid'));
    } else if (!validatePassword(password)) {
      setPasswordErr(t('invalid_password'));
    } else {
      signup();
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
    const handleDeepLink = async ({url}: {url: string}) => {
      const code = url?.split('?code=')[1];
      if (!code) return;
      if (processedSsoCode.current === code) return;
      processedSsoCode.current = code;
      setIsLoading(true);
      setErrorMsg('');
      try {
        const res = await loginGoogleSSOAction(code);
        if (res.success) {
          setToken({
            id_token: res.data.id_token,
            refresh_token: res.data.refresh_token,
            access_token: res.data.access_token,
          });

          const [memberships, clubs, sports, profile, levels] = await Promise.all([
            userMembershipsAction(),
            userClubsAction(),
            getSportsAction(),
            userProfileAction(),
            getSportsLevelAction(),
          ]);

          if (clubs && clubs.filter((x: any) => x.confirmed == 1).length == 1) {
            const fid = clubs.find((x: any) => x.confirmed == 1).facilityId;
            const facility = await getFacilityAction(fid);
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
            Logger({data: pushErr, code: 'push registration'});
          }
          setIsLogin(true);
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

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollLayout>
        <View style={globalStyles.container}>
          <Pressable
            hitSlop={20}
            onPress={() => navigation.goBack()}
            style={{marginTop: normalize(16), alignSelf: 'flex-start'}}>
            <BackSvg />
          </Pressable>
          <View style={styles.logoContainer}>
            <LogoSvg />
            <Text style={styles.logoTxt}>{t('sign_up')}</Text>
          </View>

          {!!errorMsg && (
            <View
              style={{
                marginTop: normalize(16),
                marginBottom: normalize(16),
                padding: normalize(12),
                borderRadius: 8,
                backgroundColor: myColors.error95,
              }}>
              <Text style={{color: myColors.error, fontSize: normalize(14)}}>
                {errorMsg}
              </Text>
            </View>
          )}

          {!!ssoWarning && (
            <View
              style={{
                marginTop: normalize(16),
                marginBottom: normalize(16),
                padding: normalize(12),
                borderRadius: 8,
                backgroundColor: myColors.warning,
              }}>
              <Text style={{color: myColors.warningDark, fontSize: normalize(14)}}>
                {ssoWarning}
              </Text>
            </View>
          )}

          <View style={{gap: normalize(12), marginBottom: normalize(10)}}>
            <Input
              value={firstName}
              placeholder={t('name')}
              onChangeText={val => setFirstName(val)}
            />
            <Input
              value={lastName}
              placeholder={t('last_name')}
              onChangeText={val => setLastName(val)}
            />
            <Input
              value={email}
              errTxt={emailErr}
              placeholder={t('email')}
              onChangeText={val => {
                setEmail(val.trim());
                setEmailErr('');
                setSsoWarning('');
                setIsSignupDisabled(false);
              }}
              onBlur={handleEmailBlur}
            />
            <Input
              value={password}
              errTxt={passwordErr}
              isSecureTextEntry={true}
              placeholder={t('password')}
              onChangeText={val => {
                setPassword(val);
                setPasswordErr('');
              }}
            />
          </View>

          <Button
            title={t('sign_up')}
            isLoading={isLoading || isCheckingEmail}
            disabled={isSignupDisabled}
            onPress={signupHandler}
          />

          <Text style={{lineHeight: normalize(24)}}>
            <Text style={styles.generalTxt}>{t('b_terms_service')} </Text>
            <Text style={styles.actionTxt}>{t('terms_service')} </Text>
            <Text style={styles.generalTxt}>{t('and')} </Text>
            <Text style={styles.actionTxt}>{t('term_conditions')}.</Text>
          </Text>

          {/* <View style={styles.orContainer}>
                        <View style={globalStyles.line} />
                        <Text style={styles.orTxt}>{t('or')}</Text>
                        <View style={globalStyles.line} />
                    </View> */}

          <View style={{flexDirection: 'row', gap: normalize(8)}}>
            <Pressable
              disabled={isLoading}
              style={styles.gaContainer}
              onPress={() => ssoLoginHandler('google')}>
              <GoogleSvg />
              <Text style={styles.gaTxt}>{t('google')}</Text>
            </Pressable>

            <Pressable
              disabled={isLoading}
              style={styles.gaContainer}
              onPress={() => ssoLoginHandler('apple')}>
              <AppleSvg />
              <Text style={styles.gaTxt}>{t('apple')}</Text>
            </Pressable>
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

export default SignupScreen;
