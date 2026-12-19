import { ClipartBackgroundId, ClipartProp, ClipartPropKind } from '../types/domain';
import { newUuid } from './id';

export const PRIME_LENSES_MM = [12, 18, 25, 35, 50, 85, 135] as const;

export function describeLens(mm: number): string {
  if (mm <= 16) return `${mm}mm Ultra-Wide`;
  if (mm <= 24) return `${mm}mm Wide`;
  if (mm <= 40) return `${mm}mm Standard`;
  if (mm <= 65) return `${mm}mm Normal`;
  if (mm <= 100) return `${mm}mm Portrait`;
  return `${mm}mm Telephoto`;
}

export function lensMmToOpticalScale(mm: number): number {
  // Normalized so 35mm = 1.00x framing, 12mm = ~0.68x wide, 135mm = ~1.85x tight
  const clamped = Math.min(135, Math.max(12, mm));
  if (clamped <= 35) {
    return 0.68 + ((clamped - 12) / (35 - 12)) * (1.0 - 0.68);
  }
  return 1.0 + ((clamped - 35) / (135 - 35)) * 0.85;
}

export function parseLensMm(lensStr: string | undefined): number {
  if (!lensStr) return 35;
  const match = lensStr.match(/(\d{2,3})\s*mm/i);
  if (match) {
    return Math.min(135, Math.max(12, Number(match[1])));
  }
  return 35;
}

export const CLIPART_BACKGROUNDS: Array<{
  id: ClipartBackgroundId;
  label: string;
  tag: string;
}> = [
  { id: 'none', label: 'Stage Slate', tag: 'Blank' },
  { id: 'alley', label: 'City Street', tag: 'Ext' },
  { id: 'forest', label: 'Pine Forest', tag: 'Ext' },
  { id: 'harbor', label: 'Harbor Pier', tag: 'Ext' },
  { id: 'interior', label: 'Room / Stage', tag: 'Int' },
  { id: 'desert', label: 'Desert Road', tag: 'Ext' },
];

export const CLIPART_PROP_CATALOG: Array<{ kind: ClipartPropKind; label: string }> = [
  { kind: 'tree', label: 'Pine Tree' },
  { kind: 'building', label: 'Building' },
  { kind: 'car', label: 'Picture Car' },
  { kind: 'lamp', label: 'Streetlamp' },
  { kind: 'table', label: 'Workbench / Table' },
  { kind: 'arch', label: 'Stone Arch' },
  { kind: 'camera', label: 'Camera Dolly' },
  { kind: 'moon', label: 'Moon / Sun' },
];

export function createClipartProp(kind: ClipartPropKind, x = 0.5, y = 0.58): ClipartProp {
  const item = CLIPART_PROP_CATALOG.find((p) => p.kind === kind);
  return {
    id: newUuid(),
    kind,
    label: item?.label ?? kind,
    x,
    y,
    scale: 1,
  };
}

export function drawClipartBackground(
  ctx: CanvasRenderingContext2D,
  preset: ClipartBackgroundId,
  w: number,
  h: number
): void {
  ctx.save();

  if (preset === 'none') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#13111c');
    g.addColorStop(1, '#0b0a0f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle rule-of-thirds & stage floor horizon
    ctx.strokeStyle = 'rgba(246, 242, 234, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.lineTo(w, h * 0.66);
    ctx.moveTo(w / 3, 0);
    ctx.lineTo(w / 3, h);
    ctx.moveTo((w * 2) / 3, 0);
    ctx.lineTo((w * 2) / 3, h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (preset === 'alley') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#11162a');
    sky.addColorStop(0.65, '#1d243b');
    sky.addColorStop(1, '#0d0f18');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Perspective alley walls
    ctx.fillStyle = '#1b1d2b';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.34, h * 0.28);
    ctx.lineTo(w * 0.34, h * 0.72);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#161824';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.66, h * 0.28);
    ctx.lineTo(w * 0.66, h * 0.72);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Street road lines
    ctx.fillStyle = '#11131d';
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.72);
    ctx.lineTo(w * 0.66, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Lit clipart windows
    ctx.fillStyle = 'rgba(255, 196, 92, 0.35)';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(w * (0.07 + i * 0.08), h * (0.3 + i * 0.04), 26, 38);
      ctx.fillRect(w * (0.87 - i * 0.08), h * (0.3 + i * 0.04), 26, 38);
    }

    // Hanging lanterns
    for (let i = 0; i < 4; i += 1) {
      const lx = w * (0.38 + i * 0.08);
      const ly = h * 0.34;
      ctx.fillStyle = 'rgba(255, 107, 53, 0.75)';
      ctx.beginPath();
      ctx.arc(lx, ly, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset === 'forest') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, '#0e1b24');
    sky.addColorStop(1, '#182b33');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Moon
    ctx.fillStyle = 'rgba(246, 242, 234, 0.22)';
    ctx.beginPath();
    ctx.arc(w * 0.76, h * 0.22, 34, 0, Math.PI * 2);
    ctx.fill();

    // Layered pine ridges
    ctx.fillStyle = '#122226';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.3, h * 0.55, w * 0.62, h * 0.64);
    ctx.quadraticCurveTo(w * 0.85, h * 0.7, w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Silhouette pines
    const treeXs = [0.08, 0.16, 0.24, 0.74, 0.84, 0.93];
    for (const tx of treeXs) {
      const x = w * tx;
      const base = h * 0.72;
      ctx.fillStyle = '#0d1a1d';
      ctx.beginPath();
      ctx.moveTo(x, base - 165);
      ctx.lineTo(x - 42, base);
      ctx.lineTo(x + 42, base);
      ctx.closePath();
      ctx.fill();
    }

    // Ground plane
    ctx.fillStyle = '#0c1518';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  } else if (preset === 'harbor') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#0f1729');
    sky.addColorStop(1, '#23324a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Water
    const water = ctx.createLinearGradient(0, h * 0.6, 0, h);
    water.addColorStop(0, '#102030');
    water.addColorStop(1, '#081018');
    ctx.fillStyle = water;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    // Pier deck
    ctx.fillStyle = '#1b1822';
    ctx.fillRect(0, h * 0.74, w * 0.65, h * 0.26);
    ctx.strokeStyle = 'rgba(246, 242, 234, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(w * 0.65, h * 0.74);
    ctx.stroke();

    // Pilings & distant crane
    ctx.fillStyle = '#14121b';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(w * (0.1 + i * 0.16), h * 0.66, 14, 60);
    }
    ctx.strokeStyle = 'rgba(56, 232, 198, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.78, h * 0.6);
    ctx.lineTo(w * 0.82, h * 0.25);
    ctx.lineTo(w * 0.94, h * 0.3);
    ctx.stroke();
  } else if (preset === 'interior') {
    ctx.fillStyle = '#161420';
    ctx.fillRect(0, 0, w, h);

    // Back wall & floor
    ctx.fillStyle = '#1e1b2b';
    ctx.fillRect(w * 0.15, h * 0.1, w * 0.7, h * 0.6);
    ctx.strokeStyle = 'rgba(246, 242, 234, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w * 0.15, h * 0.1, w * 0.7, h * 0.6);

    // Perspective room corners
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.15, h * 0.1);
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.85, h * 0.1);
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.15, h * 0.7);
    ctx.moveTo(w, h);
    ctx.lineTo(w * 0.85, h * 0.7);
    ctx.stroke();

    // Window with warm light shaft
    ctx.fillStyle = 'rgba(56, 232, 198, 0.18)';
    ctx.fillRect(w * 0.38, h * 0.2, 180, 120);
    ctx.strokeRect(w * 0.38, h * 0.2, 180, 120);
    ctx.fillStyle = 'rgba(255, 196, 92, 0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.38, h * 0.42);
    ctx.lineTo(w * 0.38 + 180, h * 0.42);
    ctx.lineTo(w * 0.72, h * 0.92);
    ctx.lineTo(w * 0.28, h * 0.92);
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'desert') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#2a1924');
    sky.addColorStop(1, '#4c2c28');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Mesas
    ctx.fillStyle = '#25171c';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.64);
    ctx.lineTo(w * 0.14, h * 0.42);
    ctx.lineTo(w * 0.32, h * 0.42);
    ctx.lineTo(w * 0.39, h * 0.64);
    ctx.closePath();
    ctx.fill();

    // Desert floor & vanishing road
    ctx.fillStyle = '#1b1316';
    ctx.fillRect(0, h * 0.64, w, h * 0.36);

    ctx.fillStyle = '#292226';
    ctx.beginPath();
    ctx.moveTo(w * 0.48, h * 0.64);
    ctx.lineTo(w * 0.52, h * 0.64);
    ctx.lineTo(w * 0.85, h);
    ctx.lineTo(w * 0.15, h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawClipartProp(
  ctx: CanvasRenderingContext2D,
  prop: ClipartProp,
  w: number,
  h: number,
  selected: boolean
): void {
  const cx = prop.x * w;
  const cy = prop.y * h;
  const s = prop.scale;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale((prop.flipX ? -1 : 1) * s, s);

  switch (prop.kind) {
    case 'tree': {
      ctx.fillStyle = '#6b4f3a';
      ctx.fillRect(-7, 10, 14, 34);
      ctx.fillStyle = '#2e6f56';
      ctx.beginPath();
      ctx.moveTo(0, -65);
      ctx.lineTo(-34, -8);
      ctx.lineTo(34, -8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(-42, 16);
      ctx.lineTo(42, 16);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'building': {
      ctx.fillStyle = '#2b2d42';
      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = 2;
      ctx.fillRect(-44, -64, 88, 108);
      ctx.strokeRect(-44, -64, 88, 108);
      ctx.fillStyle = '#ffd166';
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillRect(-30 + c * 24, -48 + r * 26, 12, 16);
        }
      }
      break;
    }
    case 'car': {
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(-52, -8, 104, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.moveTo(-30, -8);
      ctx.lineTo(-16, -28);
      ctx.lineTo(20, -28);
      ctx.lineTo(34, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(-28, 22, 11, 0, Math.PI * 2);
      ctx.arc(28, 22, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lamp': {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.lineTo(0, -48);
      ctx.lineTo(18, -48);
      ctx.stroke();
      const glow = ctx.createRadialGradient(18, -40, 2, 18, -40, 28);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(18, -40, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(18, -42, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'table': {
      ctx.fillStyle = '#8b5e3c';
      ctx.fillRect(-52, -8, 104, 12);
      ctx.fillRect(-44, 4, 8, 36);
      ctx.fillRect(36, 4, 8, 36);
      break;
    }
    case 'arch': {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-42, 40);
      ctx.lineTo(-42, -10);
      ctx.arc(0, -10, 42, Math.PI, 0, false);
      ctx.lineTo(42, 40);
      ctx.stroke();
      break;
    }
    case 'camera': {
      ctx.fillStyle = '#ff6b35';
      ctx.fillRect(-26, -18, 40, 26);
      ctx.beginPath();
      ctx.moveTo(14, -10);
      ctx.lineTo(30, -20);
      ctx.lineTo(30, 6);
      ctx.lineTo(14, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f6f2ea';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-6, 8);
      ctx.lineTo(-20, 38);
      ctx.moveTo(-6, 8);
      ctx.lineTo(10, 38);
      ctx.stroke();
      break;
    }
    case 'moon': {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
      g.addColorStop(0, 'rgba(255, 224, 140, 0.92)');
      g.addColorStop(1, 'rgba(255, 224, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  if (selected) {
    ctx.strokeStyle = '#38e8c6';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-54, -66, 108, 114);
  }

  ctx.restore();
}
