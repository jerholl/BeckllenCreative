import { RealtimeChannel } from '@supabase/supabase-js';
import { CrewMember, WorkspaceSnapshot } from '../types/domain';
import { newUuid, nowIso } from '../utils/id';
import {
  fetchMyMembership,
  getSupabaseClient,
  STUDIO_WORKSPACE_ID,
} from './supabaseClient';

export type SyncListener = (snapshot: WorkspaceSnapshot) => void;
export type StatusListener = (status: Partial<SyncStatus>) => void;

export interface SyncStatus {
  mode: 'local' | 'remote';
  connected: boolean;
  lastSyncedAt: string | null;
  pendingWrites: number;
  cloudError?: string | null;
  userEmail?: string | null;
  crewName?: string | null;
  memberRole?: 'admin' | 'member' | null;
  needsWorkspaceJoin?: boolean;
}

export interface SyncAdapter {
  readonly mode: 'local' | 'remote';
  load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
  save(snapshot: WorkspaceSnapshot): Promise<void>;
  subscribe(listener: SyncListener): () => void;
  reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
}

const STORAGE_KEY = 'beckllen-crew-workspace-v5';
const CHANNEL_NAME = 'beckllen-crew-sync-v5';

const REQUIRED_CREW: Array<Omit<CrewMember, 'id' | 'updatedAt'> & { legacyNames?: string[] }> = [
  { name: 'Jeremy', role: 'Director / Lead', department: 'Direction', color: '#ff6b35', initials: 'JE', legacyNames: ['Jeremy H.'] },
  { name: 'Nichole', role: 'Producer / Operations', department: 'Production', color: '#f472b6', initials: 'NI', legacyNames: ['Mara Chen'] },
  { name: 'Evan', role: 'Stop-Motion & Fabrication', department: 'Stop-Motion', color: '#38e8c6', initials: 'EV' },
  { name: 'Garret', role: 'Camera & G&E', department: 'Camera & G&E', color: '#f59e0b', initials: 'GA', legacyNames: ['Leo Vance'] },
  { name: 'ZaKei', role: '3D / VFX & Edit', department: '3D / VFX', color: '#60a5fa', initials: 'ZK', legacyNames: ['Zakei A.', 'Zakei'] },
  { name: 'Joey', role: 'Art & Props', department: 'Art & Fabrication', color: '#a78bfa', initials: 'JO', legacyNames: ['Maya Lin'] },
  { name: 'Aimee', role: 'Post & Sound', department: 'Post & Sound', color: '#34d399', initials: 'AI' },
];

export function migrateSnapshot(parsed: WorkspaceSnapshot): WorkspaceSnapshot {
  const ts = nowIso();
  const existing = Array.isArray(parsed.crew) ? [...parsed.crew] : [];
  const nextCrew: CrewMember[] = [];
  const usedIds = new Set<string>();

  for (const spec of REQUIRED_CREW) {
    const match = existing.find(
      (c) =>
        c.name.toLowerCase() === spec.name.toLowerCase() ||
        spec.legacyNames?.some((legacy) => legacy.toLowerCase() === c.name.toLowerCase())
    );
    if (match) {
      usedIds.add(match.id);
      nextCrew.push({
        ...match,
        name: spec.name,
        initials: spec.initials,
        color: spec.color,
        role: match.role || spec.role,
        department: match.department || spec.department,
      });
    } else {
      nextCrew.push({
        id: newUuid(),
        name: spec.name,
        role: spec.role,
        department: spec.department,
        color: spec.color,
        initials: spec.initials,
        updatedAt: ts,
      });
    }
  }

  for (const extra of existing) {
    if (!usedIds.has(extra.id)) {
      nextCrew.push(extra);
    }
  }

  const migratedActiveSprints = Array.isArray(parsed.activeSprints)
    ? parsed.activeSprints
    : parsed.activeSprint
    ? [parsed.activeSprint]
    : [];

  const DEMO_PLACEHOLDER_FILES = new Set([
    'LanternBridge_v1_White.pdf',
    'LanternBridge_v2_Blue.pdf',
    'GlassHarbor_v1_Shooting.pdf',
  ]);
  const cleanedRevisions = Array.isArray(parsed.revisions)
    ? parsed.revisions.filter((r) => !(r.mediaKey === null && DEMO_PLACEHOLDER_FILES.has(r.fileName)))
    : [];

  return {
    ...parsed,
    revisions: cleanedRevisions,
    crew: nextCrew,
    activeSprint: null,
    activeSprints: migratedActiveSprints,
    timeSprints: Array.isArray(parsed.timeSprints) ? parsed.timeSprints : [],
    dailyNotes: Array.isArray(parsed.dailyNotes) ? parsed.dailyNotes : [],
  };
}

function isValidWorkspaceData(data: unknown): data is WorkspaceSnapshot {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<WorkspaceSnapshot>;
  return Array.isArray(candidate.projects) && candidate.projects.length > 0;
}

export class StudioSyncAdapter implements SyncAdapter {
  private channel: BroadcastChannel | null = null;
  private realtimeChannel: RealtimeChannel | null = null;
  private listeners = new Set<SyncListener>();
  private statusListeners = new Set<StatusListener>();
  private pushTimer: number | null = null;
  private isCloudActive = false;
  private lastPushedUpdatedAt: string | null = null;
  private instanceId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : String(Math.random());

  get mode(): 'local' | 'remote' {
    return this.isCloudActive ? 'remote' : 'local';
  }

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<{ sender: string; snapshot: WorkspaceSnapshot }>) => {
        if (!event.data || event.data.sender === this.instanceId) return;
        this.listeners.forEach((fn) => fn(event.data.snapshot));
      };
    }
  }

  onStatusChange(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private emitStatus(status: Partial<SyncStatus>) {
    this.statusListeners.forEach((fn) => fn(status));
  }

  private readLocalSnapshot(): WorkspaceSnapshot | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as WorkspaceSnapshot;
      if (isValidWorkspaceData(parsed)) {
        return migrateSnapshot(parsed);
      }
    } catch (err) {
      console.warn('Workspace local read failed:', err);
    }
    return null;
  }

  async syncSessionAndPull(createSeed?: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot | null> {
    const supabase = getSupabaseClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user ?? null;

    if (!user) {
      this.isCloudActive = false;
      this.stopRealtime();
      this.emitStatus({
        mode: 'local',
        connected: true,
        userEmail: null,
        crewName: null,
        memberRole: null,
        needsWorkspaceJoin: false,
        cloudError: null,
      });
      return null;
    }

    const membership = await fetchMyMembership();
    if (!membership) {
      this.isCloudActive = false;
      this.stopRealtime();
      this.emitStatus({
        mode: 'local',
        connected: true,
        userEmail: user.email ?? null,
        crewName: null,
        memberRole: null,
        needsWorkspaceJoin: true,
        cloudError: null,
      });
      return null;
    }

    this.isCloudActive = true;
    this.startRealtime();
    this.emitStatus({
      mode: 'remote',
      connected: true,
      userEmail: user.email ?? null,
      crewName: membership.crew_name,
      memberRole: membership.role,
      needsWorkspaceJoin: false,
      cloudError: null,
    });

    const { data: row, error } = await supabase
      .from('studio_workspaces')
      .select('data, updated_at')
      .eq('id', STUDIO_WORKSPACE_ID)
      .maybeSingle();

    if (error) {
      this.emitStatus({
        mode: 'remote',
        connected: false,
        cloudError: error.message,
      });
      return null;
    }

    const localSnap = this.readLocalSnapshot();
    const remoteData = row?.data;

    if (isValidWorkspaceData(remoteData)) {
      const migratedRemote = migrateSnapshot({ ...remoteData, isSeedDefault: false });
      const remoteTime = new Date(migratedRemote.updatedAt || row?.updated_at || 0).getTime();
      const localTime = localSnap ? new Date(localSnap.updatedAt || 0).getTime() : 0;

      if (!localSnap || localSnap.isSeedDefault || remoteTime >= localTime) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migratedRemote));
        this.listeners.forEach((fn) => fn(migratedRemote));
        this.emitStatus({ lastSyncedAt: migratedRemote.updatedAt, connected: true, cloudError: null });
        return migratedRemote;
      }

      // Local has newer unsynced edits: push them up
      if (localSnap) {
        await this.pushToCloud(localSnap);
        return localSnap;
      }
    } else {
      // Cloud workspace is brand-new empty `{}`: initialize it with current local or seed snapshot
      const initialSnap = localSnap ?? (createSeed ? createSeed() : null);
      if (initialSnap) {
        const cleanInitial = { ...initialSnap, isSeedDefault: false, updatedAt: nowIso() };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanInitial));
        await this.pushToCloud(cleanInitial);
        this.listeners.forEach((fn) => fn(cleanInitial));
        return cleanInitial;
      }
    }

    return null;
  }

  private startRealtime() {
    if (this.realtimeChannel) return;
    const supabase = getSupabaseClient();
    this.realtimeChannel = supabase
      .channel(`studio-sync-${STUDIO_WORKSPACE_ID}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'studio_workspaces',
          filter: `id=eq.${STUDIO_WORKSPACE_ID}`,
        },
        (payload) => {
          const nextRow = payload.new as { data?: unknown; updated_at?: string } | null;
          if (!nextRow || !isValidWorkspaceData(nextRow.data)) return;
          const incoming = migrateSnapshot({ ...nextRow.data, isSeedDefault: false });
          if (incoming.updatedAt && incoming.updatedAt === this.lastPushedUpdatedAt) {
            return;
          }
          const localSnap = this.readLocalSnapshot();
          const incomingTime = new Date(incoming.updatedAt || nextRow.updated_at || 0).getTime();
          const localTime = localSnap ? new Date(localSnap.updatedAt || 0).getTime() : 0;
          if (incomingTime > localTime || localSnap?.isSeedDefault) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
            this.channel?.postMessage({ sender: this.instanceId, snapshot: incoming });
            this.listeners.forEach((fn) => fn(incoming));
            this.emitStatus({
              mode: 'remote',
              connected: true,
              lastSyncedAt: incoming.updatedAt,
              cloudError: null,
            });
          }
        }
      )
      .subscribe();
  }

  private stopRealtime() {
    if (!this.realtimeChannel) return;
    const supabase = getSupabaseClient();
    void supabase.removeChannel(this.realtimeChannel);
    this.realtimeChannel = null;
  }

  async load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    const cloudLoaded = await this.syncSessionAndPull(createSeed);
    if (cloudLoaded) return cloudLoaded;

    const localSnap = this.readLocalSnapshot();
    if (localSnap) return localSnap;

    const seed = createSeed();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }

  async save(snapshot: WorkspaceSnapshot): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      this.channel?.postMessage({ sender: this.instanceId, snapshot });
    } catch (err) {
      console.error('Failed to persist workspace snapshot:', err);
    }

    if (!this.isCloudActive) return;

    if (this.pushTimer) window.clearTimeout(this.pushTimer);
    this.pushTimer = window.setTimeout(() => {
      void this.pushToCloud(snapshot);
    }, 350);
  }

  async pushToCloud(snapshot: WorkspaceSnapshot): Promise<{ ok: boolean; error?: string }> {
    const supabase = getSupabaseClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return { ok: false, error: 'Sign in first to save to Cloud.' };
    }

    const cleanSnapshot: WorkspaceSnapshot = { ...snapshot, isSeedDefault: false };
    this.lastPushedUpdatedAt = cleanSnapshot.updatedAt;

    const { error } = await supabase
      .from('studio_workspaces')
      .update({
        data: cleanSnapshot,
        updated_by: userData.user.id,
        updated_at: cleanSnapshot.updatedAt || nowIso(),
      })
      .eq('id', STUDIO_WORKSPACE_ID);

    if (error) {
      this.emitStatus({ mode: 'remote', connected: false, cloudError: error.message });
      return { ok: false, error: error.message };
    }

    this.emitStatus({
      mode: 'remote',
      connected: true,
      lastSyncedAt: cleanSnapshot.updatedAt,
      cloudError: null,
    });
    return { ok: true };
  }

  async pullFromCloud(): Promise<{ ok: boolean; snapshot?: WorkspaceSnapshot; error?: string }> {
    const supabase = getSupabaseClient();
    const { data: row, error } = await supabase
      .from('studio_workspaces')
      .select('data, updated_at')
      .eq('id', STUDIO_WORKSPACE_ID)
      .maybeSingle();

    if (error) {
      this.emitStatus({ mode: 'remote', connected: false, cloudError: error.message });
      return { ok: false, error: error.message };
    }
    if (!row || !isValidWorkspaceData(row.data)) {
      return { ok: true, snapshot: undefined };
    }

    const incoming = migrateSnapshot({ ...row.data, isSeedDefault: false });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
    this.channel?.postMessage({ sender: this.instanceId, snapshot: incoming });
    this.listeners.forEach((fn) => fn(incoming));
    this.emitStatus({
      mode: 'remote',
      connected: true,
      lastSyncedAt: incoming.updatedAt,
      cloudError: null,
    });
    return { ok: true, snapshot: incoming };
  }

  importSnapshot(jsonText: string): WorkspaceSnapshot {
    const parsed = JSON.parse(jsonText) as WorkspaceSnapshot;
    if (!isValidWorkspaceData(parsed)) {
      throw new Error('Invalid Beckllen Studio backup JSON file.');
    }
    const migrated = migrateSnapshot({
      ...parsed,
      isSeedDefault: false,
      updatedAt: nowIso(),
    });
    void this.save(migrated);
    this.listeners.forEach((fn) => fn(migrated));
    return migrated;
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    const supabase = getSupabaseClient();

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
        void this.syncSessionAndPull();
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          listener(migrateSnapshot(JSON.parse(e.newValue) as WorkspaceSnapshot));
        } catch {
          // ignore malformed storage event
        }
      }
    };
    const onFocus = () => {
      if (this.isCloudActive) {
        void this.pullFromCloud();
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    return () => {
      this.listeners.delete(listener);
      authSub.subscription.unsubscribe();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      this.stopRealtime();
    };
  }

  async reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    const fresh = createSeed();
    await this.save(fresh);
    return fresh;
  }
}

export const localSyncAdapter = new StudioSyncAdapter();
export const syncAdapter: SyncAdapter = localSyncAdapter;
