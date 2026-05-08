// src/hooks/useTenants.ts

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export function useTenants() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const session = await supabase.auth.getSession();
      const userId = session.data.session?.user?.id;

      if (!userId) {
        throw new Error('No user logged in');
      }

      // Get user's workspace
      const { data: member, error: memberError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (memberError) throw memberError;
      
      const wsId = member?.workspace_id;
      if (!wsId) throw new Error('No workspace found');


      // QUERY 1: Get people with contracts (NO leases embed)
      const { data: peopleData, error: fetchError } = await supabase
        .from('people')
        .select(`
          id,
          first_name,
          last_name,
          email,
          phone,
          contract_parties!inner(
            role,
            contract:contracts!inner(
              id,
              contract_number,
              status,
              start_date,
              end_date,
              contract_type,
              currency
            )
          )
        `)
        .eq('workspace_id', wsId)
        .eq('contract_parties.role', 'tenant')
        .eq('contract_parties.contract.contract_type', 'lease');

      if (fetchError) {
        console.error('Fetch error:', fetchError);
        throw fetchError;
      }


      if (!peopleData || peopleData.length === 0) {
        setTenants([]);
        return;
      }

  const STATUS_PRIORITY: Record<string, number> = { active: 0, pending_signature: 1 };

const contractIds = peopleData
  .map((person: any) => {
    const parties = person.contract_parties || [];
    parties.sort((a: any, b: any) => {
      const aStatus = (Array.isArray(a.contract) ? a.contract[0] : a.contract)?.status;
      const bStatus = (Array.isArray(b.contract) ? b.contract[0] : b.contract)?.status;
      return (STATUS_PRIORITY[aStatus] ?? 9) - (STATUS_PRIORITY[bStatus] ?? 9);
    });
    const contract = parties[0]?.contract;
    return Array.isArray(contract) ? contract[0]?.id : contract?.id;
  })
  .filter(Boolean);

      // QUERY 2: Get leases for these contracts
      const { data: leases, error: leasesError } = await supabase
        .from('leases')
        .select('contract_id, rent_amount, unit_id')
        .in('contract_id', contractIds);

      if (leasesError) {
        console.error('Leases error:', leasesError);
      }


      const leaseMap: Record<string, any> = {};
      leases?.forEach((l: any) => { leaseMap[l.contract_id] = l; });

      // Get all unit IDs from leases
      const unitIds = leases?.map((l: any) => l.unit_id).filter(Boolean) || [];

      let unitMap: Record<string, any> = {};
      let buildingMap: Record<string, any> = {};

      if (unitIds.length > 0) {
        // QUERY 3: Get units
        const { data: units, error: unitsError } = await supabase
          .from('units')
          .select('id, unit_number, building_id')
          .in('id', unitIds);

        if (unitsError) {
          console.error('Units error:', unitsError);
        }


        units?.forEach((u: any) => { unitMap[u.id] = u; });

        // Get building IDs
        const buildingIds = units?.map((u: any) => u.building_id).filter(Boolean) || [];

        if (buildingIds.length > 0) {
          // QUERY 4: Get buildings
          const { data: buildings, error: buildingsError } = await supabase
            .from('buildings')
            .select('id, name')
            .in('id', buildingIds);

          if (buildingsError) {
            console.error('Buildings error:', buildingsError);
          }

          buildings?.forEach((b: any) => { buildingMap[b.id] = b; });
        }
      }

      // MERGE all data - FIXED: handle contract as array
      const transformedTenants = peopleData
        .map((person: any) => {
const parties = [...(person.contract_parties || [])];
parties.sort((a: any, b: any) => {
  const aStatus = (Array.isArray(a.contract) ? a.contract[0] : a.contract)?.status;
  const bStatus = (Array.isArray(b.contract) ? b.contract[0] : b.contract)?.status;
  return (STATUS_PRIORITY[aStatus] ?? 9) - (STATUS_PRIORITY[bStatus] ?? 9);
});
const contractParty = parties[0];          let contract = contractParty?.contract;
          
          // contract is an array, take first element
          if (Array.isArray(contract)) {
            contract = contract[0];
          }
          
          if (!contract) return null;
          
          const lease = leaseMap[contract.id];
          const unit = lease ? unitMap[lease.unit_id] : null;
          const building = unit ? buildingMap[unit.building_id] : null;
          
          const firstName = person.first_name || '';
          const lastName = person.last_name || '';
          const fullName = `${firstName} ${lastName}`.trim();
          
          return {
            contract_id: contract.id,
            person_id: person.id,
            full_name: fullName || 'Unknown',
            unit_number: unit?.unit_number || null,
            building_name: building?.name || null,
            lease_status: contract.status,
            contract_status: contract.status,
            lease_end: contract.end_date,
            lease_start: contract.start_date,
            contract_number: contract.contract_number,
            email: person.email,
            phone: person.phone,
            rent_amount: lease?.rent_amount,
            currency: contract.currency,
          };
        })
        .filter((t: any) => t !== null);

      
const filteredTenants = transformedTenants.filter((t: any) => {
  const s = t.contract_status?.toLowerCase();
return s === 'active';
});

setTenants(filteredTenants);      
    } catch (e: any) {
      console.error('useTenants error:', e);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { 
    load(); 
  }, [load]);

  return { tenants, loading, error, refetch: load };
}