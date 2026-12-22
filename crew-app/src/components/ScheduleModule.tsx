import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Download,
  GripVertical,
  Layers,
  Lock,
  Plus,
  Star,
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
  TaskStatus,
  UUID,
} from '../types/domain';
import { downloadCsv } from '../utils/csvExport';
import { newUuid, nowIso } from '../utils/id';

const STATUS_COLUMNS: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'not-started', title: 'Not Started', accent: '#94a3b8' },
  { id: 'in-progress', title: 'In Progress', accent: '#60a5fa' },
  { id: 'done', title: 'Completed', accent: '#38e8c6' },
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

interface ScheduleModuleProps {
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
}

export const ScheduleModule: React.FC<ScheduleModuleProps> = ({ selectedMonth, setSelectedMonth }) => {
  const {
    snapshot,
    activeProject,
    activeCrew,
    mutateSnapshot,
    claimSceneLock,
    releaseSceneLock,
    isSceneLockedByOther,
  } = useWorkspace();

  const [showTemplates, setShowTemplates] = useState(true);

  // Filters
  const [filterTrack, setFilterTrack] = useState<string>('ALL');
  const [filterImportantOnly, setFilterImportantOnly] = useState(false);

  // Trello inline "+ Add a card" per column
  const [addingColId, setAddingColId] = useState<string | null>(null);
  const [colDraftTitle, setColDraftTitle] = useState('');
  const [colDraftTrack, setColDraftTrack] = useState('Preproduction');
  const [colDraftProduction, setColDraftProduction] = useState('');

  // Card Detail Modal
  const [editingCardId, setEditingCardId] = useState<UUID | null>(null);

  // Add Month / Track inline inputs
  const [newMonthName, setNewMonthName] = useState('');
  const [monthMsg, setMonthMsg] = useState<string | null>(null);
  const [newTrackName, setNewTrackName] = useState('');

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

  const months = Array.from(
    new Set([
      ...(snapshot?.months ?? ['Dec 2026', 'Jan 2027', 'Feb 2027']),
      ...(snapshot?.roadmapItems ?? [])
        .filter((item) => item.projectId === activeProject?.id && !item.archivedAt)
        .map((item) => item.month),
    ])
  );
  const productions = snapshot?.productions ?? [
    { id: 'kh', name: 'KnightHawk', color: '#fb7185' },
    { id: 'iv', name: 'Immortal Vault', color: '#4ade80' },
    { id: 'st', name: 'Steinmetz', color: '#60a5fa' },
  ];
  const tracks = snapshot?.tracks ?? [];
  const templates = snapshot?.blanketTemplates ?? [];
  const allItems = snapshot?.roadmapItems ?? [];

  const targetStampMonth = selectedMonth || months[0] || 'Dec 2026';
  const targetMonthCardCount = allItems.filter(
    (item) =>
      item.projectId === activeProject?.id &&
      item.month === targetStampMonth &&
      !item.archivedAt
  ).length;
  const targetMonthExists = months.includes(targetStampMonth);

  const defaultProdForNewCard = productions[0]?.name ?? 'KnightHawk';

  const boardItems = useMemo(() => {
    return allItems
      .filter(
        (item) =>
          item.projectId === activeProject?.id &&
          !item.archivedAt &&
          item.month === targetStampMonth
      )
      .sort((a, b) => a.scheduleOrder - b.scheduleOrder || a.updatedAt.localeCompare(b.updatedAt));
  }, [allItems, activeProject?.id, targetStampMonth]);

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

  const editingCard =
    allItems.find((item) => item.id === editingCardId && item.projectId === activeProject?.id && !item.archivedAt) ??
    null;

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
        r.id === id && !r.archivedAt ? { ...r, ...patch, updatedAt: ts } : r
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
      month: targetStampMonth,
      production: colDraftProduction || defaultProdForNewCard,
      track: colDraftTrack || tracks[0] || 'Socials',
      title: colDraftTitle.trim(),
      important: false,
      category: trackToCategory(colDraftTrack),
      department: trackToDept(colDraftTrack),
      linkedSceneId: null,
      scheduleLane: 'week-1',
      scheduleOrder: allItems.length,
      scheduledDate: '2026-12-15',
      status: colId as TaskStatus,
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
    setColDraftProduction('');
    setAddingColId(null);
  }

  function stampBlanketTemplate(templateId: UUID, monthName: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl || !activeProject || !activeCrew) return;
    const ts = nowIso();

    const stamped: RoadmapItem[] = tpl.items.map((item, idx) => ({
      id: newUuid(),
      projectId: activeProject.id,
      month: monthName,
      production: item.production || defaultProdForNewCard,
      track: item.track,
      title: item.task,
      important: item.important,
      category: item.category,
      department: item.department,
      linkedSceneId: null,
      scheduleLane: 'week-1',
      scheduleOrder: allItems.length + idx,
      scheduledDate: '2026-12-15',
      status: item.status,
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
      stampBlanketTemplate(dragTemplateId, targetStampMonth);
      setDragTemplateId(null);
      return;
    }

    if (dragRowId) {
      updateRow(dragRowId, { status: colId as TaskStatus });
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
    const label = `${activeProject?.title ?? 'Project'} Roadmap Blanket`;
    const tpl: BlanketTemplate = {
      id: newUuid(),
      name: label,
      description: `Captured ${boardItems.length} cards from ${activeProject?.title ?? 'the project'} roadmap.`,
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
      setSelectedMonth(m);
      setMonthMsg(`Switched to existing month "${m}".`);
      return;
    }
    mutateSnapshot((prev) => ({
      ...prev,
      months: [...(prev.months ?? ['Dec 2026', 'Jan 2027', 'Feb 2027']), m],
    }));
    setNewMonthName('');
    setSelectedMonth(m);
    setMonthMsg(`Added month "${m}".`);
  }

  function handleDeleteMonth() {
    if (!targetMonthExists) return;
    if (targetMonthCardCount > 0) {
      setMonthMsg('Move or archive this month’s cards before deleting the month.');
      return;
    }
    if (
      !window.confirm(
        `Delete the empty roadmap month "${targetStampMonth}"? Archived cards, if any, will remain in Archive.`
      )
    ) {
      return;
    }
    mutateSnapshot((prev) => ({
      ...prev,
      months: (prev.months ?? []).filter((month) => month !== targetStampMonth),
    }));
    setSelectedMonth(months.find((month) => month !== targetStampMonth) ?? '');
    setMonthMsg(`Deleted month "${targetStampMonth}".`);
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
      `beckllen-${activeProject?.title.toLowerCase().replace(/\s+/g, '-') ?? 'project'}-roadmap.csv`,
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

  const columns = STATUS_COLUMNS;

  function getColumnCards(colId: string): RoadmapItem[] {
    return filteredRows.filter((item) => item.status === colId);
  }

  return (
    <div className="module-stack">
      {/* ROADMAP HEADER + KPI SUMMARY */}
      <div className="sheet-banner-card">
        <div className="sheet-banner-top">
          <div>
            <h2>{activeProject.title} — {targetStampMonth} Roadmap</h2>
            <p className="muted-sm">
              Showing cards for {targetStampMonth}. Select another month to switch roadmaps; drag cards between statuses.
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

      <div className="month-tabs-bar" role="group" aria-label="Roadmap months">
        {months.map((month) => {
          const count = allItems.filter(
            (item) => item.projectId === activeProject.id && item.month === month && !item.archivedAt
          ).length;
          const isSelected = month === targetStampMonth;
          return (
            <button
              key={month}
              type="button"
              aria-pressed={isSelected}
              className={`month-tab ${isSelected ? 'active' : ''}`}
              onClick={() => setSelectedMonth(month)}
            >
              {month} ({count})
            </button>
          );
        })}
      </div>

      <div className="panel-card" style={{ padding: '12px 16px' }}>
        <form className="inline-controls" onSubmit={handleAddMonth}>
          <span className="mono-sm">Roadmap month labels</span>
          <input
            className="input-sm"
            style={{ width: 150 }}
            placeholder={computeNextMonthLabel(months)}
            value={newMonthName}
            onChange={(e) => setNewMonthName(e.target.value)}
          />
          <button type="submit" className="btn-ghost-sm">
            <Plus size={13} /> Add Month
          </button>
          <button
            type="button"
            className="btn-ghost-sm"
            disabled={!targetMonthExists || targetMonthCardCount > 0}
            title={targetMonthCardCount > 0 ? 'Move or archive all cards before deleting this month.' : 'Delete this empty month'}
            onClick={handleDeleteMonth}
          >
            <Trash2 size={13} /> Delete Month
          </button>
          <span className="muted-sm">
            Cards show their month and can be archived from the top bar. Delete is available only when this month has no active cards.
          </span>
        </form>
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
                    placeholder={`Add a card to ${col.title.toLowerCase()}...`}
                    value={colDraftTitle}
                    onChange={(e) => setColDraftTitle(e.target.value)}
                    autoFocus
                  />
                  <div className="inline-controls" style={{ marginTop: 6 }}>
                    <select
                      className="select-xs"
                      aria-label="Production"
                      value={colDraftProduction || defaultProdForNewCard}
                      onChange={(e) => setColDraftProduction(e.target.value)}
                    >
                      {productions.map((production) => (
                        <option key={production.id} value={production.name}>{production.name}</option>
                      ))}
                    </select>
                    <select
                      className="select-xs"
                      aria-label="Track"
                      value={colDraftTrack}
                      onChange={(e) => setColDraftTrack(e.target.value)}
                    >
                      {tracks.map((track) => (
                        <option key={track} value={track}>{track}</option>
                      ))}
                    </select>
                  </div>
                  <div className="inline-controls" style={{ marginTop: 8 }}>
                    <button type="submit" className="btn-accent">Add Card</button>
                    <button type="button" className="icon-btn" onClick={() => setAddingColId(null)}>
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

      {/* MOVEABLE BLANKET TEMPLATES + TRACK MANAGER */}
      {showTemplates && (
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3>Moveable Blanket Templates</h3>
              <p className="muted-sm">
                Drag any Blanket Template onto a status column—or click Stamp to copy its cards into {defaultProdForNewCard} ({targetStampMonth}).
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
                  <span>Production</span>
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
