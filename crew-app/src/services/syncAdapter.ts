import { CrewMember, WorkspaceSnapshot } from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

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

  return {
    ...parsed,
    crew: nextCrew,
    activeSprint: parsed.activeSprint ?? null,
    timeSprints: Array.isArray(parsed.timeSprints) ? parsed.timeSprints : [],
    dailyNotes: Array.isArray(parsed.dailyNotes) ? parsed.dailyNotes : [],
  };
}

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
          const migrated = migrateSnapshot(parsed);
          return migrated;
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
