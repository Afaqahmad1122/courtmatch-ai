/**
 * The on-device AI Coach engine: a WebView running the same MediaPipe pose + racquet pipeline
 * as the web app (ai-coach-engine/, no AI tokens). React Native drives it with commands and
 * gets back keyframes, racquet measurements and the pose landmarks to upload.
 *
 * The page and the video live in the app cache folder (engineFiles.ts), so the WebView reads
 * the video from a file:// URL without copying it through the JS bridge. While poses are
 * extracted, the WebView itself shows the live skeleton preview.
 */
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Logger } from '../../../utils/functions';
import type { EquipmentProbe, Handedness } from '../types';
import { AI_COACH_DIR, engineHtmlUrl, fileUrl } from './engineFiles';
import {
  ChunkBuffer,
  EngineCommand,
  PoseProgress,
  ProbeLabels,
  ProbeProgress,
  commandScript,
  parseEngineMessage,
} from './engineProtocol';

export interface ProbeResult {
  /** Base64 JPEGs: full keyframes first, then `cropCount` player close-ups. */
  frames: string[];
  cropCount: number;
  duration: number;
  equipment: EquipmentProbe | null;
}

export interface AiCoachEngineHandle {
  /** Downloads/initialises the pose model and racquet detector (first run ~14 MB). */
  load: () => Promise<void>;
  /** Sport check; the engine view shows a live scan of each frame while it runs. */
  probe: (
    videoPath: string,
    opts?: { labels?: ProbeLabels; onProgress?: (p: ProbeProgress) => void },
  ) => Promise<ProbeResult>;
  /** Resolves with the poses JSON string (the upload's `poses` file). */
  extractPoses: (
    videoPath: string,
    opts: {
      sampleFps: number;
      handedness: Handedness;
      onProgress?: (p: PoseProgress) => void;
    },
  ) => Promise<string>;
  cancel: () => void;
}

interface Pending {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
  onProgress?: (p: PoseProgress) => void;
  onProbeProgress?: (p: ProbeProgress) => void;
  chunks: ChunkBuffer;
}

const abortError = (message = 'Cancelled') => {
  const e = new Error(message);
  e.name = 'AbortError';
  return e;
};

const READY_TIMEOUT_MS = 30000;

let seq = 0;
const nextId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;

const AiCoachEngine = forwardRef<
  AiCoachEngineHandle,
  { style?: StyleProp<ViewStyle> }
>(function AiCoachEngine({ style }, ref) {
  const webRef = useRef<WebView<{}>>(null);
  const [htmlUrl, setHtmlUrl] = useState<string | null>(null);
  const pending = useRef(new Map<string, Pending>());
  const ready = useRef<{
    promise: Promise<void>;
    resolve: () => void;
    reject: (e: Error) => void;
  } | null>(null);

  /** New "page is ready" promise; callers still waiting on the old one fail right away. */
  const resetReady = useCallback((reason?: Error) => {
    if (reason) ready.current?.reject(reason);
    let resolve: () => void = () => undefined;
    let reject: (e: Error) => void = () => undefined;
    const promise = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    promise.catch(() => undefined); // nobody may be waiting
    ready.current = { promise, resolve, reject };
  }, []);
  if (!ready.current) resetReady();

  useEffect(() => {
    let alive = true;
    engineHtmlUrl()
      .then(url => alive && setHtmlUrl(url))
      .catch(e => Logger({ data: e, code: 'ai coach engine html' }));
    const map = pending.current;
    return () => {
      alive = false;
      map.forEach(p => p.reject(abortError()));
      map.clear();
    };
  }, []);

  const failAll = useCallback((message: string) => {
    pending.current.forEach(p => p.reject(new Error(message)));
    pending.current.clear();
  }, []);

  const send = useCallback(
    async <T,>(
      cmd: Exclude<EngineCommand, { type: 'cancel' }>,
      onProgress?: (p: PoseProgress) => void,
      onProbeProgress?: (p: ProbeProgress) => void,
    ): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        ready.current!.promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                new Error(
                  "Couldn't start the video engine. Check your connection and try again.",
                ),
              ),
            READY_TIMEOUT_MS,
          );
        }),
      ]).finally(() => clearTimeout(timer));
      return new Promise<T>((resolve, reject) => {
        pending.current.set(cmd.id, {
          resolve,
          reject,
          onProgress,
          onProbeProgress,
          chunks: new ChunkBuffer(),
        });
        webRef.current?.injectJavaScript(commandScript(cmd));
      });
    },
    [],
  );

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    const m = parseEngineMessage(e.nativeEvent.data);
    if (!m) return;
    if (m.type === 'ready') {
      ready.current?.resolve();
      return;
    }
    if (m.type === 'log') {
      Logger({ data: m.message, code: 'ai coach engine' });
      return;
    }
    const p = m.id ? pending.current.get(m.id) : undefined;
    if (!p || !m.id) return;
    switch (m.type) {
      case 'loaded':
        pending.current.delete(m.id);
        p.resolve(undefined);
        break;
      case 'probe':
        pending.current.delete(m.id);
        p.resolve({
          frames: m.frames,
          cropCount: m.cropCount,
          duration: m.duration,
          equipment: m.equipment,
        } as ProbeResult);
        break;
      case 'progress':
        p.onProgress?.(m);
        break;
      case 'probeProgress':
        p.onProbeProgress?.(m);
        break;
      case 'chunk': {
        const full = p.chunks.add(m.i, m.n, m.chunk);
        if (full !== null) {
          pending.current.delete(m.id);
          p.resolve(full);
        }
        break;
      }
      case 'error':
        pending.current.delete(m.id);
        p.reject(
          m.name === 'AbortError' ? abortError(m.message) : new Error(m.message),
        );
        break;
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      load: () => send<void>({ type: 'load', id: nextId() }),
      probe: (path, opts) =>
        send<ProbeResult>(
          { type: 'probe', id: nextId(), uri: fileUrl(path), labels: opts?.labels },
          undefined,
          opts?.onProgress,
        ),
      extractPoses: (path, { sampleFps, handedness, onProgress }) =>
        send<string>(
          {
            type: 'poses',
            id: nextId(),
            uri: fileUrl(path),
            sampleFps,
            handedness,
          },
          onProgress,
        ),
      cancel: () => {
        webRef.current?.injectJavaScript(commandScript({ type: 'cancel' }));
        pending.current.forEach(p => p.reject(abortError()));
        pending.current.clear();
      },
    }),
    [send],
  );

  // The page reloads after a crash (e.g. low memory): wait for its "ready" again.
  const onCrash = useCallback(() => {
    const message =
      'The video engine stopped, probably because the phone ran low on memory. Try a shorter clip.';
    failAll(message);
    resetReady(new Error(message));
    webRef.current?.reload();
  }, [failAll, resetReady]);

  return (
    <View style={style} pointerEvents="none">
      {htmlUrl ? (
        <WebView
          ref={webRef}
          source={{ uri: htmlUrl }}
          originWhitelist={['*']}
          javaScriptEnabled
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          allowingReadAccessToURL={fileUrl(`${AI_COACH_DIR}/`)}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          cacheEnabled
          onMessage={onMessage}
          onContentProcessDidTerminate={onCrash}
          onRenderProcessGone={onCrash}
          onError={e =>
            Logger({ data: e.nativeEvent, code: 'ai coach engine load' })
          }
          style={{ flex: 1, backgroundColor: '#1A1A22' }}
          scrollEnabled={false}
        />
      ) : null}
    </View>
  );
});

export default AiCoachEngine;
