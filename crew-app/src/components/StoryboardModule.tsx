import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Brush,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  ImagePlus,
  Move,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { mediaStorage } from '../services/mediaStorage';
import {
  AspectRatioMask,
  JointKey,
  MannequinFigure,
  StoryboardFrame,
  UUID,
} from '../types/domain';
import { newUuid, nowIso } from '../utils/id';
import {
  cloneJoints,
  createMannequinFigure,
  drawMannequin,
  JOINT_KEYS,
} from '../utils/mannequin';

const CANVAS_W = 960;
const CANVAS_H = 540;

const STROKE_COLORS = ['#f6f2ea', '#ff6b35', '#38e8c6', '#ffd166', '#60a5fa', '#0b0a0f'];

const ASPECT_RATIOS: AspectRatioMask[] = ['16:9', '1.85:1', '2.39:1'];

function computeMaskBars(ratio: AspectRatioMask, w: number, h: number): { barH: number; label: string } {
  const targetRatio = ratio === '16:9' ? 16 / 9 : ratio === '1.85:1' ? 1.85 : 2.39;
  const activeH = w / targetRatio;
  const barH = Math.max(0, (h - activeH) / 2);
  return { barH, label: ratio };
}

export const StoryboardModule: React.FC = () => {
  const {
    activeProject,
    projectScenes,
    projectStoryboards,
    projectPoses,
    mutateSnapshot,
    isSceneLockedByOther,
  } = useWorkspace();

  const [selectedSceneId, setSelectedSceneId] = useState<UUID | null>(null);
  const [selectedFrameId, setSelectedFrameId] = useState<UUID | null>(null);

  const [mode, setMode] = useState<'draw' | 'erase' | 'pose'>('draw');
  const [poseDragWhole, setPoseDragWhole] = useState(false);
  const [brushColor, setBrushColor] = useState('#f6f2ea');
  const [brushSize, setBrushSize] = useState(4);

  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const [selectedFigureId, setSelectedFigureId] = useState<UUID | null>(null);
  const [draggingJoint, setDraggingJoint] = useState<{ figureId: UUID; joint: JointKey } | null>(null);
  const [wholeDragStart, setWholeDragStart] = useState<{ figureId: UUID; x: number; y: number } | null>(null);

  const [poseName, setPoseName] = useState('');
  const [refImageEl, setRefImageEl] = useState<HTMLImageElement | null>(null);

  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const activeScene =
    projectScenes.find((s) => s.id === selectedSceneId) ?? projectScenes[0] ?? null;

  const sceneFrames = useMemo(
    () =>
      projectStoryboards
        .filter((f) => f.sceneId === activeScene?.id)
        .sort((a, b) => a.frameNumber - b.frameNumber),
    [projectStoryboards, activeScene?.id]
  );

  const activeFrame =
    sceneFrames.find((f) => f.id === selectedFrameId) ?? sceneFrames[0] ?? null;

  const sceneLockedByOther = activeScene ? isSceneLockedByOther(activeScene.id) : null;

  // Reset undo/redo and restore drawing layer when frame changes
  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setSelectedFigureId(activeFrame?.mannequins[0]?.id ?? null);

    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (activeFrame?.drawingDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      };
      img.src = activeFrame.drawingDataUrl;
    }
  }, [activeFrame?.id]);

  // Load reference image blob from IndexedDB
  useEffect(() => {
    let urlToRevoke: string | null = null;
    let cancelled = false;
    async function loadRef() {
      if (!activeFrame?.referenceMediaKey) {
        setRefImageEl(null);
        return;
      }
      const rec = await mediaStorage.get(activeFrame.referenceMediaKey);
      if (!rec || cancelled) return;
      urlToRevoke = URL.createObjectURL(rec.blob);
      const img = new Image();
      img.onload = () => {
        if (!cancelled) setRefImageEl(img);
      };
      img.src = urlToRevoke;
    }
    loadRef();
    return () => {
      cancelled = true;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [activeFrame?.id, activeFrame?.referenceMediaKey]);

  // Render overlay canvas (reference image, mannequins, and aspect ratio mask)
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || !activeFrame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Reference tracing image
    if (refImageEl) {
      ctx.save();
      ctx.globalAlpha = activeFrame.referenceOpacity;
      const scale = Math.min(CANVAS_W / refImageEl.width, CANVAS_H / refImageEl.height);
      const dw = refImageEl.width * scale;
      const dh = refImageEl.height * scale;
      ctx.drawImage(refImageEl, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
      ctx.restore();
    }

    // 2. Mannequin figures
    if (activeFrame.showMannequins) {
      for (const fig of activeFrame.mannequins) {
        drawMannequin(ctx, fig, CANVAS_W, CANVAS_H, draggingJoint, mode === 'pose');
      }
    }

    // 3. Aspect ratio cinema mask
    const { barH, label } = computeMaskBars(activeFrame.aspectRatio, CANVAS_W, CANVAS_H);
    if (barH > 0) {
      ctx.fillStyle = 'rgba(7, 6, 10, 0.78)';
      ctx.fillRect(0, 0, CANVAS_W, barH);
      ctx.fillRect(0, CANVAS_H - barH, CANVAS_W, barH);
      ctx.strokeStyle = 'rgba(255, 107, 53, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, barH, CANVAS_W, CANVAS_H - barH * 2);
    }
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(246, 242, 234, 0.7)';
    ctx.textAlign = 'right';
    ctx.fillText(`GATE ${label}`, CANVAS_W - 14, Math.max(16, barH - 6));
  }, [activeFrame, refImageEl, draggingJoint, mode]);

  if (!activeProject || !activeScene) return null;

  function updateFrame(frameId: UUID, patch: Partial<StoryboardFrame>) {
    if (sceneLockedByOther) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      storyboards: prev.storyboards.map((f) => (f.id === frameId ? { ...f, ...patch, updatedAt: ts } : f)),
    }));
  }

  function addFrame(duplicateFrom?: StoryboardFrame) {
    if (!activeProject || !activeScene || sceneLockedByOther) return;
    const ts = nowIso();
    const id = newUuid();
    const nextNum = sceneFrames.length + 1;
    const newFrame: StoryboardFrame = duplicateFrom
      ? {
          ...duplicateFrom,
          id,
          frameNumber: nextNum,
          mannequins: duplicateFrom.mannequins.map((m) => ({
            ...m,
            id: newUuid(),
            joints: cloneJoints(m.joints),
          })),
          updatedAt: ts,
        }
      : {
          id,
          projectId: activeProject.id,
          sceneId: activeScene.id,
          frameNumber: nextNum,
          aspectRatio: activeProject.aspectRatio,
          drawingDataUrl: null,
          referenceMediaKey: null,
          referenceOpacity: 0.35,
          referenceLocked: false,
          camera: 'Cam A',
          lens: '35mm',
          movement: 'Static',
          notes: '',
          durationSec: 3,
          showMannequins: true,
          mannequins: [createMannequinFigure('Figure A', '#38e8c6', true)],
          updatedAt: ts,
        };

    mutateSnapshot((prev) => ({
      ...prev,
      storyboards: [...prev.storyboards, newFrame],
    }));
    setSelectedFrameId(id);
  }

  function deleteFrame(frameId: UUID) {
    if (sceneLockedByOther) return;
    mutateSnapshot((prev) => ({
      ...prev,
      storyboards: prev.storyboards.filter((f) => f.id !== frameId),
    }));
    setSelectedFrameId(null);
  }

  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function pushUndoSnapshot() {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    setUndoStack((prev) => [...prev.slice(-24), url]);
    setRedoStack([]);
  }

  function commitDrawing() {
    if (!activeFrame || !drawCanvasRef.current) return;
    const dataUrl = drawCanvasRef.current.toDataURL('image/png');
    updateFrame(activeFrame.id, { drawingDataUrl: dataUrl });
  }

  function handleUndo() {
    if (!activeFrame || undoStack.length === 0 || !drawCanvasRef.current) return;
    const currentUrl = drawCanvasRef.current.toDataURL('image/png');
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, currentUrl]);

    const ctx = drawCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      updateFrame(activeFrame.id, { drawingDataUrl: previous });
    };
    img.src = previous;
  }

  function handleRedo() {
    if (!activeFrame || redoStack.length === 0 || !drawCanvasRef.current) return;
    const currentUrl = drawCanvasRef.current.toDataURL('image/png');
    const nextUrl = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, currentUrl]);

    const ctx = drawCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      updateFrame(activeFrame.id, { drawingDataUrl: nextUrl });
    };
    img.src = nextUrl;
  }

  function handleClearDrawing() {
    if (!activeFrame || !drawCanvasRef.current || sceneLockedByOther) return;
    pushUndoSnapshot();
    const ctx = drawCanvasRef.current.getContext('2d');
    ctx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
    updateFrame(activeFrame.id, { drawingDataUrl: null });
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeFrame || sceneLockedByOther) return;
    const { x, y } = getCanvasCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (mode === 'pose' && activeFrame.showMannequins) {
      let bestDist = 26;
      let hit: { figureId: UUID; joint: JointKey } | null = null;
      for (const fig of activeFrame.mannequins) {
        for (const key of JOINT_KEYS) {
          const jx = fig.joints[key].x * CANVAS_W;
          const jy = fig.joints[key].y * CANVAS_H;
          const d = Math.hypot(jx - x, jy - y);
          if (d < bestDist) {
            bestDist = d;
            hit = { figureId: fig.id, joint: key };
          }
        }
      }
      if (hit) {
        setSelectedFigureId(hit.figureId);
        if (poseDragWhole) {
          setWholeDragStart({ figureId: hit.figureId, x, y });
        } else {
          setDraggingJoint(hit);
        }
      }
      return;
    }

    if (mode === 'draw' || mode === 'erase') {
      pushUndoSnapshot();
      isDrawingRef.current = true;
      lastPtRef.current = { x, y };
      const ctx = drawCanvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
        ctx.fillStyle = brushColor;
        ctx.beginPath();
        ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeFrame) return;
    const { x, y } = getCanvasCoords(e);

    if (mode === 'pose') {
      if (draggingJoint) {
        const nx = Math.min(0.98, Math.max(0.02, x / CANVAS_W));
        const ny = Math.min(0.98, Math.max(0.02, y / CANVAS_H));
        const nextFigs = activeFrame.mannequins.map((f) =>
          f.id === draggingJoint.figureId
            ? {
                ...f,
                joints: {
                  ...f.joints,
                  [draggingJoint.joint]: { x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) },
                },
              }
            : f
        );
        updateFrame(activeFrame.id, { mannequins: nextFigs });
      } else if (wholeDragStart) {
        const dx = (x - wholeDragStart.x) / CANVAS_W;
        const dy = (y - wholeDragStart.y) / CANVAS_H;
        const nextFigs = activeFrame.mannequins.map((f) => {
          if (f.id !== wholeDragStart.figureId) return f;
          const shifted = cloneJoints(f.joints);
          for (const key of JOINT_KEYS) {
            shifted[key] = {
              x: Number(Math.min(0.98, Math.max(0.02, shifted[key].x + dx)).toFixed(4)),
              y: Number(Math.min(0.98, Math.max(0.02, shifted[key].y + dy)).toFixed(4)),
            };
          }
          return { ...f, joints: shifted };
        });
        setWholeDragStart({ figureId: wholeDragStart.figureId, x, y });
        updateFrame(activeFrame.id, { mannequins: nextFigs });
      }
      return;
    }

    if (isDrawingRef.current && lastPtRef.current) {
      const ctx = drawCanvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
        ctx.strokeStyle = brushColor;
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.restore();
      }
      lastPtRef.current = { x, y };
    }
  }

  function onPointerUp() {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastPtRef.current = null;
      commitDrawing();
    }
    setDraggingJoint(null);
    setWholeDragStart(null);
  }

  async function handleReferenceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeFrame || sceneLockedByOther) return;
    const key = `ref-${activeFrame.id}-${newUuid()}`;
    await mediaStorage.put({
      key,
      mimeType: file.type || 'image/png',
      fileName: file.name,
      blob: file,
      updatedAt: nowIso(),
    });
    updateFrame(activeFrame.id, { referenceMediaKey: key });
  }

  function addMannequinToFrame() {
    if (!activeFrame || sceneLockedByOther) return;
    const labels = ['Figure A', 'Figure B', 'Figure C', 'Puppet D'];
    const colors = ['#38e8c6', '#ff6b35', '#ffd166', '#c084fc'];
    const idx = activeFrame.mannequins.length;
    const fig = createMannequinFigure(
      labels[idx % labels.length],
      colors[idx % colors.length],
      true
    );
    updateFrame(activeFrame.id, {
      showMannequins: true,
      mannequins: [...activeFrame.mannequins, fig],
    });
    setSelectedFigureId(fig.id);
    setMode('pose');
  }

  function toggleFigureWireframe(fig: MannequinFigure) {
    if (!activeFrame || sceneLockedByOther) return;
    updateFrame(activeFrame.id, {
      mannequins: activeFrame.mannequins.map((m) =>
        m.id === fig.id ? { ...m, wireframe: !m.wireframe } : m
      ),
    });
  }

  function removeFigure(figId: UUID) {
    if (!activeFrame || sceneLockedByOther) return;
    updateFrame(activeFrame.id, {
      mannequins: activeFrame.mannequins.filter((m) => m.id !== figId),
    });
  }

  function handleSaveCurrentPose() {
    if (!activeProject || !activeFrame) return;
    const fig =
      activeFrame.mannequins.find((m) => m.id === selectedFigureId) ?? activeFrame.mannequins[0];
    if (!fig || !poseName.trim()) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      savedPoses: [
        ...prev.savedPoses,
        {
          id: newUuid(),
          projectId: activeProject.id,
          name: poseName.trim(),
          joints: cloneJoints(fig.joints),
          updatedAt: ts,
        },
      ],
    }));
    setPoseName('');
  }

  function handleApplyPose(poseId: UUID) {
    if (!activeFrame || sceneLockedByOther) return;
    const pose = projectPoses.find((p) => p.id === poseId);
    const targetFig =
      activeFrame.mannequins.find((m) => m.id === selectedFigureId) ?? activeFrame.mannequins[0];
    if (!pose || !targetFig) return;

    updateFrame(activeFrame.id, {
      showMannequins: true,
      mannequins: activeFrame.mannequins.map((m) =>
        m.id === targetFig.id ? { ...m, joints: cloneJoints(pose.joints) } : m
      ),
    });
  }

  return (
    <div className="module-stack">
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Storyboard Studio &amp; Poseable Mannequins</h2>
            <p className="muted-sm">
              Draw multi-frame boards per scene with aspect masks, reference tracing, undo/redo, and articulated mannequin figures with reusable saved poses.
            </p>
          </div>
          <div className="scene-pill-row" style={{ margin: 0 }}>
            {projectScenes.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`revision-pill ${activeScene.id === sc.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedSceneId(sc.id);
                  setSelectedFrameId(null);
                }}
              >
                SC {sc.sceneNumber}
              </button>
            ))}
          </div>
        </div>

        {/* Frame Sequencer Strip */}
        <div className="frame-strip">
          {sceneFrames.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`frame-thumb-btn ${activeFrame?.id === f.id ? 'active' : ''}`}
              onClick={() => setSelectedFrameId(f.id)}
            >
              <span>Frame {f.frameNumber}</span>
              <small>{f.aspectRatio} • {f.durationSec}s</small>
            </button>
          ))}
          <button
            type="button"
            className="btn-ghost-sm"
            disabled={Boolean(sceneLockedByOther)}
            onClick={() => addFrame()}
          >
            <Plus size={14} /> Add Frame
          </button>
          {activeFrame && (
            <>
              <button
                type="button"
                className="btn-ghost-sm"
                disabled={Boolean(sceneLockedByOther)}
                onClick={() => addFrame(activeFrame)}
              >
                <Copy size={14} /> Duplicate
              </button>
              {sceneFrames.length > 1 && (
                <button
                  type="button"
                  className="btn-ghost-sm"
                  disabled={Boolean(sceneLockedByOther)}
                  onClick={() => deleteFrame(activeFrame.id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {activeFrame ? (
        <div className="storyboard-layout">
          {/* Canvas & Tools */}
          <div className="panel-card">
            <div className="sb-toolbar">
              <div className="segmented">
                <button type="button" className={mode === 'draw' ? 'active' : ''} onClick={() => setMode('draw')}>
                  <Brush size={14} /> Draw
                </button>
                <button type="button" className={mode === 'erase' ? 'active' : ''} onClick={() => setMode('erase')}>
                  <Eraser size={14} /> Erase
                </button>
                <button type="button" className={mode === 'pose' ? 'active' : ''} onClick={() => setMode('pose')}>
                  <Move size={14} /> Pose Mannequin
                </button>
              </div>

              {mode === 'pose' && (
                <button
                  type="button"
                  className={`btn-ghost-sm ${poseDragWhole ? 'active-chip' : ''}`}
                  onClick={() => setPoseDragWhole((v) => !v)}
                >
                  {poseDragWhole ? 'Drag: Whole Figure' : 'Drag: Single Joint'}
                </button>
              )}

              <div className="inline-controls">
                {STROKE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Stroke color ${c}`}
                    className={`swatch-btn ${brushColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => {
                      setBrushColor(c);
                      setMode('draw');
                    }}
                  />
                ))}
                <input
                  type="range"
                  min={2}
                  max={22}
                  value={brushSize}
                  title={`Brush size ${brushSize}px`}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                />
              </div>

              <div className="inline-controls">
                <button type="button" className="icon-btn" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo">
                  <Undo2 size={14} /> Undo
                </button>
                <button type="button" className="icon-btn" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo">
                  <Redo2 size={14} /> Redo
                </button>
                <button type="button" className="icon-btn" onClick={handleClearDrawing}>
                  Clear Ink
                </button>
              </div>
            </div>

            <div className="sb-stage-wrap">
              <canvas
                ref={drawCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="sb-canvas-layer"
              />
              <canvas
                ref={overlayCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="sb-canvas-layer sb-overlay-interact"
                style={{ cursor: mode === 'pose' ? 'grab' : 'crosshair' }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              />
            </div>

            <div className="sb-bottom-bar">
              <div className="inline-controls">
                <span className="mono-sm">Mask:</span>
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    className={`revision-pill ${activeFrame.aspectRatio === ratio ? 'active' : ''}`}
                    onClick={() => updateFrame(activeFrame.id, { aspectRatio: ratio })}
                  >
                    {ratio}
                  </button>
                ))}
              </div>

              <div className="inline-controls">
                <label className="btn-ghost-sm upload-label">
                  <ImagePlus size={14} /> Trace Ref Image
                  <input type="file" accept="image/*" onChange={handleReferenceUpload} hidden />
                </label>
                {activeFrame.referenceMediaKey && (
                  <>
                    <span className="mono-sm">Opacity</span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={activeFrame.referenceOpacity}
                      onChange={(e) =>
                        updateFrame(activeFrame.id, { referenceOpacity: Number(e.target.value) })
                      }
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => updateFrame(activeFrame.id, { referenceMediaKey: null })}
                    >
                      Clear Ref
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Mannequins, Saved Poses & Shot Metadata */}
          <div className="panel-card">
            <div className="panel-header-row">
              <h3>Mannequin Layer</h3>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => updateFrame(activeFrame.id, { showMannequins: !activeFrame.showMannequins })}
              >
                {activeFrame.showMannequins ? <Eye size={14} /> : <EyeOff size={14} />}
                {activeFrame.showMannequins ? 'Visible' : 'Hidden'}
              </button>
            </div>

            <div className="mannequin-list">
              {activeFrame.mannequins.map((fig) => (
                <div
                  key={fig.id}
                  className={`fig-row ${selectedFigureId === fig.id ? 'selected' : ''}`}
                  onClick={() => setSelectedFigureId(fig.id)}
                >
                  <span className="dot" style={{ background: fig.color }} />
                  <strong>{fig.label}</strong>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFigureWireframe(fig);
                    }}
                  >
                    {fig.wireframe ? 'Wireframe' : 'Silhouette'}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFigure(fig.id);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn-ghost-sm" onClick={addMannequinToFrame}>
                <UserPlus size={14} /> Add Poseable Figure
              </button>
            </div>

            <hr className="divider-line" />

            <h3>Pose Library ({projectPoses.length})</h3>
            <div className="inline-controls" style={{ margin: '10px 0' }}>
              <input
                className="input-sm"
                style={{ flex: 1 }}
                placeholder="Save selected figure pose..."
                value={poseName}
                onChange={(e) => setPoseName(e.target.value)}
              />
              <button type="button" className="btn-accent" onClick={handleSaveCurrentPose}>
                <BookmarkPlus size={14} /> Save
              </button>
            </div>
            <div className="pose-pills">
              {projectPoses.map((pose) => (
                <button
                  key={pose.id}
                  type="button"
                  className="revision-pill"
                  onClick={() => handleApplyPose(pose.id)}
                  title="Apply pose to selected mannequin"
                >
                  {pose.name}
                </button>
              ))}
            </div>

            <hr className="divider-line" />

            <h3>Camera &amp; Shot Notes</h3>
            <div className="shot-fields">
              <label className="block-label">
                <span>Camera</span>
                <input
                  value={activeFrame.camera}
                  disabled={Boolean(sceneLockedByOther)}
                  onChange={(e) => updateFrame(activeFrame.id, { camera: e.target.value })}
                />
              </label>
              <label className="block-label">
                <span>Lens</span>
                <input
                  value={activeFrame.lens}
                  disabled={Boolean(sceneLockedByOther)}
                  onChange={(e) => updateFrame(activeFrame.id, { lens: e.target.value })}
                />
              </label>
              <label className="block-label">
                <span>Movement</span>
                <input
                  value={activeFrame.movement}
                  disabled={Boolean(sceneLockedByOther)}
                  onChange={(e) => updateFrame(activeFrame.id, { movement: e.target.value })}
                />
              </label>
              <label className="block-label">
                <span>Duration (sec)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={activeFrame.durationSec}
                  disabled={Boolean(sceneLockedByOther)}
                  onChange={(e) => updateFrame(activeFrame.id, { durationSec: Number(e.target.value) || 1 })}
                />
              </label>
              <label className="block-label">
                <span>Action &amp; Lighting Notes</span>
                <textarea
                  rows={3}
                  value={activeFrame.notes}
                  disabled={Boolean(sceneLockedByOther)}
                  onChange={(e) => updateFrame(activeFrame.id, { notes: e.target.value })}
                />
              </label>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel-card">
          <p className="muted-sm">No storyboard frames on this scene yet. Click “Add Frame” above to start boarding.</p>
        </div>
      )}
    </div>
  );
};
