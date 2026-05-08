// src/components/cards/PropertyCard.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Building } from '../../types';

interface Props { building: Building; onPress: () => void; }

export default function PropertyCard({ building, onPress }: Props) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.icon}><Text style={styles.iconText}>🏢</Text></View>
      <View style={styles.info}>
        <Text style={styles.name}>{building.name}</Text>
        <Text style={styles.address}>{building.address}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 12,
    padding: 16, marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.05,
    shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  icon: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  iconText: { fontSize: 22 },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#111827' },
  address: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  chevron: { fontSize: 22, color: '#9CA3AF' },
});