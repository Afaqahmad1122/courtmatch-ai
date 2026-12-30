import commonStyles from './style';
import { PlusSvg } from '../../assets/icons';
import Spinner from '../../components/Spinner';
import { useTranslation } from 'react-i18next';
import MyHeader from '../../components/MyHeader';
import { myColors } from '../../constants/theme';
import React, { useEffect, useState } from 'react';
import { normalize } from '../../utils/responsive';
import { useAppSelector } from '../../redux/hooks';
import { ScreenProp } from '../../navigation/types';
import SelectClubCard from '../../components/SelectClubCard';
import { GetClubsResType } from '../../services/V1/response';
import { setClubInfo } from '../../redux/actions/clubActions';
import { setIsLoading } from '../../redux/actions/generalActions';
import { useNavigation } from '@react-navigation/native';
import { lightTheme } from '../../constants/theme';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFacilityAction, getUserFacilitiesAction } from '../../services/V1/actions';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useGlobalStyles, useLanguageStyles } from '../../constants/golobalStyle';

const Clubs = () => {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();
  const { userClubs, familyLogin } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { isLoading } = useAppSelector(state => state.generalReducer);
  const [data, setData] = useState<GetClubsResType[]>([]);

  async function getData(searchText = '') {
    try {
      const response = await getUserFacilitiesAction();
      if (response) {
        const filteredData = response.filter((item: GetClubsResType) => {
          const user = userClubs.find(x => x.facilityId == item.id);
          const { admin, confirmed } = user || {};
          return confirmed === 1;
        });
        setData(filteredData);
      }
    } catch (error) {
      console.error('Failed to fetch user facilities:', error);
    }
  }



  useEffect(() => {
    async function fetchData() {
      setIsLoading(true);
      await getData();
      setIsLoading(false);
    }
    fetchData();
  }, []);

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      {/* <StatusBar hidden={false} barStyle={'dark-content'} backgroundColor={'#FFF'} translucent={false} /> */}

      <MyHeader title={t('clubs')} icon="back" />

      <View style={{ flex: 1 }}>
        {!isLoading ? (
          <FlatList
            data={data}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingTop: normalize(16),
              paddingBottom: normalize(70),
              backgroundColor: colors.background,
            }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item, index }) => {
              return (
                <SelectClubCard
                  onPress={async () => {
                    if (familyLogin?.facilityId) return;
                    let facility = await getFacilityAction(item?.id);
                    setClubInfo(facility);
                  }}
                  item={item}
                  index={index}
                  clubInfoId={clubInfo?.id}
                />
              );
            }}
            ListFooterComponent={() => {
              return (
                <Pressable
                  onPress={() => navigation.navigate('FindClub')}
                  style={[
                    commonStyles.addContainer,
                    { flexDirection: langStyle.flexDirection },
                  ]}>
                  <PlusSvg
                    color={myColors.primary}
                    style={{ marginStart: normalize(8) }}
                  />
                  <Text
                    style={[commonStyles.addTxt, { fontSize: normalize(14) }]}>
                    {t('add_new_club')}
                  </Text>
                </Pressable>
              );
            }}
          />
        ) : (
          <Spinner color={myColors.primary} />
        )}
      </View>
    </SafeAreaView>
  );
};

export default Clubs;
