/** My Programs Upcoming/Past split: decided by the member's own occurrences, not the first occurrence's date. */
import fs from 'fs';
import path from 'path';
import {getProgramEndUnix, isProgramPast} from '../src/utils/programTabs';

const NOW = 1_000_000;
const ME = 7;
const me = [{userId: ME}];
const other = [{userId: 99}];
const occ = (id: number, end: number, userEvents: any[] = [], status = 1) => ({
  id,
  startDate: end - 3600,
  endDate: end,
  userEvents,
  status,
});

describe('isProgramPast', () => {
  it('keeps a standalone-occurrence program upcoming when I am enrolled in a future occurrence', () => {
    const program = {...occ(1, NOW - 100, other), recurring: 1, sessions: [occ(2, NOW + 100, other), occ(3, NOW + 200, me)]};
    expect(isProgramPast(program, NOW, ME)).toBe(false);
  });

  it('is past when all of my occurrences are over even if others are still ahead', () => {
    const program = {...occ(1, NOW - 100, me), recurring: 1, sessions: [occ(2, NOW + 100, other)]};
    expect(isProgramPast(program, NOW, ME)).toBe(true);
  });

  it('uses the latest of several enrolled occurrences', () => {
    const program = {...occ(1, NOW - 500, me), recurring: 1, sessions: [occ(2, NOW - 100, me), occ(3, NOW + 50, me)]};
    expect(isProgramPast(program, NOW, ME)).toBe(false);
  });

  it('ignores cancelled occurrences when a live enrolled one exists, falls back when only cancelled', () => {
    const live = {...occ(1, NOW - 100, me), recurring: 1, sessions: [occ(2, NOW + 100, me, 0), occ(3, NOW + 300, other)]};
    expect(isProgramPast(live, NOW, ME)).toBe(true);
    const onlyCancelled = {...occ(1, NOW - 100, other), recurring: 1, sessions: [occ(2, NOW + 100, me, 0)]};
    expect(isProgramPast(onlyCancelled, NOW, ME)).toBe(false);
  });

  it('session programs: program-level enrollment lasts until the last session', () => {
    const program = {...occ(1, NOW - 100, me), recurring: 2, sessions: [occ(2, NOW - 50), occ(3, NOW + 500)]};
    expect(isProgramPast(program, NOW, ME)).toBe(false);
    expect(isProgramPast({...program, sessions: [occ(2, NOW - 50), occ(3, NOW - 10)]}, NOW, ME)).toBe(true);
  });

  it('session programs: enrolled only in some sessions follows those sessions', () => {
    const program = {...occ(1, NOW - 100, other), recurring: 2, sessions: [occ(2, NOW - 50, me), occ(3, NOW + 500, other)]};
    expect(isProgramPast(program, NOW, ME)).toBe(true);
  });

  it('falls back to the whole program when the member is not found on any row', () => {
    const program = {...occ(1, NOW - 100), recurring: 1, sessions: [occ(2, NOW + 100)]};
    expect(isProgramPast(program, NOW, ME)).toBe(false);
    expect(isProgramPast(program, NOW)).toBe(false);
  });

  it('matches string user ids and tolerates missing or malformed data', () => {
    const program = {...occ(1, NOW - 100, [{userId: '7'}]), recurring: 1, sessions: [occ(2, NOW + 10, [{userId: '7'}])]};
    expect(isProgramPast(program, NOW, ME)).toBe(false);
    expect(isProgramPast({startDate: NOW - 5}, NOW, ME)).toBe(true);
    expect(isProgramPast({endDate: NOW + 5}, NOW, ME)).toBe(false);
    expect(isProgramPast({recurring: 1, sessions: [null, undefined], endDate: NOW - 1, userEvents: me}, NOW, ME)).toBe(true);
    expect(Number.isNaN(getProgramEndUnix({}, ME))).toBe(true);
  });

  it('keeps single and public programs on their own end date', () => {
    expect(isProgramPast({...occ(1, NOW - 1, me), recurring: 0}, NOW, ME)).toBe(true);
    expect(isProgramPast({...occ(1, NOW + 1, me), recurring: 3}, NOW, ME)).toBe(false);
    expect(isProgramPast({...occ(1, NOW), recurring: 0}, NOW, ME)).toBe(false);
  });
});

describe('home screens use the shared program tab rule', () => {
  const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  it.each(['src/screens/home/HomeListView.tsx', 'src/screens/home/index.tsx'])('%s', file => {
    const src = read(file);
    expect(src).toContain('isProgramPast(');
    expect(src).not.toMatch(/programSubTab[\s\S]{0,120}\(item\?\.endDate \?\? item\?\.startDate\)/);
  });
});
