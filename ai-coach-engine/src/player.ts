/**
 * Runs inside the AI Coach player WebView (src/screens/aiCoach/components/AiCoachVideoPlayer.tsx):
 * the stored video with the detected skeleton drawn on top, as on the web results page.
 * The stroke timeline and toggles are native; this page only plays and draws.
 *
 *   RN → page: window.aiCoachPlayer.run({ type, ... })
 *   page → RN: { type: "ready" | "time" | "error", ... }
 */
import { containBox, frameAt } from "./poseTracking";
import { drawSkeleton, themeSkeletonColors } from "./skeleton";
import type { Handedness, PoseData } from "./types";

type Command =
    | { type: "load"; src: string }
    | { type: "posesChunk"; i: number; n: number; chunk: string }
    | { type: "options"; skeleton?: boolean; slowMotion?: boolean; handedness?: Handedness }
    | { type: "seek"; t: number; play?: boolean };

declare global {
    interface Window {
        ReactNativeWebView?: { postMessage: (m: string) => void };
        aiCoachPlayer: { run: (cmd: Command) => void };
    }
}

const post = (m: Record<string, unknown>) => window.ReactNativeWebView?.postMessage(JSON.stringify(m));

const video = document.getElementById("video") as HTMLVideoElement;
const canvas = document.getElementById("overlay") as HTMLCanvasElement;
let poses: PoseData | null = null;
let parts: string[] = [];
let skeleton = true;
let slowMotion = false;
let handedness: Handedness = "right";
let colors: ReturnType<typeof themeSkeletonColors> | null = null;
let lastSent = -1;

const rate = () => (slowMotion ? 0.35 : 1);

function draw() {
    requestAnimationFrame(draw);
    const now = video.currentTime || 0;
    if (Math.abs(now - lastSent) > 0.1) {
        lastSent = now;
        post({ type: "time", t: Math.round(now * 100) / 100 });
    }
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
        canvas.width = cw * dpr;
        canvas.height = ch * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!skeleton || !video.videoWidth || !poses) return;
    colors ??= themeSkeletonColors();
    const frame = frameAt(poses.frames, now);
    if (frame?.lm) drawSkeleton(ctx, frame.lm, containBox(video.videoWidth, video.videoHeight, cw, ch), handedness, colors);
}

function run(cmd: Command) {
    try {
        if (cmd.type === "load") {
            video.src = cmd.src;
        } else if (cmd.type === "posesChunk") {
            if (cmd.i === 0) parts = [];
            parts[cmd.i] = cmd.chunk;
            if (parts.filter((p) => p !== undefined).length === cmd.n) {
                poses = JSON.parse(parts.join(""));
                parts = [];
            }
        } else if (cmd.type === "options") {
            if (cmd.skeleton !== undefined) skeleton = cmd.skeleton;
            if (cmd.slowMotion !== undefined) slowMotion = cmd.slowMotion;
            if (cmd.handedness) handedness = cmd.handedness;
            video.playbackRate = rate();
        } else if (cmd.type === "seek") {
            video.currentTime = Math.max(0, cmd.t);
            video.playbackRate = rate();
            if (cmd.play) video.play().catch(() => undefined);
        }
    } catch (e: any) {
        post({ type: "error", message: e?.message || String(e) });
    }
}

video.addEventListener("error", () => post({ type: "error", message: "The video couldn't be played." }));
video.addEventListener("loadedmetadata", () => post({ type: "loaded", duration: video.duration }));
window.aiCoachPlayer = { run };
draw();
post({ type: "ready" });
