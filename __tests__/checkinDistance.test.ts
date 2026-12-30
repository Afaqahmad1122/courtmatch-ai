import {
  getCheckinDistanceMiles,
  isWithinCheckinDistance,
  resolveCheckinDistanceLimit,
} from '../src/utils/checkinDistance';

const CLUB = {lat: 32.734032, lon: -97.108};
const milesAtOffset = (latOffset: number) =>
  getCheckinDistanceMiles(CLUB.lat + latOffset, CLUB.lon, CLUB.lat, CLUB.lon) as number;

describe('getCheckinDistanceMiles', () => {
  it('is zero at the club', () => {
    expect(getCheckinDistanceMiles(CLUB.lat, CLUB.lon, CLUB.lat, CLUB.lon)).toBe(0);
  });

  it('measures roughly 0.5 mile for 0.0072 degrees of latitude', () => {
    const miles = milesAtOffset(0.0072);
    expect(miles).toBeGreaterThan(0.49);
    expect(miles).toBeLessThan(0.5);
  });

  it('accepts numeric strings as returned by the API', () => {
    const fromStrings = getCheckinDistanceMiles(
      String(CLUB.lat + 0.0072),
      String(CLUB.lon),
      String(CLUB.lat),
      String(CLUB.lon),
    );
    expect(fromStrings).toBeCloseTo(milesAtOffset(0.0072), 6);
  });

  it.each([
    [undefined, CLUB.lon, CLUB.lat, CLUB.lon],
    [null, CLUB.lon, CLUB.lat, CLUB.lon],
    ['', CLUB.lon, CLUB.lat, CLUB.lon],
    [CLUB.lat, 'abc', CLUB.lat, CLUB.lon],
    [CLUB.lat, CLUB.lon, undefined, CLUB.lon],
    [CLUB.lat, CLUB.lon, CLUB.lat, ''],
    [NaN, CLUB.lon, CLUB.lat, CLUB.lon],
  ])('returns null for a missing or invalid coordinate (%p, %p, %p, %p)', (a, b, c, d) => {
    expect(getCheckinDistanceMiles(a, b, c, d)).toBeNull();
  });
});

describe('resolveCheckinDistanceLimit', () => {
  it('defaults to half a mile when unset or invalid', () => {
    expect(resolveCheckinDistanceLimit(undefined)).toBe(0.5);
    expect(resolveCheckinDistanceLimit(null)).toBe(0.5);
    expect(resolveCheckinDistanceLimit('')).toBe(0.5);
    expect(resolveCheckinDistanceLimit('abc')).toBe(0.5);
    expect(resolveCheckinDistanceLimit(-1)).toBe(0.5);
  });

  it('parses numbers and numeric strings, keeping an explicit zero', () => {
    expect(resolveCheckinDistanceLimit(2)).toBe(2);
    expect(resolveCheckinDistanceLimit('1.5')).toBe(1.5);
    expect(resolveCheckinDistanceLimit('0')).toBe(0);
  });
});

describe('isWithinCheckinDistance', () => {
  it('allows inside, allows exactly at the limit, blocks just outside', () => {
    expect(isWithinCheckinDistance(0.2, 0.5)).toBe(true);
    expect(isWithinCheckinDistance(0.5, 0.5)).toBe(true);
    expect(isWithinCheckinDistance(0.5000001, 0.5)).toBe(false);
    expect(isWithinCheckinDistance(3, 0.5)).toBe(false);
  });

  it('does not round a slightly-outside distance into the allowed range', () => {
    expect(isWithinCheckinDistance(0.504, 0.5)).toBe(false);
    expect(isWithinCheckinDistance(0.5049, 0.5)).toBe(false);
  });

  it('follows the real geometry on both sides of the boundary', () => {
    const limit = 0.5;
    expect(isWithinCheckinDistance(milesAtOffset(0.0072), limit)).toBe(true);
    expect(isWithinCheckinDistance(milesAtOffset(0.0073), limit)).toBe(false);
    expect(isWithinCheckinDistance(milesAtOffset(-0.0073), limit)).toBe(false);
  });

  it('blocks when the location is unknown unless explicitly allowed', () => {
    expect(isWithinCheckinDistance(null, 0.5)).toBe(false);
    expect(isWithinCheckinDistance(null, 0.5, false)).toBe(false);
    expect(isWithinCheckinDistance(null, 0.5, true)).toBe(true);
  });

  it('only allows zero distance when the limit is zero', () => {
    expect(isWithinCheckinDistance(0, 0)).toBe(true);
    expect(isWithinCheckinDistance(0.01, 0)).toBe(false);
  });
});
