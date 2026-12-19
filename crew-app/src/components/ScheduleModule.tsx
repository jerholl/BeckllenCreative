import React, { useMemo, useState } from 'react';
import { Calendar, Columns3, Lock, Unlock, Users } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ScheduleLaneId, Scene, TaskStatus, UUID } from '../types/domain';
import { nowIso } from '../utils/id';

const LANES: Array<{ id: ScheduleLaneId; title: string; subtitle: string; defaultDate: string }> = [
  { id: 'week-1', title: 'Week 1 • Script', subtitle: 'Draft lock, revisions & table read', defaultDate: '2026-12-04' },
  { id: 'week-2', title: 'Week 2 • Breakdown / Props', subtitle: 'Locations, casting, armatures & props', defaultDate: '2026-12-10' },
  { id: 'week-3', title: 'Week 3 • Storyboards', subtitle: 'Shot lists, lens blocking & mannequin poses', defaultDate: '2026-12-16' },
  { id: 'week-4', title: 'Week 4 • Shoot', subtitle: 'Principal photography, stage capture & VFX', defaultDate: '2026-12-22' },
];

const ROTATING_ROLES = [
  'Director / 1st AD',
  'Director of Photography',
  'Gaffer / Key Grip',
  'Production Design / Props',
  'Stop-Mo / 3D VFX Lead',
  'Sound Mixer / Post',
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

export const ScheduleModule: React.FC = () => {
  const {
    snapshot,
    activeProject,
    activeCrew,
    projectScenes,
    mutateSnapshot,
    claimSceneLock,
    releaseSceneLock,
    isSceneLockedByOther,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<'lanes' | 'calendar'>('lanes');
  const [draggingSceneId, setDraggingSceneId] = useState<UUID | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'all'>('all');

  const crewList = snapshot?.crew ?? [];

  const filteredScenes = useMemo(() => {
    if (filterStatus === 'all') return projectScenes;
    return projectScenes.filter((s) => s.status === filterStatus);
  }, [projectScenes, filterStatus]);

  if (!activeProject || !activeCrew || !snapshot) return null;

  function updateScene(sceneId: UUID, patch: Partial<Scene>) {
    if (isSceneLockedByOther(sceneId)) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch, updatedAt: ts } : s)),
    }));
  }

  function moveSceneToLane(sceneId: UUID, laneId: ScheduleLaneId) {
    if (isSceneLockedByOther(sceneId)) return;
    const laneMeta = LANES.find((l) => l.id === laneId);
    const laneCount = projectScenes.filter((s) => s.scheduleLane === laneId && s.id !== sceneId).length;
    updateScene(sceneId, {
      scheduleLane: laneId,
      scheduleOrder: laneCount,
      scheduledDate: laneMeta?.defaultDate ?? '2026-12-20',
    });
  }

  function moveSceneToDate(sceneId: UUID, dateStr: string, dayNum: number) {
    if (isSceneLockedByOther(sceneId)) return;
    updateScene(sceneId, {
      scheduledDate: dateStr,
      scheduleLane: laneForDay(dayNum),
    });
  }

  function toggleCrewAssignment(scene: Scene, crewId: UUID) {
    if (isSceneLockedByOther(scene.id)) return;
    const exists = scene.assignedCrewIds.includes(crewId);
    const next = exists
      ? scene.assignedCrewIds.filter((id) => id !== crewId)
      : [...scene.assignedCrewIds, crewId];
    updateScene(scene.id, { assignedCrewIds: next });
  }

  function cycleStatus(scene: Scene) {
    const order: TaskStatus[] = ['not-started', 'in-progress', 'done'];
    const next = order[(order.indexOf(scene.status) + 1) % order.length];
    updateScene(scene.id, { status: next });
  }

  // December 2026 starts on Tuesday (offset 2) and has 31 days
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
            <h2>Schedule &amp; Monthly Rotation Board</h2>
            <p className="muted-sm">
              Drag scenes between production weeks or calendar days, rotate crew role assignments, and claim scene locks to prevent active overwrites across tabs.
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
                <Columns3 size={14} /> Stripboard Lanes
              </button>
              <button
                type="button"
                className={viewMode === 'calendar' ? 'active' : ''}
                onClick={() => setViewMode('calendar')}
              >
                <Calendar size={14} /> Monthly Rotation
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'lanes' ? (
        <div className="lanes-grid">
          {LANES.map((lane) => {
            const laneScenes = filteredScenes
              .filter((s) => s.scheduleLane === lane.id)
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
                  const sid = draggingSceneId || e.dataTransfer.getData('text/plain');
                  if (sid) moveSceneToLane(sid, lane.id);
                  setDraggingSceneId(null);
                }}
              >
                <div className="lane-head">
                  <div>
                    <strong>{lane.title}</strong>
                    <span>{lane.subtitle}</span>
                  </div>
                  <span className="mono-badge">{laneScenes.length}</span>
                </div>

                <div className="lane-cards">
                  {laneScenes.map((scene) => {
                    const otherLock = isSceneLockedByOther(scene.id);
                    const myLock = snapshot.locks[scene.id]?.lockedByCrewId === activeCrew.id;

                    return (
                      <div
                        key={scene.id}
                        draggable={!otherLock}
                        onDragStart={(e) => {
                          setDraggingSceneId(scene.id);
                          e.dataTransfer.setData('text/plain', scene.id);
                        }}
                        onDragEnd={() => {
                          setDraggingSceneId(null);
                          setDragOverTarget(null);
                        }}
                        className={`strip-card ${otherLock ? 'locked-other' : ''}`}
                      >
                        <div className="strip-card-top">
                          <span className="mono-badge">SC {scene.sceneNumber}</span>
                          <button
                            type="button"
                            className={`status-pill status-${scene.status}`}
                            disabled={Boolean(otherLock)}
                            onClick={() => cycleStatus(scene)}
                            title="Click to cycle status"
                          >
                            {STATUS_LABEL[scene.status]}
                          </button>
                        </div>

                        <div className="strip-heading">{scene.heading}</div>

                        <div className="strip-meta-row">
                          <span className="mono-sm">{scene.scheduledDate}</span>
                          <span className="mono-sm">{scene.estimatedShootHours}h est</span>
                        </div>

                        <label className="strip-select-label">
                          <span>Rotating Role</span>
                          <select
                            disabled={Boolean(otherLock)}
                            value={scene.assignedRole}
                            onChange={(e) => updateScene(scene.id, { assignedRole: e.target.value })}
                          >
                            {ROTATING_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                            {!ROTATING_ROLES.includes(scene.assignedRole) && (
                              <option value={scene.assignedRole}>{scene.assignedRole}</option>
                            )}
                          </select>
                        </label>

                        <div className="crew-avatar-row">
                          {crewList.map((member) => {
                            const active = scene.assignedCrewIds.includes(member.id);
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
                                onClick={() => toggleCrewAssignment(scene, member.id)}
                              >
                                {member.initials}
                              </button>
                            );
                          })}
                        </div>

                        <div className="strip-card-foot">
                          <select
                            className="select-xs"
                            aria-label="Move lane"
                            disabled={Boolean(otherLock)}
                            value={scene.scheduleLane}
                            onChange={(e) => moveSceneToLane(scene.id, e.target.value as ScheduleLaneId)}
                          >
                            {LANES.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.title}
                              </option>
                            ))}
                          </select>

                          {otherLock ? (
                            <span className="lock-pill">
                              <Lock size={11} /> {otherLock.lockedByName}
                            </span>
                          ) : myLock ? (
                            <button
                              type="button"
                              className="lock-btn active"
                              onClick={() => releaseSceneLock(scene.id)}
                            >
                              <Unlock size={12} /> Release
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="lock-btn"
                              onClick={() => claimSceneLock(scene.id)}
                            >
                              <Lock size={12} /> Claim Lock
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {laneScenes.length === 0 && (
                    <div className="lane-empty">Drop a scene card here</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel-card">
          <div className="panel-header-row" style={{ marginBottom: 14 }}>
            <h3>{activeProject.monthLabel} — Production &amp; Crew Rotation</h3>
            <span className="muted-sm">
              <Users size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Drag any scene chip onto another calendar day to reschedule
            </span>
          </div>

          <div className="calendar-weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="cal-wd">
                {d}
              </div>
            ))}
          </div>
          <div className="calendar-grid">
            <div className="cal-cell empty" />
            <div className="cal-cell empty" />
            {calendarDays.map(({ day, dateStr }) => {
              const dayScenes = filteredScenes.filter((s) => s.scheduledDate === dateStr);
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
                    const sid = draggingSceneId || e.dataTransfer.getData('text/plain');
                    if (sid) moveSceneToDate(sid, dateStr, day);
                    setDraggingSceneId(null);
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
                    {dayScenes.map((sc) => {
                      const locked = Boolean(isSceneLockedByOther(sc.id));
                      return (
                        <div
                          key={sc.id}
                          draggable={!locked}
                          onDragStart={(e) => {
                            setDraggingSceneId(sc.id);
                            e.dataTransfer.setData('text/plain', sc.id);
                          }}
                          className={`cal-event status-${sc.status}`}
                          title={`${sc.heading} (${sc.assignedRole})`}
                        >
                          <strong>SC {sc.sceneNumber}</strong>
                          <span>{sc.location.slice(0, 16)}</span>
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
