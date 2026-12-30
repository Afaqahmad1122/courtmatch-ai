import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { TextInput } from 'react-native-gesture-handler';
import { normalize } from '../../../utils/responsive';
import { myColors } from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Button from '../../../components/Button';
import Input from '../../../components/TextInput';
import DropdownComponent, { DropdownItem } from '../../../components/DropdownComponent';
import { useGlobalStyles } from '../../../constants/golobalStyle';
import { ChevronDownSvg, ImageSvg } from '../../../assets/icons';

const RENEWAL_OPTIONS: DropdownItem<string>[] = [
  { value: 'specific_date', label: 'Specific Date' },
  { value: 'per_check_in', label: 'Per Check-In' },
  { value: 'annually', label: 'Annually' },
];

const RENEWAL_DATE_OPTIONS: DropdownItem<string>[] = [
  { value: 'dec_31', label: 'Dec 31' },
  { value: 'jan_1', label: 'Jan 1' },
  { value: 'jun_30', label: 'Jun 30' },
];

const GUEST_RENEWAL_OPTIONS: DropdownItem<string>[] = [
  { value: 'per_check_in', label: 'Per Check-In' },
  { value: 'specific_date', label: 'Specific Date' },
  { value: 'annually', label: 'Annually' },
];

const FORMAT_OPTIONS = ['Normal text', 'Heading 1', 'Heading 2', 'Heading 3'];

export default function AddWaiver() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [memberRenewal, setMemberRenewal] = useState<string | undefined>();
  const [memberRenewalDate, setMemberRenewalDate] = useState<string | undefined>();
  const [guestRenewal, setGuestRenewal] = useState<string | undefined>();
  const [format, setFormat] = useState('Normal text');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [content, setContent] = useState('');

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('add_a_waiver_title')} icon="back" />

      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: normalize(76) + insets.bottom }]}>
        {/* Waiver name */}
        <View style={styles.section}>
          <Input value={name} onChangeText={setName} placeholder={t('waiver_name')} />
        </View>

        <Text style={styles.expiryTitle}>{t('expiry_policy')}</Text>

        {/* Members & family members */}
        <Text style={styles.groupLabel}>{t('members_family_members')}</Text>
        <View style={styles.section}>
          <DropdownComponent
            labelInside
            label={t('renewal')}
            data={RENEWAL_OPTIONS}
            value={memberRenewal ? RENEWAL_OPTIONS.find(x => x.value === memberRenewal) : undefined}
            onValueChange={item => setMemberRenewal(item.value)}
            disabled={false}
            placeHolder={t('renewal')}
          />
        </View>
        {memberRenewal === 'specific_date' && (
          <View style={styles.section}>
            <DropdownComponent
              labelInside
              label={t('renewal')}
              data={RENEWAL_DATE_OPTIONS}
              value={
                memberRenewalDate
                  ? RENEWAL_DATE_OPTIONS.find(x => x.value === memberRenewalDate)
                  : undefined
              }
              onValueChange={item => setMemberRenewalDate(item.value)}
              disabled={false}
              placeHolder={t('renewal')}
            />
          </View>
        )}

        {/* Guests */}
        <Text style={styles.groupLabel}>{t('guests')}</Text>
        <View style={styles.section}>
          <DropdownComponent
            labelInside
            label={t('renewal')}
            data={GUEST_RENEWAL_OPTIONS}
            value={guestRenewal ? GUEST_RENEWAL_OPTIONS.find(x => x.value === guestRenewal) : undefined}
            onValueChange={item => setGuestRenewal(item.value)}
            disabled={false}
            placeHolder={t('renewal')}
          />
        </View>

        {/* Rich text editor (static UI) */}
        <View style={styles.editor}>
          <View style={styles.toolbarRow}>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.toolGlyph}>{'↺'}</Text>
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.toolGlyph}>{'↻'}</Text>
            </Pressable>

            <Pressable
              style={styles.formatPill}
              onPress={() => setFormatMenuOpen(o => !o)}>
              <Text style={styles.formatPillTxt}>{format}</Text>
              <ChevronDownSvg width={normalize(14)} height={normalize(14)} />
            </Pressable>

            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.toolGlyph}>{'≡'}</Text>
              <ChevronDownSvg width={normalize(12)} height={normalize(12)} />
            </Pressable>

            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <View style={styles.colorSwatch} />
              <ChevronDownSvg width={normalize(12)} height={normalize(12)} />
            </Pressable>
          </View>

          {formatMenuOpen && (
            <View style={styles.formatMenu}>
              {FORMAT_OPTIONS.map(opt => (
                <Pressable
                  key={opt}
                  style={styles.formatMenuRow}
                  onPress={() => {
                    setFormat(opt);
                    setFormatMenuOpen(false);
                  }}>
                  <Text
                    style={[
                      opt === 'Normal text' ? styles.formatMenuNormal : styles.formatMenuHeading,
                      opt === format && { color: myColors.primary },
                    ]}>
                    {opt}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.toolbarRow}>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.boldGlyph}>B</Text>
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.italicGlyph}>I</Text>
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <Text style={styles.toolGlyph}>{'⌗'}</Text>
            </Pressable>
            <Pressable style={styles.toolBtn} onPress={() => {}}>
              <ImageSvg width={normalize(18)} height={normalize(18)} />
            </Pressable>
          </View>

          <View style={styles.editorContent}>
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="Start typing..."
              placeholderTextColor={myColors.neutral60}
              multiline
              style={styles.editorInput}
            />
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
          <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Button
            title={t('save')}
            onPress={() => {}}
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
  section: { marginBottom: normalize(16) },
  expiryTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginBottom: normalize(14),
  },
  groupLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  editor: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
    marginTop: normalize(4),
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
    backgroundColor: myColors.neutral95,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(2),
    height: normalize(30),
    minWidth: normalize(30),
    paddingHorizontal: normalize(6),
    borderRadius: normalize(4),
    justifyContent: 'center',
  },
  toolGlyph: {
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  boldGlyph: {
    fontSize: normalize(15),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  italicGlyph: {
    fontSize: normalize(15),
    fontStyle: 'italic',
    fontFamily: font[500],
    color: myColors.neutral40,
  },
  formatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    height: normalize(30),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral40,
  },
  formatPillTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.white,
  },
  colorSwatch: {
    width: normalize(16),
    height: normalize(16),
    borderRadius: normalize(3),
    backgroundColor: myColors.neutral,
  },
  formatMenu: {
    backgroundColor: myColors.white,
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  formatMenuRow: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
  },
  formatMenuNormal: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  formatMenuHeading: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  editorContent: {
    padding: normalize(14),
  },
  editorInput: {
    minHeight: normalize(160),
    textAlignVertical: 'top',
    fontFamily: font[400],
    fontSize: normalize(15),
    lineHeight: normalize(22),
    color: myColors.neutral40,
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
