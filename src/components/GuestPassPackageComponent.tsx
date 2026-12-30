import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ShadowedView } from 'react-native-fast-shadow';
import { Button } from 'react-native-paper';
import { initStripe, initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { PUBLISHABLE_KEY } from '@env';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import TitleText from './TitleText';
import SavedCardPaymentModal from './SavedCardPaymentModal';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { normalize } from '../utils/responsive';
import { Logger } from '../utils/functions';
import useTaxQuote from '../hooks/useTaxQuote';
import useSavedCards from '../hooks/useSavedCards';
import { useAppSelector } from '../redux/hooks';
import { addUserPassHistory, userClubsAction } from '../services/V1/actions';
import { setUserClubs } from '../redux/actions/userActions';

const SYNC_DELAYS_MS = [1000, 2000, 3000, 4000];

const money = (n: number) => `$${Number(n).toFixed(2)}`;
const noop = () => {};
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const Row = React.memo(
  ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
    <View style={styles.sumRow}>
      <Text style={bold ? styles.sumBold : styles.sumLabel}>{label}</Text>
      <Text style={bold ? styles.sumBold : styles.sumValue}>{value}</Text>
    </View>
  ),
);

interface Props {
  y: any;
  passPrice: number;
  getData: () => void;
}

function GuestPassPackageComponent({ y, passPrice, getData }: Props) {
  const { t } = useTranslation();
  const [isLoadingPay, setIsLoadingPay] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const isPayingRef = useRef(false);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);
  const isPaymentConfigured = !!clubInfo?.stripeAccount?.stripeAccountId;

  const passCount = +y?.passCount || 0;
  const bonusPasses = +y?.passDiscount || 0;
  const subtotal = passPrice * passCount;
  const taxLines = useMemo(
    () =>
      showSummary && subtotal > 0
        ? [{ category: 'guest_passes' as const, amount: subtotal }]
        : [],
    [showSummary, subtotal],
  );
  const { addedTax, includedTax, isLoading: isTaxLoading } = useTaxQuote(
    clubInfo?.id,
    taxLines,
  );
  const payTotal = subtotal + addedTax;
  const priceLabel = Number.isInteger(subtotal) ? `$${subtotal}` : money(subtotal);
  const paymentFailedText = t('payment_failed');
  const {
    savedCards,
    selectedCard,
    setSelectedCard,
    isLoadingCards,
    isAddingCard,
    addCard,
  } = useSavedCards(userInfo, showSummary, paymentFailedText);

  const onPurchased = useCallback(() => {
    const received = passCount + bonusPasses;
    const facilityId = clubInfo?.id;
    const expectedCount =
      (Number(userClubs.find(c => c.facilityId == facilityId)?.passCount) || 0) +
      received;
    setUserClubs(
      userClubs.map(c =>
        c.facilityId == facilityId ? { ...c, passCount: expectedCount } : c,
      ),
    );
    Toast.show({
      type: 'success',
      text1: t('purchase_successful'),
      text2: t('guest_passes_added', { count: received }),
    });
    (async () => {
      for (const delay of SYNC_DELAYS_MS) {
        await wait(delay);
        try {
          const clubs = await userClubsAction();
          const serverCount = Number(
            clubs?.find((c: any) => c.facilityId == facilityId)?.passCount,
          );
          if (clubs && serverCount >= expectedCount) {
            setUserClubs(clubs);
            break;
          }
        } catch {}
      }
      getData();
    })();
  }, [passCount, bonusPasses, userClubs, clubInfo?.id, getData, t]);

  const pay = useCallback(async () => {
    if (isPayingRef.current) {
      return;
    }
    isPayingRef.current = true;
    const card = selectedCard;
    setShowSummary(false);
    setIsLoadingPay(true);
    try {
      const res: any = await addUserPassHistory(
        card
          ? {
              count: passCount,
              stripeCustomerId: card.stripeCustomerId,
              stripePaymentMethodId: card.stripePaymentMethodId,
            }
          : { count: passCount },
      );
      const data = res?.data;
      if (!data) {
        Toast.show({ type: 'error', text2: paymentFailedText });
        return;
      }
      if (card && data.cardPaid) {
        onPurchased();
        return;
      }
      await initStripe({
        publishableKey: PUBLISHABLE_KEY,
        stripeAccountId: clubInfo?.stripeAccount?.stripeAccountId,
        merchantIdentifier: 'merchant.courtmatch',
        urlScheme: 'courtmatch',
      });
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        customerId: data.customer,
        returnURL: 'courtmatch://payment',
        customerEphemeralKeySecret: data.ephemeralKey,
        paymentIntentClientSecret: data.paymentIntent,
        applePay: { merchantCountryCode: 'US' },
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({ type: 'error', text2: initError.message });
        return;
      }
      const { error } = await presentPaymentSheet();
      if (error) {
        Logger({
          data: {
            error,
            passHistoryId: data.id,
            clubId: clubInfo?.id,
            count: passCount,
          },
          code: 'guest pass payment not completed - unpaid pass record left behind',
        });
        if (error.code !== 'Canceled') {
          Toast.show({
            type: 'error',
            text2: error.message ?? paymentFailedText,
          });
        }
        return;
      }
      onPurchased();
    } catch (e: any) {
      const raw = e?.message ?? e?.error ?? (typeof e === 'string' ? e : null);
      const message = Array.isArray(raw) ? raw.join(', ') : raw;
      Toast.show({ type: 'error', text2: message || paymentFailedText });
    } finally {
      isPayingRef.current = false;
      setIsLoadingPay(false);
    }
  }, [
    selectedCard,
    passCount,
    clubInfo,
    userInfo,
    onPurchased,
    paymentFailedText,
  ]);

  const openSummary = useCallback(() => {
    if (subtotal >= 0 && subtotal < 0.5) {
      Toast.show({ type: 'error', text2: t('guest_pass_price_too_low') });
      return;
    }
    setShowSummary(true);
  }, [subtotal, t]);

  const closeSummary = useCallback(() => setShowSummary(false), []);

  const summary = (
    <View style={styles.summary}>
      <Text style={styles.pkgName}>
        {y?.passName} {t('package')}
      </Text>
      <Text style={styles.pkgTotal}>{money(payTotal)}</Text>
      {includedTax > 0 ? (
        <Text style={styles.sumLabel}>{t('tax_included')}</Text>
      ) : null}
      <View style={styles.divider} />
      <Row label={`${passCount} ${t('guest_passes')}`} value={money(subtotal)} />
      {bonusPasses > 0 ? (
        <Row
          label={t('package_discount_free_passes')}
          value={`+${bonusPasses} ${t('free').toLowerCase()}`}
        />
      ) : null}
      {addedTax > 0 ? <Row label={t('tax')} value={money(addedTax)} /> : null}
      <Row label={t('total')} value={money(payTotal)} bold />
    </View>
  );

  return (
    <>
      <ShadowedView style={styles.card}>
        <View style={styles.cardInner}>
          <View style={[styles.banner, { backgroundColor: y?.passColor }]}>
            <TitleText color="#fff" size={14} weight={800}>
              {y?.passName}
            </TitleText>
          </View>
          <View style={styles.row}>
            <View style={styles.priceRow}>
              <TitleText size={16} weight={700} color="#6D6D6D">
                {priceLabel}
              </TitleText>
              {bonusPasses > 0 ? (
                <Text style={styles.freeTxt}>
                  +{bonusPasses} {t('free').toLowerCase()}
                </Text>
              ) : null}
            </View>
            <Button
              onPress={openSummary}
              mode="outlined"
              loading={isLoadingPay}
              disabled={!isPaymentConfigured || isLoadingPay}
              labelStyle={[styles.buyLabel, !isPaymentConfigured && styles.buyLabelDisabled]}
              style={[styles.buyButton, !isPaymentConfigured && styles.buyButtonDisabled]}
              contentStyle={styles.buyButtonContent}>
              {t('buy')}
            </Button>
          </View>
          {!isPaymentConfigured ? (
            <Text style={styles.notConfigured}>{t('payments_not_configured')}</Text>
          ) : null}
        </View>
      </ShadowedView>
      <SavedCardPaymentModal
        visible={showSummary}
        onClose={closeSummary}
        title={t('complete_guest_pass_purchase')}
        summary={summary}
        amount={payTotal}
        creditBalance={0}
        useCredit={false}
        onToggleCredit={noop}
        savedCards={savedCards}
        selectedCard={selectedCard}
        onSelectCard={setSelectedCard}
        isLoadingCards={isLoadingCards}
        isAddingCard={isAddingCard}
        onAddCard={addCard}
        confirmText={t('card_selected_confirm_pay')}
        payDisabled={isTaxLoading || isLoadingCards || isAddingCard}
        onPay={pay}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    shadowColor: '#595959',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    borderRadius: 4,
    marginBottom: 16,
  },
  cardInner: {
    backgroundColor: '#ffffff',
    borderRadius: 4,
    padding: 8,
  },
  banner: {
    height: 32,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  buyLabel: { color: myColors.primary },
  buyButton: {
    borderRadius: 4,
    borderColor: myColors.primary,
    width: '40%',
    height: 48,
    minWidth: 0,
  },
  buyButtonContent: { height: 48 },
  summary: {
    gap: normalize(8),
    padding: normalize(16),
    borderRadius: normalize(12),
    borderWidth: 1,
    borderColor: '#E0F5F0',
    backgroundColor: '#F4FDFB',
    marginBottom: normalize(20),
  },
  pkgName: {
    fontFamily: font[800],
    fontSize: normalize(18),
    color: myColors.neutral30,
  },
  pkgTotal: {
    fontFamily: font[800],
    fontSize: normalize(28),
    color: '#25A486',
  },
  divider: {
    height: 1,
    backgroundColor: '#E0F5F0',
    marginVertical: normalize(4),
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sumLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  sumValue: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  sumBold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  freeTxt: {
    marginLeft: normalize(8),
    fontFamily: font[600],
    fontSize: normalize(12),
    color: '#25A486',
  },
  notConfigured: {
    marginTop: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  buyLabelDisabled: { color: '#9CA3AF' },
  buyButtonDisabled: {
    borderColor: '#9CA3AF',
    backgroundColor: '#F3F4F6',
  },
});

export default GuestPassPackageComponent;
