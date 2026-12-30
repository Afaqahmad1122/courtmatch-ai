/**
 * The AI Coach home screen's sections, ported from the web components AiCoachUploadCard,
 * AiCoachProcessing, AiCoachQuickQuestion, AiCoachSportNotice and AiCoachHistoryList.
 * On mobile the video is picked from the photo library instead of drag & drop.
 */
import moment from 'moment';
import React, { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Button from '../../../components/Button';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import {
  PickedVideo,
  pluralize,
  shotWord,
  sportLabel,
  videoFileName,
} from '../aiCoachFormat';
import type {
  AiCoachAnalysisListItem,
  AiCoachSportDetection,
  HandednessChoice,
  SportId,
} from '../types';
import ScoreRing from './ScoreRing';
import { Body, Card, Choice, LinkText, Small, Title } from './ui';

// ---------------------------------------------------------------- upload

export const DETAIL_OPTIONS = [
  { fps: 15, key: 'ai_coach_detail_fast' },
  { fps: 30, key: 'ai_coach_detail_standard' },
  { fps: 60, key: 'ai_coach_detail_precise' },
] as const;

export const FILMING_TIP_KEYS = [
  'ai_coach_tip_behind',
  'ai_coach_tip_lines',
  'ai_coach_tip_body',
  'ai_coach_tip_tripod',
  'ai_coach_tip_fps',
  'ai_coach_tip_largest',
];

export function UploadCard({
  video,
  onPickGallery,
  handedness,
  onHandedness,
  sampleFps,
  onSampleFps,
  onAnalyze,
}: {
  video: PickedVideo | null;
  onPickGallery: () => void;
  handedness: HandednessChoice;
  onHandedness: (h: HandednessChoice) => void;
  sampleFps: number;
  onSampleFps: (fps: number) => void;
  onAnalyze: () => void;
}) {
  const { t } = useTranslation();
  const hands: { value: HandednessChoice; key: string }[] = [
    { value: 'auto', key: 'ai_coach_hand_detect' },
    { value: 'right', key: 'ai_coach_hand_right' },
    { value: 'left', key: 'ai_coach_hand_left' },
  ];
  return (
    <Card>
      <Title style={{ fontSize: normalize(18) }}>{t('ai_coach_upload_title')}</Title>
      <Body>{t('ai_coach_upload_intro')}</Body>

      <Pressable
        onPress={onPickGallery}
        accessibilityRole="button"
        accessibilityLabel={t('ai_coach_choose_video')}
        style={({ pressed }) => [s.drop, pressed && s.dropPressed]}>
        <View style={s.play}>
          <Text style={s.playIcon}>▶</Text>
        </View>
        <Text style={s.dropTitle}>{t('ai_coach_choose_video')}</Text>
        <Small>{t('ai_coach_video_formats')}</Small>
        {video ? (
          <Text style={s.fileName} numberOfLines={2}>
            {videoFileName(video)}
            {video.size ? ` · ${(video.size / 1e6).toFixed(1)} MB` : ''}
          </Text>
        ) : null}
      </Pressable>

      <Text style={s.label}>{t('ai_coach_player_is')}</Text>
      <View style={s.choices} accessibilityRole="radiogroup">
        {hands.map(h => (
          <Choice
            key={h.value}
            label={t(h.key)}
            selected={handedness === h.value}
            onPress={() => onHandedness(h.value)}
          />
        ))}
      </View>

      <Text style={s.label}>{t('ai_coach_detail')}</Text>
      <View style={s.choices} accessibilityRole="radiogroup">
        {DETAIL_OPTIONS.map(o => (
          <Choice
            key={o.fps}
            label={t(o.key)}
            selected={sampleFps === o.fps}
            onPress={() => onSampleFps(o.fps)}
          />
        ))}
      </View>

      <Button
        title={t('ai_coach_analyze_video')}
        disabled={!video}
        onPress={onAnalyze}
      />
    </Card>
  );
}

export function FilmingTips() {
  const { t } = useTranslation();
  return (
    <Card>
      <Title>{t('ai_coach_filming_tips')}</Title>
      <View style={{ gap: normalize(6) }}>
        {FILMING_TIP_KEYS.map(k => (
          <View key={k} style={s.bulletRow}>
            <Text style={s.bullet}>•</Text>
            <Body style={{ flex: 1 }}>{t(k)}</Body>
          </View>
        ))}
      </View>
      <Small style={{ marginTop: normalize(12) }}>{t('ai_coach_privacy')}</Small>
    </Card>
  );
}

// ---------------------------------------------------------------- processing

export type AiCoachStep = 'model' | 'detect' | 'pose' | 'upload' | 'analyze';

const STEPS: { key: AiCoachStep; label: string }[] = [
  { key: 'model', label: 'ai_coach_step_model' },
  { key: 'detect', label: 'ai_coach_step_detect' },
  { key: 'pose', label: 'ai_coach_step_pose' },
  { key: 'upload', label: 'ai_coach_step_upload' },
  { key: 'analyze', label: 'ai_coach_step_analyze' },
];

export interface ProcessingState {
  step: AiCoachStep;
  title: string;
  percent: number;
  detail?: string;
}

/**
 * Header of the progress view. The live skeleton preview (the engine WebView) is rendered by
 * the screen right below it, so the WebView never remounts mid-run.
 */
export function ProcessingHeader({ step, title, percent, detail }: ProcessingState) {
  const { t } = useTranslation();
  const active = STEPS.findIndex(x => x.key === step);
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <View style={s.processing} accessibilityLiveRegion="polite">
      <Text style={s.processingTitle}>{title}</Text>
      <View style={s.steps}>
        {STEPS.map((x, i) => (
          <View
            key={x.key}
            style={[
              s.step,
              i < active && { backgroundColor: myColors.success95 },
              i === active && { backgroundColor: myColors.primary },
            ]}>
            <Text
              style={[
                s.stepText,
                i < active && { color: myColors.success30 },
                i === active && { color: myColors.white },
              ]}>
              {t(x.label)}
            </Text>
          </View>
        ))}
      </View>
      <View
        style={s.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: pct }}>
        <View style={[s.fill, { width: `${pct}%` }]} />
      </View>
      <Small style={{ textAlign: 'center', marginTop: normalize(6), minHeight: normalize(17) }}>
        {detail ?? ''}
      </Small>
    </View>
  );
}

export function CancelButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={s.cancel}
      hitSlop={8}>
      <Text style={s.cancelText}>{t('cancel')}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- quick question

const SPORTS: SportId[] = ['tennis', 'pickleball'];

/**
 * Shown between pose extraction and upload when sport detection couldn't tell tennis from
 * pickleball. Nothing has been uploaded yet; the answer is sent as `sportChoice`.
 */
export function QuickQuestion({
  onAnswer,
  onCancel,
}: {
  onAnswer: (sport: SportId) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [sport, setSport] = useState<SportId | null>(null);
  return (
    <Card>
      <Title style={{ fontSize: normalize(18) }}>{t('ai_coach_question_title')}</Title>
      <Body>{t('ai_coach_question_body')}</Body>
      <Text style={[s.label, { marginTop: normalize(14) }]}>
        {t('ai_coach_question_sport')}
      </Text>
      <View style={s.choices} accessibilityRole="radiogroup">
        {SPORTS.map(x => (
          <Choice
            key={x}
            label={sportLabel(x)}
            selected={sport === x}
            onPress={() => setSport(x)}
            style={{ minWidth: normalize(120) }}
          />
        ))}
      </View>
      <Button
        title={t('ai_coach_analyze')}
        disabled={!sport}
        onPress={() => sport && onAnswer(sport)}
      />
      <CancelButton onPress={onCancel} />
    </Card>
  );
}

// ---------------------------------------------------------------- sport notice

/** Shown instead of any analysis when the sport is clearly not supported. */
export function SportNotice({
  detection,
  message,
  onReset,
}: {
  detection: Pick<
    AiCoachSportDetection,
    'status' | 'message' | 'otherSport' | 'cues'
  > | null;
  message?: string;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const unsupported = detection?.status === 'unsupported';
  const seen = (detection?.cues ?? []).filter(
    c => c.source === 'visual' && c.verdict !== 'unclear' && c.observation,
  );
  return (
    <Card>
      <View accessibilityRole="alert">
        <Title style={{ fontSize: normalize(18) }}>
          {t(unsupported ? 'ai_coach_unsupported_title' : 'ai_coach_unknown_title')}
        </Title>
        <Body>{detection?.message || message}</Body>
        {!unsupported ? (
          <Body style={{ marginTop: normalize(8) }}>{t('ai_coach_unknown_tips')}</Body>
        ) : null}
        {seen.length > 0 ? (
          <View style={{ marginTop: normalize(12), gap: normalize(4) }}>
            <Small style={{ fontFamily: font[600] }}>{t('ai_coach_what_we_saw')}</Small>
            {seen.slice(0, 5).map(c => (
              <View key={`${c.category}-${c.observation}`} style={s.bulletRow}>
                <Text style={s.bullet}>•</Text>
                <Body style={{ flex: 1 }}>
                  {c.category.charAt(0).toUpperCase() + c.category.slice(1)}: {c.observation}
                </Body>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <Button title={t('ai_coach_try_another')} onPress={onReset} />
    </Card>
  );
}

// ---------------------------------------------------------------- history

export function HistoryList({
  items,
  isLoading,
  error,
  onOpen,
  onTrends,
  onRetry,
}: {
  items: AiCoachAnalysisListItem[];
  isLoading?: boolean;
  error?: string | null;
  onOpen: (id: string) => void;
  onTrends: () => void;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  let content: ReactNode;
  if (isLoading) {
    content = (
      <ActivityIndicator
        color={myColors.primary}
        style={{ paddingVertical: normalize(24) }}
      />
    );
  } else if (error) {
    content = (
      <View style={{ gap: normalize(4) }}>
        <Body>{error}</Body>
        {onRetry ? <LinkText label={t('ai_coach_retry')} onPress={onRetry} /> : null}
      </View>
    );
  } else if (items.length === 0) {
    content = <Body>{t('ai_coach_no_sessions')}</Body>;
  } else {
    content = items.map((item, i) => (
      <Pressable
        key={item.id}
        onPress={() => onOpen(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${item.originalFileName || t('ai_coach_untitled')}, ${sportLabel(item.sport)}, ${item.overallScore ?? '–'}/100`}
        style={({ pressed }) => [
          s.historyRow,
          i === 0 && { borderTopWidth: 0 },
          pressed && { backgroundColor: myColors.neutral99 },
        ]}>
        <ScoreRing score={item.overallScore} size={normalize(44)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.historyHead}>
            <Text style={s.historyName} numberOfLines={1}>
              {item.originalFileName || t('ai_coach_untitled')}
            </Text>
            <View style={s.sportPill}>
              <Text style={s.sportPillText}>{sportLabel(item.sport)}</Text>
            </View>
          </View>
          <Small numberOfLines={2}>
            {moment(item.createdAt).format('MM/DD/YYYY hh:mm A')} ·{' '}
            {pluralize(item.strokeCount, shotWord(item.sport))} ·{' '}
            {Math.round(item.durationSec)}s ·{' '}
            {t(`ai_coach_${item.handedness}_handed`)}
          </Small>
        </View>
        <Text style={s.chevron}>›</Text>
      </Pressable>
    ));
  }
  return (
    <Card>
      <View style={s.historyTop}>
        <Title style={{ flex: 1, marginBottom: 0 }}>{t('ai_coach_past_sessions')}</Title>
        {items.length > 0 ? (
          <LinkText label={t('ai_coach_see_trends')} onPress={onTrends} />
        ) : null}
      </View>
      {content}
    </Card>
  );
}

const s = StyleSheet.create({
  drop: {
    marginTop: normalize(16),
    marginBottom: normalize(16),
    alignItems: 'center',
    gap: normalize(4),
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: myColors.neutral80,
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral99,
    paddingVertical: normalize(24),
    paddingHorizontal: normalize(16),
  },
  dropPressed: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  play: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(24),
    backgroundColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { fontFamily: font[400], color: myColors.white, fontSize: normalize(18) },
  dropTitle: {
    fontFamily: font[600],
    fontSize: normalize(15),
    color: myColors.neutral30,
    marginTop: normalize(6),
  },
  fileName: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
    marginTop: normalize(6),
    textAlign: 'center',
  },
  label: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginBottom: normalize(16),
  },
  bulletRow: { flexDirection: 'row', gap: normalize(8) },
  bullet: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },
  processing: { paddingVertical: normalize(4) },
  processingTitle: {
    fontFamily: font[700],
    fontSize: normalize(17),
    color: myColors.neutral30,
    textAlign: 'center',
  },
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: normalize(6),
    marginVertical: normalize(12),
  },
  step: {
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(3),
    backgroundColor: myColors.neutral95,
  },
  stepText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  track: {
    height: normalize(8),
    borderRadius: normalize(4),
    overflow: 'hidden',
    backgroundColor: myColors.neutral95,
  },
  fill: { height: '100%', backgroundColor: myColors.primary },
  cancel: {
    alignSelf: 'center',
    minHeight: normalize(44),
    justifyContent: 'center',
    paddingHorizontal: normalize(16),
  },
  cancelText: {
    fontFamily: font[600],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(6),
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  historyHead: { flexDirection: 'row', alignItems: 'center', gap: normalize(6) },
  historyName: {
    flexShrink: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  sportPill: {
    borderRadius: normalize(4),
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(1),
    backgroundColor: myColors.primary99,
  },
  sportPillText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  chevron: { fontFamily: font[400], fontSize: normalize(20), color: myColors.neutral60 },
});
