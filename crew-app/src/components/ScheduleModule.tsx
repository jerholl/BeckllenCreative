import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Columns3,
  Download,
  GripVertical,
  Layers,
  Lock,
  Plus,
  Star,
  Table2,
  Trash2,
  Unlock,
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

const LANES: Array<{ id: ScheduleLaneId; title: string; subtitle: string; defaultDate: string }> = [
  { id: 'week-1', title: 'Week 1 • Plan & Script', subtitle: 'Permits, script lock & social teasers', defaultDate: '2026-12-04' },
  { id: 'week-2', title: 'Week 2 • Props, Sets & Casting', subtitle: 'Locations, props, wardrobe & extras', defaultDate: '2026-12-10' },
  { id: 'week-3', title: 'Week 3 • Camera, Boards & Promo', subtitle: 'Pre-light, lens tests & social drop', defaultDate: '2026-12-16' },
  { id: 'week-4', title: 'Week 4 • Shoot & Delivery', subtitle: 'Shoot days, BTS reels, VFX & sound', defaultDate: '2026-12-22' },
];

const STATUS_LABEL: Record<TaskStatus, string> = {
  'not-started': 'Not Started',
  'in-progress': 'In Progress',
  done: 'Completed',
};

function trackToCategory(track: string): RoadmapCategory {
  const t = track.toLowerCase();
  if (t.includes('social')) return 'Social Media';
  if (t.includes('prop')) return 'Props & Art';
  if (t.includes('loc')) return 'Locations';
  if (t.includes('short') || t.includes('anim')) return 'Shoot Day';
  if (t.includes('doc') || t.includes('audio')) return 'Post & VFX';
  return 'Admin';
}

function trackToDept(track: string): Department {
  const t = track.toLowerCase();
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

  const [sheetTab, setSheetTab] = useState<'master' | 'completed' | string>('Dec 2026');
  const [viewMode, setViewMode] = useState<'sheet' | 'lanes'>('sheet');
  const [showTemplates, setShowTemplates] = useState(true);

  // Filters
  const [filterProd, setFilterProd] = useState<string>('ALL');
  const [filterTrack, setFilterTrack] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'ALL'>('ALL');
  const [filterImportantOnly, setFilterImportantOnly] = useState(false);

  // Quick-add row
  const [newMonth, setNewMonth] = useState('Dec 2026');
  const [newProduction, setNewProduction] = useState('Immortal Vault');
  const [newTrack, setNewTrack] = useState('Socials');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newImportant, setNewImportant] = useState(false);

  // Add Month / Production / Track inline inputs
  const [newMonthName, setNewMonthName] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newTrackName, setNewTrackName] = useState('');

  // Blanket Template creation / editing
  const [newTplName, setNewTplName] = useState('');
  const [newTplDesc, setNewTplDesc] = useState('');
  const [tplDraftTask, setTplDraftTask] = useState<Record<string, string>>({});
  const [tplDraftProd, setTplDraftProd] = useState<Record<string, string>>({});
  const [tplDraftTrack, setTplDraftTrack] = useState<Record<string, string>>({});

  // Drag state (rows, lanes, or blanket templates)
  const [dragRowId, setDragRowId] = useState<UUID | null>(null);
  const [dragTemplateId, setDragTemplateId] = useState<UUID | null>(null);
  const [dragOverTab, setDragOverTab] = useState<string | null>(null);
  const [dragOverRowId, setDragOverRowId] = useState<UUID | null>(null);

  const months = snapshot?.months ?? ['Dec 2026', 'Jan 2027'];
  const productions = snapshot?.productions ?? [];
  const tracks = snapshot?.tracks ?? [];
  const templates = snapshot?.blanketTemplates ?? [];
  const allItems = snapshot?.roadmapItems ?? [];

  const targetStampMonth =
    sheetTab !== 'master' && sheetTab !== 'completed' ? sheetTab : months[0] ?? 'Dec 2026';

  const tabItems = useMemo(() => {
    return allItems
      .filter((item) => {
        if (sheetTab === 'completed') return item.status === 'done';
        if (sheetTab !== 'master') return item.month === sheetTab;
        return true;
      })
      .sort((a, b) => a.scheduleOrder - b.scheduleOrder || a.updatedAt.localeCompare(b.updatedAt));
  }, [allItems, sheetTab]);

  const filteredRows = useMemo(() => {
    return tabItems.filter((item) => {
      if (filterProd !== 'ALL' && item.production !== filterProd) return false;
      if (filterTrack !== 'ALL' && item.track !== filterTrack) return false;
      if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
      if (filterImportantOnly && !item.important) return false;
      return true;
    });
  }, [tabItems, filterProd, filterTrack, filterStatus, filterImportantOnly]);

  const kpis = useMemo(() => {
    const total = tabItems.length;
    const completed = tabItems.filter((i) => i.status === 'done').length;
    const inProgress = tabItems.filter((i) => i.status === 'in-progress').length;
    const notStarted = tabItems.filter((i) => i.status === 'not-started').length;
    const pct = total > 0 ? (completed / total) * 100 : 0;
    return { total, completed, inProgress, notStarted, pct };
  }, [tabItems]);

  if (!snapshot || !activeProject || !activeCrew) return null;

  function getProdColor(name: string): string {
    return productions.find((p) => p.name === name)?.color ?? '#94a3b8';
  }

  function addRow(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !activeProject || !activeCrew) return;
    const ts = nowIso();
    const rowMonth =
      sheetTab !== 'master' && sheetTab !== 'completed' ? sheetTab : newMonth || months[0] || 'Dec 2026';

    const item: RoadmapItem = {
      id: newUuid(),
      projectId: activeProject.id,
      month: rowMonth,
      production: newProduction || productions[0]?.name || 'Beckllen Studio',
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
      assignedCrewIds: [activeCrew.id],
      assignedRole: 'Producer / Director',
      notes: '',
      updatedAt: ts,
    };

    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...prev.roadmapItems, item],
    }));
    setNewTaskTitle('');
    setNewImportant(false);
  }

  function updateRow(id: UUID, patch: Partial<RoadmapItem>) {
    if (isSceneLockedByOther(id)) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: prev.roadmapItems.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: ts } : r)),
    }));
  }

  function deleteRow(id: UUID) {
    if (isSceneLockedByOther(id)) return;
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: prev.roadmapItems.filter((r) => r.id !== id),
    }));
  }

  function reorderRow(sourceId: UUID, targetId: UUID) {
    if (sourceId === targetId) return;
    const ts = nowIso();
    mutateSnapshot((prev) => {
      const list = [...prev.roadmapItems].sort((a, b) => a.scheduleOrder - b.scheduleOrder);
      const fromIdx = list.findIndex((i) => i.id === sourceId);
      const toIdx = list.findIndex((i) => i.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, { ...moved, updatedAt: ts });
      return {
        ...prev,
        roadmapItems: list.map((it, idx) => ({ ...it, scheduleOrder: idx })),
      };
    });
  }

  function moveRowToMonth(rowId: UUID, monthName: string) {
    if (isSceneLockedByOther(rowId)) return;
    updateRow(rowId, { month: monthName });
  }

  function stampBlanketTemplate(templateId: UUID, monthName: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl || !activeProject || !activeCrew) return;
    const ts = nowIso();
    const lanes: ScheduleLaneId[] = ['week-1', 'week-2', 'week-3', 'week-4'];

    const stamped: RoadmapItem[] = tpl.items.map((item, idx) => ({
      id: newUuid(),
      projectId: activeProject.id,
      month: monthName,
      production: item.production,
      track: item.track,
      title: item.task,
      important: item.important,
      category: item.category,
      department: item.department,
      linkedSceneId: null,
      scheduleLane: lanes[idx % lanes.length],
      scheduleOrder: allItems.length + idx,
      scheduledDate: '2026-12-15',
      status: item.status,
      assignedCrewIds: [activeCrew.id],
      assignedRole: 'Producer / Director',
      notes: `From template: ${tpl.name}`,
      updatedAt: ts,
    }));

    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...prev.roadmapItems, ...stamped],
    }));

    if (sheetTab === 'master' || sheetTab === 'completed') {
      setSheetTab(monthName);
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
          production: productions[0]?.name ?? 'Immortal Vault',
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
      blanketTemplates: [...prev.blanketTemplates, tpl],
    }));
    setNewTplName('');
    setNewTplDesc('');
  }

  function saveCurrentMonthAsTemplate() {
    if (tabItems.length === 0) return;
    const ts = nowIso();
    const label = sheetTab === 'master' ? 'Master Snapshot Blanket' : `${sheetTab} Blanket`;
    const tpl: BlanketTemplate = {
      id: newUuid(),
      name: label,
      description: `Captured ${tabItems.length} rows from ${sheetTab}.`,
      items: tabItems.map((row) => ({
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
      blanketTemplates: [...prev.blanketTemplates, tpl],
    }));
  }

  function deleteBlanketTemplate(tplId: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: prev.blanketTemplates.filter((t) => t.id !== tplId),
    }));
  }

  function addItemToTemplate(tplId: UUID) {
    const text = (tplDraftTask[tplId] ?? '').trim();
    if (!text) return;
    const prod = tplDraftProd[tplId] || productions[0]?.name || 'Immortal Vault';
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
      blanketTemplates: prev.blanketTemplates.map((t) =>
        t.id === tplId ? { ...t, items: [...t.items, newItem], updatedAt: ts } : t
      ),
    }));
    setTplDraftTask((d) => ({ ...d, [tplId]: '' }));
  }

  function removeItemFromTemplate(tplId: UUID, itemId: UUID) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      blanketTemplates: prev.blanketTemplates.map((t) =>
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
      blanketTemplates: prev.blanketTemplates.map((t) => {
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
    const m = newMonthName.trim();
    if (!m || months.includes(m)) return;
    mutateSnapshot((prev) => ({
      ...prev,
      months: [...prev.months, m],
    }));
    setNewMonthName('');
    setSheetTab(m);
  }

  function handleAddProduction(e: React.FormEvent) {
    e.preventDefault();
    const p = newProdName.trim();
    if (!p || productions.some((x) => x.name.toLowerCase() === p.toLowerCase())) return;
    const palette = ['#4ade80', '#fb7185', '#60a5fa', '#f59e0b', '#c084fc', '#38e8c6'];
    mutateSnapshot((prev) => ({
      ...prev,
      productions: [
        ...prev.productions,
        { id: newUuid(), name: p, color: palette[prev.productions.length % palette.length] },
      ],
    }));
    setNewProdName('');
  }

  function handleAddTrack(e: React.FormEvent) {
    e.preventDefault();
    const t = newTrackName.trim();
    if (!t || tracks.includes(t)) return;
    mutateSnapshot((prev) => ({
      ...prev,
      tracks: [...prev.tracks, t],
    }));
    setNewTrackName('');
  }

  function handleExportCsv() {
    downloadCsv(
      `beckllen-production-${sheetTab.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Month', 'Production', 'Track', 'Task', 'Important', 'Status'],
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

  const sheetHeading =
    sheetTab === 'master'
      ? 'MASTER PRODUCTION SCHEDULE'
      : sheetTab === 'completed'
      ? 'COMPLETED PRODUCTION TASKS'
      : `${sheetTab.toUpperCase()} PRODUCTION TO-DO LIST`;

  return (
    <div className="module-stack">
      {/* KPI HEADER BAR MATCHING PRODUCTION SPREADSHEET */}
      <div className="sheet-banner-card">
        <div className="sheet-banner-top">
          <div>
            <h2>{sheetHeading}</h2>
            <p className="muted-sm">
              Track every monthly deliverable—socials, props, locations, audio drama, animation, live action shorts, and docs—with moveable blanket templates.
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
              <button type="button" className={viewMode === 'sheet' ? 'active' : ''} onClick={() => setViewMode('sheet')}>
                <Table2 size={14} /> Sheet
              </button>
              <button type="button" className={viewMode === 'lanes' ? 'active' : ''} onClick={() => setViewMode('lanes')}>
                <Columns3 size={14} /> Week Lanes
              </button>
            </div>
            <button type="button" className="btn-ghost-sm" onClick={handleExportCsv}>
              <Download size={14} /> CSV
            </button>
          </div>
        </div>

        <div className="sheet-kpi-bar">
          <div className="sheet-kpi">
            <span>Total Tasks</span>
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

      {/* MONTH TABS + DROP TARGETS */}
      <div className="month-tabs-bar">
        <button
          type="button"
          className={`month-tab ${sheetTab === 'master' ? 'active' : ''}`}
          onClick={() => setSheetTab('master')}
        >
          Master Schedule ({allItems.length})
        </button>

        {months.map((m) => {
          const count = allItems.filter((i) => i.month === m).length;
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
                  moveRowToMonth(dragRowId, m);
                  setDragRowId(null);
                }
              }}
              title="Click to view month, or drop a row / blanket template here"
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
          Completed ({allItems.filter((i) => i.status === 'done').length})
        </button>

        <form className="inline-controls" style={{ marginLeft: 'auto' }} onSubmit={handleAddMonth}>
          <input
            className="input-sm"
            style={{ width: 120 }}
            placeholder="e.g. Mar 2027"
            value={newMonthName}
            onChange={(e) => setNewMonthName(e.target.value)}
          />
          <button type="submit" className="btn-ghost-sm">
            <Plus size={13} /> Add Month
          </button>
        </form>
      </div>

      <div className={showTemplates ? 'roadmap-with-templates' : ''}>
        {/* LEFT / MAIN: SPREADSHEET OR WEEK LANES */}
        <div
          className="panel-card"
          onDragOver={(e) => {
            if (dragTemplateId) e.preventDefault();
          }}
          onDrop={(e) => {
            if (dragTemplateId) {
              e.preventDefault();
              stampBlanketTemplate(dragTemplateId, targetStampMonth);
              setDragTemplateId(null);
            }
          }}
        >
          {/* Filter + Production/Track Quick Add */}
          <div className="panel-header-row">
            <div className="inline-controls">
              <select className="select-sm" value={filterProd} onChange={(e) => setFilterProd(e.target.value)}>
                <option value="ALL">All Productions</option>
                {productions.map((p) => (
                  <option key={p.id} value={p.name}>{p.name}</option>
                ))}
              </select>
              <select className="select-sm" value={filterTrack} onChange={(e) => setFilterTrack(e.target.value)}>
                <option value="ALL">All Tracks</option>
                {tracks.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select className="select-sm" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as TaskStatus | 'ALL')}>
                <option value="ALL">All Statuses</option>
                <option value="not-started">Not Started</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Completed</option>
              </select>
              <button
                type="button"
                className={`btn-ghost-sm ${filterImportantOnly ? 'active-chip' : ''}`}
                onClick={() => setFilterImportantOnly((v) => !v)}
              >
                <Star size={13} /> Important Only
              </button>
            </div>

            <button type="button" className="btn-ghost-sm" onClick={saveCurrentMonthAsTemplate}>
              <BookmarkPlus size={14} /> Save View as Blanket Template
            </button>
          </div>

          {/* Quick-Add Row matching spreadsheet columns */}
          <form className="add-line-bar" onSubmit={addRow}>
            {sheetTab === 'master' || sheetTab === 'completed' ? (
              <select value={newMonth} onChange={(e) => setNewMonth(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : null}
            <select value={newProduction} onChange={(e) => setNewProduction(e.target.value)}>
              {productions.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
            <select value={newTrack} onChange={(e) => setNewTrack(e.target.value)}>
              {tracks.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              style={{ flex: 2, minWidth: 220 }}
              placeholder="New task (e.g. Post BSky/IG updates, Lock Jan shoot schedule)..."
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

          {viewMode === 'sheet' ? (
            <div className="table-scroll">
              <table className="crew-table prod-sheet-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }} />
                    <th>Month</th>
                    <th>Production</th>
                    <th>Track</th>
                    <th>Task</th>
                    <th style={{ textAlign: 'center' }}>Important</th>
                    <th>Status</th>
                    <th>Lock / Del</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const otherLock = isSceneLockedByOther(row.id);
                    const myLock = snapshot.locks[row.id]?.lockedByCrewId === activeCrew.id;
                    const prodColor = getProdColor(row.production);

                    return (
                      <tr
                        key={row.id}
                        draggable={!otherLock}
                        onDragStart={() => setDragRowId(row.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverRowId(row.id);
                        }}
                        onDragLeave={() => setDragOverRowId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverRowId(null);
                          if (dragRowId && dragRowId !== row.id) {
                            reorderRow(dragRowId, row.id);
                          }
                          setDragRowId(null);
                        }}
                        className={`${row.important ? 'row-important' : ''} ${
                          dragOverRowId === row.id ? 'row-drag-over' : ''
                        } ${row.status === 'done' ? 'row-done' : ''}`}
                      >
                        <td style={{ cursor: 'grab', color: 'var(--dim)' }} title="Drag to reorder or drop onto a Month tab">
                          <GripVertical size={15} />
                        </td>
                        <td>
                          <select
                            className="select-xs"
                            disabled={Boolean(otherLock)}
                            value={row.month}
                            onChange={(e) => updateRow(row.id, { month: e.target.value })}
                          >
                            {months.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            className="prod-pill-select"
                            disabled={Boolean(otherLock)}
                            style={{
                              borderColor: prodColor,
                              color: prodColor,
                              background: 'rgba(11, 10, 15, 0.7)',
                            }}
                            value={row.production}
                            onChange={(e) => updateRow(row.id, { production: e.target.value })}
                          >
                            {productions.map((p) => (
                              <option key={p.id} value={p.name}>{p.name}</option>
                            ))}
                            {!productions.some((p) => p.name === row.production) && (
                              <option value={row.production}>{row.production}</option>
                            )}
                          </select>
                        </td>
                        <td>
                          <select
                            className="select-xs"
                            disabled={Boolean(otherLock)}
                            value={row.track}
                            onChange={(e) =>
                              updateRow(row.id, {
                                track: e.target.value,
                                category: trackToCategory(e.target.value),
                              })
                            }
                          >
                            {tracks.map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                            {!tracks.includes(row.track) && <option value={row.track}>{row.track}</option>}
                          </select>
                        </td>
                        <td style={{ minWidth: 260 }}>
                          <input
                            className="cell-input"
                            disabled={Boolean(otherLock)}
                            value={row.title}
                            onChange={(e) => updateRow(row.id, { title: e.target.value })}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            disabled={Boolean(otherLock)}
                            checked={row.important}
                            aria-label="Mark important"
                            onChange={(e) => updateRow(row.id, { important: e.target.checked })}
                          />
                        </td>
                        <td>
                          <select
                            className={`status-select status-${row.status}`}
                            disabled={Boolean(otherLock)}
                            value={row.status}
                            onChange={(e) => updateRow(row.id, { status: e.target.value as TaskStatus })}
                          >
                            <option value="not-started">Not Started</option>
                            <option value="in-progress">In Progress</option>
                            <option value="done">Completed</option>
                          </select>
                        </td>
                        <td>
                          <div className="inline-controls">
                            {otherLock ? (
                              <span className="lock-pill">
                                <Lock size={11} /> {otherLock.lockedByName}
                              </span>
                            ) : myLock ? (
                              <button
                                type="button"
                                className="lock-btn active"
                                onClick={() => releaseSceneLock(row.id)}
                                title="Release lock"
                              >
                                <Unlock size={12} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="lock-btn"
                                onClick={() => claimSceneLock(row.id)}
                                title="Claim row lock"
                              >
                                <Lock size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="icon-btn"
                              disabled={Boolean(otherLock)}
                              aria-label="Delete row"
                              onClick={() => deleteRow(row.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="muted-sm" style={{ textAlign: 'center', padding: 28 }}>
                        No tasks in this view yet — add a task above or drag/stamp a Blanket Template!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="lanes-grid">
              {LANES.map((lane) => {
                const laneItems = filteredRows.filter((i) => i.scheduleLane === lane.id);
                return (
                  <div
                    key={lane.id}
                    className="lane-col"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragRowId) {
                        updateRow(dragRowId, { scheduleLane: lane.id });
                        setDragRowId(null);
                      }
                    }}
                  >
                    <div className="lane-head">
                      <div>
                        <strong>{lane.title}</strong>
                        <span>{lane.subtitle}</span>
                      </div>
                      <span className="mono-badge">{laneItems.length}</span>
                    </div>
                    <div className="lane-cards">
                      {laneItems.map((item) => (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={() => setDragRowId(item.id)}
                          className={`strip-card ${item.important ? 'row-important' : ''}`}
                        >
                          <div className="strip-card-top">
                            <span className="mono-badge" style={{ color: getProdColor(item.production) }}>
                              {item.production}
                            </span>
                            <span className="mono-sm">{item.track}</span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.title}</div>
                          <div className="strip-card-foot">
                            <span className={`status-pill status-${item.status}`}>
                              {STATUS_LABEL[item.status]}
                            </span>
                            <span className="mono-sm">{item.month}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Manage Productions & Tracks */}
          <div className="prod-track-managers">
            <form className="inline-controls" onSubmit={handleAddProduction}>
              <input
                className="input-sm"
                placeholder="New production name..."
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
              />
              <button type="submit" className="btn-ghost-sm">
                <Plus size={13} /> Add Production
              </button>
            </form>
            <form className="inline-controls" onSubmit={handleAddTrack}>
              <input
                className="input-sm"
                placeholder="New track (e.g. VFX, Festivals)..."
                value={newTrackName}
                onChange={(e) => setNewTrackName(e.target.value)}
              />
              <button type="submit" className="btn-ghost-sm">
                <Plus size={13} /> Add Track
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT: MOVEABLE BLANKET TEMPLATES DRAWER */}
        {showTemplates && (
          <aside className="panel-card template-drawer">
            <div className="panel-header-row" style={{ marginBottom: 10 }}>
              <div>
                <h3>Moveable Blanket Templates</h3>
                <p className="muted-sm">Drag any template onto a Month tab or click Stamp to populate recurring tasks.</p>
              </div>
            </div>

            <form className="add-tag-box" style={{ marginBottom: 14 }} onSubmit={createBlanketTemplate}>
              <div className="shot-fields" style={{ marginTop: 0 }}>
                <input
                  className="input-sm"
                  placeholder="New blanket template name..."
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                />
                <input
                  className="input-sm"
                  placeholder="Short description..."
                  value={newTplDesc}
                  onChange={(e) => setNewTplDesc(e.target.value)}
                />
                <button type="submit" className="btn-accent">
                  <Plus size={14} /> Create Blanket Template
                </button>
              </div>
            </form>

            <div className="template-list">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  draggable
                  onDragStart={() => setDragTemplateId(tpl.id)}
                  onDragEnd={() => {
                    setDragTemplateId(null);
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
                            title="Move up"
                          >
                            <ArrowUp size={11} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={idx === tpl.items.length - 1}
                            onClick={() => moveTemplateItem(tpl.id, item.id, 1)}
                            title="Move down"
                          >
                            <ArrowDown size={11} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => removeItemFromTemplate(tpl.id, item.id)}
                            title="Remove from template"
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
                      value={tplDraftProd[tpl.id] ?? productions[0]?.name ?? ''}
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
                      placeholder="Add template task..."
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
                    + Stamp into {targetStampMonth} ({tpl.items.length} tasks)
                  </button>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
