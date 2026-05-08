import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  IBMPlexMono_400Regular,
} from '@expo-google-fonts/ibm-plex-mono';

const STATUS_COLORS: Record<string, string> = {
  pending:     '#FEF3C7',
  in_progress: '#DBEAFE',
  completed:   '#D1FAE5',
  cancelled:   '#FEE2E2',
  approved:    '#D1FAE5',
  rejected:    '#FEE2E2',
};

export default function ServiceCard({ request }: { request: any }) {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    IBMPlexMono_400Regular,
  });

  const bg = STATUS_COLORS[request.status] ?? '#F0EDE8';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        {/* Inter_600SemiBold — card title */}
        <Text style={styles.category} numberOfLines={1}>
          {request.title ?? request.category ?? 'Service Request'}
        </Text>
        <View style={[styles.badge, { backgroundColor: bg }]}>
          <Text style={styles.badgeText}>
            {request.status?.replace(/_/g, ' ') ?? 'pending'}
          </Text>
        </View>
      </View>

      {!!request.description && (
        <Text style={styles.description} numberOfLines={2}>
          {request.description}
        </Text>
      )}

      {request.unit_info && (
        <Text style={styles.unit}>
          📍 {request.unit_info.building_name} · Unit {request.unit_info.unit_number}
        </Text>
      )}

      <View style={styles.footer}>
        {!!request.priority && (
          <Text style={styles.priority}>
            {request.priority === 'high' ? '🔴' : request.priority === 'medium' ? '🟡' : '🟢'}{' '}
            {request.priority}
          </Text>
        )}
        {/* IBMPlexMono_400Regular — date, mono code style */}
        <Text style={styles.date}>
          {new Date(request.created_at).toLocaleDateString()}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 0, padding: 16, marginBottom: 10,
    borderWidth: 0.5, borderColor: '#DDD9D4',
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 8,
  },
  category:    { fontFamily: 'Inter_600SemiBold', fontSize: 15, fontWeight: '600', color: '#211F1C', flex: 1, marginRight: 8 },
  badge:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 0 },
  badgeText:   { fontFamily: 'Inter_600SemiBold', fontSize: 11, fontWeight: '600', color: '#211F1C', textTransform: 'capitalize' },
  description: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#9C9590', marginBottom: 8 },
  unit:        { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#9C9590', marginBottom: 6 },
  footer:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  priority:    { fontFamily: 'Inter_500Medium', fontSize: 12, color: '#9C9590', textTransform: 'capitalize' },
  date:        { fontFamily: 'IBMPlexMono_400Regular', fontSize: 11, color: '#9C9590' },
});