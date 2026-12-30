import React from 'react';
import { Text, Modal, Pressable, StyleSheet, GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { CameraSvg, GallerySvg } from '../assets/icons';


interface Props {
    visible: boolean,
    cancel?: ((event: GestureResponderEvent) => void) | undefined,
    cameraHandler: ((event: GestureResponderEvent) => void) | undefined,
    galleryHandler: ((event: GestureResponderEvent) => void) | undefined,
}

const ImageModal = (props: Props) => {

    const { t } = useTranslation();


    return (
        <Modal
            visible={props.visible}
            // animationType='fade'
            transparent
            style={{ justifyContent: 'flex-end', margin: 0 }}
        >

            <Pressable style={styles.backdropContainer}
                onPress={props.cancel}>

                <SafeAreaView style={styles.options}>

                    <Pressable style={styles.option} onPress={props.galleryHandler}>
                        <GallerySvg />
                        <Text>{t('library')}</Text>
                    </Pressable>

                    <Pressable style={styles.option} onPress={props.cameraHandler}>
                        <CameraSvg />
                        <Text>{t('camera')}</Text>
                    </Pressable>

                </SafeAreaView>

            </Pressable>

        </Modal>
    )
}

const styles = StyleSheet.create({
    backdropContainer: {
        flex: 1,
        zIndex: 1,
        width: '100%',
        height: '100%',
        position: 'absolute',
        backgroundColor: '#0008',
        justifyContent: "flex-end",
    },
    options: {
        flexDirection: 'row',
        height: normalize(140),
        backgroundColor: 'white',
        borderTopLeftRadius: normalize(20),
        borderTopRightRadius: normalize(20),
    },
    option: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ImageModal;