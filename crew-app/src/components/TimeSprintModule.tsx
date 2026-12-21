import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Flame,
  Play,
  Plus,
  Square,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ActiveTimeSprint, DailyNoteEntry, TimeSprintEntry, UUID } from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatDurationClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (hrs > 0) return `${hrs}:${pad2(mins)}:${pad2(rem)}`;
  return `${pad2(mins)}:${pad2(rem)}`;
}

function formatDurationHuman(totalSec: number): string {
  const abs = Math.abs(Math.round(totalSec));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return secs > 0 && mins < 10 ? `${mins}m ${secs}s` : `${mins}m`;
  return `${secs}s`;
}

function formatVarianceBadge(varianceSec: number): {
  label: string;
  tone: 'under' | 'over' | 'exact';
} {
  if (Math.abs(varianceSec) < 5) {
    return { label: 'Exact on time', tone: 'exact' };
  }
  if (varianceSec < 0) {
    return { label: `Under by ${formatDurationHuman(Math.abs(varianceSec))}`, tone: 'under' };
  }
  return { label: `Over by ${formatDurationHuman(varianceSec)}`, tone: 'over' };
}

function formatMonthTitle(year: number, monthIdx: number): string {
  return new Date(year, monthIdx, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function formatDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface PendingCompletion {
  sprint: ActiveTimeSprint;
  endedAt: string;
  actualSeconds: number;
  varianceSeconds: number;
}

export const TimeSprintModule: React.FC = () => {
  const { snapshot, activeProject, mutateSnapshot } = useWorkspace();

  const todayKey = toLocalDateKey(new Date());
  const nowDate = new Date();
  const [viewYear, setViewYear] = useState(nowDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(nowDate.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const crew = snapshot?.crew ?? [];
  const archivedProjectIds = new Set(
    (snapshot?.projects ?? []).filter((project) => project.archivedAt).map((project) => project.id)
  );
  const activeSprints = (snapshot?.activeSprints ?? (snapshot?.activeSprint ? [snapshot.activeSprint] : []))
    .filter((sprint) => !sprint.projectId || !archivedProjectIds.has(sprint.projectId));
  const allSprints = (snapshot?.timeSprints ?? [])
    .filter((sprint) => !sprint.projectId || !archivedProjectIds.has(sprint.projectId));
  const allDailyNotes = snapshot?.dailyNotes ?? [];
  const productions = snapshot?.productions ?? [];

  const [selectedCrewId, setSelectedCrewId] = useState<UUID>(() => crew[0]?.id ?? '');
  const [filterBySelectedCrew, setFilterBySelectedCrew] = useState(false);
  const [selectedBoardTag, setSelectedBoardTag] = useState<string>('General');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pendingCompletion, setPendingCompletion] = useState<PendingCompletion | null>(null);
  const [accomplishmentInput, setAccomplishmentInput] = useState('');
  const [completionBoardTag, setCompletionBoardTag] = useState('General');
  const [sprintAlert, setSprintAlert] = useState<string | null>(null);

  // Manual past sprint logger
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTargetMin, setManualTargetMin] = useState<30 | 60>(30);
  const [manualActualMin, setManualActualMin] = useState('30');
  const [manualAccomplishment, setManualAccomplishment] = useState('');

  // Daily stuff note input
  const [dailyNoteText, setDailyNoteText] = useState('');

  // Add extra crew member toggle
  const [showAddCrew, setShowAddCrew] = useState(false);
  const [newCrewName, setNewCrewName] = useState('');

  // Editing existing sprint accomplishment inline
  const [editingSprintId, setEditingSprintId] = useState<UUID | null>(null);
  const [editingAccomplishment, setEditingAccomplishment] = useState('');

  useEffect(() => {
    if (!selectedCrewId && crew.length > 0) {
      setSelectedCrewId(crew[0].id);
    }
  }, [crew, selectedCrewId]);

  useEffect(() => {
    if (activeSprints.length === 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSprints.length]);

  const monthKeyPrefix = `${viewYear}-${pad2(viewMonth + 1)}`;

  const visibleSprints = useMemo(() => {
    return allSprints.filter((s) => {
      if (filterBySelectedCrew && selectedCrewId && s.crewId !== selectedCrewId) return false;
      return true;
    });
  }, [allSprints, filterBySelectedCrew, selectedCrewId]);

  const sprintsByDate = useMemo(() => {
    const map = new Map<string, TimeSprintEntry[]>();
    for (const s of visibleSprints) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [visibleSprints]);

  const monthSprints = useMemo(() => {
    return visibleSprints.filter((s) => s.date.startsWith(monthKeyPrefix));
  }, [visibleSprints, monthKeyPrefix]);

  const monthAllCrewTotals = useMemo(() => {
    const map = new Map<UUID, { totalSec: number; count: number; varianceSec: number }>();
    for (const c of crew) {
      map.set(c.id, { totalSec: 0, count: 0, varianceSec: 0 });
    }
    for (const s of allSprints) {
      if (!s.date.startsWith(monthKeyPrefix)) continue;
      const cur = map.get(s.crewId) ?? { totalSec: 0, count: 0, varianceSec: 0 };
      cur.totalSec += s.actualSeconds;
      cur.count += 1;
      cur.varianceSec += s.varianceSeconds;
      map.set(s.crewId, cur);
    }
    return map;
  }, [crew, allSprints, monthKeyPrefix]);

  const monthSummary = useMemo(() => {
    const totalSec = monthSprints.reduce((sum, s) => sum + s.actualSeconds, 0);
    const totalTargetMin = monthSprints.reduce((sum, s) => sum + s.targetMinutes, 0);
    const netVariance = monthSprints.reduce((sum, s) => sum + s.varianceSeconds, 0);
    return {
      totalSec,
      hoursDecimal: (totalSec / 3600).toFixed(1),
      hourBlocks: (totalSec / 3600).toFixed(2),
      targetHours: (totalTargetMin / 60).toFixed(1),
      count: monthSprints.length,
      netVariance,
    };
  }, [monthSprints]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0..6 (Sun..Sat)
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        dateKey: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`,
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateKey: null, dayNum: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!snapshot) return null;

  const activeCrewMember =
    crew.find((c) => c.id === selectedCrewId) ?? crew[0] ?? null;

  const selectedDaySprints = (sprintsByDate.get(selectedDate) ?? []).slice().sort((a, b) =>
    a.startedAt.localeCompare(b.startedAt)
  );
  const selectedDayTotalSec = selectedDaySprints.reduce((sum, s) => sum + s.actualSeconds, 0);
  const selectedDayNotes = allDailyNotes.filter((n) => n.date === selectedDate);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function jumpToToday() {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toLocalDateKey(now));
  }

  function startSprint(dateKey: string, targetMinutes: 30 | 60) {
    if (!activeCrewMember) return;
    setSprintAlert(null);
    setSelectedDate(dateKey);

    // If THIS selected crew member already has this block running on this date, clicking toggles it off cleanly
    const existingForRunner = activeSprints.find(
      (s) =>
        s.crewId === activeCrewMember.id &&
        s.date === dateKey &&
        s.targetMinutes === targetMinutes
    );
    if (existingForRunner) {
      clockOffSprint(existingForRunner.id);
      return;
    }

    const nextActive: ActiveTimeSprint = {
      id: newUuid(),
      crewId: activeCrewMember.id,
      date: dateKey,
      targetMinutes,
      startedAt: nowIso(),
      projectId: activeProject?.id ?? null,
      production: selectedBoardTag,
      notes: '',
    };

    mutateSnapshot((prev) => {
      const current = prev.activeSprints ?? (prev.activeSprint ? [prev.activeSprint] : []);
      return {
        ...prev,
        activeSprint: null,
        activeSprints: [...current, nextActive],
      };
    });
  }

  function clockOffSprint(sprintId: UUID) {
    const targetSprint = activeSprints.find((s) => s.id === sprintId);
    if (!targetSprint) return;
    const endedAt = nowIso();
    const actualSeconds = Math.max(
      1,
      Math.round((new Date(endedAt).getTime() - new Date(targetSprint.startedAt).getTime()) / 1000)
    );
    const varianceSeconds = actualSeconds - targetSprint.targetMinutes * 60;

    setPendingCompletion({
      sprint: targetSprint,
      endedAt,
      actualSeconds,
      varianceSeconds,
    });
    setAccomplishmentInput(targetSprint.notes ?? '');
    setCompletionBoardTag(targetSprint.production ?? 'General');
    setSprintAlert(null);

    mutateSnapshot((prev) => {
      const current = prev.activeSprints ?? (prev.activeSprint ? [prev.activeSprint] : []);
      return {
        ...prev,
        activeSprint: null,
        activeSprints: current.filter((s) => s.id !== sprintId),
      };
    });
  }

  function cancelActiveSprint(sprintId: UUID) {
    setSprintAlert(null);
    mutateSnapshot((prev) => {
      const current = prev.activeSprints ?? (prev.activeSprint ? [prev.activeSprint] : []);
      return {
        ...prev,
        activeSprint: null,
        activeSprints: current.filter((s) => s.id !== sprintId),
      };
    });
  }

  function savePendingSprint(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingCompletion) return;
    const ts = nowIso();
    const entry: TimeSprintEntry = {
      id: pendingCompletion.sprint.id,
      crewId: pendingCompletion.sprint.crewId,
      date: pendingCompletion.sprint.date,
      targetMinutes: pendingCompletion.sprint.targetMinutes,
      actualSeconds: pendingCompletion.actualSeconds,
      varianceSeconds: pendingCompletion.varianceSeconds,
      accomplishment:
        accomplishmentInput.trim() ||
        `Completed ${pendingCompletion.sprint.targetMinutes}m focus block`,
      projectId: pendingCompletion.sprint.projectId,
      production: completionBoardTag,
      startedAt: pendingCompletion.sprint.startedAt,
      endedAt: pendingCompletion.endedAt,
      updatedAt: ts,
    };

    mutateSnapshot((prev) => ({
      ...prev,
      timeSprints: [...(prev.timeSprints ?? []), entry],
    }));

    setPendingCompletion(null);
    setAccomplishmentInput('');
  }

  function handleSaveManualSprint(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCrewMember) return;
    const mins = Math.max(1, Number(manualActualMin) || manualTargetMin);
    const actualSeconds = Math.round(mins * 60);
    const varianceSeconds = actualSeconds - manualTargetMin * 60;
    const ts = nowIso();

    const entry: TimeSprintEntry = {
      id: newUuid(),
      crewId: activeCrewMember.id,
      date: selectedDate,
      targetMinutes: manualTargetMin,
      actualSeconds,
      varianceSeconds,
      accomplishment: manualAccomplishment.trim() || `Logged ${manualTargetMin}m sprint block`,
      projectId: activeProject?.id ?? null,
      production: selectedBoardTag,
      startedAt: `${selectedDate}T09:00:00.000Z`,
      endedAt: ts,
      updatedAt: ts,
    };

    mutateSnapshot((prev) => ({
      ...prev,
      timeSprints: [...(prev.timeSprints ?? []), entry],
    }));
    setManualAccomplishment('');
    setShowManualForm(false);
  }

  function deleteSprint(sprintId: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      timeSprints: (prev.timeSprints ?? []).filter((s) => s.id !== sprintId),
    }));
  }

  function saveInlineAccomplishment(sprintId: UUID) {
    const trimmed = editingAccomplishment.trim();
    if (!trimmed) {
      setEditingSprintId(null);
      return;
    }
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      timeSprints: (prev.timeSprints ?? []).map((s) =>
        s.id === sprintId ? { ...s, accomplishment: trimmed, updatedAt: ts } : s
      ),
    }));
    setEditingSprintId(null);
  }

  function addDailyNote(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = dailyNoteText.trim();
    if (!trimmed) return;
    const note: DailyNoteEntry = {
      id: newUuid(),
      date: selectedDate,
      crewId: activeCrewMember?.id ?? null,
      text: trimmed,
      done: false,
      updatedAt: nowIso(),
    };
    mutateSnapshot((prev) => ({
      ...prev,
      dailyNotes: [...(prev.dailyNotes ?? []), note],
    }));
    setDailyNoteText('');
  }

  function toggleDailyNote(noteId: UUID) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      dailyNotes: (prev.dailyNotes ?? []).map((n) =>
        n.id === noteId ? { ...n, done: !n.done, updatedAt: ts } : n
      ),
    }));
  }

  function deleteDailyNote(noteId: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      dailyNotes: (prev.dailyNotes ?? []).filter((n) => n.id !== noteId),
    }));
  }

  function handleAddCrewMember(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newCrewName.trim();
    if (!trimmed) return;
    const palette = ['#fb7185', '#38bdf8', '#c084fc', '#fbbf24', '#34d399', '#ff6b35'];
    const id = newUuid();
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      crew: [
        ...prev.crew,
        {
          id,
          name: trimmed,
          role: 'Crew Member',
          department: 'Production',
          color: palette[prev.crew.length % palette.length],
          initials: trimmed.slice(0, 2).toUpperCase(),
          updatedAt: ts,
        },
      ],
    }));
    setSelectedCrewId(id);
    setNewCrewName('');
    setShowAddCrew(false);
  }

  return (
    <div className="module-stack">
      {/* Header + Summary Metrics */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Daily Time Sprint &amp; Hour Blocks</h2>
            <p className="muted-sub">
              Pick who is working, click a 30 min or 1 hr sprint right on the monthly calendar, then clock off to see under/over time and log what you accomplished.
            </p>
          </div>
          <div className="inline-controls">
            <select
              className="select-sm"
              aria-label="Board tag for sprints"
              value={selectedBoardTag}
              onChange={(e) => setSelectedBoardTag(e.target.value)}
            >
              <option value="General">General Studio</option>
              {productions.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() => setShowAddCrew((v) => !v)}
            >
              <Plus size={14} /> Crew
            </button>
          </div>
        </div>

        {showAddCrew && (
          <form className="inline-controls" style={{ marginTop: 10 }} onSubmit={handleAddCrewMember}>
            <input
              className="input-sm"
              placeholder="Add crew name..."
              value={newCrewName}
              onChange={(e) => setNewCrewName(e.target.value)}
            />
            <button type="submit" className="btn-accent">Add Crew</button>
          </form>
        )}

        {/* Crew Selector Pills + Monthly Totals */}
        <div className="sprint-crew-strip">
          <div className="sprint-crew-pills" role="group" aria-label="Select crew member for sprint">
            {crew.map((member) => {
              const stats = monthAllCrewTotals.get(member.id) ?? { totalSec: 0, count: 0, varianceSec: 0 };
              const isSelected = activeCrewMember?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  className={`sprint-crew-pill ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedCrewId(member.id)}
                >
                  <span className="sprint-crew-dot" style={{ background: member.color }} />
                  <strong>{member.name}</strong>
                  <span className="sprint-crew-hours">
                    {stats.totalSec > 0 ? formatDurationHuman(stats.totalSec) : '0h'}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="sprint-filter-toggle">
            <input
              type="checkbox"
              checked={filterBySelectedCrew}
              onChange={(e) => setFilterBySelectedCrew(e.target.checked)}
            />
            <span>Filter calendar to {activeCrewMember?.name ?? 'selected'}</span>
          </label>
        </div>

        <div className="kpi-grid" style={{ marginTop: 14 }}>
          <div className="kpi-card">
            <span>{formatMonthTitle(viewYear, viewMonth)} Logged</span>
            <strong>{monthSummary.hoursDecimal} hrs</strong>
            <small className="sprint-kpi-sub">{formatDurationHuman(monthSummary.totalSec)} total</small>
          </div>
          <div className="kpi-card">
            <span>Hour Blocks</span>
            <strong style={{ color: 'var(--teal)' }}>{monthSummary.hourBlocks}</strong>
            <small className="sprint-kpi-sub">{monthSummary.count} completed sprint(s)</small>
          </div>
          <div className="kpi-card">
            <span>Target Planned</span>
            <strong>{monthSummary.targetHours} hrs</strong>
            <small className="sprint-kpi-sub">30m &amp; 1h sprint goals</small>
          </div>
          <div className="kpi-card">
            <span>Net Under / Over</span>
            <strong style={{ color: monthSummary.netVariance > 0 ? 'var(--accent-2)' : 'var(--teal)' }}>
              {monthSummary.count === 0
                ? '0m'
                : formatVarianceBadge(monthSummary.netVariance).label}
            </strong>
            <small className="sprint-kpi-sub">across selected view</small>
          </div>
        </div>
      </div>

      {/* Live Running Sprints (multiple crew can sprint simultaneously) */}
      {activeSprints.length > 0 && (
        <div className="sprint-live-stack">
          {activeSprints.map((sprint) => {
            const runner = crew.find((c) => c.id === sprint.crewId);
            const elapsedSec = Math.max(
              0,
              Math.floor((nowMs - new Date(sprint.startedAt).getTime()) / 1000)
            );
            const targetSec = sprint.targetMinutes * 60;
            const remainingOrOver = targetSec - elapsedSec;
            const progressPct = Math.min(100, Math.round((elapsedSec / targetSec) * 100));
            return (
              <div
                key={sprint.id}
                className={`sprint-live-banner ${elapsedSec > targetSec ? 'is-over' : ''}`}
              >
                <div className="sprint-live-main">
                  <div className="sprint-live-badge-row">
                    <span className="sprint-pulse-dot" />
                    <span className="mono-badge">
                      {runner?.name ?? 'Crew'} • {sprint.targetMinutes === 60 ? '1 HR' : '30 MIN'} SPRINT
                    </span>
                    <span className="mono-dim">{sprint.date}</span>
                    {sprint.production && (
                      <span className="sprint-board-tag">{sprint.production}</span>
                    )}
                  </div>
                  <div className="sprint-live-timer-row">
                    <strong className="sprint-live-clock">
                      {formatDurationClock(elapsedSec)}
                    </strong>
                    <span
                      className={`sprint-variance-pill ${
                        elapsedSec > targetSec ? 'tone-over' : 'tone-under'
                      }`}
                    >
                      {elapsedSec > targetSec
                        ? `OVER target by ${formatDurationHuman(elapsedSec - targetSec)}`
                        : `${formatDurationHuman(remainingOrOver)} left of ${sprint.targetMinutes}m`}
                    </span>
                  </div>
                  <div className="sprint-progress-track">
                    <div
                      className="sprint-progress-fill"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="sprint-live-actions">
                  <input
                    className="input-sm"
                    placeholder="Quick working note (optional)..."
                    value={sprint.notes ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      mutateSnapshot((prev) => {
                        const current =
                          prev.activeSprints ?? (prev.activeSprint ? [prev.activeSprint] : []);
                        return {
                          ...prev,
                          activeSprints: current.map((s) =>
                            s.id === sprint.id ? { ...s, notes: val } : s
                          ),
                        };
                      });
                    }}
                  />
                  <button
                    type="button"
                    className="btn-accent"
                    onClick={() => clockOffSprint(sprint.id)}
                  >
                    <Square size={14} /> Clock Off &amp; Log
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => cancelActiveSprint(sprint.id)}
                    title="Discard running timer"
                  >
                    <X size={14} /> Cancel
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sprintAlert && (
        <div className="banner-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{sprintAlert}</span>
          <button type="button" className="icon-btn" onClick={() => setSprintAlert(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Monthly Calendar */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div className="inline-controls">
            <button type="button" className="icon-btn" onClick={prevMonth} title="Previous month">
              <ChevronLeft size={16} />
            </button>
            <h3 style={{ minWidth: 168, textAlign: 'center' }}>
              {formatMonthTitle(viewYear, viewMonth)}
            </h3>
            <button type="button" className="icon-btn" onClick={nextMonth} title="Next month">
              <ChevronRight size={16} />
            </button>
            <button type="button" className="btn-ghost-sm" onClick={jumpToToday}>
              Today
            </button>
          </div>
          <span className="mono-dim">
            Active runner: <strong style={{ color: 'var(--ink)' }}>{activeCrewMember?.name}</strong> — click 30m or 1hr on any day to start / clock off
          </span>
        </div>

        <div className="sprint-calendar-weekdays">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="sprint-weekday-head">
              {wd}
            </div>
          ))}
        </div>

        <div className="sprint-calendar-grid">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey || cell.dayNum === null) {
              return <div key={`empty-${idx}`} className="sprint-day-cell is-empty" />;
            }

            const dayKey = cell.dateKey;
            const daySprints = sprintsByDate.get(dayKey) ?? [];
            const dayLiveSprints = activeSprints.filter((s) => s.date === dayKey);
            const dayNotesCount = allDailyNotes.filter((n) => n.date === dayKey).length;
            const dayTotalSec = daySprints.reduce((sum, s) => sum + s.actualSeconds, 0);
            const isToday = dayKey === todayKey;
            const isSelected = dayKey === selectedDate;
            const running30 = Boolean(
              activeCrewMember &&
                dayLiveSprints.some(
                  (s) => s.crewId === activeCrewMember.id && s.targetMinutes === 30
                )
            );
            const running60 = Boolean(
              activeCrewMember &&
                dayLiveSprints.some(
                  (s) => s.crewId === activeCrewMember.id && s.targetMinutes === 60
                )
            );

            return (
              <div
                key={dayKey}
                className={`sprint-day-cell ${isToday ? 'is-today' : ''} ${
                  isSelected ? 'is-selected' : ''
                }`}
                onClick={() => setSelectedDate(dayKey)}
              >
                <div className="sprint-day-top">
                  <span className="sprint-day-num">
                    {cell.dayNum}
                    {isToday && <span className="sprint-today-dot" title="Today" />}
                  </span>
                  {dayTotalSec > 0 && (
                    <span className="sprint-day-hours" title={`${(dayTotalSec / 3600).toFixed(2)} hr blocks`}>
                      {formatDurationHuman(dayTotalSec)}
                    </span>
                  )}
                </div>

                {/* Quick 30m / 1hr Sprint Launchers right on the calendar cell */}
                <div className="sprint-cell-actions">
                  <button
                    type="button"
                    className={`sprint-quick-btn ${running30 ? 'is-running' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      startSprint(dayKey, 30);
                    }}
                    title={running30 ? 'Click off 30m sprint' : `Start 30m sprint for ${activeCrewMember?.name}`}
                  >
                    {running30 ? <Square size={10} /> : <Play size={10} />}
                    {running30 ? 'Stop 30m' : '30m'}
                  </button>
                  <button
                    type="button"
                    className={`sprint-quick-btn ${running60 ? 'is-running' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      startSprint(dayKey, 60);
                    }}
                    title={running60 ? 'Click off 1hr sprint' : `Start 1hr sprint for ${activeCrewMember?.name}`}
                  >
                    {running60 ? <Square size={10} /> : <Play size={10} />}
                    {running60 ? 'Stop 1hr' : '1hr'}
                  </button>
                </div>

                {/* Active + Logged sprint chips on this day */}
                <div className="sprint-day-chips">
                  {dayLiveSprints.map((live) => {
                    const person = crew.find((c) => c.id === live.crewId);
                    return (
                      <div
                        key={live.id}
                        className="sprint-day-chip is-live"
                        title={`${person?.name ?? 'Crew'} is currently running a ${live.targetMinutes}m sprint`}
                      >
                        <span className="sprint-pulse-dot" />
                        <span className="sprint-chip-text">
                          {person?.name ?? 'Crew'} • {live.targetMinutes === 60 ? '1h' : '30m'} LIVE
                        </span>
                      </div>
                    );
                  })}
                  {daySprints.slice(0, 3).map((s) => {
                    const person = crew.find((c) => c.id === s.crewId);
                    const variance = formatVarianceBadge(s.varianceSeconds);
                    return (
                      <div
                        key={s.id}
                        className={`sprint-day-chip tone-${variance.tone}`}
                        title={`${person?.name ?? 'Crew'}: ${formatDurationHuman(s.actualSeconds)} (${variance.label}) — ${s.accomplishment}`}
                      >
                        <span
                          className="sprint-crew-dot"
                          style={{ background: person?.color ?? 'var(--accent)' }}
                        />
                        <span className="sprint-chip-text">
                          {person?.name ?? 'Crew'} • {formatDurationHuman(s.actualSeconds)}
                        </span>
                      </div>
                    );
                  })}
                  {daySprints.length > 3 && (
                    <span className="mono-dim" style={{ fontSize: '0.68rem' }}>
                      +{daySprints.length - 3} more
                    </span>
                  )}
                  {dayNotesCount > 0 && (
                    <span className="sprint-note-pill">
                      {dayNotesCount} daily note{dayNotesCount > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day: Sprint History & Daily Stuff Log */}
      <div className="split-two">
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3>{formatDayHeading(selectedDate)}</h3>
              <span className="mono-dim">
                {selectedDaySprints.length} sprint(s) • {formatDurationHuman(selectedDayTotalSec)} ({(selectedDayTotalSec / 3600).toFixed(2)} hr blocks)
              </span>
            </div>
            <div className="inline-controls">
              <button
                type="button"
                className="btn-accent"
                onClick={() => startSprint(selectedDate, 30)}
              >
                <Timer size={14} /> 30m Sprint
              </button>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => startSprint(selectedDate, 60)}
              >
                <Clock size={14} /> 1hr Sprint
              </button>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setShowManualForm((v) => !v)}
              >
                <Plus size={14} /> Log Past
              </button>
            </div>
          </div>

          {showManualForm && (
            <form className="sprint-manual-form" onSubmit={handleSaveManualSprint}>
              <div className="inline-controls">
                <select
                  className="select-sm"
                  value={manualTargetMin}
                  onChange={(e) => {
                    const next = Number(e.target.value) as 30 | 60;
                    setManualTargetMin(next);
                    setManualActualMin(String(next));
                  }}
                >
                  <option value={30}>30 Min Target</option>
                  <option value={60}>1 Hr Target</option>
                </select>
                <label className="inline-controls">
                  <span className="mono-sm">Actual min:</span>
                  <input
                    className="input-sm"
                    type="number"
                    min={1}
                    max={600}
                    style={{ width: 80 }}
                    value={manualActualMin}
                    onChange={(e) => setManualActualMin(e.target.value)}
                  />
                </label>
              </div>
              <textarea
                className="textarea-sm"
                rows={2}
                placeholder={`What did ${activeCrewMember?.name ?? 'you'} accomplish?`}
                value={manualAccomplishment}
                onChange={(e) => setManualAccomplishment(e.target.value)}
              />
              <div className="inline-controls">
                <button type="submit" className="btn-accent">Save Past Sprint</button>
                <button type="button" className="btn-ghost-sm" onClick={() => setShowManualForm(false)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="sprint-log-list">
            {selectedDaySprints.length === 0 ? (
              <div className="pdf-placeholder" style={{ padding: '28px 16px' }}>
                <Timer size={24} />
                <p>No sprints logged on {selectedDate} yet. Click <strong>30m</strong> or <strong>1hr</strong> to start tracking.</p>
              </div>
            ) : (
              selectedDaySprints.map((s) => {
                const person = crew.find((c) => c.id === s.crewId);
                const variance = formatVarianceBadge(s.varianceSeconds);
                const isEditing = editingSprintId === s.id;
                return (
                  <div key={s.id} className="sprint-log-card">
                    <div className="sprint-log-top">
                      <div className="inline-controls">
                        <span
                          className="sprint-crew-dot"
                          style={{ background: person?.color ?? 'var(--accent)' }}
                        />
                        <strong>{person?.name ?? 'Crew'}</strong>
                        <span className="mono-badge">
                          {s.targetMinutes === 60 ? '1 HR BLOCK' : '30 MIN BLOCK'}
                        </span>
                        {s.production && (
                          <span className="sprint-board-tag">{s.production}</span>
                        )}
                      </div>
                      <div className="inline-controls">
                        <span className="mono-sm">{formatDurationHuman(s.actualSeconds)}</span>
                        <span className={`sprint-variance-pill tone-${variance.tone}`}>
                          {variance.label}
                        </span>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label="Delete sprint"
                          onClick={() => deleteSprint(s.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="inline-controls" style={{ marginTop: 8 }}>
                        <input
                          className="input-sm"
                          style={{ flex: 1 }}
                          value={editingAccomplishment}
                          onChange={(e) => setEditingAccomplishment(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-accent"
                          onClick={() => saveInlineAccomplishment(s.id)}
                        >
                          <Check size={13} /> Save
                        </button>
                      </div>
                    ) : (
                      <p
                        className="sprint-accomplishment-text"
                        title="Click to edit accomplishment"
                        onClick={() => {
                          setEditingSprintId(s.id);
                          setEditingAccomplishment(s.accomplishment);
                        }}
                      >
                        {s.accomplishment}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Daily Stuff & Check-in Notes */}
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3>Daily Stuff &amp; Check-In Log</h3>
              <span className="mono-dim">Quick daily wins, call notes &amp; reminders for {selectedDate}</span>
            </div>
            <Flame size={18} style={{ color: 'var(--accent)' }} />
          </div>

          <form className="inline-controls" style={{ marginTop: 12 }} onSubmit={addDailyNote}>
            <input
              className="input-sm"
              style={{ flex: 1 }}
              placeholder={`Add daily note for ${activeCrewMember?.name ?? 'team'}...`}
              value={dailyNoteText}
              onChange={(e) => setDailyNoteText(e.target.value)}
            />
            <button type="submit" className="btn-accent">
              <Plus size={14} /> Add Note
            </button>
          </form>

          <div className="sprint-daily-list" style={{ marginTop: 12 }}>
            {selectedDayNotes.length === 0 ? (
              <p className="muted-sub" style={{ padding: '12px 4px' }}>
                No daily notes on {selectedDate}. Add quick daily reminders or check-ins above.
              </p>
            ) : (
              selectedDayNotes.map((note) => {
                const author = crew.find((c) => c.id === note.crewId);
                return (
                  <div
                    key={note.id}
                    className={`sprint-daily-item ${note.done ? 'done' : ''}`}
                  >
                    <button
                      type="button"
                      className="sprint-daily-check"
                      onClick={() => toggleDailyNote(note.id)}
                      aria-label={note.done ? 'Mark undone' : 'Mark done'}
                    >
                      {note.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    </button>
                    <div className="sprint-daily-body">
                      <strong>{note.text}</strong>
                      {author && (
                        <span className="sprint-daily-author">
                          <span className="sprint-crew-dot" style={{ background: author.color }} />
                          {author.name}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label="Delete daily note"
                      onClick={() => deleteDailyNote(note.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Clock Off Accomplishment Modal */}
      {pendingCompletion && (
        <div className="sprint-modal-backdrop" role="dialog" aria-modal="true" aria-label="Sprint Completed">
          <form className="sprint-modal-card" onSubmit={savePendingSprint}>
            <div className="panel-header-row">
              <div>
                <span className="mono-badge">SPRINT COMPLETE</span>
                <h3 style={{ marginTop: 6 }}>
                  {crew.find((c) => c.id === pendingCompletion.sprint.crewId)?.name ?? 'Crew'} •{' '}
                  {pendingCompletion.sprint.targetMinutes === 60 ? '1 Hr' : '30 Min'} Sprint
                </h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Discard sprint"
                onClick={() => setPendingCompletion(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sprint-result-summary">
              <div>
                <span className="mono-dim">ACTUAL TIME</span>
                <strong className="sprint-result-time">
                  {formatDurationHuman(pendingCompletion.actualSeconds)}
                </strong>
              </div>
              <div>
                <span className="mono-dim">TARGET</span>
                <strong>{pendingCompletion.sprint.targetMinutes}m</strong>
              </div>
              <div>
                <span className="mono-dim">STATUS</span>
                <span
                  className={`sprint-variance-pill tone-${
                    formatVarianceBadge(pendingCompletion.varianceSeconds).tone
                  }`}
                >
                  {formatVarianceBadge(pendingCompletion.varianceSeconds).label}
                </span>
              </div>
            </div>

            <label className="block-label" style={{ marginTop: 12 }}>
              <span>Board / Film</span>
              <select
                className="select-sm"
                value={completionBoardTag}
                onChange={(e) => setCompletionBoardTag(e.target.value)}
              >
                <option value="General">General Studio</option>
                {productions.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block-label" style={{ marginTop: 12 }}>
              <span>What did you accomplish during this sprint?</span>
              <textarea
                className="textarea-sm"
                rows={4}
                autoFocus
                placeholder="Write what you got done..."
                value={accomplishmentInput}
                onChange={(e) => setAccomplishmentInput(e.target.value)}
              />
            </label>

            <div className="inline-controls" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setPendingCompletion(null)}
              >
                Discard
              </button>
              <button type="submit" className="btn-accent">
                <Check size={14} /> Save Sprint Log
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
