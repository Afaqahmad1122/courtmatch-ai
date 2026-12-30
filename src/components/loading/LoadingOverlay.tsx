
import React from 'react';
import { myColors } from '../../constants/theme';
import { View, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';

type LoadingOverlayProps = {
    visible: boolean;
    overlayStyle?: ViewStyle;
    indicatorColor?: string;
    indicatorSize?: 'small' | 'large' | number;
};

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
    visible,
    overlayStyle,
    indicatorColor = myColors.primary,
    indicatorSize = 'large',
}) => {
    if (!visible) return null;

    return (
        <View style={[styles.overlay, overlayStyle]}>
            <View style={styles.indicatorContainer}>
                <ActivityIndicator color={indicatorColor} size={indicatorSize} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    overlay: {
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.1)',
    },
    indicatorContainer: {
        padding: 20,
        borderRadius: 10,
        backgroundColor: myColors.white,
    },
});

export default LoadingOverlay;
