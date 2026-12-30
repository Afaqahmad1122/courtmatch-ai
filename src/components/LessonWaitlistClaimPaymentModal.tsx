import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStripe } from '@stripe/stripe-react-native';
import Toast from 'react-native-toast-message';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import Button from './Button';
import Plus from '../assets/icons/svg/Plus';
import { useAppSelector } from '../redux/hooks';
import { getUserCardsAction, setupSelfCardAction } from '../services/V1/actions';

export type ClaimPaymentBody =
  | { savedCardId: number }
  | { paymentMethodId: string; customerId: string };

interface Props {
  visible: boolean;
  price: number;
  userId?: number;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (body: ClaimPaymentBody) => void;
}

const LessonWaitlistClaimPaymentModal: React.FC<Props> = ({
  visible,
  price,
  userId,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(state => state.userReducer);
  const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();

  const [cards, setCards] = useState<any[]>([]);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const fetchCards = () => {
    if (!userId) return;
    setIsLoadingCards(true);
    getUserCardsAction(userId)
      .then(data => {
        const list = data?.data ?? data;
        const list_ = Array.isArray(list) ? list : [];
        setCards(list_);
        setSelectedCard(prev => prev ?? list_[0] ?? null);
      })
      .finally(() => setIsLoadingCards(false));
  };

  useEffect(() => {
    if (visible) fetchCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, userId]);

  const handleAddCard = async () => {
    if (isAddingCard || !userId) return;
    setIsAddingCard(true);
    try {
      const setupData = await setupSelfCardAction();
      const clientSecret = setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;
      if (!clientSecret) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }

      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: { merchantCountryCode: 'US' },
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: { name: userInfo?.firstName, email: userInfo?.email },
      });
      if (initError) {
        Toast.show({ type: 'error', text2: initError.message });
        return;
      }

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({ type: 'error', text2: presentError.message });
        }
        return;
      }

      const { setupIntent } = await retrieveSetupIntent(clientSecret);
      const paymentMethodId =
        setupIntent?.paymentMethodId ?? (setupIntent as any)?.paymentMethod?.id;
      if (!paymentMethodId || !customerId) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }
      onConfirm({ paymentMethodId, customerId });
    } finally {
      setIsAddingCard(false);
    }
  };

  const confirmWithSavedCard = () => {
    if (!selectedCard?.id) return;
    onConfirm({ savedCardId: selectedCard.id });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <SafeAreaView edges={['bottom']}>
            <Text style={styles.title}>{t('confirm_payment') || 'Confirm Payment'}</Text>
            <Text style={styles.priceTxt}>${price.toFixed(2)}</Text>

            <View style={styles.cardsHeaderRow}>
              <Text style={styles.sectionTitle}>{t('payment_card') || 'Payment card'}</Text>
              <Pressable onPress={handleAddCard} disabled={isAddingCard} style={styles.addNewCardBtn}>
                <Plus color={myColors.primary} width={normalize(12)} height={normalize(12)} />
                <Text style={styles.addNewCardText}>{t('add_new') || 'Add new'}</Text>
              </Pressable>
            </View>

            {isLoadingCards || isAddingCard ? (
              <ActivityIndicator color={myColors.primary} style={{ marginVertical: normalize(16) }} />
            ) : cards.length ? (
              cards.map((card: any) => {
                const isSelected = selectedCard?.id === card.id;
                return (
                  <Pressable
                    key={card.id}
                    onPress={() => setSelectedCard(card)}
                    style={[styles.cardRow, isSelected && styles.cardRowSelected]}>
                    <View style={styles.radioOuter}>
                      {isSelected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardLabel}>{card.label ?? `•••• ${card.last4}`}</Text>
                      {card.exp ? (
                        <Text style={styles.cardExpiry}>{t('expires') || 'Expires'} {card.exp}</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.emptyText}>
                {t('no_saved_cards') || 'No saved cards. Add a card to continue.'}
              </Text>
            )}

            <Button
              title={t('confirm_and_pay') || 'Confirm & Pay'}
              onPress={confirmWithSavedCard}
              isLoading={isSubmitting}
              disabled={isSubmitting || isAddingCard || !selectedCard}
              style={{ marginTop: normalize(20) }}
            />
            <Pressable onPress={onClose} disabled={isSubmitting} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnTxt}>{t('cancel') || 'Cancel'}</Text>
            </Pressable>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#0008',
  },
  sheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    padding: normalize(20),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
  },
  priceTxt: {
    fontFamily: font[700],
    fontSize: normalize(28),
    color: myColors.neutral30,
    marginTop: normalize(4),
    marginBottom: normalize(12),
  },
  cardsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(8),
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  addNewCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  addNewCardText: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    padding: normalize(12),
    marginBottom: normalize(8),
  },
  cardRowSelected: {
    borderColor: myColors.primary,
  },
  radioOuter: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(9),
    borderWidth: 1,
    borderColor: myColors.neutral60,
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
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  cardExpiry: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  emptyText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginVertical: normalize(12),
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: normalize(12),
  },
  cancelBtnTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
});

export default LessonWaitlistClaimPaymentModal;
