// src/services/serviceRequestService.ts

import { supabase } from '../lib/supabase';

// Fetch catalog services for this workspace
export async function fetchServiceCatalog(workspaceId: string): Promise<any[]> {
  const { data, error } = await supabase
    .from('service_catalog')
    .select('id, code, name, description, category, is_workflow, default_delivery, default_billing, typical_duration_days')
    .eq('is_active', true)
    .or(`is_marketplace.eq.true,workspace_id.eq.${workspaceId}`)
    .order('category');

  if (error) throw error;
  return data ?? [];
}
// Fetch existing service requests
export async function fetchServiceRequests(workspaceId: string): Promise<any[]> {
  const { data: requests, error } = await supabase
    .from('service_requests')
    .select('id, request_number, title, category, status, priority, description, target_type, target_id, created_at, workspace_id')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (!requests || requests.length === 0) return [];

  const unitTargetIds = requests
    .filter((r: any) => r.target_type === 'unit')
    .map((r: any) => r.target_id);

  let unitsMap: Record<string, any> = {};

  if (unitTargetIds.length > 0) {
    const { data: units } = await supabase
      .from('units')
      .select('id, unit_number, building_id')
      .in('id', unitTargetIds);

    const buildingIds = [...new Set((units ?? []).map((u: any) => u.building_id))];
    const { data: buildings } = await supabase
      .from('buildings')
      .select('id, name')
      .in('id', buildingIds);

    (units ?? []).forEach((u: any) => {
      const building = buildings?.find((b: any) => b.id === u.building_id);
      unitsMap[u.id] = {
        unit_number: u.unit_number,
        building_name: building?.name ?? 'N/A',
      };
    });
  }

  return requests.map((req: any) => ({
    ...req,
    unit_info: req.target_type === 'unit' ? unitsMap[req.target_id] ?? null : null,
  }));
}

// Create a service request from a catalog item
export async function createServiceRequest(payload: {
  workspace_id: string;
  catalog_id: string;
  title: string;
  category: string;
  is_workflow: boolean;
  target_id: string;
  target_type: string;
  status: string;
  priority: string;
  delivery: string;
  billing: string;
  requested_by_person_id: string;
  source: string;
  description: string;
  currency: string;
}): Promise<any> {
  const { data, error } = await supabase
    .from('service_requests')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}