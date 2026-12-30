import ActionSheet, {
  ScrollView,
  SheetProps,
  SheetManager,
} from 'react-native-actions-sheet';
import ROW from '../components/ROW';
import ProgramDetailBottomSheet from '../components/ProgramDetailBottomSheet';

function ProgramDetailSheet(props: SheetProps<'program-detail-sheet'>) {
  const payload = props.payload;
  if (!payload?.program) return null;
  return (
    <ActionSheet gestureEnabled isModal={false} onClose={() => payload?.onClose?.()}>
      <ScrollView>
        <ROW p={16}>
          <ProgramDetailBottomSheet
            program={payload.program}
            facilityId={payload.facilityId}
            timeFormat={payload.timeFormat}
            canManage={payload.canManage}
            onClose={() => SheetManager.hide('program-detail-sheet')}
            onOpenChat={chatId => payload.onOpenChat?.(chatId)}
            onEdit={() => payload.onEdit?.()}
            onCancel={() => payload.onCancel?.()}
          />
        </ROW>
      </ScrollView>
    </ActionSheet>
  );
}

export default ProgramDetailSheet;
