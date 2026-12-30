/**
 * Message protocol between React Native and the engine WebView (ai-coach-engine/src/bridge.ts).
 * Pure, so it can be unit-tested without a WebView.
 */
import type { EquipmentProbe, Handedness } from '../types';

export type EngineCommand =
  | { type: 'load'; id: string }
  | { type: 'probe'; id: string; uri: string; labels?: ProbeLabels }
  | {
      type: 'poses';
      id: string;
      uri: string;
      sampleFps: number;
      handedness: Handedness;
    }
  | { type: 'cancel' };

/** Text drawn on the live-scan preview (ai-coach-engine/src/probePreview.ts). */
export interface ProbeLabels {
  player: string;
  racquet: string;
  torso: string;
  tennis: string;
  paddle: string;
  soFar: string;
}

/** Sport-check progress: still frames picked, then frames scanned for the player and racquet. */
export interface ProbeProgress {
  phase: 'keyframes' | 'probe';
  done: number;
  total: number;
  framesWithPlayer: number;
  sightings: number;
}

export interface PoseProgress {
  done: number;
  total: number;
  t: number;
  detected: number;
}

export type EngineMessage =
  | { type: 'ready' }
  | { type: 'loaded'; id: string }
  | {
      type: 'probe';
      id: string;
      frames: string[];
      cropCount: number;
      duration: number;
      equipment: EquipmentProbe | null;
    }
  | ({ type: 'progress'; id: string } & PoseProgress)
  | ({ type: 'probeProgress'; id: string } & ProbeProgress)
  | { type: 'chunk'; id: string; i: number; n: number; chunk: string }
  | { type: 'poses'; id: string; n: number; frames: number }
  | { type: 'error'; id?: string; name: string; message: string }
  | { type: 'log'; level: string; message: string };

/** JavaScript to inject into the page for a command. */
export const commandScript = (cmd: EngineCommand) =>
  `window.aiCoachEngine && window.aiCoachEngine.run(${JSON.stringify(cmd)}); true;`;

export function parseEngineMessage(raw: string): EngineMessage | null {
  try {
    const m = JSON.parse(raw);
    return m && typeof m.type === 'string' ? (m as EngineMessage) : null;
  } catch {
    return null;
  }
}

/** Reassembles a chunked result. `add` returns the full string once every piece is in. */
export class ChunkBuffer {
  private parts: string[] = [];
  private count = 0;

  add(i: number, n: number, chunk: string): string | null {
    if (!(n > 0) || i < 0 || i >= n) return null;
    if (this.parts.length !== n) {
      this.parts = new Array(n);
      this.count = 0;
    }
    if (this.parts[i] === undefined) this.count++;
    this.parts[i] = chunk;
    if (this.count !== n) return null;
    const full = this.parts.join('');
    this.reset();
    return full;
  }

  reset() {
    this.parts = [];
    this.count = 0;
  }
}

/** Splits a string for injection into the player page (same size as the engine uses). */
export function chunkString(s: string, size = 256 * 1024): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  return out.length ? out : [''];
}
