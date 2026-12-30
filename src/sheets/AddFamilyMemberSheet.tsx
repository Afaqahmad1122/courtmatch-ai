import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActionSheet, { ScrollView, SheetManager, SheetProps } from 'react-native-actions-sheet';
import moment from 'moment';
import Toast, { ToastShowParams } from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import Input from '../components/TextInput';
import Button from '../components/Button';
import DateField from '../components/DateField';
import DropdownComponent, { DropdownItem } from '../components/DropdownComponent';
import FamilyInfoBox from '../components/FamilyInfoBox';
import { ChevronDownSvg, CrossSvg, LockPasswordSvg, MobileDeviceSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { genders } from '../constants/data';
import { useLanguageStyles } from '../constants/golobalStyle';
import { normalize } from '../utils/responsive';
import { validateEmail, validatePassword } from '../utils/functions';
import { addFamilyMemberAction, setFamilyMemberPasswordAction } from '../services/V1/actions';
import { SheetToast, showToastAfterClose } from '../components/ScoreSheet';

// memberType per the web app's addFamilyMembers contract: 1 = adult, 3 = child.
const familyRoles: DropdownItem<string>[] = [
  { value: 'Adult', label: 'Adult' },
  { value: 'Child', label: 'Child' },
];

const familyGenders = genders.filter(g => g.code !== 'N') as DropdownItem<string>[];

const errorMessage = (err: any, fallback: string) => {
  const message = err?.message;
  if (Array.isArray(message)) return message.join(', ');
  return typeof message === 'string' && message ? message : fallback;
};

function AddFamilyMemberSheet(props: SheetProps<'add-family-member-sheet'>) {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = useRef<View>(null);
  const [sheetTop, setSheetTop] = useState(0);

  const showToast = (params: ToastShowParams) => {
    if (!sheetRef.current) {
      Toast.show(params);
      return;
    }
    sheetRef.current.measureInWindow((_x, y) => {
      setSheetTop(y);
      Toast.show(params);
    });
  };
  const rowDirection = { flexDirection: langStyle.flexDirection };
  const membershipId = props.payload?.membershipId;
  const slots = props.payload?.slots;
  const onSuccess = props.payload?.onSuccess;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [familyRole, setFamilyRole] = useState<DropdownItem<string> | undefined>();
  const [gender, setGender] = useState<DropdownItem<string> | undefined>();
  const [dob, setDob] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [password, setPassword] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const isValid = firstName.trim() && lastName.trim() && familyRole && gender && dob;

  const handleDobChange = (date: string) => {
    setDob(date);
    if (!date) return;
    const role = moment().diff(moment(date, 'YYYY-MM-DD'), 'years') < 18 ? 'Child' : 'Adult';
    setFamilyRole(familyRoles.find(r => r.value === role));
  };

  const getValidationError = () => {
    if (email.trim() && !validateEmail(email.trim())) return 'Please enter a valid email address.';
    const isChild = familyRole?.value === 'Child';
    const childByAge = moment().diff(moment(dob, 'YYYY-MM-DD'), 'years') < 18;
    if (childByAge && !isChild) return 'This member is under 18 and can only be added as a Child.';
    if (!childByAge && isChild) return 'This member is 18 or older and cannot be added as a Child.';
    if (slots) {
      const free = isChild
        ? slots.childrenMax - slots.childrenUsed
        : slots.adultsMax - slots.adultsUsed;
      if (free <= 0) {
        return isChild
          ? `No available child slots. This membership allows ${slots.childrenMax} child(ren).`
          : `No available adult slots. This membership allows ${slots.adultsMax} adult(s).`;
      }
    }
    return null;
  };

  const handleSubmit = async () => {
    if (!isValid || !membershipId || isSubmitting) return;
    const validationError = getValidationError() ?? (password && !validatePassword(password) ? t('invalid_password') : null);
    if (validationError) {
      showToast({ type: 'error', text2: validationError });
      return;
    }
    setIsSubmitting(true);
    try {
      const res: any = await addFamilyMemberAction({
        membershipId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim() || undefined,
        memberType: familyRole!.value === 'Child' ? 3 : 1,
        phone: phone.trim() || undefined,
        birthDate: dob || undefined,
        gender: gender!.code as 'M' | 'F',
      });
      if (!res) {
        showToast({ type: 'error', text2: 'Failed to add family member' });
        return;
      }
      const name = res.firstName || firstName.trim();
      switch (res.response) {
        case 'already_own_membership':
          showToast({ type: 'error', text2: `${name} already has their own membership at this facility.` });
          return;
        case 'already_family_member':
          showToast({ type: 'error', text2: `${name} is already a family member of this membership.` });
          return;
        case 'already_own_other_membership':
          showToast({
            type: 'error',
            text2: `${name} already has their own family membership. They must first be removed from that family membership.`,
          });
          return;
        case 'already_other_family_member':
          showToast({
            type: 'error',
            text2: `${name} is already a family member of another family membership. They must first be removed from that family membership.`,
          });
          return;
        case 'invited':
          showToastAfterClose({
            type: 'success',
            text2: `Invitation sent to ${res.registerRequest?.email || email.trim()}. They need to sign up to join.`,
          });
          break;
        default:
          if (password && res.id) {
            try {
              await setFamilyMemberPasswordAction(Number(res.id), password);
            } catch (err: any) {
              showToastAfterClose({
                type: 'error',
                text2: `${name} was added, but the password could not be set: ${errorMessage(err, t('something_went_wrong'))}`,
              });
              onSuccess?.();
              SheetManager.hide('add-family-member-sheet');
              return;
            }
          }
          showToastAfterClose({ type: 'success', text2: `${name} has been added to your family membership!` });
      }
      onSuccess?.();
      SheetManager.hide('add-family-member-sheet');
    } catch (err: any) {
      showToast({ type: 'error', text2: errorMessage(err, t('something_went_wrong')) });
    } finally {
      setIsSubmitting(false);
    }
  };

  const maxSheetHeight = windowHeight - insets.top - normalize(24);

  return (
    <ActionSheet gestureEnabled isModal={false} keyboardHandlerEnabled>
      <View ref={sheetRef} collapsable={false} style={{ maxHeight: maxSheetHeight }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: normalize(24) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[styles.headerRow, rowDirection]}>
          <TitleText color={myColors.neutral30} weight={700} size={17}>
            {t('add_a_new_family_member')}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={() => SheetManager.hide('add-family-member-sheet')}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        {slots ? (
          <View style={[styles.slotsRow, rowDirection]}>
            <TitleText color={myColors.neutral30} weight={700} size={14}>
              Membership Slots:
            </TitleText>
            <TitleText color={myColors.neutral40} size={13}>
              {`Adults ${slots.adultsUsed}/${slots.adultsMax}`}
            </TitleText>
            <TitleText color={myColors.neutral40} size={13}>
              {`Children ${slots.childrenUsed}/${slots.childrenMax}`}
            </TitleText>
          </View>
        ) : null}

        <View style={styles.tabRowContainer}>
          <View style={[styles.tabRow, rowDirection]}>
            <View style={[styles.tabBtn, styles.tabBtnActive]}>
              <TitleText color={myColors.primary} weight={600} size={14}>
                {t('profile') || 'Profile'}
              </TitleText>
            </View>
            <View style={[styles.tabBtn, styles.tabBtnDisabled]}>
              <TitleText color={myColors.neutral60} weight={600} size={14}>
                {t('permissions') || 'Permissions'}
              </TitleText>
            </View>
            <View style={[styles.tabBtn, styles.tabBtnDisabled]}>
              <TitleText color={myColors.neutral60} weight={600} size={14}>
                {t('chat_access') || 'Chat Access'}
              </TitleText>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('personal_information') || 'Personal Information'}</Text>

        <Input
          value={firstName}
          onChangeText={setFirstName}
          placeholder={`${t('first_name') || 'First Name'} *`}
          containerStyle={styles.field}
        />
        <Input
          value={lastName}
          onChangeText={setLastName}
          placeholder={`${t('last_name') || 'Last Name'} *`}
          containerStyle={styles.field}
        />

        <View style={[styles.row, styles.field, rowDirection]}>
          <DropdownComponent
            labelInside
            data={familyRoles}
            value={familyRole}
            disabled={false}
            required
            label={t('family_role') || 'Family Role'}
            placeHolder={t('select_type') || 'Select type'}
            containerStyle={styles.half}
            onValueChange={setFamilyRole}
          />
          <DropdownComponent
            labelInside
            data={familyGenders}
            value={gender}
            disabled={false}
            required
            label={t('gender_competition') || 'Gender Competition'}
            placeHolder={t('select_gender_competition') || 'Select gender competition'}
            containerStyle={styles.half}
            onValueChange={setGender}
          />
        </View>

        <Input
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          placeholder={t('email_address') || 'Email Address'}
          containerStyle={styles.field}
        />
        <FamilyInfoBox
          style={{ marginTop: normalize(8) }}
          title={t('email_optional_for_family') || 'Email is optional for family members'}>
          {t('email_optional_for_family_desc') || 'You can add a family member without adding an email address.'}
        </FamilyInfoBox>

        <View style={styles.field}>
          <DateField
            labelInside
            value={dob}
            onChange={handleDobChange}
            required
            label={t('date_of_birth') || 'Date of Birth'}
            icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} />}
            maxDate={new Date().toISOString().slice(0, 10)}
          />
        </View>

        <Input
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder={t('phone_number') || 'Phone Number'}
          containerStyle={styles.field}
        />

        <Text style={[styles.sectionTitle, { marginTop: normalize(28) }]}>{t('sign_in_access') || 'Sign-in Access'}</Text>
        <View style={styles.deviceBox}>
          <View style={[styles.deviceRow, rowDirection]}>
            <MobileDeviceSvg width={normalize(24)} height={normalize(24)} />
            <TitleText color={myColors.neutral30} size={14} lh={24} weight={600} numberOfLines={0} style={{ flex: 1 }}>
              No password set yet
            </TitleText>
          </View>
          <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
            <Text style={styles.bold}>{firstName.trim() || t('family_member')}</Text>
            {" can't sign in until you set a password. They'll use your account email (or their CourtMatch ID) along with it."}
          </TitleText>
        </View>
        {showPasswordForm ? (
          <View style={styles.passwordBlock}>
            <Input
              value={password}
              onChangeText={setPassword}
              isSecureTextEntry
              placeholder="Create a Password"
              containerStyle={{ marginTop: 0 }}
            />
            <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
              Must be different from the password used by anyone else signing in with this email.
            </TitleText>
          </View>
        ) : (
          <Pressable style={[styles.secondaryBtn, rowDirection]} onPress={() => setShowPasswordForm(true)}>
            <LockPasswordSvg width={normalize(24)} height={normalize(24)} color={myColors.primary} />
            <TitleText color={myColors.primary} size={14} lh={24} weight={500}>
              Set Password
            </TitleText>
          </Pressable>
        )}
      </ScrollView>

      <View style={[styles.footerRow, rowDirection, { paddingBottom: Math.max(insets.bottom, normalize(10)) }]}>
        <Pressable
          style={styles.cancelBtn}
          onPress={() => SheetManager.hide('add-family-member-sheet')}>
          <TitleText color={myColors.primary} weight={700} size={14}>
            {t('cancel') || 'Cancel'}
          </TitleText>
        </Pressable>
        <Button
          title="Add Family Member"
          disabled={!isValid}
          isLoading={isSubmitting}
          style={styles.submitBtn}
          onPress={handleSubmit}
        />
      </View>
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 0, right: 0, top: -sheetTop, height: windowHeight }}>
          <SheetToast />
        </View>
      </View>
    </ActionSheet>
  );
}

export default AddFamilyMemberSheet;

const styles = StyleSheet.create({
  container: { flexShrink: 1, paddingHorizontal: normalize(16), paddingTop: normalize(16) },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRowContainer: { marginTop: normalize(16) },
  tabRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: normalize(4),
    overflow: 'hidden',
    backgroundColor: myColors.neutral95,
  },
  tabBtn: {
    height: normalize(44),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: myColors.primary99 },
  tabBtnDisabled: { opacity: 0.5 },
  slotsRow: { alignItems: 'center', gap: normalize(16), marginTop: normalize(16) },
  sectionTitle: {
    fontSize: normalize(16),
    color: myColors.neutral30,
    fontWeight: '700',
    marginTop: normalize(16),
  },
  field: { marginTop: normalize(14) },
  row: { flexDirection: 'row', gap: normalize(12) },
  half: { flex: 1 },
  deviceBox: {
    marginTop: normalize(8),
    gap: normalize(2),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
  },
  bold: { fontFamily: font[700], fontWeight: '700' },
  deviceRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(4) },
  passwordBlock: { gap: normalize(4), marginTop: normalize(8) },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    marginTop: normalize(8),
    height: normalize(40),
    borderRadius: normalize(4),
    backgroundColor: '#EDEDFF',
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
    flexDirection: 'row',
    height: normalize(48),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
  },
  submitBtn: {
    width: normalize(240),
    height: normalize(48),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    marginVertical: 0,
  },
});
