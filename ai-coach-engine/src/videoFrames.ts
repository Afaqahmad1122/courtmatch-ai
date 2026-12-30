// Vendored from courtmatch-web src/components/AiCoach/videoFrames.ts — keep in sync (see ../README.md).
// Mobile change: videos are opened from a file:// URL string as well as a File.
/**
 * Browser video helpers shared by pose extraction and sport detection: open a local file,
 * seek reliably, and grab evenly spaced keyframes as JPEGs for the server's sport detector.
 */

/** Shortest clip we analyze (the server enforces the same). */
export const MIN_VIDEO_SEC = 2;
export const DETECTION_FRAME_COUNT = 6;
const KEYFRAME_MAX_PX = 1024;

export function loadVideo(file: File | string, timeoutMs = 20000): Promise<HTMLVideoElement> {
    return new Promise((resolve, reject) => {
        const video = document.createElement("video");
        const fail = () => {
            clearTimeout(timer);
            URL.revokeObjectURL(video.src);
            reject(new Error("This browser cannot play this video. Try an MP4 (H.264) file."));
        };
        // Some codecs (e.g. HEVC in browsers without it) never fire loadeddata or error.
        const timer = setTimeout(fail, timeoutMs);
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.src = typeof file === "string" ? file : URL.createObjectURL(file);
        video.onloadeddata = () => {
            clearTimeout(timer);
            resolve(video);
        };
        video.onerror = fail;
    });
}
export function seek(video: HTMLVideoElement, t: number): Promise<void> {
    return new Promise((resolve) => {
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            video.removeEventListener("seeked", finish);
            resolve();
        };
        video.addEventListener("seeked", finish);
        video.currentTime = t;
        setTimeout(finish, 3000); // never hang on odd files
    });
}

export async function resolveDuration(video: HTMLVideoElement) {
    if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;
    // Some WebM files report Infinity until you seek to the end.
    await seek(video, 1e7);
    const d = video.duration;
    await seek(video, 0);
    return Number.isFinite(d) ? d : video.currentTime;
}

/**
 * Evenly spaced timestamps across the clip, skipping the first and last 5% (fades, titles,
 * someone walking to the camera).
 */
export function keyframeTimes(duration: number, count = DETECTION_FRAME_COUNT): number[] {
    if (!(duration > 0) || count < 1) return [];
    const start = duration * 0.05;
    const span = duration * 0.9;
    return Array.from({ length: count }, (_, i) => Math.round((start + (span * (i + 0.5)) / count) * 100) / 100);
}

/** Longest side of a keyframe, keeping aspect ratio (court lines need resolution; big frames cost more). */
export function keyframeSize(width: number, height: number, maxPx = KEYFRAME_MAX_PX) {
    const scale = Math.min(1, maxPx / Math.max(width, height));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Captures `count` JPEG keyframes from the video for sport detection. Frames are not stored by the server. */
export async function captureKeyframes(file: File, count = DETECTION_FRAME_COUNT): Promise<{ frames: Blob[]; duration: number }> {
    const video = await loadVideo(file);
    try {
        const duration = await resolveDuration(video);
        const { width, height } = keyframeSize(video.videoWidth, video.videoHeight);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        const frames: Blob[] = [];
        for (const t of keyframeTimes(duration, count)) {
            await seek(video, t);
            ctx.drawImage(video, 0, 0, width, height);
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
            if (blob) frames.push(blob);
        }
        return { frames, duration };
    } finally {
        URL.revokeObjectURL(video.src);
    }
}

/** Client-side check before any processing; returns a user-facing error or null. */
export function validateVideoFile(file: File | null | undefined, maxMb = 200): string | null {
    if (!file) return "Choose a video file first.";
    if (!/^video\//.test(file.type) && !/\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(file.name))
        return "That file doesn't look like a video. Use an MP4, MOV or WebM file.";
    if (file.size > maxMb * 1024 * 1024) return `Videos must be under ${maxMb} MB.`;
    return null;
}
