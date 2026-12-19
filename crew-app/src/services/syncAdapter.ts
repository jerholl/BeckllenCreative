import { CrewMember, WorkspaceSnapshot } from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

export type SyncListener = (snapshot: WorkspaceSnapshot) => void;
export type StatusListener = (status: Partial<SyncStatus>) => void;

export interface CloudSyncConfig {
  enabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  roomId: string;
}

export interface SyncStatus {
  mode: 'local' | 'remote';
  connected: boolean;
  lastSyncedAt: string | null;
  pendingWrites: number;
  cloudError?: string | null;
}

/**
 * SyncAdapter decouples UI state from persistence and real-time transport.
 * Works offline via LocalStorage + BroadcastChannel and optionally syncs
 * across browsers & devices using a free Supabase REST table.
 */
export interface SyncAdapter {
  readonly mode: 'local' | 'remote';
  load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
  save(snapshot: WorkspaceSnapshot): Promise<void>;
  subscribe(listener: SyncListener): () => void;
  reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
}

const STORAGE_KEY = 'beckllen-crew-workspace-v5';
const CHANNEL_NAME = 'beckllen-crew-sync-v5';
const CLOUD_CONFIG_KEY = 'beckllen-cloud-sync-v1';

export function getCloudSyncConfig(): CloudSyncConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudSyncConfig;
    if (parsed && parsed.supabaseUrl && parsed.supabaseAnonKey && parsed.roomId) {
      return parsed;
    }
  } catch {
    // ignore malformed cloud config
  }
  return null;
}

export function saveCloudSyncConfig(config: CloudSyncConfig): void {
  localStorage.setItem(
    CLOUD_CONFIG_KEY,
    JSON.stringify({
      ...config,
      supabaseUrl: config.supabaseUrl.trim().replace(/\/+$/, ''),
      supabaseAnonKey: config.supabaseAnonKey.trim(),
      roomId: config.roomId.trim() || 'beckllen-main',
    })
  );
}

export function clearCloudSyncConfig(): void {
  localStorage.removeItem(CLOUD_CONFIG_KEY);
}

export function buildCloudInviteUrl(config: CloudSyncConfig): string {
  const payload = btoa(
    unescape(
      encodeURIComponent(
        JSON.stringify({
          u: config.supabaseUrl.trim().replace(/\/+$/, ''),
          k: config.supabaseAnonKey.trim(),
          r: config.roomId.trim() || 'beckllen-main',
        })
      )
    )
  );
  const url = new URL(window.location.href);
  url.searchParams.set('cloudSync', payload);
  return url.toString();
}

function consumeInviteFromUrl(): CloudSyncConfig | null {
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('cloudSync');
    if (!param) return null;
    const decoded = JSON.parse(decodeURIComponent(escape(atob(param)))) as {
      u?: string;
      k?: string;
      r?: string;
    };
    if (!decoded.u || !decoded.k) return null;
    const cfg: CloudSyncConfig = {
      enabled: true,
      supabaseUrl: decoded.u.replace(/\/+$/, ''),
      supabaseAnonKey: decoded.k,
      roomId: decoded.r || 'beckllen-main',
    };
    saveCloudSyncConfig(cfg);
    url.searchParams.delete('cloudSync');
    window.history.replaceState({}, '', url.toString());
    return cfg;
  } catch {
    return null;
  }
}

async function fetchRemoteRow(
  cfg: CloudSyncConfig
): Promise<{ ok: boolean; snapshot?: WorkspaceSnapshot; error?: string }> {
  try {
    const endpoint = `${cfg.supabaseUrl}/rest/v1/studio_workspaces?id=eq.${encodeURIComponent(
      cfg.roomId
    )}&select=data,updated_at`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      },
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 140)}` };
    }
    const rows = (await res.json()) as Array<{ data?: WorkspaceSnapshot }>;
    if (!Array.isArray(rows) || rows.length === 0 || !rows[0].data) {
      return { ok: true, snapshot: undefined };
    }
    return { ok: true, snapshot: migrateSnapshot(rows[0].data) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

async function upsertRemoteRow(
  cfg: CloudSyncConfig,
  snapshot: WorkspaceSnapshot
): Promise<{ ok: boolean; error?: string }> {
  try {
    const endpoint = `${cfg.supabaseUrl}/rest/v1/studio_workspaces`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: cfg.roomId,
        data: snapshot,
        updated_at: snapshot.updatedAt || nowIso(),
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 140)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

const REQUIRED_CREW: Array<Omit<CrewMember, 'id' | 'updatedAt'> & { legacyNames?: string[] }> = [
  { name: 'Jeremy', role: 'Director / Lead', department: 'Direction', color: '#ff6b35', initials: 'JE', legacyNames: ['Jeremy H.'] },
  { name: 'Nichole', role: 'Producer / Operations', department: 'Production', color: '#f472b6', initials: 'NI', legacyNames: ['Mara Chen'] },
  { name: 'Evan', role: 'Stop-Motion & Fabrication', department: 'Stop-Motion', color: '#38e8c6', initials: 'EV' },
  { name: 'Garret', role: 'Camera & G&E', department: 'Camera & G&E', color: '#f59e0b', initials: 'GA', legacyNames: ['Leo Vance'] },
  { name: 'ZaKei', role: '3D / VFX & Edit', department: '3D / VFX', color: '#60a5fa', initials: 'ZK', legacyNames: ['Zakei A.', 'Zakei'] },
  { name: 'Joey', role: 'Art & Props', department: 'Art & Fabrication', color: '#a78bfa', initials: 'JO', legacyNames: ['Maya Lin'] },
  { name: 'Aimee', role: 'Post & Sound', department: 'Post & Sound', color: '#34d399', initials: 'AI' },
];

function migrateSnapshot(parsed: WorkspaceSnapshot): WorkspaceSnapshot {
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

  return {
    ...parsed,
    crew: nextCrew,
    activeSprint: null,
    activeSprints: migratedActiveSprints,
    timeSprints: Array.isArray(parsed.timeSprints) ? parsed.timeSprints : [],
    dailyNotes: Array.isArray(parsed.dailyNotes) ? parsed.dailyNotes : [],
  };
}

export class LocalSyncAdapter implements SyncAdapter {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<SyncListener>();
  private statusListeners = new Set<StatusListener>();
  private pushTimer: number | null = null;
  private instanceId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : String(Math.random());

  get mode(): 'local' | 'remote' {
    return getCloudSyncConfig()?.enabled ? 'remote' : 'local';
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

  async load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    const invitedCfg = consumeInviteFromUrl();
    let localSnap: WorkspaceSnapshot | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          localSnap = migrateSnapshot(parsed);
        }
      }
    } catch (err) {
      console.warn('Workspace local read failed, falling back to seed:', err);
    }

    const cfg = getCloudSyncConfig();
    if (cfg?.enabled) {
      const remote = await fetchRemoteRow(cfg);
      if (remote.ok && remote.snapshot) {
        const remoteTime = new Date(remote.snapshot.updatedAt || 0).getTime();
        const localTime = localSnap ? new Date(localSnap.updatedAt || 0).getTime() : 0;
        if (invitedCfg || !localSnap || localSnap.isSeedDefault || remoteTime >= localTime) {
          const applied = { ...remote.snapshot, isSeedDefault: false };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(applied));
          this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: applied.updatedAt });
          return applied;
        }
        // Local has newer un-pushed edits: push them up to Cloud
        void upsertRemoteRow(cfg, localSnap);
        this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: localSnap.updatedAt });
      } else if (remote.ok) {
        this.emitStatus({ mode: 'remote', connected: true, cloudError: null });
      } else {
        this.emitStatus({ mode: 'remote', connected: false, cloudError: remote.error ?? 'Cloud sync failed' });
      }
    }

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

    const cfg = getCloudSyncConfig();
    if (cfg?.enabled) {
      if (this.pushTimer) window.clearTimeout(this.pushTimer);
      this.pushTimer = window.setTimeout(async () => {
        const res = await upsertRemoteRow(cfg, snapshot);
        if (res.ok) {
          this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: nowIso() });
        } else {
          this.emitStatus({ mode: 'remote', connected: false, cloudError: res.error ?? 'Sync error' });
        }
      }, 400);
    }
  }

  async pullFromCloud(): Promise<{ ok: boolean; snapshot?: WorkspaceSnapshot; error?: string }> {
    const cfg = getCloudSyncConfig();
    if (!cfg?.enabled) return { ok: false, error: 'Cloud sync is not configured.' };
    const res = await fetchRemoteRow(cfg);
    if (!res.ok) {
      this.emitStatus({ mode: 'remote', connected: false, cloudError: res.error ?? 'Pull failed' });
      return res;
    }
    if (res.snapshot) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(res.snapshot));
      this.channel?.postMessage({ sender: this.instanceId, snapshot: res.snapshot });
      this.listeners.forEach((fn) => fn(res.snapshot!));
      this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: res.snapshot.updatedAt });
    }
    return res;
  }

  async pushToCloud(snapshot: WorkspaceSnapshot): Promise<{ ok: boolean; error?: string }> {
    const cfg = getCloudSyncConfig();
    if (!cfg?.enabled) return { ok: false, error: 'Cloud sync is not configured.' };
    const res = await upsertRemoteRow(cfg, snapshot);
    if (res.ok) {
      this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: nowIso() });
    } else {
      this.emitStatus({ mode: 'remote', connected: false, cloudError: res.error ?? 'Push failed' });
    }
    return res;
  }

  importSnapshot(jsonText: string): WorkspaceSnapshot {
    const parsed = JSON.parse(jsonText) as WorkspaceSnapshot;
    if (!parsed || !Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      throw new Error('Invalid Beckllen Studio backup JSON file.');
    }
    const migrated = migrateSnapshot({
      ...parsed,
      updatedAt: nowIso(),
    });
    void this.save(migrated);
    this.listeners.forEach((fn) => fn(migrated));
    return migrated;
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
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
      if (!getCloudSyncConfig()?.enabled) return;
      void this.pullIfNewer(listener);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    const pollId = window.setInterval(() => {
      if (!getCloudSyncConfig()?.enabled) return;
      void this.pullIfNewer(listener);
    }, 12000);

    return () => {
      this.listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(pollId);
    };
  }

  private async pullIfNewer(listener: SyncListener) {
    const cfg = getCloudSyncConfig();
    if (!cfg?.enabled) return;
    const remote = await fetchRemoteRow(cfg);
    if (!remote.ok || !remote.snapshot) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const local = raw ? (JSON.parse(raw) as WorkspaceSnapshot) : null;
      const remoteTime = new Date(remote.snapshot.updatedAt || 0).getTime();
      const localTime = local ? new Date(local.updatedAt || 0).getTime() : 0;
      if (remoteTime > localTime) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(remote.snapshot));
        listener(remote.snapshot);
        this.emitStatus({ mode: 'remote', connected: true, cloudError: null, lastSyncedAt: remote.snapshot.updatedAt });
      }
    } catch {
      // ignore poll comparison error
    }
  }

  async reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    const fresh = createSeed();
    await this.save(fresh);
    return fresh;
  }
}

export const localSyncAdapter = new LocalSyncAdapter();
export const syncAdapter: SyncAdapter = localSyncAdapter;
