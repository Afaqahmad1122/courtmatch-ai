import BackDrop from './BackDrop';
import {StyleSheet, useWindowDimensions} from 'react-native';
import {normalize} from '../utils/responsive';
import {
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import React, {ReactNode, useCallback, useEffect, useMemo, useRef} from 'react';
import bottomSheetModal from '@gorhom/bottom-sheet/lib/typescript/components/bottomSheetModal';
import ROW from './ROW';

type BottomSheetModalLayoutProps = {
  children?: ReactNode;
  isBottomSheetOpen?: boolean;
  onDismiss?: (() => void) | undefined;
};

const BottomSheetModalLayout: React.FC<BottomSheetModalLayoutProps> = ({
  children,
  onDismiss,
  isBottomSheetOpen,
}) => {
  const bottomSheetModalRef = useRef<bottomSheetModal>(null);
  const {height: windowHeight} = useWindowDimensions();

  const snapPoints = useMemo(() => [], []);

  const handleSheetChanges = useCallback((index: number) => {
    // console.log('handleSheetChanges', index);
  }, []);

  useEffect(() => {
    isBottomSheetOpen
      ? bottomSheetModalRef.current?.present()
      : bottomSheetModalRef.current?.close();
  }, [isBottomSheetOpen]);

  return (
    <BottomSheetModal
      onDismiss={onDismiss}
      snapPoints={snapPoints}
      ref={bottomSheetModalRef}
      enableDynamicSizing={true}
      maxDynamicContentSize={windowHeight * 0.85}
      backdropComponent={BackDrop}
      onChange={handleSheetChanges}
      >
      <BottomSheetScrollView showsVerticalScrollIndicator={false}>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  contentContainer: {
    margin: normalize(16),
  },
});

export default BottomSheetModalLayout;
