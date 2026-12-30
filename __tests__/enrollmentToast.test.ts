import fs from 'fs';
import path from 'path';
import {getEnrollSuccessToast, getLeaveEventToast} from '../src/utils/enrollmentToast';

const t: any = (key: string, opts?: Record<string, unknown>) => (opts ? `${key}:${opts.count}` : key);
const read = (rel: string) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

describe('enrollment toasts', () => {
  it('uses the single-person message for one enrollee', () => {
    expect(getEnrollSuccessToast(t, 1)).toBe('enrolled_successfully');
    expect(getEnrollSuccessToast(t)).toBe('enrolled_successfully');
  });

  it('uses the count message for a family enrollment', () => {
    expect(getEnrollSuccessToast(t, 3)).toBe('enrolled_people_successfully:3');
  });

  it('falls back to the single message for an invalid count', () => {
    expect(getEnrollSuccessToast(t, 0)).toBe('enrolled_successfully');
    expect(getEnrollSuccessToast(t, NaN)).toBe('enrolled_successfully');
  });

  it('uses the unenrolled message when leaving a tournament or ladder', () => {
    expect(getLeaveEventToast(t)).toBe('unenrolled_successfully');
  });

  it.each(['en', 'da'])('has every toast key in %s.json', lang => {
    const json = JSON.parse(read(`src/translation/lang/${lang}.json`));
    ['enrolled_successfully', 'enrolled_people_successfully', 'unenrolled_successfully', 'payment_failed', 'error_occurred'].forEach(
      key => expect(json[key]).toEqual(expect.any(String)),
    );
    expect(json.enrolled_people_successfully).toContain('{{count}}');
  });

  it.each(['src/components/LeagueCard.tsx', 'src/screens/leagues/LeagueDetail.tsx', 'src/components/ProgramCard.tsx', 'src/components/ProgramOccurrencePicker.tsx'])(
    'no longer shows the generic request toast in %s',
    file => {
      expect(read(file)).not.toContain("t('send_request')");
    },
  );
});
