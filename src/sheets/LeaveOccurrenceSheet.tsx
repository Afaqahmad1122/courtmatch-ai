import { Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import TitleText from '../components/TitleText';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function LeaveOccurrenceSheet(props: SheetProps<'leave-occurrence-sheet'>) {
  const { label, onLeave } = props.payload ?? {};

  const handlePress = async () => {
    await SheetManager.hide('leave-occurrence-sheet');
    onLeave?.();
  };

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
        <Pressable style={styles.row} onPress={handlePress}>
          <TitleText color={myColors.error40} size={14} lh={24} numberOfLines={2}>
            {`Leave Occurrence (${label})`}
          </TitleText>
        </Pressable>
      </View>
    </ActionSheet>
  );
}

export default LeaveOccurrenceSheet;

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
});
