import React from 'react'
import commonStyles from './style'
import font from '../../constants/font.style'
import Input from '../../components/TextInput'
import { useTranslation } from 'react-i18next'
import { myColors } from '../../constants/theme'
import MyHeader from '../../components/MyHeader'
import { normalize } from '../../utils/responsive'
import { ScreenProp } from '../../navigation/types'
import { ImageSvg, PlusSvg, TrashSvg } from '../../assets/icons'
import { useNavigation } from '@react-navigation/native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Pressable, ScrollView } from 'react-native-gesture-handler'
import { StyleSheet, Text, View } from 'react-native'
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle'


const AddMembers = () => {

    const { t } = useTranslation()
    const insets = useSafeAreaInsets()
    const langStyle = useLanguageStyles()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()


    return (
        <SafeAreaView style={globalStyles.safeArea} >

            {/* <StatusBar hidden={false} barStyle={'dark-content'} backgroundColor={'#FFF'} translucent={false} /> */}

            <MyHeader title={t('add_members')} icon='back' rightNode />

            <ScrollView style={{ paddingHorizontal: normalize(16) }}>
                <View>

                    <View style={globalStyles.rowBetween}>

                        <View style={{ flexDirection: langStyle.flexDirection, alignItems: 'center' }}>
                            <View style={styles.imgCon}>
                                <ImageSvg />
                            </View>

                            <Pressable style={styles.uploadCon}>
                                <Text style={styles.uploadTxt}>{t('upload_image')}</Text>
                            </Pressable>
                        </View>

                        <Pressable style={styles.trashCon}>
                            <TrashSvg />
                        </Pressable>
                    </View>

                    <Input
                        value=''
                        placeholder={t('email_address')}
                        containerStyle={{ marginTop: normalize(11) }}
                    />
                    <Input
                        value=''
                        placeholder={t('name')}
                        containerStyle={{ marginTop: normalize(11) }}
                    />
                    <Input
                        value=''
                        placeholder={t('last_name')}
                        containerStyle={{ marginTop: normalize(11) }}
                    />

                </View>

                <Pressable style={[commonStyles.addContainer, { flexDirection: langStyle.flexDirection, }]}>
                    <PlusSvg color={myColors.primary} />
                    <Text style={commonStyles.addTxt}>{t('add_new_member')}</Text>
                </Pressable>
            </ScrollView>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    imgCon: {
        borderRadius: 90,
        alignItems: 'center',
        width: normalize(56),
        height: normalize(56),
        justifyContent: 'center',
        backgroundColor: myColors.neutral95,
    },
    uploadCon: {
        alignItems: 'center',
        width: normalize(125),
        height: normalize(48),
        justifyContent: 'center',
    },
    uploadTxt: {
        fontFamily: font[500],
        color: myColors.primary,
        fontSize: normalize(14),
    },
    trashCon: {
        width: normalize(48),
        height: normalize(48),
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: normalize(4),
        backgroundColor: myColors.error95,
    },

})

export default AddMembers