import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import Input from './TextInput';
import MyHeader from './MyHeader';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

interface Props {
  password: string;
  onChangePassword: (value: string) => void;
  isVerifying: boolean;
  verifyError: string;
  onSubmit: () => void;
}

/** Blocking password prompt shown before an event reached via a shared enrollment link. */
const EventLinkPasswordGate: React.FC<Props> = ({
  password,
  onChangePassword,
  isVerifying,
  verifyError,
  onSubmit,
}) => {
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.safeArea}>
      <MyHeader icon="back" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{t('password_required')}</Text>
          <Text style={styles.desc}>{t('event_link_password_desc')}</Text>
          <View style={styles.form}>
            <Input
              value={password}
              onChangeText={onChangePassword}
              placeholder={t('password')}
              isSecureTextEntry
              errTxt={verifyError || undefined}
              containerStyle={styles.input}
            />
            <Button
              title={t('continue')}
              isLoading={isVerifying}
              onPress={onSubmit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: myColors.white },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: normalize(24),
    paddingBottom: normalize(48),
  },
  title: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(22),
    color: myColors.neutral30,
    textAlign: 'center',
  },
  desc: {
    marginTop: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(22),
    color: myColors.neutral60,
    textAlign: 'center',
  },
  form: { marginTop: normalize(24), gap: normalize(12) },
  input: {
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    justifyContent: 'center',
  },
});

export default EventLinkPasswordGate;
