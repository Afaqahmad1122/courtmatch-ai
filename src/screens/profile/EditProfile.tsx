import font from '../../constants/font.style';
import { useTranslation } from 'react-i18next';
import Input from '../../components/TextInput';
import Toast from 'react-native-toast-message';
import { myColors } from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import { normalize } from '../../utils/responsive';
import React, { useEffect, useState } from 'react';
import { useAppSelector } from '../../redux/hooks';
import { ScreenProp } from '../../navigation/types';
import ImageModal from '../../components/ImageModal';
import { ImageType } from '../../services/V1/request';
import ScrollLayout from '../../components/ScrollLayout';
import ImagePicker from 'react-native-image-crop-picker';
import {
  deleteImageProfile,
  updateProfile,
  userProfileAction,
  getUserCardsAction,
  setupSelfCardAction,
  confirmUserCardAction,
  deleteUserCardAction,
  setDefaultUserCardAction,
  getFacilityCoachAction,
  upsertFacilityCoachAction,
} from '../../services/V1/actions';
import {
  makeTierId,
  normalizeCoachSports,
  SportActive,
  TierNumberInput,
  toCoachSportsPayload,
  validateSportsPricing,
} from './instructing/shared';
import { setUserInfo } from '../../redux/actions/userActions';
import { useNavigation } from '@react-navigation/native';
import DropdownComponent from '../../components/DropdownComponent';
import DeleteAccountModal from '../../components/DeleteAccountModal';
import LoadingOverlay from '../../components/loading/LoadingOverlay';
import Spinner from '../../components/Spinner';
import { allSportsData, genders, SportsDataType } from '../../constants/data';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';
import {
  DeleteAccountSvg,
  ImageSvg,
  MinusSvg,
  PlusSvg,
  TrashSvg,
  ClubCreditSvg,
  MastercardSvg,
  VisaSvg,
} from '../../assets/icons';
import {
  ActivityIndicator,
  Image,
  Pressable,

  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Modal from 'react-native-modal';
import Plus from '../../assets/icons/svg/Plus';
import FastImage from '@d11/react-native-fast-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStripe } from '@stripe/stripe-react-native';

const EditProfile = () => {
  const { t } = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);
  const { clubInfo, sportsLevel } = useAppSelector(state => state.clubReducer);

  const currentClubUser = userClubs?.find(x => x.facilityId === clubInfo?.id);
  const isInstructor = currentClubUser?.roleId === 9;

  const [isModal, setIsModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingDelete, setIsLoadingDelete] = useState(false);
  const [email, setEmail] = useState(userInfo?.email ?? '');
  const [phone, setPhone] = useState(userInfo?.phone ?? '');
  const [city, setCity] = useState(userInfo?.address?.city ?? '');
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [line1, setLine1] = useState(userInfo?.address?.line1 ?? '');
  const [lastName, setLastName] = useState(userInfo?.lastName ?? '');
  const [firstName, setFirstName] = useState(userInfo?.firstName ?? '');
  const [allSports, setAllSports] = useState<SportsDataType[]>(allSportsData);
  const [sportsPricing, setSportsPricing] = useState<SportActive[]>([]);
  const [existingCoachId, setExistingCoachId] = useState<string | undefined>();
  const [existingCoachStatus, setExistingCoachStatus] = useState(1);
  const [existingCoachAboutme, setExistingCoachAboutme] = useState<string | undefined>();
  const [isLoadingCoach, setIsLoadingCoach] = useState(false);
  const [state, setState] = useState(
    userInfo?.address?.stateProvinceCode ?? '',
  );
  const [zipcode, setZipcode] = useState(
    userInfo?.address?.zipCodePostalCode ?? '',
  );
  const [imageObject, setImageObject] = useState<ImageType>({
    path: userInfo?.profileImage,
  });
  const [gender, setGender] = useState<any>({
    code: userInfo?.gender?.code,
    value: userInfo?.gender?.description,
    label: userInfo?.gender?.description,
  });

  const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<number | string | null>(null);
  const [deletingCardId, setDeletingCardId] = useState<number | string | null>(null);
  const [cardToDelete, setCardToDelete] = useState<any>(null);

  function initialData() {
    const newAllSports = allSportsData.map(item => {
      const isSelected = userInfo?.sports?.findIndex(
        i => i.sportId === item.id,
      );
      const sportLevels = sportsLevel
        ?.filter(s => s.sportId === item.id)
        .map(sl => {
          const isLevel = userInfo?.sports?.findIndex(i => i.levelId === sl.id);
          return {
            id: sl.id,
            label: sl.name,
            value: sl.name,
            sportId: sl.sportId,
            isSelected: isLevel === -1 ? false : true,
          };
        });
      return {
        ...item,
        levels: sportLevels ?? [],
        isSelected: isSelected === -1 ? false : true,
      };
    });
    setAllSports(newAllSports);

    if (isInstructor) {
      const playedPricing: SportActive[] = (userInfo?.sports ?? []).map(s => ({
        sportId: s.sportId,
        levelFrom: s.levelId ?? null,
        levelTo: s.levelId ?? null,
        priceTiers: [],
      }));
      setSportsPricing(prev => {
        const existingIds = new Set(prev.map(s => s.sportId));
        return [...prev, ...playedPricing.filter(s => !existingIds.has(s.sportId))];
      });
    }
  }

  useEffect(() => {
    initialData();
    if (userInfo?.profileImage) {
      setImageObject({ path: userInfo?.profileImage });
    }
  }, [userInfo?.userId]);

  const getCardBrand = (card: any): string =>
    card?.brand ?? card?.cardBrand ?? card?.card?.brand ?? '';

  const getCardLast4 = (card: any): string =>
    card?.last4 ?? card?.card?.last4 ?? '';

  const getCardExp = (card: any): string => {
    if (card?.exp) return card.exp;
    const month = card?.expMonth ?? card?.exp_month ?? card?.card?.exp_month;
    const year = card?.expYear ?? card?.exp_year ?? card?.card?.exp_year;
    if (month && year) return `${month}/${String(year).slice(-2)}`;
    return '';
  };

  const isCardDefault = (card: any): boolean =>
    Boolean(card?.isDefault ?? card?.default ?? card?.is_default ?? false);

  const isCardExpired = (card: any): boolean =>
    Boolean(card?.isExpired ?? card?.expired ?? card?.is_expired ?? false);

  const fetchSavedCards = () => {
    if (!userInfo?.userId) return;
    setIsLoadingCards(true);
    getUserCardsAction(userInfo.userId)
      .then(data => {
        const list = data?.data ?? data;
        setSavedCards(Array.isArray(list) ? list : []);
      })
      .finally(() => setIsLoadingCards(false));
  };

  useEffect(() => {
    fetchSavedCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInfo?.userId]);

  const handleAddCard = async () => {
    if (!userInfo?.userId || isAddingCard) return;
    setIsAddingCard(true);
    try {
      const setupData = await setupSelfCardAction();
      const clientSecret = setupData?.clientSecret ?? setupData?.data?.clientSecret;
      const customerId = setupData?.customerId ?? setupData?.data?.customerId;

      if (!clientSecret) {
        Toast.show({ type: 'error', text2: t('payment_failed') });
        return;
      }

      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'CourtMatch',
        returnURL: 'courtmatch://payment',
        setupIntentClientSecret: clientSecret,
        applePay: { merchantCountryCode: 'US' },
        allowsDelayedPaymentMethods: false,
        defaultBillingDetails: {
          name: userInfo?.firstName,
          email: userInfo?.email,
        },
      });
      if (initError) {
        Toast.show({ type: 'error', text2: initError.message });
        return;
      }

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Toast.show({ type: 'error', text2: presentError.message });
        }
        return;
      }

      const { setupIntent } = await retrieveSetupIntent(clientSecret);
      if (setupIntent?.paymentMethodId) {
        const confirmResult = await confirmUserCardAction(userInfo.userId, {
          customerId,
          paymentMethodId: setupIntent.paymentMethodId,
        });
        if (!confirmResult) {
          Toast.show({ type: 'error', text2: t('payment_failed') });
          return;
        }
        fetchSavedCards();
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const handleSetDefault = async (card: any) => {
    if (settingDefaultId) return;
    setSettingDefaultId(card.id);
    try {
      const res = await setDefaultUserCardAction(card.id);
      if (res) {
        fetchSavedCards();
      } else {
        Toast.show({ type: 'error', text2: t('payment_failed') });
      }
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleDeleteCard = async () => {
    if (!cardToDelete) return;
    setDeletingCardId(cardToDelete.id);
    try {
      const res = await deleteUserCardAction(cardToDelete.id);
      if (res) {
        fetchSavedCards();
        Toast.show({
          type: 'success',
          text1: t('success'),
          text2: t('updated_successfully'),
        });
      } else {
        Toast.show({ type: 'error', text2: t('payment_failed') });
      }
    } finally {
      setDeletingCardId(null);
      setCardToDelete(null);
    }
  };

  const renderSportChip = (item: SportsDataType, index: number) => (
    <Pressable
      key={item.id}
      onPress={() => onPressSportHandler(index)}
      style={[
        styles.sportsItemCon,
        {
          flexDirection: langStyle.flexDirection,
          backgroundColor: item.isSelected ? item.activeColor : item.inActiveColor,
          borderColor: item.isSelected ? item.activeColor : item.border,
        },
      ]}>
      <Text
        style={[
          styles.sportsItemTxt,
          { color: item.isSelected ? myColors.white : item.activeColor },
        ]}>
        {t(item.title)}
      </Text>
      <View style={styles.iconCon}>
        {item.isSelected ? (
          <MinusSvg color={'white'} />
        ) : (
          <Plus color={item.activeColor} />
        )}
      </View>
    </Pressable>
  );

  const onPressSportHandler = (index: number) => {
    let newData = [...allSports];
    const sport = allSports[index];
    const willSelect = !sport.isSelected;
    newData[index] = { ...sport, isSelected: willSelect };
    setAllSports(newData);

    if (isInstructor) {
      setSportsPricing(prev => {
        if (willSelect) {
          if (prev.some(s => s.sportId === sport.id)) return prev;
          return [
            ...prev,
            { sportId: sport.id, levelFrom: null, levelTo: null, priceTiers: [] },
          ];
        }
        return prev.filter(s => s.sportId !== sport.id);
      });
    }
  };

  const onChangeSportLevel = (sportId: number, levelId: number) => {
    let newData = [...allSports];
    const index = allSports.findIndex(i => i.id === sportId);
    if (index > -1) {
      const newLevels = allSports[index].levels.map(item => {
        if (item.id === levelId) {
          return {
            ...item,
            isSelected: true,
          };
        } else {
          return {
            ...item,
            isSelected: false,
          };
        }
      });
      newData[index].levels = newLevels;
    }
    setAllSports(newData);
  };

  const getSportLevelOptions = (sportId: number) =>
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

  const updateSportLevels = (
    sportId: number,
    levelFrom: number | null,
    levelTo: number | null,
  ) => {
    setSportsPricing(prev =>
      prev.map(s => (s.sportId === sportId ? { ...s, levelFrom, levelTo } : s)),
    );
  };

  const addSportPriceTier = (sportId: number) => {
    setSportsPricing(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const last = s.priceTiers[s.priceTiers.length - 1];
        const lastTo =
          last && typeof last.playerCountTo === 'number' ? last.playerCountTo : 0;
        const nextFrom = lastTo + 1;
        return {
          ...s,
          priceTiers: [
            ...s.priceTiers,
            { id: makeTierId(), playerCountFrom: nextFrom, playerCountTo: nextFrom, price: 0 },
          ],
        };
      }),
    );
  };

  const updateSportPriceTier = (
    sportId: number,
    tierIndex: number,
    field: 'price' | 'playerCountFrom' | 'playerCountTo',
    value: number | '',
  ) => {
    setSportsPricing(prev =>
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
    patch: { playerCountFrom?: number | ''; playerCountTo?: number | '' },
  ) => {
    setSportsPricing(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        const tiers = [...s.priceTiers];
        tiers[tierIndex] = { ...tiers[tierIndex], ...patch };
        return { ...s, priceTiers: tiers };
      }),
    );
  };

  const removeSportPriceTier = (sportId: number, tierIndex: number) => {
    setSportsPricing(prev =>
      prev.map(s => {
        if (s.sportId !== sportId) return s;
        return { ...s, priceTiers: s.priceTiers.filter((_, i) => i !== tierIndex) };
      }),
    );
  };

  const loadCoachData = async () => {
    setIsLoadingCoach(true);
    try {
      const coach = await getFacilityCoachAction(userInfo?.userId!);
      if (coach) {
        if (coach._id != null) setExistingCoachId(String(coach._id));
        if (coach.status != null) setExistingCoachStatus(coach.status);
        if (coach.aboutme) setExistingCoachAboutme(coach.aboutme);

        const coachSports = Array.isArray(coach.sports)
          ? normalizeCoachSports(coach.sports, coach.hourlyRate)
          : [];

        if (coachSports.length) {
          setSportsPricing(prev => {
            const coachSportIds = new Set(coachSports.map(s => s.sportId));
            return [...coachSports, ...prev.filter(s => !coachSportIds.has(s.sportId))];
          });
          setAllSports(prev =>
            prev.map(item =>
              coachSports.some(s => s.sportId === item.id)
                ? { ...item, isSelected: true }
                : item,
            ),
          );
        }
      }
    } finally {
      setIsLoadingCoach(false);
    }
  };

  useEffect(() => {
    if (!isInstructor || !userInfo?.userId) return;
    loadCoachData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInstructor, userInfo?.userId]);

  useEffect(() => {
    if (!isInstructor || !sportsLevel?.length) return;
    setSportsPricing(prev =>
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
  }, [isInstructor, sportsLevel]);

  const cameraHandler = async () => {
    ImagePicker.openCamera({
      width: 256,
      height: 256,
      cropping: true,
      includeExif: true,
      mediaType: 'photo',
      freeStyleCropEnabled: true,
    })
      .then(image => {
        setImageObject(image);
      })
      .catch(() => { })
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
      .then(image => {
        setImageObject(image);
      })
      .catch(() => { })
      .finally(() => {
        setImageModalVisible(false);
      });
  };

  const deleteImage = async () => {
    const previousImage = imageObject;
    setImageObject({});
    setIsLoadingDelete(true);
    try {
      const res = await deleteImageProfile();
      if (res) {
        setUserInfo({ ...userInfo, profileImage: null });
        Toast.show({
          type: 'success',
          text1: t('success'),
          text2: t('updated_successfully'),
        });
      } else {
        setImageObject(previousImage);
      }
    } catch {
      setImageObject(previousImage);
    } finally {
      setIsLoadingDelete(false);
    }
  };

  const errorToast = (msg: string) =>
    Toast.show({ type: 'error', text1: t('error'), text2: msg });

  const saveHandler = async () => {
    if (isInstructor) {
      const validationError = validateSportsPricing(sportsPricing, getSportLevelOptions);
      if (validationError) {
        errorToast(t(validationError));
        return;
      }
    }

    setIsLoading(true);
    try {
      const sports = isInstructor
        ? sportsPricing.map(s => ({ sportId: s.sportId, levelId: s.levelFrom ?? undefined }))
        : allSports
            ?.filter(i => i.isSelected)
            .map(i => ({
              sportId: i?.id,
              levelId: i?.levels.find(item => item.isSelected === true)?.id,
            }));

      const res = await updateProfile({
        phone,
        lastName,
        firstName,
        file: imageObject,
        userId: userInfo?.userId!,
        address: {
          city: city,
          zipCodePostalCode: zipcode,
          stateProvinceCode: state,
          otherDetails: line1,
          // countryCode: 'USA',
          // countyDistrictName: 'OC',
          // latitude: 32.73403200,
          // longitude: -117.78443900
        },
        gender: { code: gender.code },
        sports: sports,
      });
      if (!res) return;

      if (imageObject?.mime) {
        await Promise.all([
          FastImage.clearMemoryCache(),
          FastImage.clearDiskCache(),
        ]).catch(() => {});
      }

      setUserInfo(res);

      if (isInstructor) {
        const coachRes = await upsertFacilityCoachAction({
          _id: existingCoachId,
          facilityId: clubInfo?.id != null ? Number(clubInfo.id) : undefined,
          userId: userInfo?.userId!,
          aboutme: existingCoachAboutme,
          sports: toCoachSportsPayload(sportsPricing),
          status: existingCoachStatus,
        });
        if (!coachRes || coachRes.error) {
          errorToast(coachRes?.error || t('something_went_wrong'));
          return;
        }
      }

      Toast.show({
        type: 'success',
        text1: t('success'),
        text2: t('updated_successfully'),
      });
      navigation.goBack();
    } finally {
      setIsLoading(false);
    }
  };

  const indexedSports = allSports.map((item, index) => ({ item, index }));
  const selectedSports = indexedSports.filter(({ item }) => item.isSelected);
  const unselectedSports = indexedSports.filter(({ item }) => !item.isSelected);

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <StatusBar
        hidden={false}
        barStyle={'dark-content'}
        backgroundColor={'#FFF'}
        translucent={false}
      />

      <LoadingOverlay visible={isLoading || isLoadingCoach} />

      <ImageModal
        visible={imageModalVisible}
        cameraHandler={cameraHandler}
        galleryHandler={galleryHandler}
        cancel={() => setImageModalVisible(false)}
      />

      <MyHeader
        isLoadign={isLoading}
        rightNode
        icon="back"
        title={t('edit_profile')}
        onPressRight={() => saveHandler()}
      />

      <DeleteAccountModal
        isVisible={isModal}
        onClose={() => {
          setIsModal(false);
        }}
      />

      <Modal
        useNativeDriver={true}
        animationInTiming={700}
        animationOutTiming={700}
        animationIn="slideInDown"
        animationOut="slideOutDown"
        isVisible={!!cardToDelete}>
        <View style={styles.deleteCardModalCon}>
          <View style={styles.deleteCardBody}>
            <Text style={styles.deleteCardTxt}>{t('delete_card_confirm')}</Text>

            <View style={styles.deleteCardActionsRow}>
              <Pressable
                onPress={() => setCardToDelete(null)}
                style={styles.deleteCardCancelCon}>
                <Text style={styles.deleteCardCancelTxt}>{t('cancel')}</Text>
              </Pressable>

              <Pressable
                onPress={handleDeleteCard}
                style={styles.deleteCardConfirmBtn}>
                <Text style={styles.deleteCardConfirmTxt}>{t('delete')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollLayout>
        <View
          style={{
            paddingHorizontal: normalize(16),
            marginBottom: normalize(20),
          }}>
          <View>
            <View
              style={{
                flexDirection: langStyle.flexDirection,
                alignItems: 'center',
              }}>
              <View style={styles.imgCon}>
                {imageObject?.path ? (
                  <FastImage
                    source={{ uri: imageObject.path }}
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <ImageSvg />
                )}
              </View>

              <Pressable
                style={styles.uploadCon}
                onPress={() => setImageModalVisible(true)}>
                <Text style={styles.uploadTxt}>{t('upload_image')}</Text>
              </Pressable>

              <Pressable onPress={deleteImage}>
                {isLoadingDelete ? (
                  <ActivityIndicator color={'red'} />
                ) : (
                  <Text
                    style={[
                      styles.removeTxt,
                      {
                        color: imageObject.path
                          ? myColors.error
                          : myColors.neutral80,
                      },
                    ]}>
                    {t('remove')}
                  </Text>
                )}
              </Pressable>
            </View>

            <Input
              value={firstName}
              placeholder={t('first_name')}
              onChangeText={val => setFirstName(val)}
              containerStyle={{ marginTop: normalize(11) }}
            />
            {/* <Input
              value={lastName}
              placeholder={t('last_name')}
              onChangeText={val => setLastName(val)}
              containerStyle={{marginTop: normalize(11)}}
            /> */}
            <Input
              value={email}
              placeholder={t('email')}
              onChangeText={val => setEmail(val)}
              containerStyle={{ marginTop: normalize(11) }}
            />

            {/* <Input
                            value={phone}
                            placeholder={t('phone_number')}
                            onChangeText={(val) => setPhone(val)}
                            containerStyle={{ marginTop: normalize(11) }}
                        /> */}

            <DropdownComponent
              data={genders}
              label={t('gender')}
              placeHolder={t('gender')}
              initialValue={userInfo?.gender?.description}
              onValueChange={e => {
                setGender(e);
              }}
              containerStyle={{ padding: 0, marginTop: normalize(11) }}
            />
          </View>

          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.title}>{t('what_sports_you_play')}</Text>

            <View style={styles.sportsWrapper}>
              {selectedSports.map(({ item, index }) => {
                if (!isInstructor) {
                  const isSelect = item.levels.find(i => i.isSelected === true);
                  return (
                    <View key={item.id} style={styles.selectedSportBlock}>
                      {renderSportChip(item, index)}

                      <DropdownComponent
                        value={isSelect}
                        data={item.levels}
                        label={t(item.title)}
                        initialValue={isSelect?.value}
                        placeHolder={t(item.placeHolder)}
                        containerStyle={{ padding: 0 }}
                        onValueChange={i => onChangeSportLevel(i.sportId!, i.id!)}
                      />
                    </View>
                  );
                }

                const sportEntry = sportsPricing.find(s => s.sportId === item.id);
                const levelOptions = getSportLevelOptions(item.id);
                const fromIdx = levelOptions.findIndex(
                  (o: any) => sportEntry && o.id == sportEntry.levelFrom,
                );
                const toOptions =
                  fromIdx === -1
                    ? levelOptions
                    : levelOptions.filter((_: any, i: number) => i >= fromIdx);

                return (
                  <View key={item.id} style={styles.selectedSportBlock}>
                    {renderSportChip(item, index)}

                    <View style={styles.skillLevelRow}>
                      <DropdownComponent
                        disabled={false}
                        data={levelOptions}
                        label={t('from_skill_level')}
                        placeHolder={t('from_skill_level')}
                        initialValue={
                          sportEntry?.levelFrom != null
                            ? String(sportEntry.levelFrom)
                            : undefined
                        }
                        onValueChange={e => {
                          const newFromIdx = levelOptions.findIndex(
                            (o: any) => o.id == e.id,
                          );
                          const toIdx = levelOptions.findIndex(
                            (o: any) => o.id == sportEntry?.levelTo,
                          );
                          const keepTo =
                            toIdx !== -1 && toIdx >= newFromIdx
                              ? sportEntry?.levelTo ?? e.id!
                              : e.id!;
                          updateSportLevels(item.id, e.id!, keepTo);
                        }}
                        containerStyle={{ padding: 0, flex: 1 }}
                      />
                      <DropdownComponent
                        disabled={false}
                        data={toOptions}
                        label={t('to_skill_level')}
                        placeHolder={t('to_skill_level')}
                        initialValue={
                          sportEntry?.levelTo != null
                            ? String(sportEntry.levelTo)
                            : undefined
                        }
                        onValueChange={e =>
                          updateSportLevels(
                            item.id,
                            sportEntry?.levelFrom ?? e.id!,
                            e.id!,
                          )
                        }
                        containerStyle={{ padding: 0, flex: 1 }}
                      />
                    </View>

                    {sportEntry?.priceTiers.map((tier, tierIndex) => (
                      <View key={tier.id} style={styles.tierBlock}>
                        <View style={styles.tierRow}>
                          <TierNumberInput
                            value={tier.price}
                            placeholder={t('price_per_hour')}
                            containerStyle={{ flex: 1 }}
                            onChangeNumber={n =>
                              updateSportPriceTier(
                                item.id,
                                tierIndex,
                                'price',
                                typeof n === 'number' ? n : 0,
                              )
                            }
                          />
                          <Pressable
                            onPress={() => removeSportPriceTier(item.id, tierIndex)}
                            style={[styles.tierBtn, { backgroundColor: myColors.error95 }]}>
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
                              patchSportPriceTier(item.id, tierIndex, {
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
                            onChangeNumber={n =>
                              updateSportPriceTier(item.id, tierIndex, 'playerCountTo', n)
                            }
                          />
                          <Text style={styles.playersSuffix}>{t('players')}</Text>
                        </View>
                      </View>
                    ))}

                    <Pressable
                      onPress={() => addSportPriceTier(item.id)}
                      style={{ marginTop: normalize(8) }}>
                      <Text style={styles.addLink}>+ {t('add_price_tier')}</Text>
                    </Pressable>
                  </View>
                );
              })}

              <View
                style={[
                  styles.sportsCon,
                  { flexDirection: langStyle.flexDirection },
                ]}>
                {unselectedSports.map(({ item, index }) =>
                  renderSportChip(item, index),
                )}
              </View>
            </View>
          </View>

          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.title}>{t('preferred_payment_method')}</Text>

            <View style={styles.cardsWrapper}>
              {isLoadingCards ? (
                <Spinner color={myColors.primary} style={styles.cardsLoadingSpinner} />
              ) : savedCards.length ? (
                savedCards.map(card => {
                  const brand = getCardBrand(card);
                  const last4 = getCardLast4(card);
                  const exp = getCardExp(card);
                  const isDefault = isCardDefault(card);
                  const expired = isCardExpired(card);
                  return (
                    <View key={card.id} style={styles.cardRow}>
                      <View
                        style={[
                          styles.cardRowTop,
                          { flexDirection: langStyle.flexDirection },
                        ]}>
                        {brand.toLowerCase() === 'mastercard' ? (
                          <View style={styles.cardBrandChip}>
                            <MastercardSvg
                              width={normalize(38)}
                              height={normalize(26)}
                            />
                          </View>
                        ) : brand.toLowerCase() === 'visa' ? (
                          <View style={styles.cardBrandChip}>
                            <VisaSvg width={normalize(28)} height={normalize(9)} />
                          </View>
                        ) : (
                          <View style={styles.cardBrandIconCon}>
                            <ClubCreditSvg
                              width={normalize(20)}
                              height={normalize(20)}
                            />
                          </View>
                        )}

                        <View
                          style={[
                            styles.cardInfoRow,
                            { flexDirection: langStyle.flexDirection },
                          ]}>
                          <View>
                            <Text style={styles.cardLabelTxt}>
                              {card.label ??
                                `${
                                  brand
                                    ? brand.charAt(0).toUpperCase() + brand.slice(1)
                                    : t('card')
                                } ${t('ending_in', { last4 })}`}
                            </Text>
                            {exp ? (
                              <Text style={styles.cardExpTxt}>
                                {t('exp_date', { date: exp })}
                              </Text>
                            ) : null}
                          </View>

                          <Pressable
                            disabled={deletingCardId === card.id}
                            onPress={() => setCardToDelete(card)}
                            style={styles.cardDeleteIconCon}>
                            {deletingCardId === card.id ? (
                              <ActivityIndicator
                                size={'small'}
                                color={myColors.error}
                              />
                            ) : (
                              <TrashSvg
                                width={normalize(16)}
                                height={normalize(16)}
                              />
                            )}
                          </Pressable>
                        </View>
                      </View>

                      <View style={styles.cardBadgeCon}>
                        {expired ? (
                          <View style={[styles.badgePill, styles.expiredPill]}>
                            <Text style={[styles.badgeTxt, styles.expiredTxt]}>
                              {t('expired')}
                            </Text>
                          </View>
                        ) : isDefault ? (
                          <View style={[styles.badgePill, styles.defaultPill]}>
                            <Text style={[styles.badgeTxt, styles.defaultTxt]}>
                              {t('card_default')}
                            </Text>
                          </View>
                        ) : (
                          <Pressable
                            disabled={settingDefaultId === card.id}
                            onPress={() => handleSetDefault(card)}>
                            <Text style={styles.setDefaultTxt}>
                              {settingDefaultId === card.id
                                ? t('loading')
                                : t('set_as_default')}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.noCardsTxt}>{t('no_saved_cards')}</Text>
              )}

              <Pressable
                disabled={isAddingCard}
                onPress={handleAddCard}
                style={[
                  styles.addCardBtn,
                  { flexDirection: langStyle.flexDirection },
                ]}>
                {isAddingCard ? (
                  <ActivityIndicator color={myColors.primary} />
                ) : (
                  <>
                    <Plus
                      color={myColors.primary}
                      width={normalize(16)}
                      height={normalize(16)}
                    />
                    <Text style={styles.addCardTxt}>{t('add_new_card')}</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>

          <View style={{ marginTop: normalize(24) }}>
            <Text style={styles.title}>{t('address')}:</Text>

            <Input
              value={city}
              placeholder={t('city')}
              onChangeText={val => {
                setCity(val);
              }}
              containerStyle={{ marginTop: normalize(11) }}
            />

            <View
              style={[
                styles.inputCon,
                {
                  flexDirection: langStyle.flexDirection,
                },
              ]}>
              <Input
                value={state}
                placeholder={t('state')}
                onChangeText={val => {
                  setState(val);
                }}
                containerStyle={{ marginTop: normalize(11), flex: 1 }}
              />

              <Input
                value={zipcode}
                placeholder={t('zipcode')}
                keyboardType="number-pad"
                maxLength={5}
                onChangeText={val => {
                  setZipcode(val.replace(/[^0-9]/g, ''));
                }}
                containerStyle={{ marginTop: normalize(11), flex: 1 }}
              />
            </View>

            <Input
              value={line1}
              placeholder={t('address')}
              onChangeText={val => {
                setLine1(val);
              }}
              containerStyle={{ marginTop: normalize(11), flex: 1 }}
            />
          </View>

          <View style={{ flexDirection: 'row' }}>
            <Pressable
              onPress={() => setIsModal(true)}
              style={[
                styles.deleteCon,
                { flexDirection: langStyle.flexDirection },
              ]}>
              <DeleteAccountSvg />
              <Text style={styles.deleteTxt}>{t('delete_account')}</Text>
            </Pressable>
            <View style={{ flex: 1 }} />
          </View>
        </View>
      </ScrollLayout>
    </SafeAreaView>
  );
};

export default EditProfile;

const styles = StyleSheet.create({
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
    fontFamily: font[500],
    color: myColors.primary,
    fontSize: normalize(14),
  },
  removeTxt: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral80,
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
    lineHeight: normalize(24),
  },
  sportsWrapper: {
    gap: normalize(12),
    marginTop: normalize(12),
  },
  selectedSportBlock: {
    gap: normalize(12),
    alignItems: 'flex-start',
  },
  skillLevelRow: {
    gap: normalize(12),
    flexDirection: 'row',
    width: '100%',
  },
  tierBlock: {
    gap: normalize(8),
    width: '100%',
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
  sportsCon: {
    flexWrap: 'wrap',
    gap: normalize(12),
  },
  sportsItemCon: {
    gap: normalize(8),
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: normalize(4),
    borderWidth: normalize(1),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(12),
  },
  sportsItemTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  iconCon: {
    width: normalize(20),
    alignItems: 'center',
    height: normalize(20),
    justifyContent: 'center',
  },
  inputCon: {
    gap: normalize(16),
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deleteCon: {
    gap: normalize(8),
    alignItems: 'center',
    height: normalize(48),
    marginTop: normalize(24),
  },
  deleteTxt: {
    color: myColors.error,
    fontFamily: font[400],
    fontSize: normalize(16),
  },
  cardsWrapper: {
    gap: normalize(12),
    marginTop: normalize(12),
  },
  cardsLoadingSpinner: {
    flex: 0,
    paddingVertical: normalize(16),
  },
  cardRow: {
    gap: normalize(8),
    backgroundColor: myColors.white,
    borderWidth: normalize(1),
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardRowTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardBrandChip: {
    width: normalize(40),
    height: normalize(28),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.white,
    borderWidth: normalize(1),
    borderColor: myColors.neutral90,
  },
  cardBrandIconCon: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral95,
  },
  cardInfoRow: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: normalize(12),
  },
  cardLabelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  cardExpTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  cardDeleteIconCon: {
    width: normalize(32),
    height: normalize(32),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.error95,
  },
  cardBadgeCon: {
    paddingLeft: normalize(44),
  },
  badgePill: {
    height: normalize(24),
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
  },
  defaultPill: {
    backgroundColor: myColors.primary99,
  },
  expiredPill: {
    backgroundColor: myColors.error95,
  },
  badgeTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    lineHeight: normalize(16),
  },
  defaultTxt: {
    color: myColors.primary,
  },
  expiredTxt: {
    color: myColors.error,
  },
  setDefaultTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.primary,
  },
  noCardsTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral60,
  },
  addCardBtn: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: normalize(6),
    paddingVertical: normalize(8),
    paddingHorizontal: normalize(16),
  },
  addCardTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.primary,
  },
  deleteCardModalCon: {
    backgroundColor: myColors.white,
    borderRadius: normalize(4),
    paddingVertical: normalize(20),
    paddingHorizontal: normalize(24),
  },
  deleteCardBody: {
    gap: normalize(20),
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deleteCardTxt: {
    textAlign: 'center',
    fontFamily: font[400],
    color: myColors.neutral,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  deleteCardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  deleteCardCancelCon: {
    flex: 1,
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCardCancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
  },
  deleteCardConfirmBtn: {
    height: normalize(48),
    width: normalize(160),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: normalize(4),
    backgroundColor: myColors.error,
  },
  deleteCardConfirmTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
