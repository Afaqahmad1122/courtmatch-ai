/**
 * AI Coach formatting helpers — same cases as the web app's aiCoachFormat.test.ts, plus the
 * mobile-only upload checks and screen helpers.
 */
// theme.ts pulls DefaultTheme from React Navigation (ESM, not transformed by the jest preset).
jest.mock('@react-navigation/native', () => ({ DefaultTheme: { colors: {} } }));
import {
  EVIDENCE_LABEL,
  MAX_FRAMES,
  RULE_STATUS_LABEL,
  SCORE_COLOR,
  STATUS_LABEL,
  STATUS_PILL,
  chartLayout,
  formatChange,
  formatClipTime,
  formatConfidence,
  formatTokens,
  groupTechniques,
  parseCoachMarkdown,
  parseInline,
  pluralize,
  scoreTone,
  shotWord,
  sportLabel,
  strokeLabel,
  summaryChips,
  validatePickedVideo,
  videoFileName,
} from '../src/screens/aiCoach/aiCoachFormat';
import type {
  AiCoachAnalysis,
  AiCoachTrend,
} from '../src/screens/aiCoach/types';

describe('formatClipTime', () => {
  it('formats seconds as m:ss.t', () => {
    expect(formatClipTime(0)).toBe('0:00.0');
    expect(formatClipTime(75.34)).toBe('1:15.3');
    expect(formatClipTime(-3)).toBe('0:00.0');
  });
});

describe('pluralize', () => {
  it('adds an s except for one', () => {
    expect(pluralize(1, 'stroke')).toBe('1 stroke');
    expect(pluralize(3, 'forehand')).toBe('3 forehands');
    expect(pluralize(0, 'serve')).toBe('0 serves');
  });
});

describe('scoreTone', () => {
  it('buckets scores into tones', () => {
    expect(scoreTone(92)).toBe('good');
    expect(scoreTone(80)).toBe('good');
    expect(scoreTone(65)).toBe('ok');
    expect(scoreTone(40)).toBe('bad');
    expect(scoreTone(null)).toBe('none');
  });

  it('maps every tone and status to a theme color', () => {
    for (const c of Object.values(SCORE_COLOR)) expect(c).toMatch(/^#/);
    expect(Object.keys(STATUS_LABEL).sort()).toEqual(
      Object.keys(STATUS_PILL).sort(),
    );
  });
});

describe('parseInline', () => {
  it('splits bold and italic runs', () => {
    expect(parseInline('A **bold** and *italic* word')).toEqual([
      { text: 'A ' },
      { text: 'bold', bold: true },
      { text: ' and ' },
      { text: 'italic', italic: true },
      { text: ' word' },
    ]);
  });
});

describe('parseCoachMarkdown', () => {
  const summary = [
    'We analyzed **3 strokes** (2 forehands, 1 backhand) over 7 seconds.',
    '',
    '### What you are doing well',
    '- **Forehand: Solid leg loading** — Good athletic base.',
    '',
    '### Top things to work on',
    '1. **Forehand: Turn your shoulders** (50% of strokes) — Very little rotation.',
    '   - *Drill:* Unit-turn drill.',
    '2. **Backhand: Hit the ball earlier** (100% of strokes) — Contact looks late.',
  ].join('\n');

  it('parses paragraphs, headings and nested lists', () => {
    const blocks = parseCoachMarkdown(summary);
    expect(blocks.map(b => b.kind)).toEqual([
      'paragraph',
      'heading',
      'list',
      'heading',
      'list',
    ]);
    const fixes = blocks[4] as Extract<(typeof blocks)[number], { kind: 'list' }>;
    expect(fixes.ordered).toBe(true);
    expect(fixes.items).toHaveLength(2);
    expect(fixes.items[0].children).toEqual([
      [{ text: 'Drill:', italic: true }, { text: ' Unit-turn drill.' }],
    ]);
  });

  it('keeps HTML as plain text', () => {
    expect(parseCoachMarkdown('<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'paragraph', segments: [{ text: '<img src=x onerror=alert(1)>' }] },
    ]);
  });

  it('handles empty input', () => {
    expect(parseCoachMarkdown('')).toEqual([]);
    expect(parseCoachMarkdown(undefined)).toEqual([]);
  });
});

describe('sport helpers', () => {
  it('labels sports, treating sessions without a sport as tennis', () => {
    expect(sportLabel('pickleball')).toBe('Pickleball');
    expect(sportLabel('tennis')).toBe('Tennis');
    expect(sportLabel(undefined)).toBe('Tennis');
  });
  it("uses each sport's own word for a swing", () => {
    expect(shotWord('pickleball')).toBe('shot');
    expect(shotWord('tennis')).toBe('stroke');
  });
  it('formats detection confidence as a clamped percentage', () => {
    expect(formatConfidence(0.973)).toBe('97%');
    expect(formatConfidence(1.4)).toBe('100%');
    expect(formatConfidence(null)).toBe('—');
  });
  it("prefers the server's stroke label, falling back to the type", () => {
    expect(strokeLabel({ type: 'soft', label: 'Soft shot (dink / drop / reset)' })).toBe(
      'Soft shot (dink / drop / reset)',
    );
    expect(strokeLabel({ type: 'forehand' })).toBe('Forehand');
  });
  it('has labels for every evidence level and rule status', () => {
    expect(Object.keys(EVIDENCE_LABEL).sort()).toEqual([
      'inferred',
      'not_observable',
      'observed',
    ]);
    expect(RULE_STATUS_LABEL.possible_violation).toBe('Possible violation');
    expect(RULE_STATUS_LABEL.not_observable).toMatch(/Can't tell/);
  });
});

describe('formatTokens', () => {
  it('formats token counts with thousands separators', () => {
    expect(formatTokens(12345)).toBe('12,345');
    expect(formatTokens(1234567)).toBe('1,234,567');
    expect(formatTokens(0)).toBe('0');
    expect(formatTokens(null)).toBe('—');
  });
});

describe('formatChange (trend badge)', () => {
  it('keeps a decimal below 10 so +4.8 never reads as +5', () => {
    expect(formatChange(4.8)).toBe('+4.8');
    expect(formatChange(-5)).toBe('−5');
    expect(formatChange(12.4)).toBe('+12');
    expect(formatChange(0)).toBe('±0');
  });
});

describe('validatePickedVideo', () => {
  const ok = { path: '/tmp/a.mp4', mime: 'video/mp4', size: 5e6, duration: 12000 };

  it('accepts a normal clip', () => {
    expect(validatePickedVideo(ok)).toBeNull();
  });
  it('asks for a video when nothing is picked', () => {
    expect(validatePickedVideo(null)?.key).toBe('ai_coach_err_choose');
  });
  it('rejects files that are not videos', () => {
    expect(
      validatePickedVideo({ ...ok, path: '/tmp/a.jpg', mime: 'image/jpeg' })?.key,
    ).toBe('ai_coach_err_not_video');
  });
  it('rejects files over the upload limit', () => {
    expect(validatePickedVideo({ ...ok, size: 250 * 1024 * 1024 })).toEqual({
      key: 'ai_coach_err_too_big',
      opts: { mb: 200 },
    });
  });
  it('rejects clips shorter than 2 seconds', () => {
    expect(validatePickedVideo({ ...ok, duration: 1500 })?.key).toBe(
      'ai_coach_too_short',
    );
  });
  it('rejects clips over the frame cap at the chosen detail', () => {
    const sec = MAX_FRAMES / 60 + 10;
    expect(validatePickedVideo({ ...ok, duration: sec * 1000 }, 60)?.key).toBe(
      'ai_coach_err_too_long',
    );
    expect(validatePickedVideo({ ...ok, duration: sec * 1000 }, 15)).toBeNull();
  });
  it('lets the server decide when the duration is unknown', () => {
    expect(validatePickedVideo({ ...ok, duration: null })).toBeNull();
  });
});

describe('videoFileName', () => {
  it('uses the picked name, or the path, with unsafe characters replaced', () => {
    expect(videoFileName({ path: '/x/IMG_1.MOV', filename: 'My clip #1.mov' })).toBe(
      'My clip _1.mov',
    );
    expect(videoFileName({ path: '/x/y/IMG_2.mp4' })).toBe('IMG_2.mp4');
  });
});

const trend = (key: string, t: AiCoachTrend['trend']): AiCoachTrend => ({
  key,
  label: key,
  kind: 'technique',
  points: [],
  sessions: 2,
  first: 50,
  latest: 60,
  best: 60,
  baseline: 50,
  recent: 60,
  change: 10,
  trend: t,
  early: true,
});

describe('groupTechniques', () => {
  it('groups checkpoints by trend, keeping order', () => {
    const g = groupTechniques([
      trend('a', 'progressed'),
      trend('b', 'regressed'),
      trend('c', 'progressed'),
      trend('d', 'new'),
    ]);
    expect(g.progressed.map(x => x.key)).toEqual(['a', 'c']);
    expect(g.regressed.map(x => x.key)).toEqual(['b']);
    expect(g.stalled).toEqual([]);
    expect(g.new.map(x => x.key)).toEqual(['d']);
  });
});

describe('chartLayout', () => {
  it('maps 0–100 to the plot height (100 at the top) and clamps', () => {
    const { y, pad, plotH } = chartLayout([10, 90], 300, 200);
    expect(y(100)).toBe(pad.top);
    expect(y(0)).toBe(pad.top + plotH);
    expect(y(150)).toBe(y(100));
    expect(y(-5)).toBe(y(0));
  });
  it('spreads sessions left to right, centering a single one', () => {
    const many = chartLayout([1, 2, 3], 300, 200);
    expect(many.x(0)).toBeLessThan(many.x(1));
    expect(many.x(1)).toBeLessThan(many.x(2));
    expect(many.x(2)).toBeLessThanOrEqual(300 - many.pad.right);
    const one = chartLayout([1], 300, 200);
    expect(one.x(0)).toBeCloseTo(one.pad.left + one.plotW / 2);
  });
});

describe('summaryChips', () => {
  const t = (key: string, opts?: any) =>
    `${key}${opts ? JSON.stringify(opts) : ''}`;
  const analysis = {
    sport: 'pickleball',
    handedness: 'left',
    handednessSource: 'member',
    aiUsage: { totalTokens: 1234, inputTokens: 1000, outputTokens: 234, calls: [] },
    result: {
      sport: 'pickleball',
      summary: {
        strokeCount: 3,
        byType: { dink: 2, serve: 1 },
        durationSec: 41.6,
        strokesPerMinute: 4.3,
        poseCoverage: 0.915,
      },
      strokeTypes: [{ type: 'dink', label: 'Dink' }],
    },
  } as unknown as AiCoachAnalysis;

  it('lists the same chips as the web header, in order', () => {
    expect(summaryChips(analysis, t)).toEqual([
      '3 shots',
      '2 × dink',
      '1 × serve',
      'ai_coach_chip_video{"sec":42}',
      'ai_coach_chip_rate{"n":4.3,"word":"shot"}',
      'ai_coach_chip_visible{"pct":92}',
      'ai_coach_left_handed ai_coach_your_choice',
      'ai_coach_chip_tokens{"tokens":"1,234"}',
    ]);
  });

  it('leaves out the token chip for sessions without usage tracking', () => {
    const chips = summaryChips({ ...analysis, aiUsage: null, handednessSource: 'detected' }, t);
    expect(chips.some(c => c.startsWith('ai_coach_chip_tokens'))).toBe(false);
    expect(chips).toContain('ai_coach_left_handed');
  });
});
