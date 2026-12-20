import { JointKey, JointMap, MannequinFigure } from '../types/domain';
import { newUuid } from './id';

export const JOINT_KEYS: JointKey[] = [
  'head',
  'neck',
  'pelvis',
  'lShoulder',
  'lElbow',
  'lWrist',
  'rShoulder',
  'rElbow',
  'rWrist',
  'lHip',
  'lKnee',
  'lAnkle',
  'rHip',
  'rKnee',
  'rAnkle',
];

export const SIMPLE_JOINT_KEYS: JointKey[] = [
  'head',
  'neck',
  'pelvis',
  'lWrist',
  'rWrist',
  'lAnkle',
  'rAnkle',
];

export const SIMPLE_BONE_PAIRS: Array<[JointKey, JointKey]> = [
  ['head', 'neck'],
  ['neck', 'pelvis'],
  ['neck', 'lWrist'],
  ['neck', 'rWrist'],
  ['pelvis', 'lAnkle'],
  ['pelvis', 'rAnkle'],
];

export const BONE_PAIRS: Array<[JointKey, JointKey]> = [
  ['head', 'neck'],
  ['neck', 'pelvis'],
  ['neck', 'lShoulder'],
  ['lShoulder', 'lElbow'],
  ['lElbow', 'lWrist'],
  ['neck', 'rShoulder'],
  ['rShoulder', 'rElbow'],
  ['rElbow', 'rWrist'],
  ['pelvis', 'lHip'],
  ['lHip', 'lKnee'],
  ['lKnee', 'lAnkle'],
  ['pelvis', 'rHip'],
  ['rHip', 'rKnee'],
  ['rKnee', 'rAnkle'],
  ['lShoulder', 'rShoulder'],
  ['lHip', 'rHip'],
];

export function createNeutralPose(centerX = 0.5, centerY = 0.52, scale = 1): JointMap {
  const s = (dx: number, dy: number) => ({
    x: Number((centerX + dx * scale).toFixed(4)),
    y: Number((centerY + dy * scale).toFixed(4)),
  });
  return {
    head: s(0, -0.22),
    neck: s(0, -0.14),
    pelvis: s(0, 0.04),
    lShoulder: s(-0.07, -0.13),
    lElbow: s(-0.11, -0.02),
    lWrist: s(-0.13, 0.08),
    rShoulder: s(0.07, -0.13),
    rElbow: s(0.11, -0.02),
    rWrist: s(0.13, 0.08),
    lHip: s(-0.045, 0.05),
    lKnee: s(-0.05, 0.19),
    lAnkle: s(-0.055, 0.33),
    rHip: s(0.045, 0.05),
    rKnee: s(0.05, 0.19),
    rAnkle: s(0.055, 0.33),
  };
}

export function createWalkPose(centerX = 0.45, centerY = 0.53): JointMap {
  return {
    head: { x: centerX + 0.02, y: centerY - 0.21 },
    neck: { x: centerX + 0.01, y: centerY - 0.13 },
    pelvis: { x: centerX, y: centerY + 0.04 },
    lShoulder: { x: centerX - 0.06, y: centerY - 0.12 },
    lElbow: { x: centerX - 0.11, y: centerY - 0.02 },
    lWrist: { x: centerX - 0.08, y: centerY + 0.08 },
    rShoulder: { x: centerX + 0.07, y: centerY - 0.12 },
    rElbow: { x: centerX + 0.12, y: centerY - 0.04 },
    rWrist: { x: centerX + 0.17, y: centerY - 0.09 },
    lHip: { x: centerX - 0.04, y: centerY + 0.05 },
    lKnee: { x: centerX - 0.09, y: centerY + 0.18 },
    lAnkle: { x: centerX - 0.14, y: centerY + 0.31 },
    rHip: { x: centerX + 0.04, y: centerY + 0.05 },
    rKnee: { x: centerX + 0.08, y: centerY + 0.18 },
    rAnkle: { x: centerX + 0.12, y: centerY + 0.32 },
  };
}

export function createCrouchPose(centerX = 0.52, centerY = 0.6): JointMap {
  return {
    head: { x: centerX + 0.06, y: centerY - 0.14 },
    neck: { x: centerX + 0.03, y: centerY - 0.07 },
    pelvis: { x: centerX - 0.02, y: centerY + 0.05 },
    lShoulder: { x: centerX - 0.03, y: centerY - 0.06 },
    lElbow: { x: centerX - 0.08, y: centerY + 0.03 },
    lWrist: { x: centerX + 0.02, y: centerY + 0.09 },
    rShoulder: { x: centerX + 0.08, y: centerY - 0.05 },
    rElbow: { x: centerX + 0.14, y: centerY + 0.02 },
    rWrist: { x: centerX + 0.18, y: centerY + 0.08 },
    lHip: { x: centerX - 0.05, y: centerY + 0.06 },
    lKnee: { x: centerX + 0.03, y: centerY + 0.16 },
    lAnkle: { x: centerX - 0.04, y: centerY + 0.27 },
    rHip: { x: centerX + 0.02, y: centerY + 0.06 },
    rKnee: { x: centerX + 0.11, y: centerY + 0.16 },
    rAnkle: { x: centerX + 0.06, y: centerY + 0.27 },
  };
}

export function cloneJoints(joints: JointMap): JointMap {
  const copy = {} as JointMap;
  for (const key of JOINT_KEYS) {
    copy[key] = { x: joints[key].x, y: joints[key].y };
  }
  return copy;
}

export function createMannequinFigure(label = 'Figure A', color = '#38e8c6', wireframe = true): MannequinFigure {
  return {
    id: newUuid(),
    label,
    color,
    wireframe,
    scale: 1,
    joints: createNeutralPose(),
  };
}

export function scaleMannequinFigure(fig: MannequinFigure, nextScaleRaw: number): MannequinFigure {
  const nextScale = Number(Math.min(2.6, Math.max(0.35, nextScaleRaw)).toFixed(2));
  const prevScale = fig.scale && fig.scale > 0 ? fig.scale : 1;
  const ratio = nextScale / prevScale;
  const anchor = fig.joints.pelvis;
  const nextJoints = {} as JointMap;

  for (const key of JOINT_KEYS) {
    const j = fig.joints[key];
    nextJoints[key] = {
      x: Number(Math.min(0.98, Math.max(0.02, anchor.x + (j.x - anchor.x) * ratio)).toFixed(4)),
      y: Number(Math.min(0.98, Math.max(0.02, anchor.y + (j.y - anchor.y) * ratio)).toFixed(4)),
    };
  }

  return {
    ...fig,
    scale: nextScale,
    joints: nextJoints,
  };
}

export function drawMannequin(
  ctx: CanvasRenderingContext2D,
  fig: MannequinFigure,
  width: number,
  height: number,
  selectedJoint: { figureId: string; joint: JointKey } | null,
  interactive: boolean
): void {
  const pt = (k: JointKey) => ({
    x: fig.joints[k].x * width,
    y: fig.joints[k].y * height,
  });

  const figScale = fig.scale ?? 1;
  const neckPt = pt('neck');
  const pelvisPt = pt('pelvis');
  const torsoPx = Math.max(18, Math.hypot(neckPt.x - pelvisPt.x, neckPt.y - pelvisPt.y));

  ctx.save();

  if (!fig.wireframe) {
    // Stylized silhouette puppet limbs scaled proportionally with figure size
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = fig.color;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = Math.max(4, Math.min(28, torsoPx * 0.16));
    for (const [a, b] of SIMPLE_BONE_PAIRS) {
      if (a === 'head' && b === 'neck') continue;
      const pa = pt(a);
      const pb = pt(b);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Bones
  ctx.strokeStyle = fig.color;
  ctx.lineWidth = Math.max(1.4, Math.min(4.2, (fig.wireframe ? 2.2 : 2.8) * Math.sqrt(figScale)));
  ctx.lineCap = 'round';
  for (const [a, b] of SIMPLE_BONE_PAIRS) {
    const pa = pt(a);
    const pb = pt(b);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  // Head circle
  const head = pt('head');
  const neck = pt('neck');
  const headR = Math.max(5, Math.hypot(head.x - neck.x, head.y - neck.y) * 0.45);
  ctx.beginPath();
  ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
  ctx.fillStyle = fig.wireframe ? 'rgba(11, 10, 15, 0.55)' : fig.color;
  ctx.globalAlpha = fig.wireframe ? 1 : 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = fig.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Joint handles (7 simple points: head, shoulders/neck, hips/pelvis, hands, feet)
  const jointScale = Math.max(0.65, Math.min(1.25, Math.sqrt(figScale)));
  for (const key of SIMPLE_JOINT_KEYS) {
    const p = pt(key);
    const isSelected = selectedJoint?.figureId === fig.id && selectedJoint?.joint === key;
    const radius = (isSelected ? 7 : interactive ? 5 : 3.2) * jointScale;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#ff6b35' : '#0b0a0f';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isSelected ? '#fff' : fig.color;
    ctx.stroke();
  }

  // Figure tag above head
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = fig.color;
  ctx.textAlign = 'center';
  ctx.fillText(fig.label, head.x, head.y - headR - 8);

  ctx.restore();
}
