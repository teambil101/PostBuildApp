import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, StatusBar,
} from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { supabase } from '../lib/supabase';

export default function SettingsScreen({ navigation }: any) {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) setUser(user);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (e) {
      console.log('logout error:', e);
    }
  };

  if (loading || !fontsLoaded) return (
    <View style={styles.center}>
      <ActivityIndicator color="#8B7E74" size="large" />
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.appLabel}>POST BUILD</Text>
          <Text style={styles.pageTitle}>Settings</Text>
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <View style={styles.card}>
            <View style={styles.emailRow}>
              <Text style={styles.rowLabel}>Email</Text>
              <Text style={styles.emailValue} selectable>{user?.email || '—'}</Text>
            </View>
          </View>
        </View>

        {/* Session */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Session</Text>
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F5F3F0' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },

  content: { paddingHorizontal: 24, paddingBottom: 48 },

  // Header
  header: { paddingTop: 60, paddingBottom: 24 },
  appLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    letterSpacing: 2.5,
    color: '#9C9590',
    marginBottom: 6,
  },
  pageTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 26,
    color: '#211F1C',
  },

  // Sections
  section: { marginBottom: 24 },
  sectionLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    color: '#9C9590',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },

  // Card
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  emailRow: {
    gap: 4,
  },
  rowLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#8B7E74',
  },
  emailValue: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#211F1C',
  },

  // Logout
  logoutBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#C44D4D',
  },
});