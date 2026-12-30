const LEVEL_NUMBER_RE = /-?\d+(\.\d+)?/;

const levelNumber = (label: unknown): number => {
  const match = String(label ?? '').match(LEVEL_NUMBER_RE);
  return match ? parseFloat(match[0]) : NaN;
};

export const compareLevelLabels = (
  a: {label?: string},
  b: {label?: string},
): number => {
  const aNum = levelNumber(a.label);
  const bNum = levelNumber(b.label);
  if (!isNaN(aNum) && !isNaN(bNum) && aNum !== bNum) return aNum - bNum;
  return String(a.label ?? '').localeCompare(String(b.label ?? ''));
};

export const levelOptionsAtOrAfter = <T extends {value: string}>(
  sortedOptions: T[],
  fromValue?: string | null,
): T[] => {
  const index = sortedOptions.findIndex(x => x.value === fromValue);
  return index === -1 ? [] : sortedOptions.slice(index);
};

export const isLevelBefore = <T extends {value: string}>(
  sortedOptions: T[],
  value?: string | null,
  fromValue?: string | null,
): boolean => {
  const valueIndex = sortedOptions.findIndex(x => x.value === value);
  const fromIndex = sortedOptions.findIndex(x => x.value === fromValue);
  return valueIndex !== -1 && fromIndex !== -1 && valueIndex < fromIndex;
};
