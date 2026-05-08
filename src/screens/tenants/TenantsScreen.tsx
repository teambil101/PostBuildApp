import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
  TextInput,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useTenants } from '../../hooks/useTenants';
import ErrorView from '../../components/common/ErrorView';

type Props = { navigation: NativeStackNavigationProp<any> };

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  } catch {
    return dateStr;
  }
}

function TenantCard({ tenant, onPress }: { tenant: any; onPress: () => void }) {
  // Use contract_status (from contracts table) as primary source
  const status = (tenant.contract_status || tenant.lease_status)?.toLowerCase();
  const isPendingSignature = status === 'pending_signature';
  const isActive = status === 'active';
  const days = daysUntil(tenant.lease_end);
  const isExpiringSoon = days !== null && days >= 0 && days <= 30;

  // Building name + Unit number
  const locationText = [tenant.building_name, tenant.unit_number ? `Unit ${tenant.unit_number}` : null]
    .filter(Boolean)
    .join(' · ');

  // Get initials for avatar
  const initials = (tenant.full_name || 'U')
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      {/* Pending signature banner - Full width banner */}
      {isPendingSignature && (
        <View style={styles.pendingBanner}>
          <Text style={styles.pendingBannerText}>⏳ Awaiting Signature</Text>
        </View>
      )}

      {/* Active banner - Full width banner */}
      {isActive && !isPendingSignature && (
        <View style={styles.activeBanner}>
          <Text style={styles.activeBannerText}>✓ Active</Text>
        </View>
      )}

      <View style={styles.cardContent}>
        {/* Left - Avatar */}
        <View style={[styles.avatar, isPendingSignature && styles.avatarPending]}>
          <Text style={styles.initials}>{initials}</Text>
        </View>

        {/* Middle - Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.name}>{tenant.full_name || 'Unknown'}</Text>
          {locationText ? (
            <Text style={styles.location} numberOfLines={1}>
              {locationText}
            </Text>
          ) : null}
          <View style={styles.separator} />
          {tenant.lease_end && (
            <Text style={[styles.leaseEnd, isExpiringSoon && styles.leaseEndWarning]}>
              Lease ends {formatDate(tenant.lease_end)}
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function TenantsScreen({ navigation }: Props) {
  const { tenants, loading, error, refetch } = useTenants();
  const [searchQuery, setSearchQuery] = useState('');

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const activeCount = tenants.filter(t => {
    const status = (t.contract_status || t.lease_status)?.toLowerCase();
    return status === 'active';
  }).length;

  const pendingCount = tenants.filter(t => {
    const status = (t.contract_status || t.lease_status)?.toLowerCase();
    return status === 'pending_signature';
  }).length;

  const displayList = useMemo(() => {
    let list = [...tenants];

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      list = list.filter(
        t =>
          t.full_name?.toLowerCase().includes(query) ||
          t.unit_number?.toLowerCase().includes(query) ||
          t.building_name?.toLowerCase().includes(query)
      );
    }

    list.sort((a, b) => {
      const aStatus = (a.contract_status || a.lease_status)?.toLowerCase();
      const bStatus = (b.contract_status || b.lease_status)?.toLowerCase();
      
      const aIsActive = aStatus === 'active';
      const bIsActive = bStatus === 'active';
      const aIsPending = aStatus === 'pending_signature';
      const bIsPending = bStatus === 'pending_signature';

      if (aIsActive && !bIsActive) return -1;
      if (!aIsActive && bIsActive) return 1;
      
      if (aIsPending && !bIsPending) return -1;
      if (!aIsPending && bIsPending) return 1;

      if (aIsActive && bIsActive) {
        const da = daysUntil(a.lease_end) ?? 99999;
        const db = daysUntil(b.lease_end) ?? 99999;
        return da - db;
      }

      return 0;
    });

    return list;
  }, [tenants, searchQuery]);

  if (error) {
    return <ErrorView message={error} onRetry={refetch} />;
  }

  if (!fontsLoaded || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#8B7E74" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <FlatList
        data={displayList}
        keyExtractor={(item, index) => `${item.contract_id}-${item.person_id}-${index}`}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refetch} tintColor="#6B6560" />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.appLabel}>POST BUILD</Text>
              <Text style={styles.pageTitle}>Tenants</Text>
              <Text style={styles.pageSub}>
                {activeCount} active · {pendingCount} pending · {tenants.length} total
              </Text>
            </View>

            <View style={styles.searchWrapper}>
              <TextInput
                style={styles.searchInput}
                placeholder="Search tenants..."
                placeholderTextColor="#9C9590"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={styles.searchClear}>✕</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.searchIcon}>⌕</Text>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>
              {searchQuery ? 'No tenants found' : 'No tenants yet'}
            </Text>
            <Text style={styles.emptyBody}>
              {searchQuery
                ? 'Try a different search term.'
                : 'Tenants will appear here once assigned.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TenantCard
            tenant={item}
            onPress={() => navigation.navigate('TenantDetail', { tenant: item })}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F3F0' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },
  list: { paddingHorizontal: 20, paddingBottom: 40 },

  header: { paddingTop: 60, paddingBottom: 16 },
  appLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    letterSpacing: 2,
    color: '#9C9590',
    marginBottom: 6,
  },
  pageTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    color: '#211F1C',
    marginBottom: 4,
  },
  pageSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B6560',
  },

  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 16,
  },
  searchInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14, color: '#211F1C' },
  searchIcon: { fontSize: 18, color: '#9C9590' },
  searchClear: { fontSize: 14, color: '#6B6560', paddingLeft: 8 },

  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
  },
  filterChipActive: { backgroundColor: '#211F1C', borderColor: '#211F1C' },
  filterChipText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: '#6B6560' },
  filterChipTextActive: { color: '#FFFFFF' },
  resultCount: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#9C9590', marginLeft: 'auto' },

  // Card styles
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    marginBottom: 10,
    overflow: 'hidden',
  },
  pendingBanner: {
    backgroundColor: '#FFF7ED',
    borderBottomWidth: 0.5,
    borderBottomColor: '#FED7AA',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pendingBannerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    color: '#C2410C',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  activeBanner: {
    backgroundColor: '#F0FDF4',
    borderBottomWidth: 0.5,
    borderBottomColor: '#BBF7D0',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  activeBannerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    color: '#15803D',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  cardContent: {
    flexDirection: 'row',
    padding: 14,
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#211F1C',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    flexShrink: 0,
  },
  avatarPending: {
    backgroundColor: '#F97316',
  },
  initials: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  infoContainer: {
    flex: 1,
    marginRight: 10,
  },
  name: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: '#211F1C',
    marginBottom: 2,
  },
  location: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#9C9590',
    marginBottom: 6,
  },
  separator: {
    height: 0.5,
    backgroundColor: '#F0EDE8',
    marginVertical: 5,
  },
  leaseEnd: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#9C9590',
    marginTop: 2,
  },
  leaseEndWarning: {
    color: '#B91C1C',
    fontFamily: 'Inter_600SemiBold',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 0.5,
    borderRadius: 4,
    flexShrink: 0,
  },
  badgeText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
  },
  activeBadgeStyle: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  activeBadgeTextStyle: {
    color: '#15803D',
  },
  expiringBadgeStyle: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  expiringBadgeTextStyle: {
    color: '#B45309',
  },
  terminatedBadgeStyle: {
    backgroundColor: '#F5F3F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    borderRadius: 4,
  },
  terminatedBadgeTextStyle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    color: '#6B6560',
  },

  emptyWrap: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: '#211F1C', marginBottom: 6 },
  emptyBody: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#9C9590', textAlign: 'center' },
});