const mockGet = jest.fn();

jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {get: (...a: any[]) => mockGet(...a)},
  BASE_URL: 'https://test',
  PUBLIC_WEB_URL: 'https://test',
  WEB_APP_URL: 'https://test',
}));
jest.mock('../src/redux/actions/userActions', () => ({setToken: jest.fn()}));
jest.mock('../src/redux/actions/generalActions', () => ({setIsLogin: jest.fn()}));
jest.mock('../src/redux/store', () => ({__esModule: true, default: {getState: jest.fn(), dispatch: jest.fn()}}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('../src/utils/functions', () => ({
  ...jest.requireActual('../src/utils/functions'),
  Logger: jest.fn(),
}));

import {getEventPublishConflictsAction} from '../src/services/V1/actions';
import {
  getPublishBlockMessage,
  getSeriesConflicts,
} from '../src/utils/publishConflicts';

describe('getPublishBlockMessage', () => {
  it('returns null when there are no conflicts', () => {
    expect(getPublishBlockMessage([])).toBeNull();
  });

  it('returns the single message as-is', () => {
    expect(getPublishBlockMessage([{message: 'Court 1 is booked'}])).toBe(
      'Court 1 is booked',
    );
  });

  it('summarises extra conflicts', () => {
    expect(
      getPublishBlockMessage([{message: 'A'}, {message: 'B'}, {message: 'C'}]),
    ).toBe('A (+2 more)');
  });
});

describe('getSeriesConflicts', () => {
  const list = [
    {message: 'series', eventId: null},
    {message: 'series-no-id'},
    {message: 'own', eventId: 5},
    {message: 'session', eventId: 9},
  ];

  it('keeps conflicts without an event id or for this event only', () => {
    expect(getSeriesConflicts(list, 5).map(c => c.message)).toEqual([
      'series',
      'series-no-id',
      'own',
    ]);
  });

  it('returns empty when everything belongs to other events', () => {
    expect(getSeriesConflicts([{message: 'x', eventId: 9}], 5)).toEqual([]);
  });
});

describe('getEventPublishConflictsAction', () => {
  beforeEach(() => mockGet.mockReset());

  it('returns only well-formed conflicts', async () => {
    mockGet.mockResolvedValue({
      data: [{message: 'ok'}, {message: '  '}, null, {message: 3}],
    });
    expect(await getEventPublishConflictsAction(1)).toEqual([{message: 'ok'}]);
  });

  it('is empty when conflicts are resolved', async () => {
    mockGet.mockResolvedValue({data: []});
    expect(await getEventPublishConflictsAction(1, true)).toEqual([]);
  });

  it('fails open in non-strict mode on error or undefined', async () => {
    mockGet.mockRejectedValueOnce(new Error('net'));
    expect(await getEventPublishConflictsAction(1)).toEqual([]);
    mockGet.mockResolvedValueOnce(undefined);
    expect(await getEventPublishConflictsAction(1)).toEqual([]);
  });

  it('fails closed in strict mode on error or undefined', async () => {
    mockGet.mockRejectedValueOnce(new Error('net'));
    await expect(getEventPublishConflictsAction(1, true)).rejects.toThrow();
    mockGet.mockResolvedValueOnce(undefined);
    await expect(getEventPublishConflictsAction(1, true)).rejects.toThrow();
  });
});

describe('filterUnresolvedConflicts', () => {
  const {filterUnresolvedConflicts} = require('../src/utils/publishConflicts');
  const sport = {message: 'Sport is required.'};
  const dates = {message: 'Start and end dates are required.'};
  const court = {message: 'Court 1 is booked on Oct 20, 2026.'};
  const none = {hasSport: false, hasDates: false};

  it('keeps everything when nothing is filled', () => {
    expect(filterUnresolvedConflicts([sport, dates, court], none)).toHaveLength(3);
  });

  it('drops the sport conflict once sport is filled', () => {
    expect(
      filterUnresolvedConflicts([sport, dates], {...none, hasSport: true}),
    ).toEqual([dates]);
  });

  it('drops the dates conflict once dates are filled', () => {
    expect(
      filterUnresolvedConflicts([sport, dates], {...none, hasDates: true}),
    ).toEqual([sport]);
  });

  it('never drops real booking conflicts', () => {
    expect(
      filterUnresolvedConflicts([sport, dates, court], {
        hasSport: true,
        hasDates: true,
      }),
    ).toEqual([court]);
  });

  it('is empty when all required fields are filled', () => {
    expect(
      filterUnresolvedConflicts([sport, dates], {hasSport: true, hasDates: true}),
    ).toEqual([]);
  });
});
