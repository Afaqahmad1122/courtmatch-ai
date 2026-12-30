import styles from './style'
import React, { useState } from 'react'
import Button from '../../components/Button'
import { useTranslation } from 'react-i18next'
import Toast from 'react-native-toast-message'
import Input from '../../components/TextInput'
import { normalize } from '../../utils/responsive'
import { useAppSelector } from '../../redux/hooks'
import { ScreenProp } from '../../navigation/types'
import { LogoSvg, ReturnSvg } from '../../assets/icons'
import { useNavigation } from '@react-navigation/native'
import ScrollLayout from '../../components/ScrollLayout'
import { forgotPassAction, newPassAction } from '../../services/V1/actions'
import { useGlobalStyles } from '../../constants/golobalStyle'
import { setIsLoading } from '../../redux/actions/generalActions'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'


function NewPassScreen({ route }: any) {

    const { email } = route.params
    const { isLoading } = useAppSelector(state => state.generalReducer)

    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()

    const [code, setCode] = useState('')
    const [password, setPassword] = useState('')


    const submitHandler = async () => {
        if (code && password) {
            setIsLoading(true)
            const res = await newPassAction(email, code, password)
            setIsLoading(false)
            if (res) {
                navigation.navigate('Login')
                Toast.show({
                    type: 'success',
                    text2: t('password_reset_success'),
                });
            } else {
                Toast.show({
                    type: 'error',
                    text2: t('error_occurred'),
                });
            }
        } else {
            Toast.show({
                type: 'error',
                text2: t('not_valid_input'),
            });
        }
    }

    const resendHandler = async () => {
        setIsLoading(true)
        const res = await forgotPassAction(email)
        setIsLoading(false)
        Toast.show({
            type: res.success ? 'success' : 'error',
            text2: res.success ? t('code_resent') : (res.message || t('error_occurred')),
        });
    }


    return (
        <SafeAreaView style={globalStyles.safeArea}>

            <ScrollLayout>

                <View style={globalStyles.container}>

                    <View style={styles.logoContainer}>
                        <LogoSvg />
                        <Text style={styles.logoTxt}>{t('check_email')}</Text>
                        <View>
                            <Text style={[styles.generalTxt, { fontSize: normalize(14), textAlign: 'center' }]}>{t('we_send_code')}:</Text>
                            <Text style={styles.emailTxt}>{email}</Text>
                        </View>
                    </View>


                    <View style={{ gap: normalize(12) }}>
                        <Input
                            value={code}
                            textAlign='center'
                            placeholder={t('enter_code')}
                            onChangeText={(val) => setCode(val)}
                        />
                        <Input
                            value={password}
                            isSecureTextEntry={true}
                            placeholder={t('new_password')}
                            onChangeText={(val) => setPassword(val)}
                        />
                    </View>

                    <View style={styles.questionContainer}>
                        <Text style={styles.generalTxt}>{t('code_not_received')}</Text>
                        <Pressable onPress={resendHandler}>
                            <Text style={styles.actionTxt}>{t('click_to_resend')}</Text>
                        </Pressable>
                    </View>


                    <Button
                        title={t('submit')}
                        isLoading={isLoading}
                        onPress={submitHandler}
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

export default NewPassScreen