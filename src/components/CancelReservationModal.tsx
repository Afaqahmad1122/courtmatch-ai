import React, { useEffect, useState } from 'react'
import Modal from 'react-native-modal'
import { CloseSvg } from '../assets/icons'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { useTranslation } from 'react-i18next'
import { normalize } from '../utils/responsive'
import { lightTheme } from '../constants/theme'
import { useGlobalStyles } from '../constants/golobalStyle'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CancellationDomain, previewCancellationChargeAction } from '../services/V1/actions'

interface Props {
    isVisible: boolean;
    onClose: () => void;
    onCancel: () => void;
    facilityId?: number;
    domain?: CancellationDomain;
    startTime?: string;
    paymentAmount?: number;
    subject?: string;
}

interface FeePreview {
    refundPercent: number;
    refundAmount: number;
    feeRetainedAmount: number;
    policySource: 'facility_default' | 'none';
}

const CancelReservationModal: React.FC<Props> = ({
    isVisible,
    onCancel,
    onClose,
    facilityId,
    domain = 'reservation',
    startTime,
    paymentAmount,
    subject,
}) => {

    const colors = lightTheme.colors
    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const [preview, setPreview] = useState<FeePreview | null>(null)
    const [isLoadingPreview, setIsLoadingPreview] = useState(false)

    useEffect(() => {
        setPreview(null)
        if (!isVisible || !facilityId || !startTime || !(Number(paymentAmount) > 0)) {
            setIsLoadingPreview(false)
            return
        }
        let cancelled = false
        setIsLoadingPreview(true)
        const load = async () => {
            try {
                const res: any = await previewCancellationChargeAction({
                    facilityId,
                    domain,
                    startTime: new Date(startTime).toISOString(),
                    paymentAmount: Number(paymentAmount),
                })
                const data = res?.data
                if (!cancelled && data) {
                    setPreview({
                        refundPercent: Number(data.refundPercent) || 0,
                        refundAmount: Number(data.refundAmount) || 0,
                        feeRetainedAmount: Number(data.feeRetainedAmount) || 0,
                        policySource: data.policySource,
                    })
                }
            } catch {
                if (!cancelled) setPreview(null)
            } finally {
                if (!cancelled) setIsLoadingPreview(false)
            }
        }
        load()
        return () => {
            cancelled = true
        }
    }, [isVisible, facilityId, startTime, paymentAmount, domain])

    const hasAmount = paymentAmount !== undefined && paymentAmount !== null && !Number.isNaN(Number(paymentAmount))
    const paidLine = hasAmount ? (
        <Text style={styles.previewText}>
            {t('fee_amount_paid')} <Text style={styles.previewBold}>${Number(paymentAmount).toFixed(2)}</Text>
        </Text>
    ) : null

    const renderPreview = () => {
        if (!hasAmount) return null
        if (Number(paymentAmount) === 0) {
            return (
                <View style={styles.previewBox}>
                    {paidLine}
                    <Text style={styles.previewText}>
                        {t('fee_zero_paid')} <Text style={styles.previewBold}>$0.00</Text>{t('fee_zero_paid_tail')}
                    </Text>
                </View>
            )
        }
        if (isLoadingPreview) {
            return (
                <View style={styles.previewBox}>
                    {paidLine}
                    <Text style={styles.previewText}>{t('fee_calculating')}</Text>
                </View>
            )
        }
        if (!preview) return null
        const hasFee = preview.feeRetainedAmount > 0
        return (
            <View style={styles.previewBox}>
                {paidLine}
                {preview.policySource === 'none' ? (
                    <Text style={styles.previewText}>{t('fee_no_policy')}</Text>
                ) : (
                    <Text style={styles.previewText}>
                        {t('fee_policy_tier')}{' '}
                        <Text style={styles.previewBold}>{t('fee_refund_percent', { percent: preview.refundPercent })}</Text>
                        {hasFee ? ` ${t('fee_minus_fee', { amount: preview.feeRetainedAmount.toFixed(2) })}` : ''}.
                    </Text>
                )}
                <Text style={[styles.previewText, styles.previewBold]}>
                    {t('fee_final_refund', { amount: preview.refundAmount.toFixed(2) })}
                </Text>
            </View>
        )
    }


    return (
        <Modal
            useNativeDriver={true}
            animationInTiming={700}
            animationOutTiming={700}
            animationIn='slideInDown'
            animationOut='slideOutDown'
            isVisible={isVisible}
        >
            <View style={[styles.container, { backgroundColor: colors.background, }]}>


                <View style={styles.header}>

                    <Text style={styles.title}>{t('cancel_reservation')}</Text>

                    <View style={{ flex: 1 }} />

                    <Pressable
                        onPress={onClose}
                        style={{ flex: 1, alignItems: 'flex-end' }}
                    >
                        <CloseSvg />
                    </Pressable>

                </View>

                <View style={styles.body}>

                    <Text style={styles.subTitle}>
                        {subject ? t('cancel_res_sub_subject', { subject }) : t('cancel_res_sub')}
                    </Text>

                    {renderPreview()}

                    <View style={[globalStyles.rowBetween, { marginTop: normalize(30), marginStart: normalize(40) }]}>

                        <Pressable onPress={onClose}>
                            <Text style={styles.noCancel}>{t('no_cancel')}</Text>
                        </Pressable>

                        <Pressable
                            onPress={onCancel}
                            style={styles.yesContainer}
                        >
                            <Text style={styles.yesText}>{t('yes_cancel')}</Text>
                        </Pressable>

                    </View>

                </View>

            </View>

        </Modal>
    )
}

export default CancelReservationModal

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

        paddingTop: normalize(20)
    },
    title: {
        textAlign: 'center',
        fontFamily: font[700],
        fontSize: normalize(18),
        lineHeight: normalize(24),
        color: myColors.neutral70
    },
    subTitle: {
        fontFamily: font[400],
        marginTop: normalize(4),
        color: myColors.neutral,
        fontSize: normalize(14),
        lineHeight: normalize(20),
    },
    previewBox: {
        gap: normalize(4),
        marginTop: normalize(16),
        borderRadius: normalize(4),
        padding: normalize(12),
        backgroundColor: '#E2F1FF',
    },
    previewText: {
        fontFamily: font[400],
        color: myColors.neutral30,
        fontSize: normalize(14),
        lineHeight: normalize(20),
    },
    previewBold: {
        fontFamily: font[700],
    },
    noCancel: {
        fontFamily: font[700],
        fontSize: normalize(14),
        lineHeight: normalize(24),
        color: myColors.neutral30,
    },
    yesContainer: {
        backgroundColor: myColors.error,
        borderRadius: normalize(4),
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(8),
    },
    yesText: {
        fontFamily: font[700],
        color: myColors.white,
        fontSize: normalize(14),
        lineHeight: normalize(24),
    }
})