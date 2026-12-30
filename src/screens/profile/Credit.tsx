import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import { useStripe } from '@stripe/stripe-react-native';
import MyHeader from '../../components/MyHeader';
import Button from '../../components/Button';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import {
  addCreditAction,
  createCreditPaymentIntentAction,
  getCreditBalanceAction,
  getCreditHistoryAction,
} from '../../services/V1/actions';

const MIN_CHARGE = 0.5;
const DEFAULT_NOTE = 'Self top-up';

type CreditHistoryItem = {
  id?: number;
  type?: number;
  amount?: number | string;
  note?: string | null;
  createdAt?: string;
};

const parseAmount = (raw: string) => {
  const n = parseFloat(raw.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

const HistorySeparator = () => {
  const globalStyles = useGlobalStyles();
  return <View style={globalStyles.line} />;
};

const HistoryRow = React.memo(({ item }: { item: CreditHistoryItem }) => {
  const isCredit = item.type === 1;
  const date = item.createdAt ? moment(item.createdAt).format('MMM DD, YYYY') : '';
  return (
    <View style={styles.historyRow}>
      <View style={styles.historyLeft}>
        <Text style={styles.historyDate}>{date}</Text>
        {item.note ? <Text style={styles.historyNote}>{item.note}</Text> : null}
      </View>
      <Text
        style={[
          styles.historyAmount,
          { color: isCredit ? myColors.success30 : myColors.error40 },
        ]}>
        {isCredit ? '+' : '-'}${Math.abs(Number(item.amount ?? 0)).toFixed(2)}
      </Text>
    </View>
  );
});

const renderHistoryItem = ({ item }: { item: CreditHistoryItem }) => <HistoryRow item={item} />;
const keyExtractor = (item: CreditHistoryItem, i: number) => String(item?.id ?? i);

const Credit = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const globalStyles = useGlobalStyles();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);

  const [balance, setBalance] = useState(0);
  const [history, setHistory] = useState<CreditHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isCharging, setIsCharging] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [chargeError, setChargeError] = useState('');

  const pageRef = useRef(1);
  const loadedCountRef = useRef(0);
  const historyBusyRef = useRef(false);
  const requestIdRef = useRef(0);
  const chargingRef = useRef(false);

  const facilityId = clubInfo?.id!;
  const userId = userInfo?.userId!;
  const isPaymentConfigured = !!clubInfo?.stripeAccount?.stripeAccountId;
  const amountNum = useMemo(() => parseAmount(amount), [amount]);

  const fetchBalance = useCallback(async () => {
    setBalance(await getCreditBalanceAction(facilityId));
  }, [facilityId]);

  const fetchHistory = useCallback(
    async (reset = false) => {
      if (!reset && historyBusyRef.current) return;
      const requestId = ++requestIdRef.current;
      const nextPage = reset ? 1 : pageRef.current;
      historyBusyRef.current = true;
      setIsHistoryLoading(true);
      try {
        const { data, totalCount } = await getCreditHistoryAction(facilityId, nextPage);
        if (requestId !== requestIdRef.current) return;
        loadedCountRef.current = (reset ? 0 : loadedCountRef.current) + data.length;
        pageRef.current = nextPage + 1;
        setHistory(prev => (reset ? data : [...prev, ...data]));
        setHasMore(data.length > 0 && loadedCountRef.current < totalCount);
      } finally {
        if (requestId === requestIdRef.current) {
          historyBusyRef.current = false;
          setIsHistoryLoading(false);
        }
      }
    },
    [facilityId],
  );

  const refresh = useCallback(
    () => Promise.all([fetchBalance(), fetchHistory(true)]),
    [fetchBalance, fetchHistory],
  );

  useEffect(() => {
    setIsLoading(true);
    refresh().finally(() => setIsLoading(false));
  }, [refresh]);

  const openModal = useCallback(() => {
    setChargeError('');
    setShowModal(true);
  }, []);
  const closeModal = useCallback(() => setShowModal(false), []);

  const handleCharge = async () => {
    if (chargingRef.current) return;
    setChargeError('');
    if (!amountNum || amountNum < MIN_CHARGE) {
      setChargeError('Minimum charge is $0.50');
      return;
    }
    chargingRef.current = true;
    setIsCharging(true);
    let paid = false;
    try {
      const trimmedNote = note.trim() || DEFAULT_NOTE;
      const pi = await createCreditPaymentIntentAction(amountNum, facilityId, userId, trimmedNote);
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        paymentIntentClientSecret: pi.clientSecret,
        returnURL: 'courtmatch://payment',
        applePay: { merchantCountryCode: 'US' },
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        setChargeError(initError.message);
        return;
      }
      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        setChargeError(presentError.message);
        return;
      }
      paid = true;
      await addCreditAction({
        amount: amountNum,
        note: trimmedNote,
        paymentIntentId: pi.clientSecret.split('_secret_')[0],
        facilityId,
        userId,
      });
      Toast.show({ type: 'success', text2: t('credit_charged') });
      setShowModal(false);
      setAmount('');
      setNote('');
    } catch (err: any) {
      const raw = err?.response?.data?.message ?? err?.message ?? (typeof err === 'string' ? err : null);
      const msg = Array.isArray(raw) ? raw.join(', ') : raw;
      setChargeError(
        paid
          ? `Payment received but credit was not added${msg ? ` (${msg})` : ''}. Please contact the club.`
          : msg || 'Failed to charge credit',
      );
    } finally {
      chargingRef.current = false;
      setIsCharging(false);
      if (paid) await refresh();
    }
  };

  const onEndReached = useCallback(() => {
    if (hasMore) fetchHistory();
  }, [hasMore, fetchHistory]);

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('club_credit')} icon="back" />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={keyExtractor}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListHeaderComponent={
            <>
              {/* Balance card */}
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>{t('credit_balance')}</Text>
                <Text style={styles.balanceAmount}>${balance.toFixed(2)}</Text>
                <Button
                  title={t('charge_credit')}
                  onPress={openModal}
                  style={styles.chargeBtn}
                />
              </View>

              <Text style={styles.historyTitle}>{t('credit_history')}</Text>
            </>
          }
          ListFooterComponent={
            isHistoryLoading ? (
              <ActivityIndicator
                size="small"
                color={myColors.primary}
                style={{ marginVertical: normalize(12) }}
              />
            ) : null
          }
          ListEmptyComponent={
            !isHistoryLoading ? (
              <Text style={styles.emptyTxt}>No transactions yet.</Text>
            ) : null
          }
          renderItem={renderHistoryItem}
          ItemSeparatorComponent={HistorySeparator}
        />
      )}

      {/* Charge Credit Modal */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={closeModal}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + normalize(16) }]}>
            <Text style={styles.modalTitle}>{t('charge_credit')}</Text>

            <Text style={styles.inputLabel}>{t('credit_amount')}</Text>
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={myColors.neutral}
            />

            <Text style={styles.inputLabel}>{t('credit_note')}</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={t('credit_note')}
              placeholderTextColor={myColors.neutral}
            />

            {!!chargeError && (
              <Text style={styles.errorTxt}>{chargeError}</Text>
            )}

            <Button
              title={`Pay $${amountNum.toFixed(2)}`}
              isLoading={isCharging}
              onPress={handleCharge}
              disabled={amountNum < MIN_CHARGE || isCharging || !isPaymentConfigured}
              style={{ marginTop: normalize(16) }}
            />
            <TouchableOpacity
              onPress={closeModal}
              style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

export default Credit;

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(32),
  },
  balanceCard: {
    backgroundColor: myColors.primary99,
    borderRadius: normalize(12),
    padding: normalize(20),
    alignItems: 'center',
    marginTop: normalize(16),
    marginBottom: normalize(24),
  },
  balanceLabel: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral,
    marginBottom: normalize(8),
  },
  balanceAmount: {
    fontFamily: font[800],
    fontSize: normalize(36),
    color: myColors.primary,
    marginBottom: normalize(16),
  },
  chargeBtn: {
    width: '100%',
  },
  historyTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(12),
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(12),
  },
  historyLeft: {
    flex: 1,
    gap: normalize(2),
  },
  historyDate: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  historyNote: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  historyAmount: {
    fontFamily: font[700],
    fontSize: normalize(14),
  },
  emptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral,
    textAlign: 'center',
    marginTop: normalize(24),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#00000060',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    padding: normalize(24),
    gap: normalize(8),
  },
  modalTitle: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral30,
    marginBottom: normalize(8),
  },
  inputLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral,
    marginTop: normalize(8),
  },
  input: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: normalize(12),
    marginTop: normalize(4),
  },
  errorTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.error40,
    marginTop: normalize(4),
  },
  cancelTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
});
