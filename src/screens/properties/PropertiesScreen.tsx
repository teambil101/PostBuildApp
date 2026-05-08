import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  TextInput,
  Modal,
  Pressable,
} from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useWorkspace } from '../../hooks/useWorkspace';
import { fetchProperties } from '../../services/propertyService';
import { supabase } from '../../lib/supabase';

// ─── Helpers ──────────────────────────────────────────────────
function getUnitStatusCounts(units: any[]): Record<string, number> {
  const counts: Record<string, number> = {};
  units.forEach((u) => {
    const status = u.status || 'unknown';
    counts[status] = (counts[status] || 0) + 1;
  });
  return counts;
}

function formatStatusName(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const STATUS_COLORS: Record<string, string> = {
  occupied: '#5C8A5E',
  vacant: '#C44D4D',
  off_market: '#9C9590',
  under_maintenance: '#D4A853',
  reserved: '#6B7DB3',
};

function PropertyCard({ item, onPress }: { item: any; onPress: () => void }) {
  const total = item.units.length;
  const statusCounts = getUnitStatusCounts(item.units);
  const occupied = statusCounts['occupied'] || 0;
  const vacant = statusCounts['vacant'] || 0;
  const openReqs = item.openRequestCount ?? 0;
  const location = [item.community, item.city].filter(Boolean).join(', ');

  const otherStatuses = Object.entries(statusCounts).filter(
    ([status]) => status !== 'occupied' && status !== 'vacant'
  );
  const otherCount = otherStatuses.reduce((sum, [, count]) => sum + count, 0);

  const [showOtherPopup, setShowOtherPopup] = useState(false);

  return (
    <>
      <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
        {/* Building name + location */}
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        {location ? (
          <Text style={styles.cardLocation} numberOfLines={1}>{location}</Text>
        ) : null}

        {/* Main stats: 3 clean columns */}
        <View style={styles.statsRow}>
          <View style={styles.statBlock}>
            <Text style={[styles.statNumber, { color: '#5C8A5E' }]}>{occupied}</Text>
            <Text style={styles.statLabel}>Occupied</Text>
          </View>
          <View style={styles.statBlock}>
            <Text style={[styles.statNumber, { color: vacant > 0 ? '#C44D4D' : '#211F1C' }]}>
              {vacant}
            </Text>
            <Text style={styles.statLabel}>Vacant</Text>
          </View>
          <View style={styles.statBlock}>
            <Text style={[styles.statNumber, { color: openReqs > 0 ? '#8B5E3C' : '#211F1C' }]}>
              {openReqs || '0'}
            </Text>
            <Text style={styles.statLabel}>Requests</Text>
          </View>
        </View>

        {/* Other statuses row */}
        {otherCount > 0 && (
          <TouchableOpacity
            style={styles.otherRow}
            onPress={() => setShowOtherPopup(true)}
            activeOpacity={0.6}
          >
            <View style={styles.otherDots}>
              {otherStatuses.map(([status]) => (
                <View
                  key={status}
                  style={[styles.otherDot, { backgroundColor: STATUS_COLORS[status] || '#9C9590' }]}
                />
              ))}
            </View>
            <Text style={styles.otherText}>
              {otherCount} other — Tap to see breakdown
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      {/* Other Status Popup */}
      <Modal visible={showOtherPopup} transparent animationType="fade" onRequestClose={() => setShowOtherPopup(false)}>
        <Pressable style={styles.popupOverlay} onPress={() => setShowOtherPopup(false)}>
          <Pressable style={styles.popupBox} onPress={() => {}}>
            <Text style={styles.popupTitle}>{item.name}</Text>
            <Text style={styles.popupSubtitle}>Unit status breakdown</Text>
            <View style={styles.popupDivider} />
            {otherStatuses.map(([status, count]) => (
              <View key={status} style={styles.popupRow}>
                <View style={[styles.popupDot, { backgroundColor: STATUS_COLORS[status] || '#9C9590' }]} />
                <Text style={styles.popupLabel}>{formatStatusName(status)}</Text>
                <Text style={styles.popupCount}>{count} unit{count !== 1 ? 's' : ''}</Text>
              </View>
            ))}
            <TouchableOpacity style={styles.popupCloseBtn} onPress={() => setShowOtherPopup(false)}>
              <Text style={styles.popupCloseText}>Close</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export default function PropertiesScreen({ navigation }: any) {
  const { workspaceId } = useWorkspace();

  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const enrichWithRequests = useCallback(async (props: any[]) => {
    if (!props.length) return props;
    const allUnitIds = props.flatMap((p: any) => p.units.map((u: any) => u.id));
    if (!allUnitIds.length) return props;
    const { data: reqData } = await supabase
      .from('service_requests')
      .select('id, target_id')
      .in('target_id', allUnitIds)
      .in('status', ['open', 'in_progress', 'scheduled']);
    const unitToBuildingMap: Record<string, string> = {};
    props.forEach((p: any) => {
      p.units.forEach((u: any) => { unitToBuildingMap[u.id] = p.id; });
    });
    const buildingReqMap: Record<string, number> = {};
    (reqData ?? []).forEach((r: any) => {
      const bId = unitToBuildingMap[r.target_id];
      if (!bId) return;
      buildingReqMap[bId] = (buildingReqMap[bId] || 0) + 1;
    });
    return props.map((p: any) => ({
      ...p,
      openRequestCount: buildingReqMap[p.id] ?? 0,
    }));
  }, []);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const raw = await fetchProperties(workspaceId);
      const data = await enrichWithRequests(raw);
      setProperties(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [workspaceId, enrichWithRequests]);

  useEffect(() => {
    if (workspaceId) load();
  }, [workspaceId]);

  const displayList = useMemo(() => {
    if (!searchQuery.trim()) return properties;
    const query = searchQuery.trim().toLowerCase();
    return properties.filter(
      (p) =>
        p.name?.toLowerCase().includes(query) ||
        p.community?.toLowerCase().includes(query) ||
        p.city?.toLowerCase().includes(query)
    );
  }, [properties, searchQuery]);

  if (loading || !fontsLoaded) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#8B7E74" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <View style={styles.header}>
        <Text style={styles.appLabel}>POST BUILD</Text>
        <Text style={styles.pageTitle}>Properties</Text>
        <Text style={styles.pageSub}>
          {properties.length} building{properties.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <View style={styles.searchWrapper}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search buildings..."
          placeholderTextColor="#9C9590"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Text style={styles.searchClear}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={displayList}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            tintColor="#6B6560"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>
              {searchQuery ? 'No results found' : 'No properties yet'}
            </Text>
            <Text style={styles.emptyBody}>
              {searchQuery
                ? 'Try a different search.'
                : 'Add your first building from the PostBuild web platform.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <PropertyCard
            item={item}
            onPress={() =>
              navigation.navigate('PropertyDetail', {
                buildingId: item.id,
                units: item.units,
              })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F3F0' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },

  // Header
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 16 },
  appLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    letterSpacing: 2,
    color: '#9C9590',
    marginBottom: 8,
  },
  pageTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    color: '#211F1C',
    paddingVertical: 2,
  },
  pageSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#9C9590',
    marginTop: 6,
  },

  // Search
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { fontSize: 18, color: '#9C9590', marginRight: 8 },
  searchInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14, color: '#211F1C' },
  searchClear: { fontSize: 14, color: '#9C9590', paddingLeft: 8 },

  list: { paddingHorizontal: 20, paddingBottom: 40 },

  // Card
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    padding: 16,
    marginBottom: 10,
  },
  cardName: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: '#211F1C',
    marginBottom: 2,
  },
  cardLocation: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#9C9590',
    marginBottom: 16,
  },

  // Stats - 3 columns
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
  },
  statBlock: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    color: '#211F1C',
    marginBottom: 4,
  },
  statLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    color: '#9C9590',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  // Other row
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: '#F0EDE8',
    paddingVertical: 6,
    backgroundColor: '#FAFAFA',
  },
  otherDots: {
    flexDirection: 'row',
    gap: 4,
    marginRight: 8,
  },
  otherDot: {
    width: 7,
    height: 7,
  },
  otherText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: '#6B6560',
  },

  // Popup
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 36,
  },
  popupBox: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    padding: 24,
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
  },
  popupTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: '#211F1C',
    marginBottom: 2,
  },
  popupSubtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#9C9590',
    marginBottom: 16,
  },
  popupDivider: {
    height: 0.5,
    backgroundColor: '#DDD9D4',
    marginBottom: 16,
  },
  popupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  popupDot: {
    width: 8,
    height: 8,
    marginRight: 12,
  },
  popupLabel: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#211F1C',
  },
  popupCount: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#6B6560',
  },
  popupCloseBtn: {
    marginTop: 20,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#211F1C',
  },
  popupCloseText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Empty
  emptyWrap: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
  emptyTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 17,
    color: '#211F1C',
    marginBottom: 6,
  },
  emptyBody: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#9C9590',
    textAlign: 'center',
    lineHeight: 22,
  },
});