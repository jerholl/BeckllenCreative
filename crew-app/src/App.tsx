import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckSquare,
  Clapperboard,
  DollarSign,
  FileText,
  Film,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
} from 'lucide-react';
import { BreakdownModule } from './components/BreakdownModule';
import { BudgetModule } from './components/BudgetModule';
import { ScheduleModule } from './components/ScheduleModule';
import { ScreenplayModule } from './components/ScreenplayModule';
import { StoryboardModule } from './components/StoryboardModule';
import { StudioHomeView } from './components/StudioHomeView';
import { SyncModal } from './components/SyncModal';
import { TimeSprintModule } from './components/TimeSprintModule';
import { TodoModule } from './components/TodoModule';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';
import { joinBeckllenWorkspace } from './services/supabaseClient';
import { localSyncAdapter } from './services/syncAdapter';
import { FilmMedium } from './types/domain';

type TabKey = 'home' | 'schedule' | 'todos' | 'screenplay' | 'breakdown' | 'storyboard' | 'budget' | 'sprints';

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'home', label: 'Studio Showcase', icon: <Sparkles size={16} /> },
  { key: 'schedule', label: 'Monthly Roadmap', icon: <CalendarClock size={16} /> },
  { key: 'todos', label: 'Crew To-Do List', icon: <CheckSquare size={16} /> },
  { key: 'screenplay', label: 'Screenplay PDFs', icon: <FileText size={16} /> },
  { key: 'breakdown', label: 'Script Breakdown', icon: <Layers size={16} /> },
  { key: 'storyboard', label: 'Storyboard Studio', icon: <Clapperboard size={16} /> },
  { key: 'budget', label: 'Movie Magic Budget', icon: <DollarSign size={16} /> },
  { key: 'sprints', label: 'Time Sprint', icon: <Timer size={16} /> },
];

function getInitialTabFromHash(): TabKey {
  const hash = window.location.hash.replace(/^#\/?/, '').split('/')[0] as TabKey;
  if (TABS.some((t) => t.key === hash)) return hash;
  return 'home';
}

const WorkspaceShell: React.FC = () => {
  const {
    snapshot,
    syncStatus,
    activeProject,
    setActiveProject,
    createProject,
    resetDemoData,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<TabKey>(getInitialTabFromHash);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showNewProj, setShowNewProj] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCode, setNewProjCode] = useState('BC-016');
  const [newProjMedium, setNewProjMedium] = useState<FilmMedium>('Live-Action');
  const [newProjFps, setNewProjFps] = useState<12 | 24>(24);

  useEffect(() => {
    const onHash = () => setActiveTab(getInitialTabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!syncStatus.needsWorkspaceJoin) return;
    const raw = sessionStorage.getItem('beckllen-pending-join-v1');
    if (raw) {
      try {
        const pending = JSON.parse(raw) as { crewName?: string; inviteCode?: string };
        if (pending.inviteCode) {
          void joinBeckllenWorkspace(pending.crewName || 'Crew', pending.inviteCode)
            .then(() => {
              sessionStorage.removeItem('beckllen-pending-join-v1');
              return localSyncAdapter.syncSessionAndPull();
            })
            .catch(() => {
              setShowSyncModal(true);
            });
          return;
        }
      } catch {
        // fallback to modal
      }
    }
    setShowSyncModal(true);
  }, [syncStatus.needsWorkspaceJoin]);

  function navigateTab(tab: TabKey) {
    setActiveTab(tab);
    const nextHash = tab === 'home' ? '#/' : `#/${tab}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    createProject({
      title: newProjTitle.trim(),
      code: newProjCode.trim() || 'BC-NEW',
      medium: newProjMedium,
      fps: newProjFps,
      aspectRatio: '2.39:1',
    });
    setNewProjTitle('');
    setShowNewProj(false);
  }

  if (!snapshot || !activeProject) {
    return (
      <div style={{ padding: 48, fontFamily: 'var(--font-mono)', color: 'var(--muted)' }}>
        Loading Beckllen Creative Studio…
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div
          className="brand-header"
          style={{ cursor: 'pointer' }}
          onClick={() => navigateTab('home')}
        >
          <div className="brand-badge">
            <Film size={18} />
          </div>
          <div>
            <strong>Beckllen Creative</strong>
            <small>Live-Action • 3D • Stop-Mo</small>
          </div>
        </div>

        <div>
          <div className="nav-section-label">Studio &amp; Pre-Production</div>
          <nav className="sidebar-nav" aria-label="Workspace modules">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`sidebar-link ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => navigateTab(tab.key)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => {
              if (window.confirm('Reset local demo project data back to defaults?')) {
                resetDemoData();
              }
            }}
          >
            <RotateCcw size={14} /> Reset Demo State
          </button>
        </div>
      </aside>

      <div className="studio-main">
        <header className="studio-topbar">
          <div className="topbar-left">
            <span className="mono-sm">Project:</span>
            <select
              className="select-sm"
              aria-label="Active project"
              value={activeProject.id}
              onChange={(e) => setActiveProject(e.target.value)}
            >
              {snapshot.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title} ({p.fps} FPS)
                </option>
              ))}
            </select>
            <button type="button" className="btn-ghost-sm" onClick={() => setShowNewProj((v) => !v)}>
              <Plus size={14} /> New Film
            </button>
            {showNewProj && (
              <form className="inline-controls" onSubmit={handleCreateProject}>
                <input
                  className="input-sm"
                  placeholder="Film title..."
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                />
                <input
                  className="input-sm"
                  style={{ width: 84 }}
                  value={newProjCode}
                  onChange={(e) => setNewProjCode(e.target.value)}
                />
                <select
                  className="select-sm"
                  value={newProjMedium}
                  onChange={(e) => {
                    const med = e.target.value as FilmMedium;
                    setNewProjMedium(med);
                    setNewProjFps(med === 'Stop-Motion' ? 12 : 24);
                  }}
                >
                  <option value="Live-Action">Live-Action</option>
                  <option value="Stop-Motion">Stop-Motion</option>
                  <option value="3D CG">3D CG</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
                <select
                  className="select-sm"
                  value={newProjFps}
                  onChange={(e) => setNewProjFps(Number(e.target.value) as 12 | 24)}
                >
                  <option value={24}>24 FPS</option>
                  <option value={12}>12 FPS</option>
                </select>
                <button type="submit" className="btn-accent">Create</button>
              </form>
            )}
          </div>

          <div className="topbar-right">
            {(() => {
              const running = snapshot.activeSprints ?? (snapshot.activeSprint ? [snapshot.activeSprint] : []);
              if (running.length === 0) return null;
              const label =
                running.length === 1
                  ? `${snapshot.crew.find((c) => c.id === running[0].crewId)?.name ?? 'Sprint'} • ${
                      running[0].targetMinutes === 60 ? '1h' : '30m'
                    } Running`
                  : `${running.length} Sprints Running`;
              return (
                <button
                  type="button"
                  className="sprint-topbar-pill"
                  onClick={() => navigateTab('sprints')}
                  title="Active time sprint(s) running — click to view or clock off"
                >
                  <span className="sprint-pulse-dot" />
                  <span>{label}</span>
                </button>
              );
            })()}
            <button
              type="button"
              className="sync-pill sync-pill-btn"
              onClick={() => setShowSyncModal(true)}
              title="Crew Sign-In & Supabase Cloud Sync"
            >
              <span
                className="sync-dot"
                style={{
                  background:
                    syncStatus.mode === 'remote'
                      ? syncStatus.connected
                        ? 'var(--teal)'
                        : '#f59e0b'
                      : syncStatus.needsWorkspaceJoin
                      ? '#f59e0b'
                      : 'var(--accent)',
                }}
              />
              {syncStatus.mode === 'remote'
                ? syncStatus.connected
                  ? `Cloud Synced • ${syncStatus.crewName || syncStatus.userEmail}`
                  : 'Cloud Sync Error'
                : syncStatus.needsWorkspaceJoin
                ? 'Finish Studio Join'
                : 'Crew Sign In / Sync'}
            </button>
          </div>
        </header>

        <main className="studio-content">
          {activeTab !== 'home' && syncStatus.mode === 'local' && (
            <div className="sync-nag-bar">
              <span>
                {syncStatus.needsWorkspaceJoin
                  ? `Signed in as ${syncStatus.userEmail} — enter the Studio Invite Code to unlock Cloud Sync.`
                  : 'Saving locally in this browser only — sign in with your crew account to save & sync across all browsers.'}
              </span>
              <button type="button" className="btn-accent" onClick={() => setShowSyncModal(true)}>
                {syncStatus.needsWorkspaceJoin ? 'Enter Invite Code' : 'Crew Sign In'}
              </button>
            </div>
          )}
          {activeTab === 'home' && <StudioHomeView onOpenTool={(t) => navigateTab(t)} />}
          {activeTab === 'schedule' && <ScheduleModule />}
          {activeTab === 'todos' && <TodoModule />}
          {activeTab === 'screenplay' && <ScreenplayModule />}
          {activeTab === 'breakdown' && <BreakdownModule />}
          {activeTab === 'storyboard' && <StoryboardModule />}
          {activeTab === 'budget' && <BudgetModule />}
          {activeTab === 'sprints' && <TimeSprintModule />}
        </main>
      </div>

      {showSyncModal && <SyncModal onClose={() => setShowSyncModal(false)} />}
    </div>
  );
};

export const App: React.FC = () => (
  <WorkspaceProvider>
    <WorkspaceShell />
  </WorkspaceProvider>
);

export default App;
