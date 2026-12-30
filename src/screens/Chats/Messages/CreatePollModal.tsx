import React, {useState} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import BottomSheetModalLayout from '../../../components/BottomSheetModalLayout';
import Button from '../../../components/Button';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {normalize} from '../../../utils/responsive';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import Plus from '../../../assets/icons/svg/Plus';

const MAX_QUESTION_LENGTH = 400;
const MAX_OPTIONS = 6;

interface Props {
  visible: boolean;
  onClose: () => void;
  onSend: (poll: {question: string; options: string[]}) => void;
}

const CreatePollModal: React.FC<Props> = ({visible, onClose, onSend}) => {
  const {t} = useTranslation();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const resetState = () => {
    setQuestion('');
    setOptions(['', '']);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const updateOption = (index: number, value: string) => {
    setOptions(prev => prev.map((o, i) => (i === index ? value : o)));
  };

  const addOption = () => {
    if (options.length < MAX_OPTIONS) {
      setOptions(prev => [...prev, '']);
    }
  };

  const removeOption = (index: number) => {
    setOptions(prev => prev.filter((_, i) => i !== index));
  };

  const validOptions = options.map(o => o.trim()).filter(Boolean);
  const canSend = question.trim().length > 0 && validOptions.length >= 2;

  const handleSend = () => {
    if (!canSend) {
      return;
    }
    onSend({question: question.trim(), options: validOptions});
    resetState();
    onClose();
  };

  return (
    <BottomSheetModalLayout
      isBottomSheetOpen={visible}
      onDismiss={handleClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {t('create_a_poll') || 'Create a Poll'}
          </Text>
          <Pressable
            hitSlop={10}
            style={styles.closeBtn}
            onPress={handleClose}
            accessibilityLabel="Close"
            accessibilityRole="button">
            <CloseIcon width={14} height={14} color="#fff" />
          </Pressable>
        </View>

        <View style={{marginTop: normalize(16)}}>
          <TextInput
            value={question}
            onChangeText={val => setQuestion(val.slice(0, MAX_QUESTION_LENGTH))}
            placeholder={t('question') || 'Question'}
            placeholderTextColor={myColors.neutral60}
            multiline
            maxLength={MAX_QUESTION_LENGTH}
            style={styles.questionInput}
          />
          <Text style={styles.charCount}>
            {question.length}/{MAX_QUESTION_LENGTH}
          </Text>
        </View>

        <Text style={styles.optionsLabel}>{t('options') || 'Options'}:</Text>

        {options.map((option, index) => (
          <View key={index} style={styles.optionRow}>
            <TextInput
              value={option}
              onChangeText={val => updateOption(index, val)}
              placeholder={`${t('option') || 'Option'} ${index + 1}`}
              placeholderTextColor={myColors.neutral60}
              style={styles.optionInput}
            />
            {index >= 2 && (
              <Pressable
                hitSlop={10}
                style={styles.removeOptionBtn}
                onPress={() => removeOption(index)}
                accessibilityLabel="Remove option"
                accessibilityRole="button">
                <CloseIcon width={12} height={12} color={myColors.neutral40} />
              </Pressable>
            )}
          </View>
        ))}

        {options.length < MAX_OPTIONS && (
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.addOptionBtn}
            onPress={addOption}
            accessibilityLabel="Add option"
            accessibilityRole="button">
            <Plus color={myColors.primary} width={16} height={16} />
          </TouchableOpacity>
        )}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.cancelBtn}
            activeOpacity={0.7}
            onPress={handleClose}>
            <Text style={styles.cancelTxt}>{t('cancel') || 'Cancel'}</Text>
          </TouchableOpacity>
          <Button
            title={t('send') || 'Send'}
            disabled={!canSend}
            onPress={handleSend}
            style={styles.sendBtn}
          />
        </View>
      </View>
    </BottomSheetModalLayout>
  );
};

export default CreatePollModal;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: normalize(20),
    paddingTop: normalize(20),
    paddingBottom: normalize(28),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    backgroundColor: myColors.neutral40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionInput: {
    minHeight: normalize(48),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(10),
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(12),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
    textAlignVertical: 'top',
  },
  charCount: {
    fontFamily: font[400],
    fontSize: normalize(11),
    color: myColors.neutral70,
    textAlign: 'right',
    marginTop: normalize(4),
  },
  optionsLabel: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
    marginTop: normalize(16),
    marginBottom: normalize(10),
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: normalize(10),
  },
  optionInput: {
    flex: 1,
    height: normalize(48),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(10),
    paddingHorizontal: normalize(14),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  removeOptionBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: normalize(8),
  },
  addOptionBtn: {
    width: normalize(44),
    height: normalize(44),
    borderRadius: normalize(10),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: normalize(4),
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: normalize(12),
    marginTop: normalize(20),
  },
  cancelBtn: {
    height: normalize(48),
    paddingHorizontal: normalize(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  sendBtn: {
    marginVertical: 0,
    paddingHorizontal: normalize(24),
    minWidth: normalize(110),
  },
});
