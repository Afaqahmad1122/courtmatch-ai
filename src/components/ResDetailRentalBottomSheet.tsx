import React from 'react';
import moment from 'moment';
import ImageWrapper from './ImageWrapper';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { lightTheme } from '../constants/theme';
import { SetDetailParams } from './BookingCalendar';
import { useLanguageStyles } from '../constants/golobalStyle';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BillSvg, CloseSvg, CourtSvg, ProgramCalendarSvg } from '../assets/icons';
import { RentalsType } from '../constants/data';

interface Props {
  timeFormat: 12 | 24;
  onClose: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  item: SetDetailParams;
  // Whether the current user may cancel this booking (own booking, or staff
  // with reservation-management permission) - computed by the caller since
  // this component renders inside react-native-actions-sheet's SheetProvider,
  // which sits OUTSIDE the Redux <Provider> in App.tsx, so useAppSelector /
  // useFacilityPermission cannot be called from here.
  canManage: boolean;
}

const ResDetailRentalBottomSheet: React.FC<Props> = ({
  item,
  onClose,
  onCancel,
  onConfirm,
  timeFormat,
  canManage,
}) => {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();

  function formatTimestamp(startTime: number, endTime: number) {
    const sTime = moment(startTime).format(
      timeFormat === 12 ? 'MMM DD, hh:mm A' : 'MMM DD, HH:mm',
    );
    const eTime = moment(endTime).format(
      timeFormat === 12 ? 'MMM DD, hh:mm A' : 'MMM DD, HH:mm',
    );
    return `${sTime} - ${eTime}`;
  }

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>{t('rental_detail')}</Text>

        <View style={{ flex: 1 }} />

        <Pressable onPress={onClose} style={{ flex: 1, alignItems: 'flex-end' }}>
          <CloseSvg />
        </Pressable>
      </View>

      <View
        style={[
          styles.dateContainer,
          { backgroundColor: item?.colors?.bgColor ?? myColors.loghtBlue },
        ]}>
        <ProgramCalendarSvg color={myColors.middleBlue} />
        <Text style={[styles.dateTxt, { color: item.colors.textColor }]}>
          {formatTimestamp(item.item?.startTime, item.item?.endTime)}
        </Text>
      </View>

      <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
        {RentalsType[item?.item.resource.typeId - 1].icon}
        <Text style={styles.baseRowTxt}>{item.item?.resource?.name}</Text>
      </View>

      {item.item.payments?.[0]?.amount >= 0 ? (
        <View style={[styles.row, { flexDirection: langStyle.flexDirection }]}>
          <BillSvg color={myColors.middleBlue} />
          <Text style={styles.baseRowTxt}>
            {'$'}
            {item.item.payments?.[0]?.amount}
          </Text>
        </View>
      ) : null}

      {/* <View style={{marginVertical: normalize(8)}}>
        {item.item?.users?.length > 0 ? (
          <ImageWrapper userItems={item.item.users} isMore={true} />
        ) : null}
      </View> */}
      {item.item.endTime > moment().format('YYYY-MM-DD HH:mm:ss') ? (
        <View
          style={{
            alignItems: 'center',
            marginVertical: normalize(16),
            justifyContent: 'space-between',
            flexDirection: langStyle.flexDirection,
            gap: normalize(16),
          }}>
          {item.item.status == 1 && canManage ? (
            <Pressable onPress={onConfirm} style={styles.editContainer}>
              <Text style={styles.editTxt}>{t('edit_rental')}</Text>
            </Pressable>
          ) : null}
          {item.item.status == 1 && canManage ? (
            <Pressable onPress={onCancel} style={styles.cancelContainer}>
              <Text style={styles.cancelTxt}>{t('cancel_rental')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={{ height: 40 }} />
    </View>
  );
};

export default ResDetailRentalBottomSheet;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  body: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: normalize(20),
  },
  title: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral70,
  },
  dateContainer: {
    gap: normalize(8),
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(48),
    padding: normalize(12),
    marginTop: normalize(8),
    borderRadius: normalize(4),
    marginBottom: normalize(16),
  },
  dateTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.darkBlue,
    lineHeight: normalize(16),
  },
  baseRowTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral60,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    height: normalize(32),
    marginBottom: normalize(8),
    justifyContent: 'flex-start',
  },
  cancelContainer: {
    flex: 1,
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    borderWidth: normalize(1),
    borderRadius: normalize(4),
    borderColor: myColors.error,
  },
  editContainer: {
    flex: 1,
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    borderWidth: normalize(1),
    borderRadius: normalize(4),
    borderColor: myColors.primary,
  },
  cancelTxt: {
    fontFamily: font[700],
    color: myColors.error,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  editTxt: {
    fontFamily: font[700],
    color: myColors.primary,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
});
