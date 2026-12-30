import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

// Shared destructive-confirmation dialog (mirrors MatchCard.tsx's delete-confirm
// modal) — use this instead of Alert.alert so confirmations look like the rest
// of the app instead of the bare OS dialog.
export default function ConfirmModal({
  visible,
  title,
  message,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.modal} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.desc}>{message}</Text>

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable style={styles.confirmBtn} onPress={onConfirm}>
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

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
    color: myColors.neutral70,
    marginBottom: normalize(14),
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: normalize(10),
  },
  cancelBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  confirmBtn: {
    height: normalize(40),
    paddingHorizontal: normalize(14),
    borderRadius: normalize(10),
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
