// Vendored from courtmatch-web src/components/AiCoach/poseTracking.ts — keep in sync (see ../README.md).
// Mobile change: videos are opened from a file:// URL string as well as a File.
import type { CompactLandmark, PoseFrame } from "./types";

/** Minimal landmark shape shared by MediaPipe results and our tests. */
export interface Landmark {
    x: number;
    y: number;
    z: number;
    visibility?: number;
}

export interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
}

/** Square crop in video pixels. */
export interface Roi {
    x: number;
    y: number;
    s: number;
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

/** Bounding box (pixels) of the visible landmarks. */
export const bboxOf = (lms: Landmark[], W: number, H: number): Box => {
    const visible = lms.filter((l) => (l.visibility ?? 1) > 0.3);
    const use = visible.length >= 5 ? visible : lms;
    const xs = use.map((l) => l.x * W);
    const ys = use.map((l) => l.y * H);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};

/** Square crop around a player, padded so a racket swing stays inside. */
export const roiFromBox = (b: Box, W: number, H: number): Roi => {
    const size = Math.min(Math.max(W, H), Math.max(b.w, b.h) * 1.9);
    const s = Math.max(size, Math.min(W, H) * 0.25);
    return { x: b.cx - s / 2, y: b.cy - s / 2, s };
};

/** Map crop-normalised landmarks back to full-frame normalised coords. */
export const uncrop = (lms: Landmark[], roi: Roi, W: number, H: number): Landmark[] =>
    lms.map((l) => ({
        x: (roi.x + l.x * roi.s) / W,
        y: (roi.y + l.y * roi.s) / H,
        z: (l.z * roi.s) / W,
        visibility: l.visibility,
    }));

/** True when a new detection is plausibly the same player as last frame. */
export const isSamePlayer = (box: Box, last: Box | null) =>
    !last || Math.hypot(box.cx - last.cx, box.cy - last.cy) < Math.max(last.h, 50) * 1.2;

export const encodeLandmarks = (lms: Landmark[]): CompactLandmark[] =>
    lms.map((l) => [r4(l.x), r4(l.y), r4(l.z), Math.round((l.visibility ?? 1) * 100) / 100]);

/** Pose frame nearest to time t (within 0.2 s), via binary search. */
export const frameAt = (frames: PoseFrame[] | undefined, t: number): PoseFrame | null => {
    if (!frames?.length) return null;
    let lo = 0;
    let hi = frames.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (frames[mid].t < t) lo = mid + 1;
        else hi = mid;
    }
    if (lo > 0 && Math.abs(frames[lo - 1].t - t) < Math.abs(frames[lo].t - t)) lo--;
    return Math.abs(frames[lo].t - t) < 0.2 ? frames[lo] : null;
};

/** Where an object-fit: contain video actually sits inside its box. */
export const containBox = (videoW: number, videoH: number, boxW: number, boxH: number) => {
    const vr = videoW / videoH;
    const br = boxW / boxH;
    const w = br > vr ? boxH * vr : boxW;
    const h = br > vr ? boxH : boxW / vr;
    return { x0: (boxW - w) / 2, y0: (boxH - h) / 2, w, h };
};
