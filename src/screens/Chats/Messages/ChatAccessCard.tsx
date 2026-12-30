import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Button from '../../../components/Button';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { ChildHatSvg, CheckCircleSvg, ShieldSvg } from '../../../assets/icons';
import { FamilyChatAccessStatus } from '../../../services/V1/actions';

type Props = {
  status: Exclude<FamilyChatAccessStatus, 'allowed'>;
  targetName: string;
  approverName?: string;
  isChild: boolean;
  sending: boolean;
  onSendRequest: () => void;
};

const ChatAccessCard = ({
  status,
  targetName,
  approverName,
  isChild,
  sending,
  onSendRequest,
}: Props) => {
  if (status === 'pending') {
    return (
      <View
        accessible
        accessibilityLiveRegion="polite"
        style={[styles.card, styles.cardSent]}>
        <CheckCircleSvg width={normalize(24)} height={normalize(24)} />
        <Text style={styles.sentTitle}>Chat Request Sent</Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>{approverName || targetName}</Text> has been
          notified of your request. You can start chatting once they accept.
        </Text>
      </View>
    );
  }

  if (status === 'approved') {
    return (
      <View
        accessible
        accessibilityLiveRegion="polite"
        style={[styles.card, styles.cardLavender, styles.center]}>
        <Text style={styles.wave}>{'\u{1F44B}'}</Text>
        <Text style={[styles.bold, styles.centerText]}>
          <Text style={styles.italic}>{approverName || targetName}</Text>{' '}
          approved your chat request.
        </Text>
        <Text style={[styles.body, styles.centerText, styles.noTop]}>
          You can now start chatting.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, styles.cardLavender]}>
      <View style={styles.tagRow}>
        <ShieldSvg width={normalize(24)} height={normalize(24)} />
        {isChild ? (
          <View style={styles.childBadge}>
            <LinearGradient
              colors={['#FFB868', '#FFAAAA']}
              locations={[0.23, 1]}
              start={{ x: 0.93, y: -0.32 }}
              end={{ x: 0.07, y: 1.32 }}
              style={StyleSheet.absoluteFill}
            />
            <ChildHatSvg width={normalize(20)} height={normalize(20)} />
            <Text style={styles.childText}>Child</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.bold, styles.top]}>
        You can't message <Text style={styles.italic}>{targetName}</Text> yet.
      </Text>
      <Text style={styles.body}>
        Send a chat request to start chatting with {targetName}.
      </Text>
      <Button
        title="Send Chat Request"
        isLoading={sending}
        onPress={onSendRequest}
        style={styles.button}
      />
    </View>
  );
};

export default memo(ChatAccessCard);

const styles = StyleSheet.create({
  card: {
    marginHorizontal: normalize(24),
    marginBottom: normalize(24),
    padding: normalize(16),
    borderRadius: normalize(4),
    borderWidth: 1,
  },
  cardLavender: {
    backgroundColor: '#E9E8FB',
    borderColor: '#DAD8F7',
  },
  cardSent: {
    backgroundColor: '#DCEEE7',
    borderColor: '#C9E3D8',
  },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  childBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(2),
    borderRadius: normalize(4),
    paddingLeft: normalize(6),
    paddingRight: normalize(8),
    paddingVertical: normalize(2),
    overflow: 'hidden',
  },
  childText: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: '#1A1A22',
  },
  top: { marginTop: normalize(12) },
  noTop: { marginTop: 0 },
  wave: { fontSize: normalize(48), lineHeight: normalize(60) },
  bold: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(22),
    color: myColors.neutral30,
  },
  sentTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(22),
    color: myColors.neutral30,
    marginTop: normalize(12),
  },
  italic: { fontStyle: 'italic' },
  body: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(22),
    color: myColors.neutral30,
    marginTop: normalize(8),
  },
  button: { marginBottom: 0, marginTop: normalize(16) },
});
