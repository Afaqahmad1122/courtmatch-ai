import React from 'react';
import Button from './Button';
import Modal from 'react-native-modal';
import font from '../constants/font.style';
import {CloseSvg} from '../assets/icons';
import {myColors} from '../constants/theme';
import {useTranslation} from 'react-i18next';
import {normalize} from '../utils/responsive';
import {lightTheme} from '../constants/theme';
import {useGlobalStyles} from '../constants/golobalStyle';
import {Pressable, StyleSheet, Text, View} from 'react-native';

interface Props {
  isVisible: boolean;
  onClose: () => void;
}

const DeleteAccountModal: React.FC<Props> = props => {
  const colors = lightTheme.colors;
  const {t} = useTranslation();
  const globalStyles = useGlobalStyles();

  return (
    <Modal
      useNativeDriver={true}
      animationInTiming={700}
      animationOutTiming={700}
      animationIn="slideInDown"
      animationOut="slideOutDown"
      isVisible={props.isVisible}>
      <View style={[styles.container, {backgroundColor: colors.background}]}>
        <View style={styles.header}>
          <View style={{flex: 1}} />

          <Pressable
            onPress={props.onClose}
            style={{flex: 1, alignItems: 'flex-end'}}>
            <CloseSvg />
          </Pressable>
        </View>

        <View style={styles.body}>
          <Text style={styles.text}>{t('delete_account_question')}</Text>

          <View
            style={
              ([globalStyles.rowBetween],
              {
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
              })
            }>
            <Pressable onPress={props.onClose} style={styles.cancelContainer}>
              <Text style={styles.cancelText}>{t('cancel')}</Text>
            </Pressable>

            <Button
              title={t('delete_my_account')}
              onPress={props.onClose}
              style={styles.btn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default DeleteAccountModal;

const styles = StyleSheet.create({
  container: {
    borderRadius: normalize(4),
    paddingVertical: normalize(20),
    paddingHorizontal: normalize(24),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  body: {
    gap: normalize(20),
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: normalize(20),
  },
  text: {
    textAlign: 'center',
    fontFamily: font[400],
    color: myColors.neutral,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  btn: {
    height: normalize(48),
    width: normalize(160),
    alignContent: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.error,
  },
  cancelText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  cancelContainer: {
    flex:1,
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
