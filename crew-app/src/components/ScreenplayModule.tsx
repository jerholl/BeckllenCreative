import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  GitMerge,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { mediaStorage } from '../services/mediaStorage';
import { Scene, ScriptRevision, UUID } from '../types/domain';
import { hashText, newUuid, nowIso } from '../utils/id';
import {
  parsePdfScreenplay,
  reconcileScenesWithRevision,
  renderPdfPageToCanvas,
} from '../utils/screenplayParser';

export const ScreenplayModule: React.FC = () => {
  const {
    activeProject,
    activeCrew,
    projectRevisions,
    projectScenes,
    mutateSnapshot,
    isSceneLockedByOther,
  } = useWorkspace();

  const [selectedRevisionId, setSelectedRevisionId] = useState<UUID | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<UUID | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [zoom, setZoom] = useState(1.05);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [editingHeading, setEditingHeading] = useState('');
  const [editingNumber, setEditingNumber] = useState('');
  const [editingBody, setEditingBody] = useState('');

  const activeRevision =
    projectRevisions.find((r) => r.id === selectedRevisionId) ?? projectRevisions[0] ?? null;

  const activeScene =
    projectScenes.find((s) => s.id === selectedSceneId) ?? projectScenes[0] ?? null;

  useEffect(() => {
    if (activeScene) {
      setEditingHeading(activeScene.heading);
      setEditingNumber(activeScene.sceneNumber);
      setEditingBody(activeScene.bodyText);
      if (activeScene.pageNumber) setPageNumber(activeScene.pageNumber);
    }
  }, [activeScene?.id]);

  useEffect(() => {
    let cancelled = false;
    async function loadPdfBlob() {
      if (!activeRevision?.mediaKey) {
        setPdfBuffer(null);
        setNumPages(activeRevision?.pageCount ?? 1);
        return;
      }
      const record = await mediaStorage.get(activeRevision.mediaKey);
      if (!record || cancelled) return;
      const buf = await record.blob.arrayBuffer();
      if (!cancelled) {
        setPdfBuffer(buf);
        setPageNumber(1);
      }
    }
    loadPdfBlob();
    return () => {
      cancelled = true;
    };
  }, [activeRevision?.id, activeRevision?.mediaKey]);

  useEffect(() => {
    if (!pdfBuffer || !pdfCanvasRef.current) return;
    renderPdfPageToCanvas(pdfBuffer, pageNumber, pdfCanvasRef.current, zoom)
      .then((total) => setNumPages(total))
      .catch((err) => console.error('PDF render error:', err));
  }, [pdfBuffer, pageNumber, zoom]);

  if (!activeProject || !activeCrew) return null;

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeProject || !activeCrew) return;

    setUploading(true);
    setStatusMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parsePdfScreenplay(buffer);
      const nextVersion =
        projectRevisions.length > 0
          ? Math.max(...projectRevisions.map((r) => r.versionNumber)) + 1
          : 1;
      const revId = newUuid();
      const mediaKey = `pdf-${revId}`;
      const ts = nowIso();

      await mediaStorage.put({
        key: mediaKey,
        mimeType: file.type || 'application/pdf',
        fileName: file.name,
        blob: file,
        updatedAt: ts,
      });

      const reconciled = reconcileScenesWithRevision(
        projectScenes,
        parsed.scenes,
        activeProject.id,
        revId
      );

      const label = `v${nextVersion} — ${file.name.replace(/\.pdf$/i, '')}`;
      mutateSnapshot((prev) => ({
        ...prev,
        revisions: [
          ...prev.revisions,
          {
            id: revId,
            projectId: activeProject.id,
            versionNumber: nextVersion,
            label,
            fileName: file.name,
            mediaKey,
            pageCount: parsed.pageCount,
            notes: revisionNote.trim() || `Imported ${parsed.scenes.length} detected scenes from Fade In PDF.`,
            uploadedBy: activeCrew.id,
            uploadedAt: ts,
            updatedAt: ts,
          },
        ],
        scenes: [
          ...prev.scenes.filter((s) => s.projectId !== activeProject.id),
          ...reconciled,
        ],
      }));

      setSelectedRevisionId(revId);
      setRevisionNote('');
      setStatusMsg(
        `Uploaded v${nextVersion} (${parsed.pageCount} pages, ${reconciled.length} scenes matched/flagged).`
      );
    } catch (err) {
      console.error(err);
      setStatusMsg('Could not parse PDF. Verify it is a valid Fade In or text-based screenplay PDF.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteRevision(rev: ScriptRevision) {
    if (rev.mediaKey) {
      await mediaStorage.delete(rev.mediaKey).catch(() => undefined);
    }
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      revisions: prev.revisions.filter((r) => r.id !== rev.id),
      scenes: prev.scenes.map((s) =>
        s.revisionId === rev.id ? { ...s, revisionId: null, updatedAt: ts } : s
      ),
    }));
    if (selectedRevisionId === rev.id) {
      setSelectedRevisionId(null);
    }
    setPdfBuffer(null);
    setNumPages(1);
    setPageNumber(1);
    setStatusMsg(`Deleted PDF "${rev.fileName}".`);
  }

  function handleSaveSceneOverrides() {
    if (!activeScene) return;
    if (isSceneLockedByOther(activeScene.id)) return;
    const ts = nowIso();
    const newHash = hashText(`${editingHeading}\n${editingBody}`);
    mutateSnapshot((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.id === activeScene.id
          ? {
              ...s,
              sceneNumber: editingNumber.trim() || s.sceneNumber,
              heading: editingHeading.trim().toUpperCase() || s.heading,
              bodyText: editingBody,
              textHash: newHash,
              diffStatus: newHash !== s.textHash ? 'modified' : s.diffStatus,
              updatedAt: ts,
            }
          : s
      ),
    }));
    setStatusMsg(`Saved manual overrides for Scene ${editingNumber}.`);
  }

  function handleSplitScene(scene: Scene) {
    if (isSceneLockedByOther(scene.id)) return;
    const lines = scene.bodyText.split('\n');
    const mid = Math.max(1, Math.floor(lines.length / 2));
    const firstPart = lines.slice(0, mid).join('\n').trim() || scene.bodyText;
    const secondPart = lines.slice(mid).join('\n').trim() || 'Continued beat...';
    const ts = nowIso();
    const newSceneId = newUuid();

    const newScene: Scene = {
      ...scene,
      id: newSceneId,
      sceneNumber: `${scene.sceneNumber}A`,
      heading: `${scene.heading} (CONT'D)`,
      bodyText: secondPart,
      textHash: hashText(secondPart),
      diffStatus: 'new',
      scheduleOrder: scene.scheduleOrder + 1,
      updatedAt: ts,
    };

    mutateSnapshot((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === scene.id);
      const updated = prev.scenes.map((s) =>
        s.id === scene.id
          ? { ...s, bodyText: firstPart, textHash: hashText(firstPart), diffStatus: 'modified' as const, updatedAt: ts }
          : s
      );
      updated.splice(idx + 1, 0, newScene);
      return { ...prev, scenes: updated };
    });
    setSelectedSceneId(newSceneId);
    setStatusMsg(`Split Scene ${scene.sceneNumber} into ${scene.sceneNumber} and ${scene.sceneNumber}A.`);
  }

  function handleMergeWithNext(scene: Scene) {
    const idx = projectScenes.findIndex((s) => s.id === scene.id);
    if (idx === -1 || idx >= projectScenes.length - 1) return;
    const nextScene = projectScenes[idx + 1];
    if (isSceneLockedByOther(scene.id) || isSceneLockedByOther(nextScene.id)) return;

    const mergedBody = `${scene.bodyText}\n\n[${nextScene.heading}]\n${nextScene.bodyText}`;
    const ts = nowIso();

    mutateSnapshot((prev) => ({
      ...prev,
      scenes: prev.scenes
        .filter((s) => s.id !== nextScene.id)
        .map((s) =>
          s.id === scene.id
            ? {
                ...s,
                bodyText: mergedBody,
                textHash: hashText(mergedBody),
                diffStatus: 'modified',
                updatedAt: ts,
              }
            : s
        ),
      // Keep linked breakdowns, tasks, and storyboards attached to surviving scene
      breakdowns: prev.breakdowns.map((b) => (b.sceneId === nextScene.id ? { ...b, sceneId: scene.id, updatedAt: ts } : b)),
      tasks: prev.tasks.map((t) => (t.sceneId === nextScene.id ? { ...t, sceneId: scene.id, updatedAt: ts } : t)),
      storyboards: prev.storyboards.map((f) =>
        f.sceneId === nextScene.id ? { ...f, sceneId: scene.id, updatedAt: ts } : f
      ),
    }));
    setStatusMsg(`Merged Scene ${nextScene.sceneNumber} into Scene ${scene.sceneNumber} (breakdowns preserved).`);
  }

  function handleAddManualScene() {
    if (!activeProject) return;
    const ts = nowIso();
    const id = newUuid();
    const num = String(projectScenes.length + 1);
    const body = 'Describe action, blocking, dialogue, and camera/lighting beats here...';
    const scene: Scene = {
      id,
      projectId: activeProject.id,
      sceneNumber: num,
      heading: `INT. LOCATION OR STAGE ${num} - DAY`,
      intExt: 'INT.',
      location: `LOCATION OR STAGE ${num}`,
      timeOfDay: 'DAY',
      bodyText: body,
      textHash: hashText(body),
      diffStatus: 'new',
      pageNumber: numPages,
      revisionId: activeRevision?.id ?? null,
      scheduleLane: 'week-1',
      scheduleOrder: projectScenes.length,
      scheduledDate: '2026-12-20',
      status: 'not-started',
      assignedCrewIds: [],
      assignedRole: 'Unassigned',
      estimatedShootHours: 8,
      updatedAt: ts,
    };
    mutateSnapshot((prev) => ({ ...prev, scenes: [...prev.scenes, scene] }));
    setSelectedSceneId(id);
  }

  return (
    <div className="module-stack">
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Fade In Screenplay Revisions</h2>
            <p className="muted-sm">
              Upload versioned PDF drafts. Scene headings (`INT.` / `EXT.` / `EST.`) auto-detect and preserve breakdown &amp; board links across revisions.
            </p>
          </div>
          <div className="inline-controls">
            <input
              type="text"
              className="input-sm"
              placeholder="Revision notes (e.g. Blue pages, tightened Act 2)"
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
            />
            <label className="btn-accent upload-label">
              <Upload size={15} />
              {uploading ? 'Parsing PDF…' : 'Upload PDF Revision'}
              <input type="file" accept="application/pdf,.pdf" onChange={handlePdfUpload} disabled={uploading} hidden />
            </label>
          </div>
        </div>

        {statusMsg && <div className="banner-info">{statusMsg}</div>}

        <div className="revision-strip">
          {projectRevisions.length === 0 ? (
            <span className="mono-dim">No screenplay PDFs uploaded yet for this project.</span>
          ) : (
            projectRevisions.map((rev) => (
              <div key={rev.id} className="inline-controls" style={{ gap: 4 }}>
                <button
                  type="button"
                  className={`revision-pill ${activeRevision?.id === rev.id ? 'active' : ''}`}
                  onClick={() => setSelectedRevisionId(rev.id)}
                >
                  <FileText size={14} />
                  <span>{rev.label}</span>
                  <small>{rev.pageCount}p</small>
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`Delete ${rev.fileName}`}
                  title={`Delete ${rev.fileName}`}
                  onClick={() => void handleDeleteRevision(rev)}
                >
                  <X size={13} />
                </button>
              </div>
            ))
          )}
        </div>
        {activeRevision && (
          <div className="revision-meta-line" style={{ alignItems: 'center' }}>
            <span>File: <code>{activeRevision.fileName}</code></span>
            <span>Notes: {activeRevision.notes}</span>
            <button
              type="button"
              className="btn-ghost-sm"
              style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
              onClick={() => void handleDeleteRevision(activeRevision)}
            >
              <Trash2 size={13} /> Delete PDF
            </button>
          </div>
        )}
      </div>

      <div className="screenplay-split">
        {/* Left: Scene Outline + Split/Merge/Rename */}
        <div className="panel-card">
          <div className="panel-header-row">
            <h3>Detected Scenes ({projectScenes.length})</h3>
            <button type="button" className="btn-ghost-sm" onClick={handleAddManualScene}>
              <Plus size={14} /> Add Scene
            </button>
          </div>

          <div className="scene-list">
            {projectScenes.map((scene, idx) => {
              const lock = isSceneLockedByOther(scene.id);
              const isSelected = activeScene?.id === scene.id;
              return (
                <div
                  key={scene.id}
                  className={`scene-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedSceneId(scene.id)}
                >
                  <div className="scene-row-top">
                    <span className="mono-badge">SC {scene.sceneNumber}</span>
                    <span className={`diff-badge diff-${scene.diffStatus}`}>{scene.diffStatus}</span>
                    {lock && (
                      <span className="lock-pill" title={`Locked by ${lock.lockedByName}`}>
                        <Lock size={11} /> {lock.lockedByName}
                      </span>
                    )}
                  </div>
                  <div className="scene-row-heading">{scene.heading}</div>
                  <div className="scene-row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Split Scene"
                      disabled={Boolean(lock)}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSplitScene(scene);
                      }}
                    >
                      <Scissors size={13} /> Split
                    </button>
                    {idx < projectScenes.length - 1 && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Merge with Next Scene"
                        disabled={Boolean(lock)}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMergeWithNext(scene);
                        }}
                      >
                        <GitMerge size={13} /> Merge Next
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: PDF.js Reader + Scene Heading/Text Override Editor */}
        <div className="panel-card">
          {activeScene && (
            <div className="scene-editor-box">
              <div className="panel-header-row">
                <h3>Scene Override &amp; Reader</h3>
                {isSceneLockedByOther(activeScene.id) && (
                  <span className="lock-warning">
                    <AlertTriangle size={14} /> Locked by {isSceneLockedByOther(activeScene.id)?.lockedByName}
                  </span>
                )}
              </div>
              <div className="form-inline-grid">
                <label>
                  <span>Scene #</span>
                  <input
                    value={editingNumber}
                    disabled={Boolean(isSceneLockedByOther(activeScene.id))}
                    onChange={(e) => setEditingNumber(e.target.value)}
                  />
                </label>
                <label style={{ gridColumn: 'span 3' }}>
                  <span>Scene Heading (INT./EXT./EST.)</span>
                  <input
                    value={editingHeading}
                    disabled={Boolean(isSceneLockedByOther(activeScene.id))}
                    onChange={(e) => setEditingHeading(e.target.value)}
                  />
                </label>
              </div>
              <label className="block-label">
                <span>Scene Action / Dialogue Text</span>
                <textarea
                  rows={5}
                  value={editingBody}
                  disabled={Boolean(isSceneLockedByOther(activeScene.id))}
                  onChange={(e) => setEditingBody(e.target.value)}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button
                  type="button"
                  className="btn-accent"
                  disabled={Boolean(isSceneLockedByOther(activeScene.id))}
                  onClick={handleSaveSceneOverrides}
                >
                  Save Scene Changes
                </button>
              </div>
            </div>
          )}

          <div className="pdf-reader-box">
            <div className="pdf-toolbar">
              <span className="mono-badge">PDF.js Reader</span>
              <div className="inline-controls">
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!pdfBuffer || pageNumber <= 1}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="mono-sm">
                  Page {pageNumber} / {numPages}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!pdfBuffer || pageNumber >= numPages}
                  onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                >
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!pdfBuffer}
                  onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                  title="Zoom out"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="mono-sm">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!pdfBuffer}
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  title="Zoom in"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!pdfBuffer}
                  onClick={() => setZoom(1.0)}
                >
                  100%
                </button>
              </div>
            </div>

            {pdfBuffer ? (
              <div className="pdf-canvas-scroll">
                <canvas ref={pdfCanvasRef} className="pdf-canvas-page" />
              </div>
            ) : (
              <div className="pdf-placeholder">
                <FileText size={28} />
                <p>
                  {activeRevision
                    ? `No binary PDF attached to ${activeRevision.fileName}. Upload a Fade In PDF above to preview pages here with pdf.js.`
                    : 'No screenplay PDF uploaded yet. Click "Upload PDF Revision" above to preview and parse pages here.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
