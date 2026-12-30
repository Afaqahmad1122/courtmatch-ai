import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, Pressable} from 'react-native';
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
  addEventAction,
  fillTournamentBracketAction,
  updateTournamentSettingsAction,
} from '../../../services/V1/actions';
import {COST_RE, EVENT_TYPES, TOURNAMENT_FORMATS} from './tournamentConstants';
import TournamentInfoFields, {
  TournamentInfoState,
} from './TournamentInfoFields';
import {
  appendVisibilityToForm,
  isVisibilityPasswordMissing,
  persistEventAccessLink,
} from '../../../utils/eventVisibility';

export default function TournamentWizard() {
  const {t} = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const globalStyles = useGlobalStyles();
  const insets = useSafeAreaInsets();
  const {clubInfo} = useAppSelector(s => s.clubReducer);
  const onDone = route.params?.onDone;

  const [step, setStep] = useState(0); // 0 format, 1 info, 2 teams
  const [format, setFormat] = useState<string | undefined>();
  const [info, setInfo] = useState<TournamentInfoState>({
    name: '',
    cost: '0',
    rules: '',
    maxSet: '3',
    startDate: moment().format('YYYY-MM-DD'),
    endDate: '',
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [teamCount, setTeamCount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isCalcutta = format === 'calcutta';
  const clearError = (k: string) => setErrors(p => ({...p, [k]: false}));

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

  const create = async () => {
    if (!format) return;
    if (!validateInfo()) {
      setStep(1);
      return;
    }
    const typeData = EVENT_TYPES.find(x => x.id == parseInt(info.type || '0', 10));
    const startStr = `${info.startDate} 00:00`;
    const startUnix = moment(startStr, 'YYYY-MM-DD HH:mm').unix();
    const endStr = info.endDate ? `${info.endDate} 23:59` : undefined;
    const endUnix = info.endDate
      ? moment(endStr, 'YYYY-MM-DD HH:mm').unix()
      : undefined;

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('name', info.name.trim());
      form.append('eventCategoryId', 6);
      form.append('leagueType', 'tournament');
      form.append('tournamentType', format);
      form.append('private', 0);
      form.append('cost', info.cost);
      form.append('capacity', 0);
      form.append('sportId', info.sport || '');
      form.append('levelMinId', info.levelFrom || '');
      form.append('levelMaxId', info.levelTo || '');
      form.append('teamSize', typeData?.size ?? 1);
      form.append('genderCode', typeData?.gender ?? 'A');
      form.append('maxSet', isCalcutta ? 1 : parseInt(info.maxSet, 10));
      form.append('startDate', startUnix);
      form.append('startDateString', startStr);
      if (endUnix) {
        form.append('endDate', endUnix);
        form.append('endDateString', endStr as string);
      }
      form.append('facilityId', clubInfo?.id || '');
      if (info.rules) form.append('description', info.rules);
      appendVisibilityToForm(form, info.visibility);

      const res: any = await addEventAction({
        clubId: clubInfo?.id || 0,
        data: form,
      });
      const newId =
        res?.data?.id ?? res?.data?.data?.[0]?.id ?? res?.data?.eventId;

      if (!newId) {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'Could not create tournament',
        });
        return;
      }

      await persistEventAccessLink(
        newId,
        info.visibility,
        t('enrollment_link_save_failed'),
      );

      const count = parseInt(teamCount || '0', 10);
      if (count > 0) {
        await updateTournamentSettingsAction(newId, {
          tournamentTeamCount: count,
        });
        await fillTournamentBracketAction(newId, format);
      }

      Toast.show({
        type: 'success',
        text2: t('tournament_created') || 'Tournament created',
      });
      onDone?.();
      navigation.replace('TournamentDetail', {id: newId, name: info.name});
    } catch (e) {
      Toast.show({
        type: 'error',
        text2: t('error_occurred') || 'An error occurred',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('create_tournament') || 'Create Tournament'} icon="back" />

      <View style={styles.tabs}>
        {['Format', 'Info', 'Teams'].map((label, i) => (
          <View
            key={label}
            style={[styles.tab, step === i && styles.tabActive]}>
            <Text style={[styles.tabTxt, step === i && styles.tabTxtActive]}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {paddingBottom: normalize(96) + insets.bottom},
        ]}>
        {step === 0 && (
          <View>
            {TOURNAMENT_FORMATS.map(f => (
              <Pressable
                key={f.key}
                style={[
                  styles.formatCard,
                  format === f.key && styles.formatCardActive,
                ]}
                onPress={() => setFormat(f.key)}>
                <Text
                  style={[
                    styles.formatTitle,
                    format === f.key && {color: myColors.primary},
                  ]}>
                  {f.label}
                </Text>
                <Text style={styles.formatDesc}>{f.desc}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {step === 1 && (
          <TournamentInfoFields
            state={info}
            setState={setInfo}
            errors={errors}
            clearError={clearError}
            tournamentType={format}
          />
        )}

        {step === 2 && (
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
              {t('teams_generate_hint') ||
                'A bracket will be generated for this many teams. You can assign players and edit scores after creation.'}
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, normalize(10))}]}>
        {step > 0 ? (
          <Pressable onPress={() => setStep(step - 1)} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>{t('back') || 'Back'}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>{t('cancel') || 'Cancel'}</Text>
          </Pressable>
        )}
        <View style={{flex: 1}}>
          {step < 2 ? (
            <Button
              title={t('next') || 'Next'}
              onPress={() => {
                if (step === 0 && !format) {
                  Toast.show({
                    type: 'error',
                    text2: t('select_format') || 'Select a format',
                  });
                  return;
                }
                if (step === 1 && !validateInfo()) {
                  Toast.show({
                    type: 'error',
                    text2:
                      t('please_fill_all_fields') ||
                      'Please fill all required fields',
                  });
                  return;
                }
                setStep(step + 1);
              }}
              style={{marginVertical: 0, marginBottom: 10}}
            />
          ) : (
            <Button
              title={t('create') || 'Create'}
              onPress={create}
              isLoading={submitting}
              disabled={submitting}
              style={{marginVertical: 0, marginBottom: 10}}
            />
          )}
        </View>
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
    marginTop: normalize(8),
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
  formatCard: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(10),
    padding: normalize(14),
    marginBottom: normalize(10),
  },
  formatCardActive: {
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
  },
  formatTitle: {
    fontFamily: font[700],
    fontSize: normalize(15),
    color: myColors.neutral40,
  },
  formatDesc: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
    marginTop: normalize(4),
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
});
