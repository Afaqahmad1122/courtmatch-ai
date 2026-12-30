import BackDrop from './BackDrop'
import { Text, StyleSheet } from 'react-native'
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet'
import React, { ReactNode, useEffect, useMemo, useRef } from 'react'


type BottomSheetLayoutProps = {
    children?: ReactNode;
    isBottomSheetOpen?: boolean;
    onDismiss?: (() => void) | undefined;
};

const BottomSheetLayout: React.FC<BottomSheetLayoutProps> = ({
    children,
    onDismiss,
    isBottomSheetOpen,
}) => {


    const snapPoints = useMemo(() => [], []);
    const bottomSheetRef = useRef<BottomSheet>(null);



    useEffect(() => {
        isBottomSheetOpen ?
            bottomSheetRef.current?.expand() :
            bottomSheetRef.current?.close();
    }, [isBottomSheetOpen]);


    return (
        <BottomSheet
            index={-1}
            onClose={onDismiss}
            enableDynamicSizing
            ref={bottomSheetRef}
            animateOnMount={true}
            snapPoints={snapPoints}
            enablePanDownToClose={true}
            backdropComponent={BackDrop}
            enableContentPanningGesture
        >

            <BottomSheetView >
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                <Text style={{ padding: 10 }}>Awesome 🎉</Text>
                {children}


            </BottomSheetView>

        </BottomSheet>
    )
}


const styles = StyleSheet.create({

})

export default BottomSheetLayout;