// Vendored from courtmatch-web src/components/AiCoach/racquetFace.ts — keep in sync (see ../README.md).
/**
 * Is the racquet/paddle head see-through? A tennis racquet has an open oval frame strung with a
 * grid of strings, so the head is full of fine detail: the strings themselves and whatever shows
 * through them (court, fence, sky, the player's shirt). A pickleball paddle has a solid, opaque
 * face, so its box is mostly one smooth surface.
 *
 * Measured on the device, per detected racquet, from a sample of the frame around the
 * detector's box — no AI tokens. Only boxes big enough for strings to be resolvable are
 * measured. The server combines it with the length reading (tennisland-api
 * engine/detection/equipment.ts).
 *
 * Calibration (browser, September 2026 test clips, boxes ≥ 90 px): tennis clips 0.30–0.60 median
 * texture, pickleball paddles 0.12–0.17. Blurry or distant heads read low, which is why a low
 * reading only counts together with other evidence on the server.
 */

/** Pixels per side of the sample drawn around a box. */
export const FACE_SAMPLE_PX = 128;
/** Margin around the box (fraction of its size), so the head can sit off-centre in the box. */
export const FACE_MARGIN = 0.35;
/** Smallest box side (video pixels) for which strings can show up at all. */
export const FACE_MIN_BOX_PX = 90;
/** A pixel counts as "fine detail" when its Laplacian is at least this (0–255 gray). */
const DETAIL_LAPLACIAN = 25;

/**
 * Share (0–1) of the box's pixels with fine detail, from an n×n RGBA sample of the box plus
 * `margin` on each side. Null when too much of the box lies outside the frame.
 */
export function faceTexture(rgba: Uint8ClampedArray, n = FACE_SAMPLE_PX, margin = FACE_MARGIN): number | null {
    const b0 = Math.round((n * margin) / (1 + 2 * margin));
    const b1 = n - b0;
    const gray = (x: number, y: number) => {
        const i = (y * n + x) * 4;
        return (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3;
    };
    let outside = 0;
    for (let y = b0; y < b1; y++) for (let x = b0; x < b1; x++) if (rgba[(y * n + x) * 4 + 3] < 128) outside++;
    if (outside > 0.3 * (b1 - b0) * (b1 - b0)) return null;
    let detail = 0;
    let total = 0;
    for (let y = b0 + 1; y < b1 - 1; y++) {
        for (let x = b0 + 1; x < b1 - 1; x++) {
            const lap = Math.abs(4 * gray(x, y) - gray(x - 1, y) - gray(x + 1, y) - gray(x, y - 1) - gray(x, y + 1));
            if (lap >= DETAIL_LAPLACIAN) detail++;
            total++;
        }
    }
    return total ? Math.round((detail / total) * 100) / 100 : null;
}

let sampler: CanvasRenderingContext2D | null = null;

/** Samples the frame around a box (video pixels) and measures its texture; null if too small. */
export function measureFace(video: HTMLVideoElement, box: { x: number; y: number; w: number; h: number }): number | null {
    if (!(Math.min(box.w, box.h) >= FACE_MIN_BOX_PX)) return null;
    if (!sampler) {
        const c = document.createElement("canvas");
        c.width = c.height = FACE_SAMPLE_PX;
        sampler = c.getContext("2d", { willReadFrequently: true });
    }
    const ctx = sampler;
    if (!ctx) return null;
    const mx = box.w * FACE_MARGIN;
    const my = box.h * FACE_MARGIN;
    ctx.clearRect(0, 0, FACE_SAMPLE_PX, FACE_SAMPLE_PX);
    // Parts outside the video stay transparent and are ignored.
    ctx.drawImage(video, box.x - mx, box.y - my, box.w + 2 * mx, box.h + 2 * my, 0, 0, FACE_SAMPLE_PX, FACE_SAMPLE_PX);
    try {
        return faceTexture(ctx.getImageData(0, 0, FACE_SAMPLE_PX, FACE_SAMPLE_PX).data);
    } catch {
        return null; // tainted canvas etc.: no face reading, the length still counts
    }
}
