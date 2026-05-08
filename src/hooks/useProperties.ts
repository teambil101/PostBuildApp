// src/hooks/useProperties.ts

import { useState, useEffect, useCallback } from 'react';
import { fetchBuildings } from '../services/propertyService';
import { supabase } from '../lib/supabase';

export function useProperties() {
  const [buildings, setBuildings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const session = await supabase.auth.getSession();
      const userId = session.data.session?.user?.id;

      const { data: member, error: memberError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .single();

      if (memberError) throw memberError;
      const wsId = member?.workspace_id;
      if (!wsId) throw new Error('No workspace found');

      const data = await fetchBuildings(wsId);
      setBuildings(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { buildings, loading, error, refetch: load };
}