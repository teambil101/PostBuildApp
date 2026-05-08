import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Image,
  Modal,
  Linking,
  Dimensions,
} from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  fetchPropertyById,
  fetchUnitsByBuilding,
} from '../../services/propertyService';
import { supabase } from '../../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_SIZE = (SCREEN_WIDTH - 56) / 2;

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  occupied:          { label: 'Occupied',    color: '#5C8A5E' },
  vacant:            { label: 'Vacant',      color: '#C44D4D' },
  under_maintenance: { label: 'Maintenance', color: '#D4A853' },
  off_market:        { label: 'Off Market',  color: '#9C9590' },
  reserved:          { label: 'Reserved',    color: '#6B7DB3' },
};

const TABS = ['Overview', 'Units', 'Photos', 'Docs'];

function PhotoThumbnail({ storagePath }: { storagePath: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.storage
          .from('property-photos')
          .createSignedUrl(storagePath, 3600);
        if (!cancelled && data?.signedUrl) setUrl(data.signedUrl);
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, [storagePath]);
  if (!url) return <View style={styles.photoPlaceholder}><ActivityIndicator color="#C5BFB8" size="small" /></View>;
  return <Image source={{ uri: url }} style={styles.photoImage} resizeMode="cover" />;
}

function PhotoViewer({ storagePath }: { storagePath: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.storage
          .from('property-photos')
          .createSignedUrl(storagePath, 3600);
        if (!cancelled && data?.signedUrl) setUrl(data.signedUrl);
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, [storagePath]);
  if (!url) return <ActivityIndicator color="#FFFFFF" size="large" style={{ marginTop: 120 }} />;
  return <Image source={{ uri: url }} style={styles.viewerImage} resizeMode="contain" />;
}

export default function PropertyDetailScreen({ route, navigation }: any) {
  const { buildingId } = route.params;

  const [building, setBuilding]   = useState<any>(null);
  const [units, setUnits]         = useState<any[]>([]);
  const [owners, setOwners]       = useState<any[]>([]);
  const [photos, setPhotos]       = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading]     = useState(true);
  const [photoViewer, setPhotoViewer] = useState<{ visible: boolean; index: number }>({ visible: false, index: 0 });

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    (async () => {
      try {
        const [bld, unts] = await Promise.all([
          fetchPropertyById(buildingId),
          fetchUnitsByBuilding(buildingId),
        ]);
        setBuilding(bld);
        setUnits(unts || []);

        const { data: ownerData } = await supabase
          .from('property_owners')
          .select('ownership_percentage, is_primary, person:person_id (first_name, last_name)')
          .eq('entity_type', 'building')
          .eq('entity_id', buildingId);
        setOwners(ownerData || []);

        const { data: photoData } = await supabase
          .from('photos')
          .select('storage_path, caption, is_cover, sort_order')
          .eq('entity_type', 'building')
          .eq('entity_id', buildingId)
          .order('sort_order', { ascending: true });
        setPhotos(photoData || []);

        const { data: docData } = await supabase
          .from('documents')
          .select('title, file_name, storage_path, mime_type, file_size_bytes, doc_type, created_at')
          .eq('entity_type', 'building')
          .eq('entity_id', buildingId)
          .order('created_at', { ascending: false });
        setDocuments(docData || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [buildingId]);

  const openDocument = async (storagePath: string) => {
    try {
      const { data } = await supabase.storage
        .from('property-docs')
        .createSignedUrl(storagePath, 3600);
      if (data?.signedUrl) Linking.openURL(data.signedUrl).catch(() => {});
    } catch (e) {}
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (loading || !fontsLoaded) return (
    <View style={styles.center}>
      <ActivityIndicator color="#8B7E74" size="large" />
    </View>
  );

  if (!building) return (
    <View style={styles.center}>
      <Text style={styles.emptyText}>Building not found.</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{building.name}</Text>
        {building.community || building.city ? (
          <Text style={styles.subtitle}>
            {[building.community, building.city, building.country].filter(Boolean).join(', ')}
          </Text>
        ) : null}
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(i)}
            style={[styles.tab, activeTab === i && styles.tabActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Overview ── */}
        {activeTab === 0 && (
          <>
            {owners.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Owner{owners.length > 1 ? 's' : ''}</Text>
                {owners.map((o, i) => (
                  <View key={i} style={styles.ownerRow}>
                    <Text style={styles.ownerName}>
                      {o.person?.first_name} {o.person?.last_name}
                    </Text>
                    <Text style={styles.ownerDetail}>
                      {o.ownership_percentage}% ownership{o.is_primary ? ' · Primary' : ''}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.divider} />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Details</Text>
              {building.ref_code && <InfoRow label="Ref Code" value={building.ref_code} />}
              {building.building_type && <InfoRow label="Type" value={building.building_type} />}
              {building.community && <InfoRow label="Community" value={building.community} />}
              {building.city && <InfoRow label="City" value={building.city} />}
              {building.country && <InfoRow label="Country" value={building.country} />}
              {building.address && <InfoRow label="Address" value={building.address} />}
            </View>
          </>
        )}

        {/* ── Units ── */}
        {activeTab === 1 && (
          units.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No units</Text>
              <Text style={styles.emptySub}>Add units from the PostBuild web platform.</Text>
            </View>
          ) : (
            units.map((unit) => {
              const cfg = STATUS_CONFIG[unit.status] || STATUS_CONFIG.off_market;
              return (
                <TouchableOpacity
                  key={unit.id}
                  style={styles.unitCard}
                  onPress={() => navigation.navigate('UnitDetail', { unitId: unit.id, unitNumber: unit.unit_number })}
                  activeOpacity={0.7}
                >
                  <View style={styles.unitTop}>
                    <Text style={styles.unitNumber}>#{unit.unit_number}</Text>
                    <View style={[styles.unitStatusBadge, { backgroundColor: cfg.color + '18' }]}>
                      <Text style={[styles.unitStatusText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.unitType}>
                    {[unit.unit_type, unit.floor != null ? `Floor ${unit.floor}` : '', unit.furnished_status]
                      .filter(Boolean).join(' · ') || '—'}
                  </Text>
                  {(unit.bedrooms != null || unit.bathrooms != null || unit.size_sqm != null) && (
                    <View style={styles.unitTags}>
                      {unit.bedrooms != null && <Text style={styles.unitTag}>{unit.bedrooms} bed</Text>}
                      {unit.bathrooms != null && <Text style={styles.unitTag}>{unit.bathrooms} bath</Text>}
                      {unit.size_sqm != null && <Text style={styles.unitTag}>{unit.size_sqm} sqm</Text>}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )
        )}

        {/* ── Photos ── */}
        {activeTab === 2 && (
          photos.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No photos</Text>
              <Text style={styles.emptySub}>Upload photos from the web platform.</Text>
            </View>
          ) : (
            <View style={styles.photoGrid}>
              {photos.map((photo, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.photoItem}
                  onPress={() => setPhotoViewer({ visible: true, index: i })}
                  activeOpacity={0.85}
                >
                  <PhotoThumbnail storagePath={photo.storage_path} />
                </TouchableOpacity>
              ))}
            </View>
          )
        )}

        {/* ── Documents ── */}
        {activeTab === 3 && (
          documents.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No documents</Text>
              <Text style={styles.emptySub}>Upload documents from the web platform.</Text>
            </View>
          ) : (
            documents.map((doc, i) => (
              <TouchableOpacity
                key={i}
                style={styles.docItem}
                onPress={() => openDocument(doc.storage_path)}
                activeOpacity={0.7}
              >
                <View style={styles.docIcon}>
                  <Text style={styles.docIconText}>
                    {doc.mime_type?.includes('pdf') ? 'PDF' : doc.mime_type?.includes('image') ? 'IMG' : 'DOC'}
                  </Text>
                </View>
                <View style={styles.docInfo}>
                  <Text style={styles.docTitle} numberOfLines={1}>{doc.title || doc.file_name}</Text>
                  <Text style={styles.docMeta}>{formatFileSize(doc.file_size_bytes)} · {formatDate(doc.created_at)}</Text>
                </View>
              </TouchableOpacity>
            ))
          )
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Photo Viewer */}
      <Modal visible={photoViewer.visible} transparent animationType="fade" onRequestClose={() => setPhotoViewer({ visible: false, index: 0 })}>
        <View style={styles.viewerBg}>
          <TouchableOpacity
            style={styles.viewerClose}
            onPress={() => setPhotoViewer({ visible: false, index: 0 })}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          >
            <Text style={styles.viewerCloseText}>✕</Text>
          </TouchableOpacity>
          {photos[photoViewer.index] && <PhotoViewer storagePath={photos[photoViewer.index].storage_path} />}
        </View>
      </Modal>
    </View>
  );
}

// ── Info Row ──────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={infoStyles.row}>
      <Text style={infoStyles.label}>{label}</Text>
      <Text style={infoStyles.value}>{value}</Text>
    </View>
  );
}

const infoStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingVertical: 10,
  },
  label: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#9C9590',
    width: 110,
  },
  value: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#211F1C',
    flex: 1,
  },
});

// ── Main Styles ────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:      { flex: 1, backgroundColor: '#F5F3F0' },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: '#9C9590', marginTop: 8 },

  // Header
  header: {
    paddingTop: 20,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  backBtn: {
    marginBottom: 16,
  },
  backArrow: {
    fontSize: 22,
    color: '#6B6560',
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 24,
    color: '#211F1C',
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#6B6560',
    lineHeight: 20,
  },

  // Tabs
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E0DCD5',
    marginBottom: 4,
  },
  tab: {
    paddingVertical: 12,
    marginRight: 28,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#211F1C',
    marginBottom: -1,
  },
  tabText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#8B7E74',
  },
  tabTextActive: {
    fontFamily: 'Inter_600SemiBold',
    color: '#211F1C',
  },

  content: {
    paddingHorizontal: 24,
    paddingTop: 22,
  },

  // Sections
  section: {
    marginBottom: 4,
  },
  sectionLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: '#9C9590',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0DCD5',
    marginVertical: 22,
  },

  // Owner
  ownerRow: {
    marginBottom: 12,
  },
  ownerName: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    color: '#211F1C',
    marginBottom: 2,
  },
  ownerDetail: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B6560',
  },

  // Units
  unitCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    padding: 16,
    marginBottom: 10,
  },
  unitTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  unitNumber: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: '#211F1C',
  },
  unitStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  unitStatusText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  unitType: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B6560',
    marginBottom: 8,
  },
  unitTags: {
    flexDirection: 'row',
    gap: 6,
  },
  unitTag: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#6B6560',
    backgroundColor: '#F0EDE8',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },

  // Photos
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoItem: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    backgroundColor: '#FFFFFF',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F3F0',
  },
  viewerBg: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerClose: {
    position: 'absolute',
    top: 60,
    left: 24,
    zIndex: 10,
  },
  viewerCloseText: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  viewerImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.8,
  },

  // Documents
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    padding: 14,
    marginBottom: 8,
  },
  docIcon: {
    width: 40,
    height: 40,
    backgroundColor: '#F0EDE8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  docIconText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    color: '#6B6560',
  },
  docInfo: {
    flex: 1,
  },
  docTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#211F1C',
    marginBottom: 2,
  },
  docMeta: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#8B7E74',
  },

  // Empty
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 50,
  },
  emptyTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    color: '#211F1C',
    marginBottom: 4,
  },
  emptySub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#8B7E74',
  },
});