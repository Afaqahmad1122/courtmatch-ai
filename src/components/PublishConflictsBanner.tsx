import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';

export interface PublishConflict {
  eventId?: number | null;
  date?: string | null;
  field?: string;
  message: string;
}

interface Props {
  conflicts: PublishConflict[];
}

const PublishConflictsBanner: React.FC<Props> = ({conflicts}) => {
  const {t} = useTranslation();
  if (conflicts.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t('publish_conflicts_title')}</Text>
      {conflicts.map((c, i) => (
        <View key={`${i}-${c.date ?? ''}-${c.message}`} style={styles.row}>
          <Text style={styles.txt}>{'\u2022'}</Text>
          <Text style={[styles.txt, styles.msg]}>{c.message}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: normalize(16),
    padding: normalize(12),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: '#DC2626',
    backgroundColor: '#FEE2E2',
  },
  title: {
    fontFamily: font[600],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: '#B91C1C',
  },
  row: {
    flexDirection: 'row',
    marginTop: normalize(4),
  },
  msg: {
    flex: 1,
    marginLeft: normalize(8),
  },
  txt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: '#B91C1C',
  },
});

export default React.memo(PublishConflictsBanner);
