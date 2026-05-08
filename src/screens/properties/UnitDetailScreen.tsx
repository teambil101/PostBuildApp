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
import { supabase } from '../../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_SIZE = (SCREEN_WIDTH - 56) / 2;

const TABS = ['Tenant', 'Agreement', 'Docs', 'Photos'];

function PhotoThumbnail({ storagePath, bucket }: { storagePath: string; bucket: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.storage
          .from(bucket)
          .createSignedUrl(storagePath, 3600);
        if (!cancelled && data?.signedUrl) setUrl(data.signedUrl);
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, [storagePath]);
  if (!url) return <View style={styles.photoPlaceholder}><ActivityIndicator color="#C5BFB8" size="small" /></View>;
  return <Image source={{ uri: url }} style={styles.photoImage} resizeMode="cover" />;
}

function PhotoViewer({ storagePath, bucket }: { storagePath: string; bucket: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.storage
          .from(bucket)
          .createSignedUrl(storagePath, 3600);
        if (!cancelled && data?.signedUrl) setUrl(data.signedUrl);
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, [storagePath]);
  if (!url) return <ActivityIndicator color="#FFFFFF" size="large" style={{ marginTop: 120 }} />;
  return <Image source={{ uri: url }} style={styles.viewerImage} resizeMode="contain" />;
}

export default function UnitDetailScreen({ route }: any) {
  const { unitId, unitNumber } = route.params;

  const [tenant, setTenant] = useState<any>(null);
  const [leaseData, setLeaseData] = useState<any>(null);
  const [contractData, setContractData] = useState<any>(null);
  const [contractStatus, setContractStatus] = useState<string | null>(null);
  const [occupants, setOccupants] = useState<any[]>([]);
  const [personDocs, setPersonDocs] = useState<any[]>([]);
  const [agreementDocs, setAgreementDocs] = useState<any[]>([]);
  const [otherDocs, setOtherDocs] = useState<any[]>([]);
  const [unitPhotos, setUnitPhotos] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [photoViewer, setPhotoViewer] = useState<{ visible: boolean; storagePath: string; bucket: string }>({ visible: false, storagePath: '', bucket: '' });

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    (async () => {
      try {
        const { data: leases, error: leaseError } = await supabase
  .from('leases')
  .select('*, units!leases_unit_id_fkey(building_id)')
  .eq('unit_id', unitId)
  .order('created_at', { ascending: false });

if (leaseError) console.error('Lease fetch error:', leaseError);

// Saare contract IDs nikalo
const allContractIds = leases?.map((l: any) => l.contract_id).filter(Boolean) || [];

let lease = null;
if (allContractIds.length > 0) {
  const { data: allContracts } = await supabase
    .from('contracts')
    .select('id, status')
    .in('id', allContractIds);

const STATUS_PRIORITY: Record<string, number> = { active: 0 };

  // active ya pending wala best contract dhundo, terminated ignore
  const bestContract = allContracts
    ?.filter((c: any) => STATUS_PRIORITY[c.status] !== undefined)
    .sort((a: any, b: any) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status])[0];

  lease = leases?.find((l: any) => l.contract_id === bestContract?.id) ?? null;
}

        if (lease) {
          setLeaseData(lease);

          const { data: contracts, error: contractError } = await supabase
            .from('contracts')
            .select('*')
            .eq('id', lease.contract_id)
            .single();

          if (contractError) console.error('Contract fetch error:', contractError);

          if (contracts) {
            setContractData(contracts);
            setContractStatus(contracts.status ?? null);

            const { data: parties } = await supabase
              .from('contract_parties')
              .select('*')
              .eq('contract_id', contracts.id)
              .eq('role', 'tenant')
              .eq('is_primary', true);

            const tenantParty = parties?.[0];

            if (tenantParty?.person_id) {
              const { data: people } = await supabase
                .from('people')
                .select('*')
                .eq('id', tenantParty.person_id)
                .single();

              if (people) {
                setTenant(people);

                const { data: pDocs } = await supabase
                  .from('people_documents')
                  .select('*')
                  .eq('person_id', people.id);
                setPersonDocs(pDocs || []);
              }
            }

            const buildingId = lease?.units?.building_id || null;
            const filters = [
              `and(entity_type.eq.contract,entity_id.eq.${contracts.id})`,
              `and(entity_type.eq.unit,entity_id.eq.${unitId})`,
            ];
            if (buildingId) {
              filters.push(`and(entity_type.eq.building,entity_id.eq.${buildingId})`);
            }

            const { data: allDocs } = await supabase
              .from('documents')
              .select('*')
              .or(filters.join(','))
              .order('created_at', { ascending: false });

            setAgreementDocs((allDocs || []).filter(d => d.entity_type === 'contract'));
            setOtherDocs((allDocs || []).filter(d => d.entity_type !== 'contract'));
          }

          const { data: occData } = await supabase
            .from('lease_occupants')
            .select('*')
            .eq('contract_id', lease.contract_id);

          if (occData && occData.length > 0) {
            const occWithPeople = await Promise.all(
              occData.map(async (o) => {
                if (o.person_id) {
                  const { data: p } = await supabase
                    .from('people')
                    .select('first_name, last_name, phone, email')
                    .eq('id', o.person_id)
                    .single();
                  return { ...o, person: p };
                }
                return o;
              })
            );
            setOccupants(occWithPeople);
          }
        }

        const { data: photos } = await supabase
          .from('photos')
          .select('storage_path, caption')
          .eq('entity_type', 'unit')
          .eq('entity_id', unitId)
          .order('sort_order', { ascending: true });
        setUnitPhotos(photos || []);
      } catch (e) {
        console.error('Full error:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [unitId]);

  const openDocument = async (storagePath: string, bucket: string) => {
    try {
      const { data } = await supabase.storage
        .from(bucket)
        .createSignedUrl(storagePath, 3600);
      if (data?.signedUrl) Linking.openURL(data.signedUrl).catch(() => {});
    } catch (e) {}
  };

  const formatCurrency = (amount: number | null, currency: string = 'AED') => {
    if (!amount && amount !== 0) return '—';
    try {
      return new Intl.NumberFormat('en-AE', {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      return `${currency} ${amount?.toLocaleString()}`;
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const rentFrequencyLabel: Record<string, string> = {
    '1_payment': 'Yearly',
    '2_payments': 'Bi-annually',
    '4_payments': 'Quarterly',
    '12_payments': 'Monthly',
  };

  if (loading || !fontsLoaded) return (
    <View style={styles.center}>
      <ActivityIndicator color="#8B7E74" size="large" />
    </View>
  );

  const l = leaseData;
  const c = contractData;
  const isPendingSignature = contractStatus?.toLowerCase() === 'pending_signature';
  const isActive = contractStatus?.toLowerCase() === 'active';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <View style={styles.header}>
        <Text style={styles.title}>Unit {unitNumber}</Text>
        {tenant && (
          <Text style={styles.subtitle}>{tenant.first_name} {tenant.last_name}</Text>
        )}
      </View>

      {/* ── Status Banner ── */}
      {isPendingSignature && (
        <View style={styles.pendingBanner}>
          <Text style={styles.pendingBannerText}>⏳  Awaiting Signature</Text>
        </View>
      )}
      {isActive && (
        <View style={styles.activeBanner}>
          <Text style={styles.activeBannerText}>✓  Active</Text>
        </View>
      )}

      <View style={styles.tabsRow}>
        {TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(i)}
            style={[styles.tab, activeTab === i && styles.tabActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]} numberOfLines={1}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Tenant Tab ── */}
        {activeTab === 0 && (
          !tenant ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No active tenant</Text>
              <Text style={styles.emptySub}>This unit is currently vacant.</Text>
            </View>
          ) : (
            <>
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Tenant</Text>
                <View style={styles.card}>
                  <InfoRow label="Name" value={`${tenant.first_name || ''} ${tenant.last_name || ''}`} />
                  {tenant.email && <InfoRow label="Email" value={tenant.email} />}
                  {tenant.phone && <InfoRow label="Phone" value={tenant.phone} />}
                </View>
              </View>

              {l && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Lease</Text>
                  <View style={styles.card}>
                    {c?.contract_number && <InfoRow label="Contract" value={c.contract_number} />}
                    <InfoRow label="Start Date" value={formatDate(c?.start_date)} />
                    <InfoRow label="End Date" value={formatDate(c?.end_date)} />
                    <InfoRow label="Rent" value={`${formatCurrency(l.rent_amount, c?.currency)} (${rentFrequencyLabel[l.rent_frequency] || l.rent_frequency || '—'})`} />
                    {l.rent_free_days > 0 && <InfoRow label="Rent-Free Days" value={`${l.rent_free_days} days`} />}
                    <InfoRow label="Security Deposit" value={formatCurrency(l.security_deposit, c?.currency)} />
                    {l.security_deposit_held_by && <InfoRow label="Deposit Held By" value={l.security_deposit_held_by === 'pm_company' ? 'PM Company' : 'Landlord'} />}
                    {l.grace_period_days > 0 && <InfoRow label="Grace Period" value={`${l.grace_period_days} days`} />}
                    {l.commission_amount > 0 && (
                      <InfoRow label="Commission" value={`${formatCurrency(l.commission_amount, c?.currency)} (paid by ${l.commission_paid_by || '—'})`} />
                    )}
                    {l.payment_method && <InfoRow label="Payment Method" value={l.payment_method.replace(/_/g, ' ')} />}
                    {l.number_of_cheques > 0 && <InfoRow label="Cheques" value={`${l.number_of_cheques}`} />}
                    {l.ejari_number && <InfoRow label="Ejari Number" value={l.ejari_number} />}
                    {l.ejari_registered_date && <InfoRow label="Ejari Registered" value={formatDate(l.ejari_registered_date)} />}
                    {l.termination_notice_days > 0 && <InfoRow label="Termination Notice" value={`${l.termination_notice_days} days`} />}
                    {l.early_termination_penalty && <InfoRow label="Early Termination" value={l.early_termination_penalty} />}
                    {l.auto_renew !== null && l.auto_renew !== undefined && <InfoRow label="Auto Renew" value={l.auto_renew ? 'Yes' : 'No'} />}
                    {l.renewal_notice_days > 0 && <InfoRow label="Renewal Notice" value={`${l.renewal_notice_days} days`} />}
                    {c?.notes ? <InfoRow label="Notes" value={c.notes} /> : null}
                    {l.scope_notes ? <InfoRow label="Scope Notes" value={l.scope_notes} /> : null}
                  </View>
                </View>
              )}

              {occupants.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Other Occupants</Text>
                  <View style={styles.card}>
                    {occupants.map((o, i) => (
                      <View key={i} style={[styles.occupantRow, i === occupants.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }]}>
                        <Text style={styles.occupantName}>{o.person?.first_name || ''} {o.person?.last_name || ''}</Text>
                        <Text style={styles.occupantDetail}>{o.relationship || 'Occupant'}{o.is_minor ? ' · Minor' : ''}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {personDocs.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>ID Documents</Text>
                  {personDocs.map((doc) => (
                    <TouchableOpacity
                      key={doc.id}
                      style={styles.docItem}
                      onPress={() => openDocument(doc.file_path, 'people-docs')}
                      activeOpacity={0.7}
                    >
                      <View style={styles.docIconBox}><Text style={styles.docIconText}>ID</Text></View>
                      <View style={styles.docInfo}>
                        <Text style={styles.docItemTitle}>{doc.name || doc.category}</Text>
                        <Text style={styles.docItemMeta}>{doc.category?.replace(/_/g, ' ')}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )
        )}

        {/* ── Agreement Tab ── */}
        {activeTab === 1 && (
          agreementDocs.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No agreement</Text>
              <Text style={styles.emptySub}>The lease agreement will appear here.</Text>
            </View>
          ) : (
            agreementDocs.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docItem}
                onPress={() => openDocument(doc.storage_path, 'property-docs')}
                activeOpacity={0.7}
              >
                <View style={styles.docIconBox}><Text style={styles.docIconText}>PDF</Text></View>
                <View style={styles.docInfo}>
                  <Text style={styles.docItemTitle} numberOfLines={1}>{doc.title || doc.file_name || 'Lease Agreement'}</Text>
                  <Text style={styles.docItemMeta}>Contract</Text>
                </View>
              </TouchableOpacity>
            ))
          )
        )}

        {/* ── Docs Tab ── */}
        {activeTab === 2 && (
          otherDocs.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No documents</Text>
              <Text style={styles.emptySub}>Uploaded documents will appear here.</Text>
            </View>
          ) : (
            otherDocs.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docItem}
                onPress={() => openDocument(doc.storage_path, 'property-docs')}
                activeOpacity={0.7}
              >
                <View style={styles.docIconBox}>
                  <Text style={styles.docIconText}>
                    {doc.mime_type?.includes('pdf') ? 'PDF' : 'DOC'}
                  </Text>
                </View>
                <View style={styles.docInfo}>
                  <Text style={styles.docItemTitle} numberOfLines={1}>{doc.title || doc.file_name}</Text>
                  <Text style={styles.docItemMeta}>{doc.entity_type === 'unit' ? 'Unit' : doc.entity_type === 'building' ? 'Building' : 'Document'}</Text>
                </View>
              </TouchableOpacity>
            ))
          )
        )}

        {/* ── Photos Tab ── */}
        {activeTab === 3 && (
          unitPhotos.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No photos</Text>
              <Text style={styles.emptySub}>Unit photos will appear here.</Text>
            </View>
          ) : (
            <View style={styles.photoGrid}>
              {unitPhotos.map((photo, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.photoItem}
                  onPress={() => setPhotoViewer({ visible: true, storagePath: photo.storage_path, bucket: 'property-photos' })}
                  activeOpacity={0.85}
                >
                  <PhotoThumbnail storagePath={photo.storage_path} bucket="property-photos" />
                </TouchableOpacity>
              ))}
            </View>
          )
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={photoViewer.visible} transparent animationType="fade" onRequestClose={() => setPhotoViewer({ visible: false, storagePath: '', bucket: '' })}>
        <View style={styles.viewerBg}>
          <TouchableOpacity
            style={styles.viewerClose}
            onPress={() => setPhotoViewer({ visible: false, storagePath: '', bucket: '' })}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          >
            <Text style={styles.viewerCloseText}>✕</Text>
          </TouchableOpacity>
          <PhotoViewer storagePath={photoViewer.storagePath} bucket={photoViewer.bucket} />
        </View>
      </Modal>
    </View>
  );
}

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
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#F0EDE8',
    gap: 12,
  },
  label: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#8B7E74',
    flexShrink: 0,
  },
  value: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: '#211F1C',
    textAlign: 'right',
    flex: 1,
  },
});

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F5F3F0' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },

  header: { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 20 },
  backBtn: { marginBottom: 14 },
  backArrow: { fontSize: 22, color: '#6B6560' },
  title: { fontFamily: 'Inter_600SemiBold', fontSize: 24, color: '#211F1C', marginBottom: 2 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, color: '#6B6560' },

  // Status banners
  pendingBanner: {
    backgroundColor: '#FFF7ED',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#FED7AA',
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginBottom: 4,
  },
  pendingBannerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: '#C2410C',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  activeBanner: {
    backgroundColor: '#F0FDF4',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#BBF7D0',
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginBottom: 4,
  },
  activeBannerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: '#15803D',
    textAlign: 'center',
    letterSpacing: 0.2,
  },

  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E0DCD5',
    marginBottom: 4,
  },
  tab: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabActive: {
    borderBottomColor: '#211F1C',
  },
  tabText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: '#8B7E74',
  },
  tabTextActive: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    color: '#211F1C',
  },

  content: { paddingHorizontal: 24, paddingTop: 22 },

  section: { marginBottom: 22 },
  sectionLabel: { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#9C9590', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 0.5, borderColor: '#DDD9D4', paddingHorizontal: 14 },

  occupantRow: { paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: '#F0EDE8' },
  occupantName: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#211F1C', marginBottom: 2 },
  occupantDetail: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#8B7E74' },

  docItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 0.5, borderColor: '#DDD9D4', padding: 14, marginBottom: 8 },
  docIconBox: { width: 40, height: 40, backgroundColor: '#F0EDE8', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  docIconText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#6B6560' },
  docInfo: { flex: 1 },
  docItemTitle: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#211F1C', marginBottom: 2 },
  docItemMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#8B7E74', textTransform: 'capitalize' },

  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoItem: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderWidth: 0.5, borderColor: '#DDD9D4', backgroundColor: '#FFFFFF' },
  photoImage: { width: '100%', height: '100%' },
  photoPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },
  viewerBg: { flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' },
  viewerClose: { position: 'absolute', top: 60, left: 24, zIndex: 10 },
  viewerCloseText: { fontSize: 28, color: '#FFFFFF' },
  viewerImage: { width: SCREEN_WIDTH, height: SCREEN_WIDTH * 0.8 },

  emptyWrap: { alignItems: 'center', paddingTop: 50 },
  emptyTitle: { fontFamily: 'Inter_500Medium', fontSize: 15, color: '#211F1C', marginBottom: 4 },
  emptySub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#8B7E74' },
});