import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import Modal from 'react-native-modal';
import {useTranslation} from 'react-i18next';
import type {TFunction} from 'i18next';
import {CloseSvg} from '../assets/icons';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {
  CancellationDomain,
  previewCancellationChargeAction,
} from '../services/V1/actions';

export type LeaveRefundSource =
  | 'club_credit'
  | 'original_card'
  | 'cash'
  | 'external_billing';

export type LeaveRefundPreview = {
  refundAmount: number;
  policySource: 'facility_default' | 'none';
  refundSource: LeaveRefundSource | null;
};

const MEMBERSHIP_ONLY_PAYMENT_MODEL = 1;

/** Amount the backend refunds on self-leave: the member's recorded paid total, else the listed price. */
export function getRefundableAmount(
  userEvent: any,
  fallbackAmount: number,
  paymentModelId?: number,
): number {
  if (paymentModelId === MEMBERSHIP_ONLY_PAYMENT_MODEL) {
    return 0;
  }
  if (userEvent && userEvent.paidAmount !== undefined) {
    return Number(userEvent.paidAmount) || 0;
  }
  return Number(fallbackAmount) || 0;
}

export function getLeaveRefundToast(
  t: TFunction,
  amountPaid: number,
  preview?: LeaveRefundPreview | null,
): string {
  if (!(amountPaid > 0)) {
    return t('unenrolled_successfully');
  }
  if (!preview) {
    return t('unenroll_refund_notice');
  }
  if (preview.refundAmount <= 0) {
    return t('unenroll_no_refund');
  }
  const amount = preview.refundAmount.toFixed(2);
  switch (preview.refundSource) {
    case 'club_credit':
      return t('unenroll_refunded_to_credit', {amount});
    case 'original_card':
      return t('unenroll_refunded_to_card', {amount});
    case 'cash':
    case 'external_billing':
      return t('unenroll_refund_by_club', {amount});
    default:
      return t('unenroll_refund_processing', {amount});
  }
}

export type LeaveRefundOutcome = {
  refundAmount: number;
  destination: LeaveRefundSource | null;
  status: 'refunded' | 'pending' | 'failed';
};

export function getLeaveResultToast(
  t: TFunction,
  amountPaid: number,
  preview?: LeaveRefundPreview | null,
  refunds?: LeaveRefundOutcome[],
): string {
  if (!Array.isArray(refunds)) {
    return getLeaveRefundToast(t, amountPaid, preview);
  }
  if (refunds.some(r => r.status === 'failed')) {
    return t('unenroll_refund_failed');
  }
  const total = refunds.reduce((sum, r) => sum + (Number(r.refundAmount) || 0), 0);
  if (!(total > 0)) {
    return amountPaid > 0 ? t('unenroll_no_refund') : t('unenrolled_successfully');
  }
  const amount = total.toFixed(2);
  if (refunds.some(r => r.status === 'pending')) {
    return t('unenroll_refund_by_club', {amount});
  }
  const destinations = new Set(refunds.map(r => r.destination));
  if (destinations.size === 1) {
    if (destinations.has('club_credit')) return t('unenroll_refunded_to_credit', {amount});
    if (destinations.has('original_card')) return t('unenroll_refunded_to_card', {amount});
  }
  return t('unenroll_refund_processing', {amount});
}

interface LeaveOccurrenceConfirmModalProps {
  visible: boolean;
  dateLabel: string;
  clubName: string;
  amountPaid: number;
  facilityId?: number;
  startDateString?: string;
  domain?: CancellationDomain;
  title?: string;
  body?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (preview: LeaveRefundPreview | null) => void;
}

export default function LeaveOccurrenceConfirmModal({
  visible,
  dateLabel,
  clubName,
  amountPaid,
  facilityId,
  startDateString,
  domain = 'program',
  title,
  body,
  isSubmitting,
  onClose,
  onConfirm,
}: LeaveOccurrenceConfirmModalProps) {
  const {t} = useTranslation();

  const bodyText = body ?? t('leave_occurrence_confirm_body', {date: dateLabel, clubName});
  const [beforeDate, afterDate] = bodyText.includes(dateLabel)
    ? bodyText.split(dateLabel)
    : [bodyText, ''];

  const [preview, setPreview] = useState<LeaveRefundPreview | null>(null);
  // Distinct from "preview is null because it hasn't loaded yet" - must not
  // default to claiming a full refund when the preview genuinely failed or
  // couldn't be requested at all.
  const [previewUnavailable, setPreviewUnavailable] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPreview(null);
      setPreviewUnavailable(false);
      return;
    }
    if (!facilityId || !startDateString) {
      setPreviewUnavailable(true);
      return;
    }
    let cancelled = false;
    setPreviewUnavailable(false);
    (async () => {
      try {
        const res: any = await previewCancellationChargeAction({
          facilityId,
          domain,
          startTime: startDateString,
          paymentAmount: amountPaid,
        });
        if (!cancelled) {
          const data = res?.data ?? res;
          if (data) {
            setPreview({
              refundAmount: Number(data.refundAmount) || 0,
              policySource: data.policySource,
              refundSource: data.refundSource ?? null,
            });
          } else {
            setPreviewUnavailable(true);
          }
        }
      } catch {
        if (!cancelled) {
          setPreview(null);
          setPreviewUnavailable(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, facilityId, startDateString, amountPaid, domain]);

  const isNotEligible =
    !!preview && preview.policySource === 'facility_default' && preview.refundAmount <= 0;

  const destination = preview?.refundSource ? t(preview.refundSource) : null;
  const isFullRefund = !!preview && preview.refundAmount >= amountPaid;

  const refundText = previewUnavailable
    ? t('refund_calculated_at_checkout')
    : !preview
    ? ''
    : preview.refundAmount <= 0
    ? t('refund_not_eligible')
    : isFullRefund
    ? destination
      ? t('full_refund_to', {destination})
      : t('full_refund')
    : destination
    ? t('partial_refund_to', {amount: preview.refundAmount.toFixed(2), destination})
    : t('partial_refund_amount', {amount: preview.refundAmount.toFixed(2)});

  return (
    <Modal
      useNativeDriver
      animationInTiming={300}
      animationOutTiming={300}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      isVisible={visible}
      onBackdropPress={isSubmitting ? undefined : onClose}
      onBackButtonPress={isSubmitting ? undefined : onClose}
      style={styles.modalWrapper}
      avoidKeyboard>
      <View style={styles.container}>
        <View style={styles.handle} />

        <View style={styles.header}>
          <Text style={styles.title}>{title ?? t('leave_this_occurrence')}</Text>
          <Pressable onPress={onClose} hitSlop={8} disabled={isSubmitting} style={styles.closeBtn}>
            <CloseSvg width={normalize(14)} height={normalize(14)} />
          </Pressable>
        </View>

        <Text style={styles.bodyTxt}>
          {beforeDate}
          <Text style={styles.bodyTxtBold}>{dateLabel}</Text>
          {afterDate}
        </Text>

        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('amount_paid')}</Text>
            <Text style={styles.infoValue}>${amountPaid.toFixed(2)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>{t('refund')}</Text>
            {!preview && !previewUnavailable ? (
              <ActivityIndicator size="small" color={myColors.neutral60} />
            ) : (
              <Text style={[styles.infoValue, isNotEligible && styles.infoValueError]}>
                {refundText}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onClose}
            style={styles.keepBtn}
            disabled={isSubmitting}
            hitSlop={8}>
            <Text style={styles.keepBtnTxt}>{t('keep_my_spot')}</Text>
          </Pressable>
          <Pressable
            onPress={() => onConfirm(preview)}
            style={[styles.leaveBtn, isSubmitting && styles.leaveBtnDisabled]}
            accessibilityState={{busy: !!isSubmitting, disabled: !!isSubmitting}}
            disabled={isSubmitting}>
            {isSubmitting ? (
              <ActivityIndicator size="small" color={myColors.white} />
            ) : (
              <Text style={styles.leaveBtnTxt}>
                {isNotEligible ? t('leave') : t('leave_and_get_refund')}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalWrapper: {margin: 0, justifyContent: 'flex-end'},
  container: {
    width: '100%',
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    paddingTop: normalize(12),
    paddingBottom: normalize(28),
    paddingHorizontal: normalize(16),
    shadowColor: 'rgba(109, 109, 109, 0.10)',
    shadowOffset: {width: 2, height: 0},
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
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
    marginBottom: normalize(16),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
    flexShrink: 1,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(22),
    color: myColors.neutral30,
    marginBottom: normalize(16),
  },
  bodyTxtBold: {
    fontFamily: font[700],
  },
  infoBox: {
    width: '100%',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(12),
    marginBottom: normalize(16),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(6),
  },
  infoLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  infoValue: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
    textAlign: 'right',
    flexShrink: 1,
    marginLeft: normalize(12),
  },
  infoValueError: {
    color: myColors.error40,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    width: '100%',
  },
  keepBtn: {
    flex: 1,
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  leaveBtn: {
    flex: 1,
    height: normalize(48),
    backgroundColor: myColors.error,
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveBtnDisabled: {
    opacity: 0.6,
  },
  leaveBtnTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
