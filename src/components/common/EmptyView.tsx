// src/components/common/EmptyView.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface Props { message: string; }

export default function EmptyView({ message }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>📭</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emoji: { fontSize: 40, marginBottom: 12 },
  message: { fontSize: 15, color: '#9CA3AF', textAlign: 'center' },
});