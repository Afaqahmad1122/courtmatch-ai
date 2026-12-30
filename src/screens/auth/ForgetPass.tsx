import styles from './style'
import React, { useState } from 'react'
import Button from '../../components/Button'
import { useTranslation } from 'react-i18next'
import Input from '../../components/TextInput'
import Toast from 'react-native-toast-message'
import { useAppSelector } from '../../redux/hooks'
import { normalize } from '../../utils/responsive'
import { ScreenProp } from '../../navigation/types'
import { validateEmail } from '../../utils/functions'
import { LogoSvg, ReturnSvg } from '../../assets/icons'
import { useNavigation } from '@react-navigation/native'
import ScrollLayout from '../../components/ScrollLayout'
import { forgotPassAction } from '../../services/V1/actions'
import { useGlobalStyles } from '../../constants/golobalStyle'
import { setIsLoading } from '../../redux/actions/generalActions'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'


function ForgetPassScreen() {

    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()
    const { isLoading } = useAppSelector(state => state.generalReducer)

    const [email, setEmail] = useState('')
    const [emailErr, setEmailErr] = useState('')

    const submitHandler = async () => {
        if (!validateEmail(email)) {
            setEmailErr(t('email_not_valid'))
        } else {
            setIsLoading(true)
            const res = await forgotPassAction(email)
            setIsLoading(false)
            if (res.success) {
                navigation.navigate(res.mode === 'link' ? 'CheckEmail' : 'NewPass', { email })
            } else {
                Toast.show({
                    type: 'error',
                    text2: res.message || t('error_occurred'),
                })
            }
        }
    };


    return (
        <SafeAreaView style={globalStyles.safeArea}>

            <ScrollLayout>

                <View style={globalStyles.container}>

                    <View style={styles.logoContainer}>
                        <LogoSvg />
                        <Text style={styles.logoTxt}>{t('forgot_password')}</Text>
                        <Text style={[styles.generalTxt, { fontSize: normalize(16), textAlign: 'center' }]}>{t('no_worries')}</Text>
                    </View>


                    <View style={{ marginTop: normalize(24) }}>
                        <Input
                            value={email}
                            errTxt={emailErr}
                            placeholder={t('email')}
                            onChangeText={(val) => { setEmail(val.trim()); setEmailErr('') }}
                        />
                    </View>


                    <Button
                        disabled={isLoading}
                        title={t('continue')}
                        isLoading={isLoading}
                        onPress={submitHandler}
                        style={{ marginTop: 20 }}
                    />

                    <Pressable
                        onPress={() => navigation.navigate('Login')}
                        style={styles.questionContainer}
                    >
                        <ReturnSvg />
                        <Text style={styles.actionTxt}>{t('back_to_login')}</Text>
                    </Pressable>

                </View>

            </ScrollLayout>

        </SafeAreaView>
    )
}

export default ForgetPassScreen