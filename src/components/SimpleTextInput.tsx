import React, { ReactNode, } from 'react';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { lightTheme } from '../constants/theme';
import { StyleSheet, View, TextInput, I18nManager, Text, TextInputProps, TextStyle, ViewStyle, GestureResponderEvent, Pressable } from 'react-native';

interface Props extends TextInputProps {
    value?: string;
    label?: string;
    error?: string;
    onFocus?: () => void;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    setOnFocus?: boolean;
    InputStyle?: TextStyle;
    labelStyle?: TextStyle;
    containerStyle?: ViewStyle;
    inputContainerStyle?: ViewStyle;
    onChangeText?: (val: string) => void;
    leftIconOnPress?: (event: GestureResponderEvent) => void | undefined;
    rightIconOnPress?: (event: GestureResponderEvent) => void | undefined;
}

const styles = StyleSheet.create({
    container: {
        //height: normalize(100),
        borderRadius: 15,
    },
    inputContainer: {
        overflow: 'hidden',
        alignItems: 'center',
        flexDirection: 'row',
        height: normalize(48),
        borderRadius: normalize(4),
        borderColor: myColors.error,
        paddingHorizontal: normalize(10),
    },
    textInput: {
        flex: 1,
        textAlign: I18nManager.isRTL ? "right" : 'left',
    },
    label: {
        marginBottom: 8,
        textAlign: 'left',
    },
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingRight: normalize(10),
    },
    inputStyle: {
        flex: 1,
        height: normalize(50),
        textAlign: I18nManager.isRTL ? 'right' : 'left',
    }
});

const SimpleInput: React.FC<Props> = (props) => {

    const colors = lightTheme.colors;

    return (
        <View>
            <View style={[styles.container, props.containerStyle]}>

                {props.label && <Text style={[styles.label, props.labelStyle, { color: colors.primary }]}>{props.label}</Text>}

                <View style={[styles.inputContainer, props.inputContainerStyle, { backgroundColor: myColors.neutral95, borderWidth: props.error ? 1 : 0 }]} >

                    {props.leftIcon &&
                        <Pressable style={styles.iconContainer}
                            onPress={props.leftIconOnPress}>
                            {props.leftIcon}
                        </Pressable>
                    }
                    <TextInput
                        value={props.value}
                        editable={props.editable}
                        maxLength={props.maxLength}
                        multiline={props.multiline}
                        placeholder={props.placeholder}
                        keyboardType={props.keyboardType}
                        onChangeText={props.onChangeText}
                        numberOfLines={props.numberOfLines}
                        placeholderTextColor={myColors.neutral}
                        secureTextEntry={props.secureTextEntry}
                        textAlignVertical={props.textAlignVertical}
                        // onBlur={() => serBorderColors(myColors.)}
                        onFocus={props.onFocus}
                        style={[styles.inputStyle, props.InputStyle, { color: colors.text }]}
                    />

                    {props.rightIcon &&
                        <Pressable style={styles.iconContainer}
                            onPress={props.rightIconOnPress}>
                            {props.rightIcon}
                        </Pressable>
                    }

                </View>

            </View>
            {props.error ? <Text style={{ paddingStart: 5, paddingTop: 4, color: myColors.error40, fontSize: 12 }} >{props.error}</Text> : null}
        </View>
    );
};
export default SimpleInput;
