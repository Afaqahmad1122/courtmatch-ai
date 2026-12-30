import React, { memo, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import { CloseSvg, TickSvg } from '../assets/icons';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { getReservationGuestErrors } from '../screens/checkins/guestUtils';
import { normalize } from '../utils/responsive';
import DropdownComponent from './DropdownComponent';
import Input from './TextInput';

export type GuestFormValues = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  genderCode: string;
};

export const EMPTY_GUEST_FORM: GuestFormValues = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  genderCode: '',
};

type FieldErrors = Partial<Record<'firstName' | 'lastName' | 'phone' | 'email', string>>;

type Props = {
  visible: boolean;
  initialValues?: GuestFormValues;
  genders: { code: string; description: string }[];
  onClose: () => void;
  onSubmit: (values: GuestFormValues) => void;
  validateEmail?: (email: string) => Promise<string | undefined> | string | undefined;
};

const GuestFormModal = ({
  visible,
  initialValues,
  genders,
  onClose,
  onSubmit,
  validateEmail,
}: Props) => {
  const { t } = useTranslation();
  const [values, setValues] = useState<GuestFormValues>(initialValues ?? EMPTY_GUEST_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isChecking, setIsChecking] = useState(false);
  const isCheckingRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setValues(initialValues ?? EMPTY_GUEST_FORM);
    setErrors({});
  }, [visible, initialValues]);

  const setField = (field: keyof GuestFormValues, value: string) => {
    setValues(prev => ({ ...prev, [field]: value }));
    setErrors(prev => (prev[field as keyof FieldErrors] ? { ...prev, [field]: undefined } : prev));
  };

  const handleConfirm = async () => {
    if (isCheckingRef.current) return;
    const trimmed: GuestFormValues = {
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
    };
    const fieldErrors = getReservationGuestErrors(trimmed);
    if (Object.values(fieldErrors).some(Boolean)) {
      setErrors({
        firstName: fieldErrors.firstName ? t(fieldErrors.firstName) : undefined,
        lastName: fieldErrors.lastName ? t(fieldErrors.lastName) : undefined,
        phone: fieldErrors.phone ? t(fieldErrors.phone) : undefined,
        email: fieldErrors.email ? t(fieldErrors.email) : undefined,
      });
      return;
    }
    isCheckingRef.current = true;
    setIsChecking(true);
    try {
      const emailError = await Promise.resolve(validateEmail?.(trimmed.email)).catch(() => undefined);
      if (emailError) {
        setErrors({ email: emailError });
        return;
      }
      onSubmit(trimmed);
    } finally {
      isCheckingRef.current = false;
      setIsChecking(false);
    }
  };

  const selectedGender = genders.find(g => g.code === values.genderCode);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.title}>{t('add_guest')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={10}
                onPress={onClose}
                style={styles.iconBtn}>
                <CloseSvg />
              </Pressable>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Add guest"
                disabled={isChecking}
                onPress={handleConfirm}
                style={[styles.confirmBtn, isChecking && styles.disabled]}>
                <TickSvg color={myColors.white} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.form}>
              <Input
                value={values.firstName}
                placeholder={t('first_name')}
                errTxt={errors.firstName}
                onChangeText={val => setField('firstName', val)}
              />
              <Input
                value={values.lastName}
                placeholder={t('last_name')}
                errTxt={errors.lastName}
                onChangeText={val => setField('lastName', val)}
              />
              <DropdownComponent
                disabled={false}
                data={genders.map(g => ({ value: g.code, label: g.description }))}
                value={
                  selectedGender
                    ? { value: selectedGender.code, label: selectedGender.description }
                    : undefined
                }
                onValueChange={selected => setField('genderCode', selected.value)}
                label={t('gender')}
                placeHolder={t('gender')}
              />
              <Input
                value={values.phone}
                keyboardType="phone-pad"
                placeholder={t('phone_number')}
                errTxt={errors.phone}
                onChangeText={val => setField('phone', val)}
              />
              <Input
                value={values.email}
                keyboardType="email-address"
                placeholder={t('email')}
                errTxt={errors.email}
                onChangeText={val => setField('email', val)}
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default memo(GuestFormModal);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000070',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(24),
    paddingBottom: normalize(32),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    marginBottom: normalize(16),
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  iconBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  form: { gap: normalize(12), paddingBottom: normalize(8) },
});
