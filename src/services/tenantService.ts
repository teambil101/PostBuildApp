// src/services/tenantService.ts

import { supabase } from '../lib/supabase';

interface ContractData {
  currency: string;
  status: string;
  start_date: string;
  end_date: string;
}

export async function fetchTenants(workspaceId: string): Promise<any[]> {
  // ✅ Step 1: Get leases (with currency from contracts join)
  const { data: leases, error: leasesError } = await supabase
    .from('leases')
    .select('contract_id, unit_id, rent_amount, rent_frequency, workspace_id, contracts!leases_contract_id_fkey (currency, status, start_date, end_date)')
    .eq('workspace_id', workspaceId);

  if (leasesError) throw leasesError;
  if (!leases || leases.length === 0) return [];

  const contractIds = leases.map((l: any) => l.contract_id);
  const unitIds = [...new Set(leases.map((l: any) => l.unit_id))];

  // ✅ Step 2: Get contract_parties (tenant only)
  const { data: parties, error: partiesError } = await supabase
    .from('contract_parties')
    .select('id, contract_id, person_id, role, is_primary')
    .in('contract_id', contractIds)
    .eq('role', 'tenant');

  if (partiesError) throw partiesError;
  if (!parties || parties.length === 0) return [];

  const personIds = [...new Set(parties.map((p: any) => p.person_id))];

  // ✅ Step 3: Get people
  const { data: people, error: peopleError } = await supabase
    .from('people')
    .select('id, first_name, last_name, email, phone, avatar_url')
    .in('id', personIds);

  if (peopleError) throw peopleError;

  // ✅ Step 4: Get units
  const { data: units, error: unitsError } = await supabase
    .from('units')
    .select('id, unit_number, building_id')
    .in('id', unitIds);

  if (unitsError) throw unitsError;

  // ✅ Step 5: Get buildings
  const buildingIds = [...new Set((units ?? []).map((u: any) => u.building_id))];

  const { data: buildings, error: buildingsError } = await supabase
    .from('buildings')
    .select('id, name, address, city')
    .in('id', buildingIds);

  if (buildingsError) throw buildingsError;

  // ✅ Step 6: Stitch everything
  const records: any[] = [];

  parties.forEach((party: any) => {
    const lease = leases.find((l: any) => l.contract_id === party.contract_id);
    if (!lease) return;

    // 🔥 FIX: Properly handle contracts data with type assertion
    let currency = 'USD';
    let contractStatus = null;
    let startDate = null;
    let endDate = null;
    
    // Check if contracts data exists
    if (lease.contracts) {
      // Cast to any to avoid TypeScript errors
      const contractsData = lease.contracts as any;
      
      // If it's an array, take the first element
      if (Array.isArray(contractsData)) {
        if (contractsData.length > 0) {
          const contract = contractsData[0];
          currency = contract?.currency || 'USD';
          contractStatus = contract?.status || null;
          startDate = contract?.start_date || null;
          endDate = contract?.end_date || null;
        }
      } 
      // If it's an object directly
      else if (typeof contractsData === 'object') {
        currency = contractsData.currency || 'USD';
        contractStatus = contractsData.status || null;
        startDate = contractsData.start_date || null;
        endDate = contractsData.end_date || null;
      }
    }

    const unit = units?.find((u: any) => u.id === lease.unit_id);
    const building = buildings?.find((b: any) => b.id === unit?.building_id);
    const person = people?.find((p: any) => p.id === party.person_id);

    if (!person) return;

    records.push({
      contract_id: lease.contract_id,
      rent_amount: lease.rent_amount,
      rent_frequency: lease.rent_frequency,
      currency: currency,

      // Contract details
      lease_status: contractStatus,
      lease_start: startDate,
      lease_end: endDate,

      unit_id: unit?.id ?? '',
      unit_number: unit?.unit_number ?? 'N/A',
      building_name: building?.name ?? 'N/A',
      building_city: building?.city ?? '',

      person_id: person.id,
      full_name: `${person.first_name} ${person.last_name}`.trim(),
      email: person.email ?? '',
      phone: person.phone ?? '',
      avatar_url: person.avatar_url ?? '',
    });
  });

  return records;
}