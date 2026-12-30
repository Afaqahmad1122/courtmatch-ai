export type LessonWindow = {start: string; end: string};

const toMinutes = (value: string, isEnd = false) => {
  const [h, m] = String(value).split(':').map(Number);
  const minutes = (h || 0) * 60 + (m || 0);
  return isEnd && minutes === 0 ? 24 * 60 : minutes;
};

export const isLessonOverlayFilterActive = (
  fromOverlay: boolean,
  isLessonTab: boolean,
  hasItem: boolean,
) => fromOverlay && isLessonTab && !hasItem;

export const filterLessonOverlaySlots = <T extends {from: string; to: string}>(
  slots: T[],
  windows: LessonWindow[] | null | undefined,
  keepStarts: string[] = [],
): T[] => {
  if (!windows?.length) return slots;
  const ranges = windows.map(w => [toMinutes(w.start), toMinutes(w.end, true)]);
  return slots.filter(slot => {
    if (keepStarts.includes(slot.from)) return true;
    const from = toMinutes(slot.from);
    const to = toMinutes(slot.to, true);
    return ranges.some(([start, end]) => from >= start && to <= end);
  });
};
