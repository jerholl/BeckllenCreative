import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Plus, Printer, Tag, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { BreakdownCategory, BreakdownItem, UUID } from '../types/domain';
import { downloadCsv } from '../utils/csvExport';
import { newUuid, nowIso } from '../utils/id';

const CATEGORIES: BreakdownCategory[] = [
  'Cast',
  'Extras',
  'Props',
  'Wardrobe',
  'SFX/VFX',
  'Locations',
  'Vehicles',
  'Notes',
];

const CATEGORY_COLORS: Record<BreakdownCategory, string> = {
  Cast: '#ff6b35',
  Extras: '#f59e0b',
  Props: '#a855f7',
  Wardrobe: '#ec4899',
  'SFX/VFX': '#38e8c6',
  Locations: '#3b82f6',
  Vehicles: '#10b981',
  Notes: '#94a3b8',
};

function renderHighlightedScript(text: string, items: BreakdownItem[]): React.ReactNode {
  const candidates = items
    .map((item) => ({
      phrase: (item.selectedText || item.label || '').trim(),
      item,
    }))
    .filter((c) => c.phrase.length >= 2)
    .sort((a, b) => b.phrase.length - a.phrase.length);

  if (candidates.length === 0 || !text) return text;

  const lowerText = text.toLowerCase();
  const spans: Array<{ start: number; end: number; item: BreakdownItem }> = [];

  for (const { phrase, item } of candidates) {
    const lowerPhrase = phrase.toLowerCase();
    let idx = lowerText.indexOf(lowerPhrase);
    while (idx !== -1) {
      const end = idx + phrase.length;
      const overlaps = spans.some((s) => !(end <= s.start || idx >= s.end));
      if (!overlaps) {
        spans.push({ start: idx, end, item });
      }
      idx = lowerText.indexOf(lowerPhrase, end);
    }
  }

  if (spans.length === 0) return text;
  spans.sort((a, b) => a.start - b.start);

  const out: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((span, i) => {
    if (span.start > cursor) {
      out.push(text.slice(cursor, span.start));
    }
    const color = CATEGORY_COLORS[span.item.category];
    out.push(
      <mark
        key={`${span.item.id}-${span.start}-${i}`}
        className="script-mark"
        style={{ backgroundColor: `${color}2b`, borderBottomColor: color }}
        title={`${span.item.category}: ${span.item.label}`}
      >
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });
  if (cursor < text.length) {
    out.push(text.slice(cursor));
  }
  return out;
}

export const BreakdownModule: React.FC = () => {
  const {
    activeProject,
    projectScenes,
    projectBreakdowns,
    mutateSnapshot,
    isSceneLockedByOther,
  } = useWorkspace();

  const [selectedSceneId, setSelectedSceneId] = useState<UUID | null>(null);
  const [filterCategory, setFilterCategory] = useState<BreakdownCategory | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSnippet, setSelectedSnippet] = useState('');

  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<BreakdownCategory>('Props');
  const [newQty, setNewQty] = useState(1);
  const [newNotes, setNewNotes] = useState('');
  const scriptSheetRef = useRef<HTMLDivElement | null>(null);

  const activeScene =
    projectScenes.find((s) => s.id === selectedSceneId) ?? projectScenes[0] ?? null;

  function captureTextSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const sheetEl = scriptSheetRef.current;
    if (!sheetEl) return;
    const inSheet =
      (sel.anchorNode && sheetEl.contains(sel.anchorNode)) ||
      (sel.focusNode && sheetEl.contains(sel.focusNode));
    if (!inSheet) return;
    const text = sel.toString().trim();
    if (text) {
      setSelectedSnippet(text);
      setNewLabel(text.slice(0, 48));
    }
  }

  useEffect(() => {
    const onSelectionChange = () => {
      captureTextSelection();
    };
    const onPointerUpGlobal = () => {
      captureTextSelection();
    };
    document.addEventListener('selectionchange', onSelectionChange);
    window.addEventListener('mouseup', onPointerUpGlobal);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      window.removeEventListener('mouseup', onPointerUpGlobal);
    };
  }, [activeScene?.id]);

  const sceneItems = useMemo(
    () => projectBreakdowns.filter((b) => b.sceneId === activeScene?.id),
    [projectBreakdowns, activeScene?.id]
  );

  const matrixItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return projectBreakdowns.filter((item) => {
      if (filterCategory !== 'ALL' && item.category !== filterCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        (item.selectedText ?? '').toLowerCase().includes(q)
      );
    });
  }, [projectBreakdowns, filterCategory, searchTerm]);

  if (!activeProject) return null;

  function clearSelectionState() {
    setSelectedSnippet('');
    window.getSelection()?.removeAllRanges();
  }

  function addTag(category: BreakdownCategory, labelOverride?: string, snippetOverride?: string) {
    if (!activeScene || !activeProject) return;
    if (isSceneLockedByOther(activeScene.id)) return;
    const snippet = snippetOverride ?? selectedSnippet;
    const label = (labelOverride ?? newLabel).trim();
    if (!label) return;
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      breakdowns: [
        ...prev.breakdowns,
        {
          id: newUuid(),
          projectId: activeProject.id,
          sceneId: activeScene.id,
          category,
          label,
          quantity: Math.max(1, Number(newQty) || 1),
          notes: newNotes.trim(),
          selectedText: snippet || undefined,
          updatedAt: ts,
        },
      ],
    }));
    setNewLabel('');
    setNewQty(1);
    setNewNotes('');
    clearSelectionState();
  }

  function deleteItem(id: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      breakdowns: prev.breakdowns.filter((b) => b.id !== id),
    }));
  }

  function handleExportCsv() {
    const sceneMap = new Map(projectScenes.map((s) => [s.id, s]));
    downloadCsv(
      `${activeProject?.code ?? 'project'}-script-breakdown.csv`,
      ['Scene #', 'Heading', 'Category', 'Element', 'Qty', 'Notes', 'Tagged Snippet'],
      matrixItems.map((item) => {
        const sc = sceneMap.get(item.sceneId);
        return [
          sc?.sceneNumber ?? '',
          sc?.heading ?? '',
          item.category,
          item.label,
          item.quantity,
          item.notes,
          item.selectedText ?? '',
        ];
      })
    );
  }

  return (
    <div className="module-stack">
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Script Breakdown &amp; Element Tagging</h2>
            <p className="muted-sm">
              Highlight any phrase inside a scene’s script text and click a category pill to tag Cast, Props, Wardrobe, SFX/VFX, or Locations.
            </p>
          </div>
          <div className="inline-controls">
            <button type="button" className="btn-ghost-sm" onClick={handleExportCsv}>
              <Download size={14} /> Export CSV
            </button>
            <button type="button" className="btn-ghost-sm" onClick={() => window.print()}>
              <Printer size={14} /> Print Sheet
            </button>
          </div>
        </div>
      </div>

      <div className="split-two">
        {/* Scene Picker + Script Highlighter */}
        <div className="panel-card">
          <h3>1. Select Scene &amp; Highlight Text</h3>
          <div className="scene-pill-row">
            {projectScenes.map((sc) => {
              const count = projectBreakdowns.filter((b) => b.sceneId === sc.id).length;
              return (
                <button
                  key={sc.id}
                  type="button"
                  className={`revision-pill ${activeScene?.id === sc.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedSceneId(sc.id);
                    clearSelectionState();
                  }}
                >
                  <span>SC {sc.sceneNumber}</span>
                  <small>{count}</small>
                </button>
              );
            })}
          </div>

          {activeScene && (
            <>
              <div
                ref={scriptSheetRef}
                className="script-sheet"
                onMouseUp={captureTextSelection}
                onKeyUp={captureTextSelection}
                onTouchEnd={captureTextSelection}
              >
                <div className="script-sheet-heading">{activeScene.heading}</div>
                <p className="script-sheet-body">
                  {renderHighlightedScript(activeScene.bodyText, sceneItems)}
                </p>
              </div>

              {selectedSnippet && (
                <div className="banner-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span>
                    Selected text: <strong>“{selectedSnippet}”</strong> — click a category pill below to tag immediately:
                  </span>
                  <button type="button" className="icon-btn" onClick={clearSelectionState} title="Clear selection">
                    <X size={13} />
                  </button>
                </div>
              )}

              <div className="category-pill-grid">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className="cat-chip-btn"
                    style={{ borderColor: CATEGORY_COLORS[cat], color: CATEGORY_COLORS[cat] }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const liveSel = window.getSelection()?.toString().trim() ?? '';
                      const snippet = selectedSnippet || liveSel;
                      if (snippet) {
                        addTag(cat, snippet.slice(0, 48), snippet);
                      } else {
                        setNewCategory(cat);
                      }
                    }}
                  >
                    <Tag size={12} /> {cat}
                  </button>
                ))}
              </div>

              <div className="add-tag-box">
                <div className="form-inline-grid">
                  <label>
                    <span>Category</span>
                    <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as BreakdownCategory)}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ gridColumn: 'span 2' }}>
                    <span>Element Name</span>
                    <input
                      placeholder="e.g. Copper Pocket Watch"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Qty</span>
                    <input
                      type="number"
                      min={1}
                      value={newQty}
                      onChange={(e) => setNewQty(Number(e.target.value))}
                    />
                  </label>
                </div>
                <div className="inline-controls" style={{ marginTop: 10 }}>
                  <input
                    className="input-sm"
                    style={{ flex: 1 }}
                    placeholder="Department notes (scale, rig, practical LED, vendor)..."
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-accent"
                    disabled={Boolean(isSceneLockedByOther(activeScene.id))}
                    onClick={() => addTag(newCategory)}
                  >
                    <Plus size={14} /> Add Tag
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Scene Tags + Filterable Cross-Scene Matrix */}
        <div className="panel-card">
          <h3>2. Scene {activeScene?.sceneNumber} Elements ({sceneItems.length})</h3>
          <div className="tag-chips-wrap">
            {sceneItems.map((item) => (
              <div
                key={item.id}
                className="breakdown-chip"
                style={{ borderColor: CATEGORY_COLORS[item.category] }}
              >
                <span className="dot" style={{ background: CATEGORY_COLORS[item.category] }} />
                <strong>{item.category}:</strong>
                <span>{item.label}</span>
                <small>×{item.quantity}</small>
                <button
                  type="button"
                  className="chip-del"
                  aria-label="Remove element"
                  onClick={() => deleteItem(item.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {sceneItems.length === 0 && <p className="muted-sm">No breakdown tags on this scene yet.</p>}
          </div>

          <hr className="divider-line" />

          <div className="panel-header-row">
            <h3>Project Breakdown Matrix ({matrixItems.length})</h3>
            <div className="inline-controls">
              <input
                className="input-sm"
                placeholder="Search elements..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <select
                className="select-sm"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value as BreakdownCategory | 'ALL')}
              >
                <option value="ALL">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-scroll">
            <table className="crew-table">
              <thead>
                <tr>
                  <th>Scene</th>
                  <th>Category</th>
                  <th>Element</th>
                  <th>Qty</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {matrixItems.map((item) => {
                  const sc = projectScenes.find((s) => s.id === item.sceneId);
                  return (
                    <tr key={item.id}>
                      <td className="mono-sm">SC {sc?.sceneNumber ?? '?'}</td>
                      <td>
                        <span className="cat-dot-label" style={{ color: CATEGORY_COLORS[item.category] }}>
                          {item.category}
                        </span>
                      </td>
                      <td>{item.label}</td>
                      <td className="mono-sm">{item.quantity}</td>
                      <td className="muted-sm">{item.notes || '—'}</td>
                      <td>
                        <button type="button" className="icon-btn" onClick={() => deleteItem(item.id)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
