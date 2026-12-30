import { Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import { CloseSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function AdminOccurrenceMenuSheet(props: SheetProps<'admin-occurrence-menu-sheet'>) {
  const { t } = useTranslation();
  const { title, editLabel, onEdit, onManageParticipants, onCancel, cancelLabel } = props.payload ?? {};

  const runAndClose = async (action?: () => void) => {
    await SheetManager.hide('admin-occurrence-menu-sheet');
    action?.();
  };

  const actions = [
    ...(onEdit
      ? [
          {
            key: 'edit',
            label: editLabel || t('edit') || 'Edit',
            color: myColors.neutral30,
            onPress: () => runAndClose(onEdit),
          },
        ]
      : []),
    ...(onManageParticipants
      ? [
          {
            key: 'manage_participants',
            label: t('manage_participants') || 'Manage Participants',
            color: myColors.neutral30,
            onPress: () => runAndClose(onManageParticipants),
          },
        ]
      : []),
    ...(onCancel
      ? [
          {
            key: 'cancel',
            label: cancelLabel || t('cancel') || 'Cancel',
            color: myColors.error,
            onPress: () => runAndClose(onCancel),
          },
        ]
      : []),
  ];

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={17}>
            {title || t('actions') || 'Actions'}
          </TitleText>
          <Pressable hitSlop={8} onPress={() => SheetManager.hide('admin-occurrence-menu-sheet')}>
            <CloseSvg width={normalize(28)} height={normalize(28)} />
          </Pressable>
        </View>
        {actions.map((action, index) => (
          <View key={action.key}>
            <Pressable style={styles.row} onPress={action.onPress}>
              <TitleText color={action.color} size={16} lh={22}>
                {action.label}
              </TitleText>
            </Pressable>
            {index < actions.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
      </View>
    </ActionSheet>
  );
}

export default AdminOccurrenceMenuSheet;

const styles = StyleSheet.create({
  sheetContainer: {
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: myColors.white,
    shadowColor: 'rgba(109, 109, 109, 0.10)',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  container: { paddingTop: normalize(16), paddingBottom: normalize(24) },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(8),
  },
  row: { paddingHorizontal: normalize(20), paddingVertical: normalize(16) },
  divider: { height: 1, backgroundColor: myColors.neutral90 },
});
