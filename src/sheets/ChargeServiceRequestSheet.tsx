import {useEffect, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import ActionSheet, {SheetManager, SheetProps} from 'react-native-actions-sheet';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {
  initPaymentSheet,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import TitleText from '../components/TitleText';
import Button from '../components/Button';
import {CrossSvg} from '../assets/icons';
import ClubCreditCoinsIcon from '../assets/icons/svg/ClubCreditCoinsIcon';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {
  getUserCardsAction,
  setupMemberCardAction,
  chargeServiceRequestAction,
  payServiceRequestWithCreditAction,
  billServiceRequestToMembershipAction,
  getCreditBalanceAction,
} from '../services/V1/actions';

type ServiceChargePaymentType = 'card_on_file' | 'pay_online' | 'club_credit' | 'bill_to_membership';
type NewCard = {customerId: string; paymentMethodId: string};

function ChargeServiceRequestSheet(props: SheetProps<'charge-service-request-sheet'>) {
  const {t} = useTranslation();
  // SheetProvider sits outside the redux Provider in App.tsx, so sheet
  // components can't use useAppSelector — every value comes in via payload
  // from the screen that opened the sheet.
  const {requestId, amount = 0, userId, facilityId, firstName, email, onSuccess} =
    props.payload ?? {};

  const [paymentType, setPaymentType] = useState<ServiceChargePaymentType>('card_on_file');
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);

  const [creditBalance, setCreditBalance] = useState(0);
  const [isLoadingCredit, setIsLoadingCredit] = useState(false);
  const [remainderCardId, setRemainderCardId] = useState<number | null>(null);
  const [remainderNewCard, setRemainderNewCard] = useState<NewCard | null>(null);
  const [isCollectingCard, setIsCollectingCard] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!userId) {
      return;
    }
    setIsLoadingCards(true);
    getUserCardsAction(userId)
      .then(data => {
        const list = data?.data ?? data;
        const cards = Array.isArray(list) ? list : [];
        setSavedCards(cards);
        setSelectedCardId(cards[0]?.id ?? null);
        setRemainderCardId(cards[0]?.id ?? null);
      })
      .finally(() => setIsLoadingCards(false));
  }, [userId]);

  useEffect(() => {
    if (!facilityId) {
      return;
    }
    setIsLoadingCredit(true);
    getCreditBalanceAction(facilityId)
      .then(setCreditBalance)
      .finally(() => setIsLoadingCredit(false));
  }, [facilityId]);

  const creditApplied = Math.min(creditBalance, amount);
  const remainder = Math.max(0, amount - creditApplied);

  const close = () => SheetManager.hide('charge-service-request-sheet');

  // Creates a SetupIntent-backed one-time card via the Stripe PaymentSheet.
  // Never saved as card-on-file — the resulting PM is passed straight to
  // whichever endpoint needs it (charge, or the credit remainder).
  const collectNewCard = async (): Promise<NewCard | null> => {
    if (!userId) {
      return null;
    }
    setIsCollectingCard(true);
    try {
      const setupData = await setupMemberCardAction(userId);
      const clientSecret = setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;
      if (!clientSecret) {
        Toast.show({type: 'error', text2: t('payment_failed') || 'Payment failed'});
        return null;
      }

      const {error: initError} = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: {merchantCountryCode: 'US'},
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {name: firstName, email: email},
      });
      if (initError) {
        Toast.show({type: 'error', text2: initError.message});
        return null;
      }

      const {error: presentError} = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({type: 'error', text2: presentError.message});
        }
        return null;
      }

      const {setupIntent} = await retrieveSetupIntent(clientSecret);
      const paymentMethodId =
        setupIntent?.paymentMethodId ?? (setupIntent as any)?.paymentMethod?.id;
      if (!paymentMethodId) {
        Toast.show({type: 'error', text2: t('payment_failed') || 'Payment failed'});
        return null;
      }
      return {customerId, paymentMethodId};
    } finally {
      setIsCollectingCard(false);
    }
  };

  const handleAddRemainderCard = async () => {
    const card = await collectNewCard();
    if (card) {
      setRemainderNewCard(card);
      setRemainderCardId(null);
    }
  };

  const handlePay = async () => {
    if (!requestId || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      if (paymentType === 'card_on_file') {
        const card = savedCards.find(c => c.id === selectedCardId);
        if (!card) {
          Toast.show({type: 'error', text2: t('select_a_card') || 'Please select a card'});
          return;
        }
        await chargeServiceRequestAction(requestId, {
          stripeCustomerId: card.stripeCustomerId,
          stripePaymentMethodId: card.stripePaymentMethodId,
        });
      } else if (paymentType === 'pay_online') {
        const newCard = await collectNewCard();
        if (!newCard) {
          return;
        }
        await chargeServiceRequestAction(requestId, {
          stripeCustomerId: newCard.customerId,
          stripePaymentMethodId: newCard.paymentMethodId,
        });
      } else if (paymentType === 'club_credit') {
        let remainderPayload: {paymentMethodId: string; customerId: string} | undefined;
        if (remainder > 0) {
          if (remainderNewCard) {
            remainderPayload = remainderNewCard;
          } else {
            const card = savedCards.find(c => c.id === remainderCardId);
            if (!card) {
              Toast.show({
                type: 'error',
                text2: t('select_card_for_remainder') || 'Select a card to cover the remaining balance',
              });
              return;
            }
            remainderPayload = {
              customerId: card.stripeCustomerId,
              paymentMethodId: card.stripePaymentMethodId,
            };
          }
        }
        await payServiceRequestWithCreditAction(requestId, remainderPayload);
      } else {
        await billServiceRequestToMembershipAction(requestId);
      }

      Toast.show({type: 'success', text2: t('payment_successful') || 'Payment successful'});
      await close();
      onSuccess?.();
    } catch (err: any) {
      // axios.ts's response interceptor already unwraps to error.response.data
      // before it reaches action functions, so the message lives directly on
      // err here (matches ProgramOccurrencePicker's submitEnrollment).
      const raw = err?.message ?? err?.error ?? (typeof err === 'string' ? err : null);
      Toast.show({
        type: 'error',
        text2: raw || t('payment_failed') || 'Payment failed',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const options: {key: ServiceChargePaymentType; label: string}[] = [
    {key: 'card_on_file', label: t('card_on_file') || 'Card on File'},
    {key: 'pay_online', label: t('pay_online_new_card') || 'Pay Online (new card)'},
    {key: 'club_credit', label: t('club_credit') || 'Club Credit'},
    {key: 'bill_to_membership', label: t('bill_to_membership') || 'Bill to Membership'},
  ];

  const renderCardList = (
    selectedId: number | null,
    onSelect: (id: number) => void,
  ) => (
    <View style={styles.cardsList}>
      {isLoadingCards ? (
        <ActivityIndicator color={myColors.primary} style={styles.cardsLoading} />
      ) : savedCards.length ? (
        savedCards.map((card: any) => {
          const isSelected = selectedId === card.id;
          return (
            <Pressable
              key={card.id}
              onPress={() => onSelect(card.id)}
              style={[styles.cardRow, isSelected && styles.cardRowSelected]}>
              <View style={styles.cardRadioOuter}>
                {isSelected ? <View style={styles.cardRadioInner} /> : null}
              </View>
              <View style={styles.cardInfo}>
                <TitleText color={myColors.neutral30} weight={600} size={13}>
                  {card.label ?? `•••• ${card.last4}`}
                </TitleText>
                {card.exp ? (
                  <TitleText color={myColors.neutral60} size={12} style={styles.cardExpiry}>
                    {(t('expires') || 'Expires') + ` ${card.exp}`}
                  </TitleText>
                ) : null}
              </View>
            </Pressable>
          );
        })
      ) : (
        <TitleText color={myColors.neutral40} size={13}>
          {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
        </TitleText>
      )}
    </View>
  );

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={18} lh={24}>
            {(t('charge') || 'Charge') + ` $${amount.toFixed(2)}`}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={close}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        <View style={styles.optionsList}>
          {options.map(option => {
            const selected = paymentType === option.key;
            return (
              <Pressable
                key={option.key}
                style={styles.optionRow}
                onPress={() => setPaymentType(option.key)}>
                <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                  {selected && <View style={styles.radioInner} />}
                </View>
                {option.key === 'club_credit' && (
                  <ClubCreditCoinsIcon width={normalize(18)} height={normalize(18)} />
                )}
                <TitleText color={myColors.neutral30} size={14}>
                  {option.label}
                </TitleText>
              </Pressable>
            );
          })}
        </View>

        {paymentType === 'card_on_file' && renderCardList(selectedCardId, setSelectedCardId)}

        {paymentType === 'club_credit' && (
          <View style={styles.creditSection}>
            {isLoadingCredit ? (
              <ActivityIndicator color={myColors.primary} style={styles.cardsLoading} />
            ) : (
              <TitleText color={myColors.neutral30} size={13} style={styles.creditBreakdown}>
                {remainder <= 0
                  ? t('fully_covered_by_credit') || 'Fully covered by club credit'
                  : `${t('using_credit', {amount: creditApplied.toFixed(2)}) || `Using $${creditApplied.toFixed(2)} credit`} — ${
                      t('remaining_to_pay', {amount: remainder.toFixed(2)}) ||
                      `$${remainder.toFixed(2)} remaining`
                    }`}
              </TitleText>
            )}

            {remainder > 0 && !isLoadingCredit && (
              <>
                {remainderNewCard ? (
                  <View style={[styles.cardRow, styles.cardRowSelected]}>
                    <View style={styles.cardRadioOuter}>
                      <View style={styles.cardRadioInner} />
                    </View>
                    <TitleText color={myColors.neutral30} weight={600} size={13} style={styles.cardInfo}>
                      {t('new_card_added') || 'New card added'}
                    </TitleText>
                    <Pressable onPress={() => setRemainderNewCard(null)}>
                      <TitleText color={myColors.primary} size={12}>
                        {t('use_form_instead') || 'Change'}
                      </TitleText>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    {renderCardList(remainderCardId, id => {
                      setRemainderCardId(id);
                      setRemainderNewCard(null);
                    })}
                    <Pressable
                      style={styles.addCardBtn}
                      disabled={isCollectingCard}
                      onPress={handleAddRemainderCard}>
                      {isCollectingCard ? (
                        <ActivityIndicator color={myColors.primary} size="small" />
                      ) : (
                        <TitleText color={myColors.primary} weight={700} size={13}>
                          {t('add_new') || 'Add new'}
                        </TitleText>
                      )}
                    </Pressable>
                  </>
                )}
              </>
            )}
          </View>
        )}

        {paymentType === 'bill_to_membership' && (
          <TitleText color={myColors.neutral40} size={12} style={styles.membershipNote}>
            {t('bill_to_membership_note', {amount: amount.toFixed(2)}) ||
              `No charge is taken now — $${amount.toFixed(2)} will be added to the member's membership account.`}
          </TitleText>
        )}

        <Button
          title={`${t('pay') || 'Pay'} $${amount.toFixed(2)}`}
          isLoading={isSubmitting}
          onPress={handlePay}
          style={styles.payBtn}
        />
      </View>
    </ActionSheet>
  );
}

export default ChargeServiceRequestSheet;

const styles = StyleSheet.create({
  sheetContainer: {
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: myColors.white,
    shadowColor: 'rgba(109, 109, 109, 0.10)',
    shadowOffset: {width: 2, height: 0},
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  container: {paddingHorizontal: normalize(16), paddingTop: normalize(16), paddingBottom: normalize(24)},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {gap: normalize(4)},
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingVertical: normalize(10),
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
  radioOuterSelected: {
    borderColor: myColors.primary,
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  cardsList: {
    gap: normalize(8),
    marginTop: normalize(4),
    marginBottom: normalize(8),
  },
  cardsLoading: {paddingVertical: normalize(16)},
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(10),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: normalize(10),
  },
  cardRowSelected: {
    backgroundColor: '#EDECFF',
    borderColor: myColors.primary,
  },
  cardInfo: {flex: 1},
  cardRadioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: 100,
    borderWidth: 2,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardRadioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: 100,
    backgroundColor: myColors.primary,
  },
  cardExpiry: {marginTop: normalize(2)},
  creditSection: {marginTop: normalize(4)},
  creditBreakdown: {marginBottom: normalize(8)},
  addCardBtn: {
    alignSelf: 'flex-start',
    paddingVertical: normalize(8),
  },
  membershipNote: {marginTop: normalize(4), marginBottom: normalize(4)},
  payBtn: {
    marginTop: normalize(8),
  },
});
