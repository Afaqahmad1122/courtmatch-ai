// Vendored from courtmatch-web src/components/AiCoach/poseExtractor.ts — keep in sync (see ../README.md).
// Mobile change: videos are opened from a file:// URL string as well as a File.
import type { Handedness, PoseData, PoseFrame } from "./types";
import { drawSkeleton, themeSkeletonColors } from "./skeleton";
import { loadVideo, resolveDuration, seek } from "./videoFrames";
import {
    Box,
    Landmark,
    Roi,
    bboxOf,
    encodeLandmarks,
    isSamePlayer,
    roiFromBox,
    uncrop,
} from "./poseTracking";

/**
 * Runs MediaPipe Pose Landmarker in the browser over a video file and returns compact
 * per-frame landmarks for the backend analysis engine (tennisland-api `ai-coach`).
 *
 * The WASM runtime and the ~9 MB model are loaded on first use from the MediaPipe CDN
 * (version-pinned to the npm package). Set NEXT_PUBLIC_AI_COACH_WASM_URL /
 * NEXT_PUBLIC_AI_COACH_POSE_MODEL_URL to self-host them instead.
 */
const MEDIAPIPE_VERSION = "1.0.1";
export const WASM_URL =
    process.env.NEXT_PUBLIC_AI_COACH_WASM_URL ||
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
    process.env.NEXT_PUBLIC_AI_COACH_POSE_MODEL_URL ||
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";

export const POSE_SOURCE = "mediapipe-pose-landmarker-full";

/**
 * "CPU" skips the GPU delegate (e.g. machines where WebGL is software-emulated, where the GPU
 * path is much slower). Default: try GPU, fall back to CPU.
 */
const FORCE_DELEGATE = process.env.NEXT_PUBLIC_AI_COACH_POSE_DELEGATE === "CPU" ? "CPU" : null;

/** Resolution of the square crop fed to the model when following the player. */
export const CROP_PX = 512;

export type Landmarker = {
    detect: (image: CanvasImageSource) => PoseResult;
    detectForVideo: (image: CanvasImageSource, timestampMs: number) => PoseResult;
};
type PoseResult = { landmarks?: Landmark[][]; worldLandmarks?: Landmark[][] };

let landmarkersPromise: Promise<{ tracker: Landmarker; finder: Landmarker }> | null = null;

/**
 * The VIDEO-mode tracker is created once and reused for every video, and MediaPipe requires
 * its timestamps to keep increasing for the life of the instance — not per video. Starting
 * the next video at 0 ms again is what caused "Packet timestamp mismatch on a calculator
 * receiving from stream norm_rect". This clock only moves forward.
 */
let trackerClockMs = 0;
export function nextTrackerTimestamp(videoTimeSec: number, runStartMs: number): number {
    const ts = Math.max(trackerClockMs + 1, runStartMs + Math.round(videoTimeSec * 1000));
    trackerClockMs = ts;
    return ts;
}
/** Start of a new video on the tracker's clock (a gap so tracking state doesn't carry over). */
export function startTrackerRun(): number {
    return trackerClockMs + 1000;
}

/**
 * Two instances: a VIDEO-mode landmarker that tracks the player inside a crop that follows
 * them, and an IMAGE-mode one used to (re)find the player. MediaPipe shrinks the whole frame
 * to a small input, so without the crop a player filmed from behind the baseline is missed.
 */
export function loadPoseLandmarkers() {
    if (!landmarkersPromise) {
        landmarkersPromise = (async () => {
            const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
            const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
            const create = async (runningMode: "VIDEO" | "IMAGE", numPoses: number) => {
                const options = (delegate: "GPU" | "CPU") => ({
                    baseOptions: { modelAssetPath: MODEL_URL, delegate },
                    runningMode,
                    numPoses,
                    minPoseDetectionConfidence: 0.4,
                    minPosePresenceConfidence: 0.4,
                    minTrackingConfidence: 0.4,
                });
                if (FORCE_DELEGATE === "CPU")
                    return (await PoseLandmarker.createFromOptions(fileset, options("CPU"))) as unknown as Landmarker;
                try {
                    return (await PoseLandmarker.createFromOptions(fileset, options("GPU"))) as unknown as Landmarker;
                } catch {
                    return (await PoseLandmarker.createFromOptions(fileset, options("CPU"))) as unknown as Landmarker;
                }
            };
            return { tracker: await create("VIDEO", 1), finder: await create("IMAGE", 3) };
        })().catch((e) => {
            landmarkersPromise = null;
            throw e;
        });
    }
    return landmarkersPromise;
}

/** Drops the cached tracker so the next video gets a fresh one (after a graph failure). */
function resetTracker() {
    const current = landmarkersPromise;
    landmarkersPromise = null;
    current?.then(({ tracker }) => (tracker as unknown as { close?: () => void }).close?.()).catch(() => {});
}

/** IMAGE-mode detection that never throws (an empty result instead). */
function safeDetect(model: Landmarker, image: CanvasImageSource): PoseResult {
    try {
        return model.detect(image);
    } catch (e) {
        console.warn("AI Coach: pose detection failed on a frame", e);
        return {};
    }
}

export function drawCrop(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, roi: Roi) {
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, CROP_PX, CROP_PX);
    ctx.drawImage(video, roi.x, roi.y, roi.s, roi.s, 0, 0, CROP_PX, CROP_PX);
}

export interface Found {
    lms: Landmark[];
    world: Landmark[];
    box: Box;
}

/** Search the frame (full, then likely crops) for the largest person. */
export function findPlayer(
    finder: Landmarker,
    video: HTMLVideoElement,
    cropCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    prev: Box | null,
): Found | null {
    const candidates: Array<Found & { score: number }> = [];
    const collect = (res: PoseResult, roi: Roi | null) => {
        (res.landmarks || []).forEach((lms, i) => {
            const full = roi ? uncrop(lms, roi, W, H) : lms;
            const box = bboxOf(full, W, H);
            const dist = prev ? Math.hypot(box.cx - prev.cx, box.cy - prev.cy) / H : 0;
            candidates.push({ lms: full, world: res.worldLandmarks![i], box, score: box.h - dist * H * 0.5 });
        });
    };
    collect(safeDetect(finder, video), null);
    if (!candidates.some((c) => c.box.h > H * 0.25)) {
        const s = H * 0.55;
        for (const fy of [0.72, 0.45]) {
            for (const fx of [0.5, 0.25, 0.75]) {
                const roi = { x: W * fx - s / 2, y: H * fy - s / 2, s };
                drawCrop(cropCtx, video, roi);
                collect(safeDetect(finder, cropCtx.canvas), roi);
            }
            if (candidates.length) break;
        }
    }
    if (!candidates.length) return null;
    return candidates.sort((a, b) => b.score - a.score)[0];
}

export interface PoseProgress {
    done: number;
    total: number;
    t: number;
    detected: number;
}

export interface ExtractOptions {
    sampleFps: number;
    handedness: Handedness;
    onProgress?: (p: PoseProgress) => void;
    signal?: AbortSignal;
    previewCanvas?: HTMLCanvasElement | null;
}

export async function extractPoses(file: File | string, options: ExtractOptions): Promise<PoseData> {
    const { sampleFps = 30, handedness = "right", onProgress, signal, previewCanvas } = options;
    const { tracker, finder } = await loadPoseLandmarkers();
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const video = await loadVideo(file);
    try {
        const duration = await resolveDuration(video);
        const width = video.videoWidth;
        const height = video.videoHeight;
        const step = 1 / sampleFps;
        const total = Math.max(1, Math.floor(duration / step));
        const frames: PoseFrame[] = [];
        let detected = 0;

        const crop = document.createElement("canvas");
        crop.width = crop.height = CROP_PX;
        const cropCtx = crop.getContext("2d")!;

        let previewCtx: CanvasRenderingContext2D | null = null;
        const colors = themeSkeletonColors();
        if (previewCanvas) {
            previewCanvas.width = Math.min(640, width);
            previewCanvas.height = Math.round(previewCanvas.width / (width / height));
            previewCtx = previewCanvas.getContext("2d");
        }

        let roi: Roi | null = null;
        let lastBox: Box | null = null;
        let lost = 0;
        const runStart = startTrackerRun();
        // If the VIDEO-mode graph ever fails, keep going with the IMAGE-mode model on the crop
        // (no timestamps, slightly less smooth) instead of failing the whole analysis.
        let trackerOk = true;
        for (let n = 0; n < total; n++) {
            if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
            const t = n * step;
            await seek(video, t);

            let found: Found | null = null;
            if (roi) {
                drawCrop(cropCtx, video, roi);
                let res: PoseResult = {};
                if (trackerOk) {
                    try {
                        res = tracker.detectForVideo(crop, nextTrackerTimestamp(t, runStart));
                    } catch (e) {
                        trackerOk = false;
                        console.warn("AI Coach: pose tracker failed, continuing frame by frame", e);
                        resetTracker();
                    }
                }
                if (!trackerOk) res = safeDetect(finder, crop);
                if (res.landmarks?.length) {
                    const lms = uncrop(res.landmarks[0], roi, width, height);
                    const box = bboxOf(lms, width, height);
                    if (isSamePlayer(box, lastBox)) found = { lms, world: res.worldLandmarks![0], box };
                }
            }
            if (!found && (lost % 3 === 0 || !roi)) {
                found = findPlayer(finder, video, cropCtx, width, height, lastBox);
            } else if (found && n % Math.round(sampleFps) === 0) {
                // Once a second, check the whole frame: if a much larger person is now visible
                // (the player walked back into shot while we followed someone far away), switch.
                const res = safeDetect(finder, video);
                const bigger = (res.landmarks || [])
                    .map((lms, i) => ({ lms, world: res.worldLandmarks![i], box: bboxOf(lms, width, height) }))
                    .sort((a, b) => b.box.h - a.box.h)[0];
                if (bigger && bigger.box.h > found.box.h * 1.6) found = bigger;
            }

            if (found) {
                lost = 0;
                lastBox = found.box;
                roi = roiFromBox(found.box, width, height);
                frames.push({ t: Math.round(t * 10000) / 10000, lm: encodeLandmarks(found.lms), wlm: encodeLandmarks(found.world) });
                detected++;
            } else {
                lost++;
                if (lost > sampleFps) {
                    roi = null; // lost for over a second: search from scratch
                    lastBox = null;
                }
                frames.push({ t: Math.round(t * 10000) / 10000, lm: null, wlm: null });
            }

            if (previewCtx && previewCanvas && n % 3 === 0) {
                previewCtx.drawImage(video, 0, 0, previewCanvas.width, previewCanvas.height);
                drawSkeleton(
                    previewCtx,
                    frames[frames.length - 1].lm,
                    { x0: 0, y0: 0, w: previewCanvas.width, h: previewCanvas.height },
                    handedness,
                    colors,
                );
            }
            if (n % 5 === 0 || n === total - 1) {
                onProgress?.({ done: n + 1, total, t, detected });
                await new Promise((r) => setTimeout(r, 0)); // let the UI repaint
            }
        }
        return { video: { width, height, duration }, handedness, source: POSE_SOURCE, frames };
    } finally {
        URL.revokeObjectURL(video.src);
    }
}
