import {
  ActivityIndicator,
  Pressable,
  StyleSheet,

  View,
} from 'react-native';
import React, {useEffect, useState} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import ROW from '../../components/ROW';
import {myColors} from '../../constants/theme';
import TitleText from '../../components/TitleText';
import {normalize} from '../../utils/responsive';
import {ShadowedView} from 'react-native-fast-shadow';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {useAppSelector} from '../../redux/hooks';
import moment from 'moment';
import {FlatList, ScrollView} from 'react-native-gesture-handler';
import {getUserPassHistory} from '../../services/V1/actions';
import MyHeader from '../../components/MyHeader';
import {useNavigation} from '@react-navigation/native';
import GuestPassPackageComponent from '../../components/GuestPassPackageComponent';
import GuestPassLogo from '../../assets/icons/svg/GuestPassLogo';
import DateField from '../../components/DateField';
import {ProgramCalendarSvg} from '../../assets/icons';

const RenderItem = ({item, index}) => {
  const navigation = useNavigation();
  return (
    <ROW style={{gap: 8}}>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Date & time:{' '}
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {moment(item?.createdAt).format('MM/DD/YYYY - HH:mm')}
          </TitleText>
        </ROW>
      </ROW>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Number:
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {item?.type == 1 ? '+' : '-'}
            {item?.count}
          </TitleText>
        </ROW>
      </ROW>
      <ROW row aligncenter justifybetween>
        <ROW bg={myColors['neutral99']} p={4} h={32}>
          <TitleText
            size={normalize(14)}
            weight={400}
            color={myColors['neutral40']}>
            Total:
          </TitleText>
        </ROW>
        <ROW>
          <TitleText
            size={normalize(14)}
            weight={700}
            color={myColors['neutral40']}>
            {item?.total != null && !isNaN(Number(item.total))
              ? `$${Number(item.total).toFixed(2)}`
              : '-'}
          </TitleText>
        </ROW>
      </ROW>
      {item?.reservation && (
        <ROW row aligncenter justifybetween>
          <ROW p={4} h={32}>
            <Pressable
              onPress={() => {
                navigation.navigate('ReserveInfo', {id: item?.reservation?.id});
              }}>
              <TitleText
                size={normalize(14)}
                weight={700}
                color={myColors['primary']}>
                {item?.reservation
                  ? moment(item?.reservation?.startTime).format(
                      'MMM D, YYYY HH:mm',
                    ) + moment(item?.reservation?.endTime).format(' - HH:mm')
                  : ''}
              </TitleText>
            </Pressable>
          </ROW>
          <ROW>
            {item?.reservation ? (
              <ROW onClick={() => setShowPlayers(true)} row aligncenter>
                {item?.reservation?.guests?.slice(0, 5)?.map((x, i) => {
                  return (
                    <ROW key={i} ml={-16} bw={3} bc={'#fff'} br={100}>
                      <ProfilePlaceholder width={40} height={40} />
                    </ROW>
                  );
                })}
              </ROW>
            ) : null}
          </ROW>
        </ROW>
      )}
    </ROW>
  );
};
const GuestPass = ({navigation}) => {
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userInfo, userClubs, userMemberships} = useAppSelector(
    state => state.userReducer,
  );
  const club = userClubs.find(x => x.facilityId == clubInfo.id);
  const [membershipInfo, setMembershipInfo] = useState(
    userMemberships?.find(
      x => x.membership.facilityMembership.facilityId == clubInfo?.id,
    )?.endTime > moment().unix()
      ? userMemberships?.find(
          x => x.membership.facilityMembership.facilityId == clubInfo?.id,
        )?.membership?.facilityMembership
      : null,
  );
  const [passDiscount, setPassDiscount] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<any[]>([]);
  const [date, setDate] = useState('');
  const total = club?.passCount;
  const passPrice = +membershipInfo?.guestPassPrice || 0;

  useEffect(() => {
    if (clubInfo) {
      try {
        const pd = clubInfo?.passDiscount && JSON.parse(clubInfo?.passDiscount);
        setPassDiscount(Array.isArray(pd) ? pd : []);
      } catch {
        setPassDiscount([]);
      }
    }
  }, [clubInfo]);

  const getData = async () => {
    setIsLoading(true);
    try {
      const res = await getUserPassHistory({
      p: 0,
      t: 100,
      sb1: 'usr_pass.created_at',
      so1: 'gt',
      s1: date,
      sb2: 'usr_pass.userId',
      s2: userInfo?.id,
      ob: 'usr_pass.id',
      o: 'd',
      clubId: clubInfo?.id,
    });
      setData(res?.data ?? []);
    } catch {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    getData();
  }, [date]);

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: '#fff'}}>
      <MyHeader icon title="Guest Passes" profile />
      <ScrollView>
        <ROW
          m={normalize(16)}
          p={normalize(12)}
          style={{gap: 16}}
          bg={myColors['neutral99']}
          bc={myColors['primary95']}
          bw={1}
          br={normalize(4)} row>
            <GuestPassLogo />
            <ROW flex>
          <ROW row style={{gap: 4}} aligncenter>
            <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
            <TitleText
              weight={600}
              color={myColors['neutral40']}
              size={normalize(16)}>
              Guest Passes:
            </TitleText>
            <ShadowedView 
            style={{
              marginLeft:4,
              marginBottom:4,
              shadowColor:'#1B7C6429',
              shadowOffset:{width:0,height:2},
              shadowOpacity:10,
              shadowRadius:10,
              width:40,
              height:36,
              backgroundColor:'#EAFAF6',
              alignItems:'center',
              justifyContent:'center'
            }}
            >

            <TitleText
              weight={700}
              size={normalize(16)}
              color={myColors['success40']}>
              {total}
            </TitleText>
            </ShadowedView>
          </ROW>
          <ROW >
            <TitleText numberOfLines={100}>
            {`The guest passes you buy`} <TitleText weight={700}>{`don't expire`}</TitleText>{`, so you can use them at your convenience.`}
            </TitleText>
          </ROW>
          </ROW>
        </ROW>
        <ROW p={16}>
          <FlatList
            data={passDiscount}
            ItemSeparatorComponent={() => <View className="h-4"></View>}
            
            renderItem={({item: y}) => {
              return (
                <GuestPassPackageComponent
                  getData={getData}
                  passPrice={passPrice}
                  y={y}
                />
              );
            }}
          />
        </ROW>
        <ROW p={normalize(16)}>
          <ROW mb={28}>
            <TitleText
              size={normalize(16)}
              weight={700}
              color={myColors['neutral']}>
              Guest Pass History
            </TitleText>
          </ROW>
          <ROW mb={16}>
            <DateField
              value={date}
              onChange={setDate}
              placeholder="mm/dd/yyyy"
              labelInside
              label="Date"
              icon={<ProgramCalendarSvg width={normalize(16)} height={normalize(16)} />}
            />
          </ROW>
          {isLoading ? (
            <ActivityIndicator />
          ) : (
            <FlatList
              data={data}
              ItemSeparatorComponent={() => (
                <ROW h={1} w={'100%'} bg={myColors['neutral95']} mv={16}></ROW>
              )}
              removeClippedSubviews
              ListEmptyComponent={() => (
                <ROW aligncenter justifycenter h={200}>
                  <TitleText>No Pass History</TitleText>
                </ROW>
              )}
              keyExtractor={item => String(item.id)}
              renderItem={({item, index}) => (
                <RenderItem item={item} index={index} />
              )}
            />
          )}
        </ROW>
      </ScrollView>
    </SafeAreaView>
  );
};

export default GuestPass;

const styles = StyleSheet.create({});
