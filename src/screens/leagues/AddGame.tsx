import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TouchableHighlight,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useRef, useState } from 'react';
import BottomSheetModalLayout from '../../components/BottomSheetModalLayout';
import MultiSelected from '../../components/modal/MultiSelected';
import { PlusSvg, TrashSvg } from '../../assets/icons';

import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import MyHeader from '../../components/MyHeader';
import { useGlobalStyles } from '../../constants/golobalStyle';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import {
  ScrollView,
  TextInput,
  TouchableOpacity,
} from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import { addLeagueScoreAction } from '../../services/V1/actions';
import { useNavigation } from '@react-navigation/native';
import { myColors } from '../../constants/theme';
import FastImage from '@d11/react-native-fast-image';

const RenderItem = ({ item: x, index, setSets, sets }) => {
  return (
    <KeyboardAvoidingView behavior="height">
      <View
        key={x.id}
        className="px-12 pt-6 items-center justify-center flex flex-row w-full">
        <TextInput
          onChangeText={e => {
            console.log(e);

            if (!/^(\d+)?$/.test(e)) {
              return;
            }
            let x = [...sets];
            let y = x[index];

            y.you = e;
            if (e == y.opponent) {
              y.error = true;
            } else {
              y.error = false;
            }
            x[index] = y;
            setSets(x);

            let l = x[x.length - 1];

            /* if (l.you != "" || l.opponent != "") {
            x.push({ id: generateUUID(), you: "", opponent: "" });
          } */
          }}
          keyboardType="number-pad"
          returnKeyType="done"
          value={x.you}
          style={x.error ? { borderColor: 'red', borderWidth: 1 } : {}}
          className={`bg-neutral90 w-[72px] h-[48px] ${x.error ? 'border-error' : 'border-neutral80'
            } text-center border-1 rounded text-black`}
        />
        {index > 0 ? (
          <Pressable
            onPress={() => {
              if (sets.length > 1 && index > 0) {
                let x = sets.slice();

                x = x?.filter((x, _) => _ != index);

                setSets(x);
              }
            }}>
            <View className="bg-[#FCEEEE] mx-8 w-[48px] h-[48px] flex items-center justify-center rounded">
              <TrashSvg />
            </View>
          </Pressable>
        ) : (
          <View className="bg-transparent mx-8 w-[48px] h-[48px] flex items-center justify-center rounded"></View>
        )}

        <TextInput
          onChangeText={e => {
            if (!/^(\d+)?$/.test(e)) {
              return;
            }
            let x = [...sets];
            let y = x[index];

            y.opponent = e;
            if (e == y.you) {
              y.error = true;
            } else {
              y.error = false;
            }
            x[index] = y;
            setSets(x);
            let l = x[x.length - 1];

            /* if (l.you != "" || l.opponent != "") {
            x.push({ id: generateUUID(), you: "", opponent: "" });
          } */
          }}
          keyboardType="number-pad"
          returnKeyType="done"
          value={x?.opponent}
          style={x.error ? { borderColor: 'red', borderWidth: 1 } : {}}
          className={`bg-neutral90 w-[72px] h-[48px] ${x.error ? 'border-error' : 'border-neutral80'
            } text-center border-1 rounded text-black`}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const AddGame = ({ route }) => {
  const navigation = useNavigation();
  const leagueItem = route.params.leagueItem;
  const globalStyles = useGlobalStyles();
  const [openTeam1, setOpenTeam1] = useState(false);
  const [openTeam2, setOpenTeam2] = useState(false);
  const [selected, setSelected] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchData = route.params.fetchData;
  const userdata = route.params.userdata;
  const users = leagueItem.userEvents;

  const league = leagueItem;

  const [team1, setTeam1] = useState([]);
  const [team2, setTeam2] = useState([]);

  const [activeTeam, setActiveTeam] = useState('');

  const [sets, setSets] = useState([
    { id: Math.random(), you: '', opponent: '' },
    { id: Math.random(), you: '', opponent: '' },
    { id: Math.random(), you: '', opponent: '' },
  ]);
  const [you, setYou] = useState(0);
  const [opponent, setOpponent] = useState(0);
  const youRef = useRef(null);

  const capacity = leagueItem?.teamSize;

  const submitScore = async () => {
    setIsLoading(true);
    if (team1.length <= 0 || team2.length <= 0) {
      setIsLoading(false);
      return;
    }

    let s1 = sets
      ?.filter(x => x.you.toString() != '' && x.error != true)
      ?.map(x => parseInt(x.you));
    let s2 = sets
      ?.filter(x => x.opponent.toString() != '' && x.error != true)
      ?.map(x => parseInt(x.opponent));
    if (s1.length <= 0 || s2.length <= 0) {
      let setsData = [...sets];
      setsData[0].error = true;

      setSets(setsData);
      setIsLoading(false);
      return;
    }

    console.log('333', s1, s2);
    if (s1.length != s2.length) {
      let setsData = [...sets];
      setsData = setsData?.map(x =>
        (x.you.toString() == '' && x.opponent.toString() != '') ||
          (x.you.toString() != '' && x.opponent.toString() == '')
          ? {
            ...x,
            error: true,
          }
          : x,
      );

      setSets(setsData);
      setIsLoading(false);
      return;
    }

    let payload = {
      id: leagueItem.id,
      data: {
        game: {
          name: 'Team A Vs Team B',
          teams: [
            {
              name: 'Team A',
              userIds: team1,
              score: {
                setData: s1,
              },
            },
            {
              name: 'Team B',
              userIds: team2,
              score: {
                setData: s2,
              },
            },
          ],
        },
      },
    };

    /* await analytics().logEvent('league_game_add_score', {
        userId: userStore.user.userId,
        gameId: id,
    }) */
    const res = await addLeagueScoreAction(payload);
    if (res) {
      Toast.show({
        text2: 'Game added successfully',
        type: 'success',
      });
      setIsLoading(false);
      /* refetch();
      refetchEvents();
      refetchScoreboard(); */
      fetchData();
      navigation.goBack();
    } else {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={'Add a played game'} icon="back" />

      <View className="w-full mb-3 p-4 items-center">
        <View className="flex flex-col items-center justify-center w-full">
          <View className="flex flex-row items-center justify-around mt-4 px-0 sm:px-4 pb-4 w-full">
            <Pressable
              onPress={() => {
                setSelected(team1);
                setActiveTeam('team1');
                setOpenTeam1(!openTeam1);
                setOpenTeam2(false);
              }}>
              <View className="flex items-center justify-center py-5 bg-white border-neutral80 border-[1px] w-[156px] h-[112px] rounded">
                <View className="flex items-center justify-center rounded-2xl mb-2 ">
                  {team1?.length > 0 ? (
                    <>
                      {team1?.length > 1 ? (
                        <View className="flex flex-col items-center justify-center gap-1">
                          <View className="flex flex-row items-center justify-center gap-1">
                            {team1?.map(x => {
                              const user = x?.id ? userdata(x.id) : userdata(x);
                              return (
                                <View key={x.id}>
                                  {user?.profileImage ? (
                                    <FastImage
                                      style={{
                                        borderRadius: 22,
                                        width: 40,
                                        height: 40,
                                      }}
                                      src={user.profileImage}
                                    />
                                  ) : (
                                    <ProfilePlaceholder
                                      width={40}
                                      height={40}
                                    />
                                  )}
                                </View>
                              );
                            })}
                          </View>

                          {team1?.map(x => {
                            const user = x?.id ? userdata(x.id) : userdata(x);
                            return (
                              <View>
                                <Text className="text-[#505050] text-xs">
                                  {user?.firstName}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : (
                        <>
                          {team1?.map(x => {
                            const user = x?.id ? userdata(x.id) : userdata(x);
                            return (
                              <View
                                key={x.id}
                                className="flex flex-col items-center justify-center">
                                {user?.profileImage ? (
                                  <FastImage
                                    style={{
                                      borderRadius: 22,
                                      width: 40,
                                      height: 40,
                                    }}
                                    src={user.profileImage}
                                  />
                                ) : (
                                  <ProfilePlaceholder width={40} height={40} />
                                )}
                                <View>
                                  <View>
                                    <Text className="text-[#505050] text-xs">
                                      {user?.firstName}
                                    </Text>
                                  </View>
                                </View>
                              </View>
                            );
                          })}
                        </>
                      )}
                    </>
                  ) : (
                    <View className="pointer bg-neutral95 w-[40px] h-[40px] flex items-center justify-center rounded-full">
                      <PlusSvg />
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
            <Pressable
              onPress={() => {
                setSelected(team2);
                setActiveTeam('team2');
                setOpenTeam2(!openTeam2);
                setOpenTeam1(false);
              }}>
              <View className="flex items-center justify-center py-5 bg-white rounded border-neutral80 border-[1px] w-[156px] h-[112px]">
                <View className="flex items-center justify-center rounded-2xl mb-2 ">
                  {team2?.length > 0 ? (
                    <>
                      {team2?.length > 1 ? (
                        <View className="flex flex-col items-center justify-center gap-1">
                          <View className="flex flex-row items-center justify-center gap-1">
                            {team2?.map(x => {
                              const user = x?.id ? userdata(x.id) : userdata(x);
                              return (
                                <View key={x.id}>
                                  {user?.profileImage ? (
                                    <FastImage
                                      style={{
                                        borderRadius: 22,
                                        width: 40,
                                        height: 40,
                                      }}
                                      src={user.profileImage}
                                    />
                                  ) : (
                                    <ProfilePlaceholder
                                      width={40}
                                      height={40}
                                    />
                                  )}
                                </View>
                              );
                            })}
                          </View>
                          {team2?.map(x => {
                            const user = x?.id ? userdata(x.id) : userdata(x);
                            return (
                              <View>
                                <Text className="text-[#505050] text-xs">
                                  {user?.firstName}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : (
                        <>
                          {team2?.map(x => {
                            const user = x?.id ? userdata(x.id) : userdata(x);
                            return (
                              <View
                                key={x.id}
                                className="flex flex-col items-center justify-center">
                                {user?.profileImage ? (
                                  <FastImage
                                    style={{
                                      borderRadius: 22,
                                      width: 40,
                                      height: 40,
                                    }}
                                    src={user.profileImage}
                                  />
                                ) : (
                                  <ProfilePlaceholder width={40} height={40} />
                                )}
                                <View>
                                  <View>
                                    <Text className="text-[#505050] text-xs">
                                      {user?.firstName}
                                    </Text>
                                  </View>
                                </View>
                              </View>
                            );
                          })}
                        </>
                      )}
                    </>
                  ) : (
                    <View className="pointer bg-neutral95 w-[40px] h-[40px] flex items-center justify-center rounded-full">
                      <PlusSvg />
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          </View>
          {openTeam1 || openTeam2 ? (
            <View className="h-[470px] w-full px-4">
              <ScrollView

              //className="divide-y-1 space-y-3 mt-0 min-h-[180px] overflow-scroll h-[400px] pb-4"
              >
                {users
                  .filter(x =>
                    activeTeam == 'team1'
                      ? !team2.includes(x.userId)
                      : !team1.includes(x.userId),
                  )
                  ?.map(x => {
                    const u = userdata(x.userId);
                    let active = selected.filter(y => y == x.userId).length > 0;
                    return (
                      <>
                        <TouchableOpacity
                          onPress={e => {
                            let g = [...selected];
                            if (active) {
                              g = g.filter(y => y != x.userId);
                            } else {
                              if (selected.length > capacity - 1) {
                              } else {
                                g.push(x.userId);
                              }
                            }
                            setSelected(g);
                          }}>
                          <View
                            key={x.userId}
                            className="flex flex-row justify-start items-center pt-2 w-full">
                            <Checkbox checked={active} />
                            <View className="flex flex-row justify-center items-center gap-2 ml-2">
                              {u?.profileImage ? (
                                <FastImage
                                  width={40}
                                  height={40}
                                  className="w-[40px] h-[40px] rounded-full object-cover"
                                  source={{
                                    uri: u.profileImage,
                                  }}
                                />
                              ) : (
                                <ProfilePlaceholder width={40} height={40} />
                              )}
                              <View>
                                <Text className="text-sm font-semibold text-[#505050]">
                                  {u?.firstName}
                                </Text>
                              </View>
                            </View>
                          </View>
                        </TouchableOpacity>
                        <View
                          style={{
                            width: '100%',
                            height: 1,
                            backgroundColor: '#cecece',
                            marginTop: 8,
                          }}></View>
                      </>
                    );
                  })}
              </ScrollView>
              <Button
                className="mt-6"
                onPress={() => {
                  if (activeTeam == 'team1') {
                    setTeam1(selected);
                    setOpenTeam1(false);
                  } else {
                    setTeam2(selected);
                    setOpenTeam2(false);
                  }
                }}
                title="Add"
              />
            </View>
          ) : (
            <View>
              <View className="overflow-scroll h-[350px] sm:h-[350px] sm:max-h-[500px]">
                <ScrollView>
                  {sets?.map((x, i) => {
                    return (
                      <RenderItem
                        key={i}
                        item={x}
                        index={i}
                        sets={sets}
                        setSets={setSets}
                      />
                    );
                  })}
                </ScrollView>
              </View>

              <Pressable
                onPress={() => {
                  let s = [...sets];
                  s.push({ id: Math.random(), you: '', opponent: '' });
                  setSets(s);
                }}
                className=" flex flex-row items-center justify-center gap-2 text-center mt-2 mb-5">
                <PlusSvg stroke={myColors.primary} />
                <Text className="text-primary">Add new set</Text>
              </Pressable>
              <View className="flex">
                <Button
                  disabled={isLoading}
                  isLoading={isLoading}
                  onPress={() => submitScore()}
                  title="Submit"
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default AddGame;

const styles = StyleSheet.create({});
