import React from 'react'
import Modal from 'react-native-modal'
import { CloseSvg } from '../assets/icons'
import font from '../constants/font.style'
import { myColors, lightTheme } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

interface Props {
    isVisible: boolean
    title: string
    message: string
    confirmLabel: string
    cancelLabel?: string
    confirmColor?: string
    isLoading?: boolean
    onClose: () => void
    onConfirm: () => void
}

const ConfirmActionModal: React.FC<Props> = ({
    isVisible,
    title,
    message,
    confirmLabel,
    cancelLabel = 'Cancel',
    confirmColor = myColors.error,
    isLoading = false,
    onClose,
    onConfirm,
}) => {
    const handleClose = () => {
        if (!isLoading) onClose()
    }

    return (
        <Modal
            useNativeDriver
            animationInTiming={400}
            animationOutTiming={400}
            animationIn="fadeIn"
            animationOut="fadeOut"
            isVisible={isVisible}
            onBackButtonPress={handleClose}
            onBackdropPress={handleClose}>
            <View style={[styles.container, { backgroundColor: lightTheme.colors.background }]}>
                <View style={styles.header}>
                    <Text style={styles.title}>{title}</Text>
                    <Pressable onPress={handleClose} hitSlop={normalize(8)} disabled={isLoading}>
                        <CloseSvg />
                    </Pressable>
                </View>

                <Text style={styles.subTitle}>{message}</Text>

                <View style={styles.actions}>
                    <Pressable onPress={handleClose} disabled={isLoading} style={styles.cancelBtn}>
                        <Text style={styles.cancelText}>{cancelLabel}</Text>
                    </Pressable>
                    <Pressable
                        onPress={onConfirm}
                        disabled={isLoading}
                        style={[styles.confirmBtn, { backgroundColor: confirmColor }, isLoading && styles.disabled]}>
                        {isLoading ? <ActivityIndicator color={myColors.white} /> : null}
                        <Text style={styles.confirmText}>{confirmLabel}</Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    )
}

export default React.memo(ConfirmActionModal)

const styles = StyleSheet.create({
    container: {
        borderRadius: normalize(4),
        paddingVertical: normalize(20),
        paddingHorizontal: normalize(24),
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: normalize(12),
    },
    title: {
        flex: 1,
        fontFamily: font[700],
        fontSize: normalize(18),
        lineHeight: normalize(24),
        color: myColors.neutral70,
    },
    subTitle: {
        marginTop: normalize(16),
        fontFamily: font[400],
        color: myColors.neutral,
        fontSize: normalize(14),
        lineHeight: normalize(20),
    },
    actions: {
        marginTop: normalize(24),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: normalize(16),
    },
    cancelBtn: {
        height: normalize(40),
        paddingHorizontal: normalize(8),
        justifyContent: 'center',
    },
    cancelText: {
        fontFamily: font[700],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral30,
    },
    confirmBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: normalize(8),
        height: normalize(40),
        paddingHorizontal: normalize(16),
        borderRadius: normalize(4),
    },
    confirmText: {
        fontFamily: font[700],
        color: myColors.white,
        fontSize: normalize(14),
        lineHeight: normalize(24),
    },
    disabled: { opacity: 0.6 },
})
