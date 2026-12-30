/** Guest add is offered only when the club needs passes and the member has none left. */
import {canAddGuests} from '../src/screens/checkins/guestPassAccess';

describe('canAddGuests', () => {
  it('allows guests when the member has passes under pass mode', () => {
    expect(canAddGuests(1, 3)).toBe(true);
    expect(canAddGuests('1', '2')).toBe(true);
    expect(canAddGuests(1, 1)).toBe(true);
  });

  it('blocks guests when the member has no passes under pass mode', () => {
    expect(canAddGuests(1, 0)).toBe(false);
    expect(canAddGuests('1', '0')).toBe(false);
    expect(canAddGuests(1, -1)).toBe(false);
  });

  it('does not gate other guest modes', () => {
    for (const mode of [0, 2, undefined, null, '']) {
      expect(canAddGuests(mode, 0)).toBe(true);
    }
  });

  it('fails open when the pass count is missing or unreadable', () => {
    for (const count of [undefined, null, '', 'abc', NaN]) {
      expect(canAddGuests(1, count)).toBe(true);
    }
  });
});

describe('canAddGuests edge cases', () => {
  it('treats numeric strings with decimals or whitespace as numbers', () => {
    expect(canAddGuests(1, '0.0')).toBe(false);
    expect(canAddGuests(1, ' 0 ')).toBe(false);
    expect(canAddGuests(' 1 ', 0)).toBe(false);
    expect(canAddGuests(1, '1.5')).toBe(true);
  });

  it('treats a fractional or infinite count as usable only when positive', () => {
    expect(canAddGuests(1, 0.5)).toBe(true);
    expect(canAddGuests(1, Infinity)).toBe(true);
    expect(canAddGuests(1, -Infinity)).toBe(true);
  });

  it('is stable for repeated calls with the same input', () => {
    expect(canAddGuests(1, 0)).toBe(canAddGuests(1, 0));
    expect(canAddGuests(1, 4)).toBe(canAddGuests(1, 4));
  });
});
