import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import {useNavigation, useRoute} from '@react-navigation/native';
import {TextInput} from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import MyHeader from '../../../components/MyHeader';
import Button from '../../../components/Button';
import {useGlobalStyles} from '../../../constants/golobalStyle';
import {useAppSelector} from '../../../redux/hooks';
import {
  editEventAction,
  fillTournamentBracketAction,
  getLeagueAction,
  getLeagueTeamsAction,
  updateTournamentSettingsAction,
} from '../../../services/V1/actions';
import {COST_RE, EVENT_TYPES} from './tournamentConstants';
import TournamentInfoFields, {
  TournamentInfoState,
} from './TournamentInfoFields';
import {
  isVisibilityPasswordMissing,
  persistEventAccessLink,
  readEventVisibility,
  visibilityPayloadFields,
  DEFAULT_EVENT_VISIBILITY,
} from '../../../utils/eventVisibility';

export default function TournamentEdit() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();
  const {clubInfo} = useAppSelector(s => s.clubReducer);

  const eventId: number = route.params?.eventId;
  const tournamentType: string = route.params?.tournamentType ?? '';
  const onDone = route.params?.onDone;
  const isCalcutta = tournamentType === 'calcutta';

  const [tab, setTab] = useState<'info' | 'teams'>('info');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const [info, setInfo] = useState<TournamentInfoState>({
    name: '',
    cost: '0',
    rules: '',
    maxSet: '3',
    startDate: moment().format('YYYY-MM-DD'),
    endDate: '',
  });

  const [teams, setTeams] = useState<any[]>([]);
  const [teamCount, setTeamCount] = useState('');
  const [generating, setGenerating] = useState(false);

  const clearError = (k: string) => setErrors(p => ({...p, [k]: false}));

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getLeagueAction(eventId);
    const ev = res?.data?.[0] ?? res?.data ?? res;
    if (ev) {
      setIsPublished(String(ev.status) === '1');
      const typeId = EVENT_TYPES.find(
        x => x.gender == ev.genderCode && x.size == ev.teamSize,
      )?.id;
      setInfo({
        name: ev.name ?? '',
        sport: ev.sportId?.toString(),
        type: typeId?.toString(),
        levelFrom: ev.levelMinId?.toString(),
        levelTo: ev.levelMaxId?.toString(),
        cost: ev.cost != null ? String(ev.cost) : '0',
        rules: ev.description ?? '',
        maxSet: ev.maxSet ? String(ev.maxSet) : '3',
        startDate: ev.startDate
          ? moment.unix(ev.startDate).format('YYYY-MM-DD')
          : moment().format('YYYY-MM-DD'),
        endDate: ev.endDate
          ? moment.unix(ev.endDate).format('YYYY-MM-DD')
          : '',
        ...readEventVisibility(ev),
      });
    }
    const teamsRes = await getLeagueTeamsAction(eventId);
    const list = Array.isArray(teamsRes)
      ? teamsRes
      : teamsRes?.teams ?? teamsRes?.data ?? [];
    setTeams(list);
    if (list.length) setTeamCount(String(list.length));
    setLoading(false);
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const validateInfo = () => {
    const next: Record<string, boolean> = {};
    if (!info.name.trim()) next.name = true;
    if (!info.sport) next.sport = true;
    if (!info.type) next.type = true;
    if (!info.levelFrom) next.levelFrom = true;
    if (!info.levelTo) next.levelTo = true;
    if (!info.cost || !COST_RE.test(info.cost)) next.cost = true;
    if (isVisibilityPasswordMissing(info.visibility)) {
      next.enrollmentLinkPassword = true;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const saveInfo = async () => {
    if (!validateInfo()) {
      Toast.show({
        type: 'error',
        text2: t('please_fill_all_fields') || 'Please fill all required fields',
      });
      return;
    }
    const typeData = EVENT_TYPES.find(x => x.id == parseInt(info.type || '0', 10));
    const startStr = `${info.startDate} 00:00`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endStr = info.endDate ? `${info.endDate} 23:59` : undefined;
    const endUnix = info.endDate
      ? moment(endStr, 'YYYY-MM-DD HH:mm').unix()
      : undefined;

    setSaving(true);
    try {
      const payload: any = {
        name: info.name.trim(),
        private: 0,
        cost: info.cost,
        sportId: parseInt(info.sport || '0', 10),
        teamSize: typeData?.size ?? 1,
        genderCode: typeData?.gender ?? 'A',
        levelMinId: parseInt(info.levelFrom || '0', 10),
        levelMaxId: parseInt(info.levelTo || '0', 10),
        startDate: startUnix,
        startDateString: startStr,
        description: info.rules,
        leagueType: 'tournament',
        tournamentType,
        maxSet: isCalcutta ? 1 : parseInt(info.maxSet, 10),
        ...visibilityPayloadFields(info.visibility ?? DEFAULT_EVENT_VISIBILITY),
      };
      if (endUnix) {
        payload.endDate = endUnix;
        payload.endDateString = endStr;
      }
      const res = await editEventAction({
        clubId: clubInfo?.id || 0,
        eventId,
        data: payload,
      });
      if (res) {
        const token = await persistEventAccessLink(
          eventId,
          info.visibility,
          t('enrollment_link_save_failed'),
        );
        if (token) setInfo(prev => ({...prev, enrollmentLinkToken: token}));
        Toast.show({
          type: 'success',
          text2: t('tournament_updated') || 'Tournament updated',
        });
        onDone?.();
      }
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    const count = parseInt(teamCount || '0', 10);
    if (count <= 1) {
      Toast.show({
        type: 'error',
        text2: t('invalid_team_count') || 'Enter a valid team count',
      });
      return;
    }
    setGenerating(true);
    try {
      await updateTournamentSettingsAction(eventId, {tournamentTeamCount: count});
      await fillTournamentBracketAction(eventId, tournamentType);
      Toast.show({
        type: 'success',
        text2: t('bracket_generated') || 'Bracket generated',
      });
      await load();
      onDone?.();
    } catch (e) {
      Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title={t('edit_tournament') || 'Edit Tournament'} icon="back" />
        <ActivityIndicator color={myColors.primary} style={{marginTop: 32}} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('edit_tournament') || 'Edit Tournament'} icon="back" />

      <View style={styles.tabs}>
        {(['info', 'teams'] as const).map(k => (
          <Pressable
            key={k}
            style={[styles.tab, tab === k && styles.tabActive]}
            onPress={() => setTab(k)}>
            <Text style={[styles.tabTxt, tab === k && styles.tabTxtActive]}>
              {k === 'info' ? t('info') || 'Info' : t('teams') || 'Teams'}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {paddingBottom: normalize(120) + insets.bottom},
        ]}>
        {tab === 'info' ? (
          <TournamentInfoFields
            state={info}
            setState={setInfo}
            errors={errors}
            clearError={clearError}
            tournamentType={tournamentType}
            eventId={eventId}
            isPublished={isPublished}
          />
        ) : (
          <View>
            <Text style={styles.label}>
              {t('number_of_teams') || 'Number of teams / players'}
            </Text>
            <TextInput
              value={teamCount}
              onChangeText={v => {
                if (/^\d*$/.test(v)) setTeamCount(v);
              }}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={myColors.neutral60}
              style={styles.input}
            />
            <Text style={styles.hint}>
              {t('regenerate_warning') ||
                'Regenerating the bracket replaces existing matches. Assign players and edit scores from the tournament view.'}
            </Text>
            <Button
              title={t('generate_bracket') || 'Generate Bracket'}
              onPress={regenerate}
              isLoading={generating}
              disabled={generating}
            />

            <Text style={[styles.label, {marginTop: normalize(20)}]}>
              {t('teams') || 'Teams'} ({teams.length})
            </Text>
            {teams.map((team, i) => {
              const users = team.users ?? team.members ?? [];
              return (
                <View key={team.id ?? i} style={styles.teamRow}>
                  <Text style={styles.teamName}>
                    {team.name ||
                      users
                        .map(
                          (u: any) =>
                            `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() ||
                            u.email ||
                            `#${u.userId ?? u.id}`,
                        )
                        .join(' & ') ||
                      `#${team.id}`}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, normalize(10))}]}>
        <Pressable
          onPress={() =>
            navigation.navigate('TournamentDetail', {id: eventId, name: info.name})
          }
          style={styles.cancelButton}>
          <Text style={styles.cancelButtonText}>{t('view') || 'View'}</Text>
        </Pressable>
        {tab === 'info' && (
          <View style={{flex: 1}}>
            <Button
              title={t('save') || 'Save'}
              onPress={saveInfo}
              isLoading={saving}
              disabled={saving}
              style={{marginVertical: 0, marginBottom: 10}}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: myColors.white},
  content: {padding: normalize(16)},
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  hint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginVertical: normalize(8),
  },
  input: {
    backgroundColor: myColors.neutral95,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  teamRow: {
    paddingVertical: normalize(12),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  teamName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
    gap: normalize(8),
  },
  tab: {
    flex: 1,
    paddingVertical: normalize(8),
    borderBottomWidth: 2,
    borderBottomColor: myColors.neutral90,
    alignItems: 'center',
  },
  tabActive: {borderBottomColor: myColors.primary},
  tabTxt: {fontFamily: font[500], fontSize: normalize(13), color: myColors.neutral60},
  tabTxtActive: {color: myColors.primary, fontFamily: font[700]},
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(10),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  cancelButton: {
    height: normalize(40),
    paddingHorizontal: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
