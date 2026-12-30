/**
 * Local files for an AI Coach run. The engine page, the video it reads and the upload parts
 * all live in one cache folder, so the WebView only needs read access to that folder
 * (iOS `allowingReadAccessToURL`) and nothing is left behind after the run.
 */
import { Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import {
  AI_COACH_ENGINE_HTML,
  AI_COACH_ENGINE_VERSION,
} from './engineHtml.generated';

export const AI_COACH_DIR = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/ai-coach`;

export const fileUrl = (path: string) =>
  path.startsWith('file://') ? path : `file://${path}`;
export const stripFileUrl = (uri: string) =>
  decodeURI(uri.replace(/^file:\/\//, ''));

async function ensureDir() {
  const fs = ReactNativeBlobUtil.fs;
  if (!(await fs.isDir(AI_COACH_DIR))) await fs.mkdir(AI_COACH_DIR);
}

/** The app's font file used by the live-scan labels (same Inter as the rest of the app). */
export const ENGINE_FONT = 'Inter_SemiBold.ttf';

/**
 * Copies the bundled font next to the engine page so the WebView can load it (it may only read
 * this folder). Best effort: without it the labels use the system font.
 */
async function ensureFont() {
  const fs = ReactNativeBlobUtil.fs;
  const dest = `${AI_COACH_DIR}/${ENGINE_FONT}`;
  if (await fs.exists(dest)) return;
  const src =
    Platform.OS === 'android'
      ? fs.asset(`fonts/${ENGINE_FONT}`)
      : `${fs.dirs.MainBundleDir}/${ENGINE_FONT}`;
  await fs.cp(src, dest).catch(() => undefined);
}

/** Writes the engine page (once per version) and returns its file:// URL. */
export async function engineHtmlUrl(): Promise<string> {
  await ensureDir();
  await ensureFont();
  const path = `${AI_COACH_DIR}/engine-${AI_COACH_ENGINE_VERSION}.html`;
  if (!(await ReactNativeBlobUtil.fs.exists(path))) {
    await ReactNativeBlobUtil.fs.writeFile(path, AI_COACH_ENGINE_HTML, 'utf8');
  }
  return fileUrl(path);
}

/** Copies the picked video next to the engine page; returns its path. */
export async function stageVideo(pickedPath: string, ext = 'mp4') {
  await ensureDir();
  const dest = `${AI_COACH_DIR}/video-${Date.now()}.${ext.replace(/[^a-z0-9]/gi, '') || 'mp4'}`;
  await ReactNativeBlobUtil.fs.cp(stripFileUrl(pickedPath), dest);
  return dest;
}

/** Writes a base64 JPEG keyframe; returns its path. */
export async function writeFrame(base64: string, index: number) {
  await ensureDir();
  const path = `${AI_COACH_DIR}/frame-${Date.now()}-${index}.jpg`;
  await ReactNativeBlobUtil.fs.writeFile(path, base64, 'base64');
  return path;
}

/** Writes the poses JSON (the upload's `poses` file part); returns its path. */
export async function writePoses(json: string) {
  await ensureDir();
  const path = `${AI_COACH_DIR}/poses-${Date.now()}.json`;
  await ReactNativeBlobUtil.fs.writeFile(path, json, 'utf8');
  return path;
}

/** Best-effort cleanup of a run's files (the engine page stays cached). */
export async function removeFiles(paths: Array<string | null | undefined>) {
  await Promise.all(
    paths
      .filter((p): p is string => !!p)
      .map(p => ReactNativeBlobUtil.fs.unlink(p).catch(() => undefined)),
  );
}
