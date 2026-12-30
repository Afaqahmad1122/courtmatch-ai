import moment from 'moment';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import ImagePicker from 'react-native-image-crop-picker';

import Input from '../../../components/TextInput';
import Button from '../../../components/Button';
import MyHeader from '../../../components/MyHeader';
import DateField from '../../../components/DateField';
import ImageModal from '../../../components/ImageModal';
import { myColors } from '../../../constants/theme';
import { normalize } from '../../../utils/responsive';
import { ScreenProp } from '../../../navigation/types';
import { useAppSelector } from '../../../redux/hooks';
import ScrollLayout from '../../../components/ScrollLayout';
import DropdownComponent from '../../../components/DropdownComponent';
import LoadingOverlay from '../../../components/loading/LoadingOverlay';
import { genders } from '../../../constants/data';
import { ImageSvg, MinusSvg, ProgramCalendarSvg, TrashSvg } from '../../../assets/icons';
import Plus from '../../../assets/icons/svg/Plus';
import { useGlobalStyles, useLanguageStyles } from '../../../constants/golobalStyle';
import { ImageType } from '../../../services/V1/request';
import { Logger } from '../../../utils/functions';
import {
  createBulkSchedulingAction,
  createGuestMemberAction,
  getFacilityCoachAction,
  getUserProfileByIdAction,
  adminUpdateUserProfileAction,
  upsertFacilityCoachAction,
} from '../../../services/V1/actions';
import {
  DAY_NAMES,
  DayAvailability,
  makeTierId,
  PriceTier,
  SportActive,
  TierNumberInput,
  TimeSlot,
} from '../../profile/instructing/shared';

const EditInstructor = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const route = useRoute<any>();
  const initialStatus = route.params?.status ?? 1;
  const isCreateMode = route.params?.userId == null;
  const [userId, setUserId] = useState<number | undefined>(route.params?.userId);

  const { clubInfo, sports, sportsLevel } = useAppSelector(state => state.clubReducer);
  const timeFormat12 = (clubInfo as any)?.timeFormat === 12;

  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [imageModalVisible, setImageModalVisible] = useState(false);

  /* ------------------------------ profile info ------------------------------- */
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<any>({});
  const [birthDate, setBirthDate] = useState('');
  const [city, setCity] = useState('');
  const [line1, setLine1] = useState('');
  const [state, setState] = useState('');
  const [zipcode, setZipcode] = useState('');
  const [imageObject, setImageObject] = useState<ImageType>({});
  const [aboutme, setAboutme] = useState('');

  /* ------------------------------ coach: sports & pricing ------------------------------- */
  const [existingCoachId, setExistingCoachId] = useState<string | undefined>();
  const [selectedSports, setSelectedSports] = useState<SportActive[]>([]);

  /* ------------------------------ coach: availability ------------------------------- */
  const [availability, setAvailability] = useState<DayAvailability[]>(() =>
    DAY_NAMES.map(d => ({ ...d, timeSlots: [] })),
  );

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const loadData = async () => {
    if (!userId) {
      setIsLoadingData(false);
      return;
    }
    setIsLoadingData(true);
    try {
      const member = await getUserProfileByIdAction(userId);
      if (member) {
        setFirstName(member.firstName ?? '');
        setLastName(member.lastName ?? '');
        setEmail(member.email ?? '');
        setGender({
          code: member.gender?.code,
          value: member.gender?.description,
          label: member.gender?.description,
        });
        setBirthDate(
          member.birthDate ? moment(member.birthDate.split('T')[0]).format('YYYY-MM-DD') : '',
        );
        setCity(member.address?.city ?? '');
        setLine1(member.address?.otherDetails ?? member.address?.line1 ?? '');
        setState(member.address?.stateProvinceCode ?? '');
        setZipcode(member.address?.zipCodePostalCode ?? '');
        if (member.profileImage) setImageObject({ path: member.profileImage });
      }

      const coach = await getFacilityCoachAction(userId);
      if (coach) {
        if (coach._id != null) setExistingCoachId(String(coach._id));
        if (coach.aboutme) setAboutme(coach.aboutme);
        else if (coach.bio) setAboutme(coach.bio);

        if (Array.isArray(coach.sports)) {
          const normalized: SportActive[] = coach.sports.map((s: any) => {
            if (s.levelFrom != null && s.priceTiers?.length) {
              return {
                sportId: s.sportId,
                levelFrom: s.levelFrom,
                levelTo: s.levelTo,
                priceTiers: s.priceTiers.map((tt: any) => ({
                  id: makeTierId(),
                  playerCountFrom: tt.playerCountFrom ?? '',
                  playerCountTo: tt.playerCountTo ?? '',
                  price: tt.price,
                })),
              };
            }
            const levelId = s.levelId;
            const defaultPrice = coach.hourlyRate ?? 0;
            return {
              sportId: s.sportId,
              levelFrom: levelId,
              levelTo: levelId,
              priceTiers: [
                { id: makeTierId(), playerCountFrom: 1, playerCountTo: 1, price: defaultPrice },
              ],
            };
          });
          setSelectedSports(normalized);
        }

        if (Array.isArray(coach.availability)) {
          const next = DAY_NAMES.map((d, dayIndex) => {
            const entry = coach.availability.find((a: any) => a.dayOfWeek === dayIndex);
            const recurringSlots = (entry?.timeSlots ?? []).filter(
              (s: any) => !s.isSpecificDate,
            );
            if (!recurringSlots.length) return { ...d, timeSlots: [], isAvailable: false };
            const timeSlots: TimeSlot[] = recurringSlots.map((s: any, idx: number) => ({
              id: `slot-${dayIndex}-${idx}-${s.startTime}-${s.endTime}`,
              from: (s.startTime || '').slice(0, 5),
              to: (s.endTime || '').slice(0, 5),
            }));
            return { ...d, timeSlots, isAvailable: true };
          });
          setAvailability(next);
        }
      }
    } finally {
      setIsLoadingData(false);
    }
  };

  // Older/legacy coach records can carry a levelFrom/levelTo id that doesn't
  // actually belong to that sport's level list. Clear invalid ones once the
  // real sportsLevel list is available, matching CoachSportsPricing.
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

  /* ------------------------------ image ------------------------------- */
  const cameraHandler = async () => {
    ImagePicker.openCamera({
      width: 256,
      height: 256,
      cropping: true,
      includeExif: true,
      mediaType: 'photo',
      freeStyleCropEnabled: true,
    })
      .then(image => setImageObject(image))
      .catch(() => {})
      .finally(() => setImageModalVisible(false));
  };

  const galleryHandler = () => {
    ImagePicker.openPicker({
      width: 256,
      height: 256,
      cropping: true,
      includeExif: true,
      freeStyleCropEnabled: true,
    })
      .then(image => setImageObject(image))
      .catch(() => {})
      .finally(() => setImageModalVisible(false));
  };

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
      .sort((a: any, b: any) => a.label.localeCompare(b.label, undefined, { numeric: true }));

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

  const isSportSelected = (sportId: number) => selectedSports.some(s => s.sportId === sportId);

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
        const lastTo = last && typeof last.playerCountTo === 'number' ? last.playerCountTo : 0;
        const nextFrom = lastTo + 1;
        return {
          ...s,
          priceTiers: [
            ...s.priceTiers,
            { id: makeTierId(), playerCountFrom: nextFrom, playerCountTo: nextFrom, price: last?.price ?? 0 },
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

  /* ------------------------------ availability ------------------------------- */
  const getClubHoursForDay = (dayName: string): { from: string; to: string } | null => {
    const wh = (clubInfo as any)?.workHours;
    if (!wh) return null;
    const lc = dayName.toLowerCase();
    const fromRaw = wh[`${lc}From`];
    const toRaw = wh[`${lc}To`];
    if (!fromRaw || !toRaw) return null;
    const from = moment(fromRaw, 'HH:mm:ss').format('HH:mm');
    const to = moment(toRaw, 'HH:mm:ss').format('HH:mm');
    if (from >= to) return null;
    return { from, to };
  };

  const availabilityHours = Array.from({ length: 48 }, (_, i) => {
    const hour24 = Math.floor(i / 2);
    const hour12 = hour24 % 12 || 12;
    const minutes = (i % 2) * 30;
    const ampm = hour24 < 12 ? 'AM' : 'PM';
    const value = `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const label = timeFormat12
      ? `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`
      : value;
    return { label, value };
  });

  const getFilteredHours = (dayIndex: number, slotIndex: number, field: 'from' | 'to') => {
    const currentDay = availability[dayIndex];
    const currentSlot = currentDay?.timeSlots?.[slotIndex];
    if (!currentSlot) return availabilityHours;
    const clubHours = getClubHoursForDay(currentDay?.day ?? '');
    const clubFrom = clubHours?.from ?? '00:00';
    const clubTo = clubHours?.to ?? '23:30';
    let list;
    if (field === 'from') {
      const previousSlot = slotIndex > 0 ? currentDay.timeSlots[slotIndex - 1] : null;
      const nextSlot =
        slotIndex < currentDay.timeSlots.length - 1 ? currentDay.timeSlots[slotIndex + 1] : null;
      const minStartTime = previousSlot && previousSlot.to > clubFrom ? previousSlot.to : clubFrom;
      const maxStartTime = nextSlot && nextSlot.from < clubTo ? nextSlot.from : clubTo;
      list = availabilityHours.filter(h => h.value >= minStartTime && h.value < maxStartTime);
    } else {
      const nextSlot =
        slotIndex < currentDay.timeSlots.length - 1 ? currentDay.timeSlots[slotIndex + 1] : null;
      const minEndTime = currentSlot.from > clubFrom ? currentSlot.from : clubFrom;
      const maxEndTime = nextSlot && nextSlot.from < clubTo ? nextSlot.from : clubTo;
      if (minEndTime >= maxEndTime) {
        list = availabilityHours.filter(h => h.value >= currentSlot.from && h.value <= clubTo);
      } else {
        list = availabilityHours.filter(h => h.value > minEndTime && h.value <= maxEndTime);
      }
    }
    const cur = field === 'from' ? currentSlot.from : currentSlot.to;
    if (cur && !list.some(h => h.value === cur)) {
      const found = availabilityHours.find(h => h.value === cur);
      if (found) list = [...list, found].sort((a, b) => a.value.localeCompare(b.value));
    }
    return list;
  };

  const addAvailabilitySlot = (dayIndex: number) => {
    const dayName = availability[dayIndex]?.day ?? '';
    const last = availability[dayIndex]?.timeSlots?.slice(-1)[0];
    const clubHours = getClubHoursForDay(dayName);
    const clubFrom = clubHours?.from ?? '08:00';
    const clubTo = clubHours?.to ?? '23:30';

    let from = clubFrom;
    if (last && last.to > clubFrom) from = last.to;
    if (from >= clubTo) return;

    const [h, m] = from.split(':').map(Number);
    const end = new Date(2000, 0, 1, h, m + 120);
    let to = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
    if (to > clubTo) to = clubTo;

    const newSlot: TimeSlot = { id: `av-${Date.now()}-${dayIndex}`, from: from.slice(0, 5), to: to.slice(0, 5) };
    setAvailability(prev =>
      prev.map((d, i) =>
        i === dayIndex ? { ...d, timeSlots: [...d.timeSlots, newSlot], isAvailable: true } : d,
      ),
    );
  };

  const removeAvailabilitySlot = (dayIndex: number, slotId: string) => {
    setAvailability(prev =>
      prev.map((d, i) => {
        if (i !== dayIndex) return d;
        const next = d.timeSlots.filter(s => s.id !== slotId);
        return { ...d, timeSlots: next, isAvailable: next.length > 0 };
      }),
    );
  };

  const updateAvailabilitySlot = (
    dayIndex: number,
    slotId: string,
    field: 'from' | 'to',
    value: string,
  ) => {
    const v = value.slice(0, 5);
    setAvailability(prev =>
      prev.map((d, i) => {
        if (i !== dayIndex) return d;
        const updatedTimeSlots = d.timeSlots.map((slot, slotIndex) => {
          if (slot.id !== slotId) return slot;
          const updatedSlot = { ...slot, [field]: v };
          if (field === 'from' && slotIndex > 0) {
            const previousSlot = d.timeSlots[slotIndex - 1];
            if (updatedSlot.from < previousSlot.to) updatedSlot.from = previousSlot.to;
          }
          if (field === 'from' && updatedSlot.from >= updatedSlot.to) {
            const fromTime = new Date(`2000-01-01T${updatedSlot.from}:00`);
            const adjustedTo = new Date(fromTime.getTime() + 30 * 60 * 1000);
            updatedSlot.to = adjustedTo.toTimeString().slice(0, 5);
          } else if (field === 'to' && updatedSlot.from >= updatedSlot.to) {
            const toTime = new Date(`2000-01-01T${updatedSlot.to}:00`);
            const adjustedFrom = new Date(toTime.getTime() - 30 * 60 * 1000);
            updatedSlot.from = adjustedFrom.toTimeString().slice(0, 5);
          }
          return updatedSlot;
        });
        updatedTimeSlots.sort((a, b) => a.from.localeCompare(b.from));
        return { ...d, timeSlots: updatedTimeSlots };
      }),
    );
  };

  /* ------------------------------ save ------------------------------- */
  const errorToast = (msg: string) => Toast.show({ type: 'error', text1: t('error'), text2: msg });

  const saveHandler = async () => {
    if (!firstName.trim()) {
      errorToast(t('first_name_required') || 'First name is required');
      return;
    }

    setIsSaving(true);
    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const guestRes: any = await createGuestMemberAction(
          {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim() || undefined,
            gender: gender?.code || undefined,
            facilityId: clubInfo?.id != null ? Number(clubInfo.id) : undefined,
          },
          clubInfo?.id != null ? Number(clubInfo.id) : undefined,
        );
        const newId = guestRes?.id ?? guestRes?.userId ?? guestRes?.data?.id ?? guestRes?.data?.userId;
        if (!newId) {
          errorToast(t('error_occurred') || 'An error occurred');
          return;
        }
        targetUserId = newId;
        setUserId(newId);
      }

      const profileRes = await adminUpdateUserProfileAction({
        userId: Number(targetUserId),
        firstName,
        lastName,
        phone: '',
        file: imageObject,
        gender: { code: gender.code },
        birthDate: birthDate || undefined,
        address: {
          city,
          zipCodePostalCode: zipcode,
          stateProvinceCode: state,
          otherDetails: line1,
        },
      });
      if (!profileRes) {
        errorToast(t('error_occurred') || 'An error occurred');
        return;
      }

      if (!existingCoachId && selectedSports.length === 0) {
        errorToast(t('select_at_least_one_sport') || 'Select at least one sport');
        return;
      }

      if (existingCoachId && selectedSports.length === 0) {
        const coachRes = await upsertFacilityCoachAction({
          _id: existingCoachId,
          facilityId: clubInfo?.id != null ? Number(clubInfo.id) : undefined,
          userId: Number(targetUserId),
          aboutme: aboutme?.trim() || undefined,
          sports: [],
          status: initialStatus,
        });
        if (!coachRes) {
          errorToast(t('error_occurred') || 'An error occurred');
          return;
        }
      }

      if (selectedSports.length > 0) {
        const levelInvalid = selectedSports.some(s => {
          const lf = getLevelOptions(s.sportId);
          const fromIdx = lf.findIndex((o: any) => o.id == s.levelFrom);
          const toIdx = lf.findIndex((o: any) => o.id == s.levelTo);
          return s.levelFrom == null || s.levelTo == null || fromIdx === -1 || toIdx === -1 || fromIdx > toIdx;
        });
        if (levelInvalid) {
          errorToast(t('coach_level_required'));
          return;
        }

        const tierCountInvalid = selectedSports.some(
          s =>
            s.priceTiers.length > 1 &&
            s.priceTiers.some(
              tier =>
                tier.playerCountFrom === '' ||
                tier.playerCountTo === '' ||
                typeof tier.playerCountFrom !== 'number' ||
                typeof tier.playerCountTo !== 'number' ||
                isNaN(tier.playerCountFrom) ||
                isNaN(tier.playerCountTo),
            ),
        );
        if (tierCountInvalid) {
          errorToast(t('coach_tier_count_required'));
          return;
        }

        const tierRangeInvalid = selectedSports.some(s =>
          s.priceTiers.some(
            tier =>
              typeof tier.playerCountFrom === 'number' &&
              typeof tier.playerCountTo === 'number' &&
              tier.playerCountFrom > tier.playerCountTo,
          ),
        );
        if (tierRangeInvalid) {
          errorToast(t('coach_tier_range_invalid'));
          return;
        }

        const priceInvalid = selectedSports.some(s =>
          s.priceTiers.some(tier => typeof tier.price !== 'number' || isNaN(tier.price) || tier.price < 0),
        );
        if (priceInvalid) {
          errorToast(t('coach_price_required'));
          return;
        }

        const sportsPayload = selectedSports.map(s => ({
          sportId: Number(s.sportId),
          levelFrom: Number(s.levelFrom),
          levelTo: Number(s.levelTo),
          priceTiers: s.priceTiers.map(tier => ({
            playerCountFrom: tier.playerCountFrom === '' ? null : Number(tier.playerCountFrom),
            playerCountTo: tier.playerCountTo === '' ? null : Number(tier.playerCountTo),
            price: Number(tier.price),
          })),
        }));

        const coachRes = await upsertFacilityCoachAction({
          _id: existingCoachId,
          facilityId: clubInfo?.id != null ? Number(clubInfo.id) : undefined,
          userId: Number(targetUserId),
          aboutme: aboutme?.trim() || undefined,
          sports: sportsPayload,
          status: initialStatus,
        });
        if (!coachRes) {
          errorToast(t('error_occurred') || 'An error occurred');
          return;
        }
      }

      const schedule = availability
        .filter(d => d.timeSlots.length > 0)
        .map(d => ({ day: d.day, times: d.timeSlots.map(s => ({ start: s.from, end: s.to })) }));

      if (clubInfo?.id != null) {
        const avRes = await createBulkSchedulingAction({
          facilityId: Number(clubInfo.id),
          memberId: String(targetUserId),
          title: 'Coach availability',
          description: 'Weekly availability',
          type: 1,
          status: 1,
          startDate: moment().format('YYYY-MM-DD'),
          repeatEveryNWeeks: 1,
          schedule,
        });
        if (!avRes || (avRes as any)?.error) {
          errorToast((avRes as any)?.error || t('coach_availability_failed'));
          return;
        }
      }

      Toast.show({ type: 'success', text1: t('success'), text2: t('updated_successfully') });
      navigation.goBack();
    } catch (err) {
      Logger({ data: err, code: 'edit instructor save' });
      errorToast(t('error_occurred') || 'An error occurred');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingData) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader icon="back" title={isCreateMode ? t('new_instructor') || 'New Instructor' : t('edit_instructor') || 'Edit Instructor'} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar hidden={false} barStyle={'dark-content'} backgroundColor={'#FFF'} translucent={false} />
      <LoadingOverlay visible={isSaving} />

      <ImageModal
        visible={imageModalVisible}
        cameraHandler={cameraHandler}
        galleryHandler={galleryHandler}
        cancel={() => setImageModalVisible(false)}
      />

      <MyHeader
        isLoadign={isSaving}
        icon="back"
        title={isCreateMode ? t('new_instructor') || 'New Instructor' : t('edit_instructor') || 'Edit Instructor'}
      />

      <ScrollLayout>
        <View style={{ paddingHorizontal: normalize(16), marginBottom: normalize(20) }}>
          {/* Profile Information */}
          <View style={{ marginTop: normalize(8) }}>
            <Text style={styles.sectionTitle}>{t('profile_information') || 'Profile Information'}</Text>

            <View
              style={{
                flexDirection: langStyle.flexDirection,
                alignItems: 'center',
                marginTop: normalize(16),
              }}>
              <View style={styles.imgCon}>
                {imageObject?.path ? (
                  <FastImage source={{ uri: imageObject.path }} style={{ width: '100%', height: '100%' }} />
                ) : (
                  <ImageSvg />
                )}
              </View>

              <Pressable style={styles.uploadCon} onPress={() => setImageModalVisible(true)}>
                <Text style={styles.uploadTxt}>{t('upload_image')}</Text>
              </Pressable>
            </View>

            <Input
              value={firstName}
              placeholder={t('first_name')}
              onChangeText={setFirstName}
              containerStyle={{ marginTop: normalize(16) }}
            />
            <Input
              value={lastName}
              placeholder={t('last_name')}
              onChangeText={setLastName}
              containerStyle={{ marginTop: normalize(11) }}
            />
            <Input
              value={email}
              placeholder={t('email')}
              onChangeText={isCreateMode ? setEmail : () => {}}
              contentStyle={isCreateMode ? undefined : { color: myColors.neutral60 }}
              containerStyle={{ marginTop: normalize(11) }}
            />

            <DropdownComponent
              data={genders}
              label={t('gender')}
              placeHolder={t('gender')}
              initialValue={gender?.value}
              onValueChange={e => setGender(e)}
              containerStyle={{ padding: 0, marginTop: normalize(11) }}
            />

            <View style={{ marginTop: normalize(11) }}>
              <DateField
                value={birthDate}
                onChange={setBirthDate}
                placeholder={t('birth_date') || 'Birth Date'}
                maxDate={moment().format('YYYY-MM-DD')}
                icon={<ProgramCalendarSvg />}
              />
            </View>
          </View>

          {/* Address */}
          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.sectionTitle}>{t('address')}:</Text>

            <Input
              value={line1}
              placeholder={t('address')}
              onChangeText={setLine1}
              containerStyle={{ marginTop: normalize(11) }}
            />
          </View>

          {/* About me */}
          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.sectionTitle}>{t('about_me')}:</Text>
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
            <Text style={styles.sectionTitle}>{t('what_sports_you_teach')}</Text>

            <View style={styles.sportsList}>
              {(sports ?? []).map((item: any) => {
                const sportEntry = selectedSports.find(s => s.sportId === item.id);
                if (!sportEntry) return null;

                const levelOptions = getLevelOptions(sportEntry.sportId);
                const fromIdx = levelOptions.findIndex((o: any) => o.id == sportEntry.levelFrom);
                const toOptions =
                  fromIdx === -1 ? levelOptions : levelOptions.filter((_: any, i: number) => i >= fromIdx);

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
                      <Text style={[styles.sportsItemTxt, { color: item.chipActiveTextColor ?? myColors.white }]}>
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
                      initialValue={sportEntry.levelFrom != null ? String(sportEntry.levelFrom) : undefined}
                      onValueChange={e => {
                        const newFromIdx = levelOptions.findIndex((o: any) => o.id == e.id);
                        const toIdx = levelOptions.findIndex((o: any) => o.id == sportEntry.levelTo);
                        const keepTo = toIdx !== -1 && toIdx >= newFromIdx ? sportEntry.levelTo : e.id!;
                        updateSportLevels(sportEntry.sportId, e.id!, keepTo);
                      }}
                      containerStyle={{ padding: 0, marginTop: normalize(11) }}
                    />
                    <DropdownComponent
                      disabled={false}
                      data={toOptions}
                      label={t('to_skill_level')}
                      placeHolder={t('to_skill_level')}
                      initialValue={sportEntry.levelTo != null ? String(sportEntry.levelTo) : undefined}
                      onValueChange={e => updateSportLevels(sportEntry.sportId, sportEntry.levelFrom, e.id!)}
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
                              updateSportPriceTier(sportEntry.sportId, tierIndex, 'price', typeof n === 'number' ? n : 0)
                            }
                          />
                        </View>

                        <View style={styles.tierRow}>
                          <TierNumberInput
                            integer
                            value={tier.playerCountFrom}
                            placeholder={t('from')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n =>
                              patchSportPriceTier(sportEntry.sportId, tierIndex, {
                                playerCountFrom: n,
                                playerCountTo: n === '' ? '' : (n as number) + 1,
                              })
                            }
                          />
                          <TierNumberInput
                            integer
                            value={tier.playerCountTo}
                            placeholder={t('to')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n => updateSportPriceTier(sportEntry.sportId, tierIndex, 'playerCountTo', n)}
                          />
                          <Text style={styles.playersSuffix}>{t('players')}</Text>
                          <Pressable
                            disabled={sportEntry.priceTiers.length <= 1}
                            onPress={() => removePriceTier(sportEntry.sportId, tierIndex)}
                            style={[
                              styles.tierBtn,
                              { opacity: sportEntry.priceTiers.length <= 1 ? 0.4 : 1, backgroundColor: myColors.error95 },
                            ]}>
                            <TrashSvg color={myColors.error} />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                    <Pressable onPress={() => addPriceTier(sportEntry.sportId)} style={{ marginTop: normalize(8) }}>
                      <Text style={styles.addLink}>+ {t('add_price_tier')}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={[styles.sportsCon, { flexDirection: langStyle.flexDirection }]}>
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
                    <Text style={[styles.sportsItemTxt, { color: item.chipTextColor ?? myColors.neutral40 }]}>
                      {item.name}
                    </Text>
                    <View style={styles.iconCon}>
                      <Plus color={item.chipTextColor ?? myColors.neutral40} />
                    </View>
                  </Pressable>
                ))}
            </View>
          </View>

          {/* Weekly available times */}
          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.sectionTitle}>{t('weekly_available_times') || 'Weekly available times'}</Text>

            {availability.map((day, dayIndex) => (
              <View key={day.day} style={[styles.dayRow, day.timeSlots.length === 0 && styles.unavailableDayRow]}>
                {day.timeSlots.length === 0 ? (
                  <View style={styles.slotRow}>
                    <View style={[styles.dayIndicator, { backgroundColor: '#9ca3af' }]}>
                      <Text style={styles.dayInitial}>{day.dayInitial}</Text>
                    </View>
                    <Text style={styles.unavailableTxt}>{t('unavailable')}</Text>
                    <View style={{ flex: 1 }} />
                    <Pressable onPress={() => addAvailabilitySlot(dayIndex)} style={styles.plusBtn}>
                      <Plus width={14} height={14} color={myColors.primary} />
                    </Pressable>
                  </View>
                ) : (
                  day.timeSlots.map((slot, slotIndex) => (
                    <View key={slot.id} style={styles.slotRow}>
                      {slotIndex === 0 ? (
                        <View
                          style={[
                            styles.dayIndicator,
                            { backgroundColor: '#736EFF', marginBottom: normalize(12) },
                          ]}>
                          <Text style={styles.dayInitial}>{day.dayInitial}</Text>
                        </View>
                      ) : (
                        <View style={styles.dayIndicatorSpacer} />
                      )}
                      <View style={{ flex: 1 }}>
                        <DropdownComponent
                          disabled={false}
                          label={t('from')}
                          data={getFilteredHours(dayIndex, slotIndex, 'from')}
                          initialValue={slot.from}
                          onValueChange={e => updateAvailabilitySlot(dayIndex, slot.id, 'from', e.value)}
                          containerStyle={{ padding: 0 }}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <DropdownComponent
                          disabled={false}
                          label={t('to')}
                          data={getFilteredHours(dayIndex, slotIndex, 'to')}
                          initialValue={slot.to}
                          onValueChange={e => updateAvailabilitySlot(dayIndex, slot.id, 'to', e.value)}
                          containerStyle={{ padding: 0 }}
                        />
                      </View>
                      <Pressable
                        onPress={() => removeAvailabilitySlot(dayIndex, slot.id)}
                        style={[styles.trashBtn, { marginBottom: normalize(12) }]}>
                        <TrashSvg width={20} height={20} color={myColors.error} />
                      </Pressable>
                      {slotIndex === 0 ? (
                        <Pressable
                          onPress={() => addAvailabilitySlot(dayIndex)}
                          style={[styles.plusBtn, { marginBottom: normalize(12) }]}>
                          <Plus width={16} height={16} color={myColors.primary} />
                        </Pressable>
                      ) : (
                        <View style={[styles.plusBtn, { marginBottom: normalize(12), opacity: 0 }]} />
                      )}
                    </View>
                  ))
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollLayout>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, normalize(10)) }]}>
        <Button title={t('save')} onPress={saveHandler} isLoading={isSaving} disabled={isSaving} style={{ marginVertical: 0 }} />
      </View>
    </SafeAreaView>
  );
};

export default EditInstructor;

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
    fontWeight: '700',
  },
  imgCon: {
    borderRadius: 90,
    overflow: 'hidden',
    alignItems: 'center',
    width: normalize(56),
    height: normalize(56),
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  uploadCon: {
    alignItems: 'center',
    width: normalize(125),
    height: normalize(48),
    justifyContent: 'center',
  },
  uploadTxt: {
    color: myColors.primary,
    fontSize: normalize(14),
    fontWeight: '500',
  },
  inputCon: {
    gap: normalize(16),
    alignItems: 'center',
    justifyContent: 'space-between',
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
  plusBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayRow: {
    gap: normalize(8),
    marginTop: normalize(12),
  },
  unavailableDayRow: {
    marginTop: normalize(24),
  },
  dayIndicator: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayIndicatorSpacer: {
    width: normalize(32),
  },
  dayInitial: {
    fontSize: normalize(14),
    fontWeight: '600',
    color: myColors.white,
  },
  unavailableTxt: {
    fontSize: normalize(14),
    color: myColors.neutral60,
  },
  slotRow: {
    gap: normalize(8),
    alignItems: 'flex-end',
    flexDirection: 'row',
  },
  footer: {
    paddingTop: normalize(10),
    paddingHorizontal: normalize(16),
    backgroundColor: myColors.white,
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
});
