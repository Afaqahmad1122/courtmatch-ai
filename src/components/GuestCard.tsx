import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EditSvg, TickSvg, TimerWarningSvg, TrashSvg } from '../assets/icons';
import font from '../constants/font.style';
import { genders } from '../constants/data';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { GuestType, getGuestAvatarPalette, getGuestInitials } from '../screens/checkins/guestUtils';

const GuestCard = ({
  item,
  onEdit,
  onDelete,
  onSendSms,
  isSendingSms,
  onSendEmail,
  isSendingEmail,
  onShowQr,
  onSign,
}: {
  item: GuestType;
  onEdit: () => void;
  onDelete: () => void;
  onSendSms: () => void;
  isSendingSms?: boolean;
  onSendEmail: () => void;
  isSendingEmail?: boolean;
  onShowQr: () => void;
  onSign: () => void;
}) => {
  const palette = getGuestAvatarPalette(item.firstName);
  const genderCode = genders.find(g => g.value === item.gender)?.code;

  return (
    <View style={styles.guestCard}>
      <View style={styles.guestCardRow}>
        <View style={[styles.guestCardAvatar, { backgroundColor: palette.bg }]}>
          <Text style={[styles.guestCardAvatarTxt, { color: palette.text }]}>
            {getGuestInitials(item.firstName, item.lastName)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.guestCardNameRow}>
            <Text style={styles.guestCardName}>
              {item.firstName} {item.lastName}
            </Text>
            {genderCode ? (
              <View style={styles.guestCardGenderBadge}>
                <Text style={styles.guestCardGenderTxt}>{genderCode}</Text>
              </View>
            ) : null}
          </View>
          {item.email ? <Text style={styles.guestCardDetail}>{item.email}</Text> : null}
          {item.phone ? <Text style={styles.guestCardDetail}>{item.phone}</Text> : null}
        </View>
      </View>

      <View style={styles.guestCardIcons}>
        <TouchableOpacity onPress={onDelete} style={styles.guestCardIconBtn}>
          <TrashSvg />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onEdit}
          style={[styles.guestCardIconBtn, { backgroundColor: myColors.primary99 }]}>
          <EditSvg width={normalize(16)} height={normalize(16)} />
        </TouchableOpacity>
      </View>

      {item.waiverSigned ? (
        <View style={styles.guestCardBannerSuccess}>
          <TickSvg color={myColors.darkGreen} />
          <Text style={styles.guestCardBannerSuccessTxt}>
            {item.firstName} has signed the waiver.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.guestCardBannerWarning}>
            <TimerWarningSvg width={normalize(14)} height={normalize(14)} />
            <Text style={styles.guestCardBannerWarningTxt}>
              New Guest - {item.firstName} will receive a link to sign the waiver on
              their phone.
            </Text>
          </View>
          <View style={styles.guestCardActions}>
            <TouchableOpacity
              onPress={onSendSms}
              disabled={isSendingSms || !item.phone}
              style={[
                styles.guestCardActionBtn,
                (isSendingSms || !item.phone) && styles.guestCardActionBtnDisabled,
              ]}>
              {isSendingSms ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text
                  style={[
                    styles.guestCardActionTxt,
                    !item.phone && styles.guestCardActionTxtDisabled,
                  ]}>
                  Send Via SMS
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSendEmail}
              disabled={isSendingEmail}
              style={[
                styles.guestCardActionBtn,
                isSendingEmail && styles.guestCardActionBtnDisabled,
              ]}>
              {isSendingEmail ? (
                <ActivityIndicator size="small" color={myColors.primary} />
              ) : (
                <Text style={styles.guestCardActionTxt}>Send Via Email</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.guestCardActions}>
            <TouchableOpacity onPress={onShowQr} style={styles.guestCardActionBtn}>
              <Text style={styles.guestCardActionTxt}>Show QR Code</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onSign} style={styles.guestCardActionBtn}>
              <Text style={styles.guestCardActionTxt}>Sign Here</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

export default GuestCard;

const styles = StyleSheet.create({
  guestCard: {
    width: '100%',
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    padding: normalize(12),
    paddingTop: normalize(16),
    gap: normalize(8),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  guestCardRow: {
    flexDirection: 'row',
    gap: normalize(6),
    alignItems: 'flex-start',
  },
  guestCardAvatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCardAvatarTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
  },
  guestCardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(4),
  },
  guestCardName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  guestCardGenderBadge: {
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
  },
  guestCardGenderTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  guestCardDetail: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  guestCardIcons: {
    position: 'absolute',
    top: normalize(12),
    right: normalize(12),
    flexDirection: 'row',
    gap: normalize(8),
  },
  guestCardIconBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCardBannerSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: myColors.lightGreen,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
  },
  guestCardBannerSuccessTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.darkGreen,
  },
  guestCardBannerWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(6),
    backgroundColor: myColors.toastWarningBg,
    borderRadius: normalize(4),
    paddingLeft: normalize(8),
    paddingRight: normalize(12),
    paddingVertical: normalize(6),
  },
  guestCardBannerWarningTxt: {
    flex: 1,
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: '#722522',
  },
  guestCardActions: {
    flexDirection: 'row',
    gap: normalize(8),
  },
  guestCardActionBtn: {
    flex: 1,
    height: normalize(40),
    borderWidth: 1,
    borderColor: myColors.primary,
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: normalize(8),
  },
  guestCardActionBtnDisabled: {
    borderColor: myColors.neutral90,
  },
  guestCardActionTxtDisabled: {
    color: myColors.neutral70,
  },
  guestCardActionTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
