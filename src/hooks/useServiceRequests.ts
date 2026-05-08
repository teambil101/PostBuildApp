// src/hooks/useServiceRequests.ts

import { useState, useEffect, useCallback } from 'react';
import { fetchServiceRequests } from '../services/serviceRequestService';
import { supabase } from '../lib/supabase';

export function useServiceRequests() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string>('');
  const [personId, setPersonId] = useState<string>('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const session = await supabase.auth.getSession();
      const userId = session.data.session?.user?.id;

      // Step 1: get workspace_id from workspace_members
      const { data: member, error: memberError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .single();

      if (memberError) throw memberError;
      const wsId = member?.workspace_id;
      if (!wsId) throw new Error('No workspace found');
      setWorkspaceId(wsId);

      // Step 2: get person_id — optional, don't throw if fails
      try {
        const { data: person } = await supabase
          .from('people')
          .select('id')
          .eq('auth_user_id', userId)
          .maybeSingle();              // 👈 maybeSingle — no error if 0 rows

        if (person?.id) setPersonId(person.id);
      } catch {
        // personId stays '' — non-critical
      }

      // Step 3: fetch requests
      const data = await fetchServiceRequests(wsId);
      setRequests(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { requests, loading, error, workspaceId, personId, refetch: load };
}