import {maxReachableStepIndex} from '../src/utils/tournamentSteps';

const base = {
  stepCount: 6,
  currentIndex: 0,
  hasEvent: false,
  isCreate: true,
  formatChosen: false,
  formatChanged: false,
};

describe('maxReachableStepIndex', () => {
  it('only allows the format step before a format is chosen in create mode', () => {
    expect(maxReachableStepIndex(base)).toBe(0);
  });

  it('allows info once a format is chosen but the event is not created yet', () => {
    expect(maxReachableStepIndex({...base, formatChosen: true})).toBe(1);
    expect(maxReachableStepIndex({...base, formatChosen: true, currentIndex: 1})).toBe(1);
  });

  it('allows every step once the event exists', () => {
    expect(maxReachableStepIndex({...base, hasEvent: true, formatChosen: true})).toBe(5);
    expect(maxReachableStepIndex({...base, hasEvent: true, isCreate: false, currentIndex: 3})).toBe(5);
  });

  it('locks forward steps while an unsaved format change is pending on an existing event', () => {
    expect(
      maxReachableStepIndex({...base, hasEvent: true, isCreate: false, formatChosen: true, formatChanged: true}),
    ).toBe(0);
  });

  it('does not lock other steps because of a format difference', () => {
    expect(
      maxReachableStepIndex({
        ...base,
        hasEvent: true,
        isCreate: false,
        formatChosen: true,
        formatChanged: true,
        currentIndex: 2,
      }),
    ).toBe(5);
  });

  it('keeps create mode unlocked after the event is created', () => {
    expect(
      maxReachableStepIndex({...base, hasEvent: true, isCreate: true, formatChosen: true, formatChanged: true}),
    ).toBe(5);
  });

  it('never exceeds the number of steps and handles an empty list', () => {
    expect(maxReachableStepIndex({...base, stepCount: 1, formatChosen: true})).toBe(0);
    expect(maxReachableStepIndex({...base, stepCount: 0, hasEvent: true})).toBe(0);
  });

  it('works with the longer calcutta and playoff step lists', () => {
    expect(maxReachableStepIndex({...base, stepCount: 8, hasEvent: true})).toBe(7);
  });
});
