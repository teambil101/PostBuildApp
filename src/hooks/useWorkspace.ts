import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useWorkspace() {
  const [workspaceId, setWorkspaceId] = useState<string>('');
  const [userId, setUserId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const session = await supabase.auth.getSession();
      const uid = session.data.session?.user?.id;
      if (!uid) return setLoading(false);
      setUserId(uid);

    const { data } = await supabase
  .from('workspace_members')
  .select('workspace_id')
  .eq('user_id', uid)
  .single();

console.log('userId:', uid);
console.log('workspaceId found:', data?.workspace_id);

      if (data?.workspace_id) setWorkspaceId(data.workspace_id);
      setLoading(false);
    })();
  }, []);

  return { workspaceId, userId, loading };
}