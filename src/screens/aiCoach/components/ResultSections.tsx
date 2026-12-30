/**
 * Results sections of an AI Coach session, ported from the web components
 * (AiCoachFeedbackCard, AiCoachCoachingPoints, AiCoachObservations, AiCoachRuleChecks,
 * AiCoachNotObservable, AiCoachAiUsage, AiCoachEvidenceBadge, AiCoachTimeChips).
 */
import moment from 'moment';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import {
  EVIDENCE_HINT,
  EVIDENCE_LABEL,
  EVIDENCE_PILL,
  InlineSegment,
  RULE_STATUS_LABEL,
  RULE_STATUS_PILL,
  USAGE_PURPOSE_LABEL,
  formatClipTime,
  formatTokens,
  parseCoachMarkdown,
} from '../aiCoachFormat';
import type {
  AiCoachFeedback,
  AiCoachUsageSummary,
  CoachingPoint,
  EvidenceLevel,
  NotObservableItem,
  Observation,
  RuleCheck,
  VideoExample,
} from '../types';
import { Body, Card, LinkText, OutlineButton, Pill, Small, Title } from './ui';

/** "Seen in video" / "Inferred" / "Can't tell"; tap for what it means. */
export function EvidenceBadge({ evidence }: { evidence?: EvidenceLevel }) {
  const { t } = useTranslation();
  if (!evidence) return null;
  const label = t(`ai_coach_evidence_${evidence}`, EVIDENCE_LABEL[evidence]);
  return (
    <Pressable
      onPress={() =>
        Alert.alert(
          label,
          t(`ai_coach_evidence_${evidence}_hint`, EVIDENCE_HINT[evidence]),
        )
      }
      accessibilityRole="button"
      accessibilityHint={EVIDENCE_HINT[evidence]}
      hitSlop={6}>
      <Pill label={label} colors={EVIDENCE_PILL[evidence]} />
    </Pressable>
  );
}

/** Tappable timestamps of the moments in the video that support a statement. */
export function TimeChips({
  examples,
  onJump,
}: {
  examples?: VideoExample[];
  onJump?: (e: VideoExample) => void;
}) {
  const { t } = useTranslation();
  if (!examples?.length) return null;
  return (
    <View style={s.chips}>
      <Small>{t('ai_coach_see')}:</Small>
      {examples.map(e => (
        <Pressable
          key={`${e.strokeId ?? ''}-${e.time}`}
          onPress={() => onJump?.(e)}
          accessibilityRole="button"
          accessibilityLabel={`${t('ai_coach_jump_to')} ${formatClipTime(e.time)}`}
          style={s.chip}>
          <Text style={s.chipText}>{formatClipTime(e.time)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const Inline = ({ segments }: { segments: InlineSegment[] }) => (
  <>
    {segments.map((seg, i) => (
      <Text
        key={i}
        // The app bundles no Inter italic (iOS would fall back to the system font), so
        // emphasis uses the medium weight instead.
        style={seg.bold ? s.bold : seg.italic ? s.emphasis : undefined}>
        {seg.text}
      </Text>
    ))}
  </>
);

export function FeedbackCard({
  feedback,
  onRegenerate,
  isRegenerating,
}: {
  feedback: AiCoachFeedback;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
}) {
  const { t } = useTranslation();
  const blocks = useMemo(
    () => parseCoachMarkdown(feedback.summary),
    [feedback.summary],
  );
  const source =
    feedback.source === 'ai'
      ? `AI · ${feedback.model}`
      : t('ai_coach_rule_based');
  return (
    <Card>
      <View style={s.headRow}>
        <Title style={{ flex: 1 }}>{t('ai_coach_feedback_title')}</Title>
        <Pill
          label={source}
          colors={{ bg: myColors.primary99, fg: myColors.primary }}
        />
      </View>
      {feedback.error ? (
        <Small style={{ marginBottom: 6 }}>
          {t('ai_coach_ai_unavailable')}: {feedback.error}
        </Small>
      ) : null}
      <View style={{ gap: normalize(8) }}>
        {blocks.map((b, i) => {
          if (b.kind === 'heading')
            return (
              <Text key={i} style={[s.text, s.bold, { marginTop: 4 }]}>
                <Inline segments={b.segments} />
              </Text>
            );
          if (b.kind === 'paragraph')
            return (
              <Text key={i} style={s.text}>
                <Inline segments={b.segments} />
              </Text>
            );
          return (
            <View key={i} style={{ gap: normalize(4) }}>
              {b.items.map((item, j) => (
                <View key={j}>
                  <View style={s.li}>
                    <Text style={s.text}>{b.ordered ? `${j + 1}.` : '•'}</Text>
                    <Text style={[s.text, { flex: 1 }]}>
                      <Inline segments={item.segments} />
                    </Text>
                  </View>
                  {item.children.map((child, k) => (
                    <View key={k} style={[s.li, { paddingLeft: normalize(18) }]}>
                      <Text style={s.sub}>◦</Text>
                      <Text style={[s.sub, { flex: 1 }]}>
                        <Inline segments={child} />
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          );
        })}
      </View>
      {onRegenerate ? (
        <OutlineButton
          label={
            isRegenerating
              ? t('ai_coach_regenerating')
              : t('ai_coach_regenerate')
          }
          onPress={onRegenerate}
          disabled={isRegenerating}
          style={{ marginTop: normalize(14), alignSelf: 'flex-start' }}
        />
      ) : null}
    </Card>
  );
}

export function CoachingPoints({
  title,
  points,
  kind,
  emptyText,
  onJump,
}: {
  title: string;
  points: CoachingPoint[];
  kind: 'fix' | 'strength';
  emptyText: string;
  onJump?: (e: VideoExample) => void;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <Title>{title}</Title>
      {points.length === 0 ? <Body>{emptyText}</Body> : null}
      <View style={{ gap: normalize(12) }}>
        {points.map(p => (
          <View
            key={`${p.strokeType}-${p.metricKey}`}
            style={[
              s.point,
              {
                borderLeftColor:
                  kind === 'fix' ? myColors.error : myColors.success30,
              },
            ]}>
            <Text style={[s.text, s.semibold]}>{p.title}</Text>
            <EvidenceBadge evidence={p.evidence} />
            <Body style={{ marginTop: 4 }}>{p.detail}</Body>
            <TimeChips examples={p.examples} onJump={onJump} />
            {kind === 'fix' && p.drill ? (
              <View style={s.drill}>
                <Text style={s.sub}>
                  <Text style={s.bold}>{t('ai_coach_drill')}:</Text> {p.drill}
                </Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

export function Observations({
  observations,
  onJump,
}: {
  observations: Observation[];
  onJump?: (e: VideoExample) => void;
}) {
  const { t } = useTranslation();
  if (!observations?.length) return null;
  return (
    <Card>
      <Title>{t('ai_coach_observations')}</Title>
      <View style={{ gap: normalize(12) }}>
        {observations.map(o => (
          <View key={o.key}>
            <View style={s.chips}>
              <Text style={s.category}>{o.category.toUpperCase()}</Text>
              <EvidenceBadge evidence={o.evidence} />
            </View>
            <Body style={{ marginTop: 4 }}>{o.text}</Body>
            <TimeChips examples={o.examples} onJump={onJump} />
          </View>
        ))}
      </View>
    </Card>
  );
}

/**
 * Official rules checked against the video. Possible violations come first; rules the video
 * can't show are listed separately so they never read as a pass.
 */
export function RuleChecks({
  ruleChecks,
  onJump,
}: {
  ruleChecks: RuleCheck[];
  onJump?: (e: VideoExample) => void;
}) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  if (!ruleChecks?.length) return null;
  const judged = ruleChecks.filter(c => c.status !== 'not_observable');
  const unjudged = ruleChecks.filter(c => c.status === 'not_observable');
  const order = {
    possible_violation: 0,
    consistent: 1,
    not_observable: 2,
  } as const;
  const shown = [...judged].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <Card>
      <Title>{t('ai_coach_rules')}</Title>
      <Small style={{ marginBottom: 10 }}>{t('ai_coach_rules_hint')}</Small>
      {shown.length === 0 ? <Body>{t('ai_coach_rules_none')}</Body> : null}
      <View style={{ gap: normalize(12) }}>
        {shown.map(c => (
          <View key={c.key}>
            <View style={s.chips}>
              <Pill
                label={t(
                  `ai_coach_rule_${c.status}`,
                  RULE_STATUS_LABEL[c.status],
                )}
                colors={RULE_STATUS_PILL[c.status]}
              />
              <Small>{c.reference}</Small>
            </View>
            <Text style={[s.text, { marginTop: 4 }]}>{c.rule}</Text>
            <Body style={{ marginTop: 2 }}>{c.detail}</Body>
            <TimeChips examples={c.examples} onJump={onJump} />
          </View>
        ))}
      </View>
      {unjudged.length > 0 ? (
        <View style={{ marginTop: normalize(12) }}>
          <LinkText
            label={t(showAll ? 'ai_coach_rules_hide' : 'ai_coach_rules_show', {
              count: unjudged.length,
            })}
            onPress={() => setShowAll(v => !v)}
          />
          {showAll ? (
            <View style={{ gap: normalize(8), marginTop: normalize(6) }}>
              {unjudged.map(c => (
                <View key={c.key}>
                  <Small>{c.reference}</Small>
                  <Text style={s.text}>{c.rule}</Text>
                  <Body>{c.detail}</Body>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

export function NotObservable({ items }: { items: NotObservableItem[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!items?.length) return null;
  return (
    <Card>
      <Pressable
        onPress={() => setOpen(v => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={s.headRow}>
        <Title style={{ flex: 1, marginBottom: 0 }}>
          {t('ai_coach_not_observable')}
        </Title>
        <Text style={s.sub}>{open ? '▾' : '▸'}</Text>
      </Pressable>
      <Small style={{ marginTop: 4 }}>{t('ai_coach_not_observable_hint')}</Small>
      {open ? (
        <View style={{ gap: normalize(8), marginTop: normalize(10) }}>
          {items.map(n => (
            <Text key={n.aspect} style={s.body}>
              <Text style={s.bold}>{n.aspect}.</Text> {n.reason}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/**
 * AI tokens spent on this session: the sport-detection vision call and every coaching summary
 * (including regenerations). Pose detection and the technique analysis use no AI tokens.
 */
export function AiUsageCard({
  usage,
}: {
  usage: AiCoachUsageSummary | null | undefined;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <View style={s.headRow}>
        <Title style={{ flex: 1 }}>{t('ai_coach_ai_usage')}</Title>
        {usage ? (
          <Text style={s.body}>
            <Text style={[s.bold, { color: '#1A1A22' }]}>
              {formatTokens(usage.totalTokens)}
            </Text>{' '}
            {t('ai_coach_tokens')}
          </Text>
        ) : null}
      </View>
      {!usage ? <Body>{t('ai_coach_usage_not_recorded')}</Body> : null}
      {usage && usage.calls.length === 0 ? (
        <Body>{t('ai_coach_usage_none')}</Body>
      ) : null}
      {usage && usage.calls.length > 0 ? (
        <>
          <Small>
            {formatTokens(usage.inputTokens)} {t('ai_coach_input')} ·{' '}
            {formatTokens(usage.outputTokens)} {t('ai_coach_output')}
          </Small>
          <View style={{ gap: normalize(8), marginTop: normalize(10) }}>
            {usage.calls.map((c, i) => (
              <View key={`${c.at}-${i}`} style={s.usageRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.text, s.semibold]}>
                    {t(
                      `ai_coach_usage_${c.purpose}`,
                      USAGE_PURPOSE_LABEL[c.purpose] ?? c.purpose,
                    )}
                  </Text>
                  <Small numberOfLines={1}>
                    {c.model} · {moment(c.at).format('MM/DD/YYYY hh:mm A')}
                  </Small>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.text, s.semibold]}>
                    {formatTokens(c.totalTokens)}
                  </Text>
                  <Small>
                    {formatTokens(c.inputTokens)} / {formatTokens(c.outputTokens)}
                  </Small>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}
      <Small style={{ marginTop: normalize(10) }}>
        {t('ai_coach_usage_hint')}
      </Small>
    </Card>
  );
}

const s = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(6),
    marginTop: normalize(4),
  },
  chip: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(3),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
  },
  chipText: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  text: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  body: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral40,
  },
  sub: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(19),
    color: myColors.neutral40,
  },
  bold: { fontFamily: font[700], color: myColors.neutral30 },
  emphasis: { fontFamily: font[500] },
  semibold: { fontFamily: font[600] },
  li: { flexDirection: 'row', gap: normalize(6) },
  point: {
    borderLeftWidth: 4,
    paddingLeft: normalize(10),
    paddingVertical: normalize(2),
    gap: normalize(2),
  },
  drill: {
    marginTop: normalize(8),
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(8),
  },
  category: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
  usageRow: { flexDirection: 'row', gap: normalize(10) },
});
