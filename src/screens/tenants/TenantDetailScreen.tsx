import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { supabase } from '../../lib/supabase';

type Props = {
  route: RouteProp<{ TenantDetail: { tenant: any } }, 'TenantDetail'>;
  navigation: any;
};

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    const day = d.getDate();
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return dateStr;
  }
}

function formatCurrency(amount: number | string | null | undefined, currency?: string) {
  if (!amount) return null;
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return null;
  try {
    return new Intl.NumberFormat('en-AE', {
      style: 'currency',
      currency: currency || 'AED',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${currency || 'AED'} ${num.toLocaleString()}`;
  }
}

export default function TenantDetailScreen({ route, navigation }: Props) {
  const { tenant } = route.params;

  const [personDocs, setPersonDocs] = useState<any[]>([]);
  const [leaseDetails, setLeaseDetails] = useState<any>(null);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (tenant?.person_id) {
      supabase
        .from('people_documents')
        .select('*')
        .eq('person_id', tenant.person_id)
        .then(({ data }) => setPersonDocs(data || []));
    }

    if (tenant?.contract_id) {
      Promise.all([
        supabase.from('contracts').select('start_date, end_date, currency').eq('id', tenant.contract_id).single(),
        supabase.from('leases').select('*').eq('contract_id', tenant.contract_id).single(),
      ]).then(([contractRes, leaseRes]) => {
        setLeaseDetails({
          start_date: contractRes.data?.start_date || tenant.start_date || tenant.lease_start,
          end_date: contractRes.data?.end_date || tenant.end_date || tenant.lease_end,
          currency: contractRes.data?.currency || tenant.currency,
          ...(leaseRes.data || {}),
        });
      }).catch(() => {
        setLeaseDetails({
          start_date: tenant.start_date || tenant.lease_start,
          end_date: tenant.end_date || tenant.lease_end,
          currency: tenant.currency,
          rent_amount: tenant.rent_amount,
          security_deposit: tenant.security_deposit,
          ejari_number: tenant.ejari_number,
          auto_renew: tenant.auto_renew,
        });
      });
    } else {
      setLeaseDetails({
        start_date: tenant.start_date || tenant.lease_start,
        end_date: tenant.end_date || tenant.lease_end,
        currency: tenant.currency,
        rent_amount: tenant.rent_amount,
        security_deposit: tenant.security_deposit,
        ejari_number: tenant.ejari_number,
        auto_renew: tenant.auto_renew,
      });
    }
  }, [tenant?.person_id, tenant?.contract_id]);

  if (!fontsLoaded) return (
    <View style={styles.center}>
      <ActivityIndicator color="#8B7E74" size="large" />
    </View>
  );

  const endDate = leaseDetails?.end_date || tenant?.end_date || tenant?.lease_end;
  const startDate = leaseDetails?.start_date || tenant?.start_date || tenant?.lease_start;
  const days = daysUntil(endDate);
  const isExpired = days !== null && days < 0;
  const isExpiringSoon = days !== null && days >= 0 && days <= 30;
  
  // FIXED: Status logic - pending_signature priority
  const leaseStatus = (tenant.contract_status || tenant.lease_status)?.toLowerCase();
  const isPendingSignature = leaseStatus === 'pending_signature';
  const isActive = leaseStatus === 'active';

  const openDocument = async (storagePath: string) => {
    try {
      const { data } = await supabase.storage
        .from('people-docs')
        .createSignedUrl(storagePath, 3600);
      if (data?.signedUrl) Linking.openURL(data.signedUrl).catch(() => {});
    } catch (e) {}
  };

  const formattedRent = formatCurrency(leaseDetails?.rent_amount || tenant.rent_amount, leaseDetails?.currency || tenant.currency);
  const formattedDeposit = formatCurrency(leaseDetails?.security_deposit || tenant.security_deposit, leaseDetails?.currency || tenant.currency);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F3F0" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          {/* Name + Badge in one row */}
          <View style={styles.nameRow}>
            <Text style={styles.title}>{tenant.full_name || 'Tenant'}</Text>
            
            {/* FIXED: Status Badge Logic */}
            {isPendingSignature && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>Pending Signature</Text>
              </View>
            )}
            {isActive && !isPendingSignature && isExpiringSoon && (
              <View style={styles.expiringBadge}>
                <Text style={styles.expiringBadgeText}>Expires in {days}d</Text>
              </View>
            )}
            {isActive && !isPendingSignature && !isExpiringSoon && !isExpired && (
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>Active</Text>
              </View>
            )}
            {isExpired && !isPendingSignature && (
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredBadgeText}>Expired</Text>
              </View>
            )}
            {!isActive && !isPendingSignature && !isExpired && (
              <View style={styles.terminatedBadge}>
                <Text style={styles.terminatedBadgeText}>Terminated</Text>
              </View>
            )}
          </View>

          {/* Address */}
          {tenant.building_name && (
            <Text style={styles.address}>
              {tenant.building_name}{tenant.unit_number ? ` · Unit ${tenant.unit_number}` : ''}
              {tenant.building_city ? ` · ${tenant.building_city}` : ''}
            </Text>
          )}
        </View>

        {/* Lease expiry alert */}
        {isActive && !isPendingSignature && isExpiringSoon && (
          <View style={styles.alertBox}>
            <Text style={styles.alertText}>Lease expires on {formatDate(endDate)} — {days} days remaining</Text>
          </View>
        )}
        {isExpired && !isPendingSignature && (
          <View style={[styles.alertBox, styles.alertBoxDanger]}>
            <Text style={[styles.alertText, styles.alertTextDanger]}>
              Lease expired {Math.abs(days || 0)} days ago on {formatDate(endDate)}
            </Text>
          </View>
        )}

        {/* Lease Dates */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Lease Period</Text>
          <View style={styles.leaseDatesCard}>
            <View style={styles.leaseDateBlock}>
              <Text style={styles.leaseDateValue}>{formatDate(startDate)}</Text>
              <Text style={styles.leaseDateLabel}>Start</Text>
            </View>
            <View style={styles.leaseDateDivider} />
            <View style={styles.leaseDateBlock}>
              <Text style={styles.leaseDateValue}>{formatDate(endDate)}</Text>
              <Text style={styles.leaseDateLabel}>End</Text>
            </View>
          </View>
        </View>

        {/* Financial */}
        {(formattedRent || formattedDeposit) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Financial</Text>
            <View style={styles.card}>
              {formattedRent && <InfoRow label="Annual Rent" value={formattedRent} />}
              {formattedDeposit && <InfoRow label="Security Deposit" value={formattedDeposit} />}
            </View>
          </View>
        )}

        {/* Details */}
        {(leaseDetails?.ejari_number || tenant.ejari_number || leaseDetails?.auto_renew != null || tenant.auto_renew != null) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Details</Text>
            <View style={styles.card}>
              {(leaseDetails?.ejari_number || tenant.ejari_number) && (
                <InfoRow label="Ejari Number" value={leaseDetails?.ejari_number || tenant.ejari_number} />
              )}
              {(leaseDetails?.auto_renew != null || tenant.auto_renew != null) && (
                <InfoRow label="Auto Renew" value={(leaseDetails?.auto_renew ?? tenant.auto_renew) ? 'Yes' : 'No'} />
              )}
            </View>
          </View>
        )}

        {/* Contact */}
        {(tenant.phone || tenant.email) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Contact</Text>
            <View style={styles.card}>
              {tenant.phone && <InfoRow label="Phone" value={tenant.phone} />}
              {tenant.email && <InfoRow label="Email" value={tenant.email} />}
            </View>
          </View>
        )}

        {/* ID Documents */}
        {personDocs.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>ID Documents</Text>
            {personDocs.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docItem}
                onPress={() => openDocument(doc.file_path)}
                activeOpacity={0.7}
              >
                <View style={styles.docIconBox}>
                  <Text style={styles.docIconText}>ID</Text>
                </View>
                <View style={styles.docInfo}>
                  <Text style={styles.docItemTitle}>{doc.name || doc.category}</Text>
                  <Text style={styles.docItemMeta}>{doc.category?.replace(/_/g, ' ')}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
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
    paddingVertical: 12,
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

  content: { paddingHorizontal: 24, paddingTop: 22 },

  // Header
  header: { paddingTop: 20, marginBottom: 22 },
  backBtn: { marginBottom: 18 },
  backArrow: { fontSize: 22, color: '#6B6560' },

  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 26,
    color: '#211F1C',
  },

  activeBadge: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: '#BBF7D0',
  },
  activeBadgeText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#15803D' },
  expiringBadge: {
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: '#FDE68A',
  },
  expiringBadgeText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#B45309' },
  expiredBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: '#FCA5A5',
  },
  expiredBadgeText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#B91C1C' },
  terminatedBadge: {
    backgroundColor: '#F5F3F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
  },
  terminatedBadgeText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, color: '#9C9590' },
  pendingBadge: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: '#FED7AA',
  },
  pendingBadgeText: { 
    fontFamily: 'Inter_600SemiBold', 
    fontSize: 10, 
    color: '#C2410C' 
  },

  address: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#6B6560',
    lineHeight: 20,
  },

  // Alert
  alertBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 0.5,
    borderColor: '#FDE68A',
    padding: 12,
    marginBottom: 20,
  },
  alertBoxDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  alertText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: '#B45309',
  },
  alertTextDanger: {
    color: '#B91C1C',
  },

  // Sections
  section: { marginBottom: 22 },
  sectionLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    color: '#9C9590',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },

  // Lease Dates
  leaseDatesCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  leaseDateBlock: {
    flex: 1,
    alignItems: 'center',
  },
  leaseDateValue: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: '#211F1C',
    marginBottom: 4,
  },
  leaseDateLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#9C9590',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  leaseDateDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E8E3DB',
  },

  // Card
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
    paddingHorizontal: 14,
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
  docIconBox: {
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
  docInfo: { flex: 1 },
  docItemTitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#211F1C',
    marginBottom: 2,
  },
  docItemMeta: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#8B7E74',
    textTransform: 'capitalize',
  },
});