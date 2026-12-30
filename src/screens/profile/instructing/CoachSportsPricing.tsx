import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Input from '../../../components/TextInput';
import Button from '../../../components/Button';
import MyHeader from '../../../components/MyHeader';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { ScreenProp } from '../../../navigation/types';
import { useAppSelector } from '../../../redux/hooks';
import ScrollLayout from '../../../components/ScrollLayout';
import DropdownComponent from '../../../components/DropdownComponent';
import LoadingOverlay from '../../../components/loading/LoadingOverlay';
import { MinusSvg, TrashSvg } from '../../../assets/icons';
import Plus from '../../../assets/icons/svg/Plus';
import font from '../../../constants/font.style';
import {
  useGlobalStyles,
  useLanguageStyles,
} from '../../../constants/golobalStyle';
import {
  getFacilityCoachAction,
  upsertFacilityCoachAction,
} from '../../../services/V1/actions';
import {
  makeTierId,
  normalizeCoachSports,
  PriceTier,
  SportActive,
  TierNumberInput,
  toCoachSportsPayload,
  validateSportsPricing,
} from './shared';

const CoachSportsPricing = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { userInfo } = useAppSelector(state => state.userReducer);
  const { clubInfo, sportsLevel, sports } = useAppSelector(state => state.clubReducer);

  const [aboutme, setAboutme] = useState('');
  const [selectedSports, setSelectedSports] = useState<SportActive[]>([]);
  const [existingCoachId, setExistingCoachId] = useState<string | undefined>();
  const [existingStatus, setExistingStatus] = useState(1);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInfo?.userId]);

  const loadData = async () => {
    setIsLoadingData(true);
    try {
      const coach = await getFacilityCoachAction(userInfo?.userId!);
      if (coach) {
        if (coach._id != null) setExistingCoachId(String(coach._id));
        if (coach.status != null) setExistingStatus(coach.status);
        if (coach.aboutme) setAboutme(coach.aboutme);
        else if (coach.bio) setAboutme(coach.bio);

        if (Array.isArray(coach.sports)) {
          setSelectedSports(normalizeCoachSports(coach.sports, coach.hourlyRate));
        }
      }
    } finally {
      setIsLoadingData(false);
    }
  };

  // Older/legacy coach records can carry a levelFrom/levelTo id that doesn't
  // actually belong to that sport's level list (mismatched sport/level ids
  // saved by a past bug). Such a value renders as an empty placeholder in the
  // dropdown, so it looks unselected while silently blocking save. Once the
  // real sportsLevel list is available, clear any level id that isn't valid
  // for its sport so the field honestly shows as unselected.
  useEffect(() => {
    if (!sportsLevel?.length) return;
    setSelectedSports(prev =>
      prev.map(s => {
        const validIds = new Set(
          sportsLevel.filter((l: any) => l.sportId == s.sportId).map((l: any) => l.id),
        );
        const fromValid = s.levelFrom == null || validIds.has(s.levelFrom);
        const toValid = s.levelTo == null || validIds.has(s.levelTo);
        if (fromValid && toValid) return s;
        return {
          ...s,
          levelFrom: fromValid ? s.levelFrom : null,
          levelTo: toValid ? s.levelTo : null,
        };
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sportsLevel]);

  /* ------------------------------ sports ------------------------------- */
  const getLevelOptions = (sportId: number) =>
    (sportsLevel ?? [])
      .filter((s: any) => s.sportId == sportId)
      .map((s: any) => ({
        id: s.id as number,
        label: s.name as string,
        value: String(s.id),
        sportId: s.sportId as number,
      }))
      .sort((a: any, b: any) =>
        a.label.localeCompare(b.label, undefined, { numeric: true }),
      );

  const toggleSport = (sportId: number) => {
    setSelectedSports(prev => {
      const idx = prev.findIndex(s => s.sportId === sportId);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [
        ...prev,
        {
          sportId,
          levelFrom: null,
          levelTo: null,
          priceTiers: [
            { id: makeTierId(), playerCountFrom: '', playerCountTo: '', price: 0 },
          ],
        },
      ];
    });
  };

  const isSportSelected = (sportId: number) =>
    selectedSports.some(s => s.sportId === sportId);

  const updateSportLevels = (
    sportId: number,
    levelFrom: number | null,
    levelTo: number | null,
  ) => {
    setSelectedSports(prev =>
      prev.map(s => (s.sportId === sportId ? { ...s, levelFrom, levelTo } : s)),
    );
  };

  const updateSportPriceTier = (
    sportId: number,
    tierIndex: number,
    field: keyof PriceTier,
    value: number | '',
  ) => {
    setSelectedSports(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const tiers = [...s.priceTiers];
        tiers[tierIndex] = { ...tiers[tierIndex], [field]: value };
        return { ...s, priceTiers: tiers };
      }),
    );
  };

  const patchSportPriceTier = (
    sportId: number,
    tierIndex: number,
    patch: Partial<PriceTier>,
  ) => {
    setSelectedSports(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const tiers = [...s.priceTiers];
        tiers[tierIndex] = { ...tiers[tierIndex], ...patch };
        return { ...s, priceTiers: tiers };
      }),
    );
  };

  const addPriceTier = (sportId: number) => {
    setSelectedSports(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const last = s.priceTiers[s.priceTiers.length - 1];
        const lastTo =
          last && typeof last.playerCountTo === 'number'
            ? last.playerCountTo
            : 0;
        const nextFrom = lastTo + 1;
        return {
          ...s,
          priceTiers: [
            ...s.priceTiers,
            {
              id: makeTierId(),
              playerCountFrom: nextFrom,
              playerCountTo: nextFrom,
              price: last?.price ?? 0,
            },
          ],
        };
      }),
    );
  };

  const removePriceTier = (sportId: number, tierIndex: number) => {
    setSelectedSports(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const tiers = s.priceTiers.filter((_, i) => i !== tierIndex);
        return {
          ...s,
          priceTiers: tiers.length
            ? tiers
            : [{ id: makeTierId(), playerCountFrom: 1, playerCountTo: 1, price: 0 }],
        };
      }),
    );
  };

  /* ------------------------------ save ------------------------------- */
  const errorToast = (msg: string) =>
    Toast.show({ type: 'error', text1: t('error'), text2: msg });

  const saveHandler = async () => {
    setIsSaving(true);
    try {
      const validationError = validateSportsPricing(selectedSports, getLevelOptions);
      if (validationError) {
        errorToast(t(validationError));
        return;
      }

      const sportsPayload = toCoachSportsPayload(selectedSports);

      const coachRes = await upsertFacilityCoachAction({
        _id: existingCoachId,
        facilityId: clubInfo?.id != null ? Number(clubInfo.id) : undefined,
        userId: userInfo?.userId!,
        aboutme: aboutme?.trim() || undefined,
        sports: sportsPayload,
        status: existingStatus,
      });
      if (!coachRes || coachRes.error) {
        errorToast(coachRes?.error || t('something_went_wrong'));
        return;
      }

      Toast.show({
        type: 'success',
        text1: t('success'),
        text2: t('updated_successfully'),
      });
      navigation.goBack();
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingData) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader icon="back" title={t('teaching_sports_pricing')} />
        <View
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar
        hidden={false}
        barStyle={'dark-content'}
        backgroundColor={'#FFF'}
        translucent={false}
      />
      <LoadingOverlay visible={isSaving} />

      <MyHeader icon="back" title={t('teaching_sports_pricing')} />

      <ScrollLayout>
        <View
          style={{
            paddingHorizontal: normalize(16),
            marginBottom: normalize(20),
          }}>
          {/* About me */}
          <View style={{ marginTop: normalize(8) }}>
            <Text style={styles.title}>{t('about_me')}:</Text>
            <Input
              value={aboutme}
              multiline
              placeholder={t('about_me_placeholder')}
              onChangeText={setAboutme}
              containerStyle={{ marginTop: normalize(11) }}
            />
          </View>

          {/* Sports & pricing */}
          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.title}>{t('what_sports_you_teach')}</Text>

            <View style={styles.sportsList}>
              {(sports ?? []).map((item: any) => {
                const sportEntry = selectedSports.find(s => s.sportId === item.id);
                if (!sportEntry) return null;

                const levelOptions = getLevelOptions(sportEntry.sportId);
                const fromIdx = levelOptions.findIndex(
                  (o: any) => o.id == sportEntry.levelFrom,
                );
                const toOptions =
                  fromIdx === -1
                    ? levelOptions
                    : levelOptions.filter((_: any, i: number) => i >= fromIdx);

                return (
                  <View key={item.id} style={styles.sportBlock}>
                    <Pressable
                      onPress={() => toggleSport(item.id)}
                      style={[
                        styles.sportsItemCon,
                        {
                          flexDirection: langStyle.flexDirection,
                          alignSelf: 'flex-start',
                          backgroundColor: item.chipActiveColor ?? myColors.primary,
                          borderWidth: 1,
                          borderColor: item.chipActiveBorderColor ?? item.chipActiveColor ?? myColors.primary,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.sportsItemTxt,
                          { color: item.chipActiveTextColor ?? myColors.white },
                        ]}>
                        {item.name}
                      </Text>
                      <View style={styles.iconCon}>
                        <MinusSvg color={item.chipActiveTextColor ?? 'white'} />
                      </View>
                    </Pressable>

                    <DropdownComponent
                      disabled={false}
                      data={levelOptions}
                      label={t('from_skill_level')}
                      placeHolder={t('from_skill_level')}
                      initialValue={
                        sportEntry.levelFrom != null
                          ? String(sportEntry.levelFrom)
                          : undefined
                      }
                      onValueChange={e => {
                        const newFromIdx = levelOptions.findIndex(
                          (o: any) => o.id == e.id,
                        );
                        const toIdx = levelOptions.findIndex(
                          (o: any) => o.id == sportEntry.levelTo,
                        );
                        const keepTo =
                          toIdx !== -1 && toIdx >= newFromIdx
                            ? sportEntry.levelTo
                            : e.id!;
                        updateSportLevels(sportEntry.sportId, e.id!, keepTo);
                      }}
                      containerStyle={{ padding: 0, marginTop: normalize(11) }}
                    />
                    <DropdownComponent
                      disabled={false}
                      data={toOptions}
                      label={t('to_skill_level')}
                      placeHolder={t('to_skill_level')}
                      initialValue={
                        sportEntry.levelTo != null
                          ? String(sportEntry.levelTo)
                          : undefined
                      }
                      onValueChange={e =>
                        updateSportLevels(
                          sportEntry.sportId,
                          sportEntry.levelFrom,
                          e.id!,
                        )
                      }
                      containerStyle={{ padding: 0, marginTop: normalize(11) }}
                    />

                    {sportEntry.priceTiers.map((tier, tierIndex) => (
                      <View key={tier.id} style={styles.tierBlock}>
                        <View style={styles.tierRow}>
                          <TierNumberInput
                            value={tier.price}
                            placeholder={t('price_per_hour')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n =>
                              updateSportPriceTier(
                                sportEntry.sportId,
                                tierIndex,
                                'price',
                                typeof n === 'number' ? n : 0,
                              )
                            }
                          />
                          <Pressable
                            disabled={sportEntry.priceTiers.length <= 1}
                            onPress={() =>
                              removePriceTier(sportEntry.sportId, tierIndex)
                            }
                            style={[
                              styles.tierBtn,
                              {
                                opacity:
                                  sportEntry.priceTiers.length <= 1 ? 0.4 : 1,
                                backgroundColor: myColors.error95,
                              },
                            ]}>
                            <TrashSvg color={myColors.error} />
                          </Pressable>
                        </View>

                        <View style={styles.tierRow}>
                          <TierNumberInput
                            integer
                            value={tier.playerCountFrom}
                            placeholder={t('from')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n =>
                              patchSportPriceTier(
                                sportEntry.sportId,
                                tierIndex,
                                {
                                  playerCountFrom: n,
                                  playerCountTo:
                                    n === '' ? '' : (n as number) + 1,
                                },
                              )
                            }
                          />
                          <TierNumberInput
                            integer
                            value={tier.playerCountTo}
                            placeholder={t('to')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n =>
                              updateSportPriceTier(
                                sportEntry.sportId,
                                tierIndex,
                                'playerCountTo',
                                n,
                              )
                            }
                          />
                          <Text style={styles.playersSuffix}>
                            {t('players')}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <Pressable
                      onPress={() => addPriceTier(sportEntry.sportId)}
                      style={{ marginTop: normalize(8) }}>
                      <Text style={styles.addLink}>
                        + {t('add_price_tier')}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.sportsCon,
                { flexDirection: langStyle.flexDirection },
              ]}>
              {(sports ?? [])
                .filter((item: any) => !isSportSelected(item.id))
                .map((item: any) => (
                  <Pressable
                    key={item.id}
                    onPress={() => toggleSport(item.id)}
                    style={[
                      styles.sportsItemCon,
                      {
                        flexDirection: langStyle.flexDirection,
                        backgroundColor: item.chipColor ?? myColors.neutral95,
                        borderWidth: 1,
                        borderColor: item.chipBorderColor ?? myColors.neutral90,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.sportsItemTxt,
                        { color: item.chipTextColor ?? myColors.neutral40 },
                      ]}>
                      {item.name}
                    </Text>
                    <View style={styles.iconCon}>
                      <Plus color={item.chipTextColor ?? myColors.neutral40} />
                    </View>
                  </Pressable>
                ))}
            </View>
          </View>
        </View>
      </ScrollLayout>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, normalize(10)) },
        ]}>
        <Button
          title={t('save')}
          onPress={saveHandler}
          isLoading={isSaving}
          disabled={isSaving}
          style={{ marginVertical: 0 }}
        />
      </View>
    </SafeAreaView>
  );
};

export default CoachSportsPricing;

const styles = StyleSheet.create({
  title: {
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
    fontWeight: '700',
    fontFamily: font[700],
  },
  sportsList: {
    gap: normalize(24),
    marginTop: normalize(12),
  },
  sportBlock: {
    gap: normalize(0),
  },
  sportsCon: {
    flexWrap: 'wrap',
    gap: normalize(12),
    marginTop: normalize(16),
  },
  sportsItemCon: {
    gap: normalize(8),
    alignItems: 'center',
    borderRadius: normalize(4),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(12),
  },
  sportsItemTxt: {
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  iconCon: {
    width: normalize(20),
    alignItems: 'center',
    height: normalize(20),
    justifyContent: 'center',
  },
  tierBlock: {
    gap: normalize(8),
    marginTop: normalize(12),
    paddingTop: normalize(12),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
  },
  tierRow: {
    gap: normalize(8),
    alignItems: 'center',
    flexDirection: 'row',
  },
  tierBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  playersSuffix: {
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  addLink: {
    color: myColors.primary,
    fontSize: normalize(14),
    fontWeight: '500',
  },
  footer: {
    paddingTop: normalize(10),
    paddingHorizontal: normalize(16),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
});
