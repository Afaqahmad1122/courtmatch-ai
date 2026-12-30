# ai-coach-engine

The on-device part of AI Coach for the mobile app: the same pose-extraction and racquet-probe code as the web app, run inside a WebView.

- **Pose detection:** MediaPipe Pose Landmarker.
- **Racquet probe:** MediaPipe EfficientDet.
- **No AI tokens are used here.** Only the keyframes that go to sport detection reach an AI provider, and that call happens on the server.

## Layout

| File | What it is |
| --- | --- |
| `src/videoFrames.ts`, `src/poseTracking.ts`, `src/skeleton.ts`, `src/poseExtractor.ts`, `src/equipmentProbe.ts`, `src/probePreview.ts`, `src/racquetFace.ts` | Vendored from courtmatch-web `src/components/AiCoach/`. The only changes: the import path of the types (`./types`) and support for opening a video from a `file://` URL string as well as a `File`. |
| `src/types.ts` | The pose and equipment types those files need (a subset of the web `services/Api/AiCoach` types). |
| `src/bridge.ts` | The engine page. It exposes `window.aiCoachEngine.run(cmd)`, which handles `load`, `probe` (with translated live-scan `labels`; reports `probeProgress`), `poses` and `cancel`, and replies through `ReactNativeWebView.postMessage`. The page's canvas shows the live scan during `probe` and the skeleton during `poses`. |
| `src/player.ts` | The results player page. It plays the stored video, draws the skeleton on top, and exposes `window.aiCoachPlayer.run(cmd)`, which handles `load`, `posesChunk`, `options` and `seek`. |
| `src/env.d.ts` | Type shims, so `npx tsc -p ai-coach-engine` works without the web app's dependencies. |
| `build.mjs` | Bundles both pages with esbuild (through `npx`, so it isn't an app dependency) into `src/screens/aiCoach/engine/engineHtml.generated.ts`. |

The protocol types that React Native uses live in `src/screens/aiCoach/engine/engineProtocol.ts`.

MediaPipe isn't bundled. The page imports `@mediapipe/tasks-vision@1.0.1` from jsDelivr, which is the same pinned version the web app uses. The WASM runtime and the models (about 14 MB) download on first use and are cached by the WebView, so the phone needs a connection the first time.

## Keeping in sync with the web app

When the web engine changes:

1. Copy the changed files from courtmatch-web `src/components/AiCoach/` into `src/`.
2. Re-apply the two mobile changes listed in the table above.
3. Run the build and the checks:

   ```bash
   node ai-coach-engine/build.mjs     # regenerates engineHtml.generated.ts (commit it)
   npx tsc -p ai-coach-engine         # type-check the engine sources
   yarn test -- aiCoach               # protocol + screen tests
   ```

`AI_COACH_ENGINE_VERSION` is a hash of the page. The app writes the page to its cache folder as `engine-<version>.html`, so a new build replaces the cached copy automatically.

This is JavaScript only, so it can ship over CodePush. It needs no native changes: `react-native-webview`, `react-native-blob-util` and `react-native-image-crop-picker` are already in the app.

## Checking the pages in a browser

The generated HTML runs in desktop Chromium when it's opened from `file://` with `--allow-file-access-from-files`. Stub `window.ReactNativeWebView = { postMessage }` before the page loads, then call `window.aiCoachEngine.run(...)` or `window.aiCoachPlayer.run(...)` with the same commands the app sends.

iOS WKWebView and Android WebView still need a check on real devices or simulators. The things to watch are file access to the cache folder, video decoding, and WebGL/WASM performance.
