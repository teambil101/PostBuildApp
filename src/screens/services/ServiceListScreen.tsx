import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, TextInput, ActivityIndicator, Alert, StatusBar,
  Modal, FlatList,
} from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useWorkspace } from '../../hooks/useWorkspace';
import { supabase } from '../../lib/supabase';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  if (days  < 7)   return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

const STATUS_CONFIG: Record<string, { bg: string; text: string; dot: string }> = {
  open:        { bg: '#F0EDE8', text: '#3A3835', dot: '#6B6560' },
  scheduled:   { bg: '#FFFBEB', text: '#B45309', dot: '#D97706' },
  in_progress: { bg: '#EFF6FF', text: '#1D4ED8', dot: '#3B82F6' },
  blocked:     { bg: '#FEF2F2', text: '#B91C1C', dot: '#DC2626' },
  completed:   { bg: '#F0FDF4', text: '#15803D', dot: '#16A34A' },
  cancelled:   { bg: '#F5F3F0', text: '#9C9590', dot: '#C5BFB8' },
};

function getLocationLabel(req: any): string {
  const parts: string[] = [];
  if (req.building?.name) parts.push(req.building.name);
  if (req.unit?.unit_number) parts.push(`Unit ${req.unit.unit_number}`);
  return parts.join(' · ');
}

export default function ServiceListScreen() {
  const { workspaceId } = useWorkspace();

  const [catalog, setCatalog] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [personId, setPersonId] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [preSelected, setPreSelected] = useState<any>(null);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('persons').select('id').eq('auth_user_id', user.id).maybeSingle();
      if (data) setPersonId(data.id);
    })();
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const { data, error } = await supabase
        .from('service_catalog')
        .select('id, code, name, description, category, is_workflow, default_delivery')
        .eq('is_active', true)
        .or(`is_marketplace.eq.true,workspace_id.eq.${workspaceId}`)
        .order('category');
      if (error) throw error;
      setCatalog(data ?? []);
    } catch (e) { console.error(e); }
    finally { setLoadingCatalog(false); }
  }, [workspaceId]);

  const loadRequests = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const { data: rawRequests, error } = await supabase
        .from('service_requests')
        .select('id, request_number, title, category, status, priority, created_at, target_type, target_id')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (!rawRequests?.length) { setRequests([]); return; }

      const unitIds = rawRequests.filter(r => r.target_type === 'unit').map(r => r.target_id);
      const buildingIds = rawRequests.filter(r => r.target_type === 'building').map(r => r.target_id);

      const [unitsRes, buildingsRes] = await Promise.all([
        unitIds.length ? supabase.from('units').select('id, unit_number, building:buildings(id, name)').in('id', unitIds) : Promise.resolve({ data: [] as any[] }),
        buildingIds.length ? supabase.from('buildings').select('id, name').in('id', buildingIds) : Promise.resolve({ data: [] as any[] }),
      ]);

      const unitMap = new Map((unitsRes.data ?? []).map((u: any) => [u.id, u]));
      const buildingMap = new Map((buildingsRes.data ?? []).map((b: any) => [b.id, b]));

      const enriched = rawRequests.map(r => {
        let building: any = null;
        let unit: any = null;
        if (r.target_type === 'unit') {
          const u: any = unitMap.get(r.target_id);
          if (u) { unit = { id: u.id, unit_number: u.unit_number }; building = u.building ?? null; }
        } else if (r.target_type === 'building') {
          const b: any = buildingMap.get(r.target_id);
          if (b) building = { id: b.id, name: b.name };
        }
        return { ...r, building, unit };
      });
      setRequests(enriched);
    } catch (e) { console.error(e); }
    finally { setLoadingRequests(false); }
  }, [workspaceId]);

  const loadUnits = useCallback(async () => {
    if (!workspaceId) return;
    const { data, error } = await supabase
      .from('units')
      .select('id, unit_number, building_id, workspace_id')
      .eq('workspace_id', workspaceId)
      .order('unit_number');
    if (error) return;
    const buildingIds = [...new Set((data ?? []).map((u: any) => u.building_id).filter(Boolean))];
    let buildingMap: Record<string, string> = {};
    if (buildingIds.length > 0) {
      const { data: buildings } = await supabase.from('buildings').select('id, name').in('id', buildingIds);
      (buildings ?? []).forEach((b: any) => { buildingMap[b.id] = b.name; });
    }
    setUnits((data ?? []).map((u: any) => ({
      ...u,
      building_name: u.building_id ? (buildingMap[u.building_id] ?? '') : '',
    })));
  }, [workspaceId]);

  useEffect(() => {
    if (workspaceId) { loadCatalog(); loadRequests(); loadUnits(); }
  }, [workspaceId]);

  // Flatten catalog — no grouping, just a simple list
  const sortedCatalog = [...catalog].sort((a, b) =>
    (a.category || '').localeCompare(b.category || '') || (a.name || '').localeCompare(b.name || '')
  );

  if (!fontsLoaded) return (
    <View style={styles.center}>
      <ActivityIndicator color="#8B7E74" size="large" />
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.appLabel}>POST BUILD</Text>
          <Text style={styles.pageTitle}>Services</Text>
        </View>

        {/* Request a Service */}
        <Text style={styles.sectionTitle}>Request a Service</Text>

        {loadingCatalog ? (
          <ActivityIndicator color="#8B7E74" style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.servicesList}>
            {sortedCatalog.map((item: any) => (
              <TouchableOpacity
                key={item.id}
                style={styles.serviceCard}
                activeOpacity={0.7}
                onPress={() => { setPreSelected(item); setSheetVisible(true); }}
              >
                <View style={styles.serviceInfo}>
                  <Text style={styles.serviceName}>{item.name}</Text>
                  <Text style={styles.serviceCategory}>{item.category?.replace(/_/g, ' ') || 'General'}</Text>
                </View>
                <Text style={styles.serviceArrow}>›</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Divider */}
        <View style={styles.divider} />

        {/* My Requests */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Requests</Text>
          {!loadingRequests && <Text style={styles.sectionCount}>{requests.length}</Text>}
        </View>

        {loadingRequests ? (
          <ActivityIndicator color="#8B7E74" style={{ marginVertical: 20 }} />
        ) : requests.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>No requests yet</Text>
            <Text style={styles.emptySub}>Your service requests will appear here.</Text>
          </View>
        ) : (
          requests.map((req) => {
            const cfg = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.open;
            const locationLabel = getLocationLabel(req);
            return (
              <View key={req.id} style={styles.reqCard}>
                <View style={styles.reqLeft}>
                  <View style={[styles.reqDot, { backgroundColor: cfg.dot }]} />
                  <View style={styles.reqInfo}>
                    <Text style={styles.reqTitle} numberOfLines={1}>{req.title}</Text>
                    {locationLabel ? <Text style={styles.reqLocation}>{locationLabel}</Text> : null}
                    <Text style={styles.reqMeta}>{req.request_number} · {timeAgo(req.created_at)}</Text>
                  </View>
                </View>
                <View style={[styles.reqStatus, { backgroundColor: cfg.bg }]}>
                  <Text style={[styles.reqStatusText, { color: cfg.text }]}>
                    {req.status.replace(/_/g, ' ')}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {sheetVisible && (
        <RequestSheet
          service={preSelected}
          units={units}
          personId={personId}
          onClose={() => { setSheetVisible(false); setPreSelected(null); }}
          onSuccess={() => { setSheetVisible(false); setPreSelected(null); loadRequests(); }}
        />
      )}
    </View>
  );
}

function RequestSheet({ onClose, service, units, personId, onSuccess }: {
  onClose: () => void;
  service: any;
  units: any[];
  personId: string | null;
  onSuccess: () => void;
}) {
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);

  const selectedUnit = units.find(u => u.id === selectedUnitId);
  const selectedUnitLabel = selectedUnit
    ? (selectedUnit.building_name ? `${selectedUnit.building_name} · ${selectedUnit.unit_number}` : selectedUnit.unit_number)
    : 'Select a unit';

  const submit = async () => {
    if (!selectedUnitId) { Alert.alert('Unit Required', 'Please select a unit first.'); return; }
    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('create_service_request_from_catalog', {
        p_catalog_id: service.id,
        p_target_type: 'unit',
        p_target_id: selectedUnitId,
        p_priority: 'normal',
        p_source: 'tenant_portal',
        p_description: notes.trim() || null,
        p_bill_to_mode: 'landlord_only',
        p_landlord_share_percent: 100,
        p_tenant_share_percent: 0,
        p_auto_invite_vendors: false,
        p_requested_by_person_id: personId ?? null,
      });
      if (error) { Alert.alert('Error', error.message); return; }
      Alert.alert('Submitted', `"${service.name}" request submitted.`);
      onSuccess();
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Something went wrong.');
    } finally { setSubmitting(false); }
  };

  return (
    <View style={sheet.overlay}>
      <TouchableOpacity style={sheet.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={sheet.box}>
        <View style={sheet.handle} />
        <Text style={sheet.title}>{service?.name}</Text>
        {service?.description ? <Text style={sheet.desc}>{service.description}</Text> : null}

        <Text style={sheet.label}>Unit</Text>
        <TouchableOpacity style={sheet.dropdown} onPress={() => setDropdownVisible(true)} activeOpacity={0.7}>
          <Text style={[sheet.dropdownText, !selectedUnitId && sheet.placeholder]}>{selectedUnitLabel}</Text>
          <Text style={sheet.arrow}>▼</Text>
        </TouchableOpacity>

        <Modal visible={dropdownVisible} transparent animationType="fade" onRequestClose={() => setDropdownVisible(false)}>
          <TouchableOpacity style={sheet.modalOverlay} activeOpacity={1} onPress={() => setDropdownVisible(false)}>
            <View style={sheet.modalBox}>
              <View style={sheet.modalHeader}>
                <Text style={sheet.modalTitle}>Select Unit</Text>
                <TouchableOpacity onPress={() => setDropdownVisible(false)}>
                  <Text style={sheet.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={units}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => {
                  const label = item.building_name ? `${item.building_name} · ${item.unit_number}` : item.unit_number;
                  return (
                    <TouchableOpacity
                      style={[sheet.modalItem, selectedUnitId === item.id && sheet.modalItemActive]}
                      onPress={() => { setSelectedUnitId(item.id); setDropdownVisible(false); }}
                    >
                      <Text style={[sheet.modalItemText, selectedUnitId === item.id && sheet.modalItemTextActive]}>{label}</Text>
                      {selectedUnitId === item.id && <Text style={sheet.check}>✓</Text>}
                    </TouchableOpacity>
                  );
                }}
                style={{ maxHeight: 350 }}
              />
            </View>
          </TouchableOpacity>
        </Modal>

        <Text style={[sheet.label, { marginTop: 18 }]}>Notes</Text>
        <TextInput
          style={sheet.input}
          placeholder="Anything the maintenance team should know?"
          placeholderTextColor="#9C9590"
          multiline
          value={notes}
          onChangeText={setNotes}
        />

        <View style={sheet.btnRow}>
          <TouchableOpacity style={sheet.cancelBtn} onPress={onClose} activeOpacity={0.7}>
            <Text style={sheet.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[sheet.submitBtn, submitting && { opacity: 0.6 }]} onPress={submit} disabled={submitting} activeOpacity={0.8}>
            {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={sheet.submitText}>Submit</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const sheet = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 999 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  box: { backgroundColor: '#FFFFFF', padding: 24, paddingBottom: 40, borderTopWidth: 0.5, borderColor: '#DDD9D4' },
  handle: { width: 36, height: 4, backgroundColor: '#DDD9D4', alignSelf: 'center', marginBottom: 20 },
  title: { fontFamily: 'Inter_600SemiBold', fontSize: 18, color: '#211F1C', marginBottom: 4 },
  desc: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#6B6560', marginBottom: 20 },
  label: { fontFamily: 'Inter_500Medium', fontSize: 11, color: '#9C9590', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  dropdown: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F5F3F0', borderWidth: 0.5, borderColor: '#DDD9D4',
    paddingHorizontal: 14, paddingVertical: 13,
  },
  dropdownText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#211F1C', flex: 1 },
  placeholder: { color: '#9C9590' },
  arrow: { fontSize: 10, color: '#6B6560', marginLeft: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: '#FFFFFF', width: '88%', maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 0.5, borderBottomColor: '#F0EDE8' },
  modalTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 15, color: '#211F1C' },
  modalClose: { fontSize: 18, color: '#6B6560', padding: 4 },
  modalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 0.5, borderBottomColor: '#F0EDE8' },
  modalItemActive: { backgroundColor: '#F5F3F0' },
  modalItemText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: '#211F1C', flex: 1 },
  modalItemTextActive: { fontFamily: 'Inter_600SemiBold' },
  check: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: '#15803D', marginLeft: 10 },
  input: {
    fontFamily: 'Inter_400Regular', fontSize: 14, color: '#211F1C',
    backgroundColor: '#F5F3F0', borderWidth: 0.5, borderColor: '#DDD9D4',
    padding: 14, minHeight: 80, textAlignVertical: 'top', marginBottom: 22,
  },
  btnRow: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', backgroundColor: '#F5F3F0', borderWidth: 0.5, borderColor: '#DDD9D4' },
  cancelText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#6B6560' },
  submitBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', backgroundColor: '#211F1C' },
  submitText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: '#FFFFFF' },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F3F0' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F3F0' },
  scroll: { padding: 24, paddingBottom: 48 },

  header: { paddingTop: 56, paddingBottom: 24 },
  appLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 2, color: '#9C9590', marginBottom: 6 },
  pageTitle: { fontFamily: 'Inter_700Bold', fontSize: 26, color: '#211F1C' },

  sectionTitle: { fontFamily: 'Inter_500Medium', fontSize: 12, color: '#9C9590', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionCount: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#9C9590' },

  // Services list - flat, no grouping headers
  servicesList: { gap: 8 },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    padding: 16,
  },
  serviceInfo: { flex: 1, marginRight: 8 },
  serviceName: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#211F1C', marginBottom: 3 },
  serviceCategory: { fontFamily: 'Inter_400Regular', fontSize: 11, color: '#9C9590', textTransform: 'uppercase', letterSpacing: 0.4 },
  serviceArrow: { fontSize: 20, color: '#C5BFB8' },

  divider: { height: 1, backgroundColor: '#E8E3DB', marginVertical: 24 },

  // Requests
  reqCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    padding: 14,
    marginBottom: 8,
  },
  reqLeft: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, marginRight: 10 },
  reqDot: { width: 6, height: 6, marginTop: 6, marginRight: 10 },
  reqInfo: { flex: 1 },
  reqTitle: { fontFamily: 'Inter_500Medium', fontSize: 14, color: '#211F1C', marginBottom: 3 },
  reqLocation: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#6B6560', marginBottom: 2 },
  reqMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, color: '#9C9590' },
  reqStatus: { paddingHorizontal: 8, paddingVertical: 4 },
  reqStatusText: { fontFamily: 'Inter_500Medium', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.3 },

  emptyWrap: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontFamily: 'Inter_500Medium', fontSize: 15, color: '#211F1C', marginBottom: 4 },
  emptySub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#8B7E74' },
});