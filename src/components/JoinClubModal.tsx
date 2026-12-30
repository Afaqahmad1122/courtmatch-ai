import React from 'react'
import Modal from 'react-native-modal'
import font from '../constants/font.style'
import LottieView from 'lottie-react-native'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { lightTheme } from '../constants/theme'
import { CloseSvg, SuccessSvg } from '../assets/icons'
import { GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native'

interface Props {
    clubName: string,
    isPrivate: boolean,
    isVisible: boolean,
    onClose: () => void,
    onPressBtn: (event: GestureResponderEvent) => void,
}

const JoinClubModal: React.FC<Props> = (props) => {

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

                    {props.isPrivate ?
                        <View style={{ flex: 1 }}>
                            <LottieView
                                loop
                                autoPlay
                                style={{ height: normalize(55) }}
                                source={require('../assets/lottie/oclock_Animation.json')}
                            />
                        </View>
                        :
                        <SuccessSvg />
                    }

                    <Pressable
                        onPress={props.onClose}
                        style={styles.closeBtn}
                    >
                        <CloseSvg />
                    </Pressable>

                </View>

                <View style={styles.body}>

                    <View style={{ width: normalize(222) }}>
                        {props.isPrivate ?
                            <Text style={styles.text}>{t('your_join_req')} <Text style={{ fontFamily: font[700] }}>{props.clubName}</Text> {t('is_pending')}.</Text>
                            :
                            <Text style={styles.text}>{t('success_join')} <Text style={{ fontFamily: font[700] }}>{props.clubName}</Text></Text>}
                    </View>

                    {!props.isPrivate ?
                        <Pressable
                            style={styles.btn}
                            onPress={props.onPressBtn}
                        >
                            <Text style={styles.btnText}>{t('reserve_court')}</Text>
                        </Pressable>
                        : null
                    }

                </View>

            </View>
        </Modal >
    )
}

export default JoinClubModal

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
        gap: normalize(16),
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: normalize(20)
    },
    text: {
        textAlign: 'center',
        fontFamily: font[400],
        color: myColors.neutral,
        fontSize: normalize(14),
        lineHeight: normalize(24),
    },
    btn: {
        height: normalize(40),
        alignContent: 'center',
        justifyContent: 'center',
        borderWidth: normalize(1),
        borderRadius: normalize(4),
        marginBottom: normalize(4),
        borderColor: myColors.primary,
        paddingHorizontal: normalize(16),
    },
    closeBtn: {
        flex: 1,
        alignItems: 'flex-end',
        transform: [{ translateX: normalize(14) }, { translateY: -normalize(3) }],
    },
    btnText: {
        fontFamily: font[700],
        color: myColors.primary,
        fontSize: normalize(14),
    }
})