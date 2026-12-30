import moment from 'moment';
import {useTranslation} from 'react-i18next';
import MyHeader from '../../components/MyHeader';
import DateField from '../../components/DateField';
import {normalize} from '../../utils/responsive';
import React, {useCallback, useMemo, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useAppSelector} from '../../redux/hooks';
import { myColors, lightTheme } from '../../constants/theme';
import {EmptyBillingSvg, ProgramCalendarSvg} from '../../assets/icons';
import BillingCard from '../../components/BillingCard';
import {getPaymentAction} from '../../services/V1/actions';
import {useGlobalStyles} from '../../constants/golobalStyle';
import {GetPaymentResType} from '../../services/V1/response';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import {FlatList,  StyleSheet, Text, View} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import font from '../../constants/font.style';

const renderBillingItem = ({item}: {item: GetPaymentResType['data'][number]}) => (
  <BillingCard item={item} />
);

const Billing = () => {
  const colors = lightTheme.colors;
  const {t} = useTranslation();
  const globalStyles = useGlobalStyles();

  const {clubInfo} = useAppSelector(state => state.clubReducer);

  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<GetPaymentResType['data']>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [filterDate, setFilterDate] = useState('');

  async function getData(txt?: string) {
    setIsLoading(true);
    try {
      const res = await getPaymentAction({facilityId: clubInfo?.id!});
      if (res?.data) {
        setData(res.data);
        const total = Number(res.config?.totalAmount ?? 0);
        setBalance(Number.isFinite(total) ? total : null);
      }
    } catch {
      // Logged inside getPaymentAction; keep the empty-state UI instead of
      // leaving the skeleton spinning forever.
    } finally {
      setIsLoading(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      getData();
    }, []),
  );

  const filteredData = useMemo(() => {
    if (!filterDate) return data;
    return data.filter(item =>
      moment(item.createdAt).isSame(moment(filterDate, 'YYYY-MM-DD'), 'day'),
    );
  }, [data, filterDate]);

  const separator = useMemo(() => <View style={globalStyles.line} />, [globalStyles]);

  const emptyComponent = useMemo(
    () => (
      <View style={globalStyles.emptyContainer}>
        <EmptyBillingSvg />
        <Text style={globalStyles.emptyTxt}>{t('billing_empty_text')}</Text>
      </View>
    ),
    [globalStyles, t],
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('billing')} icon="back" />

      <View style={{flex: 1, marginHorizontal: normalize(16)}}>
        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>Balance:</Text>
          <Text style={styles.balanceValue}>
            {balance === null ? '--' : `$${balance.toFixed(2)}`}
          </Text>
        </View>

        <DateField
          value={filterDate}
          onChange={setFilterDate}
          placeholder={t('date') || 'Date'}
          fieldStyle={styles.dateField}
          icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} />}
        />

        {isLoading ? (
          <SkeletonPlaceholder backgroundColor="#E1E9EE" highlightColor="#F2F8FC" borderRadius={4}>
            <>
              {Array.from({length: 7}).map((_, i) => (
                <View key={i} style={styles.skeletonCard}>
                  <View style={styles.skeletonRow}>
                    <SkeletonPlaceholder.Item height={normalize(14)} width={normalize(100)} borderRadius={6} />
                    <SkeletonPlaceholder.Item height={normalize(28)} width={normalize(70)} borderRadius={4} />
                  </View>
                  <View style={styles.skeletonRow}>
                    <SkeletonPlaceholder.Item height={normalize(14)} width={normalize(160)} borderRadius={6} />
                    <SkeletonPlaceholder.Item height={normalize(14)} width={normalize(50)} borderRadius={6} />
                  </View>
                  <SkeletonPlaceholder.Item height={normalize(14)} width={normalize(120)} borderRadius={6} />
                  <SkeletonPlaceholder.Item height={1} width="100%" borderRadius={0} style={{marginTop: normalize(9)}} />
                </View>
              ))}
            </>
          </SkeletonPlaceholder>
        ) : (
        <FlatList
          data={filteredData}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={separator}
          style={{flex: 1}}
          contentContainerStyle={{backgroundColor: colors.background}}
          renderItem={renderBillingItem}
          ListEmptyComponent={emptyComponent}
        />
        )}
      </View>
    </SafeAreaView>
  );
};

export default Billing;

const styles = StyleSheet.create({
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    marginTop: normalize(12),
  },
  balanceLabel: {
    fontFamily: font[400],
    fontSize: normalize(16),
    color: myColors.neutral60,
  },
  balanceValue: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral30,
  },
  dateField: {
    marginTop: normalize(12),
    marginBottom: normalize(4),
  },
  skeletonCard: {
    paddingVertical: normalize(9),
    gap: normalize(8),
  },
  skeletonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
