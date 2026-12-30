import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {ClubCreditGreenSvg} from '../assets/icons';

interface PaymentMethodSelectorProps {
  paymentModelId: number;
  hasMembership: boolean;
  allowNonMember: boolean;
  allowClubCredit: boolean;
  creditBalance: number;
  useCredit: boolean;
  onUseCreditChange: (val: boolean) => void;
  selectedPaymentType: number;
  onSelect: (type: number) => void;
  total: number;
  isLoading?: boolean;
  /** Staff with the ManageReservation capability can book free of charge (type 5). */
  showFree?: boolean;
  /** Club staff/admin (booker) can collect payment in person (type 1). */
  isAdmin?: boolean;
}

const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  paymentModelId,
  hasMembership,
  allowNonMember,
  allowClubCredit,
  creditBalance,
  useCredit,
  onUseCreditChange,
  selectedPaymentType,
  onSelect,
  total,
  showFree = false,
  isAdmin = false,
}) => {
  const {t} = useTranslation();

  const showPayOnline =
    (paymentModelId === 2
      ? hasMembership || allowNonMember
      : paymentModelId === 3 || paymentModelId === 0) ||
    (isAdmin &&
      total > 0 &&
      (paymentModelId === 2 || paymentModelId === 3 || paymentModelId === 0));

  const showCreditSection =
    allowClubCredit &&
    paymentModelId !== 1 &&
    creditBalance > 0;

  const showCash = isAdmin && total > 0;

  const creditDisabled = selectedPaymentType !== 2;

  const creditToApply = Math.min(creditBalance, total);
  const remaining = total - creditToApply;
  const creditSelected = useCredit && !creditDisabled;

  const renderOption = (type: number, label: string) => {
    const selected = selectedPaymentType === type;
    return (
      <TouchableOpacity
        key={type}
        style={styles.option}
        onPress={() => onSelect(type)}
        activeOpacity={0.7}>
        <View style={[styles.radio, selected && styles.radioSelected]}>
          {selected && <View style={styles.radioDot} />}
        </View>
        <Text style={styles.optionLabel}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {showFree && renderOption(5, t('free'))}
      {showCash && renderOption(1, t('pay_by_cash'))}

      {showCreditSection ? (
        <View>
          <View style={styles.creditCardRow}>
            <TouchableOpacity
              style={styles.creditOption}
              onPress={() => {
                onSelect(2);
                onUseCreditChange(true);
              }}
              activeOpacity={0.7}>
              <View style={[styles.radio, creditSelected && styles.radioSelected]}>
                {creditSelected && <View style={styles.radioDot} />}
              </View>
              <ClubCreditGreenSvg width={normalize(24)} height={normalize(24)} />
              <Text style={styles.optionLabel}>
                <Text style={styles.creditAmount}>${creditBalance.toFixed(2)}</Text>
                {' ('}
                {t('club_credit')}
                {')'}
              </Text>
            </TouchableOpacity>

            {showPayOnline && (
              <TouchableOpacity
                style={styles.option}
                onPress={() => {
                  onSelect(2);
                  onUseCreditChange(false);
                }}
                activeOpacity={0.7}>
                <View
                  style={[
                    styles.radio,
                    selectedPaymentType === 2 && !creditSelected && styles.radioSelected,
                  ]}>
                  {selectedPaymentType === 2 && !creditSelected && (
                    <View style={styles.radioDot} />
                  )}
                </View>
                <Text style={styles.optionLabel}>{t('card')}</Text>
              </TouchableOpacity>
            )}
          </View>

          {creditSelected && (
            <Text style={styles.creditBreakdown}>
              {remaining <= 0
                ? t('fully_covered_by_credit')
                : t('using_credit', {amount: creditToApply.toFixed(2)}) +
                  ' — ' +
                  t('remaining_to_pay', {amount: remaining.toFixed(2)})}
            </Text>
          )}
        </View>
      ) : (
        showPayOnline && renderOption(2, t('pay_online'))
      )}
    </View>
  );
};

export default PaymentMethodSelector;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(12),
  },
  sectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginBottom: normalize(10),
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    gap: normalize(10),
  },
  radio: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 2,
    borderColor: myColors.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: myColors.primary,
  },
  radioDot: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  optionLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  creditCardRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(12),
  },
  creditOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    gap: normalize(4),
  },
  creditAmount: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  creditBreakdown: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.primary,
    marginTop: normalize(6),
  },
});
