import React, {useEffect, useMemo, useRef, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform, Keyboard} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import {TextInput} from 'react-native-gesture-handler';
import {
  useEditorBridge,
  useEditorContent,
  useBridgeState,
  RichText,
  Toolbar,
  DEFAULT_TOOLBAR_ITEMS,
  TenTapStartKit,
  CoreBridge,
} from '@10play/tentap-editor';
import type {EditorBridge} from '@10play/tentap-editor';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import MyHeader from '../../components/MyHeader';
import Button from '../../components/Button';
import DropdownComponent, {DropdownItem} from '../../components/DropdownComponent';
import {useGlobalStyles} from '../../constants/golobalStyle';

// Matches WaiverRule from src/services/Api/Waiver (web). Event-level waivers
// (Tournament/League/Ladder) only ever offer these two — "no_expiration" and
// "specific_date" are club-level-only renewal rules, not applicable here.
type WaiverRule = 'first_check_in' | 'per_check_in';
const LEGACY_RULE_LABELS: Record<string, string> = {
  no_expiration: 'No Expiration',
  specific_date: 'Specific Date',
};
const RENEWAL_OPTIONS: DropdownItem<WaiverRule>[] = [
  {value: 'first_check_in', label: 'First Check-In'},
  {value: 'per_check_in', label: 'Per Check-In'},
];

// DEFAULT_TOOLBAR_ITEMS order: [bold, italic, link, taskList, heading, code,
// underline, strike, blockquote, orderedList, bulletList, indent, outdent, undo, redo]
// Split into two static rows (like the web toolbar) instead of one horizontally
// scrolling row, so every tool is visible without scrolling.
const TOOLBAR_ROW_1 = [
  DEFAULT_TOOLBAR_ITEMS[13],
  DEFAULT_TOOLBAR_ITEMS[14],
  DEFAULT_TOOLBAR_ITEMS[4],
  DEFAULT_TOOLBAR_ITEMS[0],
  DEFAULT_TOOLBAR_ITEMS[1],
  DEFAULT_TOOLBAR_ITEMS[6],
];
const TOOLBAR_ROW_2 = [
  DEFAULT_TOOLBAR_ITEMS[7],
  DEFAULT_TOOLBAR_ITEMS[5],
  DEFAULT_TOOLBAR_ITEMS[2],
  DEFAULT_TOOLBAR_ITEMS[3],
  DEFAULT_TOOLBAR_ITEMS[8],
  DEFAULT_TOOLBAR_ITEMS[9],
  DEFAULT_TOOLBAR_ITEMS[10],
  DEFAULT_TOOLBAR_ITEMS[11],
  DEFAULT_TOOLBAR_ITEMS[12],
];

const withCurrentRule = (rule: string): DropdownItem<WaiverRule>[] =>
  RENEWAL_OPTIONS.some(o => o.value === rule)
    ? RENEWAL_OPTIONS
    : [...RENEWAL_OPTIONS, {value: rule as WaiverRule, label: LEGACY_RULE_LABELS[rule] ?? rule}];

const EDITOR_READ_TIMEOUT_MS = 1500;

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ');

const readEditorContent = async (
  editor: EditorBridge,
  cachedHtml?: string,
  cachedText?: string,
): Promise<{html?: string; text?: string}> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => {
    timer = setTimeout(() => resolve(null), EDITOR_READ_TIMEOUT_MS);
  });
  try {
    const fresh = await Promise.race([
      Promise.all([editor.getHTML(), editor.getText()]),
      timeout,
    ]);
    if (fresh) return {html: fresh[0], text: fresh[1]};
  } catch {}
  finally {
    if (timer) clearTimeout(timer);
  }
  return {html: cachedHtml, text: cachedText};
};

const EDITOR_BRIDGES = [
  ...TenTapStartKit,
  CoreBridge.configureCSS(`.ProseMirror{min-height:${normalize(210)}px;}`),
];

/** Add/edit a waiver for any event type (league, ladder, tournament). */
export default function AddEditEventWaiver() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();

  const onSave = route.params?.onSave;
  const initialWaiver = route.params?.initialWaiver;

  const [name, setName] = useState(initialWaiver?.name ?? '');
  const [memberRule, setMemberRule] = useState<WaiverRule>(
    initialWaiver?.memberWaiverRule ?? 'first_check_in',
  );
  const [guestRule, setGuestRule] = useState<WaiverRule>(
    initialWaiver?.guestWaiverRule ?? 'per_check_in',
  );
  const [touched, setTouched] = useState(false);
  const memberOptions = useMemo(() => withCurrentRule(memberRule), [memberRule]);
  const guestOptions = useMemo(() => withCurrentRule(guestRule), [guestRule]);

  
  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: false,
    bridgeExtensions: EDITOR_BRIDGES,
 
    dynamicHeight: true,
    initialContent: initialWaiver?.content ?? '',
    theme: {
      toolbar: {
       
        toolbarBody: {flex: 0, height: normalize(44)},
        icon: {tintColor: myColors.neutral30},
        iconDisabled: {tintColor: myColors.neutral80},
        iconWrapperActive: {backgroundColor: myColors.primary99},
      },
    },
  });
  const contentHtml = useEditorContent(editor, {type: 'html'});
  const contentText = useEditorContent(editor, {type: 'text'});
  const contentError = touched && !contentText?.trim();
  const nameError = touched && !name.trim();


  const scrollRef = useRef<ScrollView>(null);
  const descriptionY = useRef(0);
  const {isFocused: editorFocused} = useBridgeState(editor);
  useEffect(() => {
    const scrollToEditor = () =>
      scrollRef.current?.scrollTo({
        y: Math.max(descriptionY.current - normalize(8), 0),
        animated: true,
      });
   
    const scrollSoon = () => setTimeout(scrollToEditor, 100);
    if (editorFocused && Keyboard.isVisible()) {
      scrollSoon();
    }
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (editorFocused) scrollSoon();
    });
    return () => sub.remove();
  }, [editorFocused]);


  useEffect(() => {
    if (!editorFocused) return;
    const id = setTimeout(
      () => scrollRef.current?.scrollToEnd({animated: true}),
      100,
    );
    return () => clearTimeout(id);
  }, [contentText, editorFocused]);

  const savingRef = useRef(false);

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setTouched(true);
    try {
      const {html, text} = await readEditorContent(editor, contentHtml, contentText);
      const fallbackHtml = initialWaiver?.content ?? '';
      const finalHtml = html ?? fallbackHtml;
      const finalText = text ?? stripHtml(finalHtml);
      if (!name.trim() || !finalText.trim()) {
        savingRef.current = false;
        return;
      }
      onSave?.({
        id: initialWaiver?.id,
        name: name.trim(),
        content: finalHtml,
        memberWaiverRule: memberRule,
        guestWaiverRule: guestRule,
      });
      navigation.goBack();
    } catch {
      savingRef.current = false;
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('add_a_waiver') || 'Add a Waiver'} icon="back" />

      <KeyboardAvoidingView
        style={styles.keyboardAvoider}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, {paddingBottom: insets.bottom + normalize(20)}]}>
          <View style={styles.section}>
            <Text style={styles.label}>
              {t('waiver_name') || 'Waiver Name'} <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('enter_waiver_name') || 'Enter waiver name'}
              placeholderTextColor={myColors.neutral60}
              style={[styles.input, nameError && styles.inputError]}
            />
            {nameError && (
              <Text style={styles.errorText}>
                {t('waiver_name_required') || 'Waiver name is required.'}
              </Text>
            )}
          </View>

          <Text style={styles.sectionHeading}>{t('expiry_policy') || 'Expiry Policy'}:</Text>

          <View style={styles.section}>
            <Text style={styles.label}>
              {t('members_family_members') || 'Members & Family Members'}
            </Text>
            <DropdownComponent
              label={t('renewal') || 'Renewal'}
              data={memberOptions}
              value={memberOptions.find(x => x.value === memberRule)}
              onValueChange={item => setMemberRule(item.value as WaiverRule)}
              disabled={false}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>{t('guests') || 'Guests'}</Text>
            <DropdownComponent
              label={t('renewal') || 'Renewal'}
              data={guestOptions}
              value={guestOptions.find(x => x.value === guestRule)}
              onValueChange={item => setGuestRule(item.value as WaiverRule)}
              disabled={false}
            />
          </View>

          <View
            style={styles.descriptionSection}
            onLayout={e => {
              descriptionY.current = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.label}>
              {t('description') || 'Description'} <Text style={styles.required}>*</Text>
            </Text>
            <View style={[styles.editorBox, contentError && styles.inputError]}>
              <View style={styles.toolbarWrap}>
                <Toolbar editor={editor} hidden={false} items={TOOLBAR_ROW_1} />
                <Toolbar editor={editor} hidden={false} items={TOOLBAR_ROW_2} />
              </View>
              <RichText editor={editor} style={styles.editorInput} />
            </View>
            {contentError && (
              <Text style={styles.errorText}>
                {t('description_required') || 'Description is required.'}
              </Text>
            )}
          </View>

          <View style={styles.footer}>
            <Button
              title={t('save') || 'Save'}
              onPress={handleSave}
              style={{marginVertical: 0, marginBottom: normalize(10)}}
            />
            <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
              <Text style={styles.cancelButtonText}>{t('cancel') || 'Cancel'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoider: {flex: 1},
  content: {padding: normalize(16)},
  section: {marginBottom: normalize(20)},
  sectionHeading: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(16),
  },
  label: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginBottom: normalize(8),
  },
  required: {color: '#BE123C'},
  input: {
    height: normalize(48),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  inputError: {borderColor: '#BE123C'},
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(6),
  },
  descriptionSection: {
    marginBottom: normalize(20),
  },
  editorBox: {
    minHeight: normalize(260),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    overflow: 'hidden',
  },
  toolbarWrap: {
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  editorInput: {
    minHeight: normalize(210),
  },
  footer: {
    paddingTop: normalize(10),
  },
  cancelButton: {
    height: normalize(48),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
});
