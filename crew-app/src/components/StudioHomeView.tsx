import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckSquare,
  Clapperboard,
  DollarSign,
  FileText,
  Layers,
  Timer,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export type StudioTabId =
  | 'schedule'
  | 'todos'
  | 'screenplay'
  | 'breakdown'
  | 'storyboard'
  | 'budget'
  | 'sprints';

interface StudioHomeViewProps {
  onOpenTool: (tab: StudioTabId) => void;
}

export const StudioHomeView: React.FC<StudioHomeViewProps> = ({ onOpenTool }) => {
  const {
    snapshot,
    activeProject,
    projectScenes,
    projectRevisions,
    projectBreakdowns,
    projectStoryboards,
    projectBudgetLines,
  } = useWorkspace();

  const roadmapCount = snapshot?.roadmapItems.length ?? 0;
  const openTasksCount = (snapshot?.tasks ?? []).filter((t) => !t.completed).length;
  const totalTasksCount = snapshot?.tasks.length ?? 0;
  const sprintCount = snapshot?.timeSprints?.length ?? 0;
  const activeSprintsCount =
    snapshot?.activeSprints?.length ?? (snapshot?.activeSprint ? 1 : 0);
  const productions = snapshot?.productions ?? [];

  const estimatedBudget = projectBudgetLines.reduce((sum, l) => {
    const base = l.units * l.rate + l.otHours * (l.rate / 8) * l.otMultiplier;
    return sum + base * (1 + l.fringePct / 100);
  }, 0);

  const tools: Array<{
    id: StudioTabId;
    tag: string;
    title: string;
    description: string;
    stat: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'schedule',
      tag: '01 • Boards',
      title: 'Monthly Roadmap',
      description: 'Trello boards for KnightHawk, Immortal Vault & Steinmetz plus moveable blanket templates.',
      stat: `${roadmapCount} card${roadmapCount === 1 ? '' : 's'}`,
      icon: <CalendarClock size={18} />,
    },
    {
      id: 'todos',
      tag: '02 • Tasks',
      title: 'Crew To-Do List',
      description: 'Track department tasks, assignees, due dates & completion across the crew.',
      stat: `${openTasksCount} open / ${totalTasksCount} total`,
      icon: <CheckSquare size={18} />,
    },
    {
      id: 'sprints',
      tag: '03 • Sprints',
      title: 'Time Sprint',
      description: 'Monthly calendar for 30m & 1hr sprints, concurrent timers, under/over tracking & daily notes.',
      stat:
        activeSprintsCount > 0
          ? `${activeSprintsCount} live • ${sprintCount} logged`
          : `${sprintCount} logged sprint${sprintCount === 1 ? '' : 's'}`,
      icon: <Timer size={18} />,
    },
    {
      id: 'screenplay',
      tag: '04 • Scripts',
      title: 'Screenplay PDFs',
      description: 'Upload Fade In PDFs, read pages in pdf.js, auto-detect headings & track revisions.',
      stat: `${projectRevisions.length} rev • ${projectScenes.length} scenes`,
      icon: <FileText size={18} />,
    },
    {
      id: 'breakdown',
      tag: '05 • Breakdown',
      title: 'Script Breakdown',
      description: 'Tag Cast, Props, Wardrobe, SFX/VFX, Locations & Vehicles with CSV/print export.',
      stat: `${projectBreakdowns.length} tagged`,
      icon: <Layers size={18} />,
    },
    {
      id: 'storyboard',
      tag: '06 • Storyboards',
      title: 'Storyboard Studio',
      description: 'Draw frames, dial 12–135mm lenses, place clipart props, pose mannequins & adjust depth.',
      stat: `${projectStoryboards.length} frame${projectStoryboards.length === 1 ? '' : 's'}`,
      icon: <Clapperboard size={18} />,
    },
    {
      id: 'budget',
      tag: '07 • Budget',
      title: 'Movie Magic Budget',
      description: 'Account-coded budget lines, OT/fringe toggles, actuals variance & CSV export.',
      stat: `$${Math.round(estimatedBudget).toLocaleString()} est.`,
      icon: <DollarSign size={18} />,
    },
  ];

  return (
    <div className="module-stack">
      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Beckllen Creative — Crew Hub</h2>
            <p className="muted-sub">
              Pick where you want to jump in. Active film:{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {activeProject ? `${activeProject.code} — ${activeProject.title}` : 'Studio Workspace'}
              </strong>
            </p>
          </div>
          {productions.length > 0 && (
            <div className="inline-controls" style={{ flexWrap: 'wrap' }}>
              <span className="mono-dim">Boards:</span>
              {productions.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  className="revision-pill"
                  onClick={() => onOpenTool('schedule')}
                  title={`Open ${prod.name} on Monthly Roadmap`}
                >
                  <span className="sprint-crew-dot" style={{ background: prod.color }} />
                  <span>{prod.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="tool-launch-grid crew-hub-grid">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className="tool-launch-card crew-hub-card"
            onClick={() => onOpenTool(tool.id)}
          >
            <div className="crew-hub-card-top">
              <span className="mono-badge">{tool.tag}</span>
              <span className="crew-hub-icon">{tool.icon}</span>
            </div>
            <strong>{tool.title}</strong>
            <small>{tool.description}</small>
            <div className="crew-hub-card-foot">
              <span className="mono-dim">{tool.stat}</span>
              <ArrowRight size={14} />
            </div>
          </button>
        ))}
      </section>
    </div>
  );
};
