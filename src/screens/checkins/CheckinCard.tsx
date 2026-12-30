import { StyleSheet, View } from 'react-native';
import React from 'react';
import moment from 'moment';
import FastImage from '@d11/react-native-fast-image';

import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import TitleText from '../../components/TitleText';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { formatFullName } from '../../utils/functions';

const GUEST_AVATAR_COLORS = [
  { bg: myColors.loghtBlue, text: myColors.darkBlue },
  { bg: myColors.lightGreen, text: myColors.darkGreen },
  { bg: myColors.rose100, text: myColors.rose700 },
  { bg: myColors.violet100, text: myColors.violet700 },
];

const getInitials = (name?: string) => {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
};

const InfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={styles.infoRow}>
    <TitleText color={myColors.neutral}>{label}</TitleText>
    {children}
  </View>
);

const CheckinCard = ({ item, user }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const membershipEntry = item?.membership?.find(
    (x: any) => x?.membership?.facilityMembership?.facilityId == clubInfo?.id,
  );
  const membershipName = membershipEntry?.membership?.facilityMembership?.name;
  const genderCode = user?.gender?.code;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {user?.profileImage ? (
          <FastImage style={styles.avatar} source={{ uri: user?.profileImage }} />
        ) : (
          <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
        )}
        <TitleText color={'#000'} weight={700} size={16} style={styles.name}>
          {formatFullName({ firstName: user?.firstName, lastName: user?.lastName, name: item?.name })}
        </TitleText>
        {genderCode ? (
          <View style={styles.genderBadge}>
            <TitleText color={myColors.neutral40} size={12} weight={600}>
              {genderCode}
            </TitleText>
          </View>
        ) : null}
      </View>

      <InfoRow label="Email:">
        <TitleText color={'#000'} style={{ maxWidth: '60%' }}>
          {user?.email ?? item?.email}
        </TitleText>
      </InfoRow>

      <InfoRow label="Membership:">
        {membershipName ? (
          <View style={styles.membershipBadge}>
            <TitleText color={myColors.darkBlue} size={12} weight={600}>
              {membershipName}
            </TitleText>
          </View>
        ) : (
          <TitleText color={'#000'}>-</TitleText>
        )}
      </InfoRow>

      {item?.expiration ? (
        <InfoRow label="Expiration Date:">
          <TitleText color={'#000'}>
            {moment.unix(item.expiration).format('MMM D, YYYY')}
          </TitleText>
        </InfoRow>
      ) : null}

      <InfoRow label="Check-in Date & Time:">
        <TitleText color={'#000'}>
          {moment.unix(item?.createdAt).format('MMM D, YYYY - HH:mm')}
        </TitleText>
      </InfoRow>

      {item?.guests?.length > 0 ? (
        <View style={styles.guestsRow}>
          {item.guests.slice(0, 3).map((guest: any, index: number) => {
            const palette = GUEST_AVATAR_COLORS[index % GUEST_AVATAR_COLORS.length];
            return (
              <View
                key={guest?.id ?? index}
                style={[
                  styles.guestAvatar,
                  {
                    backgroundColor: palette.bg,
                    marginLeft: index === 0 ? 0 : -normalize(12),
                  },
                ]}>
                <TitleText color={palette.text} size={12} weight={700}>
                  {getInitials(formatFullName(guest))}
                </TitleText>
              </View>
            );
          })}
          {item.guests.length > 3 ? (
            <TitleText
              style={{ color: myColors.primary, marginLeft: normalize(8) }}
              weight={600}>
              +{item.guests.length - 3}
            </TitleText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

export default CheckinCard;

const styles = StyleSheet.create({
  container: {
    paddingVertical: normalize(16),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(12),
    paddingVertical: normalize(8),
    backgroundColor: myColors.neutral99,
  },
  name: {
    flexShrink: 1,
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
  },
  genderBadge: {
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  membershipBadge: {
    backgroundColor: myColors.loghtBlue,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
  },
  guestsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: normalize(4),
  },
  guestAvatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: normalize(2),
    borderColor: myColors.white,
  },
});
