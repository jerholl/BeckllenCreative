import React, { useMemo, useState } from 'react';
import { Calendar, Columns3, Lock, Plus, Trash2, Unlock, Users } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Department,
  RoadmapCategory,
  RoadmapItem,
  ScheduleLaneId,
  TaskStatus,
  UUID,
} from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

const LANES: Array<{ id: ScheduleLaneId; title: string; subtitle: string; defaultDate: string }> = [
  { id: 'week-1', title: 'Week 1 • Plan & Script', subtitle: 'Permits, script lock & social teasers', defaultDate: '2026-12-04' },
  { id: 'week-2', title: 'Week 2 • Props, Sets & Casting', subtitle: 'Locations, props, wardrobe & extras', defaultDate: '2026-12-10' },
  { id: 'week-3', title: 'Week 3 • Camera, Boards & Promo', subtitle: 'Pre-light, lens tests & social drop', defaultDate: '2026-12-16' },
  { id: 'week-4', title: 'Week 4 • Shoot & Delivery', subtitle: 'Shoot days, BTS reels, VFX & sound', defaultDate: '2026-12-22' },
];

const ROADMAP_CATEGORIES: RoadmapCategory[] = [
  'Shoot Day',
  'Locations',
  'Props & Art',
  'Social Media',
  'Casting & Crew',
  'Camera & G&E',
  'Post & VFX',
  'Admin',
];

const CATEGORY_COLORS: Record<RoadmapCategory, string> = {
  'Shoot Day': '#ff6b35',
  Locations: '#3b82f6',
  'Props & Art': '#a855f7',
  'Social Media': '#ec4899',
  'Casting & Crew': '#f59e0b',
  'Camera & G&E': '#38e8c6',
  'Post & VFX': '#60a5fa',
  Admin: '#94a3b8',
};

const ROTATING_ROLES = [
  'Producer / Director',
  'Director / 1st AD',
  'Director of Photography',
  'Props & Fabrication Lead',
  'Location Manager / Producer',
  'Social & Behind-the-Scenes',
  'Casting & Wardrobe',
  'Post & VFX Lead',
];

const STATUS_LABEL: Record<TaskStatus, string> = {
  'not-started': 'Not Started',
  'in-progress': 'In Progress',
  done: 'Done',
};

function laneForDay(dayOfMonth: number): ScheduleLaneId {
  if (dayOfMonth <= 7) return 'week-1';
  if (dayOfMonth <= 14) return 'week-2';
  if (dayOfMonth <= 21) return 'week-3';
  return 'week-4';
}

function defaultDeptForCategory(cat: RoadmapCategory): Department {
  switch (cat) {
    case 'Props & Art':
      return 'Art & Fabrication';
    case 'Camera & G&E':
      return 'Camera & G&E';
    case 'Casting & Crew':
      return 'Wardrobe & HMU';
    case 'Post & VFX':
      return 'Post & Sound';
    case 'Shoot Day':
      return 'Direction';
    default:
      return 'Production';
  }
}

export const ScheduleModule: React.FC = () => {
  const {
    snapshot,
    activeProject,
    activeCrew,
    projectRoadmapItems,
    projectScenes,
    mutateSnapshot,
    claimSceneLock,
    releaseSceneLock,
    isSceneLockedByOther,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<'lanes' | 'calendar'>('lanes');
  const [draggingItemId, setDraggingItemId] = useState<UUID | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'all'>('all');
  const [filterCategory, setFilterCategory] = useState<RoadmapCategory | 'ALL'>('ALL');

  // Quick-add monthly roadmap item
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<RoadmapCategory>('Social Media');
  const [newLane, setNewLane] = useState<ScheduleLaneId>('week-2');
  const [newDate, setNewDate] = useState('2026-12-12');
  const [newNotes, setNewNotes] = useState('');

  const crewList = snapshot?.crew ?? [];

  const filteredItems = useMemo(() => {
    return projectRoadmapItems.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (filterCategory !== 'ALL' && item.category !== filterCategory) return false;
      return true;
    });
  }, [projectRoadmapItems, filterStatus, filterCategory]);

  if (!activeProject || !activeCrew || !snapshot) return null;

  function addRoadmapItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject || !activeCrew || !newTitle.trim()) return;
    const ts = nowIso();
    const laneCount = projectRoadmapItems.filter((i) => i.scheduleLane === newLane).length;
    const newItem: RoadmapItem = {
      id: newUuid(),
      projectId: activeProject.id,
      title: newTitle.trim(),
      category: newCategory,
      department: defaultDeptForCategory(newCategory),
      linkedSceneId: null,
      scheduleLane: newLane,
      scheduleOrder: laneCount,
      scheduledDate: newDate,
      status: 'not-started',
      assignedCrewIds: [activeCrew.id],
      assignedRole:
        newCategory === 'Social Media'
          ? 'Social & Behind-the-Scenes'
          : newCategory === 'Props & Art'
          ? 'Props & Fabrication Lead'
          : newCategory === 'Locations'
          ? 'Location Manager / Producer'
          : 'Director / 1st AD',
      notes: newNotes.trim(),
      updatedAt: ts,
    };
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: [...prev.roadmapItems, newItem],
    }));
    setNewTitle('');
    setNewNotes('');
  }

  function updateItem(itemId: UUID, patch: Partial<RoadmapItem>) {
    if (isSceneLockedByOther(itemId)) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: prev.roadmapItems.map((item) =>
        item.id === itemId ? { ...item, ...patch, updatedAt: ts } : item
      ),
    }));
  }

  function deleteItem(itemId: UUID) {
    if (isSceneLockedByOther(itemId)) return;
    mutateSnapshot((prev) => ({
      ...prev,
      roadmapItems: prev.roadmapItems.filter((i) => i.id !== itemId),
    }));
  }

  function moveItemToLane(itemId: UUID, laneId: ScheduleLaneId) {
    if (isSceneLockedByOther(itemId)) return;
    const laneMeta = LANES.find((l) => l.id === laneId);
    const laneCount = projectRoadmapItems.filter((i) => i.scheduleLane === laneId && i.id !== itemId).length;
    updateItem(itemId, {
      scheduleLane: laneId,
      scheduleOrder: laneCount,
      scheduledDate: laneMeta?.defaultDate ?? '2026-12-20',
    });
  }

  function moveItemToDate(itemId: UUID, dateStr: string, dayNum: number) {
    if (isSceneLockedByOther(itemId)) return;
    updateItem(itemId, {
      scheduledDate: dateStr,
      scheduleLane: laneForDay(dayNum),
    });
  }

  function toggleCrewAssignment(item: RoadmapItem, crewId: UUID) {
    if (isSceneLockedByOther(item.id)) return;
    const exists = item.assignedCrewIds.includes(crewId);
    const next = exists
      ? item.assignedCrewIds.filter((id) => id !== crewId)
      : [...item.assignedCrewIds, crewId];
    updateItem(item.id, { assignedCrewIds: next });
  }

  function cycleStatus(item: RoadmapItem) {
    const order: TaskStatus[] = ['not-started', 'in-progress', 'done'];
    const next = order[(order.indexOf(item.status) + 1) % order.length];
    updateItem(item.id, { status: next });
  }

  const calendarDays = Array.from({ length: 31 }, (_, i) => {
    const day = i + 1;
    const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
    return { day, dateStr };
  });

  return (
    <div className="module-stack">
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Monthly Production Roadmap &amp; Crew Rotation</h2>
            <p className="muted-sm">
              Plan everything that needs to happen to pull off shoots and studio releases—locations, props, social media posts, casting, camera prep, and shoot days.
            </p>
          </div>
          <div className="inline-controls">
            <select
              className="select-sm"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as TaskStatus | 'all')}
            >
              <option value="all">All Statuses</option>
              <option value="not-started">Not Started</option>
              <option value="in-progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <div className="segmented">
              <button
                type="button"
                className={viewMode === 'lanes' ? 'active' : ''}
                onClick={() => setViewMode('lanes')}
              >
                <Columns3 size={14} /> Monthly Roadmap Lanes
              </button>
              <button
                type="button"
                className={viewMode === 'calendar' ? 'active' : ''}
                onClick={() => setViewMode('calendar')}
              >
                <Calendar size={14} /> Calendar &amp; Crew Rotation
              </button>
            </div>
          </div>
        </div>

        {/* Category filter pills */}
        <div className="pose-pills" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`revision-pill ${filterCategory === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilterCategory('ALL')}
          >
            All ({projectRoadmapItems.length})
          </button>
          {ROADMAP_CATEGORIES.map((cat) => {
            const count = projectRoadmapItems.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                className={`revision-pill ${filterCategory === cat ? 'active' : ''}`}
                onClick={() => setFilterCategory(cat)}
              >
                <span className="dot" style={{ background: CATEGORY_COLORS[cat] }} />
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Quick-Add Monthly Deliverable */}
        <form className="add-line-bar" onSubmit={addRoadmapItem}>
          <input
            style={{ flex: 2, minWidth: 220 }}
            placeholder="Add monthly deliverable (e.g. Post BTS reel, Scout harbor dock, Build hero prop)..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as RoadmapCategory)}>
            {ROADMAP_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select value={newLane} onChange={(e) => setNewLane(e.target.value as ScheduleLaneId)}>
            {LANES.map((l) => (
              <option key={l.id} value={l.id}>{l.title}</option>
            ))}
          </select>
          <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          <input
            style={{ flex: 1, minWidth: 160 }}
            placeholder="Notes / deliverables..."
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
          />
          <button type="submit" className="btn-accent">
            <Plus size={14} /> Add Milestone
          </button>
        </form>
      </div>

      {viewMode === 'lanes' ? (
        <div className="lanes-grid">
          {LANES.map((lane) => {
            const laneItems = filteredItems
              .filter((i) => i.scheduleLane === lane.id)
              .sort((a, b) => a.scheduleOrder - b.scheduleOrder);

            return (
              <div
                key={lane.id}
                className={`lane-col ${dragOverTarget === lane.id ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverTarget(lane.id);
                }}
                onDragLeave={() => setDragOverTarget(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverTarget(null);
                  const id = draggingItemId || e.dataTransfer.getData('text/plain');
                  if (id) moveItemToLane(id, lane.id);
                  setDraggingItemId(null);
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
                  {laneItems.map((item) => {
                    const otherLock = isSceneLockedByOther(item.id);
                    const myLock = snapshot.locks[item.id]?.lockedByCrewId === activeCrew.id;
                    const linkedScene = item.linkedSceneId
                      ? projectScenes.find((s) => s.id === item.linkedSceneId)
                      : null;

                    return (
                      <div
                        key={item.id}
                        draggable={!otherLock}
                        onDragStart={(e) => {
                          setDraggingItemId(item.id);
                          e.dataTransfer.setData('text/plain', item.id);
                        }}
                        onDragEnd={() => {
                          setDraggingItemId(null);
                          setDragOverTarget(null);
                        }}
                        className={`strip-card ${otherLock ? 'locked-other' : ''}`}
                      >
                        <div className="strip-card-top">
                          <span
                            className="mono-badge"
                            style={{
                              borderColor: CATEGORY_COLORS[item.category],
                              color: CATEGORY_COLORS[item.category],
                            }}
                          >
                            {item.category}
                          </span>
                          <button
                            type="button"
                            className={`status-pill status-${item.status}`}
                            disabled={Boolean(otherLock)}
                            onClick={() => cycleStatus(item)}
                            title="Click to cycle status"
                          >
                            {STATUS_LABEL[item.status]}
                          </button>
                        </div>

                        <div style={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.35 }}>
                          {item.title}
                        </div>

                        {item.notes && (
                          <p className="muted-sm" style={{ margin: 0, fontSize: '0.78rem' }}>
                            {item.notes}
                          </p>
                        )}

                        <div className="strip-meta-row">
                          <span className="mono-sm">{item.scheduledDate}</span>
                          {linkedScene && <span className="mono-sm">Ref: SC {linkedScene.sceneNumber}</span>}
                        </div>

                        <label className="strip-select-label">
                          <span>Assigned Role</span>
                          <select
                            disabled={Boolean(otherLock)}
                            value={item.assignedRole}
                            onChange={(e) => updateItem(item.id, { assignedRole: e.target.value })}
                          >
                            {ROTATING_ROLES.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                            {!ROTATING_ROLES.includes(item.assignedRole) && (
                              <option value={item.assignedRole}>{item.assignedRole}</option>
                            )}
                          </select>
                        </label>

                        <div className="crew-avatar-row">
                          {crewList.map((member) => {
                            const active = item.assignedCrewIds.includes(member.id);
                            return (
                              <button
                                key={member.id}
                                type="button"
                                disabled={Boolean(otherLock)}
                                title={`${member.name} (${member.role})`}
                                className={`crew-chip-dot ${active ? 'assigned' : ''}`}
                                style={{
                                  borderColor: member.color,
                                  background: active ? member.color : 'transparent',
                                  color: active ? '#0b0a0f' : member.color,
                                }}
                                onClick={() => toggleCrewAssignment(item, member.id)}
                              >
                                {member.initials}
                              </button>
                            );
                          })}
                        </div>

                        <div className="strip-card-foot">
                          <select
                            className="select-xs"
                            aria-label="Move week"
                            disabled={Boolean(otherLock)}
                            value={item.scheduleLane}
                            onChange={(e) => moveItemToLane(item.id, e.target.value as ScheduleLaneId)}
                          >
                            {LANES.map((l) => (
                              <option key={l.id} value={l.id}>{l.title}</option>
                            ))}
                          </select>

                          <div className="inline-controls">
                            {otherLock ? (
                              <span className="lock-pill">
                                <Lock size={11} /> {otherLock.lockedByName}
                              </span>
                            ) : myLock ? (
                              <button
                                type="button"
                                className="lock-btn active"
                                onClick={() => releaseSceneLock(item.id)}
                              >
                                <Unlock size={12} /> Release
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="lock-btn"
                                onClick={() => claimSceneLock(item.id)}
                              >
                                <Lock size={12} /> Lock
                              </button>
                            )}
                            <button
                              type="button"
                              className="icon-btn"
                              disabled={Boolean(otherLock)}
                              aria-label="Delete milestone"
                              onClick={() => deleteItem(item.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {laneItems.length === 0 && (
                    <div className="lane-empty">Drop a roadmap item here</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel-card">
          <div className="panel-header-row" style={{ marginBottom: 14 }}>
            <h3>{activeProject.monthLabel} — Monthly Deliverables &amp; Crew Rotation</h3>
            <span className="muted-sm">
              <Users size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Drag any milestone (shoot day, prop build, social post, permit) onto another day
            </span>
          </div>

          <div className="calendar-weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="cal-wd">{d}</div>
            ))}
          </div>
          <div className="calendar-grid">
            <div className="cal-cell empty" />
            <div className="cal-cell empty" />
            {calendarDays.map(({ day, dateStr }) => {
              const dayItems = filteredItems.filter((i) => i.scheduledDate === dateStr);
              const weekNum = Math.ceil((day + 2) / 7);
              const rotatingLead = crewList[(weekNum - 1) % Math.max(1, crewList.length)];
              return (
                <div
                  key={dateStr}
                  className={`cal-cell ${dragOverTarget === dateStr ? 'drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverTarget(dateStr);
                  }}
                  onDragLeave={() => setDragOverTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverTarget(null);
                    const id = draggingItemId || e.dataTransfer.getData('text/plain');
                    if (id) moveItemToDate(id, dateStr, day);
                    setDraggingItemId(null);
                  }}
                >
                  <div className="cal-day-top">
                    <span className="mono-sm">{day}</span>
                    {day % 7 === 1 && rotatingLead && (
                      <span className="cal-rot" style={{ color: rotatingLead.color }}>
                        Lead: {rotatingLead.initials}
                      </span>
                    )}
                  </div>
                  <div className="cal-events">
                    {dayItems.map((it) => {
                      const locked = Boolean(isSceneLockedByOther(it.id));
                      return (
                        <div
                          key={it.id}
                          draggable={!locked}
                          onDragStart={(e) => {
                            setDraggingItemId(it.id);
                            e.dataTransfer.setData('text/plain', it.id);
                          }}
                          className={`cal-event status-${it.status}`}
                          style={{ borderLeftColor: CATEGORY_COLORS[it.category] }}
                          title={`${it.category}: ${it.title}`}
                        >
                          <strong style={{ color: CATEGORY_COLORS[it.category] }}>{it.category}</strong>
                          <span>{it.title.slice(0, 22)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
