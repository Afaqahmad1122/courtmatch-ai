import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {EyeOffSvg, EyeOnSvg} from '../assets/icons';
import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Animated,
  StyleSheet,
  TouchableOpacity,
  TextInputProps,
  ViewStyle,
  TextStyle,
  Text,
  Platform,
} from 'react-native';
import FaceidIcon from './FaceidIcon';
import FingerprintIcon from './FingerprintIcon';
import SearchIcon from '../assets/icons/svg/SearchIcon';
import ROW from './ROW';
import {TextInput} from 'react-native-paper';

interface InputProps extends TextInputProps {
  errTxt?: string;
  isSearch?: boolean;
  isSecureTextEntry?: boolean;
  isBiometricEnabled?: boolean;
  containerStyle?: ViewStyle;
  /** Style applied only to the typed text itself (e.g. a custom fontFamily) — unlike
   * containerStyle, this never touches the floating label's own sizing. */
  contentStyle?: TextStyle;
  onBiometric?: Function;
  onBlur?: () => void;
  multiline?: boolean;
  numberOfLines?: number;
}

const Input: React.FC<InputProps> = ({
  value,
  title,
  errTxt,
  textAlign,
  placeholder,
  keyboardType,
  maxLength,
  onChangeText,
  containerStyle,
  contentStyle,
  isSecureTextEntry,
  isBiometricEnabled,
  onBiometric,
  isSearch,
  onBlur: onBlurProp,
  multiline,
  numberOfLines,
}) => {
  const animatedIsFocused = useRef(new Animated.Value(0)).current;

  const [isFocused, setIsFocused] = useState(false);
  const [isSecureText, setIsSecureText] = useState(isSecureTextEntry || false);
  const hasValue = value !== '' && value != null;

  useEffect(() => {
    Animated.timing(animatedIsFocused, {
      toValue: isFocused || hasValue ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
    // Only replay the label animation on a focus change or an empty/non-empty
    // transition — re-running it on every keystroke (raw `value`) made the
    // label visibly jitter while typing.
  }, [isFocused, hasValue]);

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => { setIsFocused(false); onBlurProp?.(); };

  const togglePasswordVisibility = () => {
    setIsSecureText(!isSecureText);
  };

  const placeholderStyle = {
    top: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [17, 10],
    }),
    fontSize: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [14, 12],
    }),
    color: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [myColors.neutral60, myColors.neutral60],
    }),
    fontFamily: font[400],
  };

  const LeftNode = useCallback(() => {
    if (isSearch) {
      return (
        <ROW>
          <SearchIcon color={myColors.neutral80} />
        </ROW>
      );
    }

    return null;
  }, [isSearch]);

  const RightNode = useCallback(() => {
    if (isBiometricEnabled) {
      return (
        <TouchableOpacity onPress={onBiometric} >
          {Platform.OS === 'ios' ? (
            <FaceidIcon color={myColors.primary} width={24} height={24} />
          ) : (
            <FingerprintIcon color={myColors.primary} width={24} height={24} />
          )}
        </TouchableOpacity>
      );
    }

    if (isSecureTextEntry) {
      return (
        <TouchableOpacity
          onPress={togglePasswordVisibility}
          >
          {isSecureText ? <EyeOnSvg /> : <EyeOffSvg />}
        </TouchableOpacity>
      );
    }

    return null;
  }, [isBiometricEnabled, isSecureTextEntry, isSecureText, onBiometric]);

  const hasRightIcon = isBiometricEnabled || isSecureTextEntry;

  return (
    <View style={containerStyle}>
      <TextInput
        label={placeholder}
        value={value}
        onBlur={handleBlur}
        placeholder={title}
        onFocus={handleFocus}
        keyboardType={keyboardType}
        maxLength={maxLength}
        onChangeText={onChangeText}
        secureTextEntry={isSecureText}
        multiline={multiline}
        numberOfLines={numberOfLines}
        placeholderTextColor={myColors.neutral40}
        style={[{
          backgroundColor: myColors.neutral95,
          fontSize: normalize(14),
        }, containerStyle, errTxt ? {borderWidth: 1, borderColor: myColors.error, borderRadius: 4} : {}]}
        contentStyle={contentStyle}
        left={isSearch ? <TextInput.Icon icon={LeftNode} /> : null}
        right={hasRightIcon ? <TextInput.Icon icon={RightNode} /> : null}
        underlineColor="transparent"
        underlineColorAndroid="transparent"
        underlineStyle={{ backgroundColor: 'transparent', height: 0 }}
        textColor={myColors['neutral30']}
        theme={{colors: {primary: '#000'}}}
      />
      {errTxt ? (
        <Text style={{paddingStart: 5, paddingTop: 4, color: myColors.error40, fontSize: 12}}>
          {errTxt}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={{flex: 1}}>
      <View
        style={[
          isSearch ? styles.containerSearch : styles.container,
          containerStyle,
          {borderWidth: errTxt ? 1 : 0},
        ]}>
        {placeholder && (
          <Animated.Text style={[placeholderStyle, {textAlign}]}>
            {placeholder}
          </Animated.Text>
        )}
        {isSearch && (
          <ROW>
            <SearchIcon color={myColors.neutral80} />
          </ROW>
        )}
        <TextInput
          value={value}
          onBlur={handleBlur}
          placeholder={title}
          onFocus={handleFocus}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          secureTextEntry={isSecureText}
          placeholderTextColor={myColors.neutral40}
          style={[
            styles.textInput,
            {
              textAlign,
              paddingEnd:
                isSecureTextEntry || isBiometricEnabled ? normalize(50) : 0,
            },
          ]}
        />

        {isBiometricEnabled && (
          <TouchableOpacity onPress={onBiometric} style={styles.icon}>
            {Platform.OS === 'ios' ? (
              <FaceidIcon color={myColors.primary} width={24} height={24} />
            ) : (
              <FingerprintIcon
                color={myColors.primary}
                width={24}
                height={24}
              />
            )}
          </TouchableOpacity>
        )}
        {isSecureTextEntry && (
          <TouchableOpacity
            onPress={togglePasswordVisibility}
            style={styles.icon}>
            {isSecureText ? <EyeOnSvg /> : <EyeOffSvg />}
          </TouchableOpacity>
        )}
      </View>
      {errTxt ? (
        <Text
          style={{
            paddingStart: 5,
            paddingTop: 4,
            color: myColors.error40,
            fontSize: 12,
          }}>
          {errTxt}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 4,
    height: normalize(48),
    gap: 8,

    borderColor: myColors.error,
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.neutral95,
  },
  containerSearch: {
    borderRadius: 4,
    height: normalize(48),

    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,

    borderColor: myColors.error,
    paddingHorizontal: normalize(12),
    backgroundColor: myColors.neutral95,
  },
  textInput: {
    fontSize: 14,
    height: '100%',
    flex: 1,
    color: myColors.neutral30,
  },
  icon: {
    right: 0,
    position: 'absolute',
    padding: normalize(16),
  },
});

export default Input;
