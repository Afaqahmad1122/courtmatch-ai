/**
 * Pure formatting helpers for AI Coach, ported from courtmatch-web
 * `src/components/AiCoach/aiCoachFormat.ts` (+ the trend helpers of `AiCoachTrendBadge.tsx`).
 * Tailwind classes became theme colors (`myColors`); English labels double as i18n defaults.
 */
import { myColors } from '../../constants/theme';
import type {
  AiCoachAnalysis,
  AiCoachTokenUsage,
  AiCoachTrend,
  EvidenceLevel,
  MetricStatus,
  RuleCheckStatus,
  SportId,
  TrendLabel,
} from './types';

/** 75.3 → "1:15.3" */
export const formatClipTime = (t: number) => {
  const safe = Math.max(0, Number(t) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
};

export const pluralize = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

export const capitalize = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

export type ScoreTone = 'good' | 'ok' | 'bad' | 'none';

export const scoreTone = (score: number | null | undefined): ScoreTone => {
  if (score == null || !Number.isFinite(score)) return 'none';
  if (score >= 80) return 'good';
  if (score >= 60) return 'ok';
  return 'bad';
};

export const SCORE_COLOR: Record<ScoreTone, string> = {
  good: myColors.success30,
  ok: myColors.amber700,
  bad: myColors.error40,
  none: myColors.neutral60,
};

/** Background + text colors of a pill. */
export interface PillColors {
  bg: string;
  fg: string;
}

export const STATUS_LABEL: Record<MetricStatus, string> = {
  good: 'Good',
  ok: 'Okay',
  needs_work: 'Work on it',
  unknown: 'n/a',
};

export const STATUS_PILL: Record<MetricStatus, PillColors> = {
  good: { bg: myColors.success95, fg: myColors.success30 },
  ok: { bg: myColors.warning, fg: myColors.warningDark },
  needs_work: { bg: myColors.error95, fg: myColors.error40 },
  unknown: { bg: myColors.neutral95, fg: myColors.neutral60 },
};

export const STATUS_BAR: Record<'good' | 'ok' | 'needs_work', string> = {
  good: myColors.success30,
  ok: myColors.pending,
  needs_work: myColors.error,
};

export const SPORT_LABEL: Record<SportId, string> = {
  tennis: 'Tennis',
  pickleball: 'Pickleball',
};

/** Unknown/legacy values fall back to a capitalized key; sessions saved before sport detection are tennis. */
export const sportLabel = (sport?: string | null) =>
  SPORT_LABEL[(sport || 'tennis') as SportId] ?? capitalize(sport || '');

/** Pickleball coaches say "shots"; tennis coaches say "strokes". */
export const shotWord = (sport?: string | null) =>
  sport === 'pickleball' ? 'shot' : 'stroke';

/** 0.973 → "97%" */
export const formatConfidence = (p: number | null | undefined) =>
  p == null || !Number.isFinite(p)
    ? '—'
    : `${Math.round(Math.min(1, Math.max(0, p)) * 100)}%`;

/** Server-provided label, or the capitalized type for sessions stored before labels existed. */
export const strokeLabel = (s: { type: string; label?: string }) =>
  s.label || capitalize(s.type);

export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  observed: 'Seen in video',
  inferred: 'Inferred',
  not_observable: "Can't tell",
};

export const EVIDENCE_HINT: Record<EvidenceLevel, string> = {
  observed: 'Measured directly from your body movement in the video.',
  inferred:
    'Reasoned from your movement or the order of shots — likely, not certain.',
  not_observable: "This video doesn't show enough to judge it.",
};

export const EVIDENCE_PILL: Record<EvidenceLevel, PillColors> = {
  observed: { bg: myColors.primary99, fg: myColors.primary },
  inferred: { bg: myColors.neutral95, fg: myColors.neutral40 },
  not_observable: { bg: myColors.neutral95, fg: myColors.neutral60 },
};

/** 12345 → "12,345"; null/undefined → "—" */
export const formatTokens = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n)
    ? '—'
    : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const USAGE_PURPOSE_LABEL: Record<AiCoachTokenUsage['purpose'], string> =
  {
    sport_detection: 'Sport detection',
    feedback: 'Coaching summary',
  };

export const RULE_STATUS_LABEL: Record<RuleCheckStatus, string> = {
  consistent: 'Consistent with the rule',
  possible_violation: 'Possible violation',
  not_observable: "Can't tell from video",
};

export const RULE_STATUS_PILL: Record<RuleCheckStatus, PillColors> = {
  consistent: { bg: myColors.success95, fg: myColors.success30 },
  possible_violation: { bg: myColors.error95, fg: myColors.error40 },
  not_observable: { bg: myColors.neutral95, fg: myColors.neutral60 },
};

// ─── Progress trends ──────────────────────────────────────────────────────────

export const TREND_LABEL: Record<TrendLabel, string> = {
  progressed: 'Progressed',
  stalled: 'Stalled',
  regressed: 'Regressed',
  new: 'New',
};

/** Status colors are paired with an icon and a label, never color alone. */
export const TREND_PILL: Record<TrendLabel, PillColors> = {
  progressed: { bg: myColors.success95, fg: myColors.success30 },
  stalled: { bg: myColors.neutral95, fg: myColors.neutral40 },
  regressed: { bg: myColors.error95, fg: myColors.error40 },
  new: { bg: myColors.primary99, fg: myColors.primary },
};

export const TREND_ICON: Record<TrendLabel, string> = {
  progressed: '↑',
  stalled: '→',
  regressed: '↓',
  new: '•',
};

/**
 * Signed change in score points. Small changes keep one decimal so a +4.8 "stalled" area never
 * reads as "+5" (the progress threshold).
 */
export const formatChange = (change: number) => {
  const abs = Math.abs(change);
  const shown =
    abs < 10 && Math.round(abs) !== abs
      ? abs.toFixed(1)
      : String(Math.round(abs));
  return `${change > 0 ? '+' : change < 0 ? '−' : '±'}${shown}`;
};

// ─── Coaching-summary markdown ────────────────────────────────────────────────
// The summary is a tiny markdown subset (### headings, - / 1. lists with one level of
// nesting, **bold**, *italic*, paragraphs), rendered as native Text, never as HTML.

export interface InlineSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export interface CoachListItem {
  segments: InlineSegment[];
  children: InlineSegment[][];
}

export type CoachBlock =
  | { kind: 'heading'; segments: InlineSegment[] }
  | { kind: 'paragraph'; segments: InlineSegment[] }
  | { kind: 'list'; ordered: boolean; items: CoachListItem[] };

export const parseInline = (text: string): InlineSegment[] => {
  const out: InlineSegment[] = [];
  const re = /\*\*(.+?)\*\*|\*(?!\s)(.+?)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
};

export const parseCoachMarkdown = (
  md: string | null | undefined,
): CoachBlock[] => {
  const blocks: CoachBlock[] = [];
  let list: Extract<CoachBlock, { kind: 'list' }> | null = null;
  for (const raw of String(md || '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      list = null;
      continue;
    }
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^#{1,6}\s+(.*)/))) {
      list = null;
      blocks.push({ kind: 'heading', segments: parseInline(m[1]) });
    } else if ((m = line.match(/^\s{2,}[-*]\s+(.*)/)) && list?.items.length) {
      list.items[list.items.length - 1].children.push(parseInline(m[1]));
    } else if (
      (m = line.match(/^[-*]\s+(.*)/)) ||
      (m = line.match(/^\d+[.)]\s+(.*)/))
    ) {
      const ordered = /^\d/.test(line);
      if (!list || list.ordered !== ordered) {
        list = { kind: 'list', ordered, items: [] };
        blocks.push(list);
      }
      list.items.push({ segments: parseInline(m[1]), children: [] });
    } else {
      list = null;
      blocks.push({ kind: 'paragraph', segments: parseInline(line.trim()) });
    }
  }
  return blocks;
};

// ─── Upload validation ───────────────────────────────────────────────────────

/** Mirrors tennisland-api limits (AI_COACH_MAX_VIDEO_MB, 2 s minimum). */
export const MAX_VIDEO_MB = 200;
export const MIN_VIDEO_SEC = 2;
/** The server's pose frame cap (1 h at 30 fps). */
export const MAX_FRAMES = 108000;

export interface PickedVideo {
  path: string;
  mime?: string | null;
  size?: number | null;
  /** Milliseconds (react-native-image-crop-picker). */
  duration?: number | null;
  filename?: string | null;
}

/** A problem with a picked video as an i18n key (+ interpolation values), or null. */
export interface VideoProblem {
  key: string;
  opts?: Record<string, number>;
}

export function validatePickedVideo(
  v: PickedVideo | null | undefined,
  sampleFps = 30,
): VideoProblem | null {
  if (!v?.path) return { key: 'ai_coach_err_choose' };
  const name = v.filename || v.path;
  if (
    v.mime &&
    !/^video\//.test(v.mime) &&
    !/\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(name)
  )
    return { key: 'ai_coach_err_not_video' };
  if (v.size && v.size > MAX_VIDEO_MB * 1024 * 1024)
    return { key: 'ai_coach_err_too_big', opts: { mb: MAX_VIDEO_MB } };
  const sec = v.duration ? v.duration / 1000 : null;
  if (sec != null && sec < MIN_VIDEO_SEC)
    return { key: 'ai_coach_too_short', opts: { sec: MIN_VIDEO_SEC } };
  if (sec != null && Math.ceil(sec * sampleFps) > MAX_FRAMES)
    return { key: 'ai_coach_err_too_long' };
  return null;
}

/** File name to send with the upload. */
export const videoFileName = (v: PickedVideo) =>
  (v.filename || v.path.split('/').pop() || 'video.mp4').replace(
    /[^\w.\- ]+/g,
    '_',
  );

// ─── Screen helpers ─────────────────────────────────────────────────────────

/** Techniques grouped by trend label. */
export function groupTechniques(techniques: AiCoachTrend[]) {
  const out: Record<TrendLabel, AiCoachTrend[]> = {
    progressed: [],
    stalled: [],
    regressed: [],
    new: [],
  };
  for (const x of techniques) out[x.trend]?.push(x);
  return out;
}

/** Plot geometry of the progress score chart (0–100 y axis, sessions spread on x). */
export function chartLayout(
  values: number[],
  width: number,
  height: number,
  pad = { top: 12, right: 16, bottom: 22, left: 30 },
) {
  const plotW = Math.max(1, width - pad.left - pad.right);
  const plotH = Math.max(1, height - pad.top - pad.bottom);
  const n = values.length;
  const x = (i: number) =>
    n <= 1 ? pad.left + plotW / 2 : pad.left + 12 + (i * (plotW - 24)) / (n - 1);
  const y = (v: number) =>
    pad.top + ((100 - Math.max(0, Math.min(100, v))) * plotH) / 100;
  return { x, y, pad, plotW, plotH };
}

/** The chips under the headline (same list and order as the web page). */
export function summaryChips(
  analysis: AiCoachAnalysis,
  t: (key: string, opts?: any) => string,
): string[] {
  const { result } = analysis;
  const s = result.summary;
  const sport = analysis.sport || result.sport || 'tennis';
  const word = shotWord(sport);
  const typeLabel = (type: string) =>
    result.strokeTypes.find(x => x.type === type)?.label || type;
  return [
    pluralize(s.strokeCount, word),
    ...Object.entries(s.byType).map(
      ([type, n]) => `${n} × ${typeLabel(type).toLowerCase()}`,
    ),
    t('ai_coach_chip_video', { sec: Math.round(s.durationSec) }),
    t('ai_coach_chip_rate', { n: s.strokesPerMinute, word }),
    t('ai_coach_chip_visible', { pct: Math.round(s.poseCoverage * 100) }),
    `${t(`ai_coach_${analysis.handedness}_handed`)}${
      analysis.handednessSource === 'member' ? ` ${t('ai_coach_your_choice')}` : ''
    }`,
    analysis.aiUsage
      ? t('ai_coach_chip_tokens', { tokens: formatTokens(analysis.aiUsage.totalTokens) })
      : null,
  ].filter((x): x is string => !!x);
}
