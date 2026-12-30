// Vendored from courtmatch-web src/components/AiCoach/skeleton.ts — keep in sync (see ../README.md).
// Mobile change: videos are opened from a file:// URL string as well as a File.
import type { CompactLandmark, Handedness } from "./types";

export const POSE_CONNECTIONS: Array<[number, number]> = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
    [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30], [15, 19], [16, 20],
];

const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export interface SkeletonColors {
    /** Racket arm. */
    accent: string;
    /** Other limbs. */
    limb: string;
    /** Joint dots. */
    joint: string;
}

/**
 * Canvas can't use Tailwind classes, so resolve theme tokens at runtime from a probe
 * element (e.g. "text-primary60") instead of hardcoding hex values.
 */
export const resolveThemeColor = (className: string, fallback = "currentColor") => {
    if (typeof document === "undefined") return fallback;
    const probe = document.createElement("span");
    probe.className = className;
    probe.style.display = "none";
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color || fallback;
};

export const themeSkeletonColors = (): SkeletonColors => ({
    accent: resolveThemeColor("text-primary60"),
    limb: resolveThemeColor("text-white"),
    joint: resolveThemeColor("text-primary"),
});

export function drawSkeleton(
    ctx: CanvasRenderingContext2D,
    lm: CompactLandmark[] | null | undefined,
    box: { x0: number; y0: number; w: number; h: number },
    handedness: Handedness,
    colors: SkeletonColors,
) {
    if (!lm) return;
    const { x0, y0, w, h } = box;
    const point = (i: number): [number, number] => [x0 + lm[i][0] * w, y0 + lm[i][1] * h];
    const visible = (i: number) => (lm[i][3] ?? 1) >= 0.3;
    const racketArm = handedness === "left" ? [11, 13, 15] : [12, 14, 16];

    ctx.lineWidth = Math.max(2, w / 300);
    ctx.lineCap = "round";
    for (const [a, b] of POSE_CONNECTIONS) {
        if (!visible(a) || !visible(b)) continue;
        ctx.strokeStyle = racketArm.includes(a) && racketArm.includes(b) ? colors.accent : colors.limb;
        ctx.beginPath();
        ctx.moveTo(...point(a));
        ctx.lineTo(...point(b));
        ctx.stroke();
    }
    ctx.fillStyle = colors.joint;
    for (const i of JOINTS) {
        if (!visible(i)) continue;
        ctx.beginPath();
        ctx.arc(...point(i), ctx.lineWidth * 1.3, 0, Math.PI * 2);
        ctx.fill();
    }
}
