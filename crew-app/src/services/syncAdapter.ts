import { WorkspaceSnapshot } from '../types/domain';

export type SyncListener = (snapshot: WorkspaceSnapshot) => void;

export interface SyncStatus {
  mode: 'local' | 'remote';
  connected: boolean;
  lastSyncedAt: string | null;
  pendingWrites: number;
}

/**
 * SyncAdapter decouples UI state from persistence and real-time transport.
 * Start with LocalSyncAdapter (localStorage + BroadcastChannel) and swap in
 * Supabase / WebSocket / REST without touching UI components.
 */
export interface SyncAdapter {
  readonly mode: 'local' | 'remote';
  load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
  save(snapshot: WorkspaceSnapshot): Promise<void>;
  subscribe(listener: SyncListener): () => void;
  reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot>;
}

const STORAGE_KEY = 'beckllen-crew-workspace-v4';
const CHANNEL_NAME = 'beckllen-crew-sync-v4';

export class LocalSyncAdapter implements SyncAdapter {
  readonly mode = 'local' as const;
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<SyncListener>();
  private instanceId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : String(Math.random());

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<{ sender: string; snapshot: WorkspaceSnapshot }>) => {
        if (!event.data || event.data.sender === this.instanceId) return;
        this.listeners.forEach((fn) => fn(event.data.snapshot));
      };
    }
  }

  async load(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Workspace local read failed, falling back to seed:', err);
    }
    const seed = createSeed();
    await this.save(seed);
    return seed;
  }

  async save(snapshot: WorkspaceSnapshot): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      this.channel?.postMessage({ sender: this.instanceId, snapshot });
    } catch (err) {
      console.error('Failed to persist workspace snapshot:', err);
    }
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          listener(JSON.parse(e.newValue) as WorkspaceSnapshot);
        } catch {
          // ignore malformed storage event
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      this.listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }

  async reset(createSeed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    const fresh = createSeed();
    await this.save(fresh);
    return fresh;
  }
}

export const syncAdapter: SyncAdapter = new LocalSyncAdapter();
