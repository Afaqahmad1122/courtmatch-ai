import React from 'react';
import Button from './Button';
import Modal from 'react-native-modal';
import font from '../constants/font.style';
import {CloseSvg} from '../assets/icons';
import {myColors} from '../constants/theme';
import {useTranslation} from 'react-i18next';
import {normalize} from '../utils/responsive';
import {lightTheme} from '../constants/theme';
import {Pressable, StyleSheet, Text, View} from 'react-native';

interface Props {
  isVisible: boolean;
  onClose: () => void;
}

const ContactUsSuccessModal: React.FC<Props> = props => {
  const colors = lightTheme.colors;
  const {t} = useTranslation();

  return (
    <Modal
      useNativeDriver={true}
      animationInTiming={700}
      animationOutTiming={700}
      animationIn="slideInDown"
      animationOut="slideOutDown"
      isVisible={props.isVisible}
      onBackdropPress={props.onClose}>
      <View style={[styles.container, {backgroundColor: colors.background}]}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={2}>
            {t('contact_us_success_title')}
          </Text>

          <Pressable onPress={props.onClose} style={styles.closeBtn}>
            <CloseSvg />
          </Pressable>
        </View>

        <Text style={styles.desc}>{t('contact_us_success_desc')}</Text>

        <View style={styles.footer}>
          <Button title={t('okay')} onPress={props.onClose} style={styles.btn} />
        </View>
      </View>
    </Modal>
  );
};

export default ContactUsSuccessModal;

const styles = StyleSheet.create({
  container: {
    borderRadius: normalize(4),
    paddingVertical: normalize(20),
    paddingHorizontal: normalize(24),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: normalize(12),
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(18),
    lineHeight: normalize(24),
    color: myColors.neutral,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    alignItems: 'center',
    justifyContent: 'center',
  },
  desc: {
    marginTop: normalize(12),
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral30,
  },
  footer: {
    marginTop: normalize(20),
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  btn: {
    height: normalize(44),
    minWidth: normalize(100),
    paddingHorizontal: normalize(20),
  },
});
