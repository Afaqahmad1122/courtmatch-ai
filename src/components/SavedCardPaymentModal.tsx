import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Button from './Button';
import Spinner from './Spinner';
import Plus from '../assets/icons/svg/Plus';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { normalize } from '../utils/responsive';

export interface SavedCard {
  id: number | string;
  label?: string;
  last4?: string;
  exp?: string;
  stripeCustomerId?: string;
  stripePaymentMethodId?: string;
}

export interface PaymentBreakdown {
  price: number;
  discount: number;
  tax: number;
  taxIncluded: boolean;
}

const DISCOUNT_EPSILON = 0.004;

const money = (n: number) => `$${Number(n).toFixed(2)}`;

const BreakdownRow = React.memo(
  ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
    <View style={styles.breakdownRow}>
      <Text style={bold ? styles.breakdownBold : styles.breakdownLabel}>{label}</Text>
      <Text style={bold ? styles.breakdownBold : styles.breakdownLabel}>{value}</Text>
    </View>
  ),
);

interface Props {
  visible: boolean;
  onClose: () => void;
  amount: number;
  breakdown?: PaymentBreakdown;
  creditBalance: number;
  useCredit: boolean;
  onToggleCredit: (value: boolean) => void;
  isCreditLoading?: boolean;
  savedCards: SavedCard[];
  selectedCard: SavedCard | null;
  onSelectCard: (card: SavedCard | null) => void;
  isLoadingCards?: boolean;
  isAddingCard?: boolean;
  onAddCard: () => void;
  isSubmitting?: boolean;
  onPay: () => void;
  title?: string;
  summary?: React.ReactNode;
  confirmText?: string;
  showCardSection?: boolean;
  payDisabled?: boolean;
}

const SavedCardPaymentModal: React.FC<Props> = ({
  visible,
  onClose,
  amount,
  breakdown,
  creditBalance,
  useCredit,
  onToggleCredit,
  isCreditLoading,
  savedCards,
  selectedCard,
  onSelectCard,
  isLoadingCards,
  isAddingCard,
  onAddCard,
  isSubmitting,
  onPay,
  title,
  summary,
  confirmText,
  showCardSection = true,
  payDisabled,
}) => {
  const { t } = useTranslation();
  const amountDue = useCredit ? Math.max(amount - creditBalance, 0) : amount;
  const fullyCoveredByCredit = useCredit && creditBalance >= amount;
  const cardSectionVisible = showCardSection && !fullyCoveredByCredit;
  const showBreakdown = !!breakdown && breakdown.price > 0;
  const hasDiscount = !!breakdown && breakdown.discount > DISCOUNT_EPSILON;
  const showTax = !!breakdown && !breakdown.taxIncluded && breakdown.tax > 0;
  const totalLabel = useMemo(
    () =>
      breakdown?.taxIncluded && breakdown.tax > 0
        ? `${t('total')} (${t('tax_included').toLowerCase()})`
        : t('total'),
    [breakdown?.taxIncluded, breakdown?.tax, t],
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>{title ?? (t('payment') || 'Payment')}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeTxt}>×</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {summary}

            {creditBalance > 0 && (
              <View style={styles.creditRow}>
                <View style={styles.creditLabelGroup}>
                  <Text style={styles.creditLabel}>{t('club_credit') || 'Club Credit'}</Text>
                  <Text style={styles.creditAvailable}>
                    {' '}(${creditBalance.toFixed(2)} {t('credit_available') || 'available'})
                  </Text>
                </View>
                <Switch
                  trackColor={{ false: myColors.neutral, true: myColors.primary }}
                  thumbColor={myColors.white}
                  ios_backgroundColor={myColors.neutral}
                  onValueChange={onToggleCredit}
                  value={useCredit}
                  disabled={isCreditLoading}
                />
              </View>
            )}

            {cardSectionVisible && (
              <View style={styles.cardSection}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardSectionTitle}>{t('payment_card') || 'Payment card'}</Text>
                  <Pressable onPress={onAddCard} disabled={isAddingCard} style={styles.addNewBtn}>
                    <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                    <Text style={styles.addNewTxt}>{t('add_new') || 'Add new'}</Text>
                  </Pressable>
                </View>

                {isLoadingCards || isAddingCard ? (
                  <Spinner color={myColors.primary} style={styles.spinner} />
                ) : savedCards.length ? (
                  <>
                    {savedCards.map(card => {
                      const isSelected = selectedCard?.id === card.id;
                      return (
                        <Pressable
                          key={card.id}
                          onPress={() => onSelectCard(isSelected ? null : card)}
                          style={[styles.cardRow, isSelected && styles.cardRowSelected]}>
                          <View style={styles.radioOuter}>
                            {isSelected ? <View style={styles.radioInner} /> : null}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.cardLabel}>
                              {card.label ?? `•••• ${card.last4}`}
                            </Text>
                            {card.exp ? (
                              <Text style={styles.cardExpiry}>
                                {t('expires') || 'Expires'} {card.exp}
                              </Text>
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })}
                    {selectedCard ? (
                      <View style={styles.confirmRow}>
                        <Text style={styles.confirmTxt}>
                          {'✓'}{' '}
                          {confirmText ??
                            (t('card_selected_confirm_enroll') ||
                              'Card selected — will be charged on Enroll.')}
                        </Text>
                        <Pressable onPress={() => onSelectCard(null)}>
                          <Text style={styles.useFormTxt}>
                            {t('use_form_instead') || 'Use form instead'}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.emptyTxt}>
                    {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
                  </Text>
                )}
              </View>
            )}

            {!selectedCard && cardSectionVisible ? (
              <Text style={styles.hint}>
                {t('select_payment_method') || 'Please select your payment method.'}
              </Text>
            ) : null}

            {showBreakdown && breakdown ? (
              <View style={styles.breakdown}>
                <BreakdownRow label={t('price')} value={money(breakdown.price)} />
                {hasDiscount ? (
                  <BreakdownRow
                    label={t('membership_discount')}
                    value={`-${money(breakdown.discount)}`}
                  />
                ) : null}
                {showTax ? <BreakdownRow label={t('tax')} value={money(breakdown.tax)} /> : null}
                <BreakdownRow label={totalLabel} value={money(amount)} bold />
              </View>
            ) : null}
          </ScrollView>

          <Button
            title={`${t('pay') || 'Pay'} $${amountDue.toFixed(2)}`}
            isLoading={isSubmitting}
            disabled={payDisabled}
            onPress={onPay}
          />
        </View>
      </View>
    </Modal>
  );
};

export default SavedCardPaymentModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000070',
    alignItems: 'center',
    justifyContent: 'center',
    padding: normalize(24),
  },
  modal: {
    width: '100%',
    maxWidth: normalize(360),
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(20),
    maxHeight: '100%',
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  title: {
    flexShrink: 1,
    marginRight: normalize(8),
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral30,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.gray5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeTxt: {
    fontSize: normalize(18),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },
  creditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: myColors.green,
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(16),
  },
  creditLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  creditLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  creditAvailable: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  cardSection: {
    marginBottom: normalize(12),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(10),
  },
  cardSectionTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  addNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  addNewTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  spinner: {
    flex: 0,
    paddingVertical: normalize(16),
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(10),
  },
  cardRowSelected: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 1.5,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  cardLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  cardExpiry: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  confirmTxt: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.success30,
  },
  useFormTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
    textAlign: 'right',
  },
  emptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  hint: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(16),
  },
  breakdown: {
    gap: normalize(6),
    marginBottom: normalize(20),
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  breakdownBold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
});
