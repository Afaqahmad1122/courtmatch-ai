import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import Button from '../components/Button';
import DropdownComponent, { DropdownItem } from '../components/DropdownComponent';
import { CrossSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { useLanguageStyles } from '../constants/golobalStyle';
import { normalize } from '../utils/responsive';
import {
  updateFamilyMemberAction,
  updateTemporaryFamilyMemberAction,
} from '../services/V1/actions';

// memberType per the web app's addFamilyMembers contract: 1 = adult, 3 = child.
const ALL_ROLES: DropdownItem<string>[] = [
  { value: 'Adult', label: 'Adult' },
  { value: 'Child', label: 'Child' },
];

function EditFamilyMemberSheet(props: SheetProps<'edit-family-member-sheet'>) {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const rowDirection = { flexDirection: langStyle.flexDirection };
  const member = props.payload?.member;
  const remainingAdults = props.payload?.remainingAdults;
  const remainingChildren = props.payload?.remainingChildren;
  const onSuccess = props.payload?.onSuccess;

  const currentRole = member?.memberType === 3 ? 'Child' : 'Adult';
  const [familyRole, setFamilyRole] = useState<DropdownItem<string> | undefined>(
    ALL_ROLES.find(r => r.value === currentRole),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const age = member?.birthDate ? moment().diff(moment(member.birthDate), 'years') : undefined;

  // Mirrors the web app's editModalDisabledMemberTypes: birthdate proves the
  // member's real age bracket (opposite role always disallowed); switching
  // into the other bracket additionally requires a free slot there. With no
  // birthdate the member is locked to their current role.
  const disabledRoles = useMemo(() => {
    const disabled: string[] = [];
    if (!member) return disabled;
    const isChildByAge = age !== undefined ? age < 18 : null;
    const currentlyChild = member.memberType === 3 || isChildByAge === true;
    const currentlyAdult = !currentlyChild;

    if (isChildByAge === true) {
      disabled.push('Adult');
      if (!currentlyChild && (remainingChildren ?? Infinity) < 1) disabled.push('Child');
    } else if (isChildByAge === false) {
      disabled.push('Child');
      if (!currentlyAdult && (remainingAdults ?? Infinity) < 1) disabled.push('Adult');
    } else if (currentlyChild) {
      disabled.push('Adult');
    } else {
      disabled.push('Child');
      if ((remainingAdults ?? Infinity) < 1) disabled.push('Adult');
    }
    return disabled;
  }, [member, age, remainingAdults, remainingChildren]);

  const availableRoles = ALL_ROLES.filter(r => !disabledRoles.includes(r.value));

  useEffect(() => {
    if (familyRole && disabledRoles.includes(familyRole.value)) {
      setFamilyRole(availableRoles[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabledRoles]);

  const handleSubmit = async () => {
    if (!familyRole || !member) return;
    if (disabledRoles.includes(familyRole.value)) {
      Toast.show({
        type: 'error',
        text1: t('role_not_allowed') || 'This role is not allowed for this member (check age and membership slots).',
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const memberType = familyRole.value === 'Child' ? 3 : 1;
      const call = member.temporary
        ? updateTemporaryFamilyMemberAction(member.id, memberType)
        : updateFamilyMemberAction(member.id, memberType);
      await call;
      Toast.show({ type: 'success', text2: t('family_member_updated') || 'Family member updated' });
      onSuccess?.();
      SheetManager.hide('edit-family-member-sheet');
    } catch {
      Toast.show({ type: 'error', text1: t('something_went_wrong') });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ActionSheet gestureEnabled isModal={false}>
      <View style={styles.container}>
        <View style={[styles.headerRow, rowDirection]}>
          <TitleText color={myColors.neutral30} weight={700} size={17}>
            {t('edit_family_member') || 'Edit family member'}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={() => SheetManager.hide('edit-family-member-sheet')}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        <TitleText color={myColors.neutral40} size={14} style={styles.field}>
          {`${t('editing') || 'Editing'}: `}
          <TitleText color={myColors.neutral30} size={14} weight={700}>
            {`${member?.firstName ?? ''} ${member?.lastName ?? ''}`.trim()}
          </TitleText>
        </TitleText>

        {age !== undefined ? (
          <TitleText color={myColors.neutral30} size={14} style={styles.field}>
            {`${age} ${t('yrs') || 'yrs'} (${currentRole === 'Child' ? (t('child') || 'Child') : (t('adult') || 'Adult')})`}
          </TitleText>
        ) : null}

        <DropdownComponent
          data={availableRoles}
          value={familyRole}
          disabled={false}
          required
          label={t('family_role') || 'Family Role'}
          placeHolder={t('select_type') || 'Select type'}
          containerStyle={styles.field}
          onValueChange={setFamilyRole}
        />

        <View style={[styles.footerRow, rowDirection]}>
          <Pressable
            style={styles.cancelBtn}
            onPress={() => SheetManager.hide('edit-family-member-sheet')}>
            <TitleText color={myColors.primary} weight={700} size={15}>
              {t('cancel') || 'Cancel'}
            </TitleText>
          </Pressable>
          <Button
            title={t('save') || 'Save'}
            disabled={!familyRole}
            isLoading={isSubmitting}
            style={styles.submitBtn}
            onPress={handleSubmit}
          />
        </View>
      </View>
    </ActionSheet>
  );
}

export default EditFamilyMemberSheet;

const styles = StyleSheet.create({
  container: { paddingHorizontal: normalize(16), paddingTop: normalize(16), paddingBottom: normalize(24) },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { marginTop: normalize(16) },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: normalize(20),
    marginTop: normalize(24),
  },
  cancelBtn: { height: normalize(48), justifyContent: 'center' },
  submitBtn: { minWidth: normalize(140), marginVertical: 0, paddingHorizontal: normalize(20) },
});
