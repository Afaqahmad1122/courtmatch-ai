import React, { ReactNode } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';

interface Props {
  children: ReactNode;
  style?: ViewStyle;
  /**
   * Which edges to inset. Defaults to top-only because the bottom tab bar
   * already consumes the bottom safe area. Pass ['top','bottom'] for full-screen
   * stack screens that have no tab bar.
   */
  edges?: Edge[];
}

export default function ScreenView({
  children,
  style,
  edges = ['top'],
}: Props) {
  return (
    <SafeAreaView style={[styles.root, style]} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
