// Vendored from courtmatch-web src/components/AiCoach/equipmentProbe.ts — keep in sync (see ../README.md).
// Mobile change: videos are opened from a file:// URL string as well as a File.
import type { EquipmentProbe, EquipmentSample, Handedness } from "./types";
import { CROP_PX, WASM_URL, drawCrop, findPlayer, loadPoseLandmarkers } from "./poseExtractor";
import { Box, Landmark, roiFromBox } from "./poseTracking";
import { DETECTION_FRAME_COUNT, keyframeSize, keyframeTimes, loadVideo, resolveDuration, seek } from "./videoFrames";
import {
    DEFAULT_PROBE_LABELS,
    ProbeLabels,
    ProbeProgress,
    ProbeRacquet,
    drawProbePreview,
    lengthIndexSoFar,
} from "./probePreview";
import { measureFace } from "./racquetFace";

/**
 * On-device sport cues that cost no AI tokens.
 *
 * For a couple of dozen frames we find the player (MediaPipe Pose) and run a small object
 * detector (EfficientDet-Lite0, COCO "tennis racket") on a crop around them. For every
 * racquet/paddle held near a wrist we record its length relative to the player's torso:
 * a tennis racquet (~69 cm) reads about 1.3–1.7 torso lengths, a pickleball paddle (≤ 43 cm)
 * about 0.6–1.0. The server turns these raw measurements into a detection cue.
 *
 * Each sighting also records which hand holds it; the server uses that to tell right- from
 * left-handed players (moving sightings only count fully, a racquet may just be carried).
 *
 * The same pass picks the keyframes sent to the vision model: a few full frames for court
 * context plus close-up crops of the player where the racquet was detected best. Crops are
 * smaller images, so this uses fewer AI tokens than sending only full frames.
 */
const DETECTOR_URL =
    process.env.NEXT_PUBLIC_AI_COACH_DETECTOR_MODEL_URL ||
    "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/latest/efficientdet_lite0.tflite";
export const DETECTOR_SOURCE = "mediapipe-efficientdet-lite0";

/** Frames analysed locally (not sent anywhere). 40 gives enough racquet sightings to tell the racquet hand. */
export const PROBE_FRAME_COUNT = 40;
/** Of the images sent to the vision model, how many are player close-ups. */
export const CROP_KEYFRAMES = 2;
const MIN_SCORE = 0.3;

type BoundingBox = { originX: number; originY: number; width: number; height: number };
type Detector = {
    detect: (image: CanvasImageSource) => {
        detections?: Array<{ boundingBox?: BoundingBox; categories?: Array<{ categoryName?: string; score?: number }> }>;
    };
};

let detectorPromise: Promise<Detector> | null = null;

export function loadRacketDetector(): Promise<Detector> {
    if (!detectorPromise) {
        detectorPromise = (async () => {
            const { FilesetResolver, ObjectDetector } = await import("@mediapipe/tasks-vision");
            const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
            const options = (delegate: "CPU") => ({
                baseOptions: { modelAssetPath: DETECTOR_URL, delegate },
                runningMode: "IMAGE" as const,
                scoreThreshold: 0.2,
                maxResults: 5,
                categoryAllowlist: ["tennis racket"],
            });
            // CPU on purpose: it's only ~24 small crops, and the GPU delegate returned no detections
            // at all on some WebGL implementations (pose detection is unaffected).
            return (await ObjectDetector.createFromOptions(fileset, options("CPU"))) as unknown as Detector;
        })().catch((e) => {
            detectorPromise = null;
            throw e;
        });
    }
    return detectorPromise;
}

/** Evenly spaced probe times (skipping the first and last 5%). */
export const probeTimes = (duration: number, count = PROBE_FRAME_COUNT) => keyframeTimes(duration, count);

/** Pixel distance between the shoulder midpoint and the hip midpoint. */
export function torsoPx(lms: Landmark[], W: number, H: number): number {
    const mid = (a: number, b: number) => ({ x: ((lms[a].x + lms[b].x) / 2) * W, y: ((lms[a].y + lms[b].y) / 2) * H });
    const s = mid(11, 12);
    const h = mid(23, 24);
    return Math.hypot(s.x - h.x, s.y - h.y);
}

/**
 * Racquet length ÷ torso length for one detection, or null if the object isn't held by the
 * player (no wrist within half its size of the box). The box diagonal is used as the
 * length: for a thin object it's the length at any rotation, and foreshortening only shortens it.
 */
export function racketLengthRatio(
    box: { x: number; y: number; w: number; h: number },
    wrists: Array<{ x: number; y: number }>,
    torso: number,
): number | null {
    if (!(torso > 5) || !(box.w > 0) || !(box.h > 0)) return null;
    // The detector usually boxes the head, so the hand on the grip sits just outside it.
    const m = 0.5 * Math.max(box.w, box.h);
    const held = wrists.some((p) => p.x >= box.x - m && p.x <= box.x + box.w + m && p.y >= box.y - m && p.y <= box.y + box.h + m);
    if (!held) return null;
    return Math.round((Math.hypot(box.w, box.h) / torso) * 100) / 100;
}

/**
 * Which wrist holds the racquet: the one at the grip (within half the box size) while the
 * other is clearly away (at least one box size). Two hands on the racquet → null.
 */
export function holdingHand(
    box: { x: number; y: number; w: number; h: number },
    wrists: { left: { x: number; y: number }; right: { x: number; y: number } },
): Handedness | null {
    const size = Math.max(box.w, box.h);
    if (!(size > 0)) return null;
    const d = (p: { x: number; y: number }) =>
        Math.hypot(Math.max(box.x - p.x, 0, p.x - (box.x + box.w)), Math.max(box.y - p.y, 0, p.y - (box.y + box.h))) / size;
    const l = d(wrists.left);
    const r = d(wrists.right);
    if (l <= 0.5 && r >= 1) return "left";
    if (r <= 0.5 && l >= 1) return "right";
    return null;
}

export interface ProbeResult {
    /** Images for the vision model: full keyframes first, then player close-ups. */
    frames: Blob[];
    cropCount: number;
    duration: number;
    equipment: EquipmentProbe | null;
}

const toJpeg = (canvas: HTMLCanvasElement) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));

export interface ProbeOptions {
    signal?: AbortSignal;
    /** Live scan: each frame looked at is drawn here with the player and racquet boxes. */
    previewCanvas?: HTMLCanvasElement | null;
    /** Text for the preview (translated on mobile). */
    labels?: ProbeLabels;
    onProgress?: (p: ProbeProgress) => void;
}

/**
 * Runs the local equipment probe and picks the vision keyframes. Needs the pose model
 * (already required for the analysis); if the detector can't load, it still returns keyframes.
 */
export async function probeVideo(file: File | string, options: ProbeOptions = {}): Promise<ProbeResult> {
    const { signal, previewCanvas, labels = DEFAULT_PROBE_LABELS, onProgress } = options;
    const [{ finder }, detector] = await Promise.all([loadPoseLandmarkers(), loadRacketDetector().catch(() => null)]);
    const video = await loadVideo(file);
    try {
        const duration = await resolveDuration(video);
        const W = video.videoWidth;
        const H = video.videoHeight;

        const crop = document.createElement("canvas");
        crop.width = crop.height = CROP_PX;
        const cropCtx = crop.getContext("2d")!;

        // Full keyframes for court and net context.
        const fullCount = DETECTION_FRAME_COUNT - (detector ? CROP_KEYFRAMES : 0);
        const size = keyframeSize(W, H);
        const full = document.createElement("canvas");
        full.width = size.width;
        full.height = size.height;
        const fullCtx = full.getContext("2d")!;
        const frames: Blob[] = [];
        const fullTimes = keyframeTimes(duration, fullCount);
        const steps = fullTimes.length + (detector ? PROBE_FRAME_COUNT : 0);
        let framesWithPlayer = 0;
        const samples: EquipmentSample[] = [];
        const show = (
            step: number,
            progress: ProbeProgress,
            overlay: { player?: Box | null; racquets?: ProbeRacquet[] } = {},
        ) => {
            if (previewCanvas) {
                const lengthIndex = lengthIndexSoFar(samples.map((x) => x.lengthRatio));
                drawProbePreview(previewCanvas, video, { ...overlay, lengthIndex, progress: step / steps }, labels);
            }
            onProgress?.(progress);
        };
        for (const [i, t] of fullTimes.entries()) {
            if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
            await seek(video, t);
            fullCtx.drawImage(video, 0, 0, size.width, size.height);
            const blob = await toJpeg(full);
            if (blob) frames.push(blob);
            show(i + 1, { phase: "keyframes", done: i + 1, total: fullTimes.length, framesWithPlayer: 0, sightings: 0 });
        }
        if (!detector) return { frames, cropCount: 0, duration, equipment: null };

        // Local probe: racquet length relative to the player, plus the best close-ups.
        const closeUps: Array<{ score: number; blob: Blob }> = [];
        for (const [k, t] of probeTimes(duration).entries()) {
            if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
            await seek(video, t);
            const player = findPlayer(finder, video, cropCtx, W, H, null);
            const step = fullTimes.length + k + 1;
            const progress = (): ProbeProgress => ({
                phase: "probe",
                done: k + 1,
                total: PROBE_FRAME_COUNT,
                framesWithPlayer,
                sightings: samples.length,
            });
            if (!player) {
                show(step, progress());
                continue;
            }
            framesWithPlayer++;
            const held: ProbeRacquet[] = [];
            const roi = roiFromBox(player.box, W, H);
            drawCrop(cropCtx, video, roi);
            const scale = roi.s / CROP_PX;
            const torso = torsoPx(player.lms, W, H);
            const [left, right] = [15, 16].map((i) => ({ x: player.lms[i].x * W, y: player.lms[i].y * H }));
            const wrists = [left, right];
            let best = 0;
            let raw: NonNullable<ReturnType<Detector["detect"]>["detections"]> = [];
            try {
                raw = detector.detect(crop).detections || [];
            } catch (e) {
                console.warn("AI Coach: racquet detector failed on a frame", e);
            }
            for (const d of raw) {
                const score = d.categories?.[0]?.score ?? 0;
                const b = d.boundingBox;
                if (!b || score < MIN_SCORE) continue;
                const box = { x: roi.x + b.originX * scale, y: roi.y + b.originY * scale, w: b.width * scale, h: b.height * scale };
                const lengthRatio = racketLengthRatio(box, wrists, torso);
                if (lengthRatio === null) continue;
                // See-through strung head (tennis) vs solid face (pickleball), from the frame itself.
                const face = measureFace(video, box);
                samples.push({
                    t: Math.round(t * 100) / 100,
                    score: Math.round(score * 100) / 100,
                    lengthRatio,
                    hand: holdingHand(box, { left, right }),
                    ...(face !== null ? { faceTexture: face } : {}),
                });
                held.push({ ...box, ratio: lengthRatio });
                best = Math.max(best, score);
            }
            show(step, progress(), { player: player.box, racquets: held });
            if (best > 0) {
                const blob = await toJpeg(crop);
                if (blob) closeUps.push({ score: best, blob });
            }
        }
        const picked = closeUps.sort((a, b) => b.score - a.score).slice(0, CROP_KEYFRAMES);
        // Without a good close-up, fall back to full frames so the model still gets 6 images.
        if (picked.length < CROP_KEYFRAMES) {
            for (const t of keyframeTimes(duration, CROP_KEYFRAMES - picked.length)) {
                await seek(video, Math.min(duration, t + 0.37));
                fullCtx.drawImage(video, 0, 0, size.width, size.height);
                const blob = await toJpeg(full);
                if (blob) frames.push(blob);
            }
        }
        return {
            frames: [...frames, ...picked.map((p) => p.blob)],
            cropCount: picked.length,
            duration,
            equipment: { source: DETECTOR_SOURCE, framesProbed: PROBE_FRAME_COUNT, framesWithPlayer, samples },
        };
    } finally {
        URL.revokeObjectURL(video.src);
    }
}
