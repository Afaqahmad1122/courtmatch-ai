/**
 * AI Coach API (tennisland-api `ai-coach`), the same endpoints the web app uses
 * (courtmatch-web `src/services/Api/AiCoach/index.tsx`).
 *
 * Unlike most `*Action`s these throw on errors, because the flow needs the server's status
 * and message (e.g. 422 "not supported", 400 "choose the sport") rather than `undefined`.
 * The axios interceptor rejects with the response body `{ status, message, ... }`.
 */
import API from './axios';
import {
  AiCoachAnalysis,
  AiCoachAnalysisListItem,
  AiCoachProgress,
  AiCoachSportDetection,
  AiCoachStatus,
  EquipmentProbe,
  Handedness,
  HandednessChoice,
  PoseData,
  SportId,
} from '../../screens/aiCoach/types';

/** A local file for a multipart upload (React Native FormData file part). */
export interface UploadFile {
  uri: string;
  type: string;
  name: string;
}

/** Sport detection + analysis can take a while on slow uploads. */
const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;
const multipart = { 'Content-Type': 'multipart/form-data' };

const data = <T>(res: any): T => {
  if (!res) throw new Error('No response from the server.');
  return res.data as T;
};

/** User-facing message from a rejected AI Coach call. */
export const aiCoachErrorMessage = (e: any, fallback: string): string =>
  (typeof e?.message === 'string' && e.message) ||
  (typeof e?.description === 'string' && e.description) ||
  fallback;

/** HTTP status of a rejected call (the interceptor rejects with the response body). */
export const aiCoachErrorStatus = (e: any): number | undefined =>
  typeof e?.status === 'number'
    ? e.status
    : typeof e?.statusCode === 'number'
      ? e.statusCode
      : e?.response?.status;

export const getAiCoachStatusAction = async (signal?: AbortSignal) =>
  data<AiCoachStatus>(await API.get('/ai-coach/status', {}, {}, signal));

export const getAiCoachAnalysesAction = async (signal?: AbortSignal) =>
  data<AiCoachAnalysisListItem[]>(
    await API.get('/ai-coach/analyses', {}, {}, signal),
  );

export const getAiCoachAnalysisAction = async (
  id: string,
  signal?: AbortSignal,
) => data<AiCoachAnalysis>(await API.get(`/ai-coach/analyses/${id}`, {}, {}, signal));

export const getAiCoachAnalysisPosesAction = async (
  id: string,
  signal?: AbortSignal,
) =>
  data<PoseData>(
    await API.get(`/ai-coach/analyses/${id}/poses`, {}, {}, signal),
  );

export const getAiCoachAnalysisVideoUrlAction = async (
  id: string,
  signal?: AbortSignal,
) =>
  data<{ url: string; mimeType: string | null }>(
    await API.get(`/ai-coach/analyses/${id}/video-url`, {}, {}, signal),
  );

/** Trends over the member's sessions of one sport (default: the sport of the latest one). */
export const getAiCoachProgressAction = async (
  sport?: SportId,
  signal?: AbortSignal,
) =>
  data<AiCoachProgress>(
    await API.get('/ai-coach/progress', sport ? { sport } : {}, {}, signal),
  );

/**
 * Step 1: keyframes (full frames first, then `cropCount` player close-ups) plus the on-device
 * racquet measurements; the server decides the sport, or that it's unsupported / unclear.
 */
export const detectAiCoachSportAction = async ({
  frames,
  cropCount,
  equipment,
  signal,
}: {
  frames: UploadFile[];
  cropCount?: number;
  equipment?: EquipmentProbe | null;
  signal?: AbortSignal;
}) => {
  const form = new FormData();
  frames.forEach(f => form.append('frames', f as any));
  if (cropCount) form.append('cropCount', String(cropCount));
  if (equipment) form.append('equipment', JSON.stringify(equipment));
  return data<AiCoachSportDetection>(
    await API.post(
      '/ai-coach/sport-detections',
      form,
      multipart,
      undefined,
      UPLOAD_TIMEOUT_MS,
      signal,
    ),
  );
};

/**
 * Step 2. Never refuses a video the detection let through: 422 only when the detection said
 * the sport is unsupported; 400 when the member still has to choose the sport.
 */
export const createAiCoachAnalysisAction = async ({
  detectionId,
  poses,
  handedness,
  sportChoice,
  video,
  signal,
}: {
  detectionId: string;
  poses: UploadFile;
  handedness: HandednessChoice;
  sportChoice?: SportId | null;
  video?: UploadFile | null;
  signal?: AbortSignal;
}) => {
  const form = new FormData();
  form.append('detectionId', detectionId);
  form.append('poses', poses as any);
  form.append('handedness', handedness);
  if (sportChoice) form.append('sportChoice', sportChoice);
  if (video) form.append('video', video as any);
  return data<AiCoachAnalysis>(
    await API.post(
      '/ai-coach/analyses',
      form,
      multipart,
      undefined,
      UPLOAD_TIMEOUT_MS,
      signal,
    ),
  );
};

export const regenerateAiCoachFeedbackAction = async (id: string) =>
  data<AiCoachAnalysis>(
    await API.post(
      `/ai-coach/analyses/${id}/feedback`,
      {},
      undefined,
      undefined,
      2 * 60 * 1000,
    ),
  );

export const reanalyzeAiCoachAnalysisAction = async (
  id: string,
  handedness?: Handedness,
) =>
  data<AiCoachAnalysis>(
    await API.post(
      `/ai-coach/analyses/${id}/reanalyze`,
      handedness ? { handedness } : {},
      undefined,
      undefined,
      2 * 60 * 1000,
    ),
  );

export const deleteAiCoachAnalysisAction = async (id: string) =>
  data<{ deleted: boolean }>(await API.delete(`/ai-coach/analyses/${id}`));
