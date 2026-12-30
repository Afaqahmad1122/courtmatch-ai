import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { StyleProp, Text, ViewStyle } from 'react-native'


interface HeaderTitleProps {
    title: string;
    style?: StyleProp<ViewStyle>;
}


const HeaderTitle: React.FC<HeaderTitleProps> = ({ title, style }) => {

    return (
        <Text style={[{
            color: myColors.headerTitle,
            fontFamily: font[600],
            fontSize: normalize(16),
        }, style]} >
            {title}
        </Text>
    );
};

export default HeaderTitle;