import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {FlatList} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import FastImage from '@d11/react-native-fast-image';

import ROW from '../../components/ROW';
import {BackSvg} from '../../assets/icons';
import TitleText from '../../components/TitleText';
import Input from '../../components/TextInput';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import componentStyles from '../../components/style';
import {normalize} from '../../utils/responsive';
import {myColors} from '../../constants/theme';
import font from '../../constants/font.style';
import {searchUsersAction} from '../../services/V1/actions';
import {applyImpersonation} from '../../utils/impersonate';

const Impersonate = ({navigation}: any) => {
  const {t} = useTranslation();
  const [searchText, setSearchText] = useState('');
  const [searchData, setSearchData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setIsLoading(true);
      try {
        const res = await searchUsersAction({query: searchText});
        const rows: any[] = res?.data ?? res ?? [];
        if (!cancelled) {
          setSearchData(Array.isArray(rows) ? rows : []);
        }
      } catch (error) {
        console.error('Impersonate search error:', error);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    const delay = setTimeout(loadData, searchText ? 500 : 0);
    return () => {
      cancelled = true;
      clearTimeout(delay);
    };
  }, [searchText]);

  const startImpersonation = async (item: any) => {
    if (!item?.email || submittingId) {
      return;
    }
    setSubmittingId(item.id);
    try {
      const facility = await applyImpersonation(item.email);
      navigation.reset({
        index: 0,
        routes: [{name: facility ? 'MyTabs' : 'FindClub'}],
      });
    } catch (e) {
      console.error('Impersonate start error:', e);
      setSubmittingId(null);
    }
  };

  const renderItem: ListRenderItem<any> = ({item}) => (
    <Pressable
      disabled={!!submittingId}
      onPress={() => startImpersonation(item)}
      style={styles.itemContainer}>
      <View style={styles.itemLeft}>
        {item?.profileImage ? (
          <FastImage source={{uri: item.profileImage}} style={styles.playerImg} />
        ) : (
          <View style={styles.playerImg}>
            <ProfilePlaceholder width={48} height={48} />
          </View>
        )}
        <View style={{flexShrink: 1}}>
          <Text style={componentStyles.text14reg40}>
            {item.firstName} {item.lastName}
          </Text>
          <Text style={styles.emailText}>{item.email}</Text>
        </View>
      </View>
      {submittingId === item.id && <ActivityIndicator color={myColors.primary} />}
    </Pressable>
  );

  return (
    <SafeAreaView style={{flex: 1}}>
      <ROW row aligncenter h={32} bg={'#fff'}>
        <Pressable
          style={{marginHorizontal: 16}}
          onPress={() => navigation.goBack()}>
          <BackSvg />
        </Pressable>
        <ROW ml={10} flex>
          <TitleText>{t('impersonate') || 'Impersonate'}</TitleText>
        </ROW>
      </ROW>

      <ROW p={16} flex>
        <Input
          value={searchText}
          onChangeText={setSearchText}
          placeholder={t('search') || 'Search name or email'}
          placeholderTextColor={myColors.neutral}
          isSearch
          style={{
            flex: 1,
            height: normalize(48),
            color: myColors.neutral30,
          }}
        />

        <FlatList
          data={searchData}
          renderItem={renderItem}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          keyExtractor={item => String(item.id)}
          ItemSeparatorComponent={() => (
            <ROW h={1} w={'100%'} bg={'#EFF1F6'} mv={12} />
          )}
          contentContainerStyle={{paddingTop: 8, paddingBottom: 0}}
          ListEmptyComponent={() =>
            !isLoading ? (
              <View>
                <Text style={styles.emptyText}>
                  {t('search_for_a_member') || 'Search for a user'}
                </Text>
              </View>
            ) : (
              <ROW h={200} aligncenter justifycenter>
                <ActivityIndicator />
              </ROW>
            )
          }
        />
      </ROW>
    </SafeAreaView>
  );
};

export default Impersonate;

const styles = StyleSheet.create({
  itemContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: normalize(50),
    justifyContent: 'space-between',
  },
  itemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  playerImg: {
    borderRadius: 90,
    width: normalize(48),
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  emailText: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 10,
    textAlign: 'center',
    color: myColors.neutral30,
  },
});
