// The subset of courtmatch-web `services/Api/AiCoach` types the vendored engine files use.
export type Handedness = "right" | "left";
export type CompactLandmark = [number, number, number, number?];

export interface PoseFrame {
    t: number;
    lm: CompactLandmark[] | null;
    wlm?: CompactLandmark[] | null;
}

export interface PoseData {
    video: { width: number; height: number; duration: number };
    handedness: Handedness;
    source?: string;
    frames: PoseFrame[];
}

export interface EquipmentSample {
    t: number;
    score: number;
    lengthRatio: number;
    hand: Handedness | null;
    /** 0–1 fine detail in the racquet head (strings), big boxes only. */
    faceTexture?: number;
}

export interface EquipmentProbe {
    source: string;
    framesProbed: number;
    framesWithPlayer: number;
    samples: EquipmentSample[];
}
