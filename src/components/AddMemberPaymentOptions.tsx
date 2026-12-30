import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {initPaymentSheet, presentPaymentSheet} from '@stripe/stripe-react-native';
import ClubCreditCoinsIcon from '../assets/icons/svg/ClubCreditCoinsIcon';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {
  getCreditBalanceAction,
  getUserCardsAction,
  initiateSplitPaymentAction,
  updatePaymentAction,
} from '../services/V1/actions';

type AddPayMethod = 'credit' | 'free' | 'online' | 'cash' | 'membership';
type CardChoice = number | 'new';

type Props = {
  userId: number;
  firstName?: string;
  email?: string;
  eventId: number;
  eventType: 'PROGRAM' | 'LEAGUE';
  price: number;
  clubId?: number;
  paymentModelId?: number;
  allowClubCredit?: boolean;
  onAddFree: () => Promise<void>;
  onPaid: (opts: {delayed: boolean}) => void;
};

const getMethods = (modelId: number | undefined, creditEnabled: boolean): AddPayMethod[] => {
  if (modelId === 1) {
    return ['free', 'membership', 'cash'];
  }
  const credit: AddPayMethod[] = creditEnabled ? ['credit'] : [];
  return modelId === 2
    ? [...credit, 'free', 'online', 'cash', 'membership']
    : [...credit, 'free', 'online', 'cash'];
};

const errorText = (err: any, fallback: string) => {
  const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
  const message = Array.isArray(raw) ? raw.join(', ') : raw;
  return message || fallback;
};

function AddMemberPaymentOptions({
  userId,
  firstName,
  email,
  eventId,
  eventType,
  price,
  clubId,
  paymentModelId,
  allowClubCredit,
  onAddFree,
  onPaid,
}: Props) {
  const {t} = useTranslation();
  const creditEnabled = paymentModelId !== 1 && allowClubCredit !== false;
  const methods = useMemo(
    () => getMethods(paymentModelId, creditEnabled),
    [paymentModelId, creditEnabled],
  );
  const [method, setMethod] = useState<AddPayMethod>(
    paymentModelId === 1 ? 'membership' : 'online',
  );
  const [creditBalance, setCreditBalance] = useState(0);
  const [cards, setCards] = useState<any[] | null>(null);
  const [cardChoice, setCardChoice] = useState<CardChoice>('new');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!creditEnabled || !clubId) {
      return;
    }
    let cancelled = false;
    getCreditBalanceAction(clubId, userId).then(balance => {
      if (!cancelled) {
        setCreditBalance(Number(balance) || 0);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [creditEnabled, clubId, userId]);

  useEffect(() => {
    if (method !== 'online' || cards !== null) {
      return;
    }
    let cancelled = false;
    getUserCardsAction(userId).then(data => {
      if (cancelled) {
        return;
      }
      const list = (data as any)?.data ?? data;
      const loaded = Array.isArray(list) ? list : [];
      setCards(loaded);
      setCardChoice(loaded[0]?.id ?? 'new');
    });
    return () => {
      cancelled = true;
    };
  }, [method, cards, userId]);

  const collectWithSheet = async (paymentIntent: string): Promise<boolean> => {
    const {error: initError} = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      returnURL: 'courtmatch://payment',
      paymentIntentClientSecret: paymentIntent,
      applePay: {merchantCountryCode: 'US'},
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: {name: firstName, email},
    });
    if (initError) {
      Toast.show({type: 'error', text2: initError.message ?? t('payment_failed')});
      return false;
    }
    const {error} = await presentPaymentSheet();
    if (error) {
      if (error.code !== 'Canceled') {
        Toast.show({type: 'error', text2: error.message ?? t('payment_failed')});
      }
      return false;
    }
    return true;
  };

  const finish = (delayed: boolean) => {
    Toast.show({type: 'success', text2: t('player_added') || 'Player added'});
    onPaid({delayed});
  };

  const failed = () =>
    Toast.show({type: 'error', text2: t('payment_failed') || 'Payment failed'});

  const payWithCredit = async (base: Record<string, unknown>) => {
    if (creditBalance >= price) {
      const res = await updatePaymentAction({
        payload: {...base, amount: price, type: 4, paid: 1},
        clubId,
      });
      if (res) {
        finish(false);
      } else {
        failed();
      }
      return;
    }
    const pending: any = await updatePaymentAction({
      payload: {...base, sessionId: null, amount: price, createPendingOnly: true},
      clubId,
    });
    const paymentId = pending?.data?.id;
    if (!paymentId) {
      failed();
      return;
    }
    const split = await initiateSplitPaymentAction({
      eventId,
      paymentId,
      creditAmount: Math.min(creditBalance, price),
      app: true,
    });
    if (split.fullyPaidByCredit) {
      finish(false);
    } else if (split.paymentIntent) {
      if (await collectWithSheet(split.paymentIntent)) {
        finish(true);
      }
    } else {
      failed();
    }
  };

  const payWithCard = async (base: Record<string, unknown>) => {
    const card = cardChoice === 'new' ? null : cards?.find(c => c.id === cardChoice);
    if (card) {
      const res: any = await updatePaymentAction({
        payload: {
          ...base,
          sessionId: null,
          amount: price,
          stripeCustomerId: card.stripeCustomerId,
          stripePaymentMethodId: card.stripePaymentMethodId,
        },
        clubId,
      });
      if (res?.data?.cardPaid || res?.data === true) {
        finish(false);
      } else {
        failed();
      }
      return;
    }
    const res: any = await updatePaymentAction({
      payload: {...base, sessionId: null, amount: price, app: true},
      clubId,
    });
    if (res?.data === true) {
      finish(false);
      return;
    }
    const paymentIntent = res?.data?.paymentIntent;
    if (!paymentIntent) {
      failed();
      return;
    }
    if (await collectWithSheet(paymentIntent)) {
      finish(true);
    }
  };

  const handleConfirm = async () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const base = {eventId, eventType, userIds: [userId]};
      if (method === 'free') {
        await onAddFree();
      } else if (method === 'cash' || method === 'membership') {
        const res = await updatePaymentAction({
          payload: {...base, type: method === 'membership' ? 3 : 1, paid: 1},
          clubId,
        });
        if (res) {
          finish(false);
        } else {
          failed();
        }
      } else if (method === 'credit') {
        await payWithCredit(base);
      } else {
        await payWithCard(base);
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text2: errorText(err, t('payment_failed') || 'Payment failed'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderLabel = (m: AddPayMethod) => {
    switch (m) {
      case 'credit':
        return (
          <View style={styles.creditLabel}>
            <ClubCreditCoinsIcon width={normalize(16)} height={normalize(16)} />
            <Text style={styles.creditAmount}>${creditBalance.toFixed(2)}</Text>
            <Text style={styles.optionTxt}>({t('club_credit') || 'Club Credit'})</Text>
          </View>
        );
      case 'free':
        return <Text style={styles.optionTxt}>{t('free') || 'Free'}</Text>;
      case 'online':
        return <Text style={styles.optionTxt}>{t('card') || 'Card'}</Text>;
      case 'cash':
        return <Text style={styles.optionTxt}>{t('cash') || 'Cash'}</Text>;
      default:
        return (
          <Text style={styles.optionTxt}>
            {t('bill_membership') || 'Bill Membership'}
          </Text>
        );
    }
  };

  const confirmLabel =
    method === 'free'
      ? t('add_without_charge') || 'Add without charge'
      : method === 'membership'
      ? t('add_membership') || 'Add (membership)'
      : t('pay_amount', {amount: `$${price.toFixed(2)}`}) || `Pay $${price.toFixed(2)}`;

  const renderCards = () => {
    if (cards === null) {
      return <ActivityIndicator color={myColors.primary} style={styles.cardsLoading} />;
    }
    return (
      <View style={styles.cardsList}>
        {cards.map(card => {
          const selected = cardChoice === card.id;
          return (
            <Pressable
              key={card.id}
              style={[styles.cardRow, selected && styles.cardRowSelected]}
              onPress={() => setCardChoice(card.id)}>
              <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                {selected ? <View style={styles.radioInner} /> : null}
              </View>
              <Text style={styles.cardTxt}>
                {card.label ?? `•••• ${card.last4}`}
                {card.exp ? `  ${card.exp}` : ''}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          style={[styles.cardRow, cardChoice === 'new' && styles.cardRowSelected]}
          onPress={() => setCardChoice('new')}>
          <View
            style={[styles.radioOuter, cardChoice === 'new' && styles.radioOuterSelected]}>
            {cardChoice === 'new' ? <View style={styles.radioInner} /> : null}
          </View>
          <Text style={styles.cardTxt}>{t('new_card') || 'New card'}</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.optionsWrap}>
        {methods.map(m => {
          const disabled = m === 'credit' && creditBalance <= 0;
          const selected = method === m;
          return (
            <Pressable
              key={m}
              style={[styles.option, disabled && styles.optionDisabled]}
              disabled={disabled || submitting}
              onPress={() => setMethod(m)}>
              <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                {selected ? <View style={styles.radioInner} /> : null}
              </View>
              {renderLabel(m)}
            </Pressable>
          );
        })}
      </View>
      {method === 'online' ? renderCards() : null}
      <Pressable
        style={[styles.confirmBtn, submitting && styles.confirmBtnBusy]}
        disabled={submitting}
        onPress={handleConfirm}>
        {submitting ? (
          <ActivityIndicator size="small" color={myColors.white} />
        ) : (
          <Text style={styles.confirmTxt}>{confirmLabel}</Text>
        )}
      </Pressable>
    </View>
  );
}

export default React.memo(AddMemberPaymentOptions);

const styles = StyleSheet.create({
  container: {
    gap: normalize(12),
    paddingBottom: normalize(12),
  },
  optionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: normalize(16),
    rowGap: normalize(10),
    alignItems: 'center',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  optionDisabled: {opacity: 0.4},
  optionTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  creditLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  creditAmount: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: '#25A486',
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: 2,
    borderColor: myColors.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {borderColor: myColors.primary},
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  cardsList: {gap: normalize(8)},
  cardsLoading: {paddingVertical: normalize(8)},
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(8),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardRowSelected: {borderColor: myColors.primary},
  cardTxt: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  confirmBtn: {
    height: normalize(36),
    paddingHorizontal: normalize(24),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  confirmBtnBusy: {opacity: 0.7},
  confirmTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
