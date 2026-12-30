import React, { useCallback } from 'react';
import FastImage from '@d11/react-native-fast-image';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { AccountChooserArrowSvg, RadioSelectedSvg } from '../../assets/icons';
import { AccountChoice } from './accountChoices';

export type ChooserAccount = Pick<AccountChoice, 'userId' | 'name' | 'profileImage' | 'isPrimary'>;

const AVATAR_COLORS = ['#23008B', '#8B3500'];

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();

interface AccountAvatarProps {
  name: string;
  profileImage?: string;
  colorIndex: number;
  size?: number;
}

export const AccountAvatar = React.memo(function AccountAvatar({
  name,
  profileImage,
  colorIndex,
  size = normalize(40),
}: AccountAvatarProps) {
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (profileImage) {
    return <FastImage source={{ uri: profileImage }} style={[styles.avatar, dimension]} />;
  }

  return (
    <View
      style={[
        styles.avatar,
        styles.initialsAvatar,
        dimension,
        { backgroundColor: AVATAR_COLORS[colorIndex % AVATAR_COLORS.length] },
      ]}>
      <Text style={styles.initialsTxt}>{getInitials(name)}</Text>
    </View>
  );
});

interface AccountRowProps<T extends ChooserAccount> {
  account: T;
  colorIndex: number;
  selected: boolean;
  disabled: boolean;
  label: string;
  onSelect: (account: T) => void;
}

function AccountRowInner<T extends ChooserAccount>({
  account,
  colorIndex,
  selected,
  disabled,
  label,
  onSelect,
}: AccountRowProps<T>) {
  const handlePress = useCallback(() => onSelect(account), [onSelect, account]);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      disabled={disabled}
      onPress={handlePress}
      style={styles.row}>
      <View style={styles.radioBox}>
        {selected ? <RadioSelectedSvg /> : <View style={styles.radio} />}
      </View>
      <AccountAvatar
        name={account.name}
        profileImage={account.profileImage}
        colorIndex={colorIndex}
      />
      <View style={styles.info}>
        <Text numberOfLines={1} style={styles.name}>
          {account.name}
        </Text>
        <Text numberOfLines={1} style={styles.label}>
          {label}
        </Text>
      </View>
      <View style={styles.arrow}>
        <AccountChooserArrowSvg />
      </View>
    </TouchableOpacity>
  );
}

const AccountRow = React.memo(AccountRowInner) as typeof AccountRowInner;

interface AccountChooserProps<T extends ChooserAccount> {
  accounts: T[];
  selectedUserId: number | null;
  disabled?: boolean;
  showHeader?: boolean;
  onSelect: (account: T) => void;
}

function AccountChooser<T extends ChooserAccount>({
  accounts,
  selectedUserId,
  disabled = false,
  showHeader = true,
  onSelect,
}: AccountChooserProps<T>) {
  const { t } = useTranslation();
  const primaryLabel = t('primary_profile');
  const memberLabel = t('family_member');

  return (
    <View style={styles.container}>
      {showHeader ? (
        <View style={styles.header}>
          <Text style={styles.title}>{t('whos_this')}</Text>
          <Text style={styles.subtitle}>{t('choose_profile_to_continue')}</Text>
        </View>
      ) : null}
      {accounts.map((account, index) => (
        <AccountRow
          key={account.userId}
          account={account}
          colorIndex={index}
          selected={selectedUserId === account.userId}
          disabled={disabled}
          label={account.isPrimary ? primaryLabel : memberLabel}
          onSelect={onSelect}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: normalize(16),
  },
  header: {
    gap: normalize(4),
    alignItems: 'center',
  },
  title: {
    width: '100%',
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(28),
    color: myColors.neutral30,
  },
  subtitle: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  row: {
    width: '100%',
    height: normalize(58),
    gap: normalize(12),
    borderRadius: 4,
    borderWidth: 0.8,
    flexDirection: 'row',
    alignItems: 'center',
    padding: normalize(8.8),
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
  },
  radioBox: {
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(12),
    borderWidth: 1.5,
    borderColor: myColors.neutral,
  },
  avatar: {
    backgroundColor: myColors.white,
  },
  initialsAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsTxt: {
    color: myColors.white,
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
  },
  info: {
    flex: 1,
  },
  name: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  label: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  arrow: {
    padding: normalize(8),
  },
});

export default React.memo(AccountChooser) as typeof AccountChooser;
