const endOf = (row: any): number => Number(row?.endDate ?? row?.startDate);

const isMine = (row: any, userId: number): boolean =>
  Array.isArray(row?.userEvents) && row.userEvents.some((u: any) => Number(u?.userId) === userId);

const latest = (rows: any[]): number => {
  const ends = rows.map(endOf).filter(Number.isFinite);
  return ends.length ? Math.max(...ends) : NaN;
};

/** Unix end of the program's last relevant occurrence: the member's own occurrences for standalone ones, else the whole program. */
export const getProgramEndUnix = (program: any, userId?: number): number => {
  const sessions = (program?.sessions ?? []).filter(Boolean);
  const rows = [program, ...sessions];
  const live = rows.filter(r => String(r?.status) !== '0');
  const recurring = Number(program?.recurring);
  if (userId != null && (recurring === 1 || recurring === 2)) {
    const programLevel = recurring === 2 && isMine(program, userId);
    if (!programLevel) {
      const mine = live.filter(r => isMine(r, userId));
      const ownEnd = latest(mine.length ? mine : rows.filter(r => isMine(r, userId)));
      if (Number.isFinite(ownEnd)) {
        return ownEnd;
      }
    }
  }
  const end = latest(live.length ? live : rows);
  return Number.isFinite(end) ? end : endOf(program);
};

export const isProgramPast = (program: any, nowUnix: number, userId?: number): boolean =>
  getProgramEndUnix(program, userId) < nowUnix;
