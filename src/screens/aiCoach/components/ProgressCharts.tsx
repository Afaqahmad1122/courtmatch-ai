/**
 * Trend visuals for the progress screen, ported from the web AiCoachTrendBadge,
 * AiCoachSparkline and AiCoachScoreTrendChart (recharts → react-native-svg; hover → tap).
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import font from '../../../constants/font.style';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import {
  TREND_ICON,
  TREND_LABEL,
  TREND_PILL,
  chartLayout,
  formatChange,
} from '../aiCoachFormat';
import type { AiCoachTrend, ProgressPoint, ProgressSession } from '../types';

const SERIES = myColors.primary;
const INK_MUTED = myColors.neutral60;
const GRID = myColors.neutral90;

/** "↑ Progressed +8" pill; `early` (two sessions) is flagged so it isn't read as settled. */
export function TrendBadge({
  trend,
}: {
  trend: Pick<AiCoachTrend, 'trend' | 'change' | 'early'>;
}) {
  const { t } = useTranslation();
  const k = trend.trend;
  const colors = TREND_PILL[k];
  const label = t(`ai_coach_trend_${k}`, TREND_LABEL[k]);
  const change = k !== 'new' ? ` ${formatChange(trend.change)}` : '';
  const early = trend.early ? ` · ${t('ai_coach_early')}` : '';
  return (
    <View
      style={[s.badge, { backgroundColor: colors.bg }]}
      accessible
      accessibilityLabel={`${label}${change}${trend.early ? `, ${t('ai_coach_early_hint')}` : ''}`}>
      <Text style={[s.badgeText, { color: colors.fg }]} numberOfLines={1}>
        {TREND_ICON[k]} {label}
        <Text style={{ fontFamily: font[700] }}>{change}</Text>
        <Text style={{ fontFamily: font[400] }}>{early}</Text>
      </Text>
    </View>
  );
}

/** Tiny trend line on a fixed 0–100 scale so areas are comparable. */
export function Sparkline({
  points,
  width = 120,
  height = 32,
  label,
}: {
  points: ProgressPoint[];
  width?: number;
  height?: number;
  label: string;
}) {
  const pad = 4;
  if (!points.length) return <Text style={s.muted}>—</Text>;
  const x = (i: number) =>
    points.length === 1 ? width / 2 : pad + (i * (width - pad * 2)) / (points.length - 1);
  const y = (v: number) =>
    pad + ((100 - Math.max(0, Math.min(100, v))) * (height - pad * 2)) / 100;
  const d = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(' ');
  const last = points[points.length - 1];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={width} height={height}>
        <Line
          x1={pad}
          x2={width - pad}
          y1={y(50)}
          y2={y(50)}
          stroke={GRID}
          strokeWidth={1}
          strokeDasharray="2 3"
        />
        {points.length > 1 ? (
          <Path
            d={d}
            fill="none"
            stroke={myColors.neutral40}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        <Circle
          cx={x(points.length - 1)}
          cy={y(last.value)}
          r={4}
          fill={SERIES}
          stroke={myColors.white}
          strokeWidth={2}
        />
      </Svg>
    </View>
  );
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const longDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/**
 * Technique score per session (oldest → newest) with the starting average as a dashed line.
 * Tap a session to see its details, then tap the card to open it.
 */
export function ScoreTrendChart({
  trend,
  sessions,
  onOpenSession,
  height = 240,
}: {
  trend: AiCoachTrend;
  sessions: ProgressSession[];
  onOpenSession?: (id: string) => void;
  height?: number;
}) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const files = new Map(sessions.map(x => [x.id, x.originalFileName]));
  const pts = trend.points;
  const { x, y, pad } = chartLayout(
    pts.map(p => p.value),
    width,
    height,
  );
  const days = pts.map(p => shortDate(p.date));
  const byNumber = new Set(days).size < days.length;
  const every = Math.max(1, Math.ceil(pts.length / 6));
  const tickLabel = (i: number) => (byNumber ? `#${i + 1}` : days[i]);
  const path = pts
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(' ');
  const sel = selected != null ? pts[selected] : null;

  const onTouch = (locX: number) => {
    if (!pts.length) return;
    let best = 0;
    for (let i = 1; i < pts.length; i++)
      if (Math.abs(x(i) - locX) < Math.abs(x(best) - locX)) best = i;
    setSelected(best);
  };

  return (
    <View>
      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('ai_coach_chart_label', {
          count: pts.length,
          first: Math.round(trend.first),
          latest: Math.round(trend.latest),
        })}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => onTouch(e.nativeEvent.locationX)}
        onResponderMove={e => onTouch(e.nativeEvent.locationX)}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0, 25, 50, 75, 100].map(v => (
              <React.Fragment key={v}>
                <Line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={GRID}
                  strokeWidth={1}
                />
                <SvgText
                  x={pad.left - 6}
                  y={y(v) + 4}
                  fontSize={11}
                  fontFamily={font[400]}
                  fill={INK_MUTED}
                  textAnchor="end">
                  {v}
                </SvgText>
              </React.Fragment>
            ))}
            {pts.length > 2 ? (
              <>
                <Line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y(trend.baseline)}
                  y2={y(trend.baseline)}
                  stroke={INK_MUTED}
                  strokeDasharray="4 4"
                />
                <SvgText
                  x={width - pad.right}
                  y={y(trend.baseline) + 14}
                  fontSize={11}
                  fontFamily={font[400]}
                  fill={INK_MUTED}
                  textAnchor="end">
                  {t('ai_coach_start_avg', { value: Math.round(trend.baseline) })}
                </SvgText>
              </>
            ) : null}
            {sel ? (
              <Line
                x1={x(selected!)}
                x2={x(selected!)}
                y1={pad.top}
                y2={height - pad.bottom}
                stroke={GRID}
                strokeWidth={1}
              />
            ) : null}
            <Path d={path} fill="none" stroke={SERIES} strokeWidth={2} />
            {pts.map((p, i) => (
              <Circle
                key={p.sessionId + i}
                cx={x(i)}
                cy={y(p.value)}
                r={selected === i ? 6 : 4}
                fill={SERIES}
                stroke={myColors.white}
                strokeWidth={2}
              />
            ))}
            {pts.map((p, i) =>
              i % every === 0 || i === pts.length - 1 ? (
                <SvgText
                  key={`t${i}`}
                  x={x(i)}
                  y={height - 6}
                  fontSize={11}
                  fontFamily={font[400]}
                  fill={INK_MUTED}
                  textAnchor="middle">
                  {tickLabel(i)}
                </SvgText>
              ) : null,
            )}
          </Svg>
        ) : null}
      </View>
      {sel ? (
        <Pressable
          onPress={() => onOpenSession?.(sel.sessionId)}
          accessibilityRole="button"
          accessibilityHint={t('ai_coach_tap_to_open')}
          style={({ pressed }) => [s.tip, pressed && { backgroundColor: myColors.primary99 }]}>
          <Text style={s.tipTitle}>
            {t('ai_coach_session_n', { n: selected! + 1 })} · {longDate(sel.date)}
          </Text>
          {files.get(sel.sessionId) ? (
            <Text style={s.muted} numberOfLines={1}>
              {files.get(sel.sessionId)}
            </Text>
          ) : null}
          <Text style={s.tipBody}>
            {t('ai_coach_technique_score')}{' '}
            <Text style={{ fontFamily: font[700] }}>{Math.round(sel.value)}</Text>
          </Text>
          <Text style={[s.muted, { color: myColors.primary }]}>
            {t('ai_coach_tap_to_open')} ›
          </Text>
        </Pressable>
      ) : (
        <Text style={[s.muted, { textAlign: 'center', marginTop: normalize(4) }]}>
          {t('ai_coach_chart_hint')}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
  },
  badgeText: { fontFamily: font[600], fontSize: normalize(12) },
  muted: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  tip: {
    marginTop: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(10),
    gap: normalize(2),
  },
  tipTitle: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  tipBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
});
