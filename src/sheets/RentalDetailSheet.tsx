import ActionSheet, { SheetProps, SheetManager } from 'react-native-actions-sheet';
import ROW from '../components/ROW';
import ResDetailRentalBottomSheet from '../components/ResDetailRentalBottomSheet';

function RentalDetailSheet(props: SheetProps<'rental-detail-sheet'>) {
    const payload = props.payload;
    if (!payload?.detail) return null;
    return (
        <ActionSheet gestureEnabled isModal={false} onClose={() => payload?.onClose?.()}>
            <ROW p={16}>
                <ResDetailRentalBottomSheet
                    item={payload.detail}
                    timeFormat={payload.timeFormat}
                    canManage={!!payload.canManage}
                    onClose={() => SheetManager.hide('rental-detail-sheet')}
                    onConfirm={() => payload.onConfirm?.()}
                    onCancel={() => payload.onCancel?.()}
                />
            </ROW>
        </ActionSheet>
    );
}

export default RentalDetailSheet;
