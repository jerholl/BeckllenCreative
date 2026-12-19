import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Scene, SceneDiffStatus, UUID } from '../types/domain';
import { hashText, newUuid, nowIso } from './id';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedSceneDraft {
  sceneNumber: string;
  heading: string;
  intExt: Scene['intExt'];
  location: string;
  timeOfDay: string;
  bodyText: string;
  pageNumber: number;
  textHash: string;
}

export interface ParsedPdfResult {
  pageCount: number;
  pagesText: string[];
  scenes: ParsedSceneDraft[];
}

const HEADING_REGEX =
  /^(?:(\d+[A-Z]?)\s+)?(INT\.\/EXT\.|INT\/EXT\.|I\/E\.|INT\.|EXT\.|EST\.)\s+(.+?)(?:\s+(\d+[A-Z]?))?$/i;

function normalizeIntExt(raw: string): Scene['intExt'] {
  const upper = raw.toUpperCase();
  if (upper.startsWith('INT./EXT') || upper.startsWith('INT/EXT') || upper.startsWith('I/E')) {
    return 'INT./EXT.';
  }
  if (upper.startsWith('EST')) return 'EST.';
  if (upper.startsWith('EXT')) return 'EXT.';
  return 'INT.';
}

function splitLocationAndTime(rest: string): { location: string; timeOfDay: string } {
  const dashIdx = rest.lastIndexOf(' - ');
  if (dashIdx === -1) {
    return { location: rest.trim(), timeOfDay: 'DAY' };
  }
  return {
    location: rest.slice(0, dashIdx).trim(),
    timeOfDay: rest.slice(dashIdx + 3).trim() || 'DAY',
  };
}

export async function parsePdfScreenplay(buffer: ArrayBuffer): Promise<ParsedPdfResult> {
  const loadingTask = pdfjsLib.getDocument({ data: buffer.slice(0) });
  const pdf = await loadingTask.promise;
  const pagesText: string[] = [];
  const allLines: Array<{ text: string; page: number }> = [];

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    // Group PDF text items into lines by rounded Y coordinate
    const lineBuckets = new Map<number, Array<{ x: number; str: string }>>();
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const transform = item.transform as number[];
      const x = transform[4] ?? 0;
      const y = Math.round((transform[5] ?? 0) / 3) * 3;
      const bucket = lineBuckets.get(y) ?? [];
      bucket.push({ x, str: item.str });
      lineBuckets.set(y, bucket);
    }

    const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
    const pageLines: string[] = [];
    for (const y of sortedYs) {
      const chunks = (lineBuckets.get(y) ?? []).sort((a, b) => a.x - b.x);
      const line = chunks
        .map((c) => c.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (line) {
        pageLines.push(line);
        allLines.push({ text: line, page: p });
      }
    }
    pagesText.push(pageLines.join('\n'));
  }

  const scenes: ParsedSceneDraft[] = [];
  let current: {
    sceneNumber: string;
    heading: string;
    intExt: Scene['intExt'];
    location: string;
    timeOfDay: string;
    lines: string[];
    pageNumber: number;
  } | null = null;
  let autoIndex = 1;

  for (const entry of allLines) {
    const match = entry.text.match(HEADING_REGEX);
    if (match) {
      if (current) {
        const bodyText = current.lines.join('\n').trim();
        scenes.push({
          sceneNumber: current.sceneNumber,
          heading: current.heading,
          intExt: current.intExt,
          location: current.location,
          timeOfDay: current.timeOfDay,
          bodyText,
          pageNumber: current.pageNumber,
          textHash: hashText(`${current.heading}\n${bodyText}`),
        });
      }
      const detectedNum = match[1] || match[4] || String(autoIndex);
      const intExt = normalizeIntExt(match[2]);
      const rest = match[3].trim();
      const { location, timeOfDay } = splitLocationAndTime(rest);
      current = {
        sceneNumber: detectedNum,
        heading: `${intExt} ${rest}`.toUpperCase(),
        intExt,
        location,
        timeOfDay,
        lines: [],
        pageNumber: entry.page,
      };
      autoIndex += 1;
    } else if (current) {
      current.lines.push(entry.text);
    }
  }

  if (current) {
    const bodyText = current.lines.join('\n').trim();
    scenes.push({
      sceneNumber: current.sceneNumber,
      heading: current.heading,
      intExt: current.intExt,
      location: current.location,
      timeOfDay: current.timeOfDay,
      bodyText,
      pageNumber: current.pageNumber,
      textHash: hashText(`${current.heading}\n${bodyText}`),
    });
  }

  // Fallback: if PDF had no standard INT./EXT. headings, treat entire document as Scene 1 so user can split manually
  if (scenes.length === 0) {
    const combined = pagesText.join('\n\n').trim() || 'Imported Fade In script document.';
    scenes.push({
      sceneNumber: '1',
      heading: 'INT. IMPORTED SCRIPT - DAY',
      intExt: 'INT.',
      location: 'IMPORTED SCRIPT',
      timeOfDay: 'DAY',
      bodyText: combined,
      pageNumber: 1,
      textHash: hashText(combined),
    });
  }

  return { pageCount: pdf.numPages, pagesText, scenes };
}

export function reconcileScenesWithRevision(
  existingScenes: Scene[],
  drafts: ParsedSceneDraft[],
  projectId: UUID,
  revisionId: UUID
): Scene[] {
  const ts = nowIso();
  const usedExistingIds = new Set<UUID>();
  const remainingUnlinked = new Set(existingScenes.map((s) => s.id));

  const matched: Scene[] = drafts.map((draft, idx) => {
    const normHeading = draft.heading.trim().toUpperCase();
    const prior =
      existingScenes.find(
        (s) => !usedExistingIds.has(s.id) && s.sceneNumber.toUpperCase() === draft.sceneNumber.toUpperCase()
      ) ??
      existingScenes.find((s) => !usedExistingIds.has(s.id) && s.heading.trim().toUpperCase() === normHeading);

    if (prior) {
      usedExistingIds.add(prior.id);
      remainingUnlinked.delete(prior.id);
      const diffStatus: SceneDiffStatus = prior.textHash === draft.textHash ? 'unchanged' : 'modified';
      return {
        ...prior,
        sceneNumber: draft.sceneNumber,
        heading: draft.heading,
        intExt: draft.intExt,
        location: draft.location,
        timeOfDay: draft.timeOfDay,
        bodyText: draft.bodyText,
        textHash: draft.textHash,
        diffStatus,
        pageNumber: draft.pageNumber,
        revisionId,
        updatedAt: ts,
      };
    }

    const lanes: Scene['scheduleLane'][] = ['week-1', 'week-2', 'week-3', 'week-4'];
    return {
      id: newUuid(),
      projectId,
      sceneNumber: draft.sceneNumber,
      heading: draft.heading,
      intExt: draft.intExt,
      location: draft.location,
      timeOfDay: draft.timeOfDay,
      bodyText: draft.bodyText,
      textHash: draft.textHash,
      diffStatus: 'new',
      pageNumber: draft.pageNumber,
      revisionId,
      scheduleLane: lanes[idx % lanes.length],
      scheduleOrder: idx,
      scheduledDate: '2026-12-20',
      status: 'not-started',
      assignedCrewIds: [],
      assignedRole: 'Unassigned',
      estimatedShootHours: 8,
      updatedAt: ts,
    };
  });

  // Preserve any custom/unmatched scenes? Keep them if they have schedule or breakdown links by appending only if needed;
  // here we return matched scenes in revision order (keeping linked IDs intact!).
  return matched;
}

let activeRenderTask: { cancel: () => void } | null = null;

export async function renderPdfPageToCanvas(
  buffer: ArrayBuffer,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.2
): Promise<number> {
  if (activeRenderTask) {
    try {
      activeRenderTask.cancel();
    } catch {
      // ignore cancel race
    }
    activeRenderTask = null;
  }

  const pdf = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
  const clampedPage = Math.min(Math.max(1, pageNumber), pdf.numPages);
  const page = await pdf.getPage(clampedPage);
  const viewport = page.getViewport({ scale });
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

  const ctx = canvas.getContext('2d');
  if (!ctx) return pdf.numPages;

  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const renderTask = page.render({
    canvasContext: ctx,
    viewport,
    canvas,
    transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
  });
  activeRenderTask = renderTask;

  try {
    await renderTask.promise;
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'RenderingCancelledException') {
      return pdf.numPages;
    }
    throw err;
  } finally {
    if (activeRenderTask === renderTask) {
      activeRenderTask = null;
    }
  }

  return pdf.numPages;
}
