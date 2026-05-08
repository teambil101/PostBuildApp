import { supabase } from '../lib/supabase';

// Define types for better TypeScript support
interface LeaseWithContract {
  contract_id: string;
  rent_amount: number;
  rent_frequency: string;
  security_deposit: number;
  ejari_number: string;
  auto_renew: boolean;
  contracts: {
    currency: string;
  } | null;
}

export async function fetchProperties(workspaceId: string) {
  const { data: buildings, error } = await supabase
    .from('buildings')
    .select('id, name, building_type, community, city, country, address, ref_code')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (!buildings || buildings.length === 0) return [];

  const buildingIds = buildings.map((b: any) => b.id);
  const { data: units } = await supabase
    .from('units')
    .select('id, building_id, unit_number, unit_type, status, bedrooms, bathrooms, size_sqm, floor, furnished_status')
    .in('building_id', buildingIds);

  return buildings.map((b: any) => ({
    ...b,
    units: (units ?? []).filter((u: any) => u.building_id === b.id),
  }));
}

export async function fetchPropertyById(buildingId: string) {
  const { data, error } = await supabase
    .from('buildings')
    .select('id, name, building_type, community, city, country, address, ref_code, location_url')
    .eq('id', buildingId)
    .single();
  if (error) throw error;
  return data;
}

export async function fetchUnitsByBuilding(buildingId: string) {
  const { data, error } = await supabase
    .from('units')
    .select('id, unit_number, unit_type, status, bedrooms, bathrooms, size_sqm, floor, furnished_status, asking_rent, asking_rent_currency, notes, ref_code')
    .eq('building_id', buildingId)
    .order('unit_number');
  if (error) throw error;
  return data ?? [];
}

export async function fetchTenantByUnit(unitId: string) {
  // Step 1: Get ALL leases for this unit with contract currency
  const { data: leases, error: leasesError } = await supabase
    .from('leases')
    .select('contract_id, rent_amount, rent_frequency, security_deposit, ejari_number, auto_renew, contracts:contract_id (currency)')
    .eq('unit_id', unitId);

  if (leasesError) {
    console.error('Leases error:', leasesError);
    return null;
  }

  if (!leases || leases.length === 0) {
    console.log('No leases found for unit:', unitId);
    return null;
  }

  console.log(`Found ${leases.length} lease(s) for unit`);

  // Step 2: Get contract IDs from all leases
  const contractIds = leases.map((l: any) => l.contract_id);

  // Step 3: Find the ACTIVE contract among them
  const { data: contract, error: contractError } = await supabase
    .from('contracts')
    .select('id, start_date, end_date, status')
    .in('id', contractIds)
    .eq('status', 'active')
    .maybeSingle();

  if (contractError) {
    console.error('Contract error:', contractError);
    return null;
  }

  if (!contract) {
    console.log('No active contract found for unit:', unitId);
    return null;
  }

  console.log('Found active contract:', contract.id);

  // Step 4: Find the lease that belongs to this active contract
  const activeLease: any = leases.find((l: any) => l.contract_id === contract.id);
  if (!activeLease) {
    console.log('Active contract has no matching lease');
    return null;
  }

  // Step 5: Get currency from the contract (via the joined data)
  // Fix: Access currency from contracts array or object
  let currency = 'USD';
  if (activeLease.contracts) {
    // Handle both array and object cases
    if (Array.isArray(activeLease.contracts) && activeLease.contracts.length > 0) {
      currency = activeLease.contracts[0]?.currency || 'USD';
    } else if (activeLease.contracts.currency) {
      currency = activeLease.contracts.currency;
    }
  }
  console.log('Currency from contract:', currency);

  // Step 6: Get the tenant party
  const { data: party, error: partyError } = await supabase
    .from('contract_parties')
    .select('person_id, role')
    .eq('contract_id', contract.id)
    .eq('role', 'tenant')
    .maybeSingle();

  if (partyError) {
    console.error('Party error:', partyError);
    return null;
  }

  if (!party) {
    console.log('No tenant party found for contract:', contract.id);
    return null;
  }

  // Step 7: Get person details
  const { data: person, error: personError } = await supabase
    .from('people')
    .select('id, first_name, last_name, email, phone')
    .eq('id', party.person_id)
    .maybeSingle();

  if (personError) {
    console.error('Person error:', personError);
    return null;
  }

  if (!person) {
    console.log('No person found for ID:', party.person_id);
    return null;
  }

  console.log('Found tenant:', person.first_name, person.last_name);

  // Step 8: Return combined data with currency from contract
  return {
    id: person.id,
    first_name: person.first_name,
    last_name: person.last_name,
    email: person.email,
    phone: person.phone,
    full_name: `${person.first_name ?? ''} ${person.last_name ?? ''}`.trim(),
    // Lease details
    rent_amount: activeLease.rent_amount,
    rent_frequency: activeLease.rent_frequency,
    security_deposit: activeLease.security_deposit,
    ejari_number: activeLease.ejari_number,
    auto_renew: activeLease.auto_renew,
    currency: currency, // Currency from contracts table
    // Contract details
    start_date: contract.start_date,
    end_date: contract.end_date,
    contract_status: contract.status,
  };
}

export async function fetchDocuments(entityType: string, entityId: string) {
  const { data } = await supabase
    .from('documents')
    .select('id, file_name, doc_type, title, mime_type, storage_path, created_at')
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('created_at', { ascending: false });

  if (!data || data.length === 0) return [];

  const withUrls = await Promise.all(
    data.map(async (doc: any) => {
      const { data: urlData } = await supabase.storage
        .from('property-docs')
        .createSignedUrl(doc.storage_path, 3600);
      return { ...doc, signed_url: urlData?.signedUrl ?? null };
    })
  );

  return withUrls;
}

export async function fetchServiceRequestsByUnit(unitId: string) {
  const { data } = await supabase
    .from('service_requests')
    .select('id, title, service_type, priority, status, created_at')
    .eq('target_id', unitId)
    .order('created_at', { ascending: false });
  return data ?? [];
}

export async function fetchDashboardStats(workspaceId: string) {
  const { data: buildings } = await supabase
    .from('buildings')
    .select('id')
    .eq('workspace_id', workspaceId);

  const buildingIds = (buildings ?? []).map((b: any) => b.id);

  const [unitsRes, serviceReqs] = await Promise.all([
    buildingIds.length > 0
      ? supabase.from('units').select('id, status').in('building_id', buildingIds)
      : { data: [] },
    supabase
      .from('service_requests')
      .select('id, title, priority, status')
      .eq('workspace_id', workspaceId)
      .in('status', ['new', 'assigned', 'in_progress']),
  ]);

  const units = unitsRes.data ?? [];
  const reqs = serviceReqs.data ?? [];

  return {
    totalBuildings: buildings?.length ?? 0,
    totalUnits: units.length,
    occupied: units.filter((u: any) => u.status === 'occupied').length,
    vacant: units.filter((u: any) => u.status === 'vacant').length,
    openRequests: reqs.length,
    openServiceRequests: reqs,
  };
}