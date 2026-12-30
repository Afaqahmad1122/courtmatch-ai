import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import RNModal from 'react-native-modal';
import {useNavigation} from '@react-navigation/native';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {normalize} from '../../../utils/responsive';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import {TickSvg} from '../../../assets/icons';
import Button from '../../../components/Button';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const JoinMatchSuccessModal: React.FC<Props> = ({visible, onClose}) => {
  const navigation = useNavigation();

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
          <Text style={styles.title}>Join Match</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button">
            <CloseIcon width={16} height={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.iconOuter}>
          <View style={styles.iconInner}>
            <TickSvg width={16} height={13} color={myColors.white} />
          </View>
        </View>

        <Text style={styles.heading}>You're all set! 🎉</Text>
        <Text style={styles.body}>
          You've joined the match. It's now in your{' '}
          <Text style={styles.bold}>My Activities</Text>, and we'll let you
          know once the reservation is set.
        </Text>
        <Text style={styles.body}>See you soon!</Text>

        <Button
          title="Go to My Matches"
          onPress={() => {
            onClose();
            (navigation as any).navigate('Matches');
          }}
          style={styles.button}
        />
      </View>
    </RNModal>
  );
};

export default JoinMatchSuccessModal;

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
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  iconOuter: {
    width: normalize(64),
    height: normalize(64),
    borderRadius: normalize(32),
    backgroundColor: myColors.success95,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(16),
  },
  iconInner: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    backgroundColor: myColors.success40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontFamily: font[700],
    fontSize: normalize(20),
    color: myColors.neutral30,
    marginTop: normalize(20),
    textAlign: 'center',
  },
  body: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
    textAlign: 'center',
    marginTop: normalize(8),
  },
  bold: {
    fontFamily: font[700],
  },
  button: {
    marginTop: normalize(24),
    width: '100%',
  },
});
