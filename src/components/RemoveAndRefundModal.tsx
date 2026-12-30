import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Modal from 'react-native-modal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import type {TFunction} from 'i18next';
import {ChevronDownSvg, CloseSvg, ClubCreditGreenSvg, ProgramCalendarSvg, TickSvg, CrossSvg} from '../assets/icons';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import Checkbox from './CheckBox';
import ProfilePlaceholder from './ProfilePlaceholder';
import DropdownComponent from './DropdownComponent';
import {
  CancelEventReason,
  CancellationDomain,
  CancellationRefundSource,
  previewCancellationChargeAction,
} from '../services/V1/actions';

export function getRemoveRefundToast(
  t: TFunction,
  refundSource: CancellationRefundSource,
): string {
  return refundSource === 'cash' || refundSource === 'external_billing'
    ? t('player_removed_refund_pending')
    : t('player_removed');
}

const REFUND_OPTIONS: {value: CancellationRefundSource; labelKey: string; fallback: string}[] = [
  {value: 'club_credit', labelKey: 'club_credit', fallback: 'Club Credit'},
  {value: 'original_card', labelKey: 'original_card', fallback: 'Original Card'},
  {value: 'cash', labelKey: 'cash', fallback: 'Cash'},
  {value: 'external_billing', labelKey: 'external_billing', fallback: 'External Billing System'},
  {value: 'no_refund', labelKey: 'no_refunds', fallback: 'No Refunds'},
];

const CANCEL_REASONS: {value: CancelEventReason; labelKey: string}[] = [
  {value: 'rain_out', labelKey: 'reason_rain_out'},
  {value: 'instructor_unavailable', labelKey: 'reason_instructor_unavailable'},
  {value: 'club_decision', labelKey: 'reason_club_decision'},
  {value: 'low_enrollment', labelKey: 'reason_low_enrollment'},
  {value: 'other', labelKey: 'other'},
];

interface RemoveAndRefundModalProps {
  visible: boolean;
  variant?: 'removeParticipant' | 'cancelEvent' | 'cancelProgram' | 'cancelReservation';
  programSummary?: {occurrenceLabel: string; upcomingCount?: number; dateRange?: string; activePlayers: number};
  // 'cancelReservation' only: the resource/court name + formatted date-time shown
  // in place of the participant row (there's no single "participant" to name).
  dateTimeLabel?: string;
  defaultRefundSource?: CancellationRefundSource;
  useSuggestedRefundSource?: boolean;
  memberName: string;
  genderLetter?: 'M' | 'F' | '';
  badgeValue?: string | number;
  waiverSigned?: boolean;
  waiverLabel?: string;
  domain: Extract<CancellationDomain, 'league' | 'program' | 'ladder' | 'tournament' | 'reservation' | 'lesson'>;
  facilityId?: number;
  startTime?: string;
  entryFee?: number;
  isPaid?: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (opts: {
    waiveFee: boolean;
    refundSource: CancellationRefundSource;
    reason?: CancelEventReason;
    deleteRecurring?: 0 | 1;
  }) => void;
}

const RadioRow = ({
  selected,
  label,
  onPress,
  icon,
  compact,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  compact?: boolean;
}) => (
  <Pressable style={compact ? styles.radioRowCompact : styles.radioRow} onPress={onPress} hitSlop={8}>
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected ? <View style={styles.radioInner} /> : null}
    </View>
    {icon}
    <Text style={compact ? styles.radioLabelCompact : styles.radioLabel}>{label}</Text>
  </Pressable>
);

export default function RemoveAndRefundModal({
  visible,
  variant = 'removeParticipant',
  programSummary,
  dateTimeLabel,
  defaultRefundSource = 'no_refund',
  useSuggestedRefundSource = false,
  memberName,
  genderLetter,
  badgeValue,
  waiverSigned,
  waiverLabel,
  domain,
  facilityId,
  startTime,
  entryFee,
  isPaid = true,
  isSubmitting,
  onClose,
  onConfirm,
}: RemoveAndRefundModalProps) {
  const {t} = useTranslation();
  const insets = useSafeAreaInsets();
  const [waiveFee, setWaiveFee] = useState(true);
  const initialRefundSource: CancellationRefundSource | null =
    defaultRefundSource === 'no_refund' ? null : defaultRefundSource;
  const [refundSource, setRefundSource] = useState<CancellationRefundSource | null>(initialRefundSource);
  const [reason, setReason] = useState<CancelEventReason | null>(null);
  const isCancelProgram = variant === 'cancelProgram';
  const isCancelReservation = variant === 'cancelReservation';
  const isCancelEvent = variant === 'cancelEvent' || isCancelProgram;
  const skipRefund =
    (variant === 'removeParticipant' || isCancelEvent) &&
    (!isPaid || (isCancelProgram && programSummary?.activePlayers === 0));
  // Removing a single participant from a program reuses the same compact,
  // program-styled chrome (title, checkbox copy, wrapped refund radios) as
  // cancelling the whole program — league/ladder removal keeps the original
  // vertical layout since there's no design spec for it.
  const usesProgramChrome = isCancelProgram || (variant === 'removeParticipant' && domain === 'program');
  const showScope = isCancelProgram && programSummary?.upcomingCount != null;
  const [deleteRecurring, setDeleteRecurring] = useState<0 | 1>(0);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<{
    refundPercent: number;
    refundAmount: number;
    feeRetainedAmount: number;
    cancellationFee: number;
    policySource: 'facility_default' | 'none';
    refundSource: CancellationRefundSource | null;
  } | null>(null);
  const sourcePickedRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setWaiveFee(true);
    setRefundSource(initialRefundSource);
    sourcePickedRef.current = false;
    setReason(null);
    setDeleteRecurring(0);
    setPreview(null);
    setPreviewLoading(false);
  }, [visible, initialRefundSource]);

  useEffect(() => {
    if (!visible || !facilityId || !startTime || !entryFee) return;
    let cancelled = false;
    setPreviewLoading(true);
    (async () => {
      try {
        const res: any = await previewCancellationChargeAction({
          facilityId,
          domain,
          startTime,
          paymentAmount: entryFee,
        });
        const data = res?.data;
        if (!cancelled && data) {
          const suggested: CancellationRefundSource | null = data.refundSource ?? null;
          setPreview({
            refundPercent: Number(data.refundPercent) || 0,
            refundAmount: Number(data.refundAmount) || 0,
            feeRetainedAmount: Number(data.feeRetainedAmount) || 0,
            cancellationFee: Number(data.cancellationFee) || 0,
            policySource: data.policySource,
            refundSource: suggested,
          });
          if (useSuggestedRefundSource && suggested && !sourcePickedRef.current) {
            setRefundSource(suggested);
          }
        }
      } catch {
        if (!cancelled) setPreview(null);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, facilityId, startTime, entryFee, domain, useSuggestedRefundSource]);

  const domainLabel = (
    domain === 'league'
      ? t('league') || 'league'
      : domain === 'ladder'
      ? t('ladder') || 'ladder'
      : domain === 'tournament'
      ? t('tournament') || 'tournament'
      : t('program') || 'program'
  ).toLowerCase();

  const title = isCancelReservation
    ? t('cancel_reservation')
    : isCancelProgram
    ? t('cancel_program_for_everyone')
    : isCancelEvent
    ? t('cancel_event_title', {type: domainLabel})
    : usesProgramChrome && !skipRefund
    ? t('remove_and_refund') || 'Remove & Refund'
    : t('remove_participant') || 'Remove Participant';

  const willRefund = !!refundSource && refundSource !== 'no_refund';

  const confirmLabel = isCancelReservation
    ? willRefund
      ? t('cancel_and_refund')
      : t('cancel_reservation')
    : isCancelEvent
    ? willRefund && !skipRefund
      ? t('cancel_and_refund_all')
      : isCancelProgram
      ? t('cancel_program_title')
      : t('cancel_event_title', {type: domainLabel})
    : willRefund && !skipRefund
    ? t('remove_and_refund') || 'Remove & Refund'
    : t('remove_participant') || 'Remove Participant';

  const showFeeSummary =
    variant === 'removeParticipant' && !usesProgramChrome && entryFee != null && !Number.isNaN(Number(entryFee));

  const renderFeeSummary = () => {
    const paid = Number(entryFee);
    const paidLine = (
      <Text style={styles.feeTxt}>
        {t('fee_amount_paid')} <Text style={styles.feeBold}>${paid.toFixed(2)}</Text>
      </Text>
    );
    if (paid === 0) {
      return (
        <View style={styles.feeBox}>
          {paidLine}
          <Text style={styles.feeTxt}>
            {t('fee_zero_paid')} <Text style={styles.feeBold}>$0.00</Text>
            {t('fee_zero_paid_tail')}
          </Text>
        </View>
      );
    }
    if (previewLoading) {
      return (
        <View style={styles.feeBox}>
          {paidLine}
          <Text style={styles.feeTxt}>{t('fee_calculating')}</Text>
        </View>
      );
    }
    if (!preview) return null;
    const hasFee = preview.feeRetainedAmount > 0 || preview.cancellationFee > 0;
    return (
      <View style={styles.feeBox}>
        {paidLine}
        {preview.policySource === 'none' ? (
          <Text style={styles.feeTxt}>{t('fee_no_policy')}</Text>
        ) : (
          <Text style={styles.feeTxt}>
            {t('fee_policy_tier')}{' '}
            <Text style={styles.feeBold}>
              {t('fee_refund_percent', {percent: preview.refundPercent})}
            </Text>
            {hasFee
              ? ` ${t('fee_minus_fee', {amount: preview.feeRetainedAmount.toFixed(2)})}`
              : ''}
            .
          </Text>
        )}
        <Text style={[styles.feeTxt, styles.feeBold]}>
          {t('fee_final_refund', {amount: preview.refundAmount.toFixed(2)})}
        </Text>
      </View>
    );
  };

  const confirmDisabled =
    isSubmitting ||
    ((isCancelEvent || isCancelReservation) && !reason) ||
    (!skipRefund && !refundSource);

  return (
    <Modal
      useNativeDriver
      animationInTiming={400}
      animationOutTiming={400}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      isVisible={visible}
      onBackdropPress={onClose}
      onBackButtonPress={onClose}
      statusBarTranslucent
      style={styles.modalWrapper}
      avoidKeyboard>
      <View
        style={[
          styles.container,
          usesProgramChrome && styles.programContainer,
          {paddingBottom: normalize(isCancelProgram ? 16 : 24) + insets.bottom},
        ]}>
        <View style={[styles.handle, usesProgramChrome && styles.programHandle]} />
        <View style={[styles.header, usesProgramChrome && styles.programHeader]}>
          <Text style={[styles.title, usesProgramChrome && styles.programTitle]} numberOfLines={2}>
            {title}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} style={usesProgramChrome ? undefined : styles.closeBtn}>
            <CloseSvg />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {isCancelEvent || isCancelReservation ? null : (
            <View style={[styles.memberRow, usesProgramChrome && styles.programMemberRow]}>
              <ProfilePlaceholder width={36} height={36} />
              <Text style={styles.memberName}>{memberName}</Text>
              {genderLetter ? (
                <View style={usesProgramChrome ? styles.programChip : styles.genderBadge}>
                  <Text style={usesProgramChrome ? styles.programChipTxt : styles.genderBadgeTxt}>
                    {genderLetter}
                  </Text>
                </View>
              ) : null}
              {badgeValue != null ? (
                <View style={styles.programChip}>
                  <Text style={styles.programChipTxt}>{badgeValue}</Text>
                </View>
              ) : null}
              {waiverSigned != null ? (
                <View
                  style={[
                    styles.waiverChip,
                    waiverSigned ? styles.waiverChipSigned : styles.waiverChipMissing,
                  ]}>
                  {waiverSigned ? (
                    <TickSvg width={normalize(12)} height={normalize(12)} color="#547438" />
                  ) : (
                    <CrossSvg width={normalize(12)} height={normalize(12)} color="#B3261E" />
                  )}
                  <Text
                    style={[
                      styles.waiverChipTxt,
                      {color: waiverSigned ? '#547438' : '#B3261E'},
                    ]}>
                    {waiverLabel || t('waiver') || 'Waiver'}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {isCancelReservation ? (
            <View style={styles.programSummary}>
              <Text style={styles.programName}>{memberName}</Text>
              {dateTimeLabel ? (
                <View style={styles.programInfoRow}>
                  <ProgramCalendarSvg width={normalize(24)} height={normalize(24)} />
                  <View style={styles.programInfoCol}>
                    <Text style={styles.programInfoTxt}>{dateTimeLabel}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : isCancelProgram ? (
            <View style={styles.programSummary}>
              <Text style={styles.programName}>{memberName}</Text>
              <View style={styles.programInfoRow}>
                <ProgramCalendarSvg width={normalize(24)} height={normalize(24)} />
                <View style={styles.programInfoCol}>
                  {showScope ? (
                    <>
                      <Text style={styles.programInfoTxt}>
                        {programSummary?.upcomingCount} {t('upcoming_occurrences')}
                      </Text>
                      {programSummary?.dateRange ? (
                        <Text style={styles.programInfoTxt}>{programSummary.dateRange}</Text>
                      ) : null}
                    </>
                  ) : programSummary?.occurrenceLabel ? (
                    <Text style={styles.programInfoTxt}>
                      {t('occurrences')}: {programSummary.occurrenceLabel}
                    </Text>
                  ) : null}
                  <Text style={styles.programInfoTxt}>
                    <Text style={styles.programInfoBold}>{programSummary?.activePlayers ?? 0}</Text>{' '}
                    {t('active_players')}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={styles.confirmTxt}>
              {isCancelEvent
                ? t('cancel_event_confirm', {name: memberName, type: domainLabel})
                : t('remove_participant_confirm', {name: memberName, type: domainLabel}) ||
                  `Are you sure you want to remove ${memberName} from this ${domain}?`}
            </Text>
          )}

          {isCancelProgram ? (
            <>
              <Text style={styles.programSectionLabel}>{t('reason')}</Text>
              <DropdownComponent
                labelInside
                disabled={!!isSubmitting}
                containerStyle={styles.reasonDropdown}
                label={t('reason')}
                labelStyle={styles.reasonLabel}
                placeHolder={t('select')}
                placeholderStyle={styles.reasonPlaceholder}
                selectedTextStyle={styles.reasonValue}
                renderRightIcon={() => (
                  <ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                )}
                data={CANCEL_REASONS.map(opt => ({value: opt.value, label: t(opt.labelKey)}))}
                value={reason ? {value: reason, label: t(CANCEL_REASONS.find(o => o.value === reason)?.labelKey ?? '')} : undefined}
                onValueChange={item => setReason(item.value as CancelEventReason)}
              />
              {showScope ? (
                <>
                  <Text style={styles.programSectionLabel}>{t('scope')}</Text>
                  <RadioRow
                    selected={deleteRecurring === 0}
                    label={t('this_occurrence_only')}
                    onPress={() => setDeleteRecurring(0)}
                  />
                  <RadioRow
                    selected={deleteRecurring === 1}
                    label={t('this_and_all_future_occurrences')}
                    onPress={() => setDeleteRecurring(1)}
                  />
                </>
              ) : null}
            </>
          ) : isCancelReservation || isCancelEvent ? (
            <>
              <Text style={styles.sectionLabel}>{t('cancellation_reason')}</Text>
              <DropdownComponent
                labelInside
                disabled={!!isSubmitting}
                containerStyle={styles.reasonDropdown}
                label={t('cancellation_reason')}
                labelStyle={styles.reasonLabel}
                placeHolder={t('select')}
                placeholderStyle={styles.reasonPlaceholder}
                selectedTextStyle={styles.reasonValue}
                renderRightIcon={() => (
                  <ChevronDownSvg width={normalize(16)} height={normalize(16)} color={myColors.primary} />
                )}
                data={CANCEL_REASONS.map(opt => ({value: opt.value, label: t(opt.labelKey)}))}
                value={reason ? {value: reason, label: t(CANCEL_REASONS.find(o => o.value === reason)?.labelKey ?? '')} : undefined}
                onValueChange={item => setReason(item.value as CancelEventReason)}
              />
            </>
          ) : null}

          {showFeeSummary ? (
            renderFeeSummary()
          ) : !skipRefund && preview && preview.policySource !== 'none' && (variant !== 'cancelEvent' || !waiveFee) ? (
            <View style={styles.infoBox}>
              <Text style={styles.infoBoxTxt}>
                {preview.refundAmount > 0
                  ? t('refund_preview_amount', {amount: preview.refundAmount.toFixed(2)}) ||
                    `Refund of $${preview.refundAmount.toFixed(2)} for this cancellation`
                  : t('no_refund_for_cancellation') || 'No refund for this cancellation'}
                {preview.feeRetainedAmount > 0
                  ? ' — ' +
                    (t('withheld_per_cancellation_policy', {
                      amount: preview.feeRetainedAmount.toFixed(2),
                    }) ||
                      `$${preview.feeRetainedAmount.toFixed(2)} withheld per the cancellation policy.`)
                  : ''}
              </Text>
            </View>
          ) : null}

          {skipRefund ? null : (
            <>
              <Checkbox
                label={
                  usesProgramChrome
                    ? t('waive_cancellation_fees_everyone')
                    : t('waive_cancellation_fee') || 'Waive cancellation fee'
                }
                style={usesProgramChrome ? styles.programCheckbox : undefined}
                labelStyle={usesProgramChrome ? styles.programCheckboxLabel : undefined}
                checked={waiveFee}
                onPress={() => setWaiveFee(prev => !prev)}
              />
              {!waiveFee && usesProgramChrome ? (
                <View style={styles.programWarningBox}>
                  <Text style={styles.programWarningTitle}>{t('members_may_still_be_charged')}</Text>
                  <Text style={styles.programWarningTxt}>{t('members_may_still_be_charged_desc')}</Text>
                </View>
              ) : !waiveFee ? (
                <View style={styles.warningBox}>
                  <Text style={styles.warningBoxTxt}>
                    {t('waive_fee_warning') ||
                      'Members may still be charged a cancellation fee per each member’s cancellation policy.'}
                  </Text>
                </View>
              ) : null}

              <Text style={usesProgramChrome ? styles.programSectionLabel : styles.sectionLabel}>
                {t('refund_to') || 'Refund to'}
              </Text>
              <View style={usesProgramChrome ? styles.refundWrap : undefined}>
                {REFUND_OPTIONS.map(opt => (
                  <RadioRow
                    key={opt.value}
                    compact={usesProgramChrome}
                    selected={refundSource === opt.value}
                    label={t(opt.labelKey) || opt.fallback}
                    onPress={() => {
                      sourcePickedRef.current = true;
                      setRefundSource(opt.value);
                    }}
                    icon={
                      usesProgramChrome && opt.value === 'club_credit' ? (
                        <ClubCreditGreenSvg width={normalize(24)} height={normalize(24)} />
                      ) : undefined
                    }
                  />
                ))}
              </View>

              {refundSource === 'no_refund' && !usesProgramChrome ? (
                <View style={styles.warningBox}>
                  <Text style={styles.warningBoxTxt}>
                    {isCancelEvent
                      ? t('no_refund_cancel_event_warning')
                      : t('no_refund_warning') ||
                        'No refund will be issued — the participant will be removed from this event without receiving a refund.'}
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>

        <View style={[styles.actions, usesProgramChrome && styles.programActions]}>
          <Pressable onPress={onClose} style={styles.cancelBtn} disabled={isSubmitting}>
            <Text style={[styles.cancelTxt, usesProgramChrome && styles.programCancelTxt]}>
              {t('cancel') || 'Cancel'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!skipRefund && !refundSource) return;
              onConfirm(
                skipRefund
                  ? {
                      waiveFee: true,
                      refundSource: 'no_refund',
                      ...(reason ? {reason} : {}),
                      ...(showScope ? {deleteRecurring} : {}),
                    }
                  : {
                      waiveFee,
                      refundSource: refundSource as CancellationRefundSource,
                      ...(reason ? {reason} : {}),
                      ...(showScope ? {deleteRecurring} : {}),
                    },
              );
            }}
            style={[
              styles.confirmBtn,
              usesProgramChrome && styles.programConfirmBtn,
              confirmDisabled && styles.confirmBtnDisabled,
            ]}
            disabled={confirmDisabled}>
            <Text
              style={[styles.confirmTxtBtn, isSubmitting && styles.confirmTxtHidden]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {confirmLabel}
            </Text>
            {isSubmitting ? (
              <ActivityIndicator
                style={StyleSheet.absoluteFill}
                color={myColors.white}
                accessibilityLabel={t('loading') || 'Loading'}
              />
            ) : null}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalWrapper: {margin: 0, justifyContent: 'flex-end'},
  container: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    paddingTop: normalize(14),
    paddingHorizontal: normalize(20),
    maxHeight: '90%',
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
    flex: 1,
    marginRight: normalize(12),
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    marginTop: normalize(20),
  },
  programMemberRow: {
    gap: normalize(4),
    marginTop: normalize(16),
  },
  memberName: {
    fontFamily: font[600],
    fontSize: normalize(15),
    color: myColors.neutral30,
  },
  genderBadge: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  genderBadgeTxt: {
    fontFamily: font[700],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  programChip: {
    backgroundColor: '#EAEAEB',
    height: normalize(20),
    paddingHorizontal: normalize(6),
    borderRadius: normalize(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  programChipTxt: {fontFamily: font[400], fontSize: normalize(12), color: myColors.neutral40},
  waiverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    height: normalize(28),
    paddingLeft: normalize(10),
    paddingRight: normalize(12),
    borderRadius: normalize(4),
  },
  waiverChipSigned: {backgroundColor: '#EAFFD8'},
  waiverChipMissing: {backgroundColor: '#FCEEEE'},
  waiverChipTxt: {fontFamily: font[400], fontSize: normalize(12)},
  confirmTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginTop: normalize(12),
  },
  programContainer: {
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    paddingTop: normalize(16),
    paddingHorizontal: normalize(16),
  },
  programHandle: {
    marginBottom: normalize(12),
  },
  programHeader: {
    minHeight: normalize(40),
  },
  programTitle: {
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  programSummary: {
    marginTop: normalize(16),
    gap: normalize(4),
  },
  programName: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  programInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(4),
  },
  programInfoCol: {
    flex: 1,
    gap: normalize(8),
    paddingTop: normalize(4),
  },
  programInfoTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  programInfoBold: {
    fontFamily: font[700],
  },
  programSectionLabel: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    marginTop: normalize(16),
    marginBottom: normalize(8),
  },
  programCheckbox: {
    marginVertical: 0,
    marginTop: normalize(8),
    alignItems: 'flex-start',
  },
  programCheckboxLabel: {
    flex: 1,
    fontFamily: font[400],
    fontWeight: '400',
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  programWarningBox: {
    backgroundColor: myColors.warning,
    borderRadius: normalize(4),
    padding: normalize(16),
    marginTop: normalize(16),
    gap: normalize(8),
  },
  programWarningTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.warningDark,
  },
  programWarningTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.warningDark,
  },
  refundWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: normalize(8),
    columnGap: normalize(12),
  },
  radioRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
    minHeight: normalize(24),
  },
  radioLabelCompact: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  programActions: {
    gap: normalize(8),
    marginTop: normalize(24),
  },
  programCancelTxt: {
    color: myColors.primary,
  },
  programConfirmBtn: {
    borderRadius: normalize(4),
    paddingHorizontal: normalize(16),
  },
  reasonDropdown: {
    marginTop: normalize(14),
    paddingLeft: normalize(12),
    paddingRight: normalize(16),
    paddingVertical: normalize(4),
    borderRadius: normalize(4),
  },
  reasonLabel: {
    fontFamily: font[400],
    fontSize: normalize(10),
    lineHeight: normalize(12),
    color: myColors.neutral,
    marginBottom: normalize(2),
    textTransform: 'capitalize',
  },
  reasonValue: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  reasonPlaceholder: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  feeBox: {
    gap: normalize(4),
    marginTop: normalize(14),
    borderRadius: normalize(4),
    padding: normalize(12),
    backgroundColor: '#E2F1FF',
  },
  feeTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  feeBold: {
    fontFamily: font[700],
  },
  infoBox: {
    backgroundColor: myColors.loghtBlue,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginTop: normalize(14),
  },
  infoBoxTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    lineHeight: normalize(19),
    color: myColors.darkBlue,
  },
  sectionLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginTop: normalize(8),
    marginBottom: normalize(4),
  },
  warningBox: {
    backgroundColor: myColors.warning,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginTop: normalize(8),
    marginBottom: normalize(4),
  },
  warningBoxTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    lineHeight: normalize(19),
    color: myColors.warningDark,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(8),
    gap: normalize(10),
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: myColors.primary,
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  radioLabel: {
    flexShrink: 1,
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: normalize(16),
    marginTop: normalize(20),
  },
  cancelBtn: {
    minHeight: normalize(48),
    paddingHorizontal: normalize(16),
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  confirmBtn: {
    flexShrink: 1,
    minHeight: normalize(48),
    backgroundColor: myColors.error,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.6,
  },
  confirmTxtHidden: {
    opacity: 0,
  },
  confirmTxtBtn: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
