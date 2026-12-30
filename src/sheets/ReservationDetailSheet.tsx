import ActionSheet, { SheetProps, SheetManager } from 'react-native-actions-sheet';
import ROW from '../components/ROW';
import ResDetailBottomSheet from '../components/ResDetailBottomSheet';

function ReservationDetailSheet(props: SheetProps<'reservation-detail-sheet'>) {
    const payload = props.payload;
    if (!payload?.detail) return null;
    return (
        <ActionSheet gestureEnabled isModal={false} onClose={() => payload?.onClose?.()}>
            <ROW p={16}>
                <ResDetailBottomSheet
                    item={payload.detail}
                    timeFormat={payload.timeFormat}
                    facilityId={payload.facilityId}
                    hideCourtSelection={payload.hideCourtSelection}
                    courtVisibilityTiming={payload.courtVisibilityTiming}
                    allowPrivateToggle={payload.allowPrivateToggle}
                    onClose={() => SheetManager.hide('reservation-detail-sheet')}
                    onConfirm={() => payload.onConfirm?.()}
                    onCancel={() => payload.onCancel?.()}
                />
            </ROW>
        </ActionSheet>
    );
}

export default ReservationDetailSheet;
