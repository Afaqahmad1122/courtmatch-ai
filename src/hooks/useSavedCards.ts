import { useCallback, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import {
  initPaymentSheet,
  presentPaymentSheet,
  retrieveSetupIntent,
} from '@stripe/stripe-react-native';
import { SavedCard } from '../components/SavedCardPaymentModal';
import {
  confirmUserCardAction,
  getUserCardsAction,
  setupSelfCardAction,
} from '../services/V1/actions';

export default function useSavedCards(
  userInfo: any,
  enabled: boolean,
  errorMessage: string,
) {
  const userId = userInfo?.userId;
  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const fetchCards = useCallback(async () => {
    if (!userId) {
      return;
    }
    setIsLoadingCards(true);
    try {
      const data = await getUserCardsAction(userId);
      const list = (data as any)?.data ?? data;
      setSavedCards(Array.isArray(list) ? list : []);
    } finally {
      setIsLoadingCards(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    setSelectedCard(null);
    fetchCards();
  }, [enabled, fetchCards]);

  const addCard = useCallback(async () => {
    if (!userId || isAddingCard) {
      return;
    }
    setIsAddingCard(true);
    try {
      const setupData = await setupSelfCardAction();
      const clientSecret =
        setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;
      if (!clientSecret) {
        Toast.show({ type: 'error', text2: errorMessage });
        return;
      }
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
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
      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({ type: 'error', text2: presentError.message });
        }
        return;
      }
      const { setupIntent } = await retrieveSetupIntent(clientSecret);
      if (setupIntent?.paymentMethodId) {
        const confirmResult = await confirmUserCardAction(userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({ type: 'error', text2: errorMessage });
          return;
        }
        await fetchCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  }, [userId, userInfo, isAddingCard, errorMessage, fetchCards]);

  return {
    savedCards,
    selectedCard,
    setSelectedCard,
    isLoadingCards,
    isAddingCard,
    addCard,
  };
}
