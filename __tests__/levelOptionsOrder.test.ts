import {
  compareLevelLabels,
  isLevelBefore,
  levelOptionsAtOrAfter,
} from '../src/utils/levelOptions';

const opts = (rows: [string, string][]) =>
  rows.map(([value, label]) => ({value, label})).sort(compareLevelLabels);

describe('ladder level range uses display order, not ids', () => {
  const reversedIds = opts([
    ['5', 'A'],
    ['4', 'B'],
    ['3', 'C'],
    ['2', 'D'],
    ['1', 'E'],
  ]);

  it('shows every level from A onward even when A has the highest id', () => {
    expect(levelOptionsAtOrAfter(reversedIds, '5').map(x => x.label)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('starts at the chosen level and keeps the rest', () => {
    expect(levelOptionsAtOrAfter(reversedIds, '3').map(x => x.label)).toEqual(['C', 'D', 'E']);
    expect(levelOptionsAtOrAfter(reversedIds, '1').map(x => x.label)).toEqual(['E']);
  });

  it('returns nothing when from is missing or unknown', () => {
    expect(levelOptionsAtOrAfter(reversedIds, undefined)).toEqual([]);
    expect(levelOptionsAtOrAfter(reversedIds, '999')).toEqual([]);
    expect(levelOptionsAtOrAfter([], '1')).toEqual([]);
  });

  it('works for numeric levels with ascending ids', () => {
    const numeric = opts([['10', '2.5'], ['11', '3.0'], ['12', '3.5']]);
    expect(levelOptionsAtOrAfter(numeric, '11').map(x => x.label)).toEqual(['3.0', '3.5']);
  });

  it('flags a To level that falls before the new From level', () => {
    expect(isLevelBefore(reversedIds, '5', '3')).toBe(true);
    expect(isLevelBefore(reversedIds, '1', '3')).toBe(false);
    expect(isLevelBefore(reversedIds, '3', '3')).toBe(false);
  });

  it('never flags when either level is unset or unknown', () => {
    expect(isLevelBefore(reversedIds, undefined, '3')).toBe(false);
    expect(isLevelBefore(reversedIds, '3', undefined)).toBe(false);
    expect(isLevelBefore(reversedIds, '999', '3')).toBe(false);
  });
});
