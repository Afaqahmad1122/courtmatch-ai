import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

import styles from './style';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import Input from '../../components/TextInput';
import {myColors} from '../../constants/theme';
import {normalize} from '../../utils/responsive';
import {ScreenProp} from '../../navigation/types';
import {validateEmail} from '../../utils/functions';
import {AssuranceSvg, BackSvg} from '../../assets/icons';
import {bookDemoAction} from '../../services/V1/actions';
import ScrollLayout from '../../components/ScrollLayout';
import {useGlobalStyles} from '../../constants/golobalStyle';
import LoadingOverlay from '../../components/loading/LoadingOverlay';

function BookDemoScreen() {
  const {t} = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [details, setDetails] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [firstNameErr, setFirstNameErr] = useState('');
  const [lastNameErr, setLastNameErr] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [phoneErr, setPhoneErr] = useState('');
  const [companyErr, setCompanyErr] = useState('');

  const validate = () => {
    let ok = true;
    if (!firstName.trim()) {
      setFirstNameErr(t('please_fill_all_fields'));
      ok = false;
    }
    if (!lastName.trim()) {
      setLastNameErr(t('please_fill_all_fields'));
      ok = false;
    }
    if (!validateEmail(email)) {
      setEmailErr(t('email_not_valid'));
      ok = false;
    }
    if (!phone.trim()) {
      setPhoneErr(t('phone_required'));
      ok = false;
    }
    if (!company.trim()) {
      setCompanyErr(t('company_required'));
      ok = false;
    }
    return ok;
  };

  const submitHandler = async () => {
    if (!validate()) return;
    setIsLoading(true);
    const res = await bookDemoAction({
      firstName,
      lastName,
      email,
      phone,
      company,
      details,
    });
    setIsLoading(false);
    if (res) {
      setSubmitted(true);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <LoadingOverlay visible={isLoading} />

      <ScrollLayout>
        <View style={globalStyles.container}>
          <Pressable
            hitSlop={20}
            onPress={() => navigation.goBack()}
            style={{marginTop: normalize(16), alignSelf: 'flex-start'}}>
            <BackSvg />
          </Pressable>

          <Text style={demoStyles.heroTitle}>
            {t('demo_hero_prefix')}
            <Text style={{color: myColors.primary}}>{t('demo_hero_highlight')}</Text>
          </Text>
          <Text style={demoStyles.subtitle}>{t('book_demo_subtitle')}</Text>

          <View style={demoStyles.pills}>
            {[
              t('demo_assurance_1'),
              t('demo_assurance_2'),
              t('demo_assurance_3'),
            ].map((txt, i) => (
              <View key={i} style={demoStyles.pill}>
                <AssuranceSvg width={normalize(24)} height={normalize(24)} />
                <Text style={demoStyles.pillTxt}>{txt}</Text>
              </View>
            ))}
          </View>

          {submitted ? (
            <View style={demoStyles.successBox}>
              <Text style={demoStyles.successTitle}>
                {t('demo_success_title')}
              </Text>
              <Text style={demoStyles.successDesc}>{t('demo_success_desc')}</Text>
            </View>
          ) : (
            <>
              <View style={{gap: normalize(12), marginBottom: normalize(10)}}>
                <Input
                  value={firstName}
                  errTxt={firstNameErr}
                  placeholder={t('first_name')}
                  onChangeText={val => {
                    setFirstName(val);
                    setFirstNameErr('');
                  }}
                />
                <Input
                  value={lastName}
                  errTxt={lastNameErr}
                  placeholder={t('last_name')}
                  onChangeText={val => {
                    setLastName(val);
                    setLastNameErr('');
                  }}
                />
                <Input
                  value={email}
                  errTxt={emailErr}
                  keyboardType="email-address"
                  placeholder={t('email')}
                  onChangeText={val => {
                    setEmail(val.trim());
                    setEmailErr('');
                  }}
                />
                <Input
                  value={phone}
                  errTxt={phoneErr}
                  keyboardType="phone-pad"
                  placeholder={t('phone')}
                  onChangeText={val => {
                    setPhone(val);
                    setPhoneErr('');
                  }}
                />
                <Input
                  value={company}
                  errTxt={companyErr}
                  placeholder={t('company_club_name')}
                  onChangeText={val => {
                    setCompany(val);
                    setCompanyErr('');
                  }}
                />
                <Input
                  value={details}
                  placeholder={t('demo_details_placeholder')}
                  onChangeText={val => setDetails(val)}
                />
              </View>

              <Button
                title={t('submit')}
                isLoading={isLoading}
                onPress={submitHandler}
              />
            </>
          )}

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

const demoStyles = StyleSheet.create({
  heroTitle: {
    textAlign: 'center',
    fontFamily: font[800],
    fontSize: normalize(32),
    lineHeight: normalize(40),
    color: '#302F37',
    marginTop: normalize(16),
  },
  subtitle: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(16),
    color: '#302F37',
    lineHeight: normalize(24),
    marginTop: normalize(12),
    marginBottom: normalize(20),
  },
  pills: {
    gap: normalize(16),
    alignItems: 'center',
    marginBottom: normalize(24),
  },
  pill: {
    gap: normalize(12),
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    height: normalize(48),
    paddingHorizontal: normalize(20),
    backgroundColor: myColors.white,
    shadowColor: myColors.primary,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.08,
    shadowRadius: 32,
    elevation: 2,
  },
  pillTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  successBox: {
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: normalize(24),
    paddingHorizontal: normalize(16),
    backgroundColor: '#D5F5ED',
  },
  successTitle: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(14),
    color: '#125342',
    marginBottom: normalize(4),
  },
  successDesc: {
    textAlign: 'center',
    fontFamily: font[400],
    fontSize: normalize(14),
    color: '#125342',
  },
});

export default BookDemoScreen;
