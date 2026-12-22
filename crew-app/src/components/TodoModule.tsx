import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CrewTask,
  CrewTaskCategory,
  CrewTaskDepartment,
  Department,
  ProductionPhase,
  RoadmapCategory,
  UUID,
} from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

const TASK_DEPARTMENTS: CrewTaskDepartment[] = [
  'Directing',
  'Producing',
  'Writing',
  'Cinematography',
  'Sound',
  'Animation',
  'Stop-Motion',
];

const LEGACY_DEPARTMENTS: Department[] = [
  'Direction',
  'Camera & G&E',
  'Art & Fabrication',
  'Stop-Motion',
  '3D / VFX',
  'Wardrobe & HMU',
  'Production',
  'Post & Sound',
  'Podcast',
];

const DEPARTMENT_FILTERS: CrewTaskDepartment[] = Array.from(
  new Set([...TASK_DEPARTMENTS, ...LEGACY_DEPARTMENTS])
);

const TASK_CATEGORIES: ProductionPhase[] = [
  'Pre production',
  'Production',
  'Post production',
];

const LEGACY_CATEGORIES: RoadmapCategory[] = [
  'Social Media',
  'Props & Art',
  'Locations',
  'Shoot Day',
  'Camera & G&E',
  'Casting & Crew',
  'Post & VFX',
  'Admin',
  'Podcast',
];

const CATEGORY_FILTERS: CrewTaskCategory[] = [...TASK_CATEGORIES, ...LEGACY_CATEGORIES];

export const TodoModule: React.FC = () => {
  const { snapshot, activeProject, mutateSnapshot } = useWorkspace();

  const [filterDept, setFilterDept] = useState<CrewTaskDepartment | 'ALL'>('ALL');
  const [filterCategory, setFilterCategory] = useState<CrewTaskCategory | 'ALL'>('ALL');
  const [filterAssignee, setFilterAssignee] = useState<UUID | 'ALL'>('ALL');
  const [filterState, setFilterState] = useState<'all' | 'open' | 'done'>('all');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProductionPhase>('Pre production');
  const [department, setDepartment] = useState<CrewTaskDepartment>('Directing');
  const [assigneeId, setAssigneeId] = useState<UUID | ''>('');
  const [dueDate, setDueDate] = useState('2026-12-21');
  const [priority, setPriority] = useState<CrewTask['priority']>('medium');
  const [feedback, setFeedback] = useState<string | null>(null);

  const crew = snapshot?.crew ?? [];
  const allTasks = snapshot?.tasks ?? [];

  const filteredTasks = useMemo(() => {
    return allTasks
      .filter((t) => {
        if (filterDept !== 'ALL' && t.department !== filterDept) return false;
        if (filterCategory !== 'ALL' && (t.category ?? 'Admin') !== filterCategory) return false;
        if (filterAssignee !== 'ALL' && t.assigneeId !== filterAssignee) return false;
        if (filterState === 'open' && t.completed) return false;
        if (filterState === 'done' && !t.completed) return false;
        return true;
      })
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate));
  }, [allTasks, filterDept, filterCategory, filterAssignee, filterState]);

  if (!snapshot) return null;

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFeedback('Enter a task title first before clicking Add Task.');
      return;
    }
    const ts = nowIso();
    const fallbackProjectId = activeProject?.id ?? snapshot?.projects[0]?.id ?? 'default';

    mutateSnapshot((prev) => ({
      ...prev,
      tasks: [
        ...(prev.tasks ?? []),
        {
          id: newUuid(),
          projectId: fallbackProjectId,
          sceneId: null,
          category,
          title: trimmed,
          department,
          assigneeId: assigneeId || null,
          dueDate,
          priority,
          completed: false,
          updatedAt: ts,
        },
      ],
    }));

    // Ensure the new task is visible immediately even if filters were set differently
    if (filterCategory !== 'ALL' && filterCategory !== category) setFilterCategory('ALL');
    if (filterDept !== 'ALL' && filterDept !== department) setFilterDept('ALL');
    if (filterAssignee !== 'ALL' && filterAssignee !== (assigneeId || '')) setFilterAssignee('ALL');
    if (filterState === 'done') setFilterState('all');

    setTitle('');
    setFeedback(`Added task: "${trimmed}"`);
  }

  function updateTask(id: UUID, patch: Partial<CrewTask>) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      tasks: (prev.tasks ?? []).map((t) => (t.id === id ? { ...t, ...patch, updatedAt: ts } : t)),
    }));
  }

  function deleteTask(id: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      tasks: (prev.tasks ?? []).filter((t) => t.id !== id),
    }));
  }

  const openCount = allTasks.filter((t) => !t.completed).length;

  return (
    <div className="module-stack">
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Crew - To Do List ({openCount} Open / {allTasks.length} Total)</h2>
            <p className="muted-sm">
              Organize tasks by production phase and department, assign crew, set due dates, and track priority.
            </p>
          </div>
          <div className="inline-controls">
            <select className="select-sm" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value as CrewTaskCategory | 'ALL')}>
              <option value="ALL">All Categories</option>
              {CATEGORY_FILTERS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select className="select-sm" value={filterDept} onChange={(e) => setFilterDept(e.target.value as CrewTaskDepartment | 'ALL')}>
              <option value="ALL">All Departments</option>
              {DEPARTMENT_FILTERS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select className="select-sm" value={filterAssignee} onChange={(e) => setFilterAssignee(e.target.value)}>
              <option value="ALL">All Crew</option>
              {crew.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select className="select-sm" value={filterState} onChange={(e) => setFilterState(e.target.value as 'all' | 'open' | 'done')}>
              <option value="all">All States</option>
              <option value="open">Open Only</option>
              <option value="done">Completed Only</option>
            </select>
          </div>
        </div>

        <form className="add-line-bar" onSubmit={addTask}>
          <input
            style={{ flex: 2, minWidth: 200 }}
            aria-label="New Task"
            placeholder="New Task"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as ProductionPhase)}>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value as CrewTaskDepartment)}>
            {TASK_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Unassigned</option>
            {crew.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <select value={priority} onChange={(e) => setPriority(e.target.value as CrewTask['priority'])}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button type="submit" className="btn-accent">
            <Plus size={14} /> Add Task
          </button>
        </form>

        {feedback && <div className="banner-info">{feedback}</div>}

        <div className="table-scroll">
          <table className="crew-table">
            <thead>
              <tr>
                <th>Done</th>
                <th>Task</th>
                <th>Category</th>
                <th>Department</th>
                <th>Assignee</th>
                <th>Due Date</th>
                <th>Priority</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((task) => (
                <tr key={task.id} className={task.completed ? 'row-done' : ''}>
                  <td>
                    <button
                      type="button"
                      className="check-toggle"
                      aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                      onClick={() => updateTask(task.id, { completed: !task.completed })}
                    >
                      {task.completed ? (
                        <CheckCircle2 size={18} style={{ color: '#38e8c6' }} />
                      ) : (
                        <Circle size={18} style={{ color: '#94a3b8' }} />
                      )}
                    </button>
                  </td>
                  <td>
                    <span className={task.completed ? 'task-title-done' : ''}>{task.title}</span>
                  </td>
                  <td><span className="mono-badge">{task.category ?? 'Admin'}</span></td>
                  <td><span className="mono-badge">{task.department}</span></td>
                  <td>
                    <select
                      className="select-xs"
                      value={task.assigneeId ?? ''}
                      onChange={(e) => updateTask(task.id, { assigneeId: e.target.value || null })}
                    >
                      <option value="">Unassigned</option>
                      {crew.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="date"
                      className="cell-input mono-sm"
                      value={task.dueDate}
                      onChange={(e) => updateTask(task.id, { dueDate: e.target.value })}
                    />
                  </td>
                  <td>
                    <span className={`prio-pill prio-${task.priority}`}>{task.priority}</span>
                  </td>
                  <td>
                    <button type="button" className="icon-btn" onClick={() => deleteTask(task.id)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredTasks.length === 0 && (
                <tr>
                  <td colSpan={8} className="muted-sm" style={{ textAlign: 'center', padding: 24 }}>
                    No tasks match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
