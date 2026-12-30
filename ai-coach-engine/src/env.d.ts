// Type shims so `npx tsc -p ai-coach-engine` checks the vendored sources without installing
// the web app's dependencies. build.mjs defines process.env.* as "" and loads MediaPipe from
// the CDN at runtime.
declare const process: { env: Record<string, string | undefined> };
declare module '@mediapipe/tasks-vision';
