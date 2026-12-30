import moment from 'moment';
import Input from './TextInput';
import componentStyles from './style';
import React, {useCallback, useEffect, useState} from 'react';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {useTranslation} from 'react-i18next';
import {normalize} from '../utils/responsive';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useGlobalStyles, useLanguageStyles} from '../constants/golobalStyle';
import {useAppSelector} from '../redux/hooks';
import {TaxQuote} from '../services/V1/actions';
import {ToastInfoSvg} from '../assets/icons';

export interface CheckOutBreakdown {
  court: number;
  instructor: number;
  rentals: number;
  courtDiscount: number;
  rentalDiscount: number;
}

const TAX_LINE_LABEL_KEYS: Record<string, string> = {
  court_reservation: 'court_tax',
  lessons: 'instructor_tax',
  rentals: 'rental_tax',
  add_ons: 'add_on_tax',
};

const DISCOUNT_EPSILON = 0.004;

const money = (n: number) => `$${Number(n).toFixed(2)}`;

const AmountRow = React.memo(
  ({label, value}: {label: string; value: string}) => {
    const globalStyles = useGlobalStyles();
    return (
      <View style={globalStyles.rowBetween}>
        <Text style={componentStyles.text14reg40}>{label}:</Text>
        <Text style={componentStyles.text14reg40}>{value}</Text>
      </View>
    );
  },
);

const InfoAmountRow = React.memo(
  ({
    label,
    value,
    onPress,
  }: {
    label: string;
    value: string;
    onPress: () => void;
  }) => {
    const globalStyles = useGlobalStyles();
    return (
      <View style={globalStyles.rowBetween}>
        <Text style={componentStyles.text14reg40}>{label}:</Text>
        <View style={styles.valueWithInfo}>
          <Text style={componentStyles.text14reg40}>{value}</Text>
          <Pressable
            hitSlop={normalize(8)}
            onPress={onPress}
            style={styles.infoBtn}>
            <ToastInfoSvg width={normalize(22)} height={normalize(22)} />
          </Pressable>
        </View>
      </View>
    );
  },
);

const PanelItem = React.memo(
  ({label, value}: {label: string; value: string}) => (
    <View style={styles.panelItem}>
      <Text style={styles.panelLabel}>{label}</Text>
      <Text style={styles.panelValue}>{value}</Text>
    </View>
  ),
);

interface Props {
  isCourt: boolean;
  subTotal: number;
  guestTotal: number;
  rentalTotal: number;
  rentalsCount?: number;
  coachPricePerHour?: number;
  coachPlayerCount?: number;
  discount?: number;
  subtotalQuantity?: string;
  subtotalDuration?: string;
  showTax?: boolean;
  taxAmount?: number;
  taxIncluded?: boolean;
  breakdown?: CheckOutBreakdown;
  taxQuote?: TaxQuote | null;
  creditApplied?: number;
}

const CheckOut = React.memo(({
  isCourt,
  subTotal,
  guestTotal,
  rentalTotal,
  rentalsCount = 0,
  coachPricePerHour = 0,
  coachPlayerCount = 0,
  discount,
  subtotalQuantity,
  subtotalDuration,
  showTax = true,
  taxAmount = 0,
  taxIncluded = false,
  breakdown,
  taxQuote,
  creditApplied = 0,
}: Props) => {
  const {t} = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const [openInfo, setOpenInfo] = useState<'discount' | 'tax' | null>(null);
  const toggleDiscountInfo = useCallback(
    () => setOpenInfo(prev => (prev === 'discount' ? null : 'discount')),
    [],
  );
  const toggleTaxInfo = useCallback(
    () => setOpenInfo(prev => (prev === 'tax' ? null : 'tax')),
    [],
  );
  const addedTax = taxIncluded ? 0 : Number(taxAmount) || 0;
  const grandTotal = Number(
    (
      subTotal +
      guestTotal +
      rentalTotal -
      (discount ?? 0) +
      addedTax
    ).toFixed(2),
  );

  if (breakdown) {
    const totalDiscount = breakdown.courtDiscount + breakdown.rentalDiscount;
    const taxLineItems = (taxQuote?.lines ?? []).filter(l => l.taxAmount > 0);
    const taxDetailItems = taxQuote?.details ?? [];
    return (
      <View style={{marginTop: normalize(16)}}>
        <AmountRow label={t('court')} value={money(breakdown.court)} />
        {breakdown.instructor > 0 && (
          <AmountRow
            label={t('instructor')}
            value={money(breakdown.instructor)}
          />
        )}
        {guestTotal > 0 && (
          <AmountRow label={t('guests')} value={money(guestTotal)} />
        )}
        {rentalTotal > 0 && (
          <AmountRow label={t('rentals')} value={money(breakdown.rentals)} />
        )}
        {totalDiscount > DISCOUNT_EPSILON && (
          <>
            <InfoAmountRow
              label={t('total_discount')}
              value={`-${money(totalDiscount)}`}
              onPress={toggleDiscountInfo}
            />
            {openInfo === 'discount' && (
              <View style={styles.infoPanel}>
                {breakdown.courtDiscount > DISCOUNT_EPSILON && (
                  <PanelItem
                    label={t('court_discount')}
                    value={`-${money(breakdown.courtDiscount)}`}
                  />
                )}
                {breakdown.rentalDiscount > DISCOUNT_EPSILON && (
                  <PanelItem
                    label={t('rental_discount')}
                    value={`-${money(breakdown.rentalDiscount)}`}
                  />
                )}
              </View>
            )}
          </>
        )}
        {addedTax > 0 && (
          <>
            <InfoAmountRow
              label={t('total_tax')}
              value={money(addedTax)}
              onPress={toggleTaxInfo}
            />
            {openInfo === 'tax' && (
              <View style={styles.infoPanel}>
                {taxLineItems.length > 0
                  ? taxLineItems.map(l => (
                      <PanelItem
                        key={l.category}
                        label={t('tax_on_amount', {
                          label: t(TAX_LINE_LABEL_KEYS[l.category] ?? 'tax'),
                          amount: money(l.taxableAmount),
                        })}
                        value={money(l.taxAmount)}
                      />
                    ))
                  : taxDetailItems.map(d => (
                      <PanelItem
                        key={d.rateId}
                        label={t('tax_on_amount', {
                          label: `${d.name} (${d.ratePercent}%)`,
                          amount: money(d.taxableAmount),
                        })}
                        value={money(d.taxAmount)}
                      />
                    ))}
              </View>
            )}
          </>
        )}
        <View style={globalStyles.rowBetween}>
          <Text style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
            {t('total')}:
          </Text>
          <Text style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
            {money(grandTotal)}
          </Text>
        </View>
        {taxIncluded && taxAmount > 0 && (
          <Text style={styles.taxIncludedNote}>{t('tax_included')}</Text>
        )}
        {creditApplied > 0 && grandTotal > 0 && (
          <>
            <AmountRow
              label={t('club_credit_applied')}
              value={`-${money(creditApplied)}`}
            />
            <View style={globalStyles.rowBetween}>
              <Text
                style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
                {t('amount_due_online')}:
              </Text>
              <Text
                style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
                {money(Math.max(grandTotal - creditApplied, 0))}
              </Text>
            </View>
          </>
        )}
        {grandTotal > 0 && grandTotal < 0.5 && (
          <Text
            style={[
              componentStyles.text14reg40,
              {fontFamily: font[800], color: myColors.error},
            ]}>
            Minimum payment is $0.50
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={{marginTop: normalize(16)}}>
      <View style={globalStyles.rowBetween}>
        <Text style={componentStyles.text14reg40}>
          {t('subtotal')}
          {subtotalQuantity && subtotalDuration ? (
            <>
              {' ('}
              <Text style={{fontFamily: font[800]}}>{subtotalQuantity}</Text>
              {` ${t('for')} `}
              <Text style={{fontFamily: font[800]}}>{subtotalDuration}</Text>
              {')'}
            </>
          ) : null}
          :
        </Text>
        <Text style={componentStyles.text14reg40}>
          ${Number(subTotal).toFixed(2) ?? 0}
        </Text>
      </View>

      {(discount ?? 0) > DISCOUNT_EPSILON && (
        <AmountRow
          label={t('membership_discount')}
          value={`-${money(discount ?? 0)}`}
        />
      )}

      {showTax && addedTax > 0 && (
        <AmountRow label={t('tax')} value={money(addedTax)} />
      )}

      {isCourt && (
        <>
          <View style={globalStyles.rowBetween}>
            <Text style={componentStyles.text14reg40}>
              {t('rentals')}
              {rentalsCount > 0 ? ` (${rentalsCount})` : ''}:
            </Text>
            <Text style={componentStyles.text14reg40}>
              ${Number(rentalTotal).toFixed(2)}
            </Text>
          </View>
          <View style={globalStyles.rowBetween}>
            <Text style={componentStyles.text14reg40}>{t('guests')}:</Text>
            <Text style={componentStyles.text14reg40}>
              ${Number(guestTotal).toFixed(2)}
            </Text>
          </View>
          {coachPricePerHour > 0 && (
            <Text
              style={[
                componentStyles.text14reg40,
                {fontSize: normalize(12), color: myColors.neutral60},
              ]}>
              Lesson rate: ${coachPricePerHour}/hr per player (
              {coachPlayerCount} player{coachPlayerCount !== 1 ? 's' : ''})
            </Text>
          )}
        </>
      )}

      <View style={globalStyles.rowBetween}>
        <Text style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
          {t('total')}:
        </Text>
        <Text style={[componentStyles.text14reg40, {fontFamily: font[800]}]}>
          ${grandTotal.toFixed(2)}
        </Text>
      </View>
      {showTax && taxIncluded && taxAmount > 0 && (
        <Text style={styles.taxIncludedNote}>{t('tax_included')}</Text>
      )}
      {grandTotal > 0 && grandTotal < 0.5 && (
          <Text
            style={[
              componentStyles.text14reg40,
              {fontFamily: font[800], color: myColors.error},
            ]}>
            Minimum payment is $0.50
          </Text>
        )}

      {/* <View
        style={[styles.tabContainer, {flexDirection: langStyle.flexDirection}]}>
        <Pressable
          onPress={() => setIsCard(true)}
          style={[
            styles.tab,
            {backgroundColor: isCard ? myColors.primary : myColors.primary99},
          ]}>
          <Text
            style={[
              styles.tabTxt,
              {
                color: isCard ? myColors.white : myColors.primary30,
              },
            ]}>
            {t('pay_with_card')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setIsCard(false)}
          style={[
            styles.tab,
            {backgroundColor: !isCard ? myColors.primary : myColors.primary99},
          ]}>
          <Text
            style={[
              styles.tabTxt,
              {
                color: !isCard ? myColors.white : myColors.primary30,
              },
            ]}>
            {t('subscription')}
          </Text>
        </Pressable>
      </View> */}

      {/*  <Input
        maxLength={256}
        value={nameOnCourt}
        onChangeText={setNameOnCourt}
        placeholder={t('name_on_court')}
      />

      <Input
        maxLength={16}
        value={cardNumber}
        keyboardType="numeric"
        onChangeText={setCardNumber}
        placeholder={t('card_number')}
        containerStyle={{marginTop: normalize(11)}}
      /> */}

      {/* <View
        style={[
          styles.inputCon,
          {
            flexDirection: langStyle.flexDirection,
          },
        ]}>
        <Input
          value={cvv}
          maxLength={4}
          onChangeText={setCvv}
          keyboardType="numeric"
          placeholder={t('CVV')}
          containerStyle={{marginTop: normalize(11), flex: 1}}
        />

        <Input
          maxLength={5}
          value={cardDate}
          keyboardType="numeric"
          placeholder={'MM YY'}
          onChangeText={setCardDateHandler}
          containerStyle={{marginTop: normalize(11), flex: 1}}
        />
      </View> */}
    </View>
  );
});

export default CheckOut;

const styles = StyleSheet.create({
  valueWithInfo: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: normalize(8),
  },
  infoBtn: {
    width: normalize(28),
    height: normalize(28),
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoPanel: {
    gap: normalize(10),
    padding: normalize(12),
    marginVertical: normalize(6),
    borderRadius: normalize(8),
    borderWidth: normalize(1),
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
  },
  panelItem: {
    gap: normalize(2),
  },
  panelLabel: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  panelValue: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  taxIncludedNote: {
    fontFamily: font[500],
    fontSize: normalize(12),
    textAlign: 'right',
    color: myColors.neutral60,
  },
  tabContainer: {
    gap: normalize(8),
    padding: normalize(8),
    borderRadius: normalize(4),
    marginVertical: normalize(24),
    justifyContent: 'space-between',
    backgroundColor: myColors.primary99,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    paddingVertical: normalize(4),
    paddingHorizontal: normalize(16),
  },
  tabTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  inputCon: {
    gap: normalize(16),
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
