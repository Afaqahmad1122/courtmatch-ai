import styles from '../auth/style';
import Spinner from '../../components/Spinner';
import { useTranslation } from 'react-i18next';
import ClubCard from '../../components/ClubCard';
import { myColors } from '../../constants/theme';
import { debounce } from '../../utils/functions';
import { useAppSelector } from '../../redux/hooks';
import { normalize } from '../../utils/responsive';
import { ScreenProp } from '../../navigation/types';
import { LogoSvg, SearchSvg } from '../../assets/icons';
import SimpleInput from '../../components/SimpleTextInput';
import JoinClubModal from '../../components/JoinClubModal';
import { GetClubsResType } from '../../services/V1/response';
import { useGlobalStyles } from '../../constants/golobalStyle';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { setIsLoading } from '../../redux/actions/generalActions';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import { setClubInfo, setClubs } from '../../redux/actions/clubActions';
import FastImage from "@d11/react-native-fast-image";
import { getUserSocket } from '../../services/socket';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  Vibration,
  View,
} from 'react-native';
import {
  getSearchFacilitiesAction,
  getUserFacilitiesAction,
  joinFacilityAction,
  userClubsAction,
  getFacilityAction,
} from '../../services/V1/actions';
import {
  Pressable,
  RectButton,
  RefreshControl,
  TouchableOpacity,
} from 'react-native-gesture-handler';
import { setUserClubs } from '../../redux/actions/userActions';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import { SafeAreaView } from 'react-native-safe-area-context';
import { trigger } from 'react-native-haptic-feedback';
import Sound from 'react-native-sound';
//Sound.setCategory('Playback');
Sound.setActive(true);
Sound.setCategory('MultiRoute');
Sound.setMode('Default');

function FindClubScreen() {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const { isLoading } = useAppSelector(state => state.generalReducer);

  const [isModal, setIsModal] = useState(false);
  const [isEmpty, setIsEmpty] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [searchData, setSearchData] = useState<GetClubsResType[]>([]);
  const [selectedItem, setSelectedItem] = useState<GetClubsResType>();
  const previousSearchText = useRef<string | undefined>(undefined);

  const { userClubs, userInfo } = useAppSelector(state => state.userReducer);

  const latestRequestId = useRef(0);
  const searchTextRef = useRef('');
  searchTextRef.current = searchText;

  async function getData(txt?: string, clubsForMerge?: typeof userClubs) {
    const requestId = ++latestRequestId.current;
    const query = txt?.trim() ?? '';
    try {
      let res = query
        ? await getSearchFacilitiesAction({ searchTxt: query })
        : await getUserFacilitiesAction();
      if (Array.isArray(res) && res.length === 0 && !query) {
        res = await getSearchFacilitiesAction({});
      }
      if (requestId !== latestRequestId.current || !res) {
        return;
      }
      if (res.length === 0) {
        if (query) {
          setSearchData([]);
          setIsEmpty(true);
        }
        return;
      }
      const clubsToUse = clubsForMerge ?? userClubs;
      const newFilterData = res
        .map((q: GetClubsResType) => {
          const user = clubsToUse?.find(x => x.facilityId == q.id);
          return { ...q, ...user };
        })
        .sort((a: any, b: any) => (b.confirmed ?? 0) - (a.confirmed ?? 0));
      setSearchData(newFilterData);
      setClubs(res);
    } catch {}
  }

  const getDataRef = useRef(getData);
  getDataRef.current = getData;

  async function fetchData() {
    setIsLoading(true);
    try {
      const clubs = await userClubsAction();
      setUserClubs(clubs || []);
      await getData(
        searchTextRef.current,
        Array.isArray(clubs) ? clubs : undefined,
      );
    } catch {
    } finally {
      setIsLoading(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, []),
  );

  const fetchDataRef = useRef(fetchData);
  fetchDataRef.current = fetchData;

  useEffect(() => {
    if (!userInfo?.userId) return;

    const socket = getUserSocket(userInfo.userId);
    const onStatusChanged = () => {
      fetchDataRef.current();
    };
    socket.on('facility_member:status_changed', onStatusChanged);

    return () => {
      socket.off('facility_member:status_changed', onStatusChanged);
    };
  }, [userInfo?.userId]);

  const debouncedApiCall = useCallback(
    debounce(async (searchText: string) => {
      await getDataRef.current(searchText);
    }, 500),
    [],
  );

  useEffect(() => {
    setIsEmpty(false);
    // Only run search when searchText actually changed (skip duplicate run / Strict Mode double-mount)
    if (previousSearchText.current === searchText) {
      return;
    }
    // Skip debounced call on initial mount when searchText is '' — useFocusEffect already loads data
    if (previousSearchText.current === undefined && searchText === '') {
      previousSearchText.current = '';
      return;
    }
    previousSearchText.current = searchText;
    async function runSearch(txt: string) {
      setIsLoading(true);
      await debouncedApiCall(txt);
      setIsLoading(false);
    }
    runSearch(searchText);
  }, [searchText]);

  const joinFacility = async (id: number) => {
    setIsJoining(true);
    try {
      const res = await joinFacilityAction({ id });
      if (res) {
        await fetchData();
        setIsModal(true);
      }
    } catch {
    } finally {
      setIsJoining(false);
    }
  };

  const onRequestHandler = async (item: GetClubsResType) => {
    const user = userClubs?.find(x => x.facilityId == item.id);
    setSelectedItem(item);
    if (user?.confirmed === 1) {
      setIsJoining(true);
      let facility = await getFacilityAction(item?.id);
      setClubInfo(facility);
      setIsJoining(false);
      return navigation.navigate('MyTabs');
    } else if (user?.confirmed === 0 || user?.confirmed === 2) {
      return;
    } else if (item?.autoJoin === 1) {
      await joinFacility(item.id);
    } else if (item?.autoJoin === 0) {
      await joinFacility(item.id);
    }
  };

  const onPressModalBtn = async () => {
    if (selectedItem?.autoJoin === 0) {
      setIsModal(false);
    } else {
      let facility = await getFacilityAction(selectedItem?.id);
      setClubInfo(facility);
      setIsModal(false);
      navigation.navigate('MyTabs');
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={globalStyles.container}>
          <RectButton
            hitSlop={20}
            onPress={() => {
              trigger('impactHeavy');

              /* let sound = new Sound('fail.mp3', Sound.MAIN_BUNDLE, err => {
                if (err) {
                  console.log('error', err);
                }
                sound.setVolume(1);
                sound.setPan(1);
                sound.stop(()=>{

                
                sound.play(success => {
                  console.log('success', success);
                });
              })
              }); */

              navigation.navigate('ProfileScreen');
            }}
            style={{
              width: 40,
              height: 40,
              position: 'absolute',
              borderRadius: 100,
              top: 8,
              right: 16,
              zIndex: 99999999,
            }}>
            {userInfo?.profileImage ? (
              <FastImage
                style={{ width: 40, height: 40, borderRadius: 100 }}
                source={{ uri: userInfo?.profileImage }}
              />
            ) : (
              <ProfilePlaceholder width={40} height={40} />
            )}
          </RectButton>
          {selectedItem ? (
            <JoinClubModal
              isVisible={isModal}
              clubName={selectedItem.name}
              onPressBtn={onPressModalBtn}
              onClose={() => setIsModal(false)}
              isPrivate={selectedItem?.autoJoin === 0}
            />
          ) : (
            <></>
          )}

          <View style={styles.logoContainer}>
            <LogoSvg />
            <Text style={styles.logoTxt}>{t('find_your_club')}</Text>
          </View>

          <View style={{ marginTop: normalize(24) }}>
            <SimpleInput
              value={searchText}
              leftIcon={<SearchSvg />}
              placeholder={t('search_for_club')}
              onChangeText={val => setSearchText(val)}
            />
          </View>

          {!isLoading ? (
            <FlatList
              data={searchData?.slice()}
              ItemSeparatorComponent={() => {
                return <View style={globalStyles.line} />;
              }}
              refreshControl={
                <RefreshControl refreshing={isLoading} onRefresh={fetchData} />
              }
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ backgroundColor: colors.background }}
              renderItem={({ item }) => {
                return (
                  <ClubCard
                    item={item}
                    isLoading={isJoining}
                    seletedId={selectedItem?.id}
                    onButtonPress={onRequestHandler}
                  />
                );
              }}
              ListEmptyComponent={() => {
                return isEmpty ? (
                  <View style={globalStyles.emptyContainer}>
                    <Text style={globalStyles.emptyTxt}>
                      {t('club_empty_text')}
                    </Text>
                  </View>
                ) : (
                  <></>
                );
              }}
            />
          ) : (
            <Spinner color={myColors.primary} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default FindClubScreen;
