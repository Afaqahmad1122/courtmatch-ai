import { Alert, StyleSheet, View } from 'react-native';
import React from 'react';
import moment from 'moment';
import FastImage from '@d11/react-native-fast-image';

import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import TitleText from '../../components/TitleText';
import Button from '../../components/Button';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { formatFullName } from '../../utils/functions';
import { isMembershipExpired } from './checkinMembership';

const InfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={styles.infoRow}>
    <TitleText color={myColors.neutral}>{label}</TitleText>
    {children}
  </View>
);

const CheckinMemberCard = ({ item, user, setActiveId, setShowCheckin }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const membershipEntry = item?.membership?.find(
    (x: any) => x?.membership?.facilityMembership?.facilityId == clubInfo?.id,
  );
  const membershipName = membershipEntry?.membership?.facilityMembership?.name;
  const genderCode = user?.gender?.code;
  const expired = isMembershipExpired(item?.expiration, moment().unix());
  const fullName = formatFullName({ firstName: user?.firstName, lastName: user?.lastName, name: item?.name });

  const startCheckin = () => {
    setActiveId([item, user]);
    setShowCheckin(true);
  };

  const onCheckinPress = () => {
    if (!expired) {
      startCheckin();
      return;
    }
    Alert.alert(
      'Membership expired',
      `${fullName || 'This member'}'s membership expired on ${moment
        .unix(Number(item.expiration))
        .format('MMM D, YYYY')}. Do you want to check them in anyway?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Check In Anyway', onPress: startCheckin },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {user?.profileImage ? (
            <FastImage style={styles.avatar} source={{ uri: user?.profileImage }} />
          ) : (
            <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
          )}
          <TitleText color={'#000'} weight={700} size={16} style={styles.name}>
            {fullName}
          </TitleText>
          {genderCode ? (
            <View style={styles.genderBadge}>
              <TitleText color={myColors.neutral40} size={12} weight={600}>
                {genderCode}
              </TitleText>
            </View>
          ) : null}
          {item?.admin ? (
            <View style={styles.adminBadge}>
              <TitleText color={myColors.white} size={12} weight={600}>
                Admin
              </TitleText>
            </View>
          ) : null}
        </View>

        <Button
          onPress={onCheckinPress}
          style={styles.checkinBtn}
          textStyle={{ fontSize: 14 }}
          title="Check-In"
        />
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

      <InfoRow label="Expiration Date:">
        <View style={styles.expiryValue}>
          {expired ? (
            <View style={styles.expiredBadge}>
              <TitleText color={myColors.error40} size={12} weight={600}>
                Expired
              </TitleText>
            </View>
          ) : null}
          <TitleText color={expired ? myColors.error40 : '#000'}>
            {item?.expiration
              ? moment.unix(item.expiration).format('MMM D, YYYY')
              : '-'}
          </TitleText>
        </View>
      </InfoRow>
    </View>
  );
};

export default CheckinMemberCard;

const styles = StyleSheet.create({
  container: {
    paddingVertical: normalize(16),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
    paddingVertical: normalize(8),
    backgroundColor: myColors.neutral99,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    flexShrink: 1,
    marginRight: normalize(8),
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
  expiryValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  expiredBadge: {
    backgroundColor: myColors.error95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  adminBadge: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
  },
  checkinBtn: {
    width: normalize(96),
    height: normalize(32),
    marginVertical: 0,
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
});
