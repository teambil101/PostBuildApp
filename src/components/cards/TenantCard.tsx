import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import { TenantRecord } from '../../types';

interface Props { tenant: TenantRecord; onPress: () => void; }

// Helper function to format currency dynamically
const formatCurrency = (amount: number | string | null | undefined, currency?: string) => {
  if (!amount) return null;
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numAmount)) return null;
  
  const currencySymbol = currency || 'USD';
  
  try {
    if (currencySymbol === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(numAmount);
    } else if (currencySymbol === 'EUR') {
      return new Intl.NumberFormat('en-DE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(numAmount);
    } else if (currencySymbol === 'GBP') {
      return new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: 'GBP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(numAmount);
    } else if (currencySymbol === 'AED') {
      return new Intl.NumberFormat('en-AE', {
        style: 'currency',
        currency: 'AED',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(numAmount);
    } else {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(numAmount);
    }
  } catch (error) {
    return `${currencySymbol} ${numAmount.toLocaleString()}`;
  }
};

// ── Helpers ───────────────────────────────────────────────────
function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function TenantCard({ tenant, onPress }: Props) {
  const [fontsLoaded] = useFonts({
    CormorantGaramond_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    IBMPlexMono_600SemiBold,
  });

  const normalizedStatus = (tenant.contract_status || tenant.lease_status)?.toLowerCase();
  const isPendingSignature = normalizedStatus === 'pending_signature';
  const isActive = normalizedStatus === 'active';

  const initials = tenant.full_name
    .split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);

  const days = daysUntil(tenant.lease_end);
  const isExpiringSoon = days !== null && days >= 0 && days <= 30;

  // Get badge text and style
  let badgeText = 'Active';
  let badgeBgColor = '#F0FDF4';
  let badgeBorderColor = '#BBF7D0';
  let badgeTextColor = '#15803D';

  if (isPendingSignature) {
    badgeText = 'Pending';
    badgeBgColor = '#FFF7ED';
    badgeBorderColor = '#FED7AA';
    badgeTextColor = '#C2410C';
  } else if (!isActive) {
    badgeText = 'Terminated';
    badgeBgColor = '#F5F3F0';
    badgeBorderColor = '#DDD9D4';
    badgeTextColor = '#6B6560';
  } else if (isExpiringSoon) {
    badgeText = `${days} days left`;
    badgeBgColor = '#FFFBEB';
    badgeBorderColor = '#FDE68A';
    badgeTextColor = '#B45309';
  }

  const formattedRent = formatCurrency(tenant.rent_amount, tenant.currency);
  const locationText = [tenant.building_name, tenant.unit_number ? `Unit ${tenant.unit_number}` : null]
    .filter(Boolean).join(' · ');

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Pending Signature Banner */}
      {isPendingSignature && (
        <View style={styles.pendingBanner}>
          <Text style={styles.pendingBannerText}>⏳ Awaiting Signature</Text>
        </View>
      )}

      {/* Card Content */}
      <View style={styles.cardContent}>
        {/* Left side - Avatar */}
        <View style={[styles.avatar, isPendingSignature && styles.avatarPending]}>
          <Text style={styles.initials}>{initials}</Text>
        </View>

        {/* Middle - Tenant Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.name}>{tenant.full_name}</Text>
          {locationText ? (
            <Text style={styles.location} numberOfLines={1}>
              {locationText}
            </Text>
          ) : null}
          
          {/* Separator Line */}
          <View style={styles.separator} />
          
          {/* Lease End Date */}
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
    borderWidth: 0.5,
    borderColor: '#DDD9D4',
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
    fontSize: 12,
    color: '#C2410C',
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
    fontFamily: 'CormorantGaramond_700Bold',
    fontSize: 18,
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
    marginBottom: 8,
  },
  separator: {
    height: 0.5,
    backgroundColor: '#F0EDE8',
    marginVertical: 6,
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
});