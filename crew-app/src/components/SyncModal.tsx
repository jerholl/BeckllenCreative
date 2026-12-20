import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  fetchStudioMembers,
  getSupabaseClient,
  joinBeckllenWorkspace,
  StudioMemberRecord,
  updateStudioInviteCode,
} from '../services/supabaseClient';
import { localSyncAdapter } from '../services/syncAdapter';

interface SyncModalProps {
  onClose: () => void;
}

const PENDING_JOIN_KEY = 'beckllen-pending-join-v1';

export const SyncModal: React.FC<SyncModalProps> = ({ onClose }) => {
  const { snapshot, syncStatus, importWorkspaceBackup } = useWorkspace();

  const crewNames = snapshot?.crew.map((c) => c.name) ?? [
    'Jeremy',
    'Nichole',
    'Evan',
    'Garret',
    'ZaKei',
    'Joey',
    'Aimee',
  ];

  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [crewName, setCrewName] = useState(crewNames[0] || 'Jeremy');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [members, setMembers] = useState<StudioMemberRecord[]>([]);
  const [newInviteCode, setNewInviteCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (syncStatus.mode === 'remote') {
      void fetchStudioMembers().then(setMembers);
    }
  }, [syncStatus.mode, syncStatus.crewName]);

  if (!snapshot) return null;

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await localSyncAdapter.syncSessionAndPull();
      setMessage('Signed in! Syncing Beckllen Creative workspace across browsers.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    if (!inviteCode.trim()) {
      setErrorMsg('Enter the Studio Invite Code so only Beckllen crew can access studio files.');
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      sessionStorage.setItem(
        PENDING_JOIN_KEY,
        JSON.stringify({ crewName: crewName.trim() || 'Crew', inviteCode: inviteCode.trim() })
      );

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        try {
          await joinBeckllenWorkspace(crewName.trim() || 'Crew', inviteCode.trim());
          sessionStorage.removeItem(PENDING_JOIN_KEY);
          await localSyncAdapter.syncSessionAndPull();
          setMessage(`Welcome ${crewName}! Account created and live cloud sync is active.`);
        } catch (joinErr) {
          setErrorMsg(
            joinErr instanceof Error ? joinErr.message : 'Account created, but invite code failed.'
          );
        }
      } else {
        setMessage(
          'Account created! Check your inbox for the confirmation email, then click the link to finish joining the studio.'
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setMessage(`Sent 1-click sign-in link to ${email.trim()}. Check your email on this browser.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setBusy(true);
    try {
      await joinBeckllenWorkspace(crewName.trim() || 'Crew', inviteCode.trim());
      sessionStorage.removeItem(PENDING_JOIN_KEY);
      await localSyncAdapter.syncSessionAndPull();
      setMessage('Joined Beckllen Creative Studio! Cloud sync is now active.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not verify studio invite code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    await localSyncAdapter.syncSessionAndPull();
    setBusy(false);
    setMessage('Signed out. Local edits remain cached in this browser.');
  }

  async function handlePullLatest() {
    setBusy(true);
    setErrorMsg(null);
    const res = await localSyncAdapter.pullFromCloud();
    setBusy(false);
    if (res.ok && res.snapshot) {
      setMessage('Pulled latest shared studio data from Supabase.');
    } else if (res.ok) {
      setMessage('Cloud workspace is empty—click "Push Local to Cloud" to upload this workspace.');
    } else {
      setErrorMsg(res.error ?? 'Pull failed.');
    }
  }

  async function handlePushLocal() {
    if (!snapshot) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await localSyncAdapter.pushToCloud({
      ...snapshot,
      isSeedDefault: false,
      updatedAt: new Date().toISOString(),
    });
    setBusy(false);
    if (res.ok) {
      setMessage('Pushed this browser’s workspace to Supabase. All signed-in browsers will update automatically.');
    } else {
      setErrorMsg(res.error ?? 'Push failed.');
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setMessage(null);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setNewPassword('');
      setMessage('Password updated! You can now sign in with this password on any browser.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateInviteCode(e: React.FormEvent) {
    e.preventDefault();
    if (!newInviteCode.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await updateStudioInviteCode(newInviteCode.trim());
      setNewInviteCode('');
      setMessage('Updated Studio Invite Code for future crew sign-ups.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update invite code.');
    } finally {
      setBusy(false);
    }
  }

  function handleExportBackup() {
    if (!snapshot) return;
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `beckllen-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Downloaded studio backup JSON.');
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
      setErrorMsg(err instanceof Error ? err.message : 'Could not import backup JSON.');
    }
  }

  return (
    <div
      className="sprint-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Crew Sign In and Cloud Sync"
      onClick={onClose}
    >
      <div className="sprint-modal-card sync-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header-row">
          <div>
            <span className="mono-badge">BECKLLEN CLOUD &amp; CREW ACCESS</span>
            <h3 style={{ marginTop: 6 }}>
              {syncStatus.mode === 'remote'
                ? `Cloud Synced • ${syncStatus.crewName || syncStatus.userEmail}`
                : syncStatus.needsWorkspaceJoin
                ? 'Verify Studio Invite Code'
                : 'Crew Sign-In & Cross-Browser Sync'}
            </h3>
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {message && (
          <div className="banner-info" style={{ marginTop: 12 }}>
            {message}
          </div>
        )}
        {(errorMsg || syncStatus.cloudError) && (
          <div className="sync-error-banner" style={{ marginTop: 12 }}>
            {errorMsg || syncStatus.cloudError}
          </div>
        )}

        {/* STATE 1: Not signed in */}
        {!syncStatus.userEmail && (
          <div className="sync-section-box">
            <p className="muted-sub" style={{ marginBottom: 12 }}>
              Sign in with your crew account so every edit to boards, sprints, to-dos, scripts, storyboards, and budgets saves to Supabase and syncs live across Chrome, Safari, Edge, and teammates&apos; devices.
            </p>

            <div className="revision-strip" style={{ marginTop: 0 }}>
              <button
                type="button"
                className={`revision-pill ${authMode === 'signin' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('signin');
                  setErrorMsg(null);
                }}
              >
                <LogIn size={13} /> Sign In
              </button>
              <button
                type="button"
                className={`revision-pill ${authMode === 'signup' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('signup');
                  setErrorMsg(null);
                }}
              >
                <UserPlus size={13} /> Create Crew Account
              </button>
              <button
                type="button"
                className={`revision-pill ${authMode === 'magic' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('magic');
                  setErrorMsg(null);
                }}
              >
                <Mail size={13} /> Email Magic Link
              </button>
            </div>

            {authMode === 'signin' && (
              <form onSubmit={handleSignIn} className="sync-auth-form">
                <label className="block-label">
                  <span>Email</span>
                  <input
                    className="input-sm"
                    type="email"
                    required
                    placeholder="you@beckllencreative.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="block-label">
                  <span>Password</span>
                  <input
                    className="input-sm"
                    type="password"
                    required
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <button type="submit" className="btn-accent" disabled={busy}>
                  <LogIn size={14} /> {busy ? 'Signing in...' : 'Sign In & Sync'}
                </button>
              </form>
            )}

            {authMode === 'signup' && (
              <form onSubmit={handleSignUp} className="sync-auth-form">
                <div className="sync-form-grid">
                  <label className="block-label">
                    <span>Crew Name</span>
                    <select
                      className="select-sm"
                      value={crewName}
                      onChange={(e) => setCrewName(e.target.value)}
                    >
                      {crewNames.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block-label">
                    <span>Studio Invite Code</span>
                    <input
                      className="input-sm"
                      required
                      placeholder="Ask Jeremy for invite code"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                    />
                  </label>
                </div>
                <label className="block-label">
                  <span>Email</span>
                  <input
                    className="input-sm"
                    type="email"
                    required
                    placeholder="you@beckllencreative.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="block-label">
                  <span>Create Password (min 6 chars)</span>
                  <input
                    className="input-sm"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <button type="submit" className="btn-accent" disabled={busy}>
                  <UserPlus size={14} /> {busy ? 'Creating...' : 'Create Account & Join Studio'}
                </button>
              </form>
            )}

            {authMode === 'magic' && (
              <form onSubmit={handleMagicLink} className="sync-auth-form">
                <label className="block-label">
                  <span>Email</span>
                  <input
                    className="input-sm"
                    type="email"
                    required
                    placeholder="you@beckllencreative.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <button type="submit" className="btn-accent" disabled={busy}>
                  <Mail size={14} /> {busy ? 'Sending...' : 'Send 1-Click Magic Link'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* STATE 2: Signed in, waiting to verify Studio Invite Code */}
        {syncStatus.userEmail && syncStatus.needsWorkspaceJoin && (
          <form className="sync-section-box sync-auth-form" onSubmit={handleJoinWorkspace}>
            <div className="panel-header-row">
              <div>
                <strong>Signed in as {syncStatus.userEmail}</strong>
                <p className="muted-sub">Pick your crew name and enter the Studio Invite Code once to unlock shared sync.</p>
              </div>
              <button type="button" className="btn-ghost-sm" onClick={handleSignOut}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>
            <div className="sync-form-grid">
              <label className="block-label">
                <span>Crew Member</span>
                <select
                  className="select-sm"
                  value={crewName}
                  onChange={(e) => setCrewName(e.target.value)}
                >
                  {crewNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block-label">
                <span>Studio Invite Code</span>
                <input
                  className="input-sm"
                  required
                  placeholder="Enter studio invite code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                />
              </label>
            </div>
            <button type="submit" className="btn-accent" disabled={busy}>
              <KeyRound size={14} /> {busy ? 'Joining...' : 'Join Beckllen Studio'}
            </button>
          </form>
        )}

        {/* STATE 3: Signed in & Cloud Synced */}
        {syncStatus.userEmail && syncStatus.mode === 'remote' && (
          <div className="sync-section-box">
            <div className="panel-header-row">
              <div className="inline-controls">
                <ShieldCheck size={18} style={{ color: 'var(--teal)' }} />
                <div>
                  <strong>
                    {syncStatus.crewName} ({syncStatus.userEmail})
                  </strong>
                  <div className="mono-dim">
                    Live Realtime Sync active • Role: {syncStatus.memberRole?.toUpperCase() || 'MEMBER'}
                  </div>
                </div>
              </div>
              <button type="button" className="btn-ghost-sm" onClick={handleSignOut} disabled={busy}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>

            <div className="inline-controls" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn-accent" onClick={handlePullLatest} disabled={busy}>
                <RefreshCw size={14} /> Pull Latest from Cloud
              </button>
              <button type="button" className="btn-ghost-sm" onClick={handlePushLocal} disabled={busy}>
                <Cloud size={14} /> Push Local to Cloud
              </button>
            </div>

            {members.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <span className="mono-dim" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Users size={13} /> Connected Crew Accounts ({members.length})
                </span>
                <div className="sprint-crew-pills" style={{ marginTop: 8 }}>
                  {members.map((m) => (
                    <span key={m.id} className="sprint-crew-pill">
                      <strong>{m.crew_name}</strong>
                      <span className="sprint-crew-hours">{m.role}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {syncStatus.memberRole === 'admin' && (
              <form className="inline-controls" style={{ marginTop: 14 }} onSubmit={handleUpdateInviteCode}>
                <input
                  className="input-sm"
                  placeholder="New studio invite code (min 4 chars)"
                  value={newInviteCode}
                  onChange={(e) => setNewInviteCode(e.target.value)}
                />
                <button type="submit" className="btn-ghost-sm" disabled={busy}>
                  <KeyRound size={13} /> Update Invite Code
                </button>
              </form>
            )}

            <form className="inline-controls" style={{ marginTop: 12 }} onSubmit={handleChangePassword}>
              <input
                className="input-sm"
                type="password"
                minLength={6}
                placeholder="Set or change my password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button type="submit" className="btn-ghost-sm" disabled={busy}>
                <KeyRound size={13} /> Set Password
              </button>
            </form>
          </div>
        )}

        {/* JSON Archive Backup (Always available) */}
        <div className="sync-section-box">
          <div className="panel-header-row">
            <div>
              <strong>Backup / Offline Export (.json)</strong>
              <p className="muted-sub">Download a full snapshot file or restore one anytime.</p>
            </div>
            <div className="inline-controls">
              <button type="button" className="btn-ghost-sm" onClick={handleExportBackup}>
                <Download size={14} /> Download
              </button>
              <label className="btn-ghost-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import
                <input type="file" accept="application/json,.json" hidden onChange={handleImportBackup} />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
