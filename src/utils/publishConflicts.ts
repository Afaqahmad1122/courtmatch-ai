export interface PublishConflictItem {
  eventId?: number | null;
  date?: string | null;
  field?: string;
  message: string;
}

export const getSeriesConflicts = (
  conflicts: PublishConflictItem[],
  eventId: number,
): PublishConflictItem[] =>
  conflicts.filter(c => !c.eventId || c.eventId === eventId);

export const getPublishBlockMessage = (
  conflicts: PublishConflictItem[],
): string | null => {
  if (conflicts.length === 0) return null;
  const [first] = conflicts;
  return conflicts.length > 1
    ? `${first.message} (+${conflicts.length - 1} more)`
    : first.message;
};

export interface ConflictResolutionState {
  hasSport: boolean;
  hasDates: boolean;
}

const SPORT_REQUIRED = /\bsport\b.*\brequired\b/i;
const DATES_REQUIRED = /\bdates?\b.*\brequired\b/i;

export const filterUnresolvedConflicts = (
  conflicts: PublishConflictItem[],
  state: ConflictResolutionState,
): PublishConflictItem[] =>
  conflicts.filter(c => {
    if (state.hasSport && SPORT_REQUIRED.test(c.message)) return false;
    if (state.hasDates && DATES_REQUIRED.test(c.message)) return false;
    return true;
  });
