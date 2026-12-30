import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {EditSvg, PlusSvg, TrashSvg} from '../../../assets/icons';
import DropdownComponent, {DropdownItem} from '../../../components/DropdownComponent';
import font from '../../../constants/font.style';
import {myColors} from '../../../constants/theme';
import {normalize} from '../../../utils/responsive';
import type {EventWaiver} from '../../../hooks/useEventWaiver';

const WAIVER_RENEWAL_OPTIONS: DropdownItem<'first_check_in' | 'per_check_in'>[] = [
  {value: 'first_check_in', label: 'First Check-In'},
  {value: 'per_check_in', label: 'Per Check-In'},
];

type Props = {
  waiver: EventWaiver | null;
  removing?: boolean;
  onOpenEditor: () => void;
  onChange: (updater: (w: EventWaiver | null) => EventWaiver | null) => void;
  onRemove: () => void;
};

function TournamentWaiverSection({waiver, removing, onOpenEditor, onChange, onRemove}: Props) {
  const {t} = useTranslation();

  return (
    <View>
      <Text style={styles.heading}>{t('waiver') || 'Waiver'}:</Text>
      {waiver ? (
        <>
          <View style={styles.savedRow}>
            <Pressable onPress={onOpenEditor} style={styles.nameWrap}>
              <Text style={styles.waiverTxt} numberOfLines={1}>
                {waiver.name || t('waiver') || 'Waiver'}
              </Text>
            </Pressable>
            <View style={styles.actions}>
              <Pressable
                style={styles.actionBtn}
                hitSlop={8}
                disabled={removing}
                onPress={onRemove}
                accessibilityLabel="Remove waiver">
                {removing ? (
                  <ActivityIndicator size="small" color={myColors.primary} />
                ) : (
                  <TrashSvg width={normalize(16)} height={normalize(16)} />
                )}
              </Pressable>
              <Pressable
                style={[styles.actionBtn, styles.editBtn]}
                hitSlop={8}
                onPress={onOpenEditor}
                accessibilityLabel="Edit waiver">
                <EditSvg width={normalize(16)} height={normalize(16)} />
              </Pressable>
            </View>
          </View>

          <Text style={styles.ruleHeading}>{t('waiver_rule') || 'Waiver Rule'}:</Text>
          <View style={styles.section}>
            <Text style={styles.label}>
              {t('members_family_members') || 'Members & Family Members'}
            </Text>
            <DropdownComponent
              label={t('renewal') || 'Renewal'}
              data={WAIVER_RENEWAL_OPTIONS}
              value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.memberWaiverRule)}
              onValueChange={item =>
                onChange(w => (w ? {...w, memberWaiverRule: item.value} : w))
              }
              disabled={false}
            />
          </View>
          <View style={styles.section}>
            <Text style={styles.label}>{t('guests') || 'Guests'}</Text>
            <DropdownComponent
              label={t('renewal') || 'Renewal'}
              data={WAIVER_RENEWAL_OPTIONS}
              value={WAIVER_RENEWAL_OPTIONS.find(o => o.value === waiver.guestWaiverRule)}
              onValueChange={item =>
                onChange(w => (w ? {...w, guestWaiverRule: item.value} : w))
              }
              disabled={false}
            />
          </View>
        </>
      ) : (
        <Pressable style={styles.addRow} onPress={onOpenEditor}>
          <PlusSvg width={normalize(14)} height={normalize(14)} color={myColors.primary} />
          <Text style={styles.waiverTxt}>{t('add_a_waiver') || 'Add a Waiver'}</Text>
        </Pressable>
      )}
    </View>
  );
}

export default React.memo(TournamentWaiverSection);

const styles = StyleSheet.create({
  heading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    lineHeight: normalize(28),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: normalize(6),
    marginBottom: normalize(20),
  },
  waiverTxt: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(20),
  },
  nameWrap: {flex: 1, marginRight: normalize(12)},
  actions: {flexDirection: 'row', gap: normalize(8)},
  actionBtn: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE9EA',
  },
  editBtn: {backgroundColor: myColors.primary99},
  ruleHeading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    color: myColors.neutral30,
    marginBottom: normalize(16),
  },
  section: {marginBottom: normalize(20)},
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
});
