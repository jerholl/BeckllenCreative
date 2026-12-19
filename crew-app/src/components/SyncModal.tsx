import React, { useState } from 'react';
import { Check, Cloud, Copy, Download, RefreshCw, Unlink, Upload, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildCloudInviteUrl,
  clearCloudSyncConfig,
  CloudSyncConfig,
  getCloudSyncConfig,
  localSyncAdapter,
  saveCloudSyncConfig,
} from '../services/syncAdapter';

interface SyncModalProps {
  onClose: () => void;
}

const SUPABASE_SQL = `create table if not exists studio_workspaces (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
alter table studio_workspaces enable row level security;
create policy "team access" on studio_workspaces for all using (true) with check (true);`;

export const SyncModal: React.FC<SyncModalProps> = ({ onClose }) => {
  const { snapshot, syncStatus, importWorkspaceBackup, setSyncStatusPartial } = useWorkspace();

  const existingCfg = getCloudSyncConfig();
  const [supabaseUrl, setSupabaseUrl] = useState(existingCfg?.supabaseUrl ?? '');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(existingCfg?.supabaseAnonKey ?? '');
  const [roomId, setRoomId] = useState(existingCfg?.roomId ?? 'beckllen-main');
  const [showSql, setShowSql] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!snapshot) return null;

  function handleExportBackup() {
    if (!snapshot) return;
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `beckllen-studio-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Downloaded studio backup JSON. Import this file in any other browser to transfer everything.');
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      importWorkspaceBackup(text);
      setMessage(`Restored workspace from "${file.name}".`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not import backup JSON.');
    }
  }

  async function handleConnectAndPush(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) {
      setMessage('Enter your Supabase Project URL and Anon Key first.');
      return;
    }
    const cfg: CloudSyncConfig = {
      enabled: true,
      supabaseUrl: supabaseUrl.trim().replace(/\/+$/, ''),
      supabaseAnonKey: supabaseAnonKey.trim(),
      roomId: roomId.trim() || 'beckllen-main',
    };
    saveCloudSyncConfig(cfg);
    setBusy(true);
    setMessage(null);
    const res = await localSyncAdapter.pushToCloud(snapshot);
    setBusy(false);
    if (res.ok) {
      setSyncStatusPartial({ mode: 'remote', connected: true, cloudError: null });
      setMessage('Connected & pushed to Cloud! Open the Team Sync Link in any browser to share live edits.');
    } else {
      setSyncStatusPartial({ mode: 'remote', connected: false, cloudError: res.error ?? 'Connection failed' });
      setMessage(`Could not connect: ${res.error}. Check your URL, Anon Key, and table setup.`);
    }
  }

  async function handlePullNow() {
    setBusy(true);
    setMessage(null);
    const res = await localSyncAdapter.pullFromCloud();
    setBusy(false);
    if (res.ok && res.snapshot) {
      setMessage('Pulled latest studio workspace from Cloud.');
    } else if (res.ok) {
      setMessage('No saved workspace found in that Room ID yet. Click "Save & Push" first.');
    } else {
      setMessage(`Pull failed: ${res.error}`);
    }
  }

  function handleCopyTeamLink() {
    if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) {
      setMessage('Save your Supabase URL and Anon Key first to generate a Team Sync Link.');
      return;
    }
    const url = buildCloudInviteUrl({
      enabled: true,
      supabaseUrl,
      supabaseAnonKey,
      roomId: roomId || 'beckllen-main',
    });
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    setMessage('Copied Team Sync Link! Open that link in Chrome, Safari, or on a teammate’s computer to connect automatically.');
  }

  function handleDisconnect() {
    clearCloudSyncConfig();
    setSyncStatusPartial({ mode: 'local', connected: true, cloudError: null });
    setMessage('Switched back to Local-Only browser storage.');
  }

  return (
    <div className="sprint-modal-backdrop" role="dialog" aria-modal="true" aria-label="Save and Sync Across Browsers" onClick={onClose}>
      <div className="sprint-modal-card sync-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header-row">
          <div>
            <span className="mono-badge">SAVE &amp; CROSS-BROWSER SYNC</span>
            <h3 style={{ marginTop: 6 }}>Keep Progress Across Browsers &amp; Crew</h3>
          </div>
          <button type="button" className="icon-btn" aria-label="Close sync settings" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p className="muted-sub" style={{ marginTop: 8 }}>
          Right now edits save automatically inside <strong>this browser only</strong>. To see the exact same boards, time sprints, tasks, scripts, and budget in another browser or on another crew member&apos;s computer, download a backup file or connect Team Cloud Sync below.
        </p>

        {message && (
          <div className="banner-info" style={{ marginTop: 12 }}>
            {message}
          </div>
        )}

        {/* Option 1: Instant File Backup / Transfer */}
        <div className="sync-section-box">
          <div className="panel-header-row">
            <div>
              <strong>1. Instant Transfer Backup (.json)</strong>
              <p className="muted-sub">Works immediately with zero accounts — export here and import in any other browser.</p>
            </div>
            <div className="inline-controls">
              <button type="button" className="btn-accent" onClick={handleExportBackup}>
                <Download size={14} /> Download Backup
              </button>
              <label className="btn-ghost-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import Backup
                <input type="file" accept="application/json,.json" hidden onChange={handleImportBackup} />
              </label>
            </div>
          </div>
        </div>

        {/* Option 2: Automatic Team Cloud Sync (Supabase REST) */}
        <form className="sync-section-box" onSubmit={handleConnectAndPush}>
          <div className="panel-header-row">
            <div>
              <strong>2. Automatic Cloud Sync (All Browsers &amp; 7 Crew Members)</strong>
              <p className="muted-sub">Connect a free Supabase project once, then share one Team Sync Link so every browser auto-syncs.</p>
            </div>
            <span className="sync-pill">
              <span className="sync-dot" style={{ background: syncStatus.mode === 'remote' ? 'var(--teal)' : 'var(--accent)' }} />
              {syncStatus.mode === 'remote' ? 'Cloud Connected' : 'Local Only'}
            </span>
          </div>

          <div className="sync-form-grid">
            <label className="block-label">
              <span>Supabase Project URL</span>
              <input
                className="input-sm"
                placeholder="https://yourproject.supabase.co"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
              />
            </label>
            <label className="block-label">
              <span>Studio Room ID</span>
              <input
                className="input-sm"
                placeholder="beckllen-main"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
              />
            </label>
          </div>

          <label className="block-label" style={{ marginTop: 10 }}>
            <span>Supabase Anon Key</span>
            <input
              className="input-sm"
              type="password"
              placeholder="eyJhbGciOi..."
              value={supabaseAnonKey}
              onChange={(e) => setSupabaseAnonKey(e.target.value)}
            />
          </label>

          <div className="inline-controls" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button type="submit" className="btn-accent" disabled={busy}>
              <Cloud size={14} /> {busy ? 'Syncing...' : 'Save & Push to Cloud'}
            </button>
            <button type="button" className="btn-ghost-sm" disabled={busy} onClick={handlePullNow}>
              <RefreshCw size={14} /> Pull Latest
            </button>
            <button type="button" className="btn-ghost-sm" onClick={handleCopyTeamLink}>
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              {copiedLink ? 'Copied Link!' : 'Copy Team Sync Link'}
            </button>
            {syncStatus.mode === 'remote' && (
              <button type="button" className="btn-ghost-sm" onClick={handleDisconnect}>
                <Unlink size={14} /> Disconnect
              </button>
            )}
            <button type="button" className="btn-ghost-sm" onClick={() => setShowSql((v) => !v)}>
              {showSql ? 'Hide Setup SQL' : 'Show 1-Minute Setup SQL'}
            </button>
          </div>

          {showSql && (
            <pre className="sync-sql-box">{SUPABASE_SQL}</pre>
          )}
        </form>
      </div>
    </div>
  );
};
