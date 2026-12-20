import React from 'react';
import { Text, Linking, StyleSheet, TextStyle } from 'react-native';

/** Author credit, as on the other demo pages: "2026 © Created for <firm> by <author>", the name linking to LinkedIn. */
export default function Credit({ color = '#6B7280', style }: { color?: string; style?: TextStyle }) {
  return (
    <Text style={[styles.text, { color }, style]}>
      2026 © Created for Harbour & Finch LLP by{' '}
      <Text
        style={styles.link}
        accessibilityRole="link"
        onPress={() => Linking.openURL('https://www.linkedin.com/in/jamneria')}
      >
        Jana Angela Neria
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 11, textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
});
