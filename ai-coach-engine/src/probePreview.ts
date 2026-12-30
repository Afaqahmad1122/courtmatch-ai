// Vendored from courtmatch-web src/components/AiCoach/probePreview.ts — keep in sync (see ../README.md).
import type { Box } from "./poseTracking";
import { resolveThemeColor } from "./skeleton";

/**
 * Live view of the sport check ("live scan"): while the device looks at a frame, draw it with a
 * box around the player and each racquet/paddle they hold, its measured length, and what the
 * lengths seen so far suggest. Uses only what the local probe already computes — no extra work
 * for the server.
 */

export interface ProbeLabels {
    player: string;
    racquet: string;
    torso: string;
    tennis: string;
    paddle: string;
    soFar: string;
}

export const DEFAULT_PROBE_LABELS: ProbeLabels = {
    player: "Player",
    racquet: "Racquet/paddle",
    torso: "torso",
    tennis: "tennis-length",
    paddle: "paddle-length",
    soFar: "Length so far",
};

/** What the probe has done so far (for the progress text). */
export interface ProbeProgress {
    phase: "keyframes" | "probe";
    done: number;
    total: number;
    /** Probe frames in which the player was found. */
    framesWithPlayer: number;
    /** Racquet/paddle sightings held by the player so far. */
    sightings: number;
}

/** A held racquet/paddle in video pixels, with its length ÷ torso length. */
export interface ProbeRacquet {
    x: number;
    y: number;
    w: number;
    h: number;
    ratio: number;
}

/** Held sightings needed before the preview says anything (the server's minimum too). */
export const MIN_SIGHTINGS_FOR_VERDICT = 3;

/**
 * The length index of the sightings so far, computed like the server (tennisland-api
 * engine/detection/equipment.ts `lengthIndex`): the third-largest ratio, because most sightings
 * are foreshortened and the top two may be stray boxes. Null until there are enough sightings.
 */
export function lengthIndexSoFar(ratios: number[]): number | null {
    const plausible = ratios.filter((r) => r >= 0.4 && r <= 2.2);
    if (plausible.length < MIN_SIGHTINGS_FOR_VERDICT) return null;
    const sorted = [...plausible].sort((a, b) => b - a);
    return Math.round(sorted[2] * 100) / 100;
}

/**
 * Display-only reading of a length index. The server makes the real decision (with the vision
 * cues too); these bands only avoid showing a verdict for in-between lengths.
 */
export const lengthVerdict = (index: number): "tennis" | "paddle" | null =>
    index >= 1.25 ? "tennis" : index <= 1.05 ? "paddle" : null;

/**
 * One sighting: "Racquet/paddle ≈0.6× torso". No verdict per box — a single sighting is often
 * foreshortened (a tennis racquet pointing at the camera can read 0.6×).
 */
export function racquetLabel(ratio: number, labels: ProbeLabels = DEFAULT_PROBE_LABELS): string {
    return `${labels.racquet} ≈${ratio.toFixed(1)}× ${labels.torso}`;
}

/** All sightings so far: "Length so far ≈1.4× → tennis-length". */
export function lengthSoFarLabel(index: number, labels: ProbeLabels = DEFAULT_PROBE_LABELS): string {
    const verdict = lengthVerdict(index);
    return `${labels.soFar} ≈${index.toFixed(1)}×${verdict ? ` → ${labels[verdict]}` : ""}`;
}

interface Colors {
    player: string;
    racquet: string;
    scan: string;
}

let colors: Colors | null = null;
const themeColors = (): Colors =>
    (colors ??= {
        player: resolveThemeColor("text-primary60", "#736EFF"),
        racquet: resolveThemeColor("text-white", "#FFFFFF"),
        scan: resolveThemeColor("text-primary", "#504AFF"),
    });

/** Canvas size for the preview: at most 640 px wide, keeping the video's aspect ratio. */
export function previewSize(videoW: number, videoH: number, maxW = 640) {
    const width = Math.max(1, Math.min(maxW, videoW || maxW));
    const height = Math.max(1, Math.round(width / ((videoW || 16) / (videoH || 9))));
    return { width, height };
}

function chip(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fg: string, font: number) {
    // Inter_SemiBold is the app's font file (the mobile engine page loads it); Inter on the web.
    ctx.font = `600 ${font}px Inter_SemiBold, Inter, system-ui, sans-serif`;
    const padX = font * 0.5;
    const w = ctx.measureText(text).width + padX * 2;
    const h = font * 1.6;
    const left = Math.max(0, Math.min(ctx.canvas.width - w, x));
    const top = Math.max(0, Math.min(ctx.canvas.height - h, y));
    ctx.fillStyle = "rgba(26, 26, 34, 0.78)";
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = fg;
    ctx.textBaseline = "middle";
    ctx.fillText(text, left + padX, top + h / 2);
}

/**
 * Draws the current probe frame. `progress` (0–1) moves a scan line down the frame as the
 * check runs through the video.
 */
export function drawProbePreview(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    frame: { player?: Box | null; racquets?: ProbeRacquet[]; lengthIndex?: number | null; progress: number },
    labels: ProbeLabels = DEFAULT_PROBE_LABELS,
) {
    const ctx = canvas.getContext("2d");
    const W = video.videoWidth;
    const H = video.videoHeight;
    if (!ctx || !W || !H) return;
    const size = previewSize(W, H);
    if (canvas.width !== size.width || canvas.height !== size.height) {
        canvas.width = size.width;
        canvas.height = size.height;
    }
    const cw = canvas.width;
    const ch = canvas.height;
    const sx = cw / W;
    const sy = ch / H;
    const c = themeColors();
    const font = Math.max(11, Math.round(cw / 42));
    ctx.drawImage(video, 0, 0, cw, ch);

    // Scan line: a soft band that moves down as the check progresses.
    const y = Math.max(0, Math.min(1, frame.progress)) * ch;
    const band = ctx.createLinearGradient(0, y - ch * 0.12, 0, y);
    band.addColorStop(0, "rgba(0,0,0,0)");
    band.addColorStop(1, c.scan);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = band;
    ctx.fillRect(0, y - ch * 0.12, cw, ch * 0.12);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, y - 1, cw, 2);
    ctx.restore();

    ctx.lineWidth = Math.max(2, cw / 320);
    if (frame.player) {
        const p = frame.player;
        ctx.strokeStyle = c.player;
        ctx.strokeRect(p.x0 * sx, p.y0 * sy, p.w * sx, p.h * sy);
        chip(ctx, labels.player, p.x0 * sx, p.y0 * sy - font * 1.7, c.player, font);
    }
    for (const r of frame.racquets ?? []) {
        ctx.strokeStyle = c.racquet;
        ctx.strokeRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
        chip(ctx, racquetLabel(r.ratio, labels), r.x * sx, (r.y + r.h) * sy + font * 0.3, c.racquet, font);
    }
    if (frame.lengthIndex != null) {
        chip(ctx, lengthSoFarLabel(frame.lengthIndex, labels), font * 0.6, ch - font * 2.2, c.racquet, font);
    }
}
