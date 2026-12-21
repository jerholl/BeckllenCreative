import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedWorkspace } from '../data/seedProject';
import { localSyncAdapter, syncAdapter, SyncStatus } from '../services/syncAdapter';
import {
  BreakdownItem,
  BudgetLineItem,
  CrewMember,
  CrewTask,
  Project,
  RoadmapItem,
  SavedPose,
  Scene,
  SceneLock,
  ScriptRevision,
  StoryboardFrame,
  UUID,
  WorkspaceSnapshot,
} from '../types/domain';
import { newUuid, nowIso } from '../utils/id';

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot | null;
  syncStatus: SyncStatus;
  activeProject: Project | null;
  activeProjects: Project[];
  activeCrew: CrewMember | null;
  projectScenes: Scene[];
  projectRoadmapItems: RoadmapItem[];
  projectRevisions: ScriptRevision[];
  projectBreakdowns: BreakdownItem[];
  projectTasks: CrewTask[];
  projectStoryboards: StoryboardFrame[];
  projectPoses: SavedPose[];
  projectBudgetAccounts: WorkspaceSnapshot['budgetAccounts'];
  projectBudgetLines: BudgetLineItem[];
  setActiveCrew: (crewId: UUID) => void;
  setActiveProject: (projectId: UUID) => void;
  createProject: (input: Pick<Project, 'title' | 'code' | 'medium' | 'fps' | 'aspectRatio'>) => void;
  deleteProject: (projectId: UUID) => void;
  archiveProject: (projectId: UUID) => void;
  restoreProject: (projectId: UUID) => void;
  archiveRoadmapMonth: (projectId: UUID, month: string) => void;
  restoreRoadmapMonth: (projectId: UUID, month: string) => void;
  mutateSnapshot: (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => void;
  claimSceneLock: (sceneId: UUID) => { ok: boolean; lock?: SceneLock };
  releaseSceneLock: (sceneId: UUID) => void;
  isSceneLockedByOther: (sceneId: UUID) => SceneLock | null;
  resetDemoData: () => Promise<void>;
  importWorkspaceBackup: (jsonText: string) => void;
  setSyncStatusPartial: (status: Partial<SyncStatus>) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const snapshotRef = useRef<WorkspaceSnapshot | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    mode: syncAdapter.mode,
    connected: true,
    lastSyncedAt: null,
    pendingWrites: 0,
  });

  useEffect(() => {
    let mounted = true;
    const unsubStatus = localSyncAdapter.onStatusChange((partial) => {
      if (mounted) {
        setSyncStatus((s) => ({ ...s, ...partial }));
      }
    });
    const unsubscribe = syncAdapter.subscribe((incoming) => {
      snapshotRef.current = incoming;
      setSnapshot(incoming);
      setSyncStatus((s) => ({ ...s, lastSyncedAt: incoming.updatedAt }));
    });
    syncAdapter.load(createSeedWorkspace).then((loaded) => {
      if (!mounted) return;
      snapshotRef.current = loaded;
      setSnapshot(loaded);
      setSyncStatus((s) => ({ ...s, lastSyncedAt: loaded.updatedAt }));
    });
    return () => {
      mounted = false;
      unsubscribe();
      unsubStatus();
    };
  }, []);

  // Write synchronously to localStorage/BroadcastChannel on every mutation so reloads never lose edits
  const mutateSnapshot = useCallback(
    (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
      const current = snapshotRef.current;
      if (!current) return;
      const stamped: WorkspaceSnapshot = {
        ...updater(current),
        isSeedDefault: false,
        updatedAt: nowIso(),
      };
      snapshotRef.current = stamped;
      setSnapshot(stamped);
      void syncAdapter.save(stamped);
      setSyncStatus((s) => ({
        ...s,
        pendingWrites: 0,
        lastSyncedAt: stamped.updatedAt,
      }));
    },
    []
  );

  const setActiveCrew = useCallback(
    (crewId: UUID) => {
      mutateSnapshot((prev) => ({ ...prev, activeCrewId: crewId }));
    },
    [mutateSnapshot]
  );

  const setActiveProject = useCallback(
    (projectId: UUID) => {
      mutateSnapshot((prev) =>
        prev.projects.some((project) => project.id === projectId && !project.archivedAt)
          ? { ...prev, activeProjectId: projectId }
          : prev
      );
    },
    [mutateSnapshot]
  );

  const createProject = useCallback(
    (input: Pick<Project, 'title' | 'code' | 'medium' | 'fps' | 'aspectRatio'>) => {
      const ts = nowIso();
      const pid = newUuid();
      const acc1 = newUuid();
      const acc2 = newUuid();
      const acc3 = newUuid();
      const acc4 = newUuid();
      mutateSnapshot((prev) => ({
        ...prev,
        activeProjectId: pid,
        projects: [
          ...prev.projects,
          {
            id: pid,
            title: input.title,
            code: input.code,
            medium: input.medium,
            fps: input.fps,
            aspectRatio: input.aspectRatio,
            monthLabel: 'December 2026',
            createdAt: ts,
            updatedAt: ts,
          },
        ],
        budgetAccounts: [
          ...prev.budgetAccounts,
          { id: acc1, projectId: pid, code: '1000', name: '1000 • Above-the-Line', group: 'Above-the-Line', updatedAt: ts },
          { id: acc2, projectId: pid, code: '2000', name: '2000 • Production', group: 'Production', updatedAt: ts },
          { id: acc3, projectId: pid, code: '3000', name: '3000 • Post-Production', group: 'Post-Production', updatedAt: ts },
          { id: acc4, projectId: pid, code: '4000', name: '4000 • Contingency', group: 'Contingency', updatedAt: ts },
        ],
      }));
    },
    [mutateSnapshot]
  );

  const deleteProject = useCallback(
    (projectId: UUID) => {
      mutateSnapshot((prev) => {
        const activeProjects = prev.projects.filter((project) => !project.archivedAt);
        if (activeProjects.length <= 1 || !activeProjects.some((project) => project.id === projectId)) return prev;
        const remainingProjects = prev.projects.filter((p) => p.id !== projectId);
        const nextActiveId =
          prev.activeProjectId === projectId
            ? remainingProjects.find((project) => !project.archivedAt)?.id ?? prev.activeProjectId
            : prev.activeProjectId;

        return {
          ...prev,
          activeProjectId: nextActiveId,
          projects: remainingProjects,
          revisions: prev.revisions.filter((r) => r.projectId !== projectId),
          scenes: prev.scenes.filter((s) => s.projectId !== projectId),
          roadmapItems: prev.roadmapItems.filter((r) => r.projectId !== projectId),
          breakdowns: prev.breakdowns.filter((b) => b.projectId !== projectId),
          tasks: prev.tasks.filter((t) => t.projectId !== projectId),
          storyboards: prev.storyboards.filter((f) => f.projectId !== projectId),
          savedPoses: prev.savedPoses.filter((p) => p.projectId !== projectId),
          budgetAccounts: prev.budgetAccounts.filter((a) => a.projectId !== projectId),
          budgetLines: prev.budgetLines.filter((l) => l.projectId !== projectId),
          activeSprints: (prev.activeSprints ?? []).map((s) =>
            s.projectId === projectId ? { ...s, projectId: null } : s
          ),
          timeSprints: (prev.timeSprints ?? []).map((s) =>
            s.projectId === projectId ? { ...s, projectId: null } : s
          ),
        };
      });
    },
    [mutateSnapshot]
  );

  const archiveProject = useCallback(
    (projectId: UUID) => {
      const ts = nowIso();
      mutateSnapshot((prev) => {
        const activeProjects = prev.projects.filter((project) => !project.archivedAt);
        if (activeProjects.length <= 1 || !activeProjects.some((project) => project.id === projectId)) return prev;
        const nextActiveProject = activeProjects.find((project) => project.id !== projectId);
        return {
          ...prev,
          activeProjectId:
            prev.activeProjectId === projectId && nextActiveProject
              ? nextActiveProject.id
              : prev.activeProjectId,
          projects: prev.projects.map((project) =>
            project.id === projectId ? { ...project, archivedAt: ts, updatedAt: ts } : project
          ),
        };
      });
    },
    [mutateSnapshot]
  );

  const restoreProject = useCallback(
    (projectId: UUID) => {
      const ts = nowIso();
      mutateSnapshot((prev) => ({
        ...prev,
        activeProjectId: projectId,
        projects: prev.projects.map((project) =>
          project.id === projectId ? { ...project, archivedAt: undefined, updatedAt: ts } : project
        ),
      }));
    },
    [mutateSnapshot]
  );

  const archiveRoadmapMonth = useCallback(
    (projectId: UUID, month: string) => {
      const ts = nowIso();
      mutateSnapshot((prev) => {
        const roadmapItems = prev.roadmapItems.map((item) =>
          item.projectId === projectId && item.month === month && !item.archivedAt
            ? { ...item, archivedAt: ts, updatedAt: ts }
            : item
        );
        const monthStillActive = roadmapItems.some((item) => item.month === month && !item.archivedAt);
        return {
          ...prev,
          months: monthStillActive ? prev.months : prev.months.filter((entry) => entry !== month),
          roadmapItems,
        };
      });
    },
    [mutateSnapshot]
  );

  const restoreRoadmapMonth = useCallback(
    (projectId: UUID, month: string) => {
      const ts = nowIso();
      mutateSnapshot((prev) => ({
        ...prev,
        months: prev.months.includes(month) ? prev.months : [...prev.months, month],
        roadmapItems: prev.roadmapItems.map((item) =>
          item.projectId === projectId && item.month === month && item.archivedAt
            ? { ...item, archivedAt: undefined, updatedAt: ts }
            : item
        ),
      }));
    },
    [mutateSnapshot]
  );

  const isSceneLockedByOther = useCallback(
    (sceneId: UUID): SceneLock | null => {
      if (!snapshot) return null;
      const lock = snapshot.locks[sceneId];
      if (!lock) return null;
      if (new Date(lock.expiresAt).getTime() < Date.now()) return null;
      if (lock.lockedByCrewId === snapshot.activeCrewId) return null;
      return lock;
    },
    [snapshot]
  );

  const claimSceneLock = useCallback(
    (sceneId: UUID): { ok: boolean; lock?: SceneLock } => {
      const current = snapshotRef.current;
      if (!current) return { ok: false };
      const existing = current.locks[sceneId];
      const now = Date.now();
      if (
        existing &&
        new Date(existing.expiresAt).getTime() > now &&
        existing.lockedByCrewId !== current.activeCrewId
      ) {
        return { ok: false, lock: existing };
      }
      const me = current.crew.find((c) => c.id === current.activeCrewId) ?? current.crew[0];
      const nextLock: SceneLock = {
        sceneId,
        lockedByCrewId: me.id,
        lockedByName: me.name,
        lockedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + 30 * 60 * 1000).toISOString(),
      };
      mutateSnapshot((prev) => ({
        ...prev,
        locks: { ...prev.locks, [sceneId]: nextLock },
      }));
      return { ok: true, lock: nextLock };
    },
    [mutateSnapshot]
  );

  const releaseSceneLock = useCallback(
    (sceneId: UUID) => {
      mutateSnapshot((prev) => {
        const nextLocks = { ...prev.locks };
        delete nextLocks[sceneId];
        return { ...prev, locks: nextLocks };
      });
    },
    [mutateSnapshot]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = await syncAdapter.reset(createSeedWorkspace);
    snapshotRef.current = fresh;
    setSnapshot(fresh);
  }, []);

  const importWorkspaceBackup = useCallback((jsonText: string) => {
    const imported = localSyncAdapter.importSnapshot(jsonText);
    snapshotRef.current = imported;
    setSnapshot(imported);
    setSyncStatus((s) => ({ ...s, lastSyncedAt: imported.updatedAt }));
  }, []);

  const setSyncStatusPartial = useCallback((partial: Partial<SyncStatus>) => {
    setSyncStatus((s) => ({ ...s, ...partial }));
  }, []);

  const value = useMemo<WorkspaceContextValue>(() => {
    const activeProjects = (snapshot?.projects ?? []).filter((project) => !project.archivedAt);
    const activeProject =
      activeProjects.find((p) => p.id === snapshot?.activeProjectId) ?? activeProjects[0] ?? null;
    const activeCrew =
      snapshot?.crew.find((c) => c.id === snapshot.activeCrewId) ?? snapshot?.crew[0] ?? null;
    const pid = activeProject?.id;

    return {
      snapshot,
      syncStatus,
      activeProject,
      activeProjects,
      activeCrew,
      projectScenes: (snapshot?.scenes ?? []).filter((s) => s.projectId === pid),
      projectRoadmapItems: (snapshot?.roadmapItems ?? []).filter((r) => r.projectId === pid && !r.archivedAt),
      projectRevisions: (snapshot?.revisions ?? [])
        .filter((r) => r.projectId === pid)
        .sort((a, b) => b.versionNumber - a.versionNumber),
      projectBreakdowns: (snapshot?.breakdowns ?? []).filter((b) => b.projectId === pid),
      projectTasks: (snapshot?.tasks ?? []).filter((t) => t.projectId === pid),
      projectStoryboards: (snapshot?.storyboards ?? []).filter((f) => f.projectId === pid),
      projectPoses: (snapshot?.savedPoses ?? []).filter((p) => p.projectId === pid),
      projectBudgetAccounts: (snapshot?.budgetAccounts ?? []).filter((a) => a.projectId === pid),
      projectBudgetLines: (snapshot?.budgetLines ?? []).filter((l) => l.projectId === pid),
      setActiveCrew,
      setActiveProject,
      createProject,
      deleteProject,
      archiveProject,
      restoreProject,
      archiveRoadmapMonth,
      restoreRoadmapMonth,
      mutateSnapshot,
      claimSceneLock,
      releaseSceneLock,
      isSceneLockedByOther,
      resetDemoData,
      importWorkspaceBackup,
      setSyncStatusPartial,
    };
  }, [
    snapshot,
    syncStatus,
    setActiveCrew,
    setActiveProject,
    createProject,
    deleteProject,
    archiveProject,
    restoreProject,
    archiveRoadmapMonth,
    restoreRoadmapMonth,
    mutateSnapshot,
    claimSceneLock,
    releaseSceneLock,
    isSceneLockedByOther,
    resetDemoData,
    importWorkspaceBackup,
    setSyncStatusPartial,
  ]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
