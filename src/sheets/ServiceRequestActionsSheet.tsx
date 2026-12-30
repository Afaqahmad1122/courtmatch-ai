import { Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function ServiceRequestActionsSheet(props: SheetProps<'service-request-actions-sheet'>) {
  const { t } = useTranslation();
  const { canEdit, onEdit, onCancel } = props.payload ?? {};

  const runAndClose = async (action?: () => void) => {
    await SheetManager.hide('service-request-actions-sheet');
    action?.();
  };

  const actions = [
    ...(canEdit
      ? [
          {
            key: 'edit',
            label: t('edit_request') || 'Edit Request',
            color: myColors.neutral30,
            onPress: () => runAndClose(onEdit),
          },
        ]
      : []),
    {
      key: 'cancel',
      label: t('cancel_request') || 'Cancel Request',
      color: myColors.error,
      onPress: () => runAndClose(onCancel),
    },
  ];

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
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

export default ServiceRequestActionsSheet;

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
  container: { paddingTop: normalize(8), paddingBottom: normalize(24) },
  row: { paddingHorizontal: normalize(20), paddingVertical: normalize(16) },
  divider: { height: 1, backgroundColor: myColors.neutral90 },
});
