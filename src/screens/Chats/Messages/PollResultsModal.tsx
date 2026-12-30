import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import RNModal from 'react-native-modal';
import FastImage from '@d11/react-native-fast-image';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {normalize} from '../../../utils/responsive';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import {getPollResults} from '../../../services/V1/Chat';
import {Logger} from '../../../utils/functions';

interface Props {
  visible: boolean;
  messageId: any;
  fallbackOptions: any[];
  onClose: () => void;
}

const PollResultsModal: React.FC<Props> = ({
  visible,
  messageId,
  fallbackOptions,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<any[]>([]);

  useEffect(() => {
    if (!visible || !messageId) {
      return;
    }
    setOptions(
      (fallbackOptions || []).map((o: any) => ({
        label: typeof o === 'string' ? o : o?.label ?? o?.text ?? '',
        votes: typeof o === 'object' && o ? o.votes ?? 0 : 0,
        voters: [],
      })),
    );
    let cancelled = false;
    setLoading(true);
    getPollResults({id: messageId})
      .then((res: any) => {
        if (cancelled) {
          return;
        }
        if (res?.data?.options) {
          setOptions(res.data.options);
        }
      })
      .catch((err: any) => {
        Logger({data: err, code: 'getPollResults'});
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, messageId]);

  return (
    <RNModal
      useNativeDriver
      animationInTiming={300}
      animationOutTiming={300}
      animationIn="fadeIn"
      animationOut="fadeOut"
      isVisible={visible}
      backdropOpacity={0.5}
      style={styles.modal}
      onBackdropPress={onClose}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Poll Results</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button">
            <CloseIcon width={16} height={16} color="#fff" />
          </TouchableOpacity>
        </View>

        {loading && options.length === 0 ? (
          <ActivityIndicator
            color={myColors.primary}
            style={{marginVertical: normalize(24)}}
          />
        ) : (
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {options.map((o: any, i: number) => (
              <View key={i} style={styles.optionBlock}>
                <View style={styles.optionHeaderRow}>
                  <Text style={styles.optionLabel}>{o.label}</Text>
                  <Text style={styles.optionVotes}>{o.votes} votes</Text>
                </View>
                {o.voters?.length > 0 ? (
                  o.voters.map((v: any, vi: number) => (
                    <View key={vi} style={styles.voterRow}>
                      <View style={styles.voterAvatarWrap}>
                        {v.avatar ? (
                          <FastImage
                            source={{uri: v.avatar}}
                            style={styles.voterAvatar}
                          />
                        ) : (
                          <ProfilePlaceholder width={28} height={28} />
                        )}
                      </View>
                      <Text style={styles.voterName}>{v.name}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.noVotesTxt}>No votes yet</Text>
                )}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </RNModal>
  );
};

export default PollResultsModal;

const styles = StyleSheet.create({
  modal: {
    margin: normalize(24),
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    backgroundColor: '#fff',
    borderRadius: normalize(16),
    paddingHorizontal: normalize(20),
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    width: '100%',
    maxWidth: normalize(360),
    maxHeight: normalize(480),
  },
  header: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: normalize(16),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral,
  },
  closeBtn: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(10),
    backgroundColor: myColors.neutral40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    maxHeight: normalize(400),
  },
  optionBlock: {
    marginBottom: normalize(16),
  },
  optionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  optionLabel: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  optionVotes: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  voterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(6),
  },
  voterAvatarWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: myColors.primary20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voterAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  voterName: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  noVotesTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral70,
    marginTop: normalize(4),
  },
});
