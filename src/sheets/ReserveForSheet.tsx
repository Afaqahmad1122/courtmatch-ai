import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import { ScrollView } from 'react-native-gesture-handler';
import FastImage from '@d11/react-native-fast-image';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import { CrossSvg, PlusSvg, SearchSvg, ProfilePlaceholderSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { memberResType } from '../services/V1/response';

const getFullName = (item: memberResType) =>
  `${item.firstName ?? ''} ${(item as any).lastName ?? ''}`.trim();

function ReserveForSheet(props: SheetProps<'reserve-for-sheet'>) {
  const { t } = useTranslation();
  const { search, onSelect, onAddNew } = props.payload ?? {};

  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<memberResType[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, e => setKeyboardHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const listMaxHeight = Math.max(
    normalize(120),
    Math.min(
      normalize(400),
      windowHeight - keyboardHeight - insets.top - insets.bottom - normalize(240),
    ),
  );

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    if (!searchText.trim() || !search) {
      setResults([]);
      setIsSearching(false);
      setHasSearched(false);
      return;
    }
    setIsSearching(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(async () => {
      try {
        const data = await search(searchText, controller.signal);
        if (controller.signal.aborted) return;
        setResults(data ?? []);
        setIsSearching(false);
        setHasSearched(true);
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          setResults([]);
          setIsSearching(false);
          setHasSearched(true);
        }
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText, search]);

  const close = () => SheetManager.hide('reserve-for-sheet');

  const handleSelect = async (item: memberResType) => {
    await close();
    onSelect?.(item);
  };

  const handleAddNew = async () => {
    await close();
    onAddNew?.();
  };

  const sortedResults = results
    .slice()
    .sort((a, b) => getFullName(a).localeCompare(getFullName(b)));

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer} keyboardHandlerEnabled>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral40} weight={700} size={16} lh={24}>
            {t('reserve_for_title') || 'Reserve For'}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={close}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        <View style={styles.inputRow}>
          <SearchSvg />
          <TextInput
            autoFocus
            value={searchText}
            onChangeText={setSearchText}
            placeholder={t('choose_member') || 'Choose member'}
            placeholderTextColor={myColors.neutral}
            style={styles.input}
          />
          {isSearching ? <ActivityIndicator size="small" color={myColors.primary} /> : null}
        </View>

        <ScrollView style={{ maxHeight: listMaxHeight }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {hasSearched && !isSearching && sortedResults.length === 0 ? (
            <View style={styles.emptyState}>
              <TitleText color={myColors.neutral40} size={14}>
                {t('no_items')}
              </TitleText>
            </View>
          ) : (
            sortedResults.map((item, i) => (
              <Pressable key={item.id ?? i} onPress={() => handleSelect(item)}>
                <View
                  style={[
                    styles.row,
                    i < sortedResults.length - 1 ? styles.rowDivider : null,
                  ]}>
                  {item.profileImage ? (
                    <FastImage source={{ uri: item.profileImage }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatar}>
                      <ProfilePlaceholderSvg width={normalize(40)} height={normalize(40)} />
                    </View>
                  )}
                  <TitleText
                    color={myColors.neutral30}
                    weight={600}
                    size={14}
                    lh={16}
                    style={styles.name}>
                    {getFullName(item)}
                  </TitleText>
                  {item.gender?.code ? (
                    <View style={styles.badge}>
                      <TitleText color={myColors.neutral30} size={12} lh={24}>
                        {item.gender.code}
                      </TitleText>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>

        <View style={styles.divider} />

        <Pressable style={styles.addRow} onPress={handleAddNew}>
          <View style={styles.addIconWrap}>
            <PlusSvg color={myColors.primary} width={normalize(20)} height={normalize(20)} />
          </View>
          <TitleText color={myColors.primary} weight={700} size={16} lh={24}>
            {t('add_new_member_guest') || 'Add New Member/Guest'}
          </TitleText>
        </Pressable>
      </View>
    </ActionSheet>
  );
}

export default ReserveForSheet;

const styles = StyleSheet.create({
  sheetContainer: {
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: myColors.white,
  },
  container: {
    flexShrink: 1,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(12),
    paddingBottom: normalize(24),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: normalize(40),
    marginBottom: normalize(12),
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    height: normalize(48),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.neutral95,
    marginBottom: normalize(12),
  },
  input: {
    flex: 1,
    height: normalize(48),
    color: myColors.neutral30,
    fontSize: normalize(14),
  },
  emptyState: { alignItems: 'center', paddingVertical: normalize(32) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  name: {
    flexShrink: 1,
    marginStart: normalize(4),
    marginEnd: normalize(4),
  },
  avatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
    flexShrink: 0,
  },
  badge: {
    flexShrink: 0,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: myColors.neutral80,
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: myColors.neutral95,
    marginVertical: normalize(4),
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
    gap: normalize(4),
  },
  addIconWrap: {
    padding: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
