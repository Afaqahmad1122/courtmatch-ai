import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function WaveForms(props) {
    return (
        <View
            style={[
                styles.container,
                props.reversed && styles.containerReversed,
            ]}
        >
            {props.waveForms.map((value, index) => (
                <View
                    key={index}
                    style={[styles.stick, { height: `${Math.round((value * 100) / 32)}%` }]}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 32,
    },
    containerReversed: {
        alignItems: 'center',
        opacity: 1,
        height: 20,
    },
    stick: {
        backgroundColor: 'white',
        width: 2,
        marginRight: 4, borderRadius: 1
    },
});