import React from 'react'
import { normalize } from './responsive'
import { myColors } from '../constants/theme'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import ToastMessage, { BaseToastProps } from 'react-native-toast-message'
import { ToastCloseSvg, ToastErrorSvg, ToastInfoSvg, ToastSuccessSvg, ToastWarningSvg } from '../assets/icons'

type ToastVariant = 'success' | 'error' | 'warning' | 'info'

const VARIANT_CONFIG: Record<ToastVariant, { bg: string; Icon: React.ComponentType<any>; defaultTitle: string }> = {
  success: { bg: myColors.toastSuccessBg, Icon: ToastSuccessSvg, defaultTitle: 'Success' },
  error: { bg: myColors.toastErrorBg, Icon: ToastErrorSvg, defaultTitle: 'Error' },
  warning: { bg: myColors.toastWarningBg, Icon: ToastWarningSvg, defaultTitle: 'Warning!' },
  info: { bg: myColors.toastInfoBg, Icon: ToastInfoSvg, defaultTitle: 'Info' },
}

type ToastCardProps = BaseToastProps & { props?: { text2Lines?: number } }

const DEFAULT_TEXT2_LINES = 8

const ToastCard = ({ variant, props }: { variant: ToastVariant; props: ToastCardProps }) => {
  const { bg, Icon, defaultTitle } = VARIANT_CONFIG[variant]
  if (!props.text1 && !props.text2) return null

  return (
    <SafeAreaView style={{ width: '100%' }}>
      <View
        style={{
          marginHorizontal: normalize(16),
          backgroundColor: myColors.white,
          borderRadius: 4,
          padding: normalize(8),
          flexDirection: 'row',
          alignItems: 'center',
          gap: normalize(8),
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        }}>
        <View
          style={{
            width: normalize(48),
            height: normalize(48),
            borderRadius: 4,
            backgroundColor: bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon width={normalize(24)} height={normalize(24)} />
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: normalize(15),
              lineHeight: normalize(24),
              fontWeight: '700',
              color: myColors.toastText,
            }}>
            {props.text1 || defaultTitle}
          </Text>
          {!!props.text2 && (
            <Text
              numberOfLines={props.props?.text2Lines ?? DEFAULT_TEXT2_LINES}
              style={{
                fontSize: normalize(14),
                lineHeight: normalize(20),
                color: myColors.toastText,
                flexShrink: 1,
              }}>
              {props.text2}
            </Text>
          )}
        </View>

        <Pressable
          onPress={() => ToastMessage.hide()}
          hitSlop={10}
          style={{
            width: normalize(40),
            height: normalize(40),
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <ToastCloseSvg width={normalize(40)} height={normalize(40)} />
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

export const toastConfig = {
  success: (props: ToastCardProps) => <ToastCard variant="success" props={props} />,
  error: (props: ToastCardProps) => <ToastCard variant="error" props={props} />,
  warn: (props: ToastCardProps) => <ToastCard variant="warning" props={props} />,
  info: (props: ToastCardProps) => <ToastCard variant="info" props={props} />,
};
