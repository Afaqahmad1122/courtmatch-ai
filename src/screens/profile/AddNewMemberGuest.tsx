import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardTypeOptions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import moment from 'moment';

import MyHeader from '../../components/MyHeader';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import Toggle from '../../components/Toggle';
import DateField from '../../components/DateField';
import DropdownComponent, { DropdownItem } from '../../components/DropdownComponent';
import Plus from '../../assets/icons/svg/Plus';
import { MinusSvg, ChevronDownSvg, CloseSvg } from '../../assets/icons';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { normalize } from '../../utils/responsive';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import { useAppSelector } from '../../redux/hooks';
import { genders, allSportsData } from '../../constants/data';
import { getSportColors } from '../../constants/sportColors';
import { getGuestInitials } from '../checkins/guestUtils';
import homeStyles from '../home/style';
import { createGuestMemberAction, getFacilityAction } from '../../services/V1/actions';
import { StackNavigatorParamList, ScreenProp } from '../../navigation/types';

const CLUB_MEMBER_ROLE_ID = 5;
const CLUB_GUEST_MEMBER_ROLE_ID = 11;

interface LabeledFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}

const LabeledField: React.FC<LabeledFieldProps> = ({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
}) => (
  <View style={styles.fieldBox}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      autoCapitalize={autoCapitalize}
      placeholderTextColor={myColors.neutral60}
      style={styles.fieldValue}
    />
  </View>
);

interface PlainFieldProps {
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: KeyboardTypeOptions;
}

const PlainField: React.FC<PlainFieldProps> = ({
  placeholder,
  value,
  onChangeText,
  keyboardType,
}) => (
  <View style={styles.plainFieldBox}>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      keyboardType={keyboardType}
      placeholderTextColor={myColors.neutral60}
      style={styles.plainFieldValue}
    />
  </View>
);

type SportOption = { id: number; name: string };

type SportVisual = {
  label: string;
  activeColor: string;
  inactiveBg: string;
  borderColor: string;
  placeholderKey?: string;
};

const AddNewMemberGuest: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const route =
    useRoute<RouteProp<StackNavigatorParamList, 'AddNewMemberGuest'>>();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const { userClubs } = useAppSelector(state => state.userReducer);
  const { clubInfo, sports, sportsLevel } = useAppSelector(
    state => state.clubReducer,
  );

  const [saving, setSaving] = useState(false);
  const [memberType, setMemberType] = useState<'member' | 'guest'>('member');
  const isGuest = memberType === 'guest';

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [isOfflineMember, setIsOfflineMember] = useState(false);
  const [phone, setPhone] = useState('');
  const [genderCompetition, setGenderCompetition] = useState<DropdownItem<string> | undefined>();
  const [dob, setDob] = useState('');
  const [isChild, setIsChild] = useState(false);

  const [role, setRole] = useState<DropdownItem<string> | undefined>();
  const [clubMemberId, setClubMemberId] = useState('');
  const [membership, setMembership] = useState<DropdownItem<string> | undefined>();
  const [membershipEnd, setMembershipEnd] = useState('');

  const [address, setAddress] = useState('');
  const [sendInvitationEmail, setSendInvitationEmail] = useState(true);

  const sportCatalog: SportOption[] = useMemo(() => {
    if (sports && sports.length) {
      return sports.map((s: any) => ({ id: Number(s.id), name: s.name }));
    }
    return allSportsData.map(s => ({ id: s.id, name: t(s.title) }));
  }, [sports, t]);

  const defaultTennisId = useMemo(() => {
    const tennis = sportCatalog.find(s => s.name?.toLowerCase() === 'tennis');
    return tennis ? tennis.id : sportCatalog[0]?.id;
  }, [sportCatalog]);

  const [selectedSportIds, setSelectedSportIds] = useState<number[]>(() =>
    defaultTennisId != null ? [defaultTennisId] : [],
  );
  const [skillLevelBySport, setSkillLevelBySport] = useState<
    Record<number, DropdownItem<string> | undefined>
  >({});

  const getSportVisual = (sportId: number, name: string): SportVisual => {
    const meta = allSportsData.find(s => s.id === sportId);
    const fallback = getSportColors(sportId);
    return {
      label: meta ? t(meta.title) : name,
      activeColor: meta?.activeColor ?? fallback.text,
      inactiveBg: meta?.inActiveColor ?? fallback.bg,
      borderColor: meta?.border ?? myColors.neutral90,
      placeholderKey: meta?.placeHolder,
    };
  };

  const addSport = (id: number) =>
    setSelectedSportIds(prev => (prev.includes(id) ? prev : [...prev, id]));

  const removeSport = (id: number) => {
    setSelectedSportIds(prev => prev.filter(x => x !== id));
    setSkillLevelBySport(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // Only an existing Club Admin can hand out the Club Admin role from here —
  // otherwise anyone with just enough access to reach this "reserve for"
  // create-member flow (e.g. front-desk ManageReservation capability) could
  // create a brand-new account with full facility admin rights.
  const currentClub = userClubs?.find((x: any) => x.facilityId == clubInfo?.id);
  const currentUserIsAdmin = currentClub?.roleId === 4 || currentClub?.roleId === 8;

  const roleOptions: DropdownItem<string>[] = [
    { value: 'member', id: CLUB_MEMBER_ROLE_ID, label: t('member') },
    { value: 'instructor', id: 9, label: t('instructor') },
    ...(currentUserIsAdmin
      ? [{ value: 'club_admin', id: 4, label: t('club_admin') }]
      : []),
  ];

  const genderOptions: DropdownItem<string>[] = genders.map((g, i) => ({
    value: g.code,
    id: i,
    label: g.label,
  }));

  const [membershipPlans, setMembershipPlans] = useState<any[]>([]);

  useEffect(() => {
    if (!clubInfo?.id) return;
    getFacilityAction(clubInfo.id).then((res: any) => {
      setMembershipPlans(res?.memberships ?? []);
    });
  }, [clubInfo?.id]);

  const membershipOptions: DropdownItem<string>[] = [
    { value: '0', id: 0, label: t('no_membership') },
    ...membershipPlans.map((m: any) => ({
      value: String(m.id),
      id: m.id,
      label: m.name,
    })),
  ];


  const renderRadio = (
    value: 'member' | 'guest',
    label: string,
    current: string,
    onSelect: (v: 'member' | 'guest') => void,
  ) => (
    <Pressable
      key={value}
      style={[styles.radioRow, { flexDirection: langStyle.flexDirection }]}
      onPress={() => onSelect(value)}>
      <View style={[styles.radio, current === value && styles.radioSelected]}>
        {current === value ? <View style={styles.radioDot} /> : null}
      </View>
      <Text style={styles.radioLabel}>{label}</Text>
    </Pressable>
  );

  const handleSave = async () => {
    if (!firstName.trim()) {
      Toast.show({ type: 'error', text2: t('first_name_required') });
      return;
    }
    if (!email.trim()) {
      Toast.show({ type: 'error', text2: t('email_required') });
      return;
    }
    const roleId =
      memberType === 'guest'
        ? CLUB_GUEST_MEMBER_ROLE_ID
        : Number(role?.id ?? CLUB_MEMBER_ROLE_ID);
    const primaryLevel = selectedSportIds
      .map(id => skillLevelBySport[id]?.id)
      .find(id => id != null);
    setSaving(true);
    try {
      const res: any = await createGuestMemberAction(
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          gender: genderCompetition?.value || undefined,
          facilityId: clubInfo?.id,
          roleId,
          isChild: isChild ? 1 : 0,
          ...(dob ? { birthDate: dob } : {}),
          ...(clubMemberId.trim() ? { memberId: clubMemberId.trim() } : {}),
          ...(membership?.id ? { membershipId: Number(membership.id) } : {}),
          ...(membershipEnd
            ? {
                membershipEndTimeUnix: moment(
                  membershipEnd,
                  'YYYY-MM-DD',
                ).unix(),
              }
            : {}),
          ...(primaryLevel != null ? { levelId: Number(primaryLevel) } : {}),
          ...(address.trim() ? { address: { line1: address.trim() } } : {}),
        },
        clubInfo?.id,
      );
      if (!res) {
        Toast.show({ type: 'error', text2: t('error_occurred') });
        return;
      }
      const newId = res?.id ?? res?.userId ?? res?.data?.id ?? res?.data?.userId;
      Toast.show({
        type: 'success',
        text2: isGuest ? t('guest_added') : t('member_added'),
      });
      route.params?.onCreated?.({
        id: newId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        gender: genderCompetition?.value
          ? { code: genderCompetition.value }
          : undefined,
        isNew: true,
        isGuest,
        membershipLabel: membership?.id ? membership.label : undefined,
      });
      navigation.goBack();
    } catch (e: any) {
      const message =
        e?.message || e?.errors?.error || e?.error || t('error_occurred');
      Toast.show({ type: 'error', text2: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader
        title={t('add_new_member_guest')}
        containerStyle={styles.headerContainer}
        rightNode={
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <CloseSvg width={normalize(28)} height={normalize(28)} />
          </Pressable>
        }
      />

      <View style={[styles.radioGroup, { flexDirection: langStyle.flexDirection }]}>
        {renderRadio('member', t('member'), memberType, setMemberType)}
        {renderRadio('guest', t('guest'), memberType, setMemberType)}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('personal_information')}</Text>

          {!isGuest ? (
            <View style={[styles.avatarRow, { flexDirection: langStyle.flexDirection }]}>
              <View style={styles.avatar}>
                <Text style={styles.avatarTxt}>{getGuestInitials(firstName, lastName)}</Text>
              </View>
              <Pressable style={styles.avatarBtn} onPress={() => {}}>
                <Text style={styles.uploadTxt}>{t('upload_image')}</Text>
              </Pressable>
              <Pressable style={styles.avatarBtn} onPress={() => {}}>
                <Text style={styles.removeTxt}>{t('remove_image')}</Text>
              </Pressable>
            </View>
          ) : null}

          <LabeledField label={t('name')} value={firstName} onChangeText={setFirstName} />
          <LabeledField label={t('last_name')} value={lastName} onChangeText={setLastName} />
          <LabeledField
            label={t('email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {!isGuest ? (
            <Checkbox
              checked={isOfflineMember}
              onPress={() => setIsOfflineMember(v => !v)}
              label={`${t('no_email_create_as')} ${t('offline_member')}`}
              style={styles.checkboxRow}
            />
          ) : null}

          {isGuest ? (
            <LabeledField
              label={t('phone')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          ) : (
            <PlainField
              placeholder={t('phone')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          )}

          {!isGuest ? (
            <DropdownComponent
              labelInside
              disabled={false}
              label={t('gender_competition')}
              placeHolder={t('select')}
              data={genderOptions}
              value={genderCompetition}
              onValueChange={setGenderCompetition}
            />
          ) : null}

          <DateField
            labelInside
            label={t('date_of_birth')}
            value={dob}
            onChange={setDob}
            maxDate={moment().format('YYYY-MM-DD')}
            icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} />}
          />

          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{t('is_a_child')}</Text>
            <Toggle value={isChild} onValueChange={setIsChild} />
          </View>
        </View>

        {!isGuest ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('membership')}</Text>

          <DropdownComponent
            labelInside
            disabled={false}
            label={t('members_role')}
            placeHolder={t('select')}
            data={roleOptions}
            value={role}
            onValueChange={setRole}
          />

          <LabeledField
            label={t('club_member_id')}
            value={clubMemberId}
            onChangeText={setClubMemberId}
            keyboardType="number-pad"
          />

          <DropdownComponent
            labelInside
            disabled={false}
            label={t('membership')}
            placeHolder={t('no_membership')}
            data={membershipOptions}
            value={membership}
            onValueChange={setMembership}
          />

          <DateField
            labelInside
            label={t('membership_expiration_date')}
            value={membershipEnd}
            onChange={setMembershipEnd}
            icon={<ChevronDownSvg width={normalize(16)} height={normalize(16)} />}
          />
        </View>
        ) : null}

        {!isGuest ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('sports')}</Text>

          <View style={styles.sportsList}>
            {selectedSportIds.map(id => {
              const sport = sportCatalog.find(s => s.id === id);
              if (!sport) return null;
              const visual = getSportVisual(id, sport.name);
              const levelOptions: DropdownItem<string>[] = (sportsLevel ?? [])
                .filter((l: any) => Number(l.sportId) === id)
                .map((l: any) => ({ value: String(l.id), id: l.id, label: l.name }));

              return (
                <View key={id} style={styles.sportBlock}>
                  <Pressable
                    onPress={() => removeSport(id)}
                    style={[
                      styles.sportChip,
                      {
                        flexDirection: langStyle.flexDirection,
                        alignSelf: 'flex-start',
                        backgroundColor: visual.activeColor,
                        borderColor: visual.activeColor,
                      },
                    ]}>
                    <Text style={[styles.sportChipTxt, { color: myColors.white }]}>
                      {visual.label}
                    </Text>
                    <View style={styles.sportChipIcon}>
                      <MinusSvg color={myColors.white} />
                    </View>
                  </Pressable>

                  <DropdownComponent
                    disabled={!levelOptions.length}
                    data={levelOptions}
                    value={skillLevelBySport[id]}
                    placeHolder={
                      visual.placeholderKey
                        ? t(visual.placeholderKey)
                        : t('sport_skill_level_placeholder')
                    }
                    onValueChange={item =>
                      setSkillLevelBySport(prev => ({ ...prev, [id]: item }))
                    }
                    containerStyle={{ marginTop: normalize(12) }}
                  />
                </View>
              );
            })}

            <View style={[styles.sportsWrap, { flexDirection: langStyle.flexDirection }]}>
              {sportCatalog
                .filter(s => !selectedSportIds.includes(s.id))
                .map(s => {
                  const visual = getSportVisual(s.id, s.name);
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => addSport(s.id)}
                      style={[
                        styles.sportChip,
                        {
                          flexDirection: langStyle.flexDirection,
                          backgroundColor: visual.inactiveBg,
                          borderColor: visual.borderColor,
                        },
                      ]}>
                      <Text style={[styles.sportChipTxt, { color: visual.activeColor }]}>
                        {visual.label}
                      </Text>
                      <View style={styles.sportChipIcon}>
                        <Plus color={visual.activeColor} />
                      </View>
                    </Pressable>
                  );
                })}
            </View>
          </View>
        </View>
        ) : null}

        {!isGuest ? (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('address')}:</Text>
              <PlainField
                placeholder={t('address')}
                value={address}
                onChangeText={setAddress}
              />
            </View>

            <View style={globalStyles.line} />

            <View style={[styles.toggleRow, { flexDirection: langStyle.flexDirection }]}>
              <Text style={styles.toggleLabel}>{t('send_invitation_email')}</Text>
              <Toggle value={sendInvitationEmail} onValueChange={setSendInvitationEmail} />
            </View>
          </>
        ) : null}
      </ScrollView>

      <View
        style={[
          homeStyles.footer,
          styles.footerOverride,
          { paddingBottom: Math.max(insets.bottom, normalize(12)) },
        ]}>
        <Button
          title={isGuest ? t('add_guest') : t('save')}
          onPress={handleSave}
          isLoading={saving}
          style={styles.saveBtn}
        />
      </View>
    </SafeAreaView>
  );
};

export default AddNewMemberGuest;

const styles = StyleSheet.create({
  headerContainer: {
    paddingHorizontal: normalize(16),
  },
  radioGroup: {
    alignItems: 'center',
    gap: normalize(16),
    paddingHorizontal: normalize(16),
    marginTop: normalize(8),
  },
  radioRow: {
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(40),
  },
  radio: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: myColors.primary },
  radioDot: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  radioLabel: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  scrollContent: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(100),
    gap: normalize(40),
  },
  section: {
    gap: normalize(12),
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  avatarRow: {
    alignItems: 'center',
    gap: normalize(12),
  },
  avatar: {
    width: normalize(64),
    height: normalize(64),
    borderRadius: normalize(32),
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarTxt: {
    fontFamily: font[700],
    fontSize: normalize(20),
    color: myColors.white,
  },
  avatarBtn: {
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(8),
  },
  uploadTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  removeTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral70,
  },
  fieldBox: {
    width: '100%',
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    paddingStart: normalize(12),
    paddingEnd: normalize(4),
    justifyContent: 'center',
  },
  fieldLabel: {
    fontFamily: font[400],
    fontSize: normalize(10),
    lineHeight: normalize(12),
    color: myColors.neutral,
    textTransform: 'capitalize',
  },
  fieldValue: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
    padding: 0,
    margin: 0,
    includeFontPadding: false,
  },
  plainFieldBox: {
    width: '100%',
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    paddingStart: normalize(12),
    paddingEnd: normalize(4),
    justifyContent: 'center',
  },
  plainFieldValue: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    padding: 0,
    margin: 0,
    includeFontPadding: false,
  },
  checkboxRow: {
    marginVertical: 0,
  },
  toggleRow: {
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
  },
  toggleLabel: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  sportsList: {
    gap: normalize(12),
  },
  sportBlock: {
    gap: normalize(0),
  },
  sportsWrap: {
    flexWrap: 'wrap',
    gap: normalize(12),
  },
  sportChip: {
    alignItems: 'center',
    gap: normalize(8),
    borderRadius: normalize(4),
    borderWidth: 1,
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
  },
  sportChipTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  sportChipIcon: {
    width: normalize(20),
    height: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerOverride: {
    paddingVertical: normalize(12),
  },
  saveBtn: {
    width: '100%',
    marginVertical: 0,
  },
});
