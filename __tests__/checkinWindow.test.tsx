import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import moment from 'moment';
import {
  isCheckinWindowOpen,
  useCheckinWindowOpen,
} from '../src/utils/checkinWindow';

const START = new Date('2026-10-15T12:00:00.000Z').getTime();
const LEAD = 10;

const setNow = (ms: number) => jest.setSystemTime(ms);

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('isCheckinWindowOpen', () => {
  it('is closed well before the lead window', () => {
    setNow(START - 60 * 60000);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(false);
  });

  it('is closed one millisecond before the boundary', () => {
    setNow(START - LEAD * 60000 - 1);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(false);
  });

  it('is open exactly at the boundary', () => {
    setNow(START - LEAD * 60000);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(true);
  });

  it('is open after the boundary, at start and after start', () => {
    setNow(START - 1000);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(true);
    setNow(START);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(true);
    setNow(START + 60 * 60000);
    expect(isCheckinWindowOpen(START, LEAD)).toBe(true);
  });

  it('honours the configured lead time', () => {
    setNow(START - 30 * 60000);
    expect(isCheckinWindowOpen(START, 10)).toBe(false);
    expect(isCheckinWindowOpen(START, 30)).toBe(true);
    expect(isCheckinWindowOpen(START, 0)).toBe(false);
  });

  it('accepts moment, string and numeric start times', () => {
    setNow(START - 5 * 60000);
    expect(isCheckinWindowOpen(moment(START), LEAD)).toBe(true);
    expect(isCheckinWindowOpen(new Date(START).toISOString(), LEAD)).toBe(true);
    setNow(START - 20 * 60000);
    expect(isCheckinWindowOpen(new Date(START).toISOString(), LEAD)).toBe(false);
  });

  it('does not block when the start time is missing or invalid', () => {
    expect(isCheckinWindowOpen(undefined, LEAD)).toBe(true);
    expect(isCheckinWindowOpen(null, LEAD)).toBe(true);
    expect(isCheckinWindowOpen('not-a-date', LEAD)).toBe(true);
  });
});

describe('useCheckinWindowOpen', () => {
  let latest: boolean | undefined;
  const Harness = ({start, lead}: {start: any; lead: number}) => {
    latest = useCheckinWindowOpen(start, lead);
    return null;
  };

  it('flips to open at the boundary without any other re-render', () => {
    setNow(START - 15 * 60000);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Harness start={START} lead={LEAD} />);
    });
    expect(latest).toBe(false);

    act(() => {
      setNow(START - LEAD * 60000 - 1);
      jest.advanceTimersByTime(5 * 60000 - 1);
    });
    expect(latest).toBe(false);

    act(() => {
      setNow(START - LEAD * 60000);
      jest.advanceTimersByTime(1);
    });
    expect(latest).toBe(true);
    act(() => renderer.unmount());
  });

  it('is open immediately when already inside the window and schedules nothing', () => {
    setNow(START - 5 * 60000);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Harness start={START} lead={LEAD} />);
    });
    expect(latest).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
    act(() => renderer.unmount());
  });

  it('re-evaluates when the lead time changes', () => {
    setNow(START - 30 * 60000);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Harness start={START} lead={LEAD} />);
    });
    expect(latest).toBe(false);
    act(() => {
      renderer.update(<Harness start={START} lead={45} />);
    });
    expect(latest).toBe(true);
    act(() => renderer.unmount());
  });

  it('clears its timer on unmount', () => {
    setNow(START - 60 * 60000);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Harness start={START} lead={LEAD} />);
    });
    expect(jest.getTimerCount()).toBe(1);
    act(() => renderer.unmount());
    expect(jest.getTimerCount()).toBe(0);
  });

  it('keeps waiting when the boundary is further than the max timer delay', () => {
    const far = START + 40 * 24 * 60 * 60000;
    setNow(START);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Harness start={far} lead={LEAD} />);
    });
    expect(latest).toBe(false);
    act(() => {
      jest.advanceTimersByTime(2147483647);
    });
    expect(latest).toBe(false);
    expect(jest.getTimerCount()).toBe(1);
    act(() => renderer.unmount());
  });
});
