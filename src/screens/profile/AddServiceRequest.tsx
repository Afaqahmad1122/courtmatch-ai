import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { SheetManager } from 'react-native-actions-sheet';
import TitleText from '../../components/TitleText';
import Input from '../../components/TextInput';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import CloseIcon from '../../assets/icons/svg/CloseIcon';
import { PlusSvg, ChevronDownSvg } from '../../assets/icons';
import InfoMarkIcon from '../../assets/icons/svg/InfoMarkIcon';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useAppSelector } from '../../redux/hooks';
import { createServiceRequestAction, updateServiceRequestAction } from '../../services/V1/actions';
import { ScreenProp } from '../../navigation/types';

const AddServiceRequest = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const globalStyles = useGlobalStyles();
  const langStyle = useLanguageStyles();
  const rowDirection = { flexDirection: langStyle.flexDirection };
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const racquets: any[] = route.params?.racquets?.length
    ? route.params.racquets
    : route.params?.racquet
    ? [route.params.racquet]
    : [];
  const editingRequest = route.params?.request;
  const isEdit = !!editingRequest;

  const [selectedRacquet, setSelectedRacquet] = useState<any>(route.params?.racquet ?? racquets[0]);

  const [requestedRestring, setRequestedRestring] = useState(
    editingRequest ? !!editingRequest.requestedRestring : true,
  );
  const [mainsString, setMainsString] = useState(
    editingRequest?.mainsString ?? selectedRacquet?.mainsString ?? '',
  );
  const [mainsTension, setMainsTension] = useState(
    editingRequest?.mainsTension ?? selectedRacquet?.mainsTension ?? '',
  );
  const [crossString, setCrossString] = useState(
    editingRequest?.crossString ?? selectedRacquet?.crossString ?? '',
  );
  const [crossTension, setCrossTension] = useState(
    editingRequest?.crossTension ?? selectedRacquet?.crossTension ?? '',
  );
  const [requestedOvergrip, setRequestedOvergrip] = useState(
    editingRequest ? !!editingRequest.requestedOvergrip : false,
  );
  const [overgripType, setOvergripType] = useState(
    editingRequest?.overgripType ?? selectedRacquet?.preferredGrip ?? '',
  );
  const [notes, setNotes] = useState(editingRequest?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isValid = requestedRestring || requestedOvergrip;

  const handleSelectRacquet = () => {
    if (racquets.length < 2) return;
    SheetManager.show('select-racquet-sheet', {
      payload: {
        racquets: racquets.map(r => ({
          id: String(r.id),
          name: [r.brand, r.model].filter(Boolean).join(' ') || r.nickname || t('racquet') || 'Racquet',
          subtitle: r.nickname || '',
          badgeLabel: '',
          badgeVariant: 'fresh',
          mains: r.mainsString || '',
          crosses: r.crossString || '',
          frequency: r.restringFrequency || '',
        })) as any,
        selectedId: selectedRacquet ? String(selectedRacquet.id) : undefined,
        onSelect: (picked: any) => {
          const full = racquets.find(r => String(r.id) === picked.id);
          if (full) setSelectedRacquet(full);
        },
      },
    });
  };

  const handleSubmit = async () => {
    if (!isValid) {
      Toast.show({
        type: 'error',
        text2: t('select_at_least_one_service') || 'Select at least one service.',
      });
      return;
    }
    if (isEdit ? !editingRequest?.id : !selectedRacquet?.id || !clubInfo?.id) {
      Toast.show({
        type: 'error',
        text2: t('something_went_wrong') || 'Something went wrong',
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const fields = {
        requestedRestring,
        mainsString: mainsString.trim(),
        mainsTension: mainsTension.trim(),
        crossString: crossString.trim(),
        crossTension: crossTension.trim(),
        requestedOvergrip,
        overgripType: overgripType.trim(),
        notes: notes.trim(),
      };
      if (isEdit) {
        await updateServiceRequestAction({ id: editingRequest.id, ...fields });
        Toast.show({ type: 'success', text2: t('service_request_updated') || 'Service request updated' });
      } else {
        await createServiceRequestAction({ racquetId: selectedRacquet.id, facilityId: clubInfo.id, ...fields });
        Toast.show({ type: 'success', text2: t('service_request_submitted') || 'Service request submitted' });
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
          {isEdit ? t('edit_service_request') || 'Edit Service Request' : t('add_new_service_request') || 'Add New Service Request'}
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
        <View style={[styles.selectRacquetHeaderRow, rowDirection]}>
          <TitleText color={myColors.neutral30} weight={700} size={14}>
            {t('select_racquet') || 'Select Racquet'}
          </TitleText>
          <Pressable
            style={[styles.addRacquetLink, rowDirection]}
            onPress={() => navigation.navigate('AddRacquet')}>
            <PlusSvg color={myColors.primary} width={normalize(14)} height={normalize(14)} />
            <TitleText color={myColors.primary} weight={700} size={13}>
              {t('add_new_racquet') || 'Add New Racquet'}
            </TitleText>
          </Pressable>
        </View>
        <Pressable
          style={styles.selectRacquetField}
          disabled={racquets.length < 2}
          onPress={handleSelectRacquet}>
          <TitleText color={myColors.neutral60} size={11} weight={500}>
            {t('racquet') || 'Racquet'}
          </TitleText>
          <View style={[styles.selectRacquetValueRow, rowDirection]}>
            <TitleText color={myColors.neutral40} size={14}>
              {[selectedRacquet?.brand, selectedRacquet?.model].filter(Boolean).join(' ') ||
                selectedRacquet?.nickname ||
                t('racquet') ||
                'Racquet'}
            </TitleText>
            {racquets.length > 1 && (
              <ChevronDownSvg width={normalize(18)} height={normalize(18)} color={myColors.primary} />
            )}
          </View>
        </Pressable>

        <Checkbox
          label={t('restring') || 'Restring'}
          checked={requestedRestring}
          onPress={() => setRequestedRestring(v => !v)}
          labelStyle={styles.checkboxLabel}
        />

        {requestedRestring && (
          <>
            <Input
              value={mainsString}
              onChangeText={setMainsString}
              placeholder={`${t('mains_string') || 'Mains String'}* (${t('mains_string_example') || 'e.g. Luxilon ALU Power'})`}
              containerStyle={styles.field}
            />
            <Input
              value={mainsTension}
              onChangeText={setMainsTension}
              keyboardType="numeric"
              placeholder={`${t('mains_tension_lb') || 'Mains Tension (lb)'}*`}
              containerStyle={styles.field}
            />
            <Input
              value={crossString}
              onChangeText={setCrossString}
              placeholder={`${t('cross_string') || 'Cross String'}* (${t('cross_string_example') || 'e.g. Wilson NXT'})`}
              containerStyle={styles.field}
            />
            <Input
              value={crossTension}
              onChangeText={setCrossTension}
              keyboardType="numeric"
              placeholder={`${t('cross_tension_lb') || 'Cross Tension (lb)'}*`}
              containerStyle={styles.field}
            />
          </>
        )}

        <Checkbox
          label={t('fresh_overgrip') || 'Fresh Overgrip'}
          checked={requestedOvergrip}
          onPress={() => setRequestedOvergrip(v => !v)}
          labelStyle={styles.checkboxLabel}
          style={styles.overgripCheckbox}
        />

        {requestedOvergrip && (
          <Input
            value={overgripType}
            onChangeText={setOvergripType}
            placeholder={`${t('overgrip') || 'Overgrip'} * (${t('overgrip_example') || 'e.g. Tourna Grip XL'})`}
            containerStyle={styles.field}
          />
        )}

        <Text style={styles.sectionTitle}>{t('notes_for_stringer') || 'Notes for the stringer (optional)'}</Text>
        <Input
          value={notes}
          onChangeText={setNotes}
          placeholder={t('add_your_note') || 'Add your note'}
          multiline
          containerStyle={StyleSheet.flatten([styles.field, styles.notesField])}
        />

        <View style={styles.infoBox}>
          <InfoMarkIcon width={normalize(6)} height={normalize(18)} style={styles.infoIcon} />
          <TitleText color={myColors.neutral40} size={13} numberOfLines={0} style={styles.infoText}>
            {t('racquet_drop_off_note') ||
              "Drop your racquet off at front desk once you've submitted — front desk can check it in from there."}
          </TitleText>
        </View>

        <TitleText color={myColors.neutral30} weight={700} size={18} style={styles.checkoutTitle}>
          {t('checkout') || 'Checkout'}
        </TitleText>
        <View style={styles.checkoutDivider} />

        {requestedRestring && (
          <View style={[styles.checkoutRow, rowDirection]}>
            <TitleText color={myColors.neutral40} size={14}>
              {t('restring') || 'Restring'}
            </TitleText>
            <TitleText color={myColors.neutral40} size={14}>
              {t('awaiting_price') || 'Awaiting Price'}
            </TitleText>
          </View>
        )}
        {requestedOvergrip && (
          <View style={[styles.checkoutRow, rowDirection]}>
            <TitleText color={myColors.neutral40} size={14}>
              {t('overgrip') || 'Overgrip'}
            </TitleText>
            <TitleText color={myColors.neutral40} size={14}>
              {t('awaiting_price') || 'Awaiting Price'}
            </TitleText>
          </View>
        )}
        <View style={[styles.checkoutRow, rowDirection]}>
          <TitleText color={myColors.neutral30} weight={700} size={14}>
            {t('total') || 'Total'}
          </TitleText>
          <TitleText color={myColors.neutral40} weight={700} size={14}>
            {t('awaiting_price') || 'Awaiting Price'}
          </TitleText>
        </View>
      </ScrollView>

      <View style={[styles.footerRow, rowDirection, { paddingBottom: Math.max(insets.bottom, normalize(20)) }]}>
        <Pressable style={styles.cancelBtn} onPress={() => navigation.goBack()}>
          <TitleText color={myColors.primary} weight={700} size={14}>
            {t('cancel') || 'Cancel'}
          </TitleText>
        </Pressable>
        <Button
          title={isEdit ? t('save_changes') || 'Save Changes' : t('submit_request') || 'Submit Request'}
          disabled={!isValid}
          isLoading={isSubmitting}
          style={styles.submitBtn}
          onPress={handleSubmit}
        />
      </View>
    </SafeAreaView>
  );
};

export default AddServiceRequest;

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
  container: { flex: 1, paddingHorizontal: normalize(16), paddingTop: normalize(8) },
  selectRacquetHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(16),
  },
  addRacquetLink: {
    alignItems: 'center',
    gap: normalize(4),
  },
  selectRacquetField: {
    width: '100%',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingTop: normalize(6),
    paddingBottom: normalize(6),
    backgroundColor: myColors.neutral95,
    marginTop: normalize(8),
  },
  selectRacquetValueRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: normalize(14),
    color: myColors.neutral30,
    fontWeight: '700',
    marginTop: normalize(20),
    marginBottom: normalize(4),
  },
  field: { marginTop: normalize(14) },
  notesField: { minHeight: normalize(80) },
  checkboxLabel: {
    fontSize: normalize(16),
    fontWeight: '700',
    color: myColors.neutral30,
  },
  overgripCheckbox: { marginTop: normalize(8) },
  infoBox: {
    flexDirection: 'row',
    gap: normalize(8),
    marginTop: normalize(20),
    borderRadius: normalize(8),
    padding: normalize(12),
    backgroundColor: myColors.toastInfoBg,
  },
  infoIcon: { marginTop: normalize(3) },
  infoText: { flex: 1 },
  checkoutTitle: { marginTop: normalize(24) },
  checkoutDivider: {
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: myColors.neutral90,
    marginVertical: normalize(8),
  },
  checkoutRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(6),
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
    flex: 1,
    height: normalize(48),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    marginVertical: 0,
    marginLeft: normalize(12),
  },
});
