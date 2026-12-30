import React, {useCallback, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text} from 'react-native';
import {useTranslation} from 'react-i18next';
import {WarningCircleSvg} from '../assets/icons';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {normalize} from '../utils/responsive';

export const parseNeedsReview = (
  raw: unknown,
): {court?: boolean; instructor?: boolean} | null => {
  if (typeof raw !== 'string') return (raw as any) ?? null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const NeedsReviewIcon = React.memo(({kind}: {kind: 'court' | 'instructor'}) => {
  const {t} = useTranslation();
  const [visible, setVisible] = useState(false);
  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);
  return (
    <>
      <Pressable onPress={open} hitSlop={normalize(8)}>
        <WarningCircleSvg
          width={normalize(16)}
          height={normalize(16)}
          color={myColors.error}
        />
      </Pressable>
      {visible ? (
        <Modal transparent visible animationType="fade" onRequestClose={close}>
          <Pressable style={styles.backdrop} onPress={close}>
            <Pressable style={styles.modal} onPress={swallowPress}>
              <Text style={styles.title}>{t('needs_review_title')}</Text>
              <Text style={styles.desc}>{t(`needs_review_modal_${kind}`)}</Text>
              <Pressable style={styles.closeBtn} onPress={close}>
                <Text style={styles.closeTxt}>{t('close')}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
});

const swallowPress = () => {};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    paddingHorizontal: normalize(20),
  },
  modal: {
    backgroundColor: myColors.white,
    borderRadius: normalize(12),
    padding: normalize(16),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginBottom: normalize(6),
  },
  desc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
    marginBottom: normalize(14),
  },
  closeBtn: {
    alignSelf: 'flex-end',
    height: normalize(40),
    paddingHorizontal: normalize(18),
    borderRadius: normalize(10),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});

export default NeedsReviewIcon;
