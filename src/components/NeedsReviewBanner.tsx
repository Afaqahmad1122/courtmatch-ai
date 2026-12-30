import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';
import {parseNeedsReview} from './NeedsReviewIcon';

interface Props {
  needsReview?: unknown;
}

const NeedsReviewBanner: React.FC<Props> = ({needsReview}) => {
  const {t} = useTranslation();
  const flags = parseNeedsReview(needsReview);
  const court = !!flags?.court;
  const instructor = !!flags?.instructor;
  if (!court && !instructor) return null;
  const key =
    court && instructor
      ? 'needs_review_banner_both'
      : court
      ? 'needs_review_banner_court'
      : 'needs_review_banner_instructor';
  return (
    <View style={styles.wrap}>
      <Text style={styles.txt}>{t(key)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: normalize(16),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#FFE206',
    backgroundColor: '#FFFBE0',
  },
  txt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: '#3C3500',
  },
});

export default React.memo(NeedsReviewBanner);
