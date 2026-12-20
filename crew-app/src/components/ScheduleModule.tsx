import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Download,
  GripVertical,
  Kanban,
  Layers,
  Lock,
  Plus,
  Star,
  Table2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  BlanketTemplate,
  BlanketTemplateItem,
  Department,
  RoadmapCategory,
  RoadmapItem,
  ScheduleLaneId,
  TaskStatus,
  UUID,
} from '../types/domain';
import { downloadCsv } from '../utils/csvExport';
import { newUuid, nowIso } from '../utils/id';

type BoardGrouping = 'status' | 'month' | 'week';

const STATUS_COLUMNS: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'not-started', title: 'Not Started', accent: '#94a3b8' },
  { id: 'in-progress', title: 'In Progress', accent: '#60a5fa' },
  { id: 'done', title: 'Completed', accent: '#38e8c6' },
];

const WEEK_COLUMNS: Array<{ id: ScheduleLaneId; title: string; accent: string }> = [
  { id: 'week-1', title: 'Week 1 • Plan & Script', accent: '#94a3b8' },
  { id: 'week-2', title: 'Week 2 • Props, Sets & Casting', accent: '#f59e0b' },
  { id: 'week-3', title: 'Week 3 • Camera, Boards & Promo', accent: '#60a5fa' },
  { id: 'week-4', title: 'Week 4 • Shoot & Delivery', accent: '#38e8c6' },
];

const STATUS_LABEL: Record<TaskStatus, string> = {
  'not-started': 'Not Started',
  'in-progress': 'In Progress',
  done: 'Completed',
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function computeNextMonthLabel(existing: string[]): string {
  for (let i = existing.length - 1; i >= 0; i -= 1) {
    const match = existing[i].match(/^([A-Za-z]{3})\s+(\d{4})$/);
    if (match) {
      const mIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === match[1].toLowerCase());
      const yr = Number(match[2]);
      if (mIdx !== -1 && !Number.isNaN(yr)) {
        const nextIdx = (mIdx + 1) % 12;
        const nextYr = mIdx === 11 ? yr + 1 : yr;
        const candidate = `${MONTH_NAMES[nextIdx]} ${nextYr}`;
        if (!existing.includes(candidate)) return candidate;
      }
    }
  }
  return `Month ${existing.length + 1}`;
}

function trackToCategory(track: string): RoadmapCategory {
  const t = track.toLowerCase();
  if (t.includes('podcast')) return 'Podcast';
  if (t.includes('social')) return 'Social Media';
  if (t.includes('prop')) return 'Props & Art';
  if (t.includes('loc')) return 'Locations';
  if (t.includes('short') || t.includes('anim')) return 'Shoot Day';
  if (t.includes('doc') || t.includes('audio')) return 'Post & VFX';
  return 'Admin';
}

function trackToDept(track: string): Department {
  const t = track.toLowerCase();
  if (t.includes('podcast')) return 'Podcast';
  if (t.includes('prop')) return 'Art & Fabrication';
  if (t.includes('anim')) return 'Stop-Motion';
  if (t.includes('short')) return 'Direction';
  if (t.includes('doc') || t.includes('audio')) return 'Post & Sound';
  return 'Production';
}

export const ScheduleModule: React.FC = () => {
  const {
    snapshot,
    activeProject,
    activeCrew,
    mutateSnapshot,
    claimSceneLock,
    releaseSceneLock,
    isSceneLockedByOther,
  } = useWorkspace();

  // Dedicated 3-board switcher: KnightHawk | Immortal Vault | Steinmetz (+ All Boards)
  const [activeBoard, setActiveBoard] = useState<string>('KnightHawk');
  const [sheetTab, setSheetTab] = useState<'master' | 'completed' | string>('Dec 2026');
  const [viewMode, setViewMode] = useState<'board' | 'sheet'>('board');
  const [boardGrouping, setBoardGrouping] = useState<BoardGrouping>('status');
  const [showTemplates, setShowTemplates] = useState(true);

  // Filters
  const [filterTrack, setFilterTrack] = useState<string>('ALL');
  const [filterImportantOnly, setFilterImportantOnly] = useState(false);

  // Trello inline "+ Add a card" per column
  const [addingColId, setAddingColId] = useState<string | null>(null);
  const [colDraftTitle, setColDraftTitle] = useState('');
  const [colDraftTrack, setColDraftTrack] = useState('Socials');

  // Card Detail Modal
  const [editingCardId, setEditingCardId] = useState<UUID | null>(null);

  // Add Month / Production / Track inline inputs
  const [newMonthName, setNewMonthName] = useState('');
  const [monthMsg, setMonthMsg] = useState<string | null>(null);
  const [newProdName, setNewProdName] = useState('');
  const [newTrackName, setNewTrackName] = useState('');

  // Quick-add row for Sheet mode
  const [newMonth, setNewMonth] = useState('Dec 2026');
  const [newTrack, setNewTrack] = useState('Socials');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newImportant, setNewImportant] = useState(false);

  // Blanket Template creation / editing
  const [newTplName, setNewTplName] = useState('');
  const [newTplDesc, setNewTplDesc] = useState('');
  const [tplDraftTask, setTplDraftTask] = useState<Record<string, string>>({});
  const [tplDraftProd, setTplDraftProd] = useState<Record<string, string>>({});
  const [tplDraftTrack, setTplDraftTrack] = useState<Record<string, string>>({});

  // Drag state
  const [dragRowId, setDragRowId] = useState<UUID | null>(null);
  const [dragTemplateId, setDragTemplateId] = useState<UUID | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);
  const [dragOverTab, setDragOverTab] = useState<string | null>(null);

  const months = snapshot?.months ?? ['Dec 2026', 'Jan 2027', 'Feb 2027'];
  const productions = snapshot?.productions ?? [
    { id: 'kh', name: 'KnightHawk', color: '#fb7185' },
    { id: 'iv', name: 'Immortal Vault', color: '#4ade80' },
    { id: 'st', name: 'Steinmetz', color: '#60a5fa' },
  ];
  const tracks = snapshot?.tracks ?? [];
  const templates = snapshot?.blanketTemplates ?? [];
  const allItems = snapshot?.roadmapItems ?? [];

  const targetStampMonth =
    sheetTab !== 'master' && sheetTab !== 'completed' ? sheetTab : months[0] ?? 'Dec 2026';

  const defaultProdForNewCard =
    activeBoard === 'ALL' ? productions[0]?.name ?? 'KnightHawk' : activeBoard;

  const boardItems = useMemo(() => {
    return allItems
      .filter((item) => {
        if (activeBoard !== 'ALL' && item.production !== activeBoard) return false;
        if (boardGrouping === 'month' && viewMode === 'board') return true;
        if (sheetTab === 'completed') return item.status === 'done';
        if (sheetTab !== 'master') return item.month === sheetTab;
        return true;
      })
      .sort((a, b) => a.scheduleOrder - b.scheduleOrder || a.updatedAt.localeCompare(b.updatedAt));
  }, [allItems, activeBoard, sheetTab, boardGrouping, viewMode]);

  const filteredRows = useMemo(() => {
    return boardItems.filter((item) => {
      if (filterTrack !== 'ALL' && item.track !== filterTrack) return false;
      if (filterImportantOnly && !item.important) return false;
      return true;
    });
  }, [boardItems, filterTrack, filterImportantOnly]);

  const kpis = useMemo(() => {
    const total = boardItems.length;
    const completed = boardItems.filter((i) => i.status === 'done').length;
    const inProgress = boardItems.filter((i) => i.status === 'in-progress').length;
    const notStarted = boardItems.filter((i) => i.status === 'not-started').length;
    const pct = total > 0 ? (completed / total) * 100 : 0;
    return { total, completed, inProgress, notStarted, pct };
  }, [boardItems]);

  const editingCard = allItems.find((i) => i.id === editingCardId) ?? null;

  if (!snapshot || !activeProject || !activeCrew) return null;

  function getProdColor(name: string): string {
    return productions.find((p) => p.name === name)?.color ?? '#94a3b8';
  }

  function updateRow(id: UUID, patch: Partial<RoadmapItem>) {
    if (isSceneLockedByOther(id)) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: (prev.roadmapItems ?? []).map((r) =>
        r.id === id ? { ...r, ...patch, updatedAt: ts } : r
      ),
    }));
  }

  function deleteRow(id: UUID) {
    if (isSceneLockedByOther(id)) return;
    if (editingCardId === id) setEditingCardId(null);
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: (prev.roadmapItems ?? []).filter((r) => r.id !== id),
    }));
  }

  function handleAddCardToColumn(colId: string, e: React.FormEvent) {
    e.preventDefault();
    if (!colDraftTitle.trim() || !activeProject || !activeCrew) return;
    const ts = nowIso();
    const item: RoadmapItem = {
      id: newUuid(),
      projectId: activeProject.id,
      month: boardGrouping === 'month' ? colId : targetStampMonth,
      production: defaultProdForNewCard,
      track: colDraftTrack || tracks[0] || 'Socials',
      title: colDraftTitle.trim(),
      important: false,
      category: trackToCategory(colDraftTrack),
      department: trackToDept(colDraftTrack),
      linkedSceneId: null,
      scheduleLane: boardGrouping === 'week' ? (colId as ScheduleLaneId) : 'week-1',
      scheduleOrder: allItems.length,
      scheduledDate: '2026-12-15',
      status: boardGrouping === 'status' ? (colId as TaskStatus) : 'not-started',
      assignedCrewIds: [],
      assignedRole: 'Producer / Director',
      notes: '',
      updatedAt: ts,
    };
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...(prev.roadmapItems ?? []), item],
    }));
    setColDraftTitle('');
    setAddingColId(null);
  }

  function addSheetRow(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !activeProject || !activeCrew) return;
    const ts = nowIso();
    const rowMonth =
      sheetTab !== 'master' && sheetTab !== 'completed' ? sheetTab : newMonth || months[0] || 'Dec 2026';

    const item: RoadmapItem = {
      id: newUuid(),
      projectId: activeProject.id,
      month: rowMonth,
      production: defaultProdForNewCard,
      track: newTrack || tracks[0] || 'Misc',
      title: newTaskTitle.trim(),
      important: newImportant,
      category: trackToCategory(newTrack),
      department: trackToDept(newTrack),
      linkedSceneId: null,
      scheduleLane: 'week-1',
      scheduleOrder: allItems.length,
      scheduledDate: '2026-12-15',
      status: 'not-started',
      assignedCrewIds: [],
      assignedRole: 'Producer / Director',
      notes: '',
      updatedAt: ts,
    };

    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...(prev.roadmapItems ?? []), item],
    }));
    setNewTaskTitle('');
    setNewImportant(false);
  }

  function stampBlanketTemplate(
    templateId: UUID,
    monthName: string,
    overrideStatus?: TaskStatus,
    overrideLane?: ScheduleLaneId
  ) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl || !activeProject || !activeCrew) return;
    const ts = nowIso();
    const lanes: ScheduleLaneId[] = ['week-1', 'week-2', 'week-3', 'week-4'];

    const stamped: RoadmapItem[] = tpl.items.map((item, idx) => ({
      id: newUuid(),
      projectId: activeProject.id,
      month: monthName,
      production: activeBoard !== 'ALL' ? activeBoard : item.production,
      track: item.track,
      title: item.task,
      important: item.important,
      category: item.category,
      department: item.department,
      linkedSceneId: null,
      scheduleLane: overrideLane ?? lanes[idx % lanes.length],
      scheduleOrder: allItems.length + idx,
      scheduledDate: '2026-12-15',
      status: overrideStatus ?? item.status,
      assignedCrewIds: [],
      assignedRole: 'Producer / Director',
      notes: `From template: ${tpl.name}`,
      updatedAt: ts,
    }));

    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...(prev.roadmapItems ?? []), ...stamped],
    }));
  }

  function handleDropOnColumn(colId: string) {
    if (dragTemplateId) {
      if (boardGrouping === 'month') {
        stampBlanketTemplate(dragTemplateId, colId);
      } else if (boardGrouping === 'status') {
        stampBlanketTemplate(dragTemplateId, targetStampMonth, colId as TaskStatus);
      } else {
        stampBlanketTemplate(dragTemplateId, targetStampMonth, undefined, colId as ScheduleLaneId);
      }
      setDragTemplateId(null);
      return;
    }

    if (dragRowId) {
      if (boardGrouping === 'status') {
        updateRow(dragRowId, { status: colId as TaskStatus });
      } else if (boardGrouping === 'month') {
        updateRow(dragRowId, { month: colId });
      } else {
        updateRow(dragRowId, { scheduleLane: colId as ScheduleLaneId });
      }
      setDragRowId(null);
    }
  }

  function createBlanketTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTplName.trim()) return;
    const ts = nowIso();
    const tpl: BlanketTemplate = {
      id: newUuid(),
      name: newTplName.trim(),
      description: newTplDesc.trim() || 'Reusable production blanket checklist.',
      items: [
        {
          id: newUuid(),
          production: defaultProdForNewCard,
          track: tracks[0] ?? 'Socials',
          task: 'New template task — edit or add more rows',
          important: false,
          status: 'not-started',
          category: 'Admin',
          department: 'Production',
        },
      ],
      updatedAt: ts,
    };
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: [...(prev.blanketTemplates ?? []), tpl],
    }));
    setNewTplName('');
    setNewTplDesc('');
  }

  function saveCurrentMonthAsTemplate() {
    if (boardItems.length === 0) return;
    const ts = nowIso();
    const prefix = activeBoard === 'ALL' ? 'All Boards' : activeBoard;
    const label = sheetTab === 'master' ? `${prefix} Master Blanket` : `${prefix} • ${sheetTab} Blanket`;
    const tpl: BlanketTemplate = {
      id: newUuid(),
      name: label,
      description: `Captured ${boardItems.length} cards from ${prefix}.`,
      items: boardItems.map((row) => ({
        id: newUuid(),
        production: row.production,
        track: row.track,
        task: row.title,
        important: row.important,
        status: 'not-started',
        category: row.category,
        department: row.department,
      })),
      updatedAt: ts,
    };
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: [...(prev.blanketTemplates ?? []), tpl],
    }));
  }

  function deleteBlanketTemplate(tplId: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: (prev.blanketTemplates ?? []).filter((t) => t.id !== tplId),
    }));
  }

  function addItemToTemplate(tplId: UUID) {
    const text = (tplDraftTask[tplId] ?? '').trim();
    if (!text) return;
    const prod = tplDraftProd[tplId] || defaultProdForNewCard;
    const trk = tplDraftTrack[tplId] || tracks[0] || 'Misc';
    const ts = nowIso();
    const newItem: BlanketTemplateItem = {
      id: newUuid(),
      production: prod,
      track: trk,
      task: text,
      important: false,
      status: 'not-started',
      category: trackToCategory(trk),
      department: trackToDept(trk),
    };
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: (prev.blanketTemplates ?? []).map((t) =>
        t.id === tplId ? { ...t, items: [...t.items, newItem], updatedAt: ts } : t
      ),
    }));
    setTplDraftTask((d) => ({ ...d, [tplId]: '' }));
  }

  function removeItemFromTemplate(tplId: UUID, itemId: UUID) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: (prev.blanketTemplates ?? []).map((t) =>
        t.id === tplId
          ? { ...t, items: t.items.filter((i) => i.id !== itemId), updatedAt: ts }
          : t
      ),
    }));
  }

  function moveTemplateItem(tplId: UUID, itemId: UUID, dir: -1 | 1) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: (prev.blanketTemplates ?? []).map((t) => {
        if (t.id !== tplId) return t;
        const idx = t.items.findIndex((i) => i.id === itemId);
        const target = idx + dir;
        if (idx === -1 || target < 0 || target >= t.items.length) return t;
        const nextItems = [...t.items];
        const [moved] = nextItems.splice(idx, 1);
        nextItems.splice(target, 0, moved);
        return { ...t, items: nextItems, updatedAt: ts };
      }),
    }));
  }

  function handleAddMonth(e: React.FormEvent) {
    e.preventDefault();
    const typed = newMonthName.trim();
    const m = typed || computeNextMonthLabel(months);
    if (months.some((x) => x.toLowerCase() === m.toLowerCase())) {
      setSheetTab(m);
      setMonthMsg(`Switched to existing month "${m}".`);
      return;
    }
    mutateSnapshot((prev) => ({
      ...prev,
      months: [...(prev.months ?? ['Dec 2026', 'Jan 2027', 'Feb 2027']), m],
    }));
    setNewMonthName('');
    setNewMonth(m);
    if (boardGrouping !== 'month') {
      setSheetTab(m);
    }
    setMonthMsg(`Added month "${m}".`);
  }

  function handleAddProduction(e: React.FormEvent) {
    e.preventDefault();
    const p = newProdName.trim();
    if (!p || productions.some((x) => x.name.toLowerCase() === p.toLowerCase())) return;
    const palette = ['#fb7185', '#4ade80', '#60a5fa', '#f59e0b', '#c084fc', '#38e8c6'];
    mutateSnapshot((prev) => ({
      ...prev,
      productions: [
        ...(prev.productions ?? []),
        { id: newUuid(), name: p, color: palette[(prev.productions ?? []).length % palette.length] },
      ],
    }));
    setNewProdName('');
    setActiveBoard(p);
  }

  function handleAddTrack(e: React.FormEvent) {
    e.preventDefault();
    const t = newTrackName.trim();
    if (!t || tracks.includes(t)) return;
    mutateSnapshot((prev) => ({ ...prev, tracks: [...(prev.tracks ?? []), t] }));
    setNewTrackName('');
  }

  function handleExportCsv() {
    downloadCsv(
      `beckllen-${activeBoard.toLowerCase().replace(/\s+/g, '-')}-${sheetTab.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Month', 'Board', 'Track', 'Task', 'Important', 'Status'],
      filteredRows.map((r) => [
        r.month,
        r.production,
        r.track,
        r.title,
        r.important ? 'YES' : 'NO',
        STATUS_LABEL[r.status],
      ])
    );
  }

  const columns: Array<{ id: string; title: string; accent: string }> =
    boardGrouping === 'status'
      ? STATUS_COLUMNS
      : boardGrouping === 'month'
      ? months.map((m) => ({ id: m, title: m, accent: '#38e8c6' }))
      : WEEK_COLUMNS;

  function getColumnCards(colId: string): RoadmapItem[] {
    if (boardGrouping === 'status') return filteredRows.filter((i) => i.status === colId);
    if (boardGrouping === 'month') return filteredRows.filter((i) => i.month === colId);
    return filteredRows.filter((i) => i.scheduleLane === colId);
  }

  const boardNameLabel = activeBoard === 'ALL' ? 'ALL PRODUCTION BOARDS' : `${activeBoard.toUpperCase()} BOARD`;
  const sheetHeading =
    boardGrouping === 'month' && viewMode === 'board'
      ? `${boardNameLabel} — ALL MONTHS`
      : sheetTab === 'master'
      ? `${boardNameLabel} — MASTER SCHEDULE`
      : sheetTab === 'completed'
      ? `${boardNameLabel} — COMPLETED`
      : `${boardNameLabel} — ${sheetTab.toUpperCase()}`;

  return (
    <div className="module-stack">
      {/* 3-BOARD SWITCHER BAR (KnightHawk, Immortal Vault, Steinmetz + All Boards) */}
      <div className="board-switcher-bar">
        <div className="inline-controls">
          <span className="mono-sm" style={{ marginRight: 4 }}>Boards:</span>
          {productions.map((prod) => {
            const count = allItems.filter((i) => i.production === prod.name).length;
            const isActive = activeBoard === prod.name;
            return (
              <button
                key={prod.id}
                type="button"
                className={`board-switch-btn ${isActive ? 'active' : ''}`}
                style={
                  isActive
                    ? { borderColor: prod.color, background: `${prod.color}22`, color: 'var(--ink)' }
                    : undefined
                }
                onClick={() => setActiveBoard(prod.name)}
              >
                <span className="dot" style={{ background: prod.color }} />
                <span>{prod.name}</span>
                <small>{count}</small>
              </button>
            );
          })}
          <button
            type="button"
            className={`board-switch-btn ${activeBoard === 'ALL' ? 'active' : ''}`}
            onClick={() => setActiveBoard('ALL')}
          >
            <span>All Boards</span>
            <small>{allItems.length}</small>
          </button>
        </div>

        <form className="inline-controls" onSubmit={handleAddProduction}>
          <input
            className="input-sm"
            style={{ width: 140 }}
            placeholder="New board..."
            value={newProdName}
            onChange={(e) => setNewProdName(e.target.value)}
          />
          <button type="submit" className="btn-ghost-sm">
            <Plus size={13} /> Board
          </button>
        </form>
      </div>

      {/* BOARD HEADER + KPI SUMMARY */}
      <div className="sheet-banner-card">
        <div className="sheet-banner-top">
          <div>
            <h2>{sheetHeading}</h2>
            <p className="muted-sm">
              Drag cards across columns, click any card to edit details, or drag Moveable Blanket Templates straight into a list.
            </p>
          </div>
          <div className="inline-controls">
            <button
              type="button"
              className={`btn-ghost-sm ${showTemplates ? 'active-chip' : ''}`}
              onClick={() => setShowTemplates((v) => !v)}
            >
              <Layers size={14} /> Blanket Templates ({templates.length})
            </button>
            <div className="segmented">
              <button type="button" className={viewMode === 'board' ? 'active' : ''} onClick={() => setViewMode('board')}>
                <Kanban size={14} /> Trello Board
              </button>
              <button type="button" className={viewMode === 'sheet' ? 'active' : ''} onClick={() => setViewMode('sheet')}>
                <Table2 size={14} /> Sheet Table
              </button>
            </div>
            <button type="button" className="btn-ghost-sm" onClick={handleExportCsv}>
              <Download size={14} /> CSV
            </button>
          </div>
        </div>

        <div className="sheet-kpi-bar">
          <div className="sheet-kpi">
            <span>Total Cards</span>
            <strong>{kpis.total}</strong>
          </div>
          <div className="sheet-kpi">
            <span>Completed</span>
            <strong style={{ color: 'var(--teal)' }}>{kpis.completed}</strong>
          </div>
          <div className="sheet-kpi">
            <span>In Progress</span>
            <strong style={{ color: '#60a5fa' }}>{kpis.inProgress}</strong>
          </div>
          <div className="sheet-kpi">
            <span>Not Started</span>
            <strong style={{ color: 'var(--muted)' }}>{kpis.notStarted}</strong>
          </div>
          <div className="sheet-kpi">
            <span>Completion Rate</span>
            <strong>{kpis.pct.toFixed(1)}%</strong>
          </div>
          <div className="sheet-kpi">
            <span>Progress</span>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${kpis.pct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* MONTH TABS + WORKING ADD MONTH */}
      <div className="month-tabs-bar">
        {!(viewMode === 'board' && boardGrouping === 'month') && (
          <>
            <button
              type="button"
              className={`month-tab ${sheetTab === 'master' ? 'active' : ''}`}
              onClick={() => setSheetTab('master')}
            >
              Master Schedule
            </button>
            {months.map((m) => {
              const count = allItems.filter(
                (i) => i.month === m && (activeBoard === 'ALL' || i.production === activeBoard)
              ).length;
              return (
                <button
                  key={m}
                  type="button"
                  className={`month-tab ${sheetTab === m ? 'active' : ''} ${dragOverTab === m ? 'drag-over' : ''}`}
                  onClick={() => {
                    setSheetTab(m);
                    setNewMonth(m);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverTab(m);
                  }}
                  onDragLeave={() => setDragOverTab(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverTab(null);
                    if (dragTemplateId) {
                      stampBlanketTemplate(dragTemplateId, m);
                      setDragTemplateId(null);
                    } else if (dragRowId) {
                      updateRow(dragRowId, { month: m });
                      setDragRowId(null);
                    }
                  }}
                >
                  {m} ({count})
                </button>
              );
            })}
            <button
              type="button"
              className={`month-tab ${sheetTab === 'completed' ? 'active' : ''}`}
              onClick={() => setSheetTab('completed')}
            >
              Completed
            </button>
          </>
        )}

        <div className="inline-controls" style={{ marginLeft: 'auto' }}>
          {viewMode === 'board' && (
            <div className="segmented">
              <button
                type="button"
                className={boardGrouping === 'status' ? 'active' : ''}
                onClick={() => setBoardGrouping('status')}
              >
                Lists: Status
              </button>
              <button
                type="button"
                className={boardGrouping === 'month' ? 'active' : ''}
                onClick={() => setBoardGrouping('month')}
              >
                Lists: Months
              </button>
              <button
                type="button"
                className={boardGrouping === 'week' ? 'active' : ''}
                onClick={() => setBoardGrouping('week')}
              >
                Lists: Weeks
              </button>
            </div>
          )}

          <form className="inline-controls" onSubmit={handleAddMonth}>
            <input
              className="input-sm"
              style={{ width: 122 }}
              placeholder={computeNextMonthLabel(months)}
              value={newMonthName}
              onChange={(e) => setNewMonthName(e.target.value)}
            />
            <button type="submit" className="btn-accent" style={{ padding: '7px 12px' }}>
              <Plus size={13} /> Add Month
            </button>
          </form>
        </div>
      </div>

      {monthMsg && (
        <div className="banner-info" style={{ marginBottom: 0 }}>
          {monthMsg}
        </div>
      )}

      {/* FILTER BAR */}
      <div className="panel-card" style={{ padding: '14px 18px' }}>
        <div className="panel-header-row" style={{ marginBottom: 0 }}>
          <div className="inline-controls">
            <select className="select-sm" value={filterTrack} onChange={(e) => setFilterTrack(e.target.value)}>
              <option value="ALL">All Tracks</option>
              {tracks.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <button
              type="button"
              className={`btn-ghost-sm ${filterImportantOnly ? 'active-chip' : ''}`}
              onClick={() => setFilterImportantOnly((v) => !v)}
            >
              <Star size={13} /> Important Only
            </button>
          </div>
          <div className="inline-controls">
            <button type="button" className="btn-ghost-sm" onClick={saveCurrentMonthAsTemplate}>
              <BookmarkPlus size={14} /> Save View as Blanket Template
            </button>
          </div>
        </div>
      </div>

      {/* MAIN TRELLO BOARD OR SHEET */}
      {viewMode === 'board' ? (
        <div className="trello-board-scroll">
          {columns.map((col) => {
            const cards = getColumnCards(col.id);
            const isAdding = addingColId === col.id;
            return (
              <div
                key={col.id}
                className={`trello-list ${dragOverColId === col.id ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColId(col.id);
                }}
                onDragLeave={() => setDragOverColId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColId(null);
                  handleDropOnColumn(col.id);
                }}
              >
                <div className="trello-list-head">
                  <div className="inline-controls">
                    <span className="dot" style={{ background: col.accent }} />
                    <strong>{col.title}</strong>
                  </div>
                  <span className="mono-badge">{cards.length}</span>
                </div>

                <div className="trello-cards-stack">
                  {cards.map((card) => {
                    const prodColor = getProdColor(card.production);
                    const otherLock = isSceneLockedByOther(card.id);

                    return (
                      <div
                        key={card.id}
                        draggable={!otherLock}
                        onDragStart={() => setDragRowId(card.id)}
                        onDragEnd={() => {
                          setDragRowId(null);
                          setDragOverColId(null);
                        }}
                        onClick={() => setEditingCardId(card.id)}
                        className={`trello-card ${card.important ? 'important' : ''} ${
                          otherLock ? 'locked-other' : ''
                        }`}
                      >
                        <div className="trello-card-labels">
                          <span
                            className="trello-label-pill"
                            style={{ background: `${prodColor}26`, color: prodColor, borderColor: `${prodColor}66` }}
                          >
                            {card.production}
                          </span>
                          <span className="trello-track-pill">{card.track}</span>
                          {card.important && (
                            <span className="trello-star-pill" title="Important">
                              <Star size={11} fill="currentColor" /> Important
                            </span>
                          )}
                        </div>

                        <div className="trello-card-title">{card.title}</div>

                        {card.notes && <p className="trello-card-notes">{card.notes}</p>}

                        <div className="trello-card-foot">
                          <div className="inline-controls" style={{ gap: 6 }}>
                            <span className="mono-sm">{card.month}</span>
                            {boardGrouping !== 'status' && (
                              <span className={`status-pill status-${card.status}`}>
                                {STATUS_LABEL[card.status]}
                              </span>
                            )}
                            {otherLock && (
                              <span className="lock-pill">
                                <Lock size={10} /> {otherLock.lockedByName}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            className="icon-btn"
                            style={{ padding: 4 }}
                            title="Toggle Important"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateRow(card.id, { important: !card.important });
                            }}
                          >
                            <Star
                              size={12}
                              fill={card.important ? '#facc15' : 'none'}
                              color={card.important ? '#facc15' : '#94a3b8'}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {cards.length === 0 && (
                    <div className="trello-empty-drop">Drop a card or Blanket Template here</div>
                  )}
                </div>

                {isAdding ? (
                  <form className="trello-add-composer" onSubmit={(e) => handleAddCardToColumn(col.id, e)}>
                    <textarea
                      rows={2}
                      placeholder={`Add card to ${defaultProdForNewCard}...`}
                      value={colDraftTitle}
                      onChange={(e) => setColDraftTitle(e.target.value)}
                      autoFocus
                    />
                    <div className="inline-controls" style={{ marginTop: 6 }}>
                      <select
                        className="select-xs"
                        value={colDraftTrack}
                        onChange={(e) => setColDraftTrack(e.target.value)}
                      >
                        {tracks.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div className="inline-controls" style={{ marginTop: 8 }}>
                      <button type="submit" className="btn-accent">Add Card</button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setAddingColId(null)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="trello-add-card-btn"
                    onClick={() => {
                      setAddingColId(col.id);
                      setColDraftTitle('');
                    }}
                  >
                    <Plus size={14} /> Add a card
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel-card">
          <form className="add-line-bar" onSubmit={addSheetRow}>
            {(sheetTab === 'master' || sheetTab === 'completed') && (
              <select value={newMonth} onChange={(e) => setNewMonth(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            )}
            <select value={newTrack} onChange={(e) => setNewTrack(e.target.value)}>
              {tracks.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              style={{ flex: 2, minWidth: 220 }}
              placeholder={`New task for ${defaultProdForNewCard}...`}
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
            />
            <label className="inline-controls" style={{ fontSize: '0.8rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newImportant}
                onChange={(e) => setNewImportant(e.target.checked)}
              />
              Important
            </label>
            <button type="submit" className="btn-accent">
              <Plus size={14} /> Add Task
            </button>
          </form>

          <div className="table-scroll">
            <table className="crew-table prod-sheet-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Board</th>
                  <th>Track</th>
                  <th>Task</th>
                  <th style={{ textAlign: 'center' }}>Important</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const prodColor = getProdColor(row.production);
                  return (
                    <tr key={row.id} className={row.important ? 'row-important' : ''}>
                      <td>
                        <select className="select-xs" value={row.month} onChange={(e) => updateRow(row.id, { month: e.target.value })}>
                          {months.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </td>
                      <td>
                        <select
                          className="prod-pill-select"
                          style={{ borderColor: prodColor, color: prodColor }}
                          value={row.production}
                          onChange={(e) => updateRow(row.id, { production: e.target.value })}
                        >
                          {productions.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                        </select>
                      </td>
                      <td>
                        <select className="select-xs" value={row.track} onChange={(e) => updateRow(row.id, { track: e.target.value })}>
                          {tracks.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </td>
                      <td style={{ minWidth: 260 }}>
                        <input className="cell-input" value={row.title} onChange={(e) => updateRow(row.id, { title: e.target.value })} />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input type="checkbox" checked={row.important} onChange={(e) => updateRow(row.id, { important: e.target.checked })} />
                      </td>
                      <td>
                        <select
                          className={`status-select status-${row.status}`}
                          value={row.status}
                          onChange={(e) => updateRow(row.id, { status: e.target.value as TaskStatus })}
                        >
                          <option value="not-started">Not Started</option>
                          <option value="in-progress">In Progress</option>
                          <option value="done">Completed</option>
                        </select>
                      </td>
                      <td>
                        <button type="button" className="icon-btn" onClick={() => deleteRow(row.id)}>
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MOVEABLE BLANKET TEMPLATES + TRACK MANAGER */}
      {showTemplates && (
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3>Moveable Blanket Templates</h3>
              <p className="muted-sm">
                Drag any Blanket Template onto a Trello column or Month tab—or click Stamp to copy its cards into {defaultProdForNewCard} ({targetStampMonth}).
              </p>
            </div>
            <form className="inline-controls" onSubmit={handleAddTrack}>
              <input
                className="input-sm"
                style={{ width: 140 }}
                placeholder="New track..."
                value={newTrackName}
                onChange={(e) => setNewTrackName(e.target.value)}
              />
              <button type="submit" className="btn-ghost-sm">
                <Plus size={13} /> Track
              </button>
            </form>
          </div>

          <form className="add-line-bar" onSubmit={createBlanketTemplate}>
            <input
              style={{ flex: 1, minWidth: 180 }}
              placeholder="New blanket template name..."
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
            />
            <input
              style={{ flex: 1.5, minWidth: 200 }}
              placeholder="Short description..."
              value={newTplDesc}
              onChange={(e) => setNewTplDesc(e.target.value)}
            />
            <button type="submit" className="btn-accent">
              <Plus size={14} /> Create Blanket Template
            </button>
          </form>

          <div className="template-grid-cards">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                draggable
                onDragStart={() => setDragTemplateId(tpl.id)}
                onDragEnd={() => {
                  setDragTemplateId(null);
                  setDragOverColId(null);
                  setDragOverTab(null);
                }}
                className="template-card"
              >
                <div className="strip-card-top">
                  <div className="inline-controls">
                    <GripVertical size={14} style={{ color: 'var(--accent)', cursor: 'grab' }} />
                    <strong style={{ fontSize: '0.92rem' }}>{tpl.name}</strong>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Delete template"
                    onClick={() => deleteBlanketTemplate(tpl.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                <p className="muted-sm" style={{ fontSize: '0.78rem', margin: '4px 0 10px' }}>
                  {tpl.description}
                </p>

                <div className="template-items-list">
                  {tpl.items.map((item, idx) => (
                    <div key={item.id} className="template-item-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span className="mono-sm" style={{ color: getProdColor(item.production) }}>
                          {item.production} • {item.track}
                        </span>
                        <div style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>{item.task}</div>
                      </div>
                      <div className="inline-controls" style={{ gap: 4 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === 0}
                          onClick={() => moveTemplateItem(tpl.id, item.id, -1)}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === tpl.items.length - 1}
                          onClick={() => moveTemplateItem(tpl.id, item.id, 1)}
                        >
                          <ArrowDown size={11} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => removeItemFromTemplate(tpl.id, item.id)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="template-add-row">
                  <select
                    className="select-xs"
                    value={tplDraftProd[tpl.id] ?? defaultProdForNewCard}
                    onChange={(e) => setTplDraftProd((p) => ({ ...p, [tpl.id]: e.target.value }))}
                  >
                    {productions.map((p) => (
                      <option key={p.id} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                  <select
                    className="select-xs"
                    value={tplDraftTrack[tpl.id] ?? tracks[0] ?? ''}
                    onChange={(e) => setTplDraftTrack((t) => ({ ...t, [tpl.id]: e.target.value }))}
                  >
                    {tracks.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <input
                    className="input-sm"
                    style={{ flex: 1, minWidth: 120 }}
                    placeholder="Add template card..."
                    value={tplDraftTask[tpl.id] ?? ''}
                    onChange={(e) => setTplDraftTask((d) => ({ ...d, [tpl.id]: e.target.value }))}
                  />
                  <button type="button" className="btn-ghost-sm" onClick={() => addItemToTemplate(tpl.id)}>
                    <Plus size={12} />
                  </button>
                </div>

                <button
                  type="button"
                  className="btn-accent"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
                  onClick={() => stampBlanketTemplate(tpl.id, targetStampMonth)}
                >
                  + Stamp into {defaultProdForNewCard} • {targetStampMonth} ({tpl.items.length} cards)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TRELLO CARD DETAIL MODAL */}
      {editingCard && (
        <div className="modal-backdrop" onClick={() => setEditingCardId(null)}>
          <div className="modal-box" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close-btn" onClick={() => setEditingCardId(null)}>
              <X size={16} />
            </button>
            <div className="modal-body-pad">
              <div className="inline-controls" style={{ marginBottom: 12 }}>
                <span
                  className="trello-label-pill"
                  style={{
                    background: `${getProdColor(editingCard.production)}26`,
                    color: getProdColor(editingCard.production),
                    borderColor: `${getProdColor(editingCard.production)}66`,
                  }}
                >
                  {editingCard.production}
                </span>
                <span className="trello-track-pill">{editingCard.track}</span>
                {snapshot.locks[editingCard.id]?.lockedByCrewId === activeCrew.id ? (
                  <button
                    type="button"
                    className="lock-btn active"
                    onClick={() => releaseSceneLock(editingCard.id)}
                  >
                    <Unlock size={12} /> Release Lock
                  </button>
                ) : !isSceneLockedByOther(editingCard.id) ? (
                  <button
                    type="button"
                    className="lock-btn"
                    onClick={() => claimSceneLock(editingCard.id)}
                  >
                    <Lock size={12} /> Claim Lock
                  </button>
                ) : (
                  <span className="lock-pill">
                    <Lock size={11} /> Locked by {isSceneLockedByOther(editingCard.id)?.lockedByName}
                  </span>
                )}
              </div>

              <label className="block-label" style={{ marginBottom: 12 }}>
                <span>Card Title</span>
                <input
                  value={editingCard.title}
                  disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                  onChange={(e) => updateRow(editingCard.id, { title: e.target.value })}
                />
              </label>

              <div className="form-inline-grid" style={{ marginBottom: 12 }}>
                <label>
                  <span>Month</span>
                  <select
                    disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                    value={editingCard.month}
                    onChange={(e) => updateRow(editingCard.id, { month: e.target.value })}
                  >
                    {months.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Board</span>
                  <select
                    disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                    value={editingCard.production}
                    onChange={(e) => updateRow(editingCard.id, { production: e.target.value })}
                  >
                    {productions.map((p) => (
                      <option key={p.id} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Track</span>
                  <select
                    disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                    value={editingCard.track}
                    onChange={(e) => updateRow(editingCard.id, { track: e.target.value })}
                  >
                    {tracks.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Status</span>
                  <select
                    disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                    value={editingCard.status}
                    onChange={(e) => updateRow(editingCard.id, { status: e.target.value as TaskStatus })}
                  >
                    <option value="not-started">Not Started</option>
                    <option value="in-progress">In Progress</option>
                    <option value="done">Completed</option>
                  </select>
                </label>
              </div>

              <div className="inline-controls" style={{ marginBottom: 12 }}>
                <label className="inline-controls" style={{ cursor: 'pointer', fontSize: '0.86rem' }}>
                  <input
                    type="checkbox"
                    disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                    checked={editingCard.important}
                    onChange={(e) => updateRow(editingCard.id, { important: e.target.checked })}
                  />
                  Mark as Important (Yellow Card Highlight)
                </label>
              </div>

              <label className="block-label" style={{ marginBottom: 16 }}>
                <span>Notes / Details</span>
                <textarea
                  rows={3}
                  disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                  value={editingCard.notes}
                  onChange={(e) => updateRow(editingCard.id, { notes: e.target.value })}
                  placeholder="Add shoot notes, social links, vendor details..."
                />
              </label>

              <div className="inline-controls" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.45)' }}
                  disabled={Boolean(isSceneLockedByOther(editingCard.id))}
                  onClick={() => deleteRow(editingCard.id)}
                >
                  <Trash2 size={14} /> Delete Card
                </button>
                <button type="button" className="btn-accent" onClick={() => setEditingCardId(null)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
