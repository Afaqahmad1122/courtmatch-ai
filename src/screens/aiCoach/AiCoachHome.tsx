/**
 * AI Coach home: pick a video, identify the sport, extract poses on the device, upload and
 * open the results; plus past sessions and the link to progress & trends. The flow mirrors
 * the web page (courtmatch-web src/pages/ai-coach/index.tsx) step by step.
 */
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import MyHeader from '../../components/MyHeader';
import { useGlobalStyles } from '../../constants/golobalStyle';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { ScreenProp } from '../../navigation/types';
import {
  UploadFile,
  aiCoachErrorMessage,
  aiCoachErrorStatus,
  createAiCoachAnalysisAction,
  detectAiCoachSportAction,
  getAiCoachAnalysesAction,
  getAiCoachStatusAction,
} from '../../services/V1/aiCoach';
import { Logger } from '../../utils/functions';
import { normalize } from '../../utils/responsive';
import { aiCoachCache } from './aiCoachCache';
import {
  MIN_VIDEO_SEC,
  PickedVideo,
  formatClipTime,
  sportLabel,
  validatePickedVideo,
  videoFileName,
} from './aiCoachFormat';
import {
  CancelButton,
  FilmingTips,
  HistoryList,
  ProcessingHeader,
  ProcessingState,
  QuickQuestion,
  SportNotice,
  UploadCard,
} from './components/HomeSections';
import { Card, NavCard, TrendIcon } from './components/ui';
import AiCoachEngine, { AiCoachEngineHandle } from './engine/AiCoachEngine';
import {
  fileUrl,
  removeFiles,
  stageVideo,
  writeFrame,
  writePoses,
} from './engine/engineFiles';
import type {
  AiCoachAnalysisListItem,
  AiCoachSportDetection,
  AiCoachStatus,
  HandednessChoice,
  PoseData,
  SportId,
} from './types';

const cancelledError = () => {
  const e = new Error('Cancelled');
  e.name = 'AbortError';
  return e;
};

const videoExt = (v: PickedVideo) => {
  const m = /\.([a-z0-9]{2,4})$/i.exec(v.filename || v.path);
  if (m) return m[1].toLowerCase();
  if (v.mime?.includes('quicktime')) return 'mov';
  if (v.mime?.includes('webm')) return 'webm';
  return 'mp4';
};

const videoMime = (v: PickedVideo) =>
  v.mime && v.mime.startsWith('video/')
    ? v.mime
    : videoExt(v) === 'mov'
      ? 'video/quicktime'
      : `video/${videoExt(v)}`;

export default function AiCoachHome() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const globalStyles = useGlobalStyles();
  const engine = useRef<AiCoachEngineHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [handedness, setHandedness] = useState<HandednessChoice>('auto');
  const [sampleFps, setSampleFps] = useState(30);
  const [progress, setProgress] = useState<ProcessingState | null>(null);
  /** The engine view has drawn a frame of the current sport check. */
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<{
    detection: AiCoachSportDetection | null;
    message?: string;
  } | null>(null);
  const [question, setQuestion] = useState<{
    resolve: (sport: SportId | null) => void;
  } | null>(null);
  const [history, setHistory] = useState<AiCoachAnalysisListItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [status, setStatus] = useState<AiCoachStatus | null>(null);
  const running = !!progress || !!question;
  const questionRef = useRef(question);
  questionRef.current = question;

  useEffect(() => {
    mounted.current = true;
    const eng = engine.current;
    return () => {
      // Also covers unmounts without beforeRemove (e.g. logout swapping the whole stack).
      mounted.current = false;
      abortRef.current?.abort();
      eng?.cancel();
      questionRef.current?.resolve(null);
    };
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryError(null);
    try {
      const items = await getAiCoachAnalysesAction();
      if (mounted.current) setHistory(items ?? []);
    } catch (e) {
      if (mounted.current)
        setHistoryError(aiCoachErrorMessage(e, t('ai_coach_history_error')));
    } finally {
      if (mounted.current) setHistoryLoading(false);
    }
  }, [t]);

  // Refresh on focus so a deleted or re-analyzed session is up to date when coming back.
  useFocusEffect(
    useCallback(() => {
      loadHistory();
      getAiCoachStatusAction()
        .then(s => mounted.current && setStatus(s))
        .catch(e => Logger({ data: e, code: 'ai coach status' }));
    }, [loadHistory]),
  );

  // Leaving mid-analysis would throw the work away: ask first.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        if (!running) return;
        e.preventDefault();
        Alert.alert(t('ai_coach_leave_title'), t('ai_coach_leave_body'), [
          { text: t('ai_coach_keep_going'), style: 'cancel' },
          {
            text: t('ai_coach_stop'),
            style: 'destructive',
            onPress: () => {
              abortRef.current?.abort();
              engine.current?.cancel();
              question?.resolve(null);
              navigation.dispatch(e.data.action);
            },
          },
        ]);
      }),
    [navigation, running, question, t],
  );

  const pickVideo = async () => {
    try {
      const res: any = await ImageCropPicker.openPicker({
        mediaType: 'video',
        // Keep the original: re-encoding is slow and loses the detail pose detection needs.
        compressVideoPreset: 'Passthrough',
      });
      const picked: PickedVideo = {
        path: res.path || res.sourceURL,
        mime: res.mime,
        size: res.size,
        duration: res.duration,
        filename: res.filename,
      };
      const error = validatePickedVideo(picked, sampleFps);
      if (error) {
        Toast.show({ type: 'error', text2: t(error.key, error.opts) });
        return;
      }
      setNotice(null);
      setVideo(picked);
    } catch (e: any) {
      if (e?.code !== 'E_PICKER_CANCELLED') {
        Logger({ data: e, code: 'ai coach pick video' });
        Toast.show({ type: 'error', text2: t('ai_coach_pick_failed') });
      }
    }
  };

  const askSport = () =>
    new Promise<SportId | null>(resolve => setQuestion({ resolve }));

  const analyze = async () => {
    if (!video || running) return;
    const error = validatePickedVideo(video, sampleFps);
    if (error) {
      Toast.show({ type: 'error', text2: t(error.key, error.opts) });
      return;
    }
    const abort = new AbortController();
    abortRef.current = abort;
    const check = () => {
      if (abort.signal.aborted || !mounted.current) throw cancelledError();
    };
    const files: string[] = [];
    setNotice(null);
    setScanning(false);
    setProgress({
      step: 'model',
      title: t('ai_coach_loading_models'),
      percent: 1,
      detail: t('ai_coach_loading_models_detail'),
    });
    try {
      // 1. On-device models (pose + racquet detector), cached by the WebView after the first run.
      // Both are awaited, so a staged copy is always known (and cleaned up) even if one fails.
      const [stagedRes, loadRes] = await Promise.allSettled([
        stageVideo(video.path, videoExt(video)),
        engine.current!.load(),
      ]);
      if (stagedRes.status === 'fulfilled') files.push(stagedRes.value);
      if (loadRes.status === 'rejected') {
        if (loadRes.reason?.name === 'AbortError') throw loadRes.reason;
        Logger({ data: loadRes.reason, code: 'ai coach load models' });
        throw new Error(t('ai_coach_models_failed'));
      }
      if (stagedRes.status === 'rejected') {
        Logger({ data: stagedRes.reason, code: 'ai coach stage video' });
        throw new Error(t('ai_coach_pick_failed'));
      }
      const staged = stagedRes.value;
      check();

      // 2. Sport detection: local racquet measurements + keyframes for the vision model.
      setProgress({
        step: 'detect',
        title: t('ai_coach_identifying'),
        percent: 3,
        detail: t('ai_coach_identifying_detail'),
      });
      const probe = await engine.current!.probe(staged, {
        labels: {
          player: t('ai_coach_probe_player'),
          racquet: t('ai_coach_probe_racquet'),
          torso: t('ai_coach_probe_torso'),
          tennis: t('ai_coach_probe_tennis'),
          paddle: t('ai_coach_probe_paddle'),
          soFar: t('ai_coach_probe_so_far'),
        },
        // Live scan: show the engine view once the first checked frame is drawn.
        onProgress: p => {
          if (!mounted.current) return;
          setScanning(true);
          setProgress({
            step: 'detect',
            title: t('ai_coach_identifying'),
            percent: 3 + (p.phase === 'probe' ? (p.done / p.total) * 1.5 : 0),
            detail:
              p.phase === 'keyframes'
                ? t('ai_coach_probe_keyframes', { done: p.done, total: p.total })
                : t('ai_coach_probe_scanning', {
                    done: p.done,
                    total: p.total,
                    count: p.sightings,
                  }),
          });
        },
      });
      if (probe.duration < MIN_VIDEO_SEC)
        throw new Error(t('ai_coach_too_short', { sec: MIN_VIDEO_SEC }));
      check();
      setProgress({
        step: 'detect',
        title: t('ai_coach_identifying'),
        percent: 5,
        detail: t('ai_coach_identifying_detail'),
      });
      const framePaths = await Promise.all(
        probe.frames.map((b64, i) => writeFrame(b64, i)),
      );
      files.push(...framePaths);
      const frames: UploadFile[] = framePaths.map((p, i) => ({
        uri: fileUrl(p),
        type: 'image/jpeg',
        name: `frame-${i}.jpg`,
      }));
      const detection = await detectAiCoachSportAction({
        frames,
        cropCount: probe.cropCount,
        equipment: probe.equipment,
        signal: abort.signal,
      });
      check();
      // Stop only when the video is clearly another sport; "unknown" asks the member later.
      if (detection.status === 'unsupported' || !detection.id) {
        setNotice({ detection });
        setProgress(null);
        return;
      }
      let sport: string | null =
        detection.status === 'supported' ? sportLabel(detection.sport) : null;

      // 3. Poses on the device (the engine shows the live skeleton meanwhile).
      const started = Date.now();
      const posesJson = await engine.current!.extractPoses(staged, {
        sampleFps,
        handedness: handedness === 'auto' ? 'right' : handedness,
        onProgress: ({ done, total, t: at, detected }) => {
          if (!mounted.current) return;
          const elapsed = (Date.now() - started) / 1000;
          const eta = done > 5 ? Math.round((elapsed / done) * (total - done)) : null;
          const found = Math.round((detected / Math.max(1, done)) * 100);
          setProgress({
            step: 'pose',
            title: sport
              ? t('ai_coach_detecting_pose_sport', { sport })
              : t('ai_coach_detecting_pose'),
            percent: 5 + (done / Math.max(1, total)) * 80,
            detail:
              `${formatClipTime(at)} · ${t('ai_coach_player_found', { pct: found })}` +
              (eta != null ? ` · ${t('ai_coach_seconds_left', { sec: eta })}` : ''),
          });
        },
      });
      check();

      // 4. Handedness: "Detect" lets the server decide (right-handed when unsure).
      // 5. Ask which sport it is if detection couldn't tell.
      let sportChoice: SportId | null = null;
      if (detection.status !== 'supported') {
        setProgress(null);
        const answer = await askSport();
        setQuestion(null);
        if (!answer) throw cancelledError();
        check();
        sportChoice = answer;
        sport = sportLabel(answer);
      }

      setProgress({ step: 'upload', title: t('ai_coach_uploading'), percent: 88 });
      const posesPath = await writePoses(posesJson);
      files.push(posesPath);
      setProgress({
        step: 'analyze',
        title: sport
          ? t('ai_coach_analyzing_sport', { sport: sport.toLowerCase() })
          : t('ai_coach_analyzing'),
        percent: 94,
        detail: t('ai_coach_analyzing_detail'),
      });
      const analysis = await createAiCoachAnalysisAction({
        detectionId: detection.id,
        poses: { uri: fileUrl(posesPath), type: 'application/json', name: 'poses.json' },
        handedness,
        sportChoice,
        video: { uri: fileUrl(staged), type: videoMime(video), name: videoFileName(video) },
        signal: abort.signal,
      });
      check();
      try {
        const poses = JSON.parse(posesJson) as PoseData;
        poses.handedness = analysis.handedness;
        aiCoachCache.setPoses(analysis.id, poses);
      } catch {
        // The results screen downloads them instead.
      }
      aiCoachCache.setAnalysis(analysis);
      setProgress(null);
      setVideo(null);
      navigation.navigate('AiCoachAnalysis', { id: analysis.id });
    } catch (e: any) {
      if (!mounted.current) return;
      if (e?.name === 'AbortError' || abort.signal.aborted) {
        Toast.show({ type: 'info', text2: t('ai_coach_cancelled') });
      } else if (aiCoachErrorStatus(e) === 422) {
        // Only when detection had already said stop (e.g. another sport).
        setNotice({ detection: null, message: aiCoachErrorMessage(e, t('ai_coach_failed')) });
      } else {
        Logger({ data: e, code: 'ai coach analyze' });
        Toast.show({ type: 'error', text2: aiCoachErrorMessage(e, t('ai_coach_failed')) });
      }
      setProgress(null);
    } finally {
      abortRef.current = null;
      setQuestion(null);
      removeFiles(files);
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
    engine.current?.cancel();
  };

  // Live scan during the sport check (after its first frame), then the live skeleton.
  const showPreview =
    progress?.step === 'pose' || (progress?.step === 'detect' && scanning);
  const supported = (status?.supportedSports ?? [
    { name: 'Tennis' },
    { name: 'Pickleball' },
  ])
    .map(x => x.name)
    .join(' & ');

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      <MyHeader title={t('ai_coach')} icon="back" />
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled">
        {!running ? (
          <>
            <NavCard
              icon={<TrendIcon />}
              title={t('ai_coach_progress_trends')}
              subtitle={t('ai_coach_progress_trends_hint')}
              onPress={() => navigation.navigate('AiCoachProgress', {})}
            />
            <View style={s.chips}>
              <Text style={[s.chip, s.chipNeutral]}>
                {t('ai_coach_supports', { sports: supported })}
              </Text>
              <Text style={[s.chip, s.chipPrimary]}>
                {status?.aiEnabled
                  ? t('ai_coach_ai_model', { model: status.model })
                  : t('ai_coach_rule_based_coach')}
              </Text>
            </View>
            {status && !status.sportDetectionEnabled ? (
              <View style={s.warning}>
                <Text style={s.warningText}>{t('ai_coach_detection_off')}</Text>
              </View>
            ) : null}
          </>
        ) : null}

        {notice ? (
          <SportNotice
            detection={notice.detection}
            message={notice.message}
            onReset={() => {
              setNotice(null);
              setVideo(null);
            }}
          />
        ) : question ? (
          <QuickQuestion
            onAnswer={sport => question.resolve(sport)}
            onCancel={() => question.resolve(null)}
          />
        ) : progress ? (
          <Card style={{ marginBottom: 0, borderBottomWidth: 0 }}>
            <ProcessingHeader {...progress} />
          </Card>
        ) : null}

        {/* Always mounted at this position so the WebView (and its loaded models) survives
            between steps; it is only visible as the live preview while poses are detected. */}
        <View style={[s.engineWrap, running && progress ? s.engineCard : null]}>
          <AiCoachEngine ref={engine} style={showPreview ? s.preview : s.hidden} />
          {progress ? <CancelButton onPress={cancel} /> : null}
        </View>

        {!running && !notice ? (
          <>
            <UploadCard
              video={video}
              onPickGallery={pickVideo}
              handedness={handedness}
              onHandedness={setHandedness}
              sampleFps={sampleFps}
              onSampleFps={setSampleFps}
              onAnalyze={analyze}
            />
            <FilmingTips />
            <HistoryList
              items={history}
              isLoading={historyLoading}
              error={historyError}
              onRetry={loadHistory}
              onOpen={id => navigation.navigate('AiCoachAnalysis', { id })}
              onTrends={() => navigation.navigate('AiCoachProgress', {})}
            />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  content: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
    paddingBottom: normalize(32),
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginBottom: normalize(12),
  },
  chip: {
    fontFamily: font[600],
    fontSize: normalize(12),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    overflow: 'hidden',
  },
  chipNeutral: { backgroundColor: myColors.neutral95, color: myColors.neutral40 },
  chipPrimary: { backgroundColor: myColors.primary99, color: myColors.primary },
  warning: {
    borderWidth: 1,
    borderColor: myColors.amber700,
    backgroundColor: myColors.warning,
    borderRadius: normalize(4),
    padding: normalize(12),
    marginBottom: normalize(12),
  },
  warningText: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(18),
    color: myColors.neutral30,
  },
  engineWrap: {},
  engineCard: {
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: myColors.neutral90,
    borderBottomLeftRadius: normalize(4),
    borderBottomRightRadius: normalize(4),
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(8),
    marginBottom: normalize(12),
  },
  preview: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: normalize(4),
    overflow: 'hidden',
    marginTop: normalize(8),
  },
  // Kept laid out (not display:none) so the WebView keeps running JavaScript.
  hidden: { width: 1, height: 1, opacity: 0, position: 'absolute' },
});
