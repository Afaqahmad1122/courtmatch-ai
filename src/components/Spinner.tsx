import React from 'react';
import { View, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';

interface SpinnerProps {
    color?: string;
    style?: ViewStyle;
    size?: 'small' | 'large';
}

const Spinner: React.FC<SpinnerProps> = ({ size = 'large', color = '#FFF', style }) => {
    return (
        <View style={[styles.container, style]}>
            <ActivityIndicator size={size} color={color} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default Spinner;