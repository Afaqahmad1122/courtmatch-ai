/** Enroll/leave toasts resolve to real en/da strings (never "request sent") and every enroll/leave site uses the shared helpers. */
import fs from 'fs';
import path from 'path';

jest.mock('../src/services/V1/actions', () => ({previewCancellationChargeAction: jest.fn()}));
jest.mock('react-native-modal', () => 'Modal');
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/font.style', () => new Proxy({}, {get: () => ({})}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));

import {getEnrollSuccessToast, getLeaveEventToast} from '../src/utils/enrollmentToast';
import {
  getLeaveRefundToast,
  getLeaveResultToast,
} from '../src/components/LeaveOccurrenceConfirmModal';

const root = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const lang = (code: string): Record<string, string> =>
  JSON.parse(read(`src/translation/lang/${code}.json`));

const makeT = (dict: Record<string, string>): any => (key: string, opts?: Record<string, unknown>) =>
  (dict[key] ?? `MISSING:${key}`).replace(/{{(\w+)}}/g, (_, k) => String(opts?.[k]));

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      return e.name === 'translation' ? [] : walk(full);
    }
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });

describe.each(['en', 'da'])('toast copy in %s', code => {
  const dict = lang(code);
  const t = makeT(dict);
  const generic = dict.send_request;

  const outputs = (): string[] => {
    const out: string[] = [];
    [undefined, 0, 1, 2, 5, NaN, -1].forEach(c => out.push(getEnrollSuccessToast(t, c as any)));
    out.push(getLeaveEventToast(t));
    const sources = ['club_credit', 'original_card', 'cash', 'external_billing', null] as const;
    [0, -5, NaN, 40].forEach(paid => {
      out.push(getLeaveRefundToast(t, paid, undefined));
      out.push(getLeaveRefundToast(t, paid, null));
      [0, 12.5].forEach(refundAmount =>
        sources.forEach(refundSource =>
          out.push(getLeaveRefundToast(t, paid, {refundAmount, policySource: 'none', refundSource})),
        ),
      );
    });
    const refundSets: any[] = [
      undefined,
      [],
      [{refundAmount: 0, destination: null, status: 'refunded'}],
      [{refundAmount: 10, destination: 'club_credit', status: 'refunded'}],
      [{refundAmount: 10, destination: 'original_card', status: 'refunded'}],
      [
        {refundAmount: 5, destination: 'club_credit', status: 'refunded'},
        {refundAmount: 5, destination: 'original_card', status: 'refunded'},
      ],
      [{refundAmount: 10, destination: 'cash', status: 'pending'}],
      [{refundAmount: 10, destination: 'original_card', status: 'failed'}],
    ];
    [0, 40].forEach(paid => refundSets.forEach(r => out.push(getLeaveResultToast(t, paid, null, r))));
    return out;
  };

  it('never shows a missing key, empty text or the generic request message', () => {
    outputs().forEach(msg => {
      expect(msg).toEqual(expect.any(String));
      expect(msg.trim()).not.toBe('');
      expect(msg).not.toContain('MISSING:');
      expect(msg).not.toContain('undefined');
      expect(msg).not.toContain('NaN');
      expect(msg).not.toBe(generic);
    });
  });

  it('uses enrolled copy for enroll and unenrolled copy for leave', () => {
    expect(getEnrollSuccessToast(t, 1)).toBe(dict.enrolled_successfully);
    expect(getEnrollSuccessToast(t, 3)).toBe(dict.enrolled_people_successfully.replace('{{count}}', '3'));
    expect(getLeaveEventToast(t)).toBe(dict.unenrolled_successfully);
    expect(getLeaveRefundToast(t, 0, null)).toBe(dict.unenrolled_successfully);
    expect(getLeaveResultToast(t, 0, null, [])).toBe(dict.unenrolled_successfully);
  });

  it('reports refunds for paid leaves with the right destination and amount', () => {
    const preview = (refundSource: any, refundAmount = 12.5) => ({
      refundAmount,
      policySource: 'none' as const,
      refundSource,
    });
    expect(getLeaveRefundToast(t, 40, null)).toBe(dict.unenroll_refund_notice);
    expect(getLeaveRefundToast(t, 40, preview('club_credit', 0))).toBe(dict.unenroll_no_refund);
    expect(getLeaveRefundToast(t, 40, preview('club_credit'))).toBe(
      dict.unenroll_refunded_to_credit.replace('{{amount}}', '12.50'),
    );
    expect(getLeaveRefundToast(t, 40, preview('original_card'))).toBe(
      dict.unenroll_refunded_to_card.replace('{{amount}}', '12.50'),
    );
    expect(getLeaveRefundToast(t, 40, preview('cash'))).toBe(
      dict.unenroll_refund_by_club.replace('{{amount}}', '12.50'),
    );
    expect(getLeaveRefundToast(t, 40, preview(null))).toBe(
      dict.unenroll_refund_processing.replace('{{amount}}', '12.50'),
    );
    expect(
      getLeaveResultToast(t, 40, null, [{refundAmount: 10, destination: 'original_card', status: 'failed'}]),
    ).toBe(dict.unenroll_refund_failed);
    expect(getLeaveResultToast(t, 40, null, [])).toBe(dict.unenroll_no_refund);
  });
});

describe('enroll and leave call sites', () => {
  const enrollFiles = [
    'src/components/ProgramCard.tsx',
    'src/components/ProgramOccurrencePicker.tsx',
    'src/components/LeagueCard.tsx',
    'src/screens/programs/ProgramDetail.tsx',
    'src/screens/leagues/LeagueDetail.tsx',
  ];

  it('no screen or component shows the generic request toast any more', () => {
    const offenders = walk(path.join(root, 'src')).filter(f =>
      /t\(\s*['"]send_request['"]/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it.each(enrollFiles)('%s toasts enrollment through getEnrollSuccessToast with the enrollee count', file => {
    const src = read(file);
    expect(src).toContain('getEnrollSuccessToast');
    expect(src).not.toMatch(/t\(\s*['"]enrolled_successfully['"]\s*\)/);
    const calls = src.match(/getEnrollSuccessToast\(t,\s*[^)]*\)/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    calls.forEach(c => expect(c).toContain('enrollIds.length'));
  });

  it.each(enrollFiles)('%s success toasts only come from known enroll or leave messages', file => {
    const src = read(file);
    const successToasts = src.match(/Toast\.show\(\{[^}]*type:\s*'success'[^}]*\}\)/gs) ?? [];
    successToasts.forEach(toast => {
      expect(toast).toMatch(
        /getEnrollSuccessToast|getLeaveRefundToast|getLeaveResultToast|getUnenrollToast|getLeaveEventToast|t\('(?!send_request)[a-z_]+'\)/,
      );
    });
  });

  it.each([
    ['src/components/ProgramCard.tsx', 'getLeaveRefundToast'],
    ['src/components/ProgramOccurrencePicker.tsx', 'getLeaveRefundToast'],
    ['src/screens/programs/ProgramDetail.tsx', 'getLeaveRefundToast'],
    ['src/screens/leagues/LeagueDetail.tsx', 'getLeaveResultToast'],
    ['src/components/LeagueCard.tsx', 'getLeaveResultToast'],
  ])('%s leave flow reports through %s', (file, helper) => {
    expect(read(file)).toContain(`${helper}(t`);
  });

  it('the occurrence picker leave handler passes the paid amount and refund preview and handles failure', () => {
    const src = read('src/components/ProgramOccurrencePicker.tsx');
    const handler = src.slice(src.indexOf('const handleCancelOccurrence'), src.indexOf('const handleCheckIn'));
    expect(handler).toContain('getLeaveRefundToast(t, paidAmount, preview)');
    expect(handler).toMatch(/if \(!res\)[\s\S]*type: 'error'/);
    expect(handler).toContain('catch (err');
    expect(src).toContain('handleCancelOccurrence(occurrenceId, paidAmount, preview)');
  });
});
