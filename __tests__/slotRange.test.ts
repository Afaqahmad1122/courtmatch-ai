import {pickSlotRange} from '../src/screens/home/slotRange';

const mk = (from: string, to: string, available = true) => ({from, to, available});
const grid = [
  mk('11:00', '11:30'),
  mk('11:30', '12:00'),
  mk('12:00', '12:30', false),
  mk('12:30', '13:00'),
  mk('13:00', '13:30'),
  mk('13:30', '14:00'),
  mk('14:00', '14:30'),
  mk('14:30', '15:00'),
  mk('15:00', '15:30'),
];
const froms = (r: any[] | null) => (r ? r.map(s => s.from) : r);
const byFrom = (f: string) => grid.find(s => s.from === f)!;

describe('pickSlotRange', () => {
  it('selects just the tapped slot when nothing is selected', () => {
    expect(froms(pickSlotRange(grid, [], byFrom('13:00')))).toEqual(['13:00']);
  });

  it('fills the range forward to a later slot', () => {
    const out = pickSlotRange(grid, [byFrom('13:00')], byFrom('15:00'));
    expect(froms(out)).toEqual(['13:00', '13:30', '14:00', '14:30', '15:00']);
  });

  it('fills the range backward to an earlier slot', () => {
    const out = pickSlotRange(grid, [byFrom('15:00')], byFrom('13:00'));
    expect(froms(out)).toEqual(['13:00', '13:30', '14:00', '14:30', '15:00']);
  });

  it('still extends by one adjacent slot like before', () => {
    const out = pickSlotRange(grid, [byFrom('13:00')], byFrom('13:30'));
    expect(froms(out)).toEqual(['13:00', '13:30']);
  });

  it('extends an existing multi-slot selection in either direction', () => {
    const sel = [byFrom('13:00'), byFrom('13:30')];
    expect(froms(pickSlotRange(grid, sel, byFrom('14:30')))).toEqual(['13:00', '13:30', '14:00', '14:30']);
    expect(froms(pickSlotRange(grid, sel, byFrom('12:30')))).toEqual(['12:30', '13:00', '13:30']);
  });

  it('rejects a range that crosses an unavailable slot', () => {
    expect(pickSlotRange(grid, [byFrom('11:30')], byFrom('13:00'))).toBeNull();
  });

  it('rejects a range with a time gap (hidden slot in between)', () => {
    const gapped = grid.filter(s => s.from !== '14:00');
    expect(pickSlotRange(gapped, [byFrom('13:00')], byFrom('15:00'))).toBeNull();
  });

  it('respects the max number of slots', () => {
    expect(pickSlotRange(grid, [byFrom('13:00')], byFrom('15:00'), 4)).toBeNull();
    expect(froms(pickSlotRange(grid, [byFrom('13:00')], byFrom('15:00'), 5))).toHaveLength(5);
    expect(pickSlotRange(grid, [byFrom('13:00'), byFrom('13:30')], byFrom('14:00'), 2)).toBeNull();
  });

  it('ignores max when it is not set', () => {
    expect(pickSlotRange(grid, [byFrom('13:00')], byFrom('15:00'), null)).not.toBeNull();
    expect(pickSlotRange(grid, [byFrom('13:00')], byFrom('15:00'), undefined)).not.toBeNull();
  });

  it('keeps already selected unavailable slots (editing own reservation)', () => {
    const sel = [byFrom('12:00')];
    expect(froms(pickSlotRange(grid, sel, byFrom('12:30')))).toEqual(['12:00', '12:30']);
  });

  it('returns null when the tapped or selected slot is not visible', () => {
    const visible = grid.filter(s => s.from !== '13:00');
    expect(pickSlotRange(visible, [byFrom('13:30')], byFrom('13:00'))).toBeNull();
    expect(pickSlotRange(visible, [byFrom('13:00')], byFrom('14:00'))).toBeNull();
  });

  it('does not mutate its inputs', () => {
    const selected = [byFrom('13:00')];
    const copy = JSON.stringify(grid);
    pickSlotRange(grid, selected, byFrom('14:00'));
    expect(JSON.stringify(grid)).toBe(copy);
    expect(selected).toHaveLength(1);
  });
});

describe('slotIndexAtPoint', () => {
  const {slotIndexAtPoint} = require('../src/screens/home/slotRange');
  const at = (x: number, y: number, count = 7) =>
    slotIndexAtPoint(x, y, 200, 40, 8, 2, count);

  it('maps left and right columns', () => {
    expect(at(10, 10)).toBe(0);
    expect(at(150, 10)).toBe(1);
  });

  it('maps rows using height plus gap pitch', () => {
    expect(at(10, 48 + 5)).toBe(2);
    expect(at(150, 96 + 39)).toBe(5);
  });

  it('returns -1 inside the row gap', () => {
    expect(at(10, 44)).toBe(-1);
  });

  it('returns -1 outside bounds or past the last slot', () => {
    expect(at(-1, 10)).toBe(-1);
    expect(at(200, 10)).toBe(-1);
    expect(at(10, -5)).toBe(-1);
    expect(at(150, 144 + 5)).toBe(-1);
  });

  it('returns -1 for unmeasured layout', () => {
    expect(slotIndexAtPoint(10, 10, 0, 40, 8, 2, 4)).toBe(-1);
  });
});
