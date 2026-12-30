/**
 * AI Coach screens end to end with the native pieces mocked: the home flow (sport detection →
 * poses → optional sport question → upload → results), the results screen (loading, not
 * found, re-analyze, delete) and progress & trends.
 */
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Alert, Text } from 'react-native';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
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

const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  dispatch: jest.fn(),
  addListener: jest.fn(() => () => undefined),
};
let mockParams: any = {};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: { colors: {} },
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock('../src/components/MyHeader', () => {
  const { Text: T, View } = require('react-native');
  return (p: any) => (
    <View>
      <T style={{ fontFamily: 'Inter_Bold' }}>{p.title}</T>
      {p.rightNode}
    </View>
  );
});
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));
jest.mock('react-native-image-crop-picker', () => ({ openPicker: jest.fn() }));
jest.mock('../src/utils/functions', () => ({ Logger: jest.fn() }));
jest.mock('react-native-webview', () => {
  const R = require('react');
  const { View } = require('react-native');
  const WebView = R.forwardRef((p: any, ref: any) => {
    R.useImperativeHandle(ref, () => ({ injectJavaScript: jest.fn(), reload: jest.fn() }));
    return <View testID="webview" {...p} />;
  });
  return { WebView, default: WebView };
});

const mockEngine = {
  load: jest.fn(),
  probe: jest.fn(),
  extractPoses: jest.fn(),
  cancel: jest.fn(),
};
jest.mock('../src/screens/aiCoach/engine/AiCoachEngine', () => {
  const R = require('react');
  const { View } = require('react-native');
  return R.forwardRef((p: any, ref: any) => {
    R.useImperativeHandle(ref, () => mockEngine);
    return <View testID="engine" style={p.style} />;
  });
});
jest.mock('../src/screens/aiCoach/engine/engineFiles', () => ({
  fileUrl: (p: string) => `file://${p}`,
  stageVideo: jest.fn(async () => '/cache/ai-coach/video-1.mp4'),
  writeFrame: jest.fn(async (_b: string, i: number) => `/cache/ai-coach/frame-${i}.jpg`),
  writePoses: jest.fn(async () => '/cache/ai-coach/poses-1.json'),
  removeFiles: jest.fn(async () => undefined),
}));
jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: {},
  PUBLIC_WEB_URL: 'https://courtmatch.test',
}));
jest.mock('../src/services/V1/aiCoach', () => ({
  ...jest.requireActual('../src/services/V1/aiCoach'),
  getAiCoachStatusAction: jest.fn(),
  getAiCoachAnalysesAction: jest.fn(),
  detectAiCoachSportAction: jest.fn(),
  createAiCoachAnalysisAction: jest.fn(),
  getAiCoachAnalysisAction: jest.fn(),
  getAiCoachAnalysisPosesAction: jest.fn(),
  getAiCoachAnalysisVideoUrlAction: jest.fn(),
  regenerateAiCoachFeedbackAction: jest.fn(),
  reanalyzeAiCoachAnalysisAction: jest.fn(),
  deleteAiCoachAnalysisAction: jest.fn(),
  getAiCoachProgressAction: jest.fn(),
}));

import ImageCropPicker from 'react-native-image-crop-picker';
import Toast from 'react-native-toast-message';
import * as svc from '../src/services/V1/aiCoach';
import * as files from '../src/screens/aiCoach/engine/engineFiles';
import AiCoachHome from '../src/screens/aiCoach/AiCoachHome';
import AiCoachAnalysisScreen from '../src/screens/aiCoach/AiCoachAnalysis';
import AiCoachProgressScreen from '../src/screens/aiCoach/AiCoachProgress';
import { aiCoachCache } from '../src/screens/aiCoach/aiCoachCache';

const api = svc as unknown as Record<string, jest.Mock>;
const picker = ImageCropPicker as unknown as { openPicker: jest.Mock };
const toast = Toast as unknown as { show: jest.Mock };

const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); });
};
const render = async (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(el);
  });
  await flush();
  return r;
};
const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map(n => [n.props.children].flat(Infinity).filter(c => typeof c === 'string' || typeof c === 'number').join(''))
    .join(' | ');
/**
 * Text that would fall back to the system font: no fontFamily on itself or on any Text it is
 * nested in. Returns the offending strings.
 */
const textWithoutAppFont = (r: ReactTestRenderer.ReactTestRenderer) => {
  const { StyleSheet: SS } = require('react-native');
  const family = (n: any) => SS.flatten(n.props.style)?.fontFamily;
  const out: string[] = [];
  for (const n of r.root.findAllByType(Text)) {
    let cur: any = n;
    let ok = false;
    while (cur) {
      if (cur.type === Text && family(cur)) {
        ok = true;
        break;
      }
      cur = cur.parent;
    }
    if (!ok) {
      const label = [n.props.children].flat(Infinity).filter((c: any) => typeof c === 'string' || typeof c === 'number').join('');
      if (label.trim()) out.push(label);
    }
  }
  // SVG chart labels too.
  for (const n of r.root.findAll((x: any) => x.type?.displayName === 'Text' || x.type?.name === 'TSpan' || x.type?.name === 'SvgText' || x.type?.name === 'Text')) {
    if (n.type === Text) continue;
    if (n.props.fontSize && !n.props.fontFamily) out.push(`svg: ${[n.props.children].flat().join('')}`);
  }
  return out;
};

const press = async (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const node = r.root.find(
    n =>
      !!n.props.onPress &&
      n.findAll(c => c.type === Text && [c.props.children].flat().join('') === label).length > 0,
  );
  await act(async () => {
    node.props.onPress();
  });
  await flush();
};

const detection = (over: object = {}) => ({
  id: 'det-1',
  status: 'supported',
  sport: 'tennis',
  otherSport: null,
  confidence: 0.9,
  stage: 'visual',
  confidenceLevel: 'high',
  canChoose: false,
  sportSource: 'detected',
  message: 'Tennis',
  cues: [],
  ...over,
});

const analysis = (over: object = {}): any => ({
  id: 'an-1',
  createdAt: '2026-09-01T10:00:00Z',
  originalFileName: 'serve.mp4',
  hasVideo: true,
  sport: 'tennis',
  sportDetection: detection({ id: null }),
  handedness: 'right',
  handednessSource: 'detected',
  poseSource: 'mediapipe',
  aiUsage: null,
  feedback: { source: 'rules', headline: 'Solid base, turn your shoulders', summary: 'Good work.', generatedAt: '' },
  result: {
    engineVersion: '1',
    sport: 'tennis',
    handedness: 'right',
    summary: { durationSec: 20, framesAnalyzed: 600, poseCoverage: 0.9, strokeCount: 2, strokesPerMinute: 6, byType: { forehand: 2 }, overallScore: 72 },
    strokes: [],
    strokeTypes: [],
    priorityFixes: [],
    strengths: [],
    observations: [],
    ruleChecks: [],
    notObservable: [],
    warnings: [],
  },
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  aiCoachCache.clear();
  mockParams = {};
  api.getAiCoachStatusAction.mockResolvedValue({
    aiEnabled: true,
    model: 'claude-x',
    sportDetectionEnabled: true,
    supportedSports: [{ id: 'tennis', name: 'Tennis' }, { id: 'pickleball', name: 'Pickleball' }],
  });
  api.getAiCoachAnalysesAction.mockResolvedValue([]);
  mockEngine.load.mockResolvedValue(undefined);
  mockEngine.probe.mockResolvedValue({ frames: ['AAA', 'BBB'], cropCount: 1, duration: 20, equipment: null });
  mockEngine.extractPoses.mockImplementation(async (_p: string, o: any) => {
    o.onProgress?.({ done: 10, total: 20, t: 1, detected: 9 });
    return JSON.stringify({ video: { width: 1920, height: 1080, duration: 20 }, handedness: 'right', frames: [] });
  });
  picker.openPicker.mockResolvedValue({ path: '/tmp/serve.mp4', mime: 'video/mp4', size: 5e6, duration: 20000, filename: 'serve.mp4' });
});

describe('AiCoachHome', () => {
  it('shows the entry chips, upload card, tips and history', async () => {
    api.getAiCoachAnalysesAction.mockResolvedValue([
      { id: 'h1', createdAt: '2026-09-01T10:00:00Z', originalFileName: 'old.mp4', sport: 'tennis', handedness: 'right', strokeCount: 4, overallScore: 64, durationSec: 30 },
    ]);
    const r = await render(<AiCoachHome />);
    const t = allText(r);
    expect(t).toContain('Progress & trends');
    expect(t).toContain('See how your technique is changing over time');
    expect(t).toContain('Supports Tennis & Pickleball');
    expect(t).toContain('AI coach: claude-x');
    expect(t).toContain('Filming tips');
    expect(t).toContain('old.mp4');
    await press(r, 'Progress & trends');
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoachProgress', {});
    expect(textWithoutAppFont(r)).toEqual([]);
  });

  it('warns when sport detection is not configured and history fails to load', async () => {
    api.getAiCoachStatusAction.mockResolvedValue({ aiEnabled: false, sportDetectionEnabled: false, supportedSports: [] });
    api.getAiCoachAnalysesAction.mockRejectedValue({ status: 500, message: 'Server down' });
    const r = await render(<AiCoachHome />);
    const t = allText(r);
    expect(t).toContain("AI sport detection isn't set up");
    expect(t).toContain('Rule-based coach');
    expect(t).toContain('Server down');
  });

  it('runs the whole flow for a detected sport and opens the results', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(detection());
    api.createAiCoachAnalysisAction.mockResolvedValue(analysis({ handedness: 'right' }));
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');

    expect(files.stageVideo).toHaveBeenCalledWith('/tmp/serve.mp4', 'mp4');
    expect(mockEngine.probe).toHaveBeenCalledWith('/cache/ai-coach/video-1.mp4', expect.objectContaining({ labels: expect.any(Object) }));
    const det = api.detectAiCoachSportAction.mock.calls[0][0];
    expect(det.frames).toEqual([
      { uri: 'file:///cache/ai-coach/frame-0.jpg', type: 'image/jpeg', name: 'frame-0.jpg' },
      { uri: 'file:///cache/ai-coach/frame-1.jpg', type: 'image/jpeg', name: 'frame-1.jpg' },
    ]);
    expect(det.cropCount).toBe(1);
    expect(mockEngine.extractPoses.mock.calls[0][1]).toMatchObject({ sampleFps: 30, handedness: 'right' });
    const create = api.createAiCoachAnalysisAction.mock.calls[0][0];
    expect(create).toMatchObject({
      detectionId: 'det-1',
      handedness: 'auto',
      sportChoice: null,
      poses: { uri: 'file:///cache/ai-coach/poses-1.json', type: 'application/json', name: 'poses.json' },
      video: { uri: 'file:///cache/ai-coach/video-1.mp4', type: 'video/mp4', name: 'serve.mp4' },
    });
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoachAnalysis', { id: 'an-1' });
    expect(aiCoachCache.getAnalysis('an-1')?.id).toBe('an-1');
    expect(aiCoachCache.getPoses('an-1')?.video.width).toBe(1920);
    expect(files.removeFiles).toHaveBeenCalledWith(
      expect.arrayContaining(['/cache/ai-coach/video-1.mp4', '/cache/ai-coach/poses-1.json']),
    );
  });

  it('shows the live scan while the sport is checked (no extra server calls)', async () => {
    let finishProbe!: () => void;
    mockEngine.probe.mockImplementation(
      (_p: string, o: any) =>
        new Promise(resolve => {
          o.onProgress({ phase: 'keyframes', done: 2, total: 4, framesWithPlayer: 0, sightings: 0 });
          o.onProgress({ phase: 'probe', done: 12, total: 40, framesWithPlayer: 11, sightings: 5 });
          finishProbe = () => resolve({ frames: ['AAA'], cropCount: 0, duration: 20, equipment: null });
        }),
    );
    api.detectAiCoachSportAction.mockReturnValue(new Promise(() => undefined));
    const r = await render(<AiCoachHome />);
    const engineView = () => r.root.findByProps({ testID: 'engine' });
    // Hidden before any frame is scanned…
    expect(engineView().props.style).toMatchObject({ width: 1, height: 1 });
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    // …then visible, with the progress text.
    expect(allText(r)).toContain('Scanning frame 12/40 · racquet seen 5×');
    expect(engineView().props.style).toMatchObject({ width: '100%' });
    expect(mockEngine.probe.mock.calls[0][1].labels).toEqual({
      player: 'Player',
      racquet: 'Racquet/paddle',
      torso: 'torso',
      tennis: 'tennis-length',
      paddle: 'paddle-length',
      soFar: 'Length so far',
    });
    // While the server checks the sport, the last scanned frame stays up.
    await act(async () => finishProbe());
    await flush();
    expect(allText(r)).toContain('Checking the court, net and racquet or paddle.');
    expect(engineView().props.style).toMatchObject({ width: '100%' });
    expect(api.detectAiCoachSportAction).toHaveBeenCalledTimes(1);
  });

  it('asks for the sport when detection could not tell, and sends the choice', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(detection({ status: 'unknown', sport: null, canChoose: true }));
    api.createAiCoachAnalysisAction.mockResolvedValue(analysis({ sport: 'pickleball' }));
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    expect(allText(r)).toContain('Which sport is this?');
    expect(api.createAiCoachAnalysisAction).not.toHaveBeenCalled();
    await press(r, 'Pickleball');
    await press(r, 'Analyze');
    expect(api.createAiCoachAnalysisAction.mock.calls[0][0].sportChoice).toBe('pickleball');
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoachAnalysis', { id: 'an-1' });
  });

  it('cancelling the sport question uploads nothing', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(detection({ status: 'unknown', sport: null, canChoose: true }));
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    await press(r, 'Cancel');
    expect(api.createAiCoachAnalysisAction).not.toHaveBeenCalled();
    expect(toast.show).toHaveBeenCalledWith({ type: 'info', text2: 'Analysis cancelled.' });
    expect(allText(r)).toContain('Analyze video');
  });

  it('cleans up when the screen goes away while the sport question is open (e.g. logout)', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(detection({ status: 'unknown', sport: null, canChoose: true }));
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    expect(allText(r)).toContain('Which sport is this?');
    await act(async () => r.unmount());
    await flush();
    expect(api.createAiCoachAnalysisAction).not.toHaveBeenCalled();
    expect(files.removeFiles).toHaveBeenCalledWith(
      expect.arrayContaining(['/cache/ai-coach/video-1.mp4', '/cache/ai-coach/frame-0.jpg']),
    );
    expect(mockEngine.cancel).toHaveBeenCalled();
  });

  it('stops before the pose pass when the sport is clearly unsupported', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(
      detection({ id: 'det-2', status: 'unsupported', sport: null, otherSport: 'badminton', message: 'This looks like badminton.' }),
    );
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    expect(mockEngine.extractPoses).not.toHaveBeenCalled();
    expect(allText(r)).toContain("This sport isn't supported yet");
    await press(r, 'Try another video');
    expect(allText(r)).toContain('Analyze video');
  });

  it('shows the server refusal (422) as a notice and other errors as a toast', async () => {
    api.detectAiCoachSportAction.mockResolvedValue(detection());
    api.createAiCoachAnalysisAction.mockRejectedValueOnce({ status: 422, message: 'Not a supported sport.' });
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    expect(allText(r)).toContain('Not a supported sport.');

    await press(r, 'Try another video');
    await press(r, 'Choose a video');
    api.createAiCoachAnalysisAction.mockRejectedValueOnce({ status: 500, message: 'Upload failed' });
    await press(r, 'Analyze video');
    expect(toast.show).toHaveBeenCalledWith({ type: 'error', text2: 'Upload failed' });
    expect(mockNav.navigate).not.toHaveBeenCalledWith('AiCoachAnalysis', expect.anything());
  });

  it('explains a model download failure (offline) instead of a raw error', async () => {
    mockEngine.load.mockRejectedValue(new Error('Failed to fetch dynamically imported module'));
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    await press(r, 'Analyze video');
    expect(toast.show).toHaveBeenCalledWith({
      type: 'error',
      text2: "Couldn't load the analysis models. Check your internet connection and try again.",
    });
    expect(api.detectAiCoachSportAction).not.toHaveBeenCalled();
    expect(files.removeFiles).toHaveBeenCalledWith(['/cache/ai-coach/video-1.mp4']);
    expect(allText(r)).toContain('Analyze video');
  });

  it('rejects a clip that is too short before doing any work', async () => {
    picker.openPicker.mockResolvedValue({ path: '/tmp/a.mp4', mime: 'video/mp4', size: 1e5, duration: 1000 });
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    expect(toast.show).toHaveBeenCalledWith({ type: 'error', text2: 'The video must be at least 2 seconds long.' });
    expect(allText(r)).not.toContain('a.mp4');
  });

  it('ignores a cancelled picker', async () => {
    picker.openPicker.mockRejectedValue({ code: 'E_PICKER_CANCELLED' });
    const r = await render(<AiCoachHome />);
    await press(r, 'Choose a video');
    expect(toast.show).not.toHaveBeenCalled();
  });
});

describe('AiCoachAnalysisScreen', () => {
  beforeEach(() => {
    api.getAiCoachAnalysisPosesAction.mockResolvedValue({ video: { width: 1280, height: 720, duration: 20 }, handedness: 'right', frames: [] });
    api.getAiCoachAnalysisVideoUrlAction.mockResolvedValue({ url: 'https://cdn/x.mp4', mimeType: 'video/mp4' });
  });

  it('shows the session: score, sport, headline, chips and sections', async () => {
    mockParams = { id: 'an-1' };
    api.getAiCoachAnalysisAction.mockResolvedValue(analysis());
    const r = await render(<AiCoachAnalysisScreen />);
    const t = allText(r);
    expect(t).toContain('Tennis');
    expect(t).toContain('Detected sport · high confidence');
    expect(t).toContain('Solid base, turn your shoulders');
    expect(t).toContain('2 strokes');
    expect(t).toContain("Coach's feedback");
    expect(t).toContain('Top things to work on');
    expect(t).toContain("What's working");
    expect(api.getAiCoachAnalysisVideoUrlAction).toHaveBeenCalledWith('an-1');
    await press(r, 'Progress');
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoachProgress', { sport: 'tennis' });
    expect(textWithoutAppFont(r)).toEqual([]);
  });

  it('marks a sport the member chose', async () => {
    mockParams = { id: 'an-1' };
    api.getAiCoachAnalysisAction.mockResolvedValue(
      analysis({ sportDetection: detection({ sportSource: 'member', status: 'supported' }), handednessSource: 'member' }),
    );
    const r = await render(<AiCoachAnalysisScreen />);
    expect(allText(r)).toContain('Sport chosen by you');
    expect(allText(r)).toContain('right-handed (your choice)');
  });

  it('shows a not-found state for a missing session', async () => {
    mockParams = { id: 'nope' };
    api.getAiCoachAnalysisAction.mockRejectedValue({ status: 404, message: 'Not found' });
    const r = await render(<AiCoachAnalysisScreen />);
    expect(allText(r)).toContain('Session not found');
    await press(r, 'Back to AI Coach');
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it('re-analyzes with the other hand from "More"', async () => {
    mockParams = { id: 'an-1' };
    api.getAiCoachAnalysisAction.mockResolvedValue(analysis());
    api.reanalyzeAiCoachAnalysisAction.mockResolvedValue(analysis({ handedness: 'left', handednessSource: 'member' }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const r = await render(<AiCoachAnalysisScreen />);
    await press(r, 'More');
    const buttons = alert.mock.calls[0][2]!;
    expect(buttons.map(b => b.text)).toEqual(['Re-analyze as left-handed', 'Delete session', 'Cancel']);
    await act(async () => buttons[0].onPress!());
    await flush();
    expect(api.reanalyzeAiCoachAnalysisAction).toHaveBeenCalledWith('an-1', 'left');
    expect(allText(r)).toContain('left-handed (your choice)');
    alert.mockRestore();
  });

  it('deletes after confirmation and goes back', async () => {
    mockParams = { id: 'an-1' };
    api.getAiCoachAnalysisAction.mockResolvedValue(analysis());
    api.deleteAiCoachAnalysisAction.mockResolvedValue({ deleted: true });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const r = await render(<AiCoachAnalysisScreen />);
    await press(r, 'More');
    await act(async () => alert.mock.calls[0][2]![1].onPress!());
    const confirm = alert.mock.calls[1];
    expect(confirm[0]).toBe('Delete session?');
    await act(async () => confirm[2]![1].onPress!());
    await flush();
    expect(api.deleteAiCoachAnalysisAction).toHaveBeenCalledWith('an-1');
    expect(mockNav.goBack).toHaveBeenCalled();
    alert.mockRestore();
  });

  it('uses the analysis handed over by the upload without waiting for the network', async () => {
    mockParams = { id: 'an-1' };
    aiCoachCache.setAnalysis(analysis());
    api.getAiCoachAnalysisAction.mockReturnValue(new Promise(() => undefined));
    const r = await render(<AiCoachAnalysisScreen />);
    expect(allText(r)).toContain('Solid base, turn your shoulders');
  });
});

const trendOf = (over: object = {}): any => ({
  key: 'overall',
  label: 'Technique score',
  kind: 'overall',
  points: [
    { sessionId: 's1', date: '2026-08-01T10:00:00Z', value: 60 },
    { sessionId: 's2', date: '2026-08-10T10:00:00Z', value: 66 },
    { sessionId: 's3', date: '2026-08-20T10:00:00Z', value: 72 },
  ],
  sessions: 3,
  first: 60,
  latest: 72,
  best: 72,
  baseline: 60,
  recent: 72,
  change: 12,
  trend: 'progressed',
  early: false,
  ...over,
});

describe('AiCoachProgressScreen', () => {
  it('shows an empty state with a way to analyze a video', async () => {
    api.getAiCoachProgressAction.mockResolvedValue({
      sport: 'tennis',
      availableSports: [],
      sessions: [],
      overall: null,
      strokeTypes: [],
      techniques: [],
      counts: { progressed: 0, stalled: 0, regressed: 0, new: 0 },
    });
    const r = await render(<AiCoachProgressScreen />);
    expect(allText(r)).toContain('No tennis sessions yet');
    await press(r, 'Analyze a video');
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoach');
  });

  it('shows KPIs, the score chart, checkpoints and sessions; switches sport', async () => {
    const sessions = ['s1', 's2', 's3'].map((id, i) => ({
      id,
      createdAt: `2026-08-${10 * i + 1}T10:00:00Z`,
      originalFileName: `${id}.mp4`,
      overallScore: 60 + i * 6,
      strokeCount: 5,
      durationSec: 30,
    }));
    api.getAiCoachProgressAction.mockResolvedValue({
      sport: 'tennis',
      availableSports: [
        { sport: 'tennis', sessions: 3 },
        { sport: 'pickleball', sessions: 1 },
      ],
      sessions,
      overall: trendOf(),
      strokeTypes: [trendOf({ key: 'forehand', label: 'Forehand', kind: 'stroke' })],
      techniques: [
        trendOf({ key: 'f.turn', label: 'Shoulder turn', kind: 'technique', strokeLabel: 'Forehand', trend: 'regressed', change: -8 }),
        trendOf({ key: 'f.legs', label: 'Leg drive', kind: 'technique', strokeLabel: 'Forehand', trend: 'progressed' }),
      ],
      counts: { progressed: 1, stalled: 0, regressed: 1, new: 0 },
    });
    const r = await render(<AiCoachProgressScreen />);
    const t = allText(r);
    expect(t).toContain('Technique score over time');
    expect(t).toContain('Needs attention');
    expect(t).toContain('Shoulder turn');
    expect(t).toContain('Leg drive');
    expect(t).toContain('Nothing is flat right now.');
    expect(t).toContain('s3.mp4');
    expect(api.getAiCoachProgressAction).toHaveBeenLastCalledWith(undefined);

    const tab = r.root.find(n => n.props.accessibilityRole === 'tab' && n.props.accessibilityState?.selected === false);
    await act(async () => tab.props.onPress());
    await flush();
    expect(api.getAiCoachProgressAction).toHaveBeenLastCalledWith('pickleball');

    await press(r, 's3.mp4');
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoachAnalysis', { id: 's3' });
    expect(textWithoutAppFont(r)).toEqual([]);
  });

  it('shows an error with retry', async () => {
    api.getAiCoachProgressAction.mockRejectedValueOnce({ status: 500, message: 'Boom' });
    const r = await render(<AiCoachProgressScreen />);
    expect(allText(r)).toContain("Couldn't load your progress");
    expect(allText(r)).toContain('Boom');
    api.getAiCoachProgressAction.mockResolvedValue({
      sport: 'tennis', availableSports: [], sessions: [], overall: null, strokeTypes: [], techniques: [],
      counts: { progressed: 0, stalled: 0, regressed: 0, new: 0 },
    });
    await press(r, 'Try again');
    expect(allText(r)).toContain('No tennis sessions yet');
  });
});
