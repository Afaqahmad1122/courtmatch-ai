/** Program publish-conflicts: action request/sanitising and banner rendering. */
const mockGet = jest.fn();
const mockLogger = jest.fn();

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
  Logger: (...a: any[]) => mockLogger(...a),
}));
jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({t: (k: string) => k}),
}));

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {getEventPublishConflictsAction} from '../src/services/V1/actions';
import PublishConflictsBanner from '../src/components/PublishConflictsBanner';
import en from '../src/translation/lang/en.json';
import da from '../src/translation/lang/da.json';

const textOf = (node: any): string =>
  JSON.stringify(node.toJSON());

const render = async (conflicts: any[]) => {
  let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<PublishConflictsBanner conflicts={conflicts} />);
  });
  return r!;
};

beforeEach(() => [mockGet, mockLogger].forEach(m => m.mockReset()));

describe('getEventPublishConflictsAction', () => {
  it('requests the publish-conflicts route for the event', async () => {
    mockGet.mockResolvedValue({data: []});
    await getEventPublishConflictsAction(4715);
    expect(mockGet).toHaveBeenCalledWith('/event/4715/publish-conflicts');
  });

  it('returns the issue list from response.data', async () => {
    const issues = [{eventId: 4715, date: null, field: 'date', message: 'Start and end dates are required.'}];
    mockGet.mockResolvedValue({data: issues});
    expect(await getEventPublishConflictsAction(4715)).toEqual(issues);
  });

  it('accepts a bare array response', async () => {
    mockGet.mockResolvedValue([{message: 'Court busy'}]);
    expect(await getEventPublishConflictsAction(1)).toEqual([{message: 'Court busy'}]);
  });

  it.each([undefined, null, {}, {data: null}, {data: {message: 'x'}}, {data: 'oops'}])(
    'returns an empty list for unusable response %p',
    async res => {
      mockGet.mockResolvedValue(res);
      expect(await getEventPublishConflictsAction(1)).toEqual([]);
    },
  );

  it('drops malformed entries', async () => {
    mockGet.mockResolvedValue({
      data: [null, undefined, 5, {}, {message: ''}, {message: '   '}, {message: 7}, {message: 'ok'}],
    });
    expect(await getEventPublishConflictsAction(1)).toEqual([{message: 'ok'}]);
  });

  it('returns an empty list and logs when the request throws', async () => {
    mockGet.mockRejectedValue(new Error('network'));
    expect(await getEventPublishConflictsAction(1)).toEqual([]);
    expect(mockLogger).toHaveBeenCalledTimes(1);
  });
});

describe('PublishConflictsBanner', () => {
  it('renders nothing when there are no conflicts', async () => {
    const r = await render([]);
    expect(r.toJSON()).toBeNull();
  });

  it('renders the title and every message', async () => {
    const r = await render([
      {eventId: 1, date: null, message: 'Start and end dates are required.'},
      {eventId: 1, date: '2026-10-20', message: 'Court 2 is booked on Oct 20.'},
    ]);
    const out = textOf(r);
    expect(out).toContain('publish_conflicts_title');
    expect(out).toContain('Start and end dates are required.');
    expect(out).toContain('Court 2 is booked on Oct 20.');
  });

  it('does not crash on duplicate messages for the same date', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const dup = {eventId: 1, date: '2026-10-20', message: 'Court busy'};
    const r = await render([dup, {...dup}]);
    expect(JSON.stringify(r.toJSON()).match(/Court busy/g)).toHaveLength(2);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('renders messages containing markup characters as plain text', async () => {
    const r = await render([{message: '<script>alert(1)</script>'}]);
    expect(textOf(r)).toContain('<script>alert(1)</script>');
  });
});

describe('PublishConflictsBanner resilience', () => {
  it('does not crash on a very long message or missing date', async () => {
    const r = await render([{message: 'x'.repeat(5000)}, {message: 'ok', date: undefined, eventId: null}]);
    expect(textOf(r)).toContain('ok');
  });
});

describe('publish_conflicts_title i18n', () => {
  it('exists in en and da', () => {
    expect((en as any).publish_conflicts_title).toBe('Resolve these scheduling issues before publishing.');
    expect(typeof (da as any).publish_conflicts_title).toBe('string');
    expect((da as any).publish_conflicts_title.length).toBeGreaterThan(0);
  });
});
