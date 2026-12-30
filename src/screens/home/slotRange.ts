type RangeSlot = {from: string; to: string; available?: boolean};

export const pickSlotRange = <T extends RangeSlot>(
  visibleSlots: T[],
  selected: T[],
  tapped: T,
  max?: number | null,
): T[] | null => {
  if (!selected.length) return [tapped];
  const ordered = [...visibleSlots].sort((a, b) => a.from.localeCompare(b.from));
  const indexOf = (slot: T) => ordered.findIndex(s => s.from === slot.from);
  const tappedIndex = indexOf(tapped);
  const firstIndex = indexOf(selected[0]);
  const lastIndex = indexOf(selected[selected.length - 1]);
  if (tappedIndex < 0 || firstIndex < 0 || lastIndex < 0) return null;
  const span = ordered.slice(
    Math.min(tappedIndex, firstIndex),
    Math.max(tappedIndex, lastIndex) + 1,
  );
  const selectedFrom = new Set(selected.map(s => s.from));
  const isContinuous = span.every(
    (slot, i) =>
      (slot.available || selectedFrom.has(slot.from)) &&
      (i === 0 || span[i - 1].to === slot.from),
  );
  if (!isContinuous) return null;
  if (max && span.length > max) return null;
  return span;
};

export const slotIndexAtPoint = (
  x: number,
  y: number,
  width: number,
  rowHeight: number,
  rowGap: number,
  columns: number,
  count: number,
): number => {
  if (width <= 0 || rowHeight <= 0 || columns <= 0 || x < 0 || y < 0 || x >= width) {
    return -1;
  }
  const pitch = rowHeight + rowGap;
  const offsetInRow = y % pitch;
  if (offsetInRow >= rowHeight) return -1;
  const index = Math.floor(y / pitch) * columns + Math.floor((x / width) * columns);
  return index < count ? index : -1;
};
