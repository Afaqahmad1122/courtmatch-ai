import {
  filterLessonOverlaySlots,
  isLessonOverlayFilterActive,
} from '../src/screens/home/lessonOverlaySlots';

const mk = (from: string, to: string) => ({from, to});
const slots = [
  mk('10:30', '11:00'),
  mk('11:00', '11:30'),
  mk('11:30', '12:00'),
  mk('12:00', '12:30'),
  mk('12:30', '13:00'),
  mk('15:00', '15:30'),
];

describe('isLessonOverlayFilterActive', () => {
  it('is on only for the overlay + lesson tab on a new reservation', () => {
    expect(isLessonOverlayFilterActive(true, true, false)).toBe(true);
    expect(isLessonOverlayFilterActive(false, true, false)).toBe(false);
    expect(isLessonOverlayFilterActive(true, false, false)).toBe(false);
    expect(isLessonOverlayFilterActive(true, true, true)).toBe(false);
  });
});

describe('filterLessonOverlaySlots', () => {
  it('keeps only slots fully inside an instructor window', () => {
    const out = filterLessonOverlaySlots(slots, [{start: '11:00', end: '12:00'}]);
    expect(out.map(s => s.from)).toEqual(['11:00', '11:30']);
  });

  it('merges several windows and drops slots between them', () => {
    const out = filterLessonOverlaySlots(slots, [
      {start: '11:00', end: '12:00'},
      {start: '15:00', end: '16:00'},
    ]);
    expect(out.map(s => s.from)).toEqual(['11:00', '11:30', '15:00']);
  });

  it('drops a slot that only partly overlaps a window', () => {
    const out = filterLessonOverlaySlots(slots, [{start: '11:15', end: '12:00'}]);
    expect(out.map(s => s.from)).toEqual(['11:30']);
  });

  it('keeps an already selected slot even outside every window', () => {
    const out = filterLessonOverlaySlots(slots, [{start: '11:00', end: '11:30'}], ['15:00']);
    expect(out.map(s => s.from)).toEqual(['11:00', '15:00']);
  });

  it('does not filter without windows (court changed, none passed, empty)', () => {
    expect(filterLessonOverlaySlots(slots, null)).toBe(slots);
    expect(filterLessonOverlaySlots(slots, undefined)).toBe(slots);
    expect(filterLessonOverlaySlots(slots, [])).toBe(slots);
  });

  it('returns nothing when windows exist but cover no slot', () => {
    expect(filterLessonOverlaySlots(slots, [{start: '18:00', end: '19:00'}])).toEqual([]);
  });

  it('treats an end of 00:00 as end of day', () => {
    const late = [mk('23:00', '23:30'), mk('23:30', '00:00')];
    const out = filterLessonOverlaySlots(late, [{start: '23:00', end: '00:00'}]);
    expect(out).toEqual(late);
  });

  it('handles an empty slot list and keeps order and identity', () => {
    expect(filterLessonOverlaySlots([], [{start: '11:00', end: '12:00'}])).toEqual([]);
    const out = filterLessonOverlaySlots(slots, [{start: '10:30', end: '13:00'}]);
    expect(out[0]).toBe(slots[0]);
    expect(out.map(s => s.from)).toEqual(['10:30', '11:00', '11:30', '12:00', '12:30']);
  });

  it('does not mutate its inputs', () => {
    const windows = [{start: '11:00', end: '12:00'}];
    const keep = ['15:00'];
    filterLessonOverlaySlots(slots, windows, keep);
    expect(slots).toHaveLength(6);
    expect(windows).toEqual([{start: '11:00', end: '12:00'}]);
    expect(keep).toEqual(['15:00']);
  });
});
