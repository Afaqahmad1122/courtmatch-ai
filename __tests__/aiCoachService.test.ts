/** AI Coach API actions: endpoints, multipart bodies and error handling. */
jest.mock('../src/services/V1/axios', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

// Use React Native's FormData (file parts are {uri, type, name} objects), not Node's.
(globalThis as any).FormData =
  require('react-native/Libraries/Network/FormData').default;

import API from '../src/services/V1/axios';
import {
  aiCoachErrorMessage,
  aiCoachErrorStatus,
  createAiCoachAnalysisAction,
  deleteAiCoachAnalysisAction,
  detectAiCoachSportAction,
  getAiCoachAnalysesAction,
  getAiCoachProgressAction,
  reanalyzeAiCoachAnalysisAction,
} from '../src/services/V1/aiCoach';

const api = API as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  delete: jest.Mock;
};

/** RN's FormData keeps `_parts` as [name, value] pairs. */
const parts = (form: any): Array<[string, any]> => form._parts;

beforeEach(() => jest.clearAllMocks());

describe('AI Coach actions', () => {
  it('returns the response body', async () => {
    api.get.mockResolvedValue({ status: 200, data: [{ id: 'a' }] });
    await expect(getAiCoachAnalysesAction()).resolves.toEqual([{ id: 'a' }]);
    expect(api.get).toHaveBeenCalledWith('/ai-coach/analyses', {}, {}, undefined);
  });

  it('throws when the API wrapper resolves undefined (non-2xx)', async () => {
    api.get.mockResolvedValue(undefined);
    await expect(getAiCoachAnalysesAction()).rejects.toThrow(/No response/);
  });

  it('passes the sport to the progress endpoint only when given', async () => {
    api.get.mockResolvedValue({ data: {} });
    await getAiCoachProgressAction();
    expect(api.get).toHaveBeenLastCalledWith('/ai-coach/progress', {}, {}, undefined);
    await getAiCoachProgressAction('pickleball');
    expect(api.get).toHaveBeenLastCalledWith(
      '/ai-coach/progress',
      { sport: 'pickleball' },
      {},
      undefined,
    );
  });

  it('sends keyframes, crop count and racquet measurements for sport detection', async () => {
    api.post.mockResolvedValue({ data: { id: 'd1', status: 'unknown' } });
    const frames = [0, 1, 2].map(i => ({
      uri: `file:///f${i}.jpg`,
      type: 'image/jpeg',
      name: `frame-${i}.jpg`,
    }));
    const equipment = { source: 'x', framesProbed: 40, framesWithPlayer: 30, samples: [] };
    await detectAiCoachSportAction({ frames, cropCount: 2, equipment });
    const [url, form, headers] = api.post.mock.calls[0];
    expect(url).toBe('/ai-coach/sport-detections');
    expect(headers).toEqual({ 'Content-Type': 'multipart/form-data' });
    const p = parts(form);
    expect(p.filter(([k]) => k === 'frames').map(([, v]) => v)).toEqual(frames);
    expect(p).toContainEqual(['cropCount', '2']);
    expect(p).toContainEqual(['equipment', JSON.stringify(equipment)]);
  });

  it('creates the analysis with poses, video, handedness and the sport choice', async () => {
    api.post.mockResolvedValue({ data: { id: 'a1' } });
    const abort = new AbortController();
    const poses = { uri: 'file:///p.json', type: 'application/json', name: 'poses.json' };
    const video = { uri: 'file:///v.mp4', type: 'video/mp4', name: 'v.mp4' };
    await createAiCoachAnalysisAction({
      detectionId: 'd1',
      poses,
      handedness: 'auto',
      sportChoice: 'pickleball',
      video,
      signal: abort.signal,
    });
    const [url, form, , , timeout, signal] = api.post.mock.calls[0];
    expect(url).toBe('/ai-coach/analyses');
    expect(timeout).toBeGreaterThanOrEqual(5 * 60 * 1000);
    expect(signal).toBe(abort.signal);
    expect(parts(form)).toEqual([
      ['detectionId', 'd1'],
      ['poses', poses],
      ['handedness', 'auto'],
      ['sportChoice', 'pickleball'],
      ['video', video],
    ]);
  });

  it('omits the sport choice when detection already knew the sport', async () => {
    api.post.mockResolvedValue({ data: { id: 'a1' } });
    await createAiCoachAnalysisAction({
      detectionId: 'd1',
      poses: { uri: 'file:///p.json', type: 'application/json', name: 'p.json' },
      handedness: 'right',
    });
    expect(parts(api.post.mock.calls[0][1]).map(([k]) => k)).toEqual([
      'detectionId',
      'poses',
      'handedness',
    ]);
  });

  it('re-analyzes with the other hand and deletes by id', async () => {
    api.post.mockResolvedValue({ data: { id: 'a1', handedness: 'left' } });
    api.delete.mockResolvedValue({ data: { deleted: true } });
    await reanalyzeAiCoachAnalysisAction('a1', 'left');
    expect(api.post.mock.calls[0][0]).toBe('/ai-coach/analyses/a1/reanalyze');
    expect(api.post.mock.calls[0][1]).toEqual({ handedness: 'left' });
    await expect(deleteAiCoachAnalysisAction('a1')).resolves.toEqual({ deleted: true });
    expect(api.delete).toHaveBeenCalledWith('/ai-coach/analyses/a1');
  });
});

describe('error helpers', () => {
  it('reads the status and message the interceptor rejects with', () => {
    const body = { status: 422, message: 'This sport is not supported yet.' };
    expect(aiCoachErrorStatus(body)).toBe(422);
    expect(aiCoachErrorMessage(body, 'fallback')).toBe('This sport is not supported yet.');
    expect(aiCoachErrorStatus({ statusCode: 400 })).toBe(400);
    expect(aiCoachErrorStatus({ response: { status: 500 } })).toBe(500);
    expect(aiCoachErrorMessage(null, 'fallback')).toBe('fallback');
    expect(aiCoachErrorMessage(new Error('Network Error'), 'fallback')).toBe('Network Error');
  });
});
