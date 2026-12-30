import React, {useEffect, useMemo, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {normalize} from '../../../../utils/responsive';
import {myColors} from '../../../../constants/theme';
import font from '../../../../constants/font.style';
import {CloseSvg} from '../../../../assets/icons';
import {
  GenderConfig,
  GENDER_COLORS,
  buildAllPairs,
  getUnbalancedPlayers,
} from './calcuttaPairings';

type Mode = 'manual' | 'smart';
type PairingMode = 'smart_random' | 'selected_pairs';

interface Props {
  visible: boolean;
  onClose: () => void;
  numberOfTeams: number;
  capacity?: number;
  genderCode?: string;
  initialSelectedPairings?: string[];
  initialPairingMode?: PairingMode;
  isSaving?: boolean;
  onSave: (
    genderConfig: GenderConfig,
    selectedPairings: string[],
    courtsPerRound: number,
    pairingMode: PairingMode,
  ) => void;
}

const Radio = ({on}: {on: boolean}) => (
  <View style={[styles.radio, on && {borderColor: myColors.primary}]}>
    {on ? <View style={styles.radioDot} /> : null}
  </View>
);

export default function CalcuttaPairingsModal({
  visible,
  onClose,
  numberOfTeams,
  capacity = 0,
  genderCode,
  initialSelectedPairings,
  initialPairingMode,
  isSaving,
  onSave,
}: Props) {
  const insets = useSafeAreaInsets();

  const teamSize =
    numberOfTeams > 0 && capacity > 0 ? Math.floor(capacity / numberOfTeams) : 0;
  const perGender = genderCode === 'A' ? Math.floor(teamSize / 2) : teamSize;

  const allPairs = useMemo(
    () => buildAllPairs(perGender, perGender, genderCode),
    [perGender, genderCode],
  );

  const [mode, setMode] = useState<Mode>(
    initialPairingMode === 'smart_random' ? 'smart' : 'manual',
  );
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        initialSelectedPairings?.length
          ? initialSelectedPairings
          : allPairs.map(p => p.label),
      ),
  );

  const courtsPerRound =
    numberOfTeams > 0
      ? Math.max(1, Math.floor(capacity / numberOfTeams / 2))
      : Math.max(1, Math.floor(capacity / 4));

  useEffect(() => {
    if (!visible) return;
    setMode(initialPairingMode === 'smart_random' ? 'smart' : 'manual');
    setSelected(
      new Set(
        initialSelectedPairings?.length
          ? initialSelectedPairings
          : buildAllPairs(perGender, perGender, genderCode).map(p => p.label),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, genderCode]);

  const gamesPerGroup =
    numberOfTeams > 1 ? (numberOfTeams * (numberOfTeams - 1)) / 2 : 0;
  const smartSet = useMemo(
    () => new Set(allPairs.map(p => p.label)),
    [allPairs],
  );
  const activeSet = mode === 'smart' ? smartSet : selected;
  const activeCount = activeSet.size;

  const manualCount = selected.size;
  const totalMatches = manualCount * gamesPerGroup;
  const minRounds =
    totalMatches > 0 ? Math.ceil(totalMatches / courtsPerRound) : 0;
  const unbalanced = useMemo(
    () => getUnbalancedPlayers(allPairs, selected),
    [allPairs, selected],
  );

  const toggleGroup = (gender: 'Men' | 'Women' | 'Mixed', value: boolean) => {
    const next = new Set(selected);
    allPairs.forEach(p => {
      if (p.gender === gender) value ? next.add(p.label) : next.delete(p.label);
    });
    setSelected(next);
  };

  const handleSave = () => {
    const genderConfig: GenderConfig = {Men: 0, Women: 0, Mixed: 0};
    const labels: string[] = [];
    allPairs.forEach(p => {
      if (activeSet.has(p.label)) {
        genderConfig[p.gender]++;
        labels.push(p.label);
      }
    });
    onSave(
      genderConfig,
      labels,
      courtsPerRound,
      mode === 'smart' ? 'smart_random' : 'selected_pairs',
    );
  };

  const title =
    genderCode === 'M'
      ? 'Select Pairings (Men Only)'
      : genderCode === 'F'
      ? 'Select Pairings (Women Only)'
      : 'Select Pairings (Mixed)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, {paddingBottom: insets.bottom}]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <CloseSvg />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{padding: normalize(16)}}>
            {/* Smart random */}
            <Pressable style={styles.modeRow} onPress={() => setMode('smart')}>
              <Radio on={mode === 'smart'} />
              <Text
                style={[styles.modeTxt, mode === 'smart' && styles.modeTxtOn]}>
                Smart Random
              </Text>
            </Pressable>
            <View style={styles.infoBox}>
              <Text style={styles.infoHead}>
                Best for when you want fewer rounds than the total needed.
              </Text>
              {[
                'Limits players repeating teammates',
                'Limits players facing the same opponents',
                'Balanced Matchups: Team A rank sum = Team B rank sum',
              ].map(txt => (
                <View key={txt} style={styles.infoLine}>
                  <Text style={styles.infoCheck}>✓</Text>
                  <Text style={styles.infoTxt}>{txt}</Text>
                </View>
              ))}
            </View>

            {/* Selected pairings */}
            <Pressable
              style={[styles.modeRow, {marginTop: normalize(20)}]}
              onPress={() => setMode('manual')}>
              <Radio on={mode === 'manual'} />
              <Text
                style={[styles.modeTxt, mode === 'manual' && styles.modeTxtOn]}>
                Selected Pairings
              </Text>
            </Pressable>

            <View style={styles.summary}>
              <Text style={styles.summaryTxt}>
                <Text style={styles.bold}>{manualCount}</Text> of{' '}
                <Text style={styles.bold}>{allPairs.length}</Text> Pairs
              </Text>
              <Text style={styles.summaryArrow}>→</Text>
              <Text style={[styles.summaryTxt, styles.bold]}>
                {totalMatches} Matches
              </Text>
              <Text style={styles.summaryDot}>•</Text>
              <Text style={styles.summaryTxt}>
                Min <Text style={styles.bold}>{minRounds}</Text> Rounds
              </Text>
            </View>

            {unbalanced.length > 0 && (
              <View style={styles.warnBox}>
                <Text style={styles.warnHead}>Unbalanced Selection</Text>
                <Text style={styles.warnTxt}>
                  {unbalanced.join(', ')} appear fewer times than other players.
                </Text>
              </View>
            )}

            {(['Men', 'Women', 'Mixed'] as const).map(gender => {
              const groupPairs = allPairs.filter(p => p.gender === gender);
              if (groupPairs.length === 0) return null;
              const c = GENDER_COLORS[gender];
              const selCount = groupPairs.filter(p =>
                selected.has(p.label),
              ).length;
              const allChecked = selCount === groupPairs.length;
              const dim = mode === 'smart';
              return (
                <View key={gender} style={[styles.group, dim && {opacity: 0.5}]}>
                  <View style={styles.groupHeader}>
                    <Text style={styles.groupTitle}>{gender}</Text>
                    <Pressable
                      disabled={dim}
                      onPress={() => toggleGroup(gender, !allChecked)}
                      style={styles.allBtn}>
                      <Text style={styles.allTxt}>
                        {selCount}/{groupPairs.length}
                      </Text>
                      <View
                        style={[
                          styles.checkbox,
                          allChecked && styles.checkboxOn,
                        ]}>
                        {allChecked ? (
                          <Text style={styles.checkboxTick}>✓</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  </View>
                  <View style={styles.pills}>
                    {groupPairs.map(p => {
                      const on = selected.has(p.label);
                      return (
                        <Pressable
                          key={p.label}
                          disabled={dim}
                          onPress={() => {
                            const next = new Set(selected);
                            on ? next.delete(p.label) : next.add(p.label);
                            setSelected(next);
                          }}
                          style={[
                            styles.pill,
                            on
                              ? {backgroundColor: c.bg}
                              : {backgroundColor: myColors.neutral95},
                          ]}>
                          <Text
                            style={[
                              styles.pillTxt,
                              {color: on ? c.text : myColors.neutral40},
                            ]}>
                            {p.label}
                          </Text>
                          {on ? (
                            <View
                              style={[styles.pillDot, {backgroundColor: c.dot}]}>
                              <Text style={styles.pillDotTxt}>×</Text>
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn} disabled={isSaving}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={activeCount === 0 || isSaving}
              style={[
                styles.saveBtn,
                (activeCount === 0 || isSaving) && {opacity: 0.6},
              ]}>
              <Text style={styles.saveTxt}>{isSaving ? 'Saving…' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: normalize(16),
    borderTopRightRadius: normalize(16),
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
  },
  modeRow: {flexDirection: 'row', alignItems: 'center', gap: normalize(10)},
  modeTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  modeTxtOn: {color: myColors.primary},
  radio: {
    width: normalize(18),
    height: normalize(18),
    borderRadius: normalize(9),
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: normalize(8),
    height: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary,
  },
  infoBox: {
    backgroundColor: '#F0F0FF',
    borderRadius: normalize(8),
    padding: normalize(14),
    marginTop: normalize(10),
  },
  infoHead: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
    marginBottom: normalize(8),
  },
  infoLine: {flexDirection: 'row', gap: normalize(8), marginBottom: normalize(5)},
  infoCheck: {color: myColors.primary, fontFamily: font[700], fontSize: normalize(13)},
  infoTxt: {flex: 1, fontFamily: font[400], fontSize: normalize(13), color: '#374151'},
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: normalize(6),
    marginTop: normalize(12),
    marginBottom: normalize(12),
  },
  summaryTxt: {fontFamily: font[400], fontSize: normalize(13), color: myColors.neutral40},
  bold: {fontFamily: font[700], color: myColors.neutral40},
  summaryArrow: {color: myColors.primary, fontFamily: font[700]},
  summaryDot: {color: '#D1D5DB'},
  warnBox: {
    backgroundColor: '#FFF0DA',
    borderRadius: normalize(6),
    padding: normalize(12),
    marginBottom: normalize(12),
  },
  warnHead: {fontFamily: font[600], fontSize: normalize(13), color: '#46454F'},
  warnTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#46454F',
    marginTop: normalize(2),
  },
  group: {marginBottom: normalize(18)},
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(10),
  },
  groupTitle: {fontFamily: font[700], fontSize: normalize(14), color: '#46454F'},
  allBtn: {flexDirection: 'row', alignItems: 'center', gap: normalize(8)},
  allTxt: {fontFamily: font[600], fontSize: normalize(12), color: myColors.neutral60},
  checkbox: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(4),
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {backgroundColor: myColors.primary, borderColor: myColors.primary},
  checkboxTick: {color: '#fff', fontSize: normalize(12), fontFamily: font[700]},
  pills: {flexDirection: 'row', flexWrap: 'wrap', gap: normalize(8)},
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(11),
    paddingVertical: normalize(7),
    borderRadius: normalize(4),
  },
  pillTxt: {fontFamily: font[500], fontSize: normalize(14)},
  pillDot: {
    width: normalize(17),
    height: normalize(17),
    borderRadius: normalize(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillDotTxt: {color: '#fff', fontSize: normalize(11), lineHeight: normalize(13)},
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: normalize(12),
    padding: normalize(16),
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  cancelBtn: {paddingHorizontal: normalize(16), paddingVertical: normalize(10)},
  cancelTxt: {fontFamily: font[600], fontSize: normalize(14), color: myColors.primary},
  saveBtn: {
    paddingHorizontal: normalize(28),
    paddingVertical: normalize(12),
    borderRadius: normalize(8),
    backgroundColor: '#4338CA',
  },
  saveTxt: {fontFamily: font[700], fontSize: normalize(14), color: '#fff'},
});
