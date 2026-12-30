import React from 'react'
import { normalize } from '../utils/responsive'
import { KeyboardAvoidingView, ScrollView, Platform, StyleSheet } from 'react-native'

interface ScrollLayoutProps {
    children: React.ReactNode;
}

const ScrollLayout: React.FC<ScrollLayoutProps> = ({ children }) => {
    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.contentContainer}
            >
                {children}
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollView: {
        flex: 1,
    },
    contentContainer: {
        paddingBottom: normalize(10),
    },
});

export default ScrollLayout;
