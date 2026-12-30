import React from 'react';
import { ActivityIndicator, Clipboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import Toggle from './Toggle';
import Input from './TextInput';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { LinkIconSvg } from '../assets/icons';
import CopyIcon from '../assets/icons/svg/CopyIcon';

export interface EventVisibilityValue {
  visibleToAllMembers: boolean;
  membershipTypeIds: number[];
  enrollmentLinkEnabled: boolean;
  enrollmentLinkPassword: string;
}

interface Props {
  value: EventVisibilityValue;
  onChange: (next: EventVisibilityValue) => void;
  membershipTypes: { id: number; name: string }[];
  membershipTypesLoading?: boolean;
  canGenerateLink: boolean;
  isPublished?: boolean;
  enrollmentLinkUrl?: string | null;
  isGeneratingLink?: boolean;
  onGenerateLink?: () => void;
  entityLabel?: string;
  disabled?: boolean;
  passwordError?: string;
}

const EventVisibilitySection: React.FC<Props> = ({
  value,
  onChange,
  membershipTypes,
  membershipTypesLoading,
  canGenerateLink,
  isPublished = true,
  enrollmentLinkUrl,
  isGeneratingLink,
  onGenerateLink,
  entityLabel = 'program',
  disabled,
  passwordError,
}) => {
  const { t } = useTranslation();

  const update = (patch: Partial<EventVisibilityValue>) => onChange({ ...value, ...patch });

  const toggleMembershipType = (id: number) => {
    if (disabled) return;
    update({
      membershipTypeIds: value.membershipTypeIds.includes(id)
        ? value.membershipTypeIds.filter(x => x !== id)
        : [...value.membershipTypeIds, id],
    });
  };

  const copyLink = () => {
    if (!enrollmentLinkUrl) return;
    try {
      Clipboard.setString(enrollmentLinkUrl);
      Toast.show({ type: 'success', text2: t('enrollment_link_copied') });
    } catch {
      Toast.show({ type: 'error', text2: t('enrollment_link_copy_failed') });
    }
  };

  const linkLabel = enrollmentLinkUrl
    ? enrollmentLinkUrl
    : isGeneratingLink
      ? t('generating_link')
      : t('link_not_generated');

  return (
    <View style={styles.card}>
      <View>
        <View style={styles.headerRow}>
          <Text style={styles.title}>{t('visible_to_all_members')}</Text>
          <Toggle
            value={value.visibleToAllMembers}
            disabled={disabled}
            onValueChange={v =>
              update(
                v
                  ? { visibleToAllMembers: true, enrollmentLinkEnabled: false }
                  : { visibleToAllMembers: false },
              )
            }
          />
        </View>
        <Text style={styles.body}>
          {t('visible_to_all_members_desc', { entity: entityLabel })}
        </Text>
      </View>

      {!value.visibleToAllMembers && (
        <>
          <View style={styles.divider} />

          <View style={styles.typesBlock}>
            <Text style={styles.subTitle}>{t('show_to_membership_types')}</Text>
            {membershipTypesLoading ? (
              <Text style={styles.emptyTxt}>{t('loading_membership_types')}</Text>
            ) : membershipTypes.length === 0 ? (
              <Text style={styles.emptyTxt}>{t('no_membership_types_configured')}</Text>
            ) : (
              <View style={styles.chipsWrap}>
                {membershipTypes.map(m => {
                  const selected = value.membershipTypeIds.includes(m.id);
                  return (
                    <Pressable
                      key={m.id}
                      disabled={disabled}
                      onPress={() => toggleMembershipType(m.id)}
                      style={[styles.chip, selected && styles.chipActive]}>
                      <Text style={[styles.chipTxt, selected && styles.chipTxtActive]}>
                        {m.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.separatorRow}>
            <View style={styles.separatorLine} />
            <Text style={styles.separatorTxt}>{t('also_allow_access_via_link').toUpperCase()}</Text>
            <View style={styles.separatorLine} />
          </View>

          <View>
            <View style={styles.headerRow}>
              <Text style={styles.subTitle}>{t('enrollment_link_with_password')}</Text>
              <Toggle
                value={value.enrollmentLinkEnabled}
                disabled={disabled}
                onValueChange={v => update({ enrollmentLinkEnabled: v })}
              />
            </View>
            <Text style={styles.body}>{t('enrollment_link_with_password_desc')}</Text>
          </View>

          {value.enrollmentLinkEnabled && (
            <>
              {!isPublished ? (
                <Text style={styles.emptyTxt}>
                  {t('enrollment_link_publish_first', { entity: entityLabel })}
                </Text>
              ) : !enrollmentLinkUrl && !canGenerateLink ? (
                <Text style={styles.emptyTxt}>{t('enrollment_link_after_save')}</Text>
              ) : (
                <View style={styles.linkBox}>
                  <View style={styles.linkBoxLeft}>
                    <LinkIconSvg
                      width={normalize(24)}
                      height={normalize(24)}
                      color={myColors.neutral30}
                    />
                    <Text style={styles.linkTxt} numberOfLines={1}>
                      {linkLabel}
                    </Text>
                  </View>
                  {enrollmentLinkUrl ? (
                    <Pressable onPress={copyLink} hitSlop={8}>
                      <CopyIcon
                        width={normalize(24)}
                        height={normalize(24)}
                        color={myColors.primary}
                      />
                    </Pressable>
                  ) : isGeneratingLink ? (
                    <ActivityIndicator size="small" color={myColors.primary} />
                  ) : (
                    onGenerateLink && (
                      <Pressable onPress={onGenerateLink} hitSlop={8}>
                        <Text style={styles.generateTxt}>{t('generate_link')}</Text>
                      </Pressable>
                    )
                  )}
                </View>
              )}

              <Input
                value={value.enrollmentLinkPassword}
                onChangeText={v => update({ enrollmentLinkPassword: v })}
                placeholder={t('password')}
                isSecureTextEntry
                errTxt={passwordError}
                containerStyle={styles.passwordInput}
              />
            </>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(16),
    gap: normalize(16),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(12),
    marginBottom: normalize(4),
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  subTitle: {
    flex: 1,
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  body: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  emptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral60,
  },
  divider: {
    height: 1,
    backgroundColor: myColors.neutral90,
  },
  typesBlock: {
    gap: normalize(8),
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  chip: {
    height: normalize(32),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(100),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  chipActive: {
    backgroundColor: myColors.primary99,
  },
  chipTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral60,
  },
  chipTxtActive: {
    color: myColors.primary,
  },
  separatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: myColors.neutral90,
  },
  separatorTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral80,
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
  },
  linkBoxLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  linkTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  generateTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  passwordInput: {
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    justifyContent: 'center',
  },
});

export default EventVisibilitySection;
