/**
 * In-memory hand-off between screens (the web app seeds its react-query cache the same way):
 * after an upload or a re-analysis, the results screen shows the fresh analysis and its poses
 * without downloading them again.
 */
import type { AiCoachAnalysis, PoseData } from './types';

const analyses = new Map<string, AiCoachAnalysis>();
const poses = new Map<string, PoseData>();

export const aiCoachCache = {
  setAnalysis(a: AiCoachAnalysis) {
    analyses.set(a.id, a);
  },
  getAnalysis: (id: string) => analyses.get(id),
  setPoses(id: string, p: PoseData) {
    // Only the latest upload's poses are kept: they can be several MB.
    poses.clear();
    poses.set(id, p);
  },
  getPoses: (id: string) => poses.get(id),
  remove(id: string) {
    analyses.delete(id);
    poses.delete(id);
  },
  clear() {
    analyses.clear();
    poses.clear();
  },
};
