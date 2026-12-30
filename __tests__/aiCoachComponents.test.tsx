/** AI Coach UI pieces: upload card, processing, quick question, sport notice, history, trends. */
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

// nativewind's babel preset routes JSX through react-native-css-interop, which the jest
// preset doesn't transform; plain React JSX is enough for these tests.
jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({ DefaultTheme: { colors: {} } }));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  const t = (k: string, o?: any) => {
    const key =
      o && typeof o === 'object' && o.count !== undefined && o.count !== 1 && en[`${k}_plural`]
        ? `${k}_plural`
        : k;
    let s: string = en[key] ?? (typeof o === 'string' ? o : k);
    if (o && typeof o === 'object')
      s = s.replace(/{{(\w+)}}/g, (_m: string, v: string) => String(o[v] ?? ''));
    return s;
  };
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import {
  HistoryList,
  ProcessingHeader,
  QuickQuestion,
  SportNotice,
  UploadCard,
} from '../src/screens/aiCoach/components/HomeSections';
import { TrendBadge } from '../src/screens/aiCoach/components/ProgressCharts';

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el);
  });
  return r;
};
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map(n => [n.props.children].flat(Infinity).filter(c => typeof c === 'string' || typeof c === 'number').join(''))
    .join(' | ');
const button = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  r.root.find(
    n =>
      !!n.props.onPress &&
      n.findAll(c => c.type === Text && [c.props.children].flat().join('') === label).length > 0,
  );

describe('UploadCard', () => {
  const props = {
    video: null,
    onPickGallery: jest.fn(),
    handedness: 'auto' as const,
    onHandedness: jest.fn(),
    sampleFps: 30,
    onSampleFps: jest.fn(),
    onAnalyze: jest.fn(),
  };

  it('keeps "Analyze video" disabled until a video is chosen', () => {
    const r = render(<UploadCard {...props} />);
    expect(button(r, 'Analyze video').props.disabled).toBe(true);
    act(() => r.update(
      <UploadCard {...props} video={{ path: '/a/clip.mp4', size: 12.3e6, filename: 'clip.mp4' }} />,
    ));
    expect(button(r, 'Analyze video').props.disabled).toBe(false);
    expect(texts(r)).toContain('clip.mp4 · 12.3 MB');
  });

  it('offers Detect / Right / Left and the three detail levels', () => {
    const r = render(<UploadCard {...props} />);
    act(() => button(r, 'Left-handed').props.onPress());
    expect(props.onHandedness).toHaveBeenCalledWith('left');
    act(() => button(r, 'Precise (60 fps, slower)').props.onPress());
    expect(props.onSampleFps).toHaveBeenCalledWith(60);
    const radios = r.root.findAll(n => n.props.accessibilityRole === 'radio' && !!n.props.onPress);
    expect(radios.map(n => n.props.accessibilityState.selected)).toEqual([
      true, false, false, // Detect selected
      false, true, false, // Standard selected
    ]);
    act(() => button(r, 'Choose a video').props.onPress());
    expect(props.onPickGallery).toHaveBeenCalled();
  });
});

describe('ProcessingHeader', () => {
  it('shows the title, step chips and a progress bar', () => {
    const r = render(
      <ProcessingHeader step="pose" title="Tennis: detecting body pose…" percent={42.4} detail="0:03.0" />,
    );
    const t = texts(r);
    expect(t).toContain('Tennis: detecting body pose…');
    for (const step of ['Load models', 'Identify sport', 'Detect body pose', 'Upload', 'Analyze technique'])
      expect(t).toContain(step);
    const bar = r.root.find(n => n.props.accessibilityRole === 'progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 42 });
  });
});

describe('QuickQuestion', () => {
  it('asks for the sport and answers with the choice', () => {
    const onAnswer = jest.fn();
    const onCancel = jest.fn();
    const r = render(<QuickQuestion onAnswer={onAnswer} onCancel={onCancel} />);
    expect(texts(r)).toContain('Which sport is this?');
    expect(button(r, 'Analyze').props.disabled).toBe(true);
    act(() => button(r, 'Pickleball').props.onPress());
    act(() => button(r, 'Analyze').props.onPress());
    expect(onAnswer).toHaveBeenCalledWith('pickleball');
    act(() => button(r, 'Cancel').props.onPress());
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('SportNotice', () => {
  it('explains an unsupported sport with what the model saw', () => {
    const onReset = jest.fn();
    const r = render(
      <SportNotice
        detection={{
          status: 'unsupported',
          message: 'This looks like badminton.',
          otherSport: 'badminton',
          cues: [
            { source: 'visual', category: 'net', verdict: 'other', strength: 'strong', observation: 'High net' },
            { source: 'local', category: 'racquet', verdict: 'other', strength: 'weak', observation: 'hidden' },
          ],
        }}
        onReset={onReset}
      />,
    );
    const t = texts(r);
    expect(t).toContain("This sport isn't supported yet");
    expect(t).toContain('This looks like badminton.');
    expect(t).toContain('Net: High net');
    expect(t).not.toContain('hidden');
    act(() => button(r, 'Try another video').props.onPress());
    expect(onReset).toHaveBeenCalled();
  });

  it('shows the server message when there is no detection', () => {
    const r = render(<SportNotice detection={null} message="Refused" onReset={jest.fn()} />);
    expect(texts(r)).toContain('Refused');
  });
});

describe('HistoryList', () => {
  const item = {
    id: 'a1',
    createdAt: '2026-09-01T10:00:00Z',
    originalFileName: 'match.mp4',
    sport: 'pickleball' as const,
    handedness: 'right' as const,
    strokeCount: 1,
    overallScore: 77,
    durationSec: 31.2,
  };

  it('lists sessions and opens them; links to trends', () => {
    const onOpen = jest.fn();
    const onTrends = jest.fn();
    const r = render(<HistoryList items={[item]} onOpen={onOpen} onTrends={onTrends} />);
    const t = texts(r);
    expect(t).toContain('match.mp4');
    expect(t).toContain('Pickleball');
    expect(t).toContain('1 shot');
    expect(t).toContain('right-handed');
    act(() => r.root.find(n => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel?.startsWith('match.mp4')).props.onPress());
    expect(onOpen).toHaveBeenCalledWith('a1');
    act(() => button(r, 'See your trends →').props.onPress());
    expect(onTrends).toHaveBeenCalled();
  });

  it('shows empty, loading and error states', () => {
    const r = render(<HistoryList items={[]} onOpen={jest.fn()} onTrends={jest.fn()} />);
    expect(texts(r)).toContain('No sessions yet.');
    expect(texts(r)).not.toContain('See your trends');
    const onRetry = jest.fn();
    act(() =>
      r.update(<HistoryList items={[]} error="Offline" onRetry={onRetry} onOpen={jest.fn()} onTrends={jest.fn()} />),
    );
    expect(texts(r)).toContain('Offline');
    act(() => button(r, 'Try again').props.onPress());
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('TrendBadge', () => {
  it('pairs the trend with an icon, a label and the change', () => {
    const label = (r: ReactTestRenderer.ReactTestRenderer) =>
      r.root.find(n => n.props.accessible && n.props.accessibilityLabel).props.accessibilityLabel;
    const r = render(<TrendBadge trend={{ trend: 'progressed', change: 8.2, early: true }} />);
    expect(texts(r)).toContain('↑ Progressed');
    expect(texts(r)).toContain('+8.2');
    expect(label(r)).toBe('Progressed +8.2, based on two sessions, an early read, not a trend yet');
    const r2 = render(<TrendBadge trend={{ trend: 'regressed', change: -6, early: false }} />);
    expect(label(r2)).toBe('Regressed −6');
    const r3 = render(<TrendBadge trend={{ trend: 'new', change: 0, early: false }} />);
    expect(label(r3)).toBe('New');
  });
});
