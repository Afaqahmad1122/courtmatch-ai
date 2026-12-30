import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
  ActivityIndicator,
} from 'react-native';
import {TextInput} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import FastImage from '@d11/react-native-fast-image';
import ImagePicker from 'react-native-image-crop-picker';
import {normalize} from '../../../utils/responsive';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import DropdownComponent, {
  DropdownItem,
} from '../../../components/DropdownComponent';
import DateField from '../../../components/DateField';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import {SearchSvg, CloseSvg, GallerySvg, ProgramCalendarSvg} from '../../../assets/icons';
import {useAppSelector} from '../../../redux/hooks';
import {getFacilityMembersSearchAction} from '../../../services/V1/actions';
import {COST_RE, EVENT_TYPES} from './tournamentConstants';
import {isReservationOnlySport} from '../../../utils/sportRestrictions';
import Toast from 'react-native-toast-message';
import EventVisibilitySection, {
  EventVisibilityValue,
} from '../../../components/EventVisibilitySection';
import {useFacilityMembershipTypes} from '../../../hooks/useFacilityMembershipTypes';
import {WEB_APP_URL} from '../../../services/V1/axios';
import {
  DEFAULT_EVENT_VISIBILITY,
  requestEventAccessLink,
} from '../../../utils/eventVisibility';
import TournamentRecurrenceSection from './TournamentRecurrenceSection';
import NeedsReviewBanner from '../../../components/NeedsReviewBanner';
import {mapInstructorSearchResults} from '../../../utils/instructorRole';
import {TournamentRecurrenceValue} from '../../../utils/tournamentRecurrence';

export interface TournamentInfoState {
  name: string;
  sport?: string;
  type?: string;
  levelFrom?: string;
  levelTo?: string;
  cost: string;
  rules: string;
  maxSet: string;
  startDate: string;
  endDate: string;
  instructorIds?: number[];
  finalSetTiebreaker?: boolean;
  tiebreakerType?: string;
  nonPointTiebreaker?: boolean;
  imageUri?: string;
  imageFile?: any;
  visibility?: EventVisibilityValue;
  enrollmentLinkToken?: string | null;
  recurrence?: TournamentRecurrenceValue;
}

interface Props {
  state: TournamentInfoState;
  setState: React.Dispatch<React.SetStateAction<TournamentInfoState>>;
  errors: Record<string, boolean>;
  clearError: (k: string) => void;
  tournamentType?: string;
  event?: any;
  eventId?: number;
  isPublished?: boolean;
  showRecurrence?: boolean;
}

const TournamentInfoFields: React.FC<Props> = ({
  state,
  setState,
  errors,
  clearError,
  tournamentType = '',
  event,
  eventId,
  isPublished = true,
  showRecurrence = false,
}) => {
  const {t} = useTranslation();
  const {clubInfo, sports, sportsLevel} = useAppSelector(s => s.clubReducer);
  const {membershipTypes, isLoading: isLoadingMembershipTypes} =
    useFacilityMembershipTypes(clubInfo?.id);
  const [isGeneratingLink, setIsGeneratingLink] = React.useState(false);

  const visibility = state.visibility ?? DEFAULT_EVENT_VISIBILITY;
  const enrollmentLinkUrl = state.enrollmentLinkToken && eventId
    ? `${WEB_APP_URL}/facility/tournament/?id=${eventId}&token=${state.enrollmentLinkToken}`
    : null;

  const handleGenerateLink = async () => {
    if (!eventId) return;
    setIsGeneratingLink(true);
    try {
      const token = await requestEventAccessLink(
        eventId,
        visibility.enrollmentLinkPassword,
      );
      if (token) setState(prev => ({...prev, enrollmentLinkToken: token}));
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text2:
          e?.response?.data?.message ||
          e?.message ||
          t('enrollment_link_generate_failed'),
      });
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const isCalcutta = tournamentType.includes('calcutta');
  const isRoundRobin = tournamentType.includes('round_robin');
  const isRotate = tournamentType === 'round_robin_rotate';
  const doublesOnly = isRotate || isCalcutta;

  const showFinalSetTiebreaker = state.maxSet !== '1' && !isCalcutta;
  const showTiebreakerType = isCalcutta;
  const showNonPointTiebreaker = state.maxSet === '1' && isCalcutta;

  const set = (patch: Partial<TournamentInfoState>) =>
    setState(prev => ({...prev, ...patch}));

  const recurrenceErrorRef = React.useRef({
    hasError: !!errors.recurrence,
    clearError,
  });
  recurrenceErrorRef.current = {hasError: !!errors.recurrence, clearError};
  const handleRecurrenceChange = React.useCallback(
    (recurrence: TournamentRecurrenceValue) => {
      setState(prev => ({...prev, recurrence}));
      if (recurrenceErrorRef.current.hasError) {
        recurrenceErrorRef.current.clearError('recurrence');
      }
    },
    [setState],
  );

  /* ----------------------------- options ----------------------------- */

  const sportOptions: DropdownItem<string>[] =
    sports
      ?.filter((x: any) => clubInfo?.sports?.some((y: any) => y.sportId == x.id))
      ?.filter((x: any) => !isReservationOnlySport(x.id))
      ?.map((x: any) => ({value: x.id.toString(), label: x.name})) ?? [];
  const levelOptions: DropdownItem<string>[] =
    sportsLevel
      ?.filter((x: any) => x.sportId == parseInt(state.sport || '0', 10))
      ?.map((x: any) => ({value: x.id.toString(), label: x.name}))
      ?.sort((a: DropdownItem<string>, b: DropdownItem<string>) =>
        a.label.localeCompare(b.label, undefined, {numeric: true, sensitivity: 'base'}),
      ) ?? [];
  const typeOptions: DropdownItem<string>[] = EVENT_TYPES.filter(
    x => !doublesOnly || x.size === 2,
  ).map(x => ({value: x.id.toString(), label: x.name}));

  const matchFormatOptions: DropdownItem<string>[] = isRoundRobin
    ? [
        {value: '1', label: 'Total Games 1-Set Rules'},
        {value: '3', label: 'USTA 3-Set Rules'},
      ]
    : isCalcutta
    ? [
        {value: '1', label: 'Best of 1 Set'},
        {value: '3', label: 'Best of 3 Sets'},
        {value: '5', label: 'Best of 5 Sets'},
      ]
    : [{value: '3', label: 'USTA 3-Set Rules'}];

  const tiebreakerOptions: DropdownItem<string>[] = [
    {value: '10', label: '10-point tiebreaker'},
    {value: '7', label: '7-point tiebreaker'},
    {value: 'none', label: 'No tiebreaker'},
  ];

  /* ----------------------------- instructors ----------------------------- */

  const userInfo: any[] = event?.config?.userInfo ?? [];
  const [selectedInstructors, setSelectedInstructors] = React.useState<any[]>(
    [],
  );
  const [search, setSearch] = React.useState('');
  const [results, setResults] = React.useState<any[]>([]);
  const [searching, setSearching] = React.useState(false);

  // seed from existing event instructors (edit mode)
  React.useEffect(() => {
    if (event?.instructors?.length) {
      const seeded = event.instructors.map((i: any) => ({
        id: i.instructorId ?? i.id,
        firstName:
          i.firstName ??
          userInfo.find((u: any) => u.id === (i.instructorId ?? i.id))
            ?.firstName,
        profileImage:
          i.profileImage ??
          userInfo.find((u: any) => u.id === (i.instructorId ?? i.id))
            ?.profileImage,
      }));
      setSelectedInstructors(seeded);
      set({instructorIds: seeded.map((s: any) => s.id)});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id]);

  React.useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const res: any = await getFacilityMembersSearchAction({
          clubId: clubInfo?.id || 0,
          query: search.trim(),
          signal: controller.signal,
        });
        const mapped = mapInstructorSearchResults(res);
        setResults(mapped);
      } catch (e) {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const addInstructor = (ins: any) => {
    if (selectedInstructors.some(s => s.id === ins.id)) return;
    const next = [...selectedInstructors, ins];
    setSelectedInstructors(next);
    set({instructorIds: next.map(s => s.id)});
    setSearch('');
    setResults([]);
  };

  const removeInstructor = (id: number) => {
    const next = selectedInstructors.filter(s => s.id !== id);
    setSelectedInstructors(next);
    set({instructorIds: next.map(s => s.id)});
  };

  /* ----------------------------- image ----------------------------- */

  const pickImage = () => {
    ImagePicker.openPicker({
      width: 1200,
      height: 800,
      cropping: true,
      freeStyleCropEnabled: true,
    })
      .then((image: any) => {
        set({
          imageUri: image.path,
          imageFile: {
            uri: image.path,
            type: image.mime || 'image/jpeg',
            name: image.filename || 'tournament.jpg',
          },
        });
      })
      .catch(() => {});
  };

  return (
    <View>
      {showRecurrence && <NeedsReviewBanner needsReview={event?.needsReview} />}
      {/* Sport */}
      <View style={styles.section}>
        <DropdownComponent
          label={t('sport') || 'Sport'}
          data={sportOptions}
          value={
            state.sport
              ? sportOptions.find(x => x.value === state.sport)
              : undefined
          }
          onValueChange={item => {
            set({sport: item.value, levelFrom: undefined, levelTo: undefined});
            clearError('sport');
          }}
          disabled={false}
          placeHolder={t('select_sport') || 'Select a sport'}
        />
        {errors.sport && (
          <Text style={styles.errorText}>
            {t('sport_required') || 'Required'}
          </Text>
        )}
      </View>

      {/* Type */}
      <View style={styles.section}>
        <DropdownComponent
          label={t('type') || 'Type'}
          data={typeOptions}
          value={
            state.type
              ? typeOptions.find(x => x.value === state.type)
              : undefined
          }
          onValueChange={item => {
            set({type: item.value});
            clearError('type');
          }}
          disabled={false}
          placeHolder={t('select_type') || 'Select a type'}
        />
        {errors.type && (
          <Text style={styles.errorText}>
            {t('type_required') || 'Required'}
          </Text>
        )}
      </View>

      {/* Name */}
      <View style={styles.section}>
        <Text style={styles.label}>{t('tournament_name') || 'Tournament name'}</Text>
        <TextInput
          value={state.name}
          onChangeText={v => {
            set({name: v});
            clearError('name');
          }}
          placeholder={t('tournament_name') || 'Tournament name'}
          placeholderTextColor={myColors.neutral60}
          style={[styles.input, errors.name && styles.inputError]}
        />
      </View>

      {/* Start date */}
      <View style={styles.section}>
        <DateField
          label={t('start_date') || 'Start Date'}
          value={state.startDate}
          placeholder={t('start_date') || 'Start date'}
          icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} />}
          onChange={d => {
            const patch: Partial<TournamentInfoState> = {startDate: d};
            if (state.endDate && state.endDate < d) patch.endDate = '';
            set(patch);
          }}
        />
      </View>

      {/* End date */}
      <View style={styles.section}>
        <DateField
          label={`${t('end_date') || 'End Date'} (${t('optional') || 'optional'})`}
          value={state.endDate}
          placeholder={t('end_date') || 'End date'}
          minDate={state.startDate}
          icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} />}
          onChange={d => set({endDate: d})}
        />
      </View>

      {showRecurrence && (
        <TournamentRecurrenceSection
          value={state.recurrence}
          onChange={handleRecurrenceChange}
          startDate={state.startDate}
          endDate={state.endDate}
          error={errors.recurrence}
        />
      )}

      {/* From level */}
      {state.sport ? (
        <View style={styles.section}>
          <DropdownComponent
            label={t('level_from') || 'From Level'}
            data={levelOptions}
            value={
              state.levelFrom
                ? levelOptions.find(x => x.value === state.levelFrom)
                : undefined
            }
            onValueChange={item => {
              const next: Partial<TournamentInfoState> = {
                levelFrom: item.value,
              };
              if (
                state.levelTo &&
                parseInt(item.value, 10) > parseInt(state.levelTo, 10)
              )
                next.levelTo = undefined;
              set(next);
              clearError('levelFrom');
            }}
            disabled={false}
            placeHolder={t('select_level_from') || 'From'}
          />
          {errors.levelFrom && (
            <Text style={styles.errorText}>
              {t('level_from_required') || 'Required'}
            </Text>
          )}
        </View>
      ) : null}

      {/* To level */}
      {state.sport ? (
        <View style={styles.section}>
          <DropdownComponent
            label={t('level_to') || 'To Level'}
            data={levelOptions.filter(
              x => parseInt(x.value, 10) >= parseInt(state.levelFrom || '0', 10),
            )}
            value={
              state.levelTo
                ? levelOptions.find(x => x.value === state.levelTo)
                : undefined
            }
            onValueChange={item => {
              set({levelTo: item.value});
              clearError('levelTo');
            }}
            disabled={!state.levelFrom}
            placeHolder={t('select_level_to') || 'To'}
          />
          {errors.levelTo && (
            <Text style={styles.errorText}>
              {t('level_to_required') || 'Required'}
            </Text>
          )}
        </View>
      ) : null}

      {/* Entry fee */}
      <View style={styles.section}>
        <Text style={styles.label}>{t('entry_fee') || 'Entry Fee'}</Text>
        <View
          style={[styles.input, styles.feeWrap, errors.cost && styles.inputError]}>
          <Text style={styles.feePrefix}>$</Text>
          <TextInput
            value={state.cost}
            onChangeText={v => {
              if (v === '' || COST_RE.test(v)) {
                set({cost: v});
                clearError('cost');
              }
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={myColors.neutral60}
            style={styles.feeInput}
          />
        </View>
      </View>

      {/* Instructors */}
      <View style={styles.section}>
        <Text style={styles.label}>{t('instructors') || 'Instructors'}</Text>
        <View style={[styles.input, styles.searchWrap]}>
          <SearchSvg width={normalize(16)} height={normalize(16)} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('search_add_instructors') || 'Search and add instructors'}
            placeholderTextColor={myColors.neutral60}
            style={styles.searchInput}
          />
          {searching ? (
            <ActivityIndicator size="small" color={myColors.primary} />
          ) : null}
        </View>

        {results.length > 0 && (
          <View style={styles.dropdown}>
            {results
              .filter(r => !selectedInstructors.some(s => s.id === r.id))
              .map(r => (
                <Pressable
                  key={r.id}
                  style={styles.dropdownRow}
                  onPress={() => addInstructor(r)}>
                  {r.profileImage ? (
                    <FastImage
                      source={{uri: r.profileImage}}
                      style={styles.avatar}
                    />
                  ) : (
                    <ProfilePlaceholder
                      width={normalize(28)}
                      height={normalize(28)}
                    />
                  )}
                  <View style={{flex: 1}}>
                    <Text style={styles.dropdownName}>{r.firstName}</Text>
                    {r.email ? (
                      <Text style={styles.dropdownEmail}>{r.email}</Text>
                    ) : null}
                  </View>
                </Pressable>
              ))}
          </View>
        )}

        {selectedInstructors.length > 0 && (
          <View style={styles.chips}>
            {selectedInstructors.map(ins => (
              <View key={ins.id} style={styles.chip}>
                {ins.profileImage ? (
                  <FastImage
                    source={{uri: ins.profileImage}}
                    style={styles.chipAvatar}
                  />
                ) : (
                  <ProfilePlaceholder
                    width={normalize(22)}
                    height={normalize(22)}
                  />
                )}
                <Text style={styles.chipTxt}>{ins.firstName}</Text>
                <Pressable
                  onPress={() => removeInstructor(ins.id)}
                  hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                  <CloseSvg width={normalize(14)} height={normalize(14)} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Rules */}
      <View style={styles.section}>
        <Text style={styles.label}>{t('rules') || 'Tournament rules'}</Text>
        <TextInput
          value={state.rules}
          onChangeText={v => set({rules: v})}
          placeholder={
            t('rules_placeholder') || 'Enter tournament rules and guidelines...'
          }
          placeholderTextColor={myColors.neutral60}
          multiline
          style={[styles.input, {height: normalize(96), textAlignVertical: 'top'}]}
        />
      </View>

      {/* Image */}
      <View style={styles.section}>
        <Text style={styles.label}>{t('image') || 'Image'}</Text>
        <Pressable style={styles.imageBox} onPress={pickImage}>
          {state.imageUri ? (
            <FastImage
              source={{uri: state.imageUri}}
              style={styles.imagePreview}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <GallerySvg width={normalize(40)} height={normalize(40)} />
              <Text style={styles.uploadTxt}>
                {t('upload_image') || 'Upload Image'}
              </Text>
            </View>
          )}
        </Pressable>
        {state.imageUri ? (
          <Pressable
            onPress={() => set({imageUri: undefined, imageFile: undefined})}>
            <Text style={styles.removeImg}>
              {t('remove_image') || 'Remove Image'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Scoring configuration */}
      <Text style={styles.sectionTitle}>
        {t('scoring_configuration') || 'Scoring Configuration'}
      </Text>

      <View style={styles.section}>
        <DropdownComponent
          label={t('match_format') || 'Match Format'}
          data={matchFormatOptions}
          value={matchFormatOptions.find(x => x.value === state.maxSet)}
          onValueChange={item => set({maxSet: item.value})}
          disabled={false}
          placeHolder={t('match_format') || 'Match Format'}
        />
      </View>

      {showFinalSetTiebreaker && (
        <View style={styles.toggleRow}>
          <View style={{flex: 1, paddingRight: normalize(12)}}>
            <Text style={styles.toggleTitle}>
              {t('final_set_tiebreaker') || 'Final set tiebreaker'}
            </Text>
            <Text style={styles.toggleHint}>
              {t('final_set_tiebreaker_hint') ||
                'Play the deciding set as a 10-point match tiebreak.'}
            </Text>
          </View>
          <Switch
            value={!!state.finalSetTiebreaker}
            onValueChange={v => set({finalSetTiebreaker: v})}
            trackColor={{true: myColors.primary, false: myColors.neutral90}}
          />
        </View>
      )}

      {showTiebreakerType && (
        <View style={styles.section}>
          <DropdownComponent
            label={t('tiebreaker_type') || 'Tiebreaker Type'}
            data={tiebreakerOptions}
            value={tiebreakerOptions.find(
              x => x.value === (state.tiebreakerType || '10'),
            )}
            onValueChange={item => set({tiebreakerType: item.value})}
            disabled={false}
            placeHolder={t('tiebreaker_type') || 'Tiebreaker Type'}
          />
        </View>
      )}

      {showNonPointTiebreaker && (
        <View style={styles.toggleRow}>
          <View style={{flex: 1, paddingRight: normalize(12)}}>
            <Text style={styles.toggleTitle}>
              {t('non_point_tiebreaker') || 'Non-point tiebreaker'}
            </Text>
          </View>
          <Switch
            value={!!state.nonPointTiebreaker}
            onValueChange={v => set({nonPointTiebreaker: v})}
            trackColor={{true: myColors.primary, false: myColors.neutral90}}
          />
        </View>
      )}

      <EventVisibilitySection
        value={visibility}
        onChange={next => {
          set({visibility: next});
          if (errors.enrollmentLinkPassword) clearError('enrollmentLinkPassword');
        }}
        membershipTypes={membershipTypes}
        membershipTypesLoading={isLoadingMembershipTypes}
        canGenerateLink={!!eventId}
        isPublished={isPublished}
        enrollmentLinkUrl={enrollmentLinkUrl}
        isGeneratingLink={isGeneratingLink}
        onGenerateLink={handleGenerateLink}
        entityLabel="tournament"
        passwordError={
          errors.enrollmentLinkPassword
            ? t('enrollment_link_password_required')
            : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: {marginBottom: normalize(20)},
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral40,
    marginBottom: normalize(14),
  },
  label: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
    marginBottom: normalize(8),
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
  inputError: {borderColor: '#BE123C'},
  errorText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: '#BE123C',
    marginTop: normalize(4),
  },
  feeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 0,
  },
  feePrefix: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral60,
    marginRight: normalize(6),
  },
  feeInput: {
    flex: 1,
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    paddingVertical: 0,
  },
  searchInput: {
    flex: 1,
    paddingVertical: normalize(10),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  dropdown: {
    marginTop: normalize(6),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    overflow: 'hidden',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral95,
  },
  dropdownName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  dropdownEmail: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  avatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(10),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    backgroundColor: '#F5F5FF',
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(6),
    borderRadius: normalize(8),
  },
  chipAvatar: {
    width: normalize(22),
    height: normalize(22),
    borderRadius: normalize(11),
  },
  chipTxt: {
    fontFamily: font[500],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  imageBox: {
    height: normalize(144),
    borderRadius: normalize(8),
    backgroundColor: myColors.neutral95,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePreview: {width: '100%', height: '100%'},
  imagePlaceholder: {alignItems: 'center', justifyContent: 'center'},
  uploadTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
    marginTop: normalize(8),
  },
  removeImg: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: '#DC362E',
    marginTop: normalize(8),
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(20),
  },
  toggleTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  toggleHint: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
});

export default TournamentInfoFields;
