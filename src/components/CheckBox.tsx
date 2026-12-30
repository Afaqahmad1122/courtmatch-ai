import { TickSvg } from '../assets/icons'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import React, { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet, Text, Pressable } from 'react-native'


interface CheckboxProps {
    label: string;
    checked: boolean;
    onPress: () => void;
    labelStyle?: any;
    style?: any;
}


const Checkbox: React.FC<CheckboxProps> = ({ label, checked, onPress, labelStyle, style }) => {

    const animation = useRef(new Animated.Value(checked ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(animation, {
            duration: 200,
            useNativeDriver: true,
            toValue: checked ? 1 : 0,
        }).start();
    }, [checked]);

    const scale = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [0.8, 1],
    });

    const opacity = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 1],
    });

    return (
        <Pressable onPress={onPress} style={[styles.container, style]}>
            <View style={[styles.checkbox, { backgroundColor: checked ? myColors.primary : 'transparent' }]}>
                <Animated.View style={[styles.checkmarkContainer, { transform: [{ scale }], opacity }]}>
                    {checked && <TickSvg color={myColors.white} />}
                </Animated.View>
            </View>
            <Text style={[styles.labelTxt, labelStyle]}>{label}</Text>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    container: {
        marginVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    checkbox: {
        width: 20,
        height: 20,
        borderWidth: 1,
        borderRadius: 4,
        alignItems: 'center',
        justifyContent: 'center',
        borderColor: myColors.neutral70,
    },
    checkmarkContainer: {
        position: 'absolute',
    },
    labelTxt: {
        fontWeight: '500',
        color: myColors.neutral,
        marginStart: normalize(8),
    }
});

export default Checkbox;
