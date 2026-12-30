/**
 * Progress & trends, the mobile version of courtmatch-web src/pages/ai-coach/progress.tsx:
 * KPIs, technique score over time, per-stroke-type trends, checkpoints that progressed /
 * regressed / held steady, and the session list.
 */
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import React, { ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import MyHeader from '../../components/MyHeader';
import { useGlobalStyles } from '../../constants/golobalStyle';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { ScreenProp, StackNavigatorParamList } from '../../navigation/types';
import { aiCoachErrorMessage, getAiCoachProgressAction } from '../../services/V1/aiCoach';
import { normalize } from '../../utils/responsive';
import {
  SCORE_COLOR,
  TREND_ICON,
  TREND_LABEL,
  capitalize,
  formatChange,
  groupTechniques,
  pluralize,
  scoreTone,
  shotWord,
  sportLabel,
} from './aiCoachFormat';
import { ScoreTrendChart, Sparkline, TrendBadge } from './components/ProgressCharts';
import { Body, Card, LinkText, OutlineButton, Small, Title } from './components/ui';
import type { AiCoachProgress, AiCoachTrend, SportId, TrendLabel } from './types';

const dayFmt = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

/** Checkpoint sections, worst news first (same order as web). */
export const SECTIONS: { trend: TrendLabel; title: string; empty: string; hint: string }[] = [
  {
    trend: 'regressed',
    title: 'ai_coach_needs_attention',
    empty: 'ai_coach_regressed_empty',
    hint: 'ai_coach_regressed_hint',
  },
  {
    trend: 'progressed',
    title: 'ai_coach_progressing',
    empty: 'ai_coach_progressed_empty',
    hint: 'ai_coach_progressed_hint',
  },
  {
    trend: 'stalled',
    title: 'ai_coach_holding_steady',
    empty: 'ai_coach_stalled_empty',
    hint: 'ai_coach_stalled_hint',
  },
];

function Kpi({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiLabel}>{label.toUpperCase()}</Text>
      <View>{value}</View>
      {sub ? typeof sub === 'string' ? <Small>{sub}</Small> : sub : null}
    </View>
  );
}

function AreaRow({ trend, first }: { trend: AiCoachTrend; first: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[s.area, first && { borderTopWidth: 0 }]}>
      <View style={{ flex: 1, minWidth: normalize(140) }}>
        <Text style={s.areaLabel}>{trend.label}</Text>
        <Small>
          {trend.kind === 'technique' && trend.strokeLabel ? `${trend.strokeLabel} · ` : ''}
          {pluralize(trend.sessions, t('ai_coach_session_word'))}
        </Small>
      </View>
      <View style={s.areaRight}>
        <Sparkline
          points={trend.points}
          width={normalize(90)}
          label={`${trend.label}: ${Math.round(trend.first)} → ${Math.round(trend.latest)}`}
        />
        <Text
          style={s.areaNums}
          accessibilityLabel={t('ai_coach_first_to_recent', {
            from: Math.round(trend.baseline),
            to: Math.round(trend.recent),
          })}>
          {Math.round(trend.baseline)} →{' '}
          <Text style={{ fontFamily: font[700], color: myColors.neutral30 }}>
            {Math.round(trend.recent)}
          </Text>
        </Text>
      </View>
      <View style={{ width: '100%' }}>
        <TrendBadge trend={trend} />
      </View>
    </View>
  );
}

export default function AiCoachProgressScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ScreenProp>();
  const { params } =
    useRoute<RouteProp<StackNavigatorParamList, 'AiCoachProgress'>>();
  const globalStyles = useGlobalStyles();
  const [sport, setSport] = useState<SportId | undefined>(params?.sport);
  const [data, setData] = useState<AiCoachProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAllSteady, setShowAllSteady] = useState(false);
  const request = useRef(0);

  const load = useCallback(
    async (which?: SportId) => {
      const n = ++request.current;
      setError(null);
      try {
        const res = await getAiCoachProgressAction(which);
        if (n === request.current) setData(res);
      } catch (e) {
        if (n === request.current)
          setError(aiCoachErrorMessage(e, t('ai_coach_progress_error')));
      } finally {
        if (n === request.current) setLoading(false);
      }
    },
    [t],
  );

  // Reload on focus: a session may have been added or deleted meanwhile.
  useFocusEffect(
    useCallback(() => {
      load(sport);
    }, [load, sport]),
  );

  const grouped = useMemo(() => groupTechniques(data?.techniques ?? []), [data]);

  const header = <MyHeader title={t('ai_coach_your_progress')} icon="back" />;

  if (loading && !data) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        {header}
        <View style={s.center}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }
  if (!data) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        {header}
        <View style={s.content}>
          <Card>
            <Title>{t('ai_coach_progress_error')}</Title>
            {error ? <Body>{error}</Body> : null}
            <Button
              title={t('ai_coach_retry')}
              onPress={() => {
                setLoading(true);
                load(sport);
              }}
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const { sessions, overall, strokeTypes, counts } = data;
  const current = data.sport;
  const word = shotWord(current);
  const multi = sessions.length >= 2;
  const latest = sessions[sessions.length - 1];
  const openSession = (id: string) => navigation.navigate('AiCoachAnalysis', { id });
  const range = sessions.length
    ? `${dayFmt(sessions[0].createdAt)}${
        dayFmt(latest.createdAt) !== dayFmt(sessions[0].createdAt)
          ? ` – ${dayFmt(latest.createdAt)}`
          : ''
      }`
    : '';

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      {header}
      <ScrollView contentContainerStyle={s.content}>
        <Card>
          <Text style={s.subtitle}>
            {sessions.length
              ? `${sportLabel(current)} · ${pluralize(sessions.length, t('ai_coach_session_word'))} · ${range}`
              : `${sportLabel(current)} · ${t('ai_coach_no_sessions_short')}`}
          </Text>
          {data.availableSports.length > 1 ? (
            <View style={s.tabs} accessibilityRole="tablist">
              {data.availableSports.map(x => {
                const on = x.sport === current;
                return (
                  <Pressable
                    key={x.sport}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      if (on) return;
                      setSport(x.sport);
                      setShowAllSteady(false);
                    }}
                    style={[s.tab, on && s.tabOn]}>
                    <Text style={[s.tabText, on && { color: myColors.primary }]}>
                      {sportLabel(x.sport)}{' '}
                      <Text style={s.tabCount}>{x.sessions}</Text>
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {loading ? (
            <ActivityIndicator color={myColors.primary} style={{ marginTop: normalize(8) }} />
          ) : null}
        </Card>

        {sessions.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: normalize(28) }}>
            <Title style={{ textAlign: 'center' }}>
              {t('ai_coach_no_sport_sessions', { sport: sportLabel(current).toLowerCase() })}
            </Title>
            <Body style={{ textAlign: 'center' }}>{t('ai_coach_no_sport_sessions_body')}</Body>
            <Button
              title={t('ai_coach_analyze_a_video')}
              onPress={() => navigation.navigate('AiCoach')}
              style={{ alignSelf: 'stretch', marginTop: normalize(16) }}
            />
          </Card>
        ) : null}

        {sessions.length > 0 && overall ? (
          <>
            <View style={s.kpis}>
              <Kpi
                label={t('ai_coach_technique_score')}
                value={
                  <Text style={[s.kpiValue, { color: SCORE_COLOR[scoreTone(overall.latest)] }]}>
                    {Math.round(overall.latest)}
                  </Text>
                }
                sub={multi ? <TrendBadge trend={overall} /> : t('ai_coach_first_session')}
              />
              <Kpi
                label={t('ai_coach_best_score')}
                value={<Text style={s.kpiValue}>{Math.round(overall.best)}</Text>}
                sub={multi ? t('ai_coach_started_around', { n: Math.round(overall.baseline) }) : '—'}
              />
              <Kpi
                label={t('ai_coach_progressing')}
                value={
                  <Text style={[s.kpiValue, { color: myColors.success30 }]}>
                    {TREND_ICON.progressed} {counts.progressed}
                  </Text>
                }
                sub={t('ai_coach_kpi_progressed')}
              />
              <Kpi
                label={t('ai_coach_needs_attention')}
                value={
                  <Text
                    style={[
                      s.kpiValue,
                      { color: counts.regressed ? myColors.error40 : myColors.neutral30 },
                    ]}>
                    {TREND_ICON.regressed} {counts.regressed}
                  </Text>
                }
                sub={t('ai_coach_kpi_regressed', { steady: counts.stalled })}
              />
            </View>

            <Card>
              <Title>{t('ai_coach_score_over_time')}</Title>
              {multi ? (
                <>
                  <Small style={{ marginBottom: normalize(8) }}>
                    {t('ai_coach_first_vs_recent', {
                      from: Math.round(overall.baseline),
                      to: Math.round(overall.recent),
                      change: formatChange(overall.change),
                    })}
                  </Small>
                  <ScoreTrendChart
                    trend={overall}
                    sessions={sessions}
                    onOpenSession={openSession}
                  />
                </>
              ) : (
                <Body style={{ textAlign: 'center', paddingVertical: normalize(16) }}>
                  {t('ai_coach_analyze_another', { sport: sportLabel(current).toLowerCase() })}
                </Body>
              )}
            </Card>

            {strokeTypes.length > 0 ? (
              <Card>
                <Title>{t('ai_coach_by_type', { word })}</Title>
                <Small style={{ marginBottom: normalize(10) }}>
                  {t('ai_coach_by_type_hint', { word })}
                </Small>
                <View style={{ gap: normalize(10) }}>
                  {strokeTypes.map(x => (
                    <View key={x.key} style={s.typeBox}>
                      <View style={s.typeHead}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.areaLabel}>{x.label}</Text>
                          <Small>{pluralize(x.sessions, t('ai_coach_session_word'))}</Small>
                        </View>
                        <Text
                          style={[s.typeScore, { color: SCORE_COLOR[scoreTone(x.latest)] }]}>
                          {Math.round(x.latest)}
                        </Text>
                      </View>
                      <View style={s.typeFoot}>
                        <Sparkline
                          points={x.points}
                          width={normalize(130)}
                          label={`${x.label}: ${Math.round(x.first)} → ${Math.round(x.latest)}`}
                        />
                        <TrendBadge trend={x} />
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            {multi
              ? SECTIONS.map(sec => {
                  const all = grouped[sec.trend];
                  const items =
                    sec.trend === 'stalled' && !showAllSteady ? all.slice(0, 6) : all;
                  return (
                    <Card key={sec.trend}>
                      <View style={s.secHead}>
                        <Title style={{ flex: 1, marginBottom: 0 }}>
                          {TREND_ICON[sec.trend]} {t(sec.title)}
                        </Title>
                        <Text style={s.secCount}>{all.length}</Text>
                      </View>
                      <Small style={{ marginBottom: normalize(4) }}>{t(sec.hint)}</Small>
                      {all.length === 0 ? (
                        <Body style={{ paddingVertical: normalize(10) }}>{t(sec.empty)}</Body>
                      ) : (
                        items.map((x, i) => <AreaRow key={x.key} trend={x} first={i === 0} />)
                      )}
                      {sec.trend === 'stalled' && all.length > 6 ? (
                        <LinkText
                          label={
                            showAllSteady
                              ? t('ai_coach_show_fewer')
                              : t('ai_coach_show_all', { count: all.length })
                          }
                          onPress={() => setShowAllSteady(v => !v)}
                        />
                      ) : null}
                    </Card>
                  );
                })
              : null}
            {multi && grouped.new.length > 0 ? (
              <Small style={{ marginBottom: normalize(12) }}>
                {t('ai_coach_new_checkpoints', {
                  count: grouped.new.length,
                  label: (t('ai_coach_trend_new', TREND_LABEL.new) as string).toLowerCase(),
                })}{' '}
                {grouped.new
                  .slice(0, 6)
                  .map(x => `${x.strokeLabel ? `${x.strokeLabel} · ` : ''}${x.label}`)
                  .join(', ')}
                {grouped.new.length > 6 ? '…' : ''}
              </Small>
            ) : null}

            <Card>
              <Title>{t('ai_coach_sessions')}</Title>
              <View style={s.sessionHead}>
                <Text style={[s.colHead, { flex: 1 }]}>{t('ai_coach_date_video')}</Text>
                <Text style={[s.colHead, s.colNum]}>{capitalize(word)}s</Text>
                <Text style={[s.colHead, s.colNum]}>{t('ai_coach_score')}</Text>
              </View>
              {[...sessions].reverse().map(x => (
                <Pressable
                  key={x.id}
                  onPress={() => openSession(x.id)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.sessionRow, pressed && { backgroundColor: myColors.neutral99 }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Small>{dayFmt(x.createdAt)}</Small>
                    <Text style={s.sessionName} numberOfLines={1}>
                      {x.originalFileName || t('ai_coach_session')}
                    </Text>
                  </View>
                  <Text style={[s.colNum, s.num]}>{x.strokeCount}</Text>
                  <Text
                    style={[
                      s.colNum,
                      s.num,
                      { fontFamily: font[700], color: SCORE_COLOR[scoreTone(x.overallScore)] },
                    ]}>
                    {x.overallScore ?? '—'}
                  </Text>
                </Pressable>
              ))}
            </Card>
            <Small>{t('ai_coach_trend_method', { word })}</Small>
            <OutlineButton
              label={t('ai_coach_back_to_coach')}
              onPress={() => navigation.navigate('AiCoach')}
              style={{ marginTop: normalize(16) }}
            />
          </>
        ) : null}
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
  subtitle: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  tabs: {
    flexDirection: 'row',
    marginTop: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(3),
    backgroundColor: myColors.neutral99,
  },
  tab: {
    flex: 1,
    minHeight: normalize(38),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
  },
  tabOn: {
    backgroundColor: myColors.white,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  tabText: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  tabCount: { fontFamily: font[400], color: myColors.neutral60 },
  kpis: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: normalize(10),
    marginBottom: normalize(12),
  },
  kpi: {
    width: '48.5%',
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(12),
    gap: normalize(4),
  },
  kpiLabel: {
    fontFamily: font[600],
    fontSize: normalize(11),
    letterSpacing: 0.5,
    color: myColors.neutral60,
  },
  kpiValue: {
    fontFamily: font[700],
    fontSize: normalize(24),
    color: '#1A1A22',
  },
  area: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  areaRight: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  areaLabel: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  areaNums: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    minWidth: normalize(56),
    textAlign: 'right',
  },
  typeBox: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(12),
    gap: normalize(8),
  },
  typeHead: { flexDirection: 'row', alignItems: 'flex-start', gap: normalize(8) },
  typeScore: { fontFamily: font[700], fontSize: normalize(24) },
  typeFoot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(8),
  },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  secCount: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  sessionHead: {
    flexDirection: 'row',
    gap: normalize(8),
    paddingBottom: normalize(6),
  },
  colHead: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  colNum: { width: normalize(52), textAlign: 'right' },
  num: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: normalize(10),
    minHeight: normalize(48),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  sessionName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
