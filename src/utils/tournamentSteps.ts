export type ReachableStepsInput = {
  stepCount: number;
  currentIndex: number;
  hasEvent: boolean;
  isCreate: boolean;
  formatChosen: boolean;
  formatChanged: boolean;
};

export const maxReachableStepIndex = ({
  stepCount,
  currentIndex,
  hasEvent,
  isCreate,
  formatChosen,
  formatChanged,
}: ReachableStepsInput): number => {
  const last = Math.max(stepCount - 1, 0);
  if (currentIndex === 0 && !isCreate && formatChanged) return 0;
  if (hasEvent) return last;
  return Math.min(formatChosen ? 1 : 0, last);
};
