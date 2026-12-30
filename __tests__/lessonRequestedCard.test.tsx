/** Lessons > Requested tab: the waitlist-history card renders every status, mode and sparse payload. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn()})}));
jest.mock('react-native-gesture-handler', () => ({RectButton: () => null, RefreshControl: () => null}));
jest.mock('@shopify/flash-list', () => ({FlashList: () => null}));
jest.mock('react-native-skeleton-placeholder', () => {
  const S: any = () => null;
  S.Item = () => null;
  return S;
});
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({}), useLanguageStyles: () => ({flexDirection: 'row'})}));
jest.mock('../src/components/TopTab', () => () => null);
jest.mock('../src/components/HeaderRight', () => () => null);
jest.mock('../src/components/BookingCard', () => () => null);
jest.mock('../src/components/LessonCard', () => () => null);
jest.mock('../src/components/RentalCard', () => () => null);
jest.mock('../src/components/MatchCard', () => () => null);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/LeagueCard', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/BookingCalendar', () => () => null);
jest.mock('../src/assets/icons/svg/Scanner', () => () => null);
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));

import moment from 'moment';
import {WaitlistItem} from '../src/screens/home/HomeListView';

let renderer: ReactTestRenderer.ReactTestRenderer;
const textOf = (n: any): string => [].concat(n.props.children ?? []).join('');
const texts = () => renderer.root.findAll(n => typeof n.type === 'string' && n.type === 'Text').map(textOf);
const show = async (item: any) => {
  await act(async () => {
    renderer = ReactTestRenderer.create(<WaitlistItem item={item} />);
  });
};

const base = (extra: any = {}) => ({
  sportName: 'Volleyball',
  durationMinutes: 60,
  instructorName: null,
  status: 'PENDING',
  mode: 'NOTIFY',
  createdAt: '2026-10-14T09:00:00Z',
  windows: [{requestDate: '2026-10-14', startTime: '19:00:00', endTime: '20:00:00'}],
  ...extra,
});

describe('status badge for every lesson-waitlist state', () => {
  test.each([
    ['PENDING', 'Waiting'],
    ['CLAIM_OFFERED', 'Slot Found'],
    ['FULFILLED', 'Booked'],
    ['CANCELLED', 'Cancelled'],
    ['WAITING', 'Waiting'],
    ['OFFERED', 'Offered'],
    ['CLAIMED', 'Claimed'],
    ['EXPIRED', 'Expired'],
    ['CANCELED', 'Canceled'],
    ['fulfilled', 'Booked'],
  ])('%s -> %s', async (status, label) => {
    await show(base({status}));
    expect(texts()).toContain(label);
  });

  test('unknown status shows its raw value, missing status shows Requested', async () => {
    await show(base({status: 'SOMETHING_NEW'}));
    expect(texts()).toContain('SOMETHING_NEW');
    await show(base({status: undefined}));
    expect(texts()).toContain('Requested');
  });
});

describe('booking mode badge', () => {
  test.each([
    ['AUTOBOOK', 'Auto-Book'],
    ['NOTIFY', 'Notify Me'],
    ['autobook', 'Auto-Book'],
  ])('%s -> %s', async (mode, label) => {
    await show(base({mode}));
    expect(texts()).toContain(label);
  });

  test('unknown or missing mode falls back instead of crashing', async () => {
    await show(base({mode: 'WEIRD'}));
    expect(texts()).toContain('WEIRD');
    await show(base({mode: undefined}));
    expect(texts().filter(t => t === 'Requested')).toHaveLength(0 + 1);
  });
});

describe('title', () => {
  test.each([
    [60, 'Volleyball • 1h'],
    [120, 'Volleyball • 2h'],
    [90, 'Volleyball • 90m'],
    [45, 'Volleyball • 45m'],
  ])('duration %i min', async (mins, title) => {
    await show(base({durationMinutes: mins}));
    expect(texts()).toContain(title);
  });

  test('no duration shows just the sport', async () => {
    await show(base({durationMinutes: undefined}));
    expect(texts()).toContain('Volleyball');
  });

  test('non-numeric duration is ignored', async () => {
    await show(base({durationMinutes: 'abc'}));
    expect(texts()).toContain('Volleyball');
  });

  test.each([
    [{sportName: undefined, lessonName: 'Private Lesson'}, 'Private Lesson'],
    [{sportName: undefined, title: 'Group Clinic'}, 'Group Clinic'],
    [{sportName: undefined, scheduling: {title: 'Semi-private'}}, 'Semi-private'],
    [{sportName: undefined}, 'Lesson'],
  ])('sport missing falls back (%#)', async (extra, title) => {
    await show(base({durationMinutes: undefined, ...extra}));
    expect(texts()).toContain(title);
  });
});

describe('details', () => {
  test('instructor name or "All Instructors"', async () => {
    await show(base({instructorName: 'Coach Dan'}));
    expect(texts()).toContain('Coach Dan');
    await show(base({instructorName: ''}));
    expect(texts()).toContain('All Instructors');
  });

  test('single and multiple preferred time windows', async () => {
    await show(base());
    expect(texts()).toContain('Wed, Oct 14, 7:00 PM - 8:00 PM');
    await show(
      base({
        windows: [
          {requestDate: '2026-10-14', startTime: '19:00:00', endTime: '20:00:00'},
          {requestDate: '2026-10-15', startTime: '09:30', endTime: '10:30'},
        ],
      }),
    );
    expect(texts()).toContain('Wed, Oct 14, 7:00 PM - 8:00 PM\nThu, Oct 15, 9:30 AM - 10:30 AM');
  });

  test('window without times shows only the date; invalid dates are dropped', async () => {
    await show(base({windows: [{requestDate: '2026-10-14'}, {requestDate: 'not-a-date'}]}));
    expect(texts()).toContain('Wed, Oct 14');
    expect(texts().some(t => t.includes('Invalid'))).toBe(false);
  });

  test('no windows hides the Preferred times row', async () => {
    await show(base({windows: []}));
    expect(texts()).not.toContain('Preferred times');
    await show(base({windows: undefined}));
    expect(texts()).not.toContain('Preferred times');
  });

  test('requested-on date from createdAt or requestedAt, hidden when missing/invalid', async () => {
    await show(base());
    expect(texts()).toContain(`Requested on ${moment('2026-10-14T09:00:00Z').format('MMM D, YYYY')}`);
    await show(base({createdAt: undefined, requestedAt: '2026-09-20T10:00:00Z'}));
    expect(texts().some(t => t.startsWith('Requested on'))).toBe(true);
    await show(base({createdAt: undefined}));
    expect(texts().some(t => t.startsWith('Requested on'))).toBe(false);
    await show(base({createdAt: 'garbage'}));
    expect(texts().some(t => t.startsWith('Requested on'))).toBe(false);
  });

  test('an empty object renders without throwing', async () => {
    await expect(show({})).resolves.toBeUndefined();
    expect(texts()).toContain('Lesson');
  });
});
