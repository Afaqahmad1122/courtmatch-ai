import React from 'react';
import { StyleSheet, View } from 'react-native';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import { normalize } from '../utils/responsive';

type Props = {
  count?: number;
};

const renderSkeletonCard = (key: number) => (
  <View key={key} style={styles.card}>
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        <SkeletonPlaceholder.Item
          width={normalize(32)}
          height={normalize(32)}
          borderRadius={normalize(16)}
        />
        <SkeletonPlaceholder.Item
          width={normalize(120)}
          height={normalize(16)}
          borderRadius={6}
        />
        <SkeletonPlaceholder.Item
          width={normalize(44)}
          height={normalize(20)}
          borderRadius={4}
        />
      </View>
      <SkeletonPlaceholder.Item
        width={normalize(96)}
        height={normalize(32)}
        borderRadius={4}
      />
    </View>
    <View style={styles.infoRow}>
      <SkeletonPlaceholder.Item width={normalize(70)} height={normalize(14)} borderRadius={6} />
      <SkeletonPlaceholder.Item width={normalize(150)} height={normalize(14)} borderRadius={6} />
    </View>
    <View style={styles.infoRow}>
      <SkeletonPlaceholder.Item width={normalize(90)} height={normalize(14)} borderRadius={6} />
      <SkeletonPlaceholder.Item width={normalize(80)} height={normalize(24)} borderRadius={4} />
    </View>
    <View style={styles.infoRow}>
      <SkeletonPlaceholder.Item width={normalize(80)} height={normalize(14)} borderRadius={6} />
      <SkeletonPlaceholder.Item width={normalize(100)} height={normalize(14)} borderRadius={6} />
    </View>
    <SkeletonPlaceholder.Item height={1} width="100%" borderRadius={0} />
  </View>
);

const CheckinListSkeleton = ({ count = 6 }: Props) => (
  <SkeletonPlaceholder
    backgroundColor="#E1E9EE"
    highlightColor="#F2F8FC"
    borderRadius={4}>
    <>
      {Array.from({ length: count }, (_, i) => renderSkeletonCard(i))}
    </>
  </SkeletonPlaceholder>
);

export default React.memo(CheckinListSkeleton);

const styles = StyleSheet.create({
  card: {
    paddingTop: normalize(16),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: normalize(8),
    marginBottom: normalize(12),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
});
