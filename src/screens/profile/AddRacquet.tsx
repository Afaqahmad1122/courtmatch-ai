import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import TitleText from '../../components/TitleText';
import Input from '../../components/TextInput';
import Button from '../../components/Button';
import Toggle from '../../components/Toggle';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import CloseIcon from '../../assets/icons/svg/CloseIcon';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useAppSelector } from '../../redux/hooks';
import { createRacquetAction, updateRacquetAction } from '../../services/V1/actions';
import { ScreenProp } from '../../navigation/types';

const restringFrequencyOptions: DropdownItem<string>[] = [
  { value: '1w', label: 'Every 1 Week' },
  { value: '2w', label: 'Every 2 Weeks' },
  { value: '3w', label: 'Every 3 Weeks' },
  { value: '4w', label: 'Every 4 Weeks' },
];

const overgripFrequencyOptions: DropdownItem<string>[] = [
  { value: '1w', label: 'Every 1 Week' },
  { value: '2w', label: 'Every 2 Weeks' },
  { value: '3w', label: 'Every 3 Weeks' },
  { value: '4w', label: 'Every 4 Weeks' },
];

const AddRacquet = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const editingRacquet = route.params?.racquet;
  const isEdit = !!editingRacquet;
  const insets = useSafeAreaInsets();
  const globalStyles = useGlobalStyles();
  const langStyle = useLanguageStyles();
  const rowDirection = { flexDirection: langStyle.flexDirection };
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const [brand, setBrand] = useState(editingRacquet?.brand ?? '');
  const [model, setModel] = useState(editingRacquet?.model ?? '');
  const [nickname, setNickname] = useState(editingRacquet?.nickname ?? '');
  const [mainsString, setMainsString] = useState(editingRacquet?.mainsString ?? '');
  const [mainsTension, setMainsTension] = useState(editingRacquet?.mainsTension ?? '52');
  const [crossString, setCrossString] = useState(editingRacquet?.crossString ?? '');
  const [crossTension, setCrossTension] = useState(editingRacquet?.crossTension ?? '52');
  const [overgrip, setOvergrip] = useState(editingRacquet?.preferredGrip ?? '');
  const [restringFrequency, setRestringFrequency] = useState<DropdownItem<string> | undefined>(
    restringFrequencyOptions.find(o => o.value === editingRacquet?.restringFrequency) ??
      (isEdit ? undefined : restringFrequencyOptions.find(o => o.value === '3w')),
  );
  const [restringReminder, setRestringReminder] = useState(editingRacquet?.restringReminder ?? true);
  const [overgripFrequency, setOvergripFrequency] = useState<DropdownItem<string> | undefined>(
    overgripFrequencyOptions.find(o => o.value === editingRacquet?.overgripFrequency) ??
      (isEdit ? undefined : overgripFrequencyOptions.find(o => o.value === '2w')),
  );
  const [overgripReminder, setOvergripReminder] = useState(editingRacquet?.overgripReminder ?? true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isValid = brand.trim() && model.trim();

  const handleSubmit = async () => {
    if (!brand.trim() || !model.trim()) {
      Toast.show({ type: 'error', text2: t('brand_model_required') || 'Brand and model are required.' });
      return;
    }
    if (!userInfo?.userId || !clubInfo?.id) return;
    setIsSubmitting(true);
    try {
      const fields = {
        brand: brand.trim(),
        model: model.trim(),
        nickname: nickname.trim(),
        mainsString: mainsString.trim(),
        mainsTension: mainsTension.trim(),
        crossString: crossString.trim(),
        crossTension: crossTension.trim(),
        preferredGrip: overgrip.trim(),
        restringFrequency: restringFrequency?.value,
        restringReminder: restringFrequency?.value ? restringReminder : undefined,
        overgripFrequency: overgripFrequency?.value,
        overgripReminder: overgripFrequency?.value ? overgripReminder : undefined,
      };
      if (isEdit) {
        await updateRacquetAction({ id: editingRacquet.id, ...fields });
        Toast.show({ type: 'success', text2: t('racquet_updated') || 'Racquet updated' });
      } else {
        await createRacquetAction({ facilityId: clubInfo.id, ...fields });
        Toast.show({ type: 'success', text2: t('racquet_added') || 'Racquet added' });
      }
      navigation.goBack();
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: e?.response?.data?.message || t('something_went_wrong'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {isEdit ? t('edit_racquet') || 'Edit Racquet' : t('add_new_racquet') || 'Add New Racquet'}
        </Text>
        <Pressable style={styles.closeBtn} onPress={() => navigation.goBack()}>
          <CloseIcon width={normalize(14)} height={normalize(14)} color={myColors.white} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: normalize(24) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Input
          value={brand}
          onChangeText={setBrand}
          placeholder={`${t('brand') || 'Brand'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={model}
          onChangeText={setModel}
          placeholder={`${t('model') || 'Model'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('nickname_optional') || 'Nickname (Optional)'}
          containerStyle={styles.field}
        />

        <Text style={styles.sectionTitle}>{t('preferred_string') || 'Preferred String'}</Text>

        <Input
          value={mainsString}
          onChangeText={setMainsString}
          placeholder={`${t('mains_string') || 'Mains String'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={mainsTension}
          onChangeText={setMainsTension}
          keyboardType="numeric"
          placeholder={`${t('mains_tension_lb') || 'Mains Tension (lb)'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={crossString}
          onChangeText={setCrossString}
          placeholder={`${t('cross_string') || 'Cross String'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={crossTension}
          onChangeText={setCrossTension}
          keyboardType="numeric"
          placeholder={`${t('cross_tension_lb') || 'Cross Tension (lb)'} *`}
          containerStyle={styles.field}
        />

        <Text style={styles.sectionTitle}>{t('preferred_grip') || 'Preferred Grip'}</Text>

        <Input
          value={overgrip}
          onChangeText={setOvergrip}
          placeholder={`${t('overgrip') || 'Overgrip'} *`}
          containerStyle={styles.field}
        />

        <Text style={styles.sectionTitle}>{t('frequency') || 'Frequency'}</Text>

        <DropdownComponent
          labelInside
          data={restringFrequencyOptions}
          value={restringFrequency}
          disabled={false}
          label={t('restring_frequency') || 'Restring Frequency'}
          placeHolder={t('select_frequency') || 'Select frequency'}
          containerStyle={styles.field}
          onValueChange={setRestringFrequency}
        />
        <View style={[styles.reminderRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} weight={600}>
            {t('reminder') || 'Reminder'}
          </TitleText>
          <Toggle value={restringReminder} onValueChange={setRestringReminder} />
        </View>

        <DropdownComponent
          labelInside
          data={overgripFrequencyOptions}
          value={overgripFrequency}
          disabled={false}
          label={t('overgrip_frequency') || 'Overgrip Frequency'}
          placeHolder={t('select_frequency') || 'Select frequency'}
          containerStyle={styles.field}
          onValueChange={setOvergripFrequency}
        />
        <View style={[styles.reminderRow, rowDirection]}>
          <TitleText color={myColors.neutral30} size={14} weight={600}>
            {t('reminder') || 'Reminder'}
          </TitleText>
          <Toggle value={overgripReminder} onValueChange={setOvergripReminder} />
        </View>
      </ScrollView>

      <View style={[styles.footerRow, rowDirection, { paddingBottom: Math.max(insets.bottom, normalize(10)) }]}>
        <Pressable style={styles.cancelBtn} onPress={() => navigation.goBack()}>
          <TitleText color={myColors.primary} weight={700} size={14}>
            {t('cancel') || 'Cancel'}
          </TitleText>
        </Pressable>
        <Button
          title={isEdit ? t('save_changes') || 'Save Changes' : t('add_racquet') || 'Add Racquet'}
          disabled={!isValid}
          isLoading={isSubmitting}
          style={styles.submitBtn}
          onPress={handleSubmit}
        />
      </View>
    </SafeAreaView>
  );
};

export default AddRacquet;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  headerTitle: {
    fontSize: normalize(18),
    fontWeight: '700',
    lineHeight: normalize(24),
    color: myColors.neutral,
    flex: 1,
    marginRight: normalize(12),
  },
  closeBtn: {
    width: normalize(26),
    height: normalize(26),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: { flex: 1, paddingHorizontal: normalize(16), paddingTop: normalize(16) },
  sectionTitle: {
    fontSize: normalize(16),
    color: myColors.neutral30,
    fontWeight: '700',
    marginTop: normalize(24),
  },
  field: { marginTop: normalize(14) },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(14),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(12),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    backgroundColor: myColors.white,
  },
  cancelBtn: {
    height: normalize(48),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    width: normalize(200),
    height: normalize(48),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    marginVertical: 0,
  },
});
