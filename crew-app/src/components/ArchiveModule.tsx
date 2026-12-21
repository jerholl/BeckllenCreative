import React from 'react';
import { ArchiveRestore, Clapperboard, FileText, Layers, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export const ArchiveModule: React.FC = () => {
  const { snapshot, restoreProject, restoreRoadmapMonth } = useWorkspace();
  if (!snapshot) return null;

  const archivedProjects = snapshot.projects
    .filter((project) => project.archivedAt)
    .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? ''));
  const archivedMonths = snapshot.roadmapItems
    .filter((item) => item.archivedAt && !snapshot.projects.find((project) => project.id === item.projectId)?.archivedAt)
    .reduce<Array<{ projectId: string; month: string; archivedAt: string }>>((months, item) => {
      const current = months.find((entry) => entry.projectId === item.projectId && entry.month === item.month);
      if (!current) {
        months.push({ projectId: item.projectId, month: item.month, archivedAt: item.archivedAt! });
      } else if (item.archivedAt! > current.archivedAt) {
        current.archivedAt = item.archivedAt!;
      }
      return months;
    }, [])
    .sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));

  return (
    <div className="module-stack">
      <div className="sheet-banner-card">
        <div className="sheet-banner-top">
          <div>
            <h2>Archive</h2>
            <p className="muted-sm">
              Archived roadmaps and films are read-only. Restore an item to make it editable again.
            </p>
          </div>
          <ArchiveRestore size={22} />
        </div>
      </div>

      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3>Archived Roadmap Months</h3>
            <p className="muted-sm">Restore a month to return its cards to the active status board.</p>
          </div>
          <span className="mono-badge">{archivedMonths.length}</span>
        </div>
        {archivedMonths.length === 0 ? (
          <p className="muted-sm">No archived roadmap months.</p>
        ) : (
          <div className="template-grid-cards">
            {archivedMonths.map(({ projectId, month, archivedAt }) => {
              const project = snapshot.projects.find((entry) => entry.id === projectId);
              const items = snapshot.roadmapItems.filter(
                (item) => item.projectId === projectId && item.month === month && item.archivedAt
              );
              return (
                <article className="template-card" key={`${projectId}-${month}`}>
                  <div className="panel-header-row">
                    <div>
                      <span className="mono-sm">{project?.code ?? 'Project'} · {project?.title ?? 'Unknown film'}</span>
                      <h4>{month}</h4>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={() => restoreRoadmapMonth(projectId, month)}
                    >
                      <RotateCcw size={14} /> Restore
                    </button>
                  </div>
                  <p className="muted-sm">Archived {new Date(archivedAt).toLocaleDateString()} · {items.length} cards</p>
                  <div className="template-items-list">
                    {items.map((item) => (
                      <div className="template-item-row" key={item.id}>
                        <div>
                          <span className="mono-sm">{item.production} · {item.track} · {item.status}</span>
                          <div>{item.title}</div>
                          {item.notes && <p className="muted-sm">{item.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3>Archived Films</h3>
            <p className="muted-sm">
              Film archives include their scripts, scenes, breakdowns, storyboards, schedules, and budgets.
            </p>
          </div>
          <span className="mono-badge">{archivedProjects.length}</span>
        </div>
        {archivedProjects.length === 0 ? (
          <p className="muted-sm">No archived films.</p>
        ) : (
          <div className="template-grid-cards">
            {archivedProjects.map((project) => {
              const revisions = snapshot.revisions.filter((item) => item.projectId === project.id).length;
              const scenes = snapshot.scenes.filter((item) => item.projectId === project.id).length;
              const breakdowns = snapshot.breakdowns.filter((item) => item.projectId === project.id).length;
              const storyboards = snapshot.storyboards.filter((item) => item.projectId === project.id).length;
              const roadmapCards = snapshot.roadmapItems.filter((item) => item.projectId === project.id).length;
              const budgetLines = snapshot.budgetLines.filter((item) => item.projectId === project.id).length;
              const tasks = snapshot.tasks.filter((item) => item.projectId === project.id).length;
              const projectRevisions = snapshot.revisions.filter((item) => item.projectId === project.id);
              const projectScenes = snapshot.scenes.filter((item) => item.projectId === project.id);
              const projectBreakdowns = snapshot.breakdowns.filter((item) => item.projectId === project.id);
              const projectStoryboards = snapshot.storyboards.filter((item) => item.projectId === project.id);
              const projectRoadmapItems = snapshot.roadmapItems.filter((item) => item.projectId === project.id);
              const projectTasks = snapshot.tasks.filter((item) => item.projectId === project.id);
              const projectBudgetLines = snapshot.budgetLines.filter((item) => item.projectId === project.id);
              const savedPoses = snapshot.savedPoses.filter((item) => item.projectId === project.id).length;
              const timeSprints = (snapshot.timeSprints ?? []).filter((item) => item.projectId === project.id).length;
              const activeSprints = (snapshot.activeSprints ?? (snapshot.activeSprint ? [snapshot.activeSprint] : []))
                .filter((item) => item.projectId === project.id);
              return (
                <article className="template-card" key={project.id}>
                  <div className="panel-header-row">
                    <div>
                      <span className="mono-sm">{project.code}</span>
                      <h4>{project.title}</h4>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={() => restoreProject(project.id)}
                    >
                      <RotateCcw size={14} /> Restore Film
                    </button>
                  </div>
                  <p className="muted-sm">
                    Archived {new Date(project.archivedAt!).toLocaleDateString()} · Read-only archive
                  </p>
                  <div className="inline-controls">
                    <span className="mono-badge"><FileText size={12} /> {revisions} scripts</span>
                    <span className="mono-badge"><Layers size={12} /> {scenes} scenes · {breakdowns} breakdowns</span>
                    <span className="mono-badge"><Clapperboard size={12} /> {storyboards} storyboard frames</span>
                    <span className="mono-badge">
                      {roadmapCards} roadmap cards · {tasks} to-dos · {budgetLines} budget lines · {savedPoses} poses · {timeSprints + activeSprints.length} sprints
                    </span>
                  </div>
                  <details style={{ marginTop: 14 }}>
                    <summary>View archived contents (read-only)</summary>
                    <div className="template-items-list">
                      <div className="template-item-row">
                        <div>
                          <strong>Script revisions</strong>
                          {projectRevisions.length === 0 ? <p className="muted-sm">None</p> : projectRevisions.map((revision) => (
                            <p className="muted-sm" key={revision.id}>
                              v{revision.versionNumber} · {revision.fileName} · {revision.notes}
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>Scenes</strong>
                          {projectScenes.length === 0 ? <p className="muted-sm">None</p> : projectScenes.map((scene) => (
                            <p className="muted-sm" key={scene.id}>
                              Scene {scene.sceneNumber} · {scene.heading}
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>Script breakdown</strong>
                          {projectBreakdowns.length === 0 ? <p className="muted-sm">None</p> : projectBreakdowns.map((item) => (
                            <p className="muted-sm" key={item.id}>
                              {item.category} · {item.label} · Qty {item.quantity} · {item.notes}
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>Storyboards</strong>
                          {projectStoryboards.length === 0 ? <p className="muted-sm">None</p> : projectStoryboards.map((frame) => (
                            <div className="muted-sm" key={frame.id}>
                              Frame {frame.frameNumber} · {frame.camera} · {frame.notes}
                              {frame.drawingDataUrl && (
                                <img
                                  src={frame.drawingDataUrl}
                                  alt={`Archived storyboard frame ${frame.frameNumber}`}
                                  style={{ display: 'block', maxWidth: 320, width: '100%', marginTop: 6, borderRadius: 6 }}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>Roadmap cards</strong>
                          {projectRoadmapItems.length === 0 ? <p className="muted-sm">None</p> : projectRoadmapItems.map((item) => (
                            <p className="muted-sm" key={item.id}>
                              {item.month} · {item.production} · {item.track} · {item.title}
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>To-dos</strong>
                          {projectTasks.length === 0 ? <p className="muted-sm">None</p> : projectTasks.map((task) => (
                            <p className="muted-sm" key={task.id}>{task.title}</p>
                          ))}
                        </div>
                      </div>
                      <div className="template-item-row">
                        <div>
                          <strong>Budget lines</strong>
                          {projectBudgetLines.length === 0 ? <p className="muted-sm">None</p> : projectBudgetLines.map((line) => (
                            <p className="muted-sm" key={line.id}>{line.code} · {line.description}</p>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
