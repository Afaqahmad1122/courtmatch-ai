import React, { ReactNode } from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { normalize } from '../utils/responsive';

interface Props {
    children: ReactNode;
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
}

const HeaderIcon: React.FC<Props> = ({
    style,
    onPress,
    children,
}) => {
    return <>
        <Pressable onPress={onPress} style={[style]} >
            {children}
        </Pressable >
    </>
}

export default HeaderIcon;