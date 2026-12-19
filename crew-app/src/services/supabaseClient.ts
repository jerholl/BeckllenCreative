import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://ttpucvqnsklngcggfnzw.supabase.co';

export const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_BkkhreCQvNNQzkrzWS36kA_mlFOQT8d';

export const STUDIO_WORKSPACE_ID = 'beckllen-main';

export interface StudioMemberRecord {
  id: string;
  workspace_id: string;
  user_id: string;
  crew_name: string;
  role: 'admin' | 'member';
  created_at: string;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export async function getAuthenticatedUser(): Promise<User | null> {
  const supabase = getSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function joinBeckllenWorkspace(
  crewName: string,
  inviteCode: string
): Promise<'admin' | 'member'> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('join_studio_workspace', {
    p_workspace_id: STUDIO_WORKSPACE_ID,
    p_crew_name: crewName,
    p_invite_code: inviteCode,
  });
  if (error) {
    throw new Error(error.message);
  }
  return (data === 'admin' ? 'admin' : 'member');
}

export async function fetchMyMembership(): Promise<StudioMemberRecord | null> {
  const supabase = getSupabaseClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data, error } = await supabase
    .from('studio_members')
    .select('id, workspace_id, user_id, crew_name, role, created_at')
    .eq('workspace_id', STUDIO_WORKSPACE_ID)
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (error) {
    console.warn('Could not read membership:', error.message);
    return null;
  }
  return data as StudioMemberRecord | null;
}

export async function fetchStudioMembers(): Promise<StudioMemberRecord[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('studio_members')
    .select('id, workspace_id, user_id, crew_name, role, created_at')
    .eq('workspace_id', STUDIO_WORKSPACE_ID)
    .order('created_at', { ascending: true });

  if (error) return [];
  return (data ?? []) as StudioMemberRecord[];
}

export async function updateStudioInviteCode(newCode: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('update_studio_invite_code', {
    p_workspace_id: STUDIO_WORKSPACE_ID,
    p_new_code: newCode,
  });
  if (error) {
    throw new Error(error.message);
  }
}
