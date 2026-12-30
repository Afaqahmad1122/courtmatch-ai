import React from 'react'
import Modal from 'react-native-modal'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { lightTheme } from '../constants/theme'
import { CloseSvg, EmptyCourtSvg, } from '../assets/icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'

interface Props {
    isVisible: boolean,
    onClose: () => void,
}

const NoCourtModal: React.FC<Props> = (props) => {


    const colors = lightTheme.colors
    const { t } = useTranslation()


    return (
        <Modal
            useNativeDriver={true}
            animationInTiming={700}
            animationOutTiming={700}
            animationIn='slideInDown'
            animationOut='slideOutDown'
            isVisible={props.isVisible}
        >
            <View style={[styles.container, { backgroundColor: colors.background, }]}>

                <View style={styles.header}>

                    <View style={{ flex: 1 }} />



                    <Pressable
                        onPress={props.onClose}
                        style={{ flex: 1, alignItems: 'flex-end' }}
                    >
                        <CloseSvg />
                    </Pressable>

                </View>

                <View style={styles.body}>

                    <EmptyCourtSvg />

                    <View style={{ marginTop: normalize(24) }}>
                        <Text style={styles.title}>{t('empty_court_title')}</Text>
                        <Text style={styles.subTitle}>{t('empty_court_subtitle')}</Text>
                    </View>

                </View>

            </View>
        </Modal >
    )
}

export default NoCourtModal

const styles = StyleSheet.create({
    container: {
        borderRadius: normalize(4),
        paddingVertical: normalize(20),
        paddingHorizontal: normalize(24),
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between'
    },
    body: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: normalize(20)
    },
    title: {
        textAlign: 'center',
        fontFamily: font[700],
        fontSize: normalize(16),
        lineHeight: normalize(24),
        color: myColors.neutral70
    },
    subTitle: {
        textAlign: 'center',
        fontFamily: font[400],
        marginTop: normalize(4),
        fontSize: normalize(14),
        lineHeight: normalize(20),
        color: myColors.neutral70,
    }
})