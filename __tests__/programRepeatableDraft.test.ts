import {
  isRepeatableDraftProgram,
  resolveRecurringFlag,
} from '../src/utils/programRecurrence';

const draft = {status: 2, recurring: 0, parentId: null, recurrenceRule: null};

describe('isRepeatableDraftProgram', () => {
  it('accepts a plain duplicated draft', () => {
    expect(isRepeatableDraftProgram(draft)).toBe(true);
  });

  it('accepts string status and missing optional fields', () => {
    expect(isRepeatableDraftProgram({status: '2'})).toBe(true);
    expect(isRepeatableDraftProgram({status: '2', daysOfWeek: []})).toBe(true);
  });

  it.each([1, 0, null, undefined, '', 3, 'draft'])(
    'rejects non-draft status %p',
    status => {
      expect(isRepeatableDraftProgram({...draft, status})).toBe(false);
    },
  );

  it.each([2, 3, '2', '3'])('rejects recurring=%p', recurring => {
    expect(isRepeatableDraftProgram({...draft, recurring})).toBe(false);
  });

  it.each([0, 1, null, undefined, '0'])('allows recurring=%p', recurring => {
    expect(isRepeatableDraftProgram({...draft, recurring})).toBe(true);
  });

  it('rejects drafts that belong to a series', () => {
    expect(isRepeatableDraftProgram({...draft, parentId: 10})).toBe(false);
  });

  it('rejects drafts that already have a recurrence rule', () => {
    expect(
      isRepeatableDraftProgram({...draft, recurrenceRule: {frequency: 'week'}}),
    ).toBe(false);
    expect(
      isRepeatableDraftProgram({...draft, recurrenceRule: '{"frequency":"day"}'}),
    ).toBe(false);
  });

  it('rejects drafts with daysOfWeek', () => {
    expect(isRepeatableDraftProgram({...draft, daysOfWeek: [1, 3]})).toBe(
      false,
    );
  });

  it('ignores non-array daysOfWeek', () => {
    expect(isRepeatableDraftProgram({...draft, daysOfWeek: 'x'})).toBe(true);
  });

  it.each([null, undefined, 0, '', false])('rejects empty event %p', event => {
    expect(isRepeatableDraftProgram(event)).toBe(false);
  });
});

describe('resolveRecurringFlag', () => {
  const base = {
    isEdit: true,
    currentRecurring: 0,
    isRepeatableDraft: false,
    hasRecurrenceRule: false,
  };

  it('always returns 1 on create', () => {
    expect(resolveRecurringFlag({...base, isEdit: false})).toBe(1);
    expect(
      resolveRecurringFlag({...base, isEdit: false, currentRecurring: 0}),
    ).toBe(1);
  });

  it('turns a repeatable draft into a series once a rule exists', () => {
    expect(
      resolveRecurringFlag({
        ...base,
        isRepeatableDraft: true,
        hasRecurrenceRule: true,
      }),
    ).toBe(1);
  });

  it('keeps a repeatable draft single when Repeat is none', () => {
    expect(
      resolveRecurringFlag({...base, isRepeatableDraft: true}),
    ).toBe(0);
  });

  it('never converts a non-draft single event even with a rule', () => {
    expect(resolveRecurringFlag({...base, hasRecurrenceRule: true})).toBe(0);
  });

  it('preserves an existing recurring series on edit', () => {
    expect(resolveRecurringFlag({...base, currentRecurring: 1})).toBe(1);
    expect(resolveRecurringFlag({...base, currentRecurring: '1'})).toBe(1);
  });

  it.each([undefined, null, 'x', 2, 3])(
    'falls back to 0 for recurring=%p on edit',
    currentRecurring => {
      expect(resolveRecurringFlag({...base, currentRecurring})).toBe(0);
    },
  );
});
