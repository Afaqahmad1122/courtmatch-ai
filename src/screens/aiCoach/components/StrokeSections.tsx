/**
 * Per-stroke-type breakdown and the list of every detected stroke, ported from the web
 * AiCoachStrokeBreakdown / AiCoachStrokeTable (a table becomes a tappable list on mobile).
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import {
  SCORE_COLOR,
  STATUS_BAR,
  STATUS_LABEL,
  STATUS_PILL,
  capitalize,
  formatClipTime,
  scoreTone,
  shotWord,
  strokeLabel,
} from '../aiCoachFormat';
import type { StrokeResult, StrokeTypeSummary } from '../types';
import { EvidenceBadge } from './ResultSections';
import { Body, Card, Pill, Small, Title } from './ui';

export function StrokeBreakdown({
  strokeTypes,
  sport,
}: {
  strokeTypes: StrokeTypeSummary[];
  sport?: string;
}) {
  const { t } = useTranslation();
  const word = shotWord(sport);
  return (
    <Card>
      <Title>
        {t(word === 'shot' ? 'ai_coach_shot_breakdown' : 'ai_coach_stroke_breakdown')}
      </Title>
      {strokeTypes.length === 0 ? <Body>{t('ai_coach_no_strokes')}</Body> : null}
      <View style={{ gap: normalize(12) }}>
        {strokeTypes.map(st => (
          <View key={st.type} style={s.box}>
            <View style={s.head}>
              <Text style={[s.name, { flex: 1 }]}>
                {st.label || `${capitalize(st.type)}s`}{' '}
                <Text style={s.muted}>× {st.count}</Text>
              </Text>
              <Text style={[s.score, { color: SCORE_COLOR[scoreTone(st.score)] }]}>
                {st.score}/100
              </Text>
            </View>
            {st.metrics.map(m => (
              <View key={m.key} style={s.metric}>
                <View style={s.head}>
                  <Text style={[s.metricLabel, { flex: 1 }]}>{m.label}</Text>
                  <Pill
                    label={t(`ai_coach_status_${m.status}`, STATUS_LABEL[m.status])}
                    colors={STATUS_PILL[m.status]}
                  />
                </View>
                <View
                  style={s.bar}
                  accessible
                  accessibilityLabel={`${m.goodPct}% ${t('ai_coach_status_good')}, ${m.okPct}% ${t('ai_coach_status_ok')}, ${m.needsWorkPct}% ${t('ai_coach_status_needs_work')}`}>
                  <View style={{ flex: m.goodPct, backgroundColor: STATUS_BAR.good }} />
                  <View style={{ flex: m.okPct, backgroundColor: STATUS_BAR.ok }} />
                  <View
                    style={{ flex: m.needsWorkPct, backgroundColor: STATUS_BAR.needs_work }}
                  />
                </View>
                <Small>{m.message}</Small>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Every detected stroke; tapping a row jumps the player there and expands its metrics. */
export function StrokeList({
  sport,
  strokes,
  activeStrokeId,
  onSelect,
}: {
  sport?: string;
  strokes: StrokeResult[];
  activeStrokeId?: number | null;
  onSelect: (stroke: StrokeResult) => void;
}) {
  const { t } = useTranslation();
  const word = shotWord(sport);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <Card>
      <Title>{t(word === 'shot' ? 'ai_coach_every_shot' : 'ai_coach_every_stroke')}</Title>
      {strokes.map(st => {
        const open = expanded.has(st.id);
        return (
          <View key={st.id} style={s.rowWrap}>
            <Pressable
              onPress={() => {
                toggle(st.id);
                onSelect(st);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={[s.row, activeStrokeId === st.id && s.rowActive]}>
              <Text style={[s.muted, { width: normalize(24) }]}>{st.id}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>
                  {strokeLabel(st)}
                  {st.side && st.type !== st.side ? (
                    <Text style={s.muted}> · {st.side}</Text>
                  ) : null}
                  {st.twoHanded ? <Text style={s.muted}> (2H)</Text> : null}
                </Text>
                {st.role ? (
                  <Text style={s.role}>
                    {st.role.label} ({t('ai_coach_evidence_inferred').toLowerCase()})
                  </Text>
                ) : null}
                <Small>
                  {formatClipTime(st.contactTime)} · {st.peakWristSpeed} m/s
                </Small>
              </View>
              <Text style={[s.score, { color: SCORE_COLOR[scoreTone(st.score)] }]}>
                {st.score}
              </Text>
              <Text style={s.muted}>{open ? '▾' : '▸'}</Text>
            </Pressable>
            {open ? (
              <View style={s.metrics}>
                {st.metrics.map(m => (
                  <View key={m.key} style={{ gap: normalize(3) }}>
                    <View style={s.head}>
                      <Pill
                        label={t(`ai_coach_status_${m.status}`, STATUS_LABEL[m.status])}
                        colors={STATUS_PILL[m.status]}
                      />
                      <Text style={[s.metricLabel, { flex: 1 }]}>{m.label}</Text>
                    </View>
                    <Small>{m.message}</Small>
                    {m.status !== 'unknown' ? (
                      <EvidenceBadge evidence={m.evidence} />
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
      <Small style={{ marginTop: normalize(10) }}>
        {t('ai_coach_measurement_note', { word: capitalize(word) })}
      </Small>
    </Card>
  );
}

const s = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(12),
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  name: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral30,
  },
  muted: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  score: { fontFamily: font[700], fontSize: normalize(14) },
  metric: {
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    paddingTop: normalize(8),
    marginTop: normalize(8),
    gap: normalize(4),
  },
  metricLabel: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  bar: {
    flexDirection: 'row',
    height: normalize(6),
    borderRadius: normalize(3),
    overflow: 'hidden',
    backgroundColor: myColors.neutral95,
  },
  rowWrap: { borderTopWidth: 1, borderTopColor: myColors.neutral90 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(10),
    minHeight: normalize(48),
  },
  rowActive: { backgroundColor: myColors.primary99 },
  role: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  metrics: {
    backgroundColor: myColors.neutral99,
    padding: normalize(10),
    gap: normalize(10),
    marginBottom: normalize(8),
    borderRadius: normalize(4),
  },
});
