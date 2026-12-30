/**
 * Results of one AI Coach session, the mobile version of courtmatch-web
 * src/pages/ai-coach/analysis.tsx: score and headline, the video with the skeleton and a
 * stroke timeline, coach feedback, observations, fixes/strengths, rule checks, per-type
 * breakdown, every stroke, what couldn't be judged and AI usage. "More" re-analyzes with the
 * other hand or deletes the session.
 */
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import Button from '../../components/Button';
import MyHeader from '../../components/MyHeader';
import { useGlobalStyles } from '../../constants/golobalStyle';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';
import {
  aiCoachErrorMessage,
  aiCoachErrorStatus,
  deleteAiCoachAnalysisAction,
  getAiCoachAnalysisAction,
  getAiCoachAnalysisPosesAction,
  getAiCoachAnalysisVideoUrlAction,
  reanalyzeAiCoachAnalysisAction,
  regenerateAiCoachFeedbackAction,
} from '../../services/V1/aiCoach';
import { Logger } from '../../utils/functions';
import { normalize } from '../../utils/responsive';
import { aiCoachCache } from './aiCoachCache';
import { formatConfidence, sportLabel, summaryChips } from './aiCoachFormat';
import AiCoachVideoPlayer, {
  AiCoachVideoPlayerHandle,
} from './components/AiCoachVideoPlayer';
import {
  AiUsageCard,
  CoachingPoints,
  FeedbackCard,
  NotObservable,
  Observations,
  RuleChecks,
} from './components/ResultSections';
import ScoreRing from './components/ScoreRing';
import { StrokeBreakdown, StrokeList } from './components/StrokeSections';
import { Body, Card, OutlineButton, Title, TrendIcon } from './components/ui';
import type { AiCoachAnalysis, PoseData, VideoExample } from './types';

export default function AiCoachAnalysisScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { params } =
    useRoute<RouteProp<StackNavigatorParamList, 'AiCoachAnalysis'>>();
  const id = params?.id ?? '';
  const globalStyles = useGlobalStyles();
  const scrollRef = useRef<ScrollView>(null);
  const playerRef = useRef<AiCoachVideoPlayerHandle>(null);

  const [analysis, setAnalysis] = useState<AiCoachAnalysis | null>(
    () => aiCoachCache.getAnalysis(id) ?? null,
  );
  const [poses, setPoses] = useState<PoseData | null>(
    () => aiCoachCache.getPoses(id) ?? null,
  );
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [loading, setLoading] = useState(!analysis);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [busy, setBusy] = useState<'reanalyze' | 'delete' | null>(null);
  const [activeStrokeId, setActiveStrokeId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoadError(null);
    try {
      const a = await getAiCoachAnalysisAction(id);
      aiCoachCache.setAnalysis(a);
      setAnalysis(a);
      setNotFound(false);
    } catch (e) {
      const code = aiCoachErrorStatus(e);
      if (code === 404 || code === 403 || code === 400) setNotFound(true);
      else setLoadError(aiCoachErrorMessage(e, t('ai_coach_load_error')));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!id || poses) return;
    let alive = true;
    getAiCoachAnalysisPosesAction(id)
      .then(p => alive && setPoses(p))
      .catch(e => Logger({ data: e, code: 'ai coach poses' }));
    return () => {
      alive = false;
    };
  }, [id, poses]);

  const hasVideo = !!analysis?.hasVideo;
  useEffect(() => {
    if (!id || !hasVideo) return;
    let alive = true;
    setVideoLoading(true);
    getAiCoachAnalysisVideoUrlAction(id)
      .then(v => alive && setVideoUrl(v.url))
      .catch(e => Logger({ data: e, code: 'ai coach video url' }))
      .finally(() => alive && setVideoLoading(false));
    return () => {
      alive = false;
    };
  }, [id, hasVideo]);

  const onUpdated = (updated: AiCoachAnalysis) => {
    aiCoachCache.setAnalysis(updated);
    setAnalysis(updated);
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      onUpdated(await regenerateAiCoachFeedbackAction(id));
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: aiCoachErrorMessage(e, t('ai_coach_regenerate_failed')),
      });
    } finally {
      setRegenerating(false);
    }
  };

  const reanalyze = async (hand: 'right' | 'left') => {
    setBusy('reanalyze');
    try {
      const updated = await reanalyzeAiCoachAnalysisAction(id, hand);
      onUpdated(updated);
      setPoses(p => (p ? { ...p, handedness: updated.handedness } : p));
      Toast.show({
        type: 'success',
        text2: t('ai_coach_reanalyzed', {
          hand: t(`ai_coach_${updated.handedness}_handed`),
        }),
      });
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: aiCoachErrorMessage(e, t('ai_coach_reanalyze_failed')),
      });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await deleteAiCoachAnalysisAction(id);
      aiCoachCache.remove(id);
      Toast.show({ type: 'success', text2: t('ai_coach_deleted') });
      navigation.goBack();
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: aiCoachErrorMessage(e, t('ai_coach_delete_failed')),
      });
      setBusy(null);
    }
  };

  const confirmDelete = () =>
    Alert.alert(t('ai_coach_delete_title'), t('ai_coach_delete_body'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: remove },
    ]);

  const openMore = () => {
    if (!analysis) return;
    const other = analysis.handedness === 'right' ? 'left' : 'right';
    Alert.alert(t('ai_coach_session_actions'), undefined, [
      {
        text: t('ai_coach_reanalyze_as', { hand: t(`ai_coach_${other}_handed`) }),
        onPress: () => reanalyze(other),
      },
      { text: t('ai_coach_delete_session'), style: 'destructive', onPress: confirmDelete },
      { text: t('cancel'), style: 'cancel' },
    ]);
  };

  const header = (
    <MyHeader
      title={t('ai_coach')}
      icon="back"
      rightNode={
        analysis ? (
          <Pressable
            onPress={openMore}
            disabled={!!busy}
            accessibilityRole="button"
            accessibilityLabel={t('ai_coach_more')}
            hitSlop={10}
            style={s.more}>
            {busy ? (
              <ActivityIndicator color={myColors.primary} />
            ) : (
              <Text style={s.moreText}>{t('ai_coach_more')}</Text>
            )}
          </Pressable>
        ) : undefined
      }
    />
  );

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        {header}
        <View style={s.center}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!analysis) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        {header}
        <View style={s.content}>
          <Card>
            <Title>
              {notFound ? t('ai_coach_not_found') : t('ai_coach_load_error')}
            </Title>
            {loadError && !notFound ? <Body>{loadError}</Body> : null}
            {!notFound ? (
              <Button title={t('ai_coach_retry')} onPress={() => { setLoading(true); load(); }} />
            ) : null}
            <OutlineButton
              label={t('ai_coach_back')}
              onPress={() => navigation.goBack()}
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const { result, feedback } = analysis;
  const sum = result.summary;
  const sport = analysis.sport || result.sport || 'tennis';
  const det = analysis.sportDetection;
  const detectionText = !det
    ? t('ai_coach_legacy_tennis')
    : det.sportSource === 'member'
      ? t('ai_coach_sport_chosen')
      : t('ai_coach_detected_sport', {
          level: det.confidenceLevel
            ? t(`ai_coach_confidence_${det.confidenceLevel}`, det.confidenceLevel)
            : formatConfidence(det.confidence),
        });

  /** Jump the player to the stroke an example points at (or the nearest one in time). */
  const jumpToExample = (e: VideoExample) => {
    const stroke =
      result.strokes.find(st => st.id === e.strokeId) ??
      [...result.strokes].sort(
        (a, b) => Math.abs(a.contactTime - e.time) - Math.abs(b.contactTime - e.time),
      )[0];
    if (stroke) {
      playerRef.current?.jumpTo(stroke.startTime);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      {header}
      <ScrollView ref={scrollRef} contentContainerStyle={s.content}>
        <Card>
          <View style={s.top}>
            <ScoreRing score={sum.overallScore} size={normalize(80)} label={t('ai_coach_score')} />
            <View style={{ flex: 1, gap: normalize(6) }}>
              <View style={s.sportRow}>
                <View style={s.sportBadge}>
                  <Text style={s.sportBadgeText}>{sportLabel(sport)}</Text>
                </View>
                <Text style={s.detection} numberOfLines={2}>
                  {detectionText}
                </Text>
              </View>
              <Text style={s.headline} accessibilityRole="header">
                {feedback.headline}
              </Text>
            </View>
          </View>
          <View style={s.chips}>
            {summaryChips(analysis, t).map(c => (
              <Text key={c} style={s.chip}>
                {c}
              </Text>
            ))}
          </View>
          <View style={s.actions}>
            {/* Equal halves: each button fills its own flex cell. */}
            <View style={s.actionCell}>
              <Button
                title={t('ai_coach_new_analysis')}
                onPress={() => navigation.navigate('AiCoach')}
                style={s.actionBtn}
              />
            </View>
            <View style={s.actionCell}>
              <OutlineButton
                label={t('ai_coach_progress')}
                icon={<TrendIcon size={normalize(18)} />}
                onPress={() => navigation.navigate('AiCoachProgress', { sport })}
                style={s.actionBtn}
              />
            </View>
          </View>
        </Card>

        {result.warnings.map(w => (
          <View key={w} style={s.warning}>
            <Text style={s.warningText}>{w}</Text>
          </View>
        ))}

        <Card>
          <AiCoachVideoPlayer
            ref={playerRef}
            src={videoUrl}
            isLoading={hasVideo && (videoLoading || !videoUrl)}
            poses={poses}
            strokes={result.strokes}
            durationSec={sum.durationSec}
            handedness={analysis.handedness}
            aspect={
              poses?.video?.width && poses.video.height
                ? poses.video.width / poses.video.height
                : undefined
            }
            onActiveStrokeChange={setActiveStrokeId}
          />
        </Card>

        <FeedbackCard
          feedback={feedback}
          onRegenerate={regenerate}
          isRegenerating={regenerating}
        />
        <AiUsageCard usage={analysis.aiUsage} />
        <Observations observations={result.observations ?? []} onJump={jumpToExample} />
        <CoachingPoints
          title={t('ai_coach_top_fixes')}
          kind="fix"
          points={result.priorityFixes}
          emptyText={t('ai_coach_no_fixes')}
          onJump={jumpToExample}
        />
        <CoachingPoints
          title={t('ai_coach_strengths')}
          kind="strength"
          points={result.strengths}
          emptyText={t('ai_coach_no_strengths')}
          onJump={jumpToExample}
        />
        <RuleChecks ruleChecks={result.ruleChecks ?? []} onJump={jumpToExample} />
        <StrokeBreakdown strokeTypes={result.strokeTypes} sport={sport} />
        <StrokeList
          sport={sport}
          strokes={result.strokes}
          activeStrokeId={activeStrokeId}
          onSelect={st => {
            playerRef.current?.jumpTo(st.startTime);
            scrollRef.current?.scrollTo({ y: 0, animated: true });
          }}
        />
        <NotObservable items={result.notObservable ?? []} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
    paddingBottom: normalize(32),
  },
  more: {
    minWidth: normalize(44),
    minHeight: normalize(44),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: normalize(12),
  },
  moreText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: normalize(14) },
  sportRow: { flexDirection: 'row', alignItems: 'center', gap: normalize(6), flexWrap: 'wrap' },
  sportBadge: {
    backgroundColor: myColors.primary,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  sportBadgeText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.white,
  },
  detection: {
    flexShrink: 1,
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  headline: {
    fontFamily: font[700],
    fontSize: normalize(17),
    lineHeight: normalize(23),
    color: '#1A1A22',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
    marginTop: normalize(12),
  },
  chip: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    overflow: 'hidden',
  },
  actions: {
    flexDirection: 'row',
    gap: normalize(10),
    marginTop: normalize(14),
    alignItems: 'stretch',
  },
  // Same height, radius and spacing for the primary and the outlined button.
  actionCell: { flex: 1, flexBasis: 0, minWidth: 0 },
  actionBtn: {
    width: '100%',
    marginVertical: 0,
    height: normalize(48),
    minHeight: normalize(48),
    borderRadius: normalize(4),
  },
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
});
