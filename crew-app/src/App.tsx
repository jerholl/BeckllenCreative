import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckSquare,
  Clapperboard,
  DollarSign,
  ExternalLink,
  FileText,
  Film,
  Layers,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { BreakdownModule } from './components/BreakdownModule';
import { BudgetModule } from './components/BudgetModule';
import { ScheduleModule } from './components/ScheduleModule';
import { ScreenplayModule } from './components/ScreenplayModule';
import { StoryboardModule } from './components/StoryboardModule';
import { TodoModule } from './components/TodoModule';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';

type TabKey = 'schedule' | 'todos' | 'screenplay' | 'breakdown' | 'storyboard' | 'budget';

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'schedule', label: 'Schedule & Rotation', icon: <CalendarClock size={16} /> },
  { key: 'todos', label: 'Crew To-Do List', icon: <CheckSquare size={16} /> },
  { key: 'screenplay', label: 'Screenplay PDFs', icon: <FileText size={16} /> },
  { key: 'breakdown', label: 'Script Breakdown', icon: <Layers size={16} /> },
  { key: 'storyboard', label: 'Storyboard Studio', icon: <Clapperboard size={16} /> },
  { key: 'budget', label: 'Movie Magic Budget', icon: <DollarSign size={16} /> },
];

function getInitialTabFromPath(): TabKey {
  const path = window.location.pathname.replace(/^\/app\/?/, '').split('/')[0] as TabKey;
  if (TABS.some((t) => t.key === path)) return path;
  return 'schedule';
}

const WorkspaceShell: React.FC = () => {
  const {
    snapshot,
    syncStatus,
    activeProject,
    activeCrew,
    setActiveCrew,
    setActiveProject,
    createProject,
    resetDemoData,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<TabKey>(getInitialTabFromPath);
  const [showNewProj, setShowNewProj] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCode, setNewProjCode] = useState('BC-015');

  useEffect(() => {
    const onPop = () => setActiveTab(getInitialTabFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigateTab(tab: TabKey) {
    setActiveTab(tab);
    const target = `/app/${tab}`;
    if (window.location.pathname !== target) {
      window.history.pushState(null, '', target);
    }
  }

  function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    createProject({
      title: newProjTitle.trim(),
      code: newProjCode.trim() || 'BC-NEW',
      medium: 'Hybrid',
      fps: 12,
      aspectRatio: '2.39:1',
    });
    setNewProjTitle('');
    setShowNewProj(false);
  }

  if (!snapshot || !activeProject || !activeCrew) {
    return (
      <div style={{ padding: 48, fontFamily: 'var(--font-mono)', color: 'var(--muted)' }}>
        Initializing Beckllen Crew Workspace…
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div className="brand-header">
          <div className="brand-badge">
            <Film size={18} />
          </div>
          <div>
            <strong>Beckllen Crew</strong>
            <small>Pre-Prod &amp; Stage</small>
          </div>
        </div>

        <div>
          <div className="nav-section-label">Production Modules</div>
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
          <a href="/" className="public-site-link">
            <ExternalLink size={14} /> Public Studio Site (/)
          </a>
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
                  placeholder="Project title..."
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                />
                <input
                  className="input-sm"
                  style={{ width: 84 }}
                  value={newProjCode}
                  onChange={(e) => setNewProjCode(e.target.value)}
                />
                <button type="submit" className="btn-accent">Create</button>
              </form>
            )}
          </div>

          <div className="topbar-right">
            <span className="mono-sm">Active Crew:</span>
            <select
              className="select-sm"
              aria-label="Active crew profile"
              value={activeCrew.id}
              onChange={(e) => setActiveCrew(e.target.value)}
            >
              {snapshot.crew.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.department})
                </option>
              ))}
            </select>
            <span className="sync-pill" title="IndexedDB + BroadcastChannel cross-tab sync">
              <span className="sync-dot" />
              {syncStatus.mode === 'local' ? 'Local Sync Ready' : 'Cloud Synced'}
            </span>
          </div>
        </header>

        <main className="studio-content">
          {activeTab === 'schedule' && <ScheduleModule />}
          {activeTab === 'todos' && <TodoModule />}
          {activeTab === 'screenplay' && <ScreenplayModule />}
          {activeTab === 'breakdown' && <BreakdownModule />}
          {activeTab === 'storyboard' && <StoryboardModule />}
          {activeTab === 'budget' && <BudgetModule />}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => (
  <WorkspaceProvider>
    <WorkspaceShell />
  </WorkspaceProvider>
);

export default App;
