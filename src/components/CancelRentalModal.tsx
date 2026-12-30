import React from 'react'
import Modal from 'react-native-modal'
import { CloseSvg } from '../assets/icons'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { lightTheme } from '../constants/theme'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'

interface Props {
    isVisible: boolean;
    onClose: () => void;
    onCancel: () => void;
}

const CancelRentalModal: React.FC<Props> = ({ isVisible, onCancel, onClose }) => {

    const colors = lightTheme.colors
    const { t } = useTranslation()
    const { width: screenWidth } = useWindowDimensions()
    const isSmallScreen = screenWidth <= 360

    return (
        <Modal
            useNativeDriver={true}
            animationInTiming={500}
            animationOutTiming={500}
            animationIn='slideInUp'
            animationOut='slideOutDown'
            isVisible={isVisible}
            onBackdropPress={onClose}
            style={styles.modalWrapper}
        >
            <View style={[styles.container, { backgroundColor: colors.background }]}>

                <View style={styles.handle} />

                <View style={styles.header}>

                    <Text style={styles.title}>{t('cancel_rental_reservation')}</Text>

                    <Pressable
                        onPress={onClose}
                        hitSlop={normalize(8)}
                    >
                        <CloseSvg />
                    </Pressable>

                </View>

                <Text style={styles.subTitle}>{t('cancel_rental_reservation_sub')}</Text>

                <View style={[styles.actions, isSmallScreen && styles.actionsColumn]}>

                    <Pressable onPress={onClose} style={[styles.noContainer, isSmallScreen && styles.fullWidthBtn]}>
                        <Text style={styles.noCancel}>{t('cancel')}</Text>
                    </Pressable>

                    <Pressable
                        onPress={onCancel}
                        style={[styles.yesContainer, isSmallScreen && styles.fullWidthBtn]}
                    >
                        <Text style={styles.yesText}>{t('cancel_and_refund')}</Text>
                    </Pressable>

                </View>

            </View>

        </Modal>
    )
}

export default CancelRentalModal

const styles = StyleSheet.create({
    modalWrapper: {
        margin: 0,
        justifyContent: 'flex-end',
    },
    container: {
        borderTopLeftRadius: normalize(24),
        borderTopRightRadius: normalize(24),
        paddingTop: normalize(14),
        paddingBottom: normalize(16),
        paddingHorizontal: normalize(20),
        shadowColor: 'rgba(109, 109, 109, 1)',
        shadowOffset: { width: 2, height: 0 },
        shadowOpacity: 0.10,
        shadowRadius: 12,
        elevation: 4,
    },
    handle: {
        width: normalize(64),
        height: normalize(4),
        borderRadius: normalize(2),
        backgroundColor: myColors.neutral80,
        alignSelf: 'center',
        marginBottom: normalize(16),
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    title: {
        flexShrink: 1,
        fontFamily: font[700],
        fontSize: normalize(16),
        lineHeight: normalize(24),
        color: myColors.error40,
    },
    subTitle: {
        fontFamily: font[400],
        marginTop: normalize(20),
        color: myColors.neutral30,
        fontSize: normalize(14),
        lineHeight: normalize(24),
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: normalize(16),
        marginTop: normalize(30),
    },
    actionsColumn: {
        flexDirection: 'column-reverse',
        alignItems: 'stretch',
    },
    fullWidthBtn: {
        width: '100%',
    },
    noContainer: {
        height: normalize(48),
        borderRadius: normalize(4),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        justifyContent: 'center',
        alignItems: 'center',
    },
    noCancel: {
        fontFamily: font[700],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral30,
    },
    yesContainer: {
        height: normalize(48),
        backgroundColor: myColors.error,
        borderRadius: normalize(4),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
        justifyContent: 'center',
        alignItems: 'center',
    },
    yesText: {
        fontFamily: font[700],
        color: myColors.white,
        fontSize: normalize(14),
        lineHeight: normalize(24),
    }
})
