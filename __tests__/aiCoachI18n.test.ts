/**
 * Every AI Coach translation key used in the code exists in both locales (CLAUDE.md: new keys
 * go into en.json and da.json), including the keys built at runtime.
 */
import en from '../src/translation/lang/en.json';
import da from '../src/translation/lang/da.json';

// Node built-ins (the app's tsconfig has no Node types; jest runs from the repo root).
const fs = require('fs');
const path = require('path');
const ROOT: string = path.resolve('src');

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d: any) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return sources(p);
    return /\.tsx?$/.test(d.name) && !d.name.endsWith('.generated.ts') ? [p] : [];
  });
}

const files = [
  ...sources(path.join(ROOT, 'screens', 'aiCoach')),
  path.join(ROOT, 'screens', 'profile', 'index.tsx'),
];
const code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const staticKeys = Array.from(
  new Set(Array.from(code.matchAll(/['`](ai_coach(?:_[a-z_]+)?)['`]/g), m => m[1])),
);

/** Keys built from values at runtime (`ai_coach_${x}_…`). */
const dynamicKeys = [
  ...['right', 'left'].map(h => `ai_coach_${h}_handed`),
  ...['observed', 'inferred', 'not_observable'].flatMap(e => [
    `ai_coach_evidence_${e}`,
    `ai_coach_evidence_${e}_hint`,
  ]),
  ...['consistent', 'possible_violation', 'not_observable'].map(s => `ai_coach_rule_${s}`),
  ...['good', 'ok', 'needs_work', 'unknown'].map(s => `ai_coach_status_${s}`),
  ...['progressed', 'stalled', 'regressed', 'new'].map(s => `ai_coach_trend_${s}`),
  ...['sport_detection', 'feedback'].map(s => `ai_coach_usage_${s}`),
  ...['high', 'medium', 'low'].map(s => `ai_coach_confidence_${s}`),
];

/** Keys used with a `count` (i18next v3 plurals: `key` + `key_plural`). */
const pluralKeys = [
  'ai_coach_rules_show',
  'ai_coach_rules_hide',
  'ai_coach_new_checkpoints',
  'ai_coach_chart_label',
];

describe('AI Coach translations', () => {
  it('finds the keys used by the screens', () => {
    expect(staticKeys.length).toBeGreaterThan(100);
    expect(staticKeys).toContain('ai_coach');
  });

  it.each([
    ['en', en as Record<string, string>],
    ['da', da as Record<string, string>],
  ])('%s has every key, with a non-empty string', (_, dict) => {
    const missing = [...staticKeys, ...dynamicKeys, ...pluralKeys.map(k => `${k}_plural`)].filter(
      k => typeof dict[k] !== 'string' || !dict[k].trim(),
    );
    expect(missing).toEqual([]);
  });

  it('only uses interpolation variables the code passes (Danish may drop some)', () => {
    const vars = (s: string) => s.match(/{{\s*\w+\s*}}/g) ?? [];
    const unknown = Object.keys(en)
      .filter(k => k.startsWith('ai_coach'))
      .filter(k => {
        const allowed = new Set(vars((en as any)[k]));
        return vars((da as any)[k] ?? '').some(v => !allowed.has(v));
      });
    expect(unknown).toEqual([]);
  });

  it('labels the profile entry "AI Coach"', () => {
    expect((en as any).ai_coach).toBe('AI Coach');
  });
});
