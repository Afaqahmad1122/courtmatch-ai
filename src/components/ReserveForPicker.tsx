import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import FastImage from '@d11/react-native-fast-image';
import { useTranslation } from 'react-i18next';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { memberResType } from '../services/V1/response';
import { CrossSvg, SearchSvg } from '../assets/icons';
import { getGuestInitials } from '../screens/checkins/guestUtils';

interface Props {
  selected: memberResType | null;
  onSelect: (item: memberResType) => void;
  onClear: () => void;
  search: (query: string, signal: AbortSignal) => Promise<memberResType[]>;
  onAddNew?: () => void;
  invalid?: boolean;
  label?: string;
  isNewMember?: boolean;
  isGuest?: boolean;
  membershipLabel?: string;
}

const AVATAR_COLORS = ['#4338CA', '#0369A1', '#047857', '#B45309', '#BE123C', '#6D28D9'];

const getAvatarColor = (id: any) => {
  const n = Number(id);
  if (!Number.isFinite(n)) return AVATAR_COLORS[0];
  return AVATAR_COLORS[Math.abs(n) % AVATAR_COLORS.length];
};

/**
 * Single-select member picker for the "Reserve for" field — staff with the
 * ManageReservation capability book a court on behalf of a member. Mirrors the
 * web ReserveComponent "Reserve for" search/chip. Tapping the field opens the
 * `reserve-for-sheet` bottom sheet to search/select a member.
 */
const ReserveForPicker: React.FC<Props> = ({
  selected,
  onSelect,
  onClear,
  search,
  onAddNew,
  invalid,
  label,
  isNewMember,
  isGuest,
  membershipLabel,
}) => {
  const { t } = useTranslation();

  const openSheet = () => {
    SheetManager.show('reserve-for-sheet', {
      payload: {
        search,
        onSelect: (item: memberResType) => onSelect(item),
        onAddNew,
      },
    });
  };

  return (
    <View style={{ marginBottom: normalize(16) }}>
      <Text style={styles.label}>{label ?? (t('reserve_for') || 'Reserve for')}</Text>
      {selected ? (
        <View style={styles.chip}>
          <View style={styles.chipLeft}>
            {selected.profileImage ? (
              <FastImage source={{ uri: selected.profileImage }} style={styles.chipAvatar} />
            ) : (
              <View
                style={[
                  styles.chipAvatar,
                  { backgroundColor: getAvatarColor(selected.id) },
                ]}>
                <Text style={styles.chipAvatarTxt}>
                  {getGuestInitials(selected.firstName, (selected as any).lastName)}
                </Text>
              </View>
            )}
            <View style={styles.chipInfo}>
              <View style={styles.chipNameRow}>
                <Text style={styles.chipName} numberOfLines={1}>
                  {selected.firstName} {(selected as any).lastName ?? ''}
                </Text>
                {selected.gender?.code ? (
                  <View style={styles.genderBadge}>
                    <Text style={styles.genderBadgeTxt}>{selected.gender.code}</Text>
                  </View>
                ) : null}
              </View>
              {isNewMember ? (
                <View style={styles.newMemberTag}>
                  <Text style={styles.newMemberTagTxt}>
                    {isGuest ? t('new_guest') : t('new_member')}
                  </Text>
                </View>
              ) : null}
              {membershipLabel ? (
                <Text style={styles.membershipTxt} numberOfLines={1}>
                  {membershipLabel}
                </Text>
              ) : null}
            </View>
          </View>
          <Pressable hitSlop={6} style={styles.removeBtn} onPress={onClear}>
            <CrossSvg width={14} color="#fff" />
          </Pressable>
        </View>
      ) : (
        <View>
          <Pressable
            style={[styles.inputRow, invalid && styles.inputRowInvalid]}
            onPress={openSheet}>
            <SearchSvg />
            <Text style={styles.input} numberOfLines={1}>
              {t('choose_member') || 'Choose member'}
            </Text>
          </Pressable>
          {invalid ? (
            <Text style={styles.errorTxt}>
              {t('reserve_for_required') || 'Reserve for must be selected'}
            </Text>
          ) : null}
        </View>
      )}
      <View style={styles.divider} />
    </View>
  );
};

export default ReserveForPicker;

const styles = StyleSheet.create({
  label: {
    fontFamily: undefined,
    fontSize: normalize(14),
    fontWeight: '600',
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    height: normalize(48),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputRowInvalid: { borderColor: '#B3261E' },
  input: {
    flex: 1,
    height: normalize(48),
    lineHeight: normalize(48),
    color: myColors.neutral,
    fontSize: normalize(14),
  },
  errorTxt: {
    fontSize: normalize(12),
    color: '#B3261E',
    marginTop: normalize(4),
  },
  divider: {
    height: 1,
    backgroundColor: '#EFF1F6',
    marginTop: normalize(16),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    borderRadius: normalize(4),
    padding: normalize(8),
    backgroundColor: '#F5F5FF',
  },
  chipLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexShrink: 1,
    gap: normalize(8),
  },
  chipAvatar: {
    width: normalize(52),
    height: normalize(52),
    borderRadius: normalize(26),
    flexShrink: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAvatarTxt: {
    fontSize: normalize(18),
    fontWeight: '700',
    color: myColors.white,
  },
  chipInfo: {
    justifyContent: 'center',
    gap: normalize(4),
    flexShrink: 1,
  },
  chipNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  chipName: {
    fontSize: normalize(14),
    fontWeight: '700',
    color: myColors.neutral40,
    flexShrink: 1,
  },
  genderBadge: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: myColors.neutral80,
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBadgeTxt: {
    fontSize: normalize(12),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  newMemberTag: {
    alignSelf: 'flex-start',
    height: normalize(24),
    borderWidth: 1,
    borderColor: '#DCDBFF',
    backgroundColor: '#EEEDFF',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  newMemberTagTxt: {
    fontSize: normalize(12),
    lineHeight: normalize(16),
    fontWeight: '600',
    color: myColors.primary,
  },
  membershipTxt: {
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  removeBtn: {
    flexShrink: 0,
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.primary60,
  },
});
