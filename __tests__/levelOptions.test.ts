import {compareLevelLabels} from '../src/utils/levelOptions';

const sorted = (labels: (string | undefined)[]) =>
  labels.map(label => ({label})).sort(compareLevelLabels).map(x => x.label);

describe('compareLevelLabels', () => {
  it('orders letter levels from A at the top', () => {
    expect(sorted(['E', 'D', 'C', 'B', 'A'])).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('orders numeric levels ascending', () => {
    expect(sorted(['4.5', '2.5', '3.0', '10', '3.5'])).toEqual(['2.5', '3.0', '3.5', '4.5', '10']);
  });

  it('orders numbers inside labels numerically, not alphabetically', () => {
    expect(sorted(['Level 10', 'Level 2', 'Level 1'])).toEqual(['Level 1', 'Level 2', 'Level 10']);
  });

  it('falls back to alphabetical when only one side has a number', () => {
    expect(sorted(['Pro', '3.0', 'Beginner'])).toEqual(['3.0', 'Beginner', 'Pro']);
  });

  it('is stable for equal numbers and handles missing labels', () => {
    expect(sorted(['3.0 B', '3.0 A'])).toEqual(['3.0 A', '3.0 B']);
    expect(sorted([undefined, 'A'])).toEqual([undefined, 'A']);
  });

  it('does not mutate ids: it sorts option objects only by label', () => {
    const opts = [
      {value: '5', label: 'E'},
      {value: '1', label: 'A'},
    ];
    expect(opts.sort(compareLevelLabels).map(o => o.value)).toEqual(['1', '5']);
  });
});
