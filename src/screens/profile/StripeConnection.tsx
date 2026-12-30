import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Alert, Linking, TouchableOpacity, View } from 'react-native';
import { lightTheme } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import Button from '../../components/Button';
import Input from '../../components/TextInput';
import Spinner from '../../components/Spinner';
import { useAppSelector } from '../../redux/hooks';
import { ScreenProp } from '../../navigation/types';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { normalize } from '../../utils/responsive';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text } from 'react-native';
import Toast from 'react-native-toast-message';
import {
  getPayoutAccount,
  createConnectAccount,
  createAccountLinkForCurrentUser,
  deletePayoutAccount,
} from '../../services/V1/payout';

const STRIPE_RETURN_URL = 'https://courtmatch.ai/stripe-return';
const STRIPE_REFRESH_URL = 'https://courtmatch.ai/stripe-return?refresh=1';

type ConnectType = 'express' | 'standard' | 'custom';
type BusinessType = 'individual' | 'company';
type Country = 'US' | 'CA' | 'GB';

const COUNTRIES: { key: Country; label: string }[] = [
  { key: 'US', label: 'United States' },
  { key: 'CA', label: 'Canada' },
  { key: 'GB', label: 'United Kingdom' },
];
const CONNECT_TYPES: { key: ConnectType; label: string }[] = [
  { key: 'express', label: 'Express' },
  { key: 'standard', label: 'Standard' },
  { key: 'custom', label: 'Custom' },
];

function StripeConnection() {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { userClubs, userInfo } = useAppSelector(s => s.userReducer);
  const { clubInfo } = useAppSelector(s => s.clubReducer);

  const currentClubUser = userClubs?.find(x => x.facilityId === clubInfo?.id);
  const isAdminRole4 = currentClubUser?.admin === 1 && currentClubUser?.roleId === 4;

  const [account, setAccount] = useState<any>(null);
  const [accountError, setAccountError] = useState(false);
  const [loading, setLoading] = useState(true);

  // Connect form
  const [connectEmail, setConnectEmail] = useState(userInfo?.email ?? '');
  const [connectPhone, setConnectPhone] = useState('');
  const [connectCountry, setConnectCountry] = useState<Country>('US');
  const [connectType, setConnectType] = useState<ConnectType>('express');
  const [connectBusinessType, setConnectBusinessType] = useState<BusinessType>('individual');
  const [connectCompanyName, setConnectCompanyName] = useState('');
  const [connecting, setConnecting] = useState(false);

  // Connected state
  const [accountEmailEdit, setAccountEmailEdit] = useState('');
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [recreateLoading, setRecreateLoading] = useState(false);

  const fetchAccount = async () => {
    if (!clubInfo?.id) return;
    setLoading(true);
    setAccountError(false);
    try {
      const res = await getPayoutAccount({ id: clubInfo.id, type: 'facility' });
      setAccount(res?.data ?? null);
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status === 404) {
        setAccount(null);
      } else {
        setAccountError(true);
        setAccount(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAccount(); }, [clubInfo?.id]);

  useFocusEffect(
    useCallback(() => {
      if (clubInfo?.id && isAdminRole4) fetchAccount();
    }, [clubInfo?.id, isAdminRole4]),
  );

  useEffect(() => {
    if (userInfo?.email) setConnectEmail(userInfo.email);
  }, [userInfo?.email]);

  useEffect(() => {
    if (!isAdminRole4 && clubInfo?.id) {
      Toast.show({ type: 'error', text1: t('access_denied') || 'Access denied' });
      navigation.goBack();
    }
  }, [isAdminRole4, clubInfo?.id]);

  const hasAccount = !accountError && account != null;
  const accountPending =
    hasAccount &&
    (account?.status === 'pending' ||
      (account?.chargesEnabled === false && account?.payoutsEnabled === false));

  const openURL = async (url: string) => {
    const supported = await Linking.canOpenURL(url);
    if (supported) await Linking.openURL(url);
    else Toast.show({ type: 'error', text1: 'Cannot open link' });
  };

  const handleConnect = async () => {
    if (!clubInfo?.id || !connectEmail.trim()) return;
    setConnecting(true);
    try {
      const res = await createConnectAccount({
        id: String(clubInfo.id),
        facilityId: String(clubInfo.id),
        type: connectType,
        country: connectCountry,
        email: connectEmail.trim(),
        businessType: connectBusinessType,
        companyName: connectBusinessType === 'company' ? connectCompanyName.trim() || undefined : undefined,
        phone: connectPhone.trim() || undefined,
        returnUrl: STRIPE_RETURN_URL,
        refreshUrl: STRIPE_REFRESH_URL,
      });
      const data = res?.data as any;
      if (data?.accountLink) {
        await openURL(data.accountLink);
      } else {
        Toast.show({ type: 'success', text1: 'Account created. Complete onboarding below.' });
        fetchAccount();
      }
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.message || 'Failed to connect account' });
    } finally {
      setConnecting(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    if (!clubInfo?.id) return;
    setOnboardingLoading(true);
    try {
      const res = await createAccountLinkForCurrentUser({
        id: clubInfo.id,
        type: 'facility',
        linkType: 'account_onboarding',
        returnUrl: STRIPE_RETURN_URL,
        refreshUrl: STRIPE_REFRESH_URL,
      });
      const url = (res?.data as string) || (res as any)?.url;
      if (url) await openURL(url);
      else Toast.show({ type: 'error', text1: 'No onboarding link received' });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.message || 'Failed to get link' });
    } finally {
      setOnboardingLoading(false);
    }
  };

  const handleEditAccount = async () => {
    if (!clubInfo?.id) return;
    setEditLoading(true);
    try {
      const res = await createAccountLinkForCurrentUser({
        id: clubInfo.id,
        type: 'facility',
        linkType: 'account_update',
        returnUrl: STRIPE_RETURN_URL,
        refreshUrl: STRIPE_REFRESH_URL,
      });
      const url = (res?.data as string) || (res as any)?.url;
      if (url) await openURL(url);
      else Toast.show({ type: 'error', text1: 'No edit link received' });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.message || 'Failed to get edit link' });
    } finally {
      setEditLoading(false);
    }
  };

  const handleRecreateAccount = () => {
    if (!accountEmailEdit.trim() || !clubInfo?.id) return;
    Alert.alert(
      'Recreate Stripe account',
      `Recreate your payout account with the new email "${accountEmailEdit.trim()}"? Your current account will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, remove and recreate',
          style: 'destructive',
          onPress: async () => {
            setRecreateLoading(true);
            try {
              await deletePayoutAccount({ id: String(clubInfo.id), type: 'facility' });
              const res = await createConnectAccount({
                id: String(clubInfo.id),
                facilityId: String(clubInfo.id),
                type: account?.type || 'express',
                country: account?.country || 'US',
                email: accountEmailEdit.trim(),
                businessType: account?.businessType || 'individual',
                companyName: account?.companyName,
                returnUrl: STRIPE_RETURN_URL,
                refreshUrl: STRIPE_REFRESH_URL,
              });
              setAccountEmailEdit('');
              const data = res?.data as any;
              if (data?.accountLink) {
                await openURL(data.accountLink);
              } else {
                Toast.show({ type: 'success', text1: 'Account removed. Complete connecting your new account below.' });
                fetchAccount();
              }
            } catch (err: any) {
              Toast.show({ type: 'error', text1: err?.message || 'Failed to recreate account' });
            } finally {
              setRecreateLoading(false);
            }
          },
        },
      ],
    );
  };

  const smartActionLoading = accountEmailEdit.trim() ? recreateLoading : accountPending ? onboardingLoading : editLoading;
  const smartActionLabel = accountEmailEdit.trim() ? 'Save New Email' : accountPending ? 'Complete Onboarding' : 'Stripe Account Setting';
  const handleSmartAction = () => {
    if (accountEmailEdit.trim()) handleRecreateAccount();
    else if (accountPending) handleCompleteOnboarding();
    else handleEditAccount();
  };

  if (!isAdminRole4) return null;

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('stripe_connection') || 'Stripe Connection'} icon="back" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.centered}><Spinner color={myColors.primary} /></View>
        ) : accountError ? (
          <View style={styles.section}>
            <Text style={[styles.desc, { color: colors.text }]}>
              Failed to load Stripe account. Please try again.
            </Text>
            <Button title="Retry" onPress={fetchAccount} style={styles.btn} />
          </View>
        ) : !hasAccount ? (
          /* ── Connect form ── */
          <View style={styles.section}>
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Stripe Connection</Text>
              <View style={[styles.badge, styles.badgeRed]}>
                <View style={[styles.dot, { backgroundColor: '#C0392B' }]} />
                <Text style={[styles.badgeText, { color: '#C0392B' }]}>Not connected</Text>
              </View>
            </View>

            <Text style={[styles.desc, { color: colors.text }]}>
              Connect a Stripe account to receive payouts from your facility revenue.
            </Text>

            <Input value={connectEmail} onChangeText={setConnectEmail}
              placeholder="Email" keyboardType="email-address" autoCapitalize="none"
              containerStyle={styles.input} />

            <Input value={connectPhone} onChangeText={setConnectPhone}
              placeholder="Phone (Optional)" keyboardType="phone-pad"
              containerStyle={styles.input} />

            <Text style={[styles.label, { color: colors.text }]}>Country</Text>
            <View style={styles.pillRow}>
              {COUNTRIES.map(({ key, label }) => (
                <TouchableOpacity key={key}
                  style={[styles.pill, connectCountry === key && styles.pillActive]}
                  onPress={() => setConnectCountry(key)}>
                  <Text style={[styles.pillText, connectCountry === key && styles.pillTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Type</Text>
            <View style={styles.pillRow}>
              {CONNECT_TYPES.map(({ key, label }) => (
                <TouchableOpacity key={key}
                  style={[styles.pill, connectType === key && styles.pillActive]}
                  onPress={() => setConnectType(key)}>
                  <Text style={[styles.pillText, connectType === key && styles.pillTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Business</Text>
            <View style={styles.pillRow}>
              {(['individual', 'company'] as BusinessType[]).map(key => (
                <TouchableOpacity key={key}
                  style={[styles.pill, connectBusinessType === key && styles.pillActive]}
                  onPress={() => setConnectBusinessType(key)}>
                  <Text style={[styles.pillText, connectBusinessType === key && styles.pillTextActive]}>
                    {key.charAt(0).toUpperCase() + key.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {connectBusinessType === 'company' && (
              <Input value={connectCompanyName} onChangeText={setConnectCompanyName}
                placeholder="Company Name" containerStyle={styles.input} />
            )}

            <Button title="Connect Stripe Account" onPress={handleConnect}
              isLoading={connecting} disabled={!connectEmail.trim()} style={styles.btn} />
          </View>
        ) : (
          /* ── Connected state ── */
          <View style={styles.section}>
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Stripe Connection</Text>
              <View style={[styles.badge,
                account?.chargesEnabled && account?.payoutsEnabled ? styles.badgeGreen : styles.badgeYellow]}>
                <View style={[styles.dot, {
                  backgroundColor: account?.chargesEnabled && account?.payoutsEnabled ? '#166534' : '#854D0E',
                }]} />
                <Text style={[styles.badgeText, {
                  color: account?.chargesEnabled && account?.payoutsEnabled ? '#166534' : '#854D0E',
                }]}>
                  {account?.chargesEnabled && account?.payoutsEnabled ? 'Connected' : 'Pending verification'}
                </Text>
              </View>
            </View>

            {(account?.stripeAccountId || account?.id) ? (
              <Text style={[styles.small, { color: colors.text }]}>
                Stripe Account ID:{' '}
                <Text style={{ fontFamily: font[600] }}>{account.stripeAccountId || account.id}</Text>
              </Text>
            ) : null}

            <Text style={[styles.desc, { color: colors.text }]}>
              Connect a Stripe account to receive payouts from your facility revenue.
            </Text>

            <Input
              value={accountEmailEdit}
              onChangeText={setAccountEmailEdit}
              placeholder={account?.email || 'Email'}
              keyboardType="email-address"
              autoCapitalize="none"
              containerStyle={styles.input}
            />

            <Button
              title={smartActionLabel}
              onPress={handleSmartAction}
              isLoading={smartActionLoading}
              disabled={smartActionLoading}
              style={styles.btn}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: normalize(16), paddingBottom: normalize(32) },
  centered: { paddingVertical: normalize(48), alignItems: 'center' },
  section: { gap: normalize(12) },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: normalize(8),
  },
  sectionTitle: { fontFamily: font[700], fontSize: normalize(16) },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(5),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(4),
    borderRadius: normalize(6),
  },
  badgeRed: { backgroundColor: '#FEE2E2' },
  badgeGreen: { backgroundColor: '#DCFCE7' },
  badgeYellow: { backgroundColor: '#FEF9C3' },
  dot: { width: normalize(8), height: normalize(8), borderRadius: normalize(4) },
  badgeText: { fontFamily: font[600], fontSize: normalize(11) },
  desc: { fontFamily: font[400], fontSize: normalize(14), lineHeight: normalize(20) },
  label: { fontFamily: font[500], fontSize: normalize(13), marginTop: normalize(4) },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: normalize(8) },
  pill: {
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(7),
    borderRadius: normalize(20),
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
  },
  pillActive: { borderColor: myColors.primary, backgroundColor: myColors.primary },
  pillText: { fontFamily: font[500], fontSize: normalize(13), color: '#374151' },
  pillTextActive: { color: '#fff' },
  input: { marginBottom: normalize(4) },
  btn: { marginTop: normalize(4) },
  small: { fontFamily: font[400], fontSize: normalize(12) },
});

export default StripeConnection;
