import { BottomSheetBackdrop, BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import React from 'react';

const BackDrop = (props: BottomSheetBackdropProps) => {
    return <BottomSheetBackdrop {...props}
        enableTouchThrough={false}
        disappearsOnIndex={-1}
        appearsOnIndex={0} />;
};

export default BackDrop;
