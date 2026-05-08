// src/types/index.ts

export interface Building {
  id: string;
  name: string;
  address: string;
  workspace_id: string;
  created_at: string;
}

export interface Unit {
  id: string;
  building_id: string;
  unit_number: string;
  floor?: number;
  status: 'vacant' | 'occupied' | 'maintenance';
}

export interface Document {
  id: string;
  entity_type: 'building' | 'unit' | 'lease' | 'person';
  entity_id: string;
  file_name: string;
  file_path: string;
  storage_bucket: string;
  created_at: string;
  signed_url?: string; // added after fetching
}

export interface Person {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
}

export interface Lease {
  id: string;
  unit_id: string;
  start_date: string;
  end_date: string;
  rent_amount: number;
  status: 'active' | 'expired' | 'terminated';
}

export interface ContractParty {
  id: string;
  lease_id: string;
  person_id: string;
  role: 'tenant' | 'guarantor' | 'co-tenant';
}

// src/types/index.ts

export interface TenantRecord {
  lease_id: string;
  currency: string;
  lease_start: string;
  contract_status: string;
  contract_id: string;
  lease_end: string;       // keep this if used elsewhere
  end_date: string;        // ← add this (used in TenantCard)
  start_date: string;      // ← add this (for consistency)
  rent_amount: number;
  rent_frequency?: string; // ← add this (e.g. 'AED', 'Monthly')
  lease_status: string;
  unit_id: string;
  unit_number: string;
  building_name: string;
  person_id: string;
  full_name: string;
  email: string;
  phone: string;
}

export interface ServiceRequest {
  id: string;
  workspace_id: string;
  unit_id: string;
  category: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  created_at: string;
  units?: { unit_number: string; buildings?: { name: string } };
}