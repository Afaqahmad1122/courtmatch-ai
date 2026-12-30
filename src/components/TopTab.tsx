import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { Text, TextStyle, TouchableOpacity, TouchableOpacityProps, ViewStyle } from 'react-native'
import { GestureResponderEvent } from 'react-native-modal'


interface TopTabProps extends TouchableOpacityProps {
    title: string;
    count?: number;
    style?: ViewStyle;
    textStyle?: TextStyle;
    isRentalsActive?: boolean;
    onPress: (event: GestureResponderEvent) => void;
}


const TopTab: React.FC<TopTabProps> = ({
    title,
    count,
    style,
    textStyle,
    onPress,
    isRentalsActive,
}) => {


    return (
        <TouchableOpacity
            onPress={onPress}
            style={[{
                alignItems: 'center',
                padding: normalize(12),
                justifyContent: 'center',

                backgroundColor: isRentalsActive ? myColors.primary99 : myColors.neutral95,
            }, style]}
        >

            <Text style={[{ fontFamily: font[600], color: isRentalsActive ? myColors.primary : myColors.neutral70 }, textStyle]}>{title} {count?`(${count})`:''}</Text>
        </TouchableOpacity>
    );
};

export default TopTab;