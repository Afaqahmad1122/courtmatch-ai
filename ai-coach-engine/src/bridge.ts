/**
 * Runs inside the AI Coach engine WebView (see src/screens/aiCoach/engine/AiCoachEngine.tsx).
 * The on-device work is the same code as the web app (MediaPipe pose + racquet detector, no AI
 * tokens); this file only turns React Native commands into calls and results into messages.
 *
 *   RN → page: window.aiCoachEngine.run({ type, id, ... })  (via injectJavaScript)
 *   page → RN: window.ReactNativeWebView.postMessage(JSON)   (see EngineMessage)
 */
import { loadRacketDetector, probeVideo } from "./equipmentProbe";
import { extractPoses, loadPoseLandmarkers } from "./poseExtractor";
import type { ProbeLabels } from "./probePreview";
import type { Handedness } from "./types";

type Command =
    | { type: "load"; id: string }
    | { type: "probe"; id: string; uri: string; labels?: ProbeLabels }
    | { type: "poses"; id: string; uri: string; sampleFps: number; handedness: Handedness }
    | { type: "cancel" };

declare global {
    interface Window {
        ReactNativeWebView?: { postMessage: (m: string) => void };
        aiCoachEngine: { run: (cmd: Command) => void };
    }
}

/** Big results are sent in pieces: some WebView bridges struggle with multi-MB messages. */
export const CHUNK_CHARS = 256 * 1024;

const post = (m: Record<string, unknown>) => window.ReactNativeWebView?.postMessage(JSON.stringify(m));

const toBase64 = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
    });

export function chunks(s: string, size = CHUNK_CHARS): string[] {
    const out: string[] = [];
    for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
    return out.length ? out : [""];
}

let abort: AbortController | null = null;
const preview = () => document.getElementById("preview") as HTMLCanvasElement | null;

async function handle(cmd: Command) {
    if (cmd.type === "cancel") {
        abort?.abort();
        return;
    }
    const id = cmd.id;
    try {
        if (cmd.type === "load") {
            await Promise.all([loadPoseLandmarkers(), loadRacketDetector().catch(() => null)]);
            post({ type: "loaded", id });
        } else if (cmd.type === "probe") {
            abort = new AbortController();
            // Live scan: the preview shows each frame checked, with player and racquet boxes.
            document.body.classList.add("posing");
            const res = await probeVideo(cmd.uri, {
                signal: abort.signal,
                previewCanvas: preview(),
                labels: cmd.labels,
                onProgress: (p) => post({ type: "probeProgress", id, ...p }),
            });
            const frames = await Promise.all(res.frames.map(toBase64));
            post({ type: "probe", id, frames, cropCount: res.cropCount, duration: res.duration, equipment: res.equipment });
        } else if (cmd.type === "poses") {
            abort = new AbortController();
            document.body.classList.add("posing");
            const poses = await extractPoses(cmd.uri, {
                sampleFps: cmd.sampleFps,
                handedness: cmd.handedness,
                signal: abort.signal,
                previewCanvas: preview(),
                onProgress: (p) => post({ type: "progress", id, ...p }),
            });
            const parts = chunks(JSON.stringify(poses));
            parts.forEach((chunk, i) => post({ type: "chunk", id, i, n: parts.length, chunk }));
            post({ type: "poses", id, n: parts.length, frames: poses.frames.length });
        }
    } catch (e: any) {
        post({ type: "error", id, name: e?.name || "Error", message: e?.message || String(e) });
    }
    // The preview stays up after a step (e.g. the last scanned frame while the server checks
    // the sport); React Native decides when the engine view is visible.
}

window.aiCoachEngine = { run: (cmd) => void handle(cmd) };
window.addEventListener("error", (e) => post({ type: "log", level: "error", message: String(e.message || e) }));
post({ type: "ready" });
