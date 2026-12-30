// Pure helpers for Calcutta pairing selection — ported from the web TeamsTable /
// CalcuttaPairingsModal so the mobile flow produces identical pairing labels.

export interface GenderConfig {
  Men: number;
  Women: number;
  Mixed: number;
}

export interface PairEntry {
  gender: 'Men' | 'Women' | 'Mixed';
  label: string;
}

export const GENDER_COLORS: Record<
  'Men' | 'Women' | 'Mixed',
  {bg: string; text: string; dot: string}
> = {
  Men: {bg: '#ECF7FF', text: '#007CD5', dot: '#149DFF'},
  Women: {bg: '#FEEEFF', text: '#AB00B6', dot: '#F43CFF'},
  Mixed: {bg: '#F5F5FF', text: '#504AFF', dot: '#736EFF'},
};

export function buildAllPairs(
  m: number,
  f: number,
  genderCode?: string,
): PairEntry[] {
  const pairs: PairEntry[] = [];
  const includeMen = !genderCode || genderCode === 'M' || genderCode === 'A';
  const includeWomen = !genderCode || genderCode === 'F' || genderCode === 'A';
  const includeMixed = !genderCode || genderCode === 'A';

  if (includeMen) {
    for (let i = 1; i <= m; i++)
      for (let j = i + 1; j <= m; j++)
        pairs.push({gender: 'Men', label: `M${i}M${j}`});
  }
  if (includeWomen) {
    for (let i = 1; i <= f; i++)
      for (let j = i + 1; j <= f; j++)
        pairs.push({gender: 'Women', label: `F${i}F${j}`});
  }
  if (includeMixed) {
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= f; j++)
        pairs.push({gender: 'Mixed', label: `M${i}F${j}`});
  }
  return pairs;
}

export function getPlayers(label: string): string[] {
  return label.match(/[MF]\d+/g) ?? [];
}

export function getUnbalancedPlayers(
  allPairs: PairEntry[],
  selectedLabels: Set<string>,
): string[] {
  const freq: Record<string, number> = {};
  allPairs.forEach(({label}) => {
    if (!selectedLabels.has(label)) return;
    getPlayers(label).forEach(p => {
      freq[p] = (freq[p] ?? 0) + 1;
    });
  });
  const counts = Object.values(freq);
  if (counts.length === 0) return [];
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  return Object.entries(freq)
    .filter(([, c]) => c < avg - 1)
    .map(([p]) => p);
}
