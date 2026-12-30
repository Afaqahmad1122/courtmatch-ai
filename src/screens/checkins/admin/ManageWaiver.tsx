import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { TextInput } from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import { normalize } from '../../../utils/responsive';
import { myColors } from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Button from '../../../components/Button';
import DateField from '../../../components/DateField';
import DropdownComponent, { DropdownItem } from '../../../components/DropdownComponent';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { useAppSelector } from '../../../redux/hooks';
import {
  getWaiverSettingsAction,
  createClubWaiverAction,
  updateClubWaiverAction,
} from '../../../services/V1/actions';
import { WaiverRuleType } from '../../../services/V1/request';

const RULE_OPTIONS: DropdownItem<string>[] = [
  { value: 'no_expiration', label: 'Never expires' },
  { value: 'per_check_in', label: 'Every check-in' },
  { value: 'first_check_in', label: 'Once per member' },
  { value: 'specific_date', label: 'Required after a specific date' },
];

export default function ManageWaiver() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const [waiverId, setWaiverId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [memberRule, setMemberRule] = useState<WaiverRuleType>('per_check_in');
  const [memberSpecificDate, setMemberSpecificDate] = useState('');
  const [guestRule, setGuestRule] = useState<WaiverRuleType>('per_check_in');
  const [guestSpecificDate, setGuestSpecificDate] = useState('');

  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!clubInfo?.id) return;
    setIsLoading(true);
    getWaiverSettingsAction({ clubId: clubInfo.id })
      .then(res => {
        const waiver = res?.clubWaiver;
        if (waiver) {
          setWaiverId(waiver.id);
          setName(waiver.name ?? '');
          setContent(waiver.content ?? '');
          setMemberRule(waiver.memberWaiverRule ?? 'per_check_in');
          setMemberSpecificDate(waiver.memberSpecificDate ?? '');
          setGuestRule(waiver.guestWaiverRule ?? 'per_check_in');
          setGuestSpecificDate(waiver.guestSpecificDate ?? '');
        }
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [clubInfo?.id]);

  const setError = (key: string, v: boolean) =>
    setErrors(prev => ({ ...prev, [key]: v }));

  const handleSubmit = async () => {
    const next: Record<string, boolean> = {};
    if (!name.trim()) next.name = true;
    if (!content.trim()) next.content = true;
    if (memberRule === 'specific_date' && !memberSpecificDate) next.memberSpecificDate = true;
    if (guestRule === 'specific_date' && !guestSpecificDate) next.guestSpecificDate = true;

    if (Object.keys(next).length) {
      setErrors(next);
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return;
    }

    const payload = {
      name: name.trim(),
      content: content.trim(),
      memberRule,
      memberSpecificDate: memberRule === 'specific_date' ? memberSpecificDate : undefined,
      guestRule,
      guestSpecificDate: guestRule === 'specific_date' ? guestSpecificDate : undefined,
    };

    setIsSubmitting(true);
    try {
      const res = waiverId
        ? await updateClubWaiverAction({ clubId: clubInfo?.id || 0, waiverId, data: payload })
        : await createClubWaiverAction({ clubId: clubInfo?.id || 0, data: payload });

      if (res) {
        Toast.show({
          type: 'success',
          text2: waiverId ? 'Waiver updated' : 'Waiver created',
        });
        navigation.goBack();
      }
    } catch (e) {
      Toast.show({ type: 'error', text2: t('error_occurred') || 'An error occurred' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title="Manage Waiver" icon="back" />
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: normalize(96) + insets.bottom }]}>
        <View style={styles.section}>
          <Text style={styles.label}>Waiver Name</Text>
          <TextInput
            value={name}
            onChangeText={v => {
              setName(v);
              setError('name', false);
            }}
            placeholder="e.g. General Liability Waiver"
            placeholderTextColor={myColors.neutral60}
            style={[styles.input, errors.name && styles.inputError]}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Waiver Content</Text>
          <TextInput
            value={content}
            onChangeText={v => {
              setContent(v);
              setError('content', false);
            }}
            placeholder="Full legal text shown to members and guests"
            placeholderTextColor={myColors.neutral60}
            multiline
            style={[styles.input, { height: normalize(180), textAlignVertical: 'top' }, errors.content && styles.inputError]}
          />
        </View>

        <View style={styles.section}>
          <DropdownComponent
            label="Member Requirement"
            data={RULE_OPTIONS}
            value={RULE_OPTIONS.find(x => x.value === memberRule)}
            onValueChange={item => setMemberRule(item.value as WaiverRuleType)}
            disabled={false}
            placeHolder="Select"
          />
        </View>
        {memberRule === 'specific_date' && (
          <View style={styles.section}>
            <DateField
              label="Required From"
              value={memberSpecificDate}
              onChange={v => {
                setMemberSpecificDate(v);
                setError('memberSpecificDate', false);
              }}
            />
            {errors.memberSpecificDate && (
              <Text style={styles.errorText}>Date is required</Text>
            )}
          </View>
        )}

        <View style={styles.section}>
          <DropdownComponent
            label="Guest Requirement"
            data={RULE_OPTIONS}
            value={RULE_OPTIONS.find(x => x.value === guestRule)}
            onValueChange={item => setGuestRule(item.value as WaiverRuleType)}
            disabled={false}
            placeHolder="Select"
          />
        </View>
        {guestRule === 'specific_date' && (
          <View style={styles.section}>
            <DateField
              label="Required From"
              value={guestSpecificDate}
              onChange={v => {
                setGuestSpecificDate(v);
                setError('guestSpecificDate', false);
              }}
            />
            {errors.guestSpecificDate && (
              <Text style={styles.errorText}>Date is required</Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Button
            title={waiverId ? 'Save' : 'Create'}
            onPress={handleSubmit}
            isLoading={isSubmitting || isLoading}
            disabled={isSubmitting || isLoading}
            style={{ marginVertical: 0, marginBottom: 10 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: myColors.white },
  content: { padding: normalize(16) },
  section: { marginBottom: normalize(20) },
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  input: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  inputError: { borderColor: '#BE123C' },
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(4),
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(10),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  cancelButton: {
    height: normalize(40),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
