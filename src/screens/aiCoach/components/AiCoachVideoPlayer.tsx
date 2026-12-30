/**
 * The session's stored video with the detected skeleton on top (a WebView page from
 * ai-coach-engine/src/player.ts), plus a native stroke timeline and toggles — the web
 * AiCoachVideoPlayer adapted for mobile.
 */
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { PUBLIC_WEB_URL } from '../../../services/V1/axios';
import { normalize } from '../../../utils/responsive';
import { SCORE_COLOR, scoreTone, strokeLabel } from '../aiCoachFormat';
import { AI_COACH_PLAYER_HTML } from '../engine/engineHtml.generated';
import { chunkString } from '../engine/engineProtocol';
import type { Handedness, PoseData, StrokeResult } from '../types';
import { Small } from './ui';

export interface AiCoachVideoPlayerHandle {
  jumpTo: (time: number) => void;
}

interface Props {
  src: string | null;
  isLoading?: boolean;
  poses: PoseData | null | undefined;
  strokes: StrokeResult[];
  durationSec: number;
  handedness: Handedness;
  aspect?: number;
  onActiveStrokeChange?: (id: number | null) => void;
}

const run = (cmd: object) =>
  `window.aiCoachPlayer && window.aiCoachPlayer.run(${JSON.stringify(cmd)}); true;`;

const AiCoachVideoPlayer = forwardRef<AiCoachVideoPlayerHandle, Props>(
  function AiCoachVideoPlayer(
    {
      src,
      isLoading,
      poses,
      strokes,
      durationSec,
      handedness,
      aspect,
      onActiveStrokeChange,
    },
    ref,
  ) {
    const { t } = useTranslation();
    const web = useRef<WebView<{}>>(null);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [time, setTime] = useState(0);
    const [skeleton, setSkeleton] = useState(true);
    const [slowMotion, setSlowMotion] = useState(false);
    const duration = durationSec || 1;
    const current =
      strokes.find(st => time >= st.startTime && time <= st.endTime) ?? null;

    const inject = useCallback((cmd: object) => {
      web.current?.injectJavaScript(run(cmd));
    }, []);

    useImperativeHandle(ref, () => ({
      jumpTo: (tSec: number) => inject({ type: 'seek', t: tSec, play: true }),
    }));

    useEffect(() => {
      if (ready && src) inject({ type: 'load', src });
    }, [ready, src, inject]);

    useEffect(() => {
      if (!ready || !poses) return;
      const parts = chunkString(JSON.stringify(poses));
      parts.forEach((chunk, i) =>
        inject({ type: 'posesChunk', i, n: parts.length, chunk }),
      );
    }, [ready, poses, inject]);

    useEffect(() => {
      if (ready) inject({ type: 'options', skeleton, slowMotion, handedness });
    }, [ready, skeleton, slowMotion, handedness, inject]);

    useEffect(() => {
      onActiveStrokeChange?.(current?.id ?? null);
    }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const onMessage = useCallback((e: WebViewMessageEvent) => {
      try {
        const m = JSON.parse(e.nativeEvent.data);
        if (m.type === 'ready') setReady(true);
        else if (m.type === 'time') setTime(Number(m.t) || 0);
        else if (m.type === 'error') setFailed(true);
      } catch {
        // ignore malformed messages
      }
    }, []);

    if (!src) {
      if (isLoading) return <View style={[s.video, s.placeholder]} />;
      return <Small>{t('ai_coach_no_video')}</Small>;
    }

    return (
      <View>
        <View style={[s.video, { aspectRatio: aspect && aspect > 0 ? Math.max(0.5, Math.min(2, aspect)) : 16 / 9 }]}>
          <WebView
            ref={web}
            source={{ html: AI_COACH_PLAYER_HTML, baseUrl: PUBLIC_WEB_URL }}
            originWhitelist={['*']}
            javaScriptEnabled
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            onMessage={onMessage}
            style={{ backgroundColor: '#1A1A22' }}
            scrollEnabled={false}
          />
        </View>
        {failed ? <Small style={{ marginTop: 6 }}>{t('ai_coach_video_failed')}</Small> : null}
        <View
          style={s.timeline}
          accessibilityLabel={t('ai_coach_timeline')}>
          {strokes.map(st => (
            <Pressable
              key={st.id}
              accessibilityRole="button"
              accessibilityLabel={`#${st.id} ${strokeLabel(st)}, ${st.score}/100`}
              onPress={() => inject({ type: 'seek', t: st.startTime, play: true })}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[
                s.mark,
                st.type === 'serve' || st.type === 'overhead' ? s.markBig : null,
                {
                  left: `${Math.min(100, (st.contactTime / duration) * 100)}%`,
                  backgroundColor: SCORE_COLOR[scoreTone(st.score)],
                },
              ]}
            />
          ))}
          <View
            pointerEvents="none"
            style={[s.cursor, { left: `${Math.min(100, (time / duration) * 100)}%` }]}
          />
        </View>
        <View style={s.controls}>
          <View style={s.toggle}>
            <Switch
              value={skeleton}
              onValueChange={setSkeleton}
              trackColor={{ true: myColors.primary, false: myColors.neutral80 }}
              accessibilityLabel={t('ai_coach_show_skeleton')}
            />
            <Text style={s.toggleText}>{t('ai_coach_show_skeleton')}</Text>
          </View>
          <View style={s.toggle}>
            <Switch
              value={slowMotion}
              onValueChange={setSlowMotion}
              trackColor={{ true: myColors.primary, false: myColors.neutral80 }}
              accessibilityLabel={t('ai_coach_slow_motion')}
            />
            <Text style={s.toggleText}>{t('ai_coach_slow_motion')}</Text>
          </View>
        </View>
        {current ? (
          <Small>
            #{current.id} {strokeLabel(current)} · {current.score}/100
          </Small>
        ) : null}
      </View>
    );
  },
);

export default AiCoachVideoPlayer;

const s = StyleSheet.create({
  video: {
    width: '100%',
    borderRadius: normalize(4),
    overflow: 'hidden',
    backgroundColor: '#1A1A22',
  },
  placeholder: { aspectRatio: 16 / 9, backgroundColor: myColors.neutral95 },
  timeline: {
    height: normalize(28),
    marginTop: normalize(10),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    marginHorizontal: normalize(4),
  },
  mark: {
    position: 'absolute',
    top: normalize(5),
    bottom: normalize(5),
    width: normalize(6),
    marginLeft: -normalize(3),
    borderRadius: normalize(3),
  },
  markBig: {
    top: normalize(8),
    bottom: normalize(8),
    width: normalize(10),
    marginLeft: -normalize(5),
  },
  cursor: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: myColors.neutral30,
    opacity: 0.6,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(16),
    marginTop: normalize(10),
    marginBottom: normalize(4),
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  toggleText: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
});
