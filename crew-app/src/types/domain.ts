export type UUID = string;

export type Department =
  | 'Direction'
  | 'Camera & G&E'
  | 'Art & Fabrication'
  | 'Stop-Motion'
  | '3D / VFX'
  | 'Wardrobe & HMU'
  | 'Production'
  | 'Post & Sound'
  | 'Podcast';

export type FilmMedium = 'Live-Action' | 'Stop-Motion' | '3D CG' | 'Hybrid';

export type TaskStatus = 'not-started' | 'in-progress' | 'done';

export type ScheduleLaneId = 'week-1' | 'week-2' | 'week-3' | 'week-4';

export type RoadmapCategory =
  | 'Shoot Day'
  | 'Locations'
  | 'Props & Art'
  | 'Social Media'
  | 'Casting & Crew'
  | 'Camera & G&E'
  | 'Post & VFX'
  | 'Admin'
  | 'Podcast';

export type ProductionPhase = 'Pre production' | 'Production' | 'Post production';

export type CrewTaskCategory = RoadmapCategory | ProductionPhase;

export type CrewTaskDepartment =
  | Department
  | 'Directing'
  | 'Producing'
  | 'Writing'
  | 'Cinematography'
  | 'Sound'
  | 'Animation';

export type BreakdownCategory =
  | 'Cast'
  | 'Extras'
  | 'Props'
  | 'Wardrobe'
  | 'SFX/VFX'
  | 'Locations'
  | 'Vehicles'
  | 'Notes';

export type AspectRatioMask = '16:9' | '1.85:1' | '2.39:1';

export type ClipartBackgroundId =
  | 'none'
  | 'alley'
  | 'forest'
  | 'harbor'
  | 'interior'
  | 'desert';

export type ClipartPropKind =
  | 'tree'
  | 'building'
  | 'car'
  | 'lamp'
  | 'table'
  | 'camera'
  | 'arch'
  | 'moon';

export interface ClipartProp {
  id: UUID;
  kind: ClipartPropKind;
  label: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  scale: number; // 0.5..2.4
  flipX?: boolean;
}

export type BudgetGroup =
  | 'Above-the-Line'
  | 'Production'
  | 'Post-Production'
  | 'Contingency';

export type SceneDiffStatus = 'new' | 'modified' | 'unchanged';

export type JointKey =
  | 'head'
  | 'neck'
  | 'pelvis'
  | 'lShoulder'
  | 'lElbow'
  | 'lWrist'
  | 'rShoulder'
  | 'rElbow'
  | 'rWrist'
  | 'lHip'
  | 'lKnee'
  | 'lAnkle'
  | 'rHip'
  | 'rKnee'
  | 'rAnkle';

export type JointMap = Record<JointKey, { x: number; y: number }>;

export interface CrewMember {
  id: UUID;
  name: string;
  role: string;
  department: Department;
  color: string;
  initials: string;
  updatedAt: string;
}

export interface Project {
  id: UUID;
  title: string;
  code: string;
  medium: FilmMedium;
  fps: 12 | 24;
  aspectRatio: AspectRatioMask;
  monthLabel: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScriptRevision {
  id: UUID;
  projectId: UUID;
  versionNumber: number;
  label: string;
  fileName: string;
  mediaKey: string | null;
  pageCount: number;
  notes: string;
  uploadedBy: UUID;
  uploadedAt: string;
  updatedAt: string;
}

export interface Scene {
  id: UUID;
  projectId: UUID;
  sceneNumber: string;
  heading: string;
  intExt: 'INT.' | 'EXT.' | 'INT./EXT.' | 'EST.';
  location: string;
  timeOfDay: string;
  bodyText: string;
  textHash: string;
  diffStatus: SceneDiffStatus;
  pageNumber: number;
  revisionId: UUID | null;
  scheduleLane: ScheduleLaneId;
  scheduleOrder: number;
  scheduledDate: string; // YYYY-MM-DD
  status: TaskStatus;
  assignedCrewIds: UUID[];
  assignedRole: string;
  estimatedShootHours: number;
  updatedAt: string;
}

export interface ProductionLineOption {
  id: UUID;
  name: string;
  color: string;
}

export interface BlanketTemplateItem {
  id: UUID;
  production: string;
  track: string;
  task: string;
  important: boolean;
  status: TaskStatus;
  category: RoadmapCategory;
  department: Department;
}

export interface BlanketTemplate {
  id: UUID;
  name: string;
  description: string;
  items: BlanketTemplateItem[];
  updatedAt: string;
}

export interface RoadmapItem {
  id: UUID;
  projectId: UUID;
  month: string; // e.g. 'Dec 2026', 'Jan 2027'
  archivedAt?: string;
  production: string; // e.g. 'Immortal Vault', 'KnightHawk', 'Steinmetz Pictures'
  track: string; // e.g. 'Socials', 'Misc', 'Audio Drama', 'Animation', 'Live Action Shorts', 'Docs'
  title: string;
  important: boolean;
  category: RoadmapCategory;
  department: Department;
  linkedSceneId: UUID | null;
  scheduleLane: ScheduleLaneId;
  scheduleOrder: number;
  scheduledDate: string; // YYYY-MM-DD
  status: TaskStatus;
  assignedCrewIds: UUID[];
  assignedRole: string;
  notes: string;
  updatedAt: string;
}

export interface SceneLock {
  sceneId: UUID;
  lockedByCrewId: UUID;
  lockedByName: string;
  lockedAt: string;
  expiresAt: string;
}

export interface BreakdownItem {
  id: UUID;
  projectId: UUID;
  sceneId: UUID;
  category: BreakdownCategory;
  label: string;
  quantity: number;
  notes: string;
  selectedText?: string;
  updatedAt: string;
}

export interface CrewTask {
  id: UUID;
  projectId: UUID;
  sceneId: UUID | null;
  roadmapItemId?: UUID | null;
  category?: CrewTaskCategory;
  title: string;
  department: CrewTaskDepartment;
  assigneeId: UUID | null;
  dueDate: string; // YYYY-MM-DD
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  updatedAt: string;
}

export interface MannequinFigure {
  id: UUID;
  label: string;
  color: string;
  wireframe: boolean;
  scale?: number;
  joints: JointMap;
}

export interface SavedPose {
  id: UUID;
  projectId: UUID;
  name: string;
  joints: JointMap;
  updatedAt: string;
}

export interface StoryboardFrame {
  id: UUID;
  projectId: UUID;
  sceneId: UUID;
  frameNumber: number;
  aspectRatio: AspectRatioMask;
  drawingDataUrl: string | null;
  referenceMediaKey: string | null;
  referenceOpacity: number;
  referenceLocked: boolean;
  camera: string;
  lens: string;
  lensMm?: number;
  cameraZoom?: number;
  backgroundPreset?: ClipartBackgroundId;
  clipartProps?: ClipartProp[];
  movement: string;
  notes: string;
  durationSec: number;
  showMannequins: boolean;
  mannequins: MannequinFigure[];
  updatedAt: string;
}

export interface BudgetAccount {
  id: UUID;
  projectId: UUID;
  code: string;
  name: string;
  group: BudgetGroup;
  updatedAt: string;
}

export interface BudgetLineItem {
  id: UUID;
  projectId: UUID;
  accountId: UUID;
  code: string;
  description: string;
  units: number;
  unitType: string;
  rate: number;
  otHours: number;
  otMultiplier: number;
  fringePct: number;
  actualAmount: number;
  linkedBreakdownCategory: BreakdownCategory | null;
  notes: string;
  updatedAt: string;
}

export interface ActiveTimeSprint {
  id: UUID;
  crewId: UUID;
  date: string; // YYYY-MM-DD
  targetMinutes: 30 | 60;
  startedAt: string; // ISO timestamp
  projectId: UUID | null;
  production?: string;
  notes?: string;
}

export interface TimeSprintEntry {
  id: UUID;
  crewId: UUID;
  date: string; // YYYY-MM-DD
  targetMinutes: 30 | 60;
  actualSeconds: number;
  varianceSeconds: number; // actualSeconds - targetMinutes * 60 (<0 under, >0 over)
  accomplishment: string;
  projectId: UUID | null;
  production?: string;
  startedAt: string;
  endedAt: string;
  updatedAt: string;
}

export interface DailyNoteEntry {
  id: UUID;
  date: string; // YYYY-MM-DD
  crewId: UUID | null;
  text: string;
  done: boolean;
  updatedAt: string;
}

export interface WorkspaceSnapshot {
  schemaVersion: number;
  updatedAt: string;
  isSeedDefault?: boolean;
  activeProjectId: UUID;
  activeCrewId: UUID;
  crew: CrewMember[];
  projects: Project[];
  revisions: ScriptRevision[];
  scenes: Scene[];
  months: string[];
  productions: ProductionLineOption[];
  tracks: string[];
  blanketTemplates: BlanketTemplate[];
  roadmapItems: RoadmapItem[];
  locks: Record<UUID, SceneLock>;
  breakdowns: BreakdownItem[];
  tasks: CrewTask[];
  storyboards: StoryboardFrame[];
  savedPoses: SavedPose[];
  budgetAccounts: BudgetAccount[];
  budgetLines: BudgetLineItem[];
  activeSprint?: ActiveTimeSprint | null;
  activeSprints?: ActiveTimeSprint[];
  timeSprints?: TimeSprintEntry[];
  dailyNotes?: DailyNoteEntry[];
}
