/**
 * AI Coach API types. Mirrors courtmatch-web `src/services/Api/AiCoach/index.tsx` (itself a
 * mirror of tennisland-api `src/modules/ai-coach`) — change all three together.
 */
export type Handedness = 'right' | 'left';
/** What the member picks on the upload card: a hand, or let the app detect it. */
export type HandednessChoice = Handedness | 'auto';
/** detected = from racquet sightings; member = chosen; default = couldn't tell, assumed right. */
export type HandednessSource = 'detected' | 'member' | 'default';
/** Sports with an analyzer on the server. */
export type SportId = 'tennis' | 'pickleball';
/** Stroke keys are sport-specific: tennis forehand/backhand/serve/overhead; pickleball serve/soft/drive/volley/overhead. */
export type StrokeType = string;
export type MetricStatus = 'good' | 'ok' | 'needs_work' | 'unknown';
/** How well the video supports a statement. */
export type EvidenceLevel = 'observed' | 'inferred' | 'not_observable';

/** Compact landmark encoding: [x, y, z, visibility]. */
export type CompactLandmark = [number, number, number, number?];

export interface PoseFrame {
  t: number;
  lm: CompactLandmark[] | null;
  wlm?: CompactLandmark[] | null;
}

export interface PoseData {
  video: { width: number; height: number; duration: number };
  handedness: Handedness;
  source?: string;
  frames: PoseFrame[];
}

export interface MetricResult {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  status: MetricStatus;
  message: string;
  evidence: EvidenceLevel;
}

export interface StrokeRole {
  key: string;
  label: string;
  evidence: EvidenceLevel;
  note?: string;
}

export interface StrokeResult {
  id: number;
  type: StrokeType;
  label: string;
  typeEvidence: EvidenceLevel;
  side: 'forehand' | 'backhand' | null;
  twoHanded: boolean;
  role?: StrokeRole;
  startTime: number;
  contactTime: number;
  endTime: number;
  peakWristSpeed: number;
  score: number;
  metrics: MetricResult[];
}

export interface MetricSummary {
  key: string;
  label: string;
  unit: string;
  average: number | null;
  status: MetricStatus;
  goodPct: number;
  okPct: number;
  needsWorkPct: number;
  message: string;
  drill?: string;
  evidence: EvidenceLevel;
}

export interface StrokeTypeSummary {
  type: StrokeType;
  label: string;
  count: number;
  score: number;
  avgPeakWristSpeed: number;
  metrics: MetricSummary[];
}

export interface CoachingPoint {
  strokeType: StrokeType;
  metricKey: string;
  title: string;
  detail: string;
  drill?: string;
  affectedPct: number;
  evidence: EvidenceLevel;
  examples: VideoExample[];
}

export interface VideoExample {
  strokeId?: number;
  time: number;
  note?: string;
}

export interface Observation {
  key: string;
  category: string;
  text: string;
  evidence: EvidenceLevel;
  examples: VideoExample[];
}

export type RuleCheckStatus = 'consistent' | 'possible_violation' | 'not_observable';

export interface RuleCheck {
  key: string;
  reference: string;
  rule: string;
  status: RuleCheckStatus;
  evidence: EvidenceLevel;
  detail: string;
  examples: VideoExample[];
}

export interface NotObservableItem {
  aspect: string;
  reason: string;
}

export interface AnalysisResult {
  engineVersion: string;
  sport: SportId;
  handedness: Handedness;
  summary: {
    durationSec: number;
    framesAnalyzed: number;
    poseCoverage: number;
    strokeCount: number;
    strokesPerMinute: number;
    byType: Record<string, number>;
    overallScore: number | null;
  };
  strokes: StrokeResult[];
  strokeTypes: StrokeTypeSummary[];
  priorityFixes: CoachingPoint[];
  strengths: CoachingPoint[];
  observations: Observation[];
  ruleChecks: RuleCheck[];
  notObservable: NotObservableItem[];
  warnings: string[];
}

export type SportDetectionStatus = 'supported' | 'unsupported' | 'unknown';

export interface SportDetectionCue {
  /** visual = vision model; local = on-device measurement (no AI); motion = body movement. */
  source: 'visual' | 'local' | 'motion';
  category: string;
  verdict: SportId | 'other' | 'unclear';
  strength: 'strong' | 'moderate' | 'weak';
  otherSport?: string;
  observation: string;
}

export interface AiCoachSportDetection {
  /** Pass to createAiCoachAnalysis; null on stored (final) detections. */
  id: string | null;
  status: SportDetectionStatus;
  sport: SportId | null;
  otherSport: string | null;
  /** 0..1 probability of the leading hypothesis. */
  confidence: number;
  stage: 'visual' | 'final';
  confidenceLevel: 'high' | 'medium' | 'low';
  /** Unknown, but nothing points to another sport: ask the member (send `sportChoice`). */
  canChoose: boolean;
  /** 'member' when the member chose the sport. */
  sportSource: 'detected' | 'member';
  message: string;
  cues: SportDetectionCue[];
}

/** One racquet/paddle seen in the player's hand during the local probe. */
export interface EquipmentSample {
  t: number;
  score: number;
  /** Box diagonal ÷ torso length (tennis racquet ≈ 1.3–1.7, pickleball paddle ≈ 0.6–1.0). */
  lengthRatio: number;
  /** The wrist at the grip, when the other is clearly away (for handedness). */
  hand: Handedness | null;
  /** 0–1 fine detail in the head (strung, see-through racquet → high; solid paddle → low). Big boxes only. */
  faceTexture?: number;
}

/** On-device equipment measurements sent with sport detection (no AI tokens). */
export interface EquipmentProbe {
  source: string;
  framesProbed: number;
  framesWithPlayer: number;
  samples: EquipmentSample[];
}

export interface AiCoachFeedback {
  source: 'ai' | 'rules';
  provider?: 'anthropic' | 'openai';
  model?: string;
  headline: string;
  /** Markdown body. */
  summary: string;
  generatedAt: string;
  error?: string;
  /** Tokens spent writing this summary (absent for rule-based summaries). */
  usage?: AiCoachTokenUsage;
}

/** One AI provider call and the token counts the provider reported (null if not reported). */
export interface AiCoachTokenUsage {
  purpose: 'sport_detection' | 'feedback';
  provider: 'anthropic' | 'openai';
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  at: string;
}

export interface AiCoachUsageSummary {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  calls: AiCoachTokenUsage[];
}

export interface AiCoachAnalysis {
  id: string;
  createdAt: string;
  originalFileName: string | null;
  hasVideo: boolean;
  sport: SportId;
  sportDetection: AiCoachSportDetection | null;
  handedness: Handedness;
  /** Null for sessions created before handedness detection. */
  handednessSource: HandednessSource | null;
  poseSource: string | null;
  result: AnalysisResult;
  feedback: AiCoachFeedback;
  /** AI tokens spent on this session; null for sessions created before usage tracking. */
  aiUsage: AiCoachUsageSummary | null;
}

export interface AiCoachAnalysisListItem {
  id: string;
  createdAt: string;
  originalFileName: string | null;
  sport: SportId;
  handedness: Handedness;
  strokeCount: number;
  overallScore: number | null;
  durationSec: number;
}

// ─── Progress over time (GET /ai-coach/progress) ────────────────────────────

export type TrendLabel = 'progressed' | 'stalled' | 'regressed' | 'new';

export interface ProgressPoint {
  sessionId: string;
  date: string;
  value: number;
}

export interface AiCoachTrend {
  key: string;
  label: string;
  kind: 'overall' | 'stroke' | 'technique';
  strokeType?: string;
  strokeLabel?: string;
  points: ProgressPoint[];
  sessions: number;
  first: number;
  latest: number;
  best: number;
  /** Average of the first sessions vs the most recent ones. */
  baseline: number;
  recent: number;
  /** recent − baseline, in score points. */
  change: number;
  trend: TrendLabel;
  /** Two sessions only: an early read, not a trend yet. */
  early: boolean;
}

export interface ProgressSession {
  id: string;
  createdAt: string;
  originalFileName: string | null;
  overallScore: number | null;
  strokeCount: number;
  durationSec: number;
}

export interface AiCoachProgress {
  sport: SportId;
  availableSports: { sport: SportId; sessions: number }[];
  /** Oldest first. */
  sessions: ProgressSession[];
  overall: AiCoachTrend | null;
  strokeTypes: AiCoachTrend[];
  techniques: AiCoachTrend[];
  counts: Record<TrendLabel, number>;
}

export interface AiCoachStatus {
  aiEnabled: boolean;
  provider: 'anthropic' | 'openai' | null;
  model: string | null;
  sportDetectionEnabled: boolean;
  detectionModel: string | null;
  supportedSports: { id: SportId; name: string }[];
}
