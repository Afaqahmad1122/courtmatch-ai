import moment from 'moment';
import Toast from 'react-native-toast-message';
import React, { useState } from 'react';
import Modal from 'react-native-modal';
import LinearGradient from 'react-native-linear-gradient';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { toastConfig } from '../utils/toastConfig';
import { normalize } from '../utils/responsive';
import { myColors, lightTheme } from '../constants/theme';
import font from '../constants/font.style';
import { CloseSvg, EditSvg, TrashSvg, PlusSvg } from '../assets/icons';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CalendarColorItem, parseCalendarColors, SectionKey } from '../utils/calendarColors';
import { CalendarColorConfig, CustomBlockType } from '../services/V1/response';
import { useAppSelector } from '../redux/hooks';
import { setClubInfo } from '../redux/actions/clubActions';
import {
  getLeaguesAction,
  getFacilityAction,
  createFacilityProgramTypeAction,
  deleteFacilityProgramTypeAction,
  updateFacilityCalendarColorsAction,
} from '../services/V1/actions';
import DropdownComponent, { DropdownItem } from './DropdownComponent';

export type { CalendarColorItem };

type AddingSection = 'program' | 'reservation' | 'block' | null;
type CustomTypeCategory = 'league' | 'tournament' | 'ladder' | 'program';

const EVENT_TYPE_OPTIONS: DropdownItem<CustomTypeCategory>[] = [
  { label: 'Leagues', value: 'league' },
  { label: 'Tournaments', value: 'tournament' },
  { label: 'Ladders', value: 'ladder' },
  { label: 'Programs', value: 'program' },
];

const TARGET_PLACEHOLDER: Record<CustomTypeCategory, string> = {
  league: 'Select League',
  tournament: 'Select Tournament',
  ladder: 'Select Ladder',
  program: 'Select Program',
};

const COLOR_PALETTE = [
  '#6D4EE0', '#5B9BF5', '#2E7D8C', '#2FA8A0', '#4CAF6D',
  '#1E5C2E', '#6B8E23', '#C1651C', '#B23A2E', '#C2185B',
  '#8E24AA', '#4527A0', '#2962FF', '#8D4B3B', '#37474F',
  '#14151F',
];

const GRADIENT_COLORS = ['#7F1DFF', '#00C2FF', '#00FFB2', '#FFEE00', '#FF7A00', '#FF003C'];

const HUE_THUMB_SIZE = normalize(18);

const EXTENDED_COLOR_PALETTE = [
  '#8C2F2F', '#8C5A2F', '#9C9231', '#7A9C31', '#3E8C4B',
  '#2F8C6C', '#2F8C8C', '#2F5F8C', '#1F3B8C', '#4B2F8C',
  '#8C2F8C', '#8C2F5F', '#D1392E', '#D18A2E', '#C7C431',
  '#A6D14E', '#4ED16E', '#4ED1A8', '#5CD1C7', '#4E8FD1',
  '#3B4ED1', '#7A4ED1', '#D14ED1', '#D14E8A', '#37474F',
  '#263238', '#141B21',
];

// Converts a 0-360 hue (full saturation, 50% lightness) to a hex color,
// matching the rainbow gradient drawn in the hue slider track.
const hueToHex = (hue: number) => {
  'worklet';
  const h = ((hue % 360) + 360) % 360;
  const x = 1 - Math.abs(((h / 60) % 2) - 1);
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = 1;
    g = x;
  } else if (h < 120) {
    r = x;
    g = 1;
  } else if (h < 180) {
    g = 1;
    b = x;
  } else if (h < 240) {
    g = x;
    b = 1;
  } else if (h < 300) {
    r = x;
    b = 1;
  } else {
    r = 1;
    b = x;
  }
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
};

interface Props {
  isVisible: boolean;
  onClose: () => void;
  defaultColors: CalendarColorItem[];
  customColors: CalendarColorItem[];
  customBlockColors: CalendarColorItem[];
  programColors: CalendarColorItem[];
}

const CalendarColorsModal: React.FC<Props> = ({
  isVisible,
  onClose,
  defaultColors,
  customColors,
  customBlockColors,
  programColors,
}) => {
  const { t } = useTranslation();
  const colors = lightTheme.colors;
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const [addingSection, setAddingSection] = useState<AddingSection>(null);
  const [typeName, setTypeName] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLOR_PALETTE[0]);
  const [isCustomPickerOpen, setIsCustomPickerOpen] = useState(false);
  const hueX = useSharedValue(0);
  const hueTrackWidth = useSharedValue(0);


  const [newTypeCategory, setNewTypeCategory] = useState<CustomTypeCategory>('league');
  const [newTypeTarget, setNewTypeTarget] = useState<DropdownItem<string> | undefined>();
  const [targetOptions, setTargetOptions] = useState<DropdownItem<string>[]>([]);
  const [isLoadingTargets, setIsLoadingTargets] = useState(false);
 
  const targetOptionsCacheRef = React.useRef<Partial<Record<CustomTypeCategory, DropdownItem<string>[]>>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState(COLOR_PALETTE[0]);
  const [isEditCustomPickerOpen, setIsEditCustomPickerOpen] = useState(false);
  const editHueX = useSharedValue(0);
  const editHueTrackWidth = useSharedValue(0);

  
  const [editTypeCategory, setEditTypeCategory] = useState<CustomTypeCategory>('league');
  const [editTypeTarget, setEditTypeTarget] = useState<DropdownItem<string> | undefined>();
  const [editTargetOptions, setEditTargetOptions] = useState<DropdownItem<string>[]>([]);
  const [isLoadingEditTargets, setIsLoadingEditTargets] = useState(false);


  const [newBlockLabel, setNewBlockLabel] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<CalendarColorItem | null>(null);

 
  const hueDragStartX = useSharedValue(0);
  const hueGesture = Gesture.Pan()
    .minDistance(0)
    .onBegin(event => {
      const width = hueTrackWidth.value;
      const start = width ? Math.min(width, Math.max(0, event.x)) : hueX.value;
      hueX.value = start;
      hueDragStartX.value = start;
      if (width) {
        runOnJS(setSelectedColor)(hueToHex((start / width) * 360));
      }
    })
    .onUpdate(event => {
      const width = hueTrackWidth.value;
      if (!width) {
        return;
      }
      const next = Math.min(width, Math.max(0, hueDragStartX.value + event.translationX));
      hueX.value = next;
      runOnJS(setSelectedColor)(hueToHex((next / width) * 360));
    });

  const editHueDragStartX = useSharedValue(0);
  const editHueGesture = Gesture.Pan()
    .minDistance(0)
    .onBegin(event => {
      const width = editHueTrackWidth.value;
      const start = width ? Math.min(width, Math.max(0, event.x)) : editHueX.value;
      editHueX.value = start;
      editHueDragStartX.value = start;
      if (width) {
        runOnJS(setEditColor)(hueToHex((start / width) * 360));
      }
    })
    .onUpdate(event => {
      const width = editHueTrackWidth.value;
      if (!width) {
        return;
      }
      const next = Math.min(width, Math.max(0, editHueDragStartX.value + event.translationX));
      editHueX.value = next;
      runOnJS(setEditColor)(hueToHex((next / width) * 360));
    });

  const hueThumbStyle = useAnimatedStyle(() => ({
    left: hueX.value - HUE_THUMB_SIZE / 2,
  }));
  const editHueThumbStyle = useAnimatedStyle(() => ({
    left: editHueX.value - HUE_THUMB_SIZE / 2,
  }));

  // Persists an updated CalendarColorConfig to the facility (PUT /facility)
  // and reflects it back into Redux so every screen reading clubInfo updates
  // immediately — same source of truth the web admin writes to.
  const persistCalendarColors = async (updated: CalendarColorConfig) => {
    if (!clubInfo?.id) {
      return false;
    }
    setIsSaving(true);
    const result = await updateFacilityCalendarColorsAction(clubInfo.id, updated);
    setIsSaving(false);
    if (result) {
      setClubInfo({ ...clubInfo, calendarColors: JSON.stringify(updated) });
      Toast.show({ type: 'success', text1: t('success'), text2: t('colors_saved') });
      return true;
    }
    Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
    return false;
  };

  // Mirrors the web app's Program-name duplicate check — case/whitespace
  // insensitive, excluding the entry being edited (if any).
  const isDuplicateLabel = (
    list: { id: string; label: string }[] | undefined,
    label: string,
    excludeId?: string | number,
  ) =>
    (list ?? []).some(
      entry => entry.id !== excludeId && entry.label.trim().toLowerCase() === label.toLowerCase(),
    );

  const saveEdit = async (item: CalendarColorItem) => {
    const current = parseCalendarColors(clubInfo);
    const label = (editLabel || item.label).trim();

    if (item.kind === 'custom' && isDuplicateLabel(current.customTypes, label, item.rawId)) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_already_exists') });
      return;
    }
    if (item.kind === 'block' && isDuplicateLabel(current.customBlockTypes, label, item.rawId)) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_already_exists') });
      return;
    }

    const entry = { color: editColor, label };
    const updated: CalendarColorConfig = { ...current };

    if (item.kind === 'base') {
      (updated as any)[item.rawId] = entry;
    } else if (item.kind === 'program') {
      updated.programTypes = { ...current.programTypes, [item.rawId]: entry };
    } else if (item.kind === 'section') {
      updated.sections = { ...current.sections, [item.rawId as SectionKey]: entry };
    } else if (item.kind === 'custom') {
      updated.customTypes = (current.customTypes ?? []).map(ct =>
        ct.id === item.rawId
          ? {
              ...ct,
              label: entry.label,
              color: entry.color,
              category: editTypeTarget ? editTypeCategory : undefined,
              targetId: editTypeTarget ? Number(editTypeTarget.value) : undefined,
              targetName: editTypeTarget ? editTypeTarget.label : undefined,
            }
          : ct,
      );
    } else if (item.kind === 'block') {
      updated.customBlockTypes = (current.customBlockTypes ?? []).map(cb =>
        cb.id === item.rawId ? { ...cb, label: entry.label, color: entry.color } : cb,
      );
    }

    const success = await persistCalendarColors(updated);
    if (success) {
      cancelEditing();
    }
  };

  
  const deleteItem = (item: CalendarColorItem) => {
    if (item.kind !== 'custom' && item.kind !== 'program' && item.kind !== 'block') {
      return;
    }
    setConfirmDeleteItem(item);
  };

  const performDelete = async () => {
    const item = confirmDeleteItem;
    if (!item) {
      return;
    }
    setConfirmDeleteItem(null);
    setDeletingId(item.id);

    if (item.kind === 'program') {
      if (!clubInfo?.id) {
        setDeletingId(null);
        return;
      }
      const deleted = await deleteFacilityProgramTypeAction(Number(item.rawId));
      if (!deleted) {
        Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
        setDeletingId(null);
        return;
      }
      const current = parseCalendarColors(clubInfo);
      const remainingProgramTypes = { ...current.programTypes };
      delete remainingProgramTypes[item.rawId];
      const updated: CalendarColorConfig = { ...current, programTypes: remainingProgramTypes };
      const result = await updateFacilityCalendarColorsAction(clubInfo.id, updated);
      if (result) {
        const remainingEventTypes = (clubInfo.eventTypes ?? []).filter(
          et => et.id !== Number(item.rawId),
        );
        setClubInfo({
          ...clubInfo,
          eventTypes: remainingEventTypes,
          calendarColors: JSON.stringify(updated),
        });
        Toast.show({ type: 'success', text1: t('success'), text2: t('colors_saved') });
        if (editingId === item.id) {
          cancelEditing();
        }
      } else {
        Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
      }
      setDeletingId(null);
      return;
    }

    const current = parseCalendarColors(clubInfo);
    const updated: CalendarColorConfig = { ...current };
    if (item.kind === 'custom') {
      updated.customTypes = (current.customTypes ?? []).filter(ct => ct.id !== item.rawId);
    } else {
      updated.customBlockTypes = (current.customBlockTypes ?? []).filter(
        cb => cb.id !== item.rawId,
      );
    }
    const success = await persistCalendarColors(updated);
    setDeletingId(null);
    if (success && editingId === item.id) {
      cancelEditing();
    }
  };

 
  const saveNewReservationType = async () => {
    const label = typeName.trim();
    if (!label) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_required') });
      return;
    }
    const current = parseCalendarColors(clubInfo);
    if (isDuplicateLabel(current.customTypes, label)) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_already_exists') });
      return;
    }
    const newCustomType = {
      id: `custom-${Date.now()}`,
      ...(newTypeTarget
        ? {
            category: newTypeCategory,
            targetId: Number(newTypeTarget.value),
            targetName: newTypeTarget.label,
          }
        : {}),
      label,
      color: selectedColor,
    };
    const updated: CalendarColorConfig = {
      ...current,
      customTypes: [...(current.customTypes ?? []), newCustomType],
    };
    const success = await persistCalendarColors(updated);
    if (success) {
      cancelAdding();
    }
  };

  const saveNewBlockType = async () => {
    const label = newBlockLabel.trim();
    if (!label) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_required') });
      return;
    }
    const current = parseCalendarColors(clubInfo);
    if (isDuplicateLabel(current.customBlockTypes, label)) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_already_exists') });
      return;
    }
    const newBlockType: CustomBlockType = {
      id: `block-${Date.now()}`,
      label,
      color: selectedColor,
    };
    const updated: CalendarColorConfig = {
      ...current,
      customBlockTypes: [...(current.customBlockTypes ?? []), newBlockType],
    };
    const success = await persistCalendarColors(updated);
    if (success) {
      cancelAdding();
    }
  };

 

  const saveNewProgramType = async () => {
    const label = typeName.trim();
    if (!label) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_required') });
      return;
    }
    if (!clubInfo?.id) {
      return;
    }
    const existingEventTypes = (clubInfo.eventTypes ?? []).map(et => ({
      id: String(et.id),
      label: et.name,
    }));
    if (isDuplicateLabel(existingEventTypes, label)) {
      Toast.show({ type: 'error', text1: t('error'), text2: t('label_already_exists') });
      return;
    }
    const existingIds = new Set((clubInfo.eventTypes ?? []).map(et => et.id));

    setIsSaving(true);
    try {
      const created = await createFacilityProgramTypeAction(clubInfo.id, label);
      if (!created) {
        Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
        return;
      }

      const fresh = await getFacilityAction(clubInfo.id);
      const createdType = (fresh?.eventTypes ?? []).find(
        (et: { id: number; name: string }) => et.name === label && !existingIds.has(et.id),
      );
      if (!fresh || !createdType) {
        Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
        return;
      }

      const freshConfig = parseCalendarColors(fresh);
      const updatedColors: CalendarColorConfig = {
        ...freshConfig,
        programTypes: {
          ...freshConfig.programTypes,
          [createdType.id]: { color: selectedColor, label },
        },
      };
      const result = await updateFacilityCalendarColorsAction(fresh.id, updatedColors);
      if (result) {
        setClubInfo({ ...fresh, calendarColors: JSON.stringify(updatedColors) });
        Toast.show({ type: 'success', text1: t('success'), text2: t('colors_saved') });
        cancelAdding();
      } else {
        Toast.show({ type: 'error', text1: t('error'), text2: t('save_failed') });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const fetchTargetOptions = async (
    category: CustomTypeCategory,
  ): Promise<DropdownItem<string>[]> => {
    if (category === 'program') {
      return (clubInfo?.eventTypes ?? []).map((et: { id: number; name: string }) => ({
        label: et.name,
        value: String(et.id),
      }));
    }
    const cached = targetOptionsCacheRef.current[category];
    if (cached) {
      return cached;
    }
    if (!clubInfo?.id) {
      return [];
    }
    const res = await getLeaguesAction(
      clubInfo.id,
      0,
      moment().format('YYYY-MM-DD'),
      false,
      undefined,
      { type: category },
    );
    const events: any[] = (res && (res as any).data) || [];
    const options = events.map(ev => ({ label: ev.name, value: String(ev.id) }));
    targetOptionsCacheRef.current[category] = options;
    return options;
  };

  const loadTargetOptions = async (category: CustomTypeCategory) => {
    setIsLoadingTargets(true);
    setNewTypeTarget(undefined);
    try {
      setTargetOptions(await fetchTargetOptions(category));
    } finally {
      setIsLoadingTargets(false);
    }
  };

  
  const loadEditTargetOptions = async (category: CustomTypeCategory, preserveTarget = false) => {
    setIsLoadingEditTargets(true);
    if (!preserveTarget) {
      setEditTypeTarget(undefined);
    }
    try {
      setEditTargetOptions(await fetchTargetOptions(category));
    } finally {
      setIsLoadingEditTargets(false);
    }
  };

  const startAdding = (section: AddingSection) => {
    setEditingId(null);
    setAddingSection(section);
    setTypeName('');
    setNewBlockLabel('');
    setSelectedColor(COLOR_PALETTE[0]);
    setIsCustomPickerOpen(false);
    if (section === 'reservation') {
      setNewTypeCategory('league');
      loadTargetOptions('league');
    }
  };

  const cancelAdding = () => {
    setAddingSection(null);
    setTypeName('');
    setNewBlockLabel('');
    setIsCustomPickerOpen(false);
  };

  const startEditing = (item: CalendarColorItem) => {
    setAddingSection(null);
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditColor(item.color);
    setIsEditCustomPickerOpen(false);
    if (item.kind === 'custom') {
      const category = (item.category as CustomTypeCategory) || 'league';
      const hasTarget = item.targetId != null;
      setEditTypeCategory(category);
      setEditTypeTarget(
        hasTarget ? { label: item.targetName || '', value: String(item.targetId) } : undefined,
      );
      setEditTargetOptions([]);
      loadEditTargetOptions(category, hasTarget);
    }
  };

  const cancelEditing = () => {
    setEditingId(null);
    setIsEditCustomPickerOpen(false);
  };

  const renderPalette = (
    selected: string,
    onSelect: (c: string) => void,
    isCustomOpen: boolean,
    onToggleCustom: () => void,
    gesture: any,
    thumbStyle: any,
    onTrackLayout: (width: number) => void,
  ) => (
    <>
      <View style={styles.palette}>
        {COLOR_PALETTE.map(c => (
          <Pressable
            key={c}
            onPress={() => onSelect(c)}
            style={[
              styles.paletteSwatch,
              { backgroundColor: c },
              selected === c && styles.paletteSwatchSelected,
            ]}
          />
        ))}
        <Pressable onPress={onToggleCustom}>
          <LinearGradient
            colors={GRADIENT_COLORS}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.paletteSwatch, isCustomOpen && styles.paletteSwatchSelected]}
          />
        </Pressable>
      </View>

      {isCustomOpen && (
        <View style={styles.customPicker}>
          <View style={styles.palette}>
            {EXTENDED_COLOR_PALETTE.map(c => (
              <Pressable
                key={c}
                onPress={() => onSelect(c)}
                style={[
                  styles.paletteSwatch,
                  { backgroundColor: c },
                  selected === c && styles.paletteSwatchSelected,
                ]}
              />
            ))}
          </View>

          <GestureDetector gesture={gesture}>
            <Animated.View
              style={styles.hueSliderTrack}
              onLayout={e => onTrackLayout(e.nativeEvent.layout.width)}>
              <LinearGradient
                colors={['#FF003C', '#FF7A00', '#FFEE00', '#00FFB2', '#00C2FF', '#7F1DFF', '#FF003C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.hueSliderGradient}
              />
              <Animated.View
                style={[styles.hueSliderThumb, { backgroundColor: selected }, thumbStyle]}
              />
            </Animated.View>
          </GestureDetector>

          <View style={styles.customPickerFooter}>
            <View style={[styles.swatch, styles.previewSwatch, { backgroundColor: selected }]} />
            <Text style={styles.hexText}>{selected.toUpperCase()}</Text>
            <View style={{ flex: 1 }} />
            <Pressable style={styles.useBtn} onPress={onToggleCustom}>
              <Text style={styles.saveBtnText}>{t('use')}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </>
  );

 
  const renderTargetPicker = (
    category: CustomTypeCategory,
    onCategoryChange: (category: CustomTypeCategory) => void,
    target: DropdownItem<string> | undefined,
    onTargetChange: (item: DropdownItem<string>) => void,
    options: DropdownItem<string>[],
    isLoading: boolean,
  ) => (
    <>
      <Text style={styles.optionalText}>
        <Text style={styles.optionalBold}>{t('optional_prefix')} </Text>
        {t('assign_color_to_event')}
      </Text>
      <View style={styles.targetRow}>
        <DropdownComponent
          disabled={false}
          label={t('event_type')}
          data={EVENT_TYPE_OPTIONS}
          containerStyle={styles.targetDropdown}
          value={{ label: '', value: category }}
          onValueChange={item => onCategoryChange(item.value as CustomTypeCategory)}
        />
        <DropdownComponent
          disabled={isLoading || options.length === 0}
          data={options}
          containerStyle={styles.targetDropdown}
          placeHolder={
            isLoading
              ? t('loading')
              : options.length === 0
                ? t('no_items_found')
                : TARGET_PLACEHOLDER[category]
          }
          value={target}
          onValueChange={onTargetChange}
        />
      </View>
    </>
  );

  // Matches DropdownComponent's `labelInside` box: a small caption above the
  // value, on a neutral95 field — the same "Input" visual used by the target
  // picker dropdowns, applied here to the plain-text label field.
  const renderLabeledField = (
    value: string,
    onChangeText: (v: string) => void,
    caption: string,
  ) => (
    <View style={styles.fieldBox}>
      <Text style={styles.fieldCaption}>{caption}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={caption}
        placeholderTextColor={myColors.neutral70}
        style={styles.fieldInput}
      />
    </View>
  );

  const renderRow = (item: CalendarColorItem, deletable: boolean) => {
    if (editingId === item.id) {
      return (
        <View key={item.id} style={styles.addForm}>
          <View style={styles.addFormTopRow}>
            <View style={[styles.swatch, styles.previewSwatch, { backgroundColor: editColor }]} />
            {renderLabeledField(editLabel, setEditLabel, t('label'))}
            <Pressable
              style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
              disabled={isSaving}
              onPress={() => saveEdit(item)}>
              {isSaving ? (
                <ActivityIndicator size="small" color={myColors.white} />
              ) : (
                <Text style={styles.saveBtnText}>{t('save')}</Text>
              )}
            </Pressable>
            {deletable && (
              <Pressable
                hitSlop={8}
                disabled={isSaving}
                style={[styles.deleteIconBtn, isSaving && styles.saveBtnDisabled]}
                onPress={() => deleteItem(item)}>
                {deletingId === item.id ? (
                  <ActivityIndicator size="small" color={myColors.error} />
                ) : (
                  <TrashSvg width={normalize(16)} height={normalize(16)} />
                )}
              </Pressable>
            )}
          </View>

          <View
            style={[
              styles.labelPill,
              styles.labelPillRow,
              { backgroundColor: `${editColor}1F`, borderColor: `${editColor}55` },
            ]}>
            <Text style={[styles.labelText, { color: editColor }]} numberOfLines={1}>
              {editLabel || item.label}
            </Text>
          </View>

          {renderPalette(
            editColor,
            setEditColor,
            isEditCustomPickerOpen,
            () => setIsEditCustomPickerOpen(v => !v),
            editHueGesture,
            editHueThumbStyle,
            w => {
              editHueTrackWidth.value = w;
            },
          )}

          {item.kind === 'custom' &&
            renderTargetPicker(
              editTypeCategory,
              category => {
                setEditTypeCategory(category);
                loadEditTargetOptions(category);
              },
              editTypeTarget,
              targetItem => setEditTypeTarget(targetItem),
              editTargetOptions,
              isLoadingEditTargets,
            )}
        </View>
      );
    }

    return (
      <View key={item.id} style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: item.color }]} />
        <View
          style={[
            styles.labelPill,
            { backgroundColor: `${item.color}1F`, borderColor: `${item.color}55` },
          ]}>
          <Text style={[styles.labelText, { color: item.color }]} numberOfLines={1}>
            {item.label}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          hitSlop={8}
          disabled={isSaving}
          style={[styles.iconBtn, isSaving && styles.saveBtnDisabled]}
          onPress={() => startEditing(item)}>
          <EditSvg width={normalize(16)} height={normalize(16)} />
        </Pressable>
        {deletable && (
          <Pressable
            hitSlop={8}
            disabled={isSaving}
            style={[styles.iconBtn, isSaving && styles.saveBtnDisabled]}
            onPress={() => deleteItem(item)}>
            {deletingId === item.id ? (
              <ActivityIndicator size="small" color={myColors.error} />
            ) : (
              <TrashSvg width={normalize(16)} height={normalize(16)} />
            )}
          </Pressable>
        )}
      </View>
    );
  };

  const renderAddForm = () => (
    <View style={styles.addForm}>
      <View style={styles.addFormTopRow}>
        <View style={[styles.swatch, styles.previewSwatch, { backgroundColor: selectedColor }]} />
        {renderLabeledField(
          addingSection === 'block' ? newBlockLabel : typeName,
          addingSection === 'block' ? setNewBlockLabel : setTypeName,
          addingSection === 'program'
            ? t('program_type')
            : addingSection === 'block'
              ? t('block_type')
              : t('reservation_type'),
        )}
      </View>

      {renderPalette(
        selectedColor,
        setSelectedColor,
        isCustomPickerOpen,
        () => setIsCustomPickerOpen(v => !v),
        hueGesture,
        hueThumbStyle,
        w => {
          hueTrackWidth.value = w;
        },
      )}

      {addingSection === 'reservation' &&
        renderTargetPicker(
          newTypeCategory,
          category => {
            setNewTypeCategory(category);
            loadTargetOptions(category);
          },
          newTypeTarget,
          item => setNewTypeTarget(item),
          targetOptions,
          isLoadingTargets,
        )}

      <View style={styles.addFormActions}>
        <Pressable onPress={cancelAdding} style={styles.cancelBtn}>
          <Text style={styles.cancelBtnText}>{t('cancel')}</Text>
        </Pressable>
        <Pressable
          disabled={isSaving}
          style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
          onPress={() => {
            if (addingSection === 'reservation') {
              saveNewReservationType();
            } else if (addingSection === 'block') {
              saveNewBlockType();
            } else {
              saveNewProgramType();
            }
          }}>
          {isSaving ? (
            <ActivityIndicator size="small" color={myColors.white} />
          ) : (
            <Text style={styles.saveBtnText}>{t('add')}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );

  return (
    <Modal
      useNativeDriver={true}
      animationInTiming={500}
      animationOutTiming={500}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      isVisible={isVisible}
      onBackdropPress={onClose}
      style={styles.modalWrapper}>
      <GestureHandlerRootView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('colors')}</Text>
          <Pressable onPress={onClose}>
            <CloseSvg />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} style={styles.body}>
          <Text style={styles.sectionTitle}>{t('default')}</Text>
          {defaultColors.map(item => renderRow(item, false))}

          <Text style={[styles.sectionTitle, { marginTop: normalize(20) }]}>
            {t('custom_reservations_lessons')}
          </Text>
          {customColors.map(item => renderRow(item, true))}
          {addingSection === 'reservation' ? (
            renderAddForm()
          ) : (
            <Pressable
              disabled={isSaving}
              style={[styles.addBtn, isSaving && styles.saveBtnDisabled]}
              onPress={() => startAdding('reservation')}>
              <PlusSvg width={normalize(14)} height={normalize(14)} />
              <Text style={styles.addBtnText}>{t('add_new')}</Text>
            </Pressable>
          )}

          <Text style={[styles.sectionTitle, { marginTop: normalize(20) }]}>
            {t('custom_blocks')}
          </Text>
          {customBlockColors.map(item => renderRow(item, true))}
          {addingSection === 'block' ? (
            renderAddForm()
          ) : (
            <Pressable
              disabled={isSaving}
              style={[styles.addBtn, isSaving && styles.saveBtnDisabled]}
              onPress={() => startAdding('block')}>
              <PlusSvg width={normalize(14)} height={normalize(14)} />
              <Text style={styles.addBtnText}>{t('add_new')}</Text>
            </Pressable>
          )}

          <Text style={[styles.sectionTitle, { marginTop: normalize(20) }]}>
            {t('programs')}
          </Text>
          {programColors.map(item => renderRow(item, true))}
          {addingSection === 'program' ? (
            renderAddForm()
          ) : (
            <Pressable
              disabled={isSaving}
              style={[styles.addBtn, isSaving && styles.saveBtnDisabled]}
              onPress={() => startAdding('program')}>
              <PlusSvg width={normalize(14)} height={normalize(14)} />
              <Text style={styles.addBtnText}>{t('add_new')}</Text>
            </Pressable>
          )}
        </ScrollView>

        {/* A second native <Modal> can't stack on top of this one — see
            react-native-modal's own README ("Showing multiple modals at
            the same time is not doable because of a react-native bug") —
            so the delete confirmation renders as an in-place overlay
            inside this modal instead of using the shared ConfirmModal. */}
        {!!confirmDeleteItem && (
          <View style={styles.confirmOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setConfirmDeleteItem(null)} />
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>{t('confirm_delete')}</Text>
              <Text style={styles.confirmMessage}>{t('delete_color_type_msg')}</Text>
              <View style={styles.confirmActions}>
                <Pressable
                  style={styles.confirmCancelBtn}
                  onPress={() => setConfirmDeleteItem(null)}>
                  <Text style={styles.confirmCancelText}>{t('cancel')}</Text>
                </Pressable>
                <Pressable style={styles.confirmDeleteBtn} onPress={performDelete}>
                  <Text style={styles.confirmDeleteText}>{t('confirm_delete')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        
        {isVisible && <Toast config={toastConfig} props={{ host: 'calendar-colors-modal' }} />}
      </GestureHandlerRootView>
    </Modal>
  );
};

export default CalendarColorsModal;

const styles = StyleSheet.create({
  modalWrapper: {
    margin: 0,
    justifyContent: 'flex-end',
  },
  container: {
    maxHeight: '85%',
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingTop: normalize(20),
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(28),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  body: {
    marginBottom: normalize(4),
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
    marginBottom: normalize(10),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
    gap: normalize(10),
  },
  swatch: {
    width: normalize(14),
    height: normalize(14),
    borderRadius: normalize(4),
  },
  labelPill: {
    borderRadius: normalize(4),
    borderWidth: 1,
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
  },
  labelPillRow: {
    alignSelf: 'flex-start',
  },
  labelText: {
    fontFamily: font[600],
    fontSize: normalize(12),
  },
  iconBtn: {
    padding: normalize(4),
  },
  deleteIconBtn: {
    padding: normalize(8),
    borderRadius: normalize(6),
    backgroundColor: `${myColors.error}1A`,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingVertical: normalize(10),
  },
  addBtnText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  addForm: {
    paddingVertical: normalize(12),
    gap: normalize(12),
  },
  addFormTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  previewSwatch: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(6),
  },
  fieldBox: {
    flex: 1,
    height: normalize(40),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  fieldCaption: {
    fontFamily: font[400],
    fontSize: normalize(10),
    lineHeight: normalize(12),
    color: myColors.neutral70,
    textTransform: 'capitalize',
  },
  fieldInput: {
    padding: 0,
    height: normalize(20),
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  optionalText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: myColors.neutral30,
  },
  optionalBold: {
    fontFamily: font[700],
  },
  targetRow: {
    flexDirection: 'row',
    gap: normalize(10),
  },
  targetDropdown: {
    flex: 1,
    paddingTop: normalize(6),
    paddingBottom: normalize(6),
  },
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  paletteSwatch: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
  },
  paletteSwatchSelected: {
    borderWidth: 2,
    borderColor: myColors.primary,
  },
  customPicker: {
    gap: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    padding: normalize(12),
  },
  hueSliderTrack: {
    height: normalize(8),
    justifyContent: 'center',
  },
  hueSliderGradient: {
    height: normalize(6),
    borderRadius: normalize(3),
  },
  hueSliderThumb: {
    position: 'absolute',
    width: HUE_THUMB_SIZE,
    height: HUE_THUMB_SIZE,
    borderRadius: HUE_THUMB_SIZE / 2,
    borderWidth: 3,
    borderColor: myColors.white,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  customPickerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  hexText: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  useBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(6),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(18),
  },
  addFormActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: normalize(16),
  },
  cancelBtn: {
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(4),
  },
  cancelBtnText: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  saveBtn: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(6),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(20),
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.white,
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(20),
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  confirmCard: {
    width: '100%',
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(16),
  },
  confirmTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginBottom: normalize(6),
  },
  confirmMessage: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
    marginBottom: normalize(14),
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: normalize(10),
  },
  confirmCancelBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  confirmDeleteBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: myColors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
