import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { Text, TouchableOpacity } from 'react-native'
import { GestureResponderEvent } from 'react-native-modal'


interface StatusButtonProps {
    title: string;
    isActive?: boolean;
    onPress?: (event: GestureResponderEvent) => void;
}


const StatusButton: React.FC<StatusButtonProps> = ({ title, isActive, onPress }) => {

    return (
        <TouchableOpacity
            onPress={onPress}
            style={{
                borderWidth: 1,
                alignItems: 'center',
                padding: normalize(12),
                justifyContent: 'center',
                borderRadius: normalize(4),
                borderColor: isActive ? myColors.primary90 : myColors.neutral90,
                backgroundColor: isActive ? myColors.primary99 : myColors.neutral95,
            }}
        >
            <Text style={{ fontFamily: font[400], color: isActive ? myColors.primary : myColors.neutral70 }}>{title}</Text>
        </TouchableOpacity>
    );
};

export default StatusButton;