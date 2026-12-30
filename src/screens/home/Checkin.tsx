import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { useAppSelector } from '../../redux/hooks';
import { SafeAreaView } from 'react-native-safe-area-context';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import QRCode from 'react-native-qrcode-svg';
import QRCodeStyled from 'react-native-qrcode-styled';
import Plus from '../../assets/icons/svg/Plus';
import Input from '../../components/TextInput';
import { BackSvg, ChevronRightSvg, TrashSvg } from '../../assets/icons';
import {
  BaseButton,
  BorderlessButton,
  FlatList,
  RectButton,
  ScrollView,
  TouchableOpacity,
} from 'react-native-gesture-handler';
import {
  checkinClubAction,
  getFacilityAction,
  getFacilityMemberAction,
} from '../../services/V1/actions';
import { setClubInfo } from '../../redux/actions/clubActions';
import Sound from 'react-native-sound';
import FastImage from '@d11/react-native-fast-image';
//Sound.setCategory('Playback');
Sound.setActive(true);
Sound.setCategory('MultiRoute');
Sound.setMode('Default');

const Checkin = ({ route, navigation }) => {
  const { userInfo, userClubs } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const [isLoading, setIsLoading] = useState(false);
  const id = route.params?.id;
  const userId = route.params?.userId ?? userInfo?.userId;

  const [checkedin, setCheckedin] = useState(false);

  const guestsList = route.params?.guests;
  const [guests, setGuests] = useState([]);
  useEffect(() => {
    if (guestsList) {
      let t = guestsList?.split(',').map(x => ({
        id: generateUUID(),
        name: x.split(':')[0],
        phone: x.split(':')[1],
      }));
      setGuests(t);
    }
  }, [guestsList]);

  const [member, setMember] = useState(null);
  const [memberInfo, setMemberInfo] = useState(null);

  const getClubMember = async () => {
    const member = await getFacilityMemberAction({
      clubId: id ?? clubInfo?.id,
      userId,
    });
    setMember(member?.data?.find(x => x.userId == userId));
    setMemberInfo(member?.config?.userInfo?.find(x => x.id == userId));
    if (id && id == clubInfo?.id) {
      if (guests?.length <= 0 && guestsList == '') {
        checkinFunction();
      }
    } else if (id && id != clubInfo?.id) {
      try {
        let sound = new Sound('fail.mp3', Sound.MAIN_BUNDLE, err => {
          if (err) {
            console.log('error', err);
            return;
          }
          sound.setVolume(1);
          sound.setPan(1);
          sound.stop(() => {
            sound.play(success => {
              console.log('success', success);
            });
          });
        });
      } catch (err) {
        console.log('sound error', err);
      }
      setTimeout(() => {
        navigation.goBack();
      }, 3000);
    }
  };
  useEffect(() => {
    getClubMember();
  }, [userId]);

  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  }

  const checkinFunction = async () => {
    setIsLoading(true);
    /* if (id !== clubInfo?.id) {
      let facility = await getFacilityAction(id);
      setClubInfo(facility);
    } */
    const res = await checkinClubAction({
      clubId: id,
      userId: userId != userInfo?.userId ? userId : null,
      guests,
    });
    setIsLoading(false);
    if (res?.status.toString().startsWith(2)) {
      try {
        let sound = new Sound('success.mp3', Sound.MAIN_BUNDLE, err => {
          if (err) {
            console.log('error', err);
            return;
          }
          sound.setVolume(1);
          sound.setPan(1);
          sound.stop(() => {
            sound.play(success => {
              console.log('success', success);
            });
          });
        });
      } catch (err) {
        console.log('sound error', err);
      }
      if (id) {
        setCheckedin(true);
        setTimeout(() => {
          navigation.goBack();
        }, 3000);
      }
      //navigation.goBack();
    }
  };

  if (id && id != clubInfo?.id) {
    return (
      <SafeAreaView style={{ backgroundColor: myColors.white, flex: 1 }}>
        <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
        <View
          style={{
            position: 'absolute',
            top: Platform.OS == 'ios' ? 32 : 0,
            left: 0,
            right: 0,
            zIndex: 99999,
            alignItems: 'center',
            backgroundColor: myColors.white,
            height: 80,
            justifyContent: 'center',
            borderRadius: 16,
            borderTopRightRadius: 0,
            borderTopLeftRadius: 0,
          }}>
          <RectButton
            hitSlop={20}
            onPress={() => {
              navigation.goBack();
            }}
            style={{
              borderRadius: 100,
              position: 'absolute',
              left: 16,
              transform: [{ rotate: '180deg' }],
            }}>
            <BackSvg />
          </RectButton>
          <Text
            style={{
              fontFamily: font[800],
              color: myColors.error40,
              fontSize: 20,
            }}>
            Checked-In!
          </Text>
        </View>
        <ScrollView
          automaticallyAdjustKeyboardInsets={true}
          contentContainerStyle={{ paddingVertical: 64 }}
          style={{ backgroundColor: myColors.error40 }}>
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <View style={{ alignItems: 'center' }}>
              {memberInfo?.profileImage ? (
                <FastImage
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    borderColor: '#fff',
                    borderRadius: 300,
                    marginBottom: 22,
                  }}
                  source={{ uri: memberInfo?.profileImage }}
                />
              ) : (
                <View
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    backgroundColor: '#fff',
                    borderColor: '#fff',
                    borderRadius: 200,
                    marginBottom: 22,
                  }}>
                  <ProfilePlaceholder width={200} height={200} />
                </View>
              )}
              <Text
                style={{
                  fontFamily: font[700],
                  fontSize: 20,
                  color: myColors.white,
                }}>
                {memberInfo?.firstName}
              </Text>
            </View>
            <View
              style={{
                marginTop: 100,
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
              }}>
              <Text
                style={{ fontFamily: font[700], fontSize: 16, color: '#fff' }}>
                Invalid Qr code
              </Text>
            </View>
            {guests?.length > 0 ? (
              <View style={{ marginTop: 100 }}>
                <Text
                  style={{ fontFamily: font[700], fontSize: 16, color: '#fff' }}>
                  Guests
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 8,
                  }}>
                  {guests?.map(x => {
                    return (
                      <View
                        style={{
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4,
                        }}>
                        <ProfilePlaceholder width={32} height={32} />
                        <Text
                          style={{
                            fontFamily: font[400],
                            fontSize: 14,
                            color: '#fff',
                          }}>
                          {x.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (id && checkedin) {
    return (
      <SafeAreaView style={{ backgroundColor: myColors.white, flex: 1 }}>
        <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
        <View
          style={{
            position: 'absolute',
            top: Platform.OS == 'ios' ? 32 : 0,
            left: 0,
            right: 0,
            zIndex: 99999,
            alignItems: 'center',
            backgroundColor: myColors.white,
            height: 80,
            justifyContent: 'center',
            borderRadius: 16,
            borderTopRightRadius: 0,
            borderTopLeftRadius: 0,
          }}>
          <RectButton
            hitSlop={20}
            onPress={() => {
              navigation.goBack();
            }}
            style={{
              borderRadius: 100,
              position: 'absolute',
              left: 16,
              transform: [{ rotate: '180deg' }],
            }}>
            <BackSvg />
          </RectButton>
          <Text
            style={{
              fontFamily: font[800],
              color: myColors.success30,
              fontSize: 20,
            }}>
            Checked-In!
          </Text>
        </View>
        <ScrollView
          automaticallyAdjustKeyboardInsets={true}
          contentContainerStyle={{ paddingVertical: 64 }}
          style={{ backgroundColor: '#24A685' }}>
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <View style={{ alignItems: 'center' }}>
              {memberInfo?.profileImage ? (
                <FastImage
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    borderColor: '#fff',
                    borderRadius: 300,
                    marginBottom: 22,
                  }}
                  source={{ uri: memberInfo?.profileImage }}
                />
              ) : (
                <View
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    backgroundColor: '#fff',
                    borderColor: '#fff',
                    borderRadius: 200,
                    marginBottom: 22,
                  }}>
                  <ProfilePlaceholder width={200} height={200} />
                </View>
              )}
              <Text
                style={{
                  fontFamily: font[700],
                  fontSize: 20,
                  color: myColors.white,
                }}>
                {memberInfo?.firstName}
              </Text>
            </View>
            <View
              style={{
                marginTop: 100,
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
              }}>
              <FastImage
                source={require('../../assets/success.png')}
                style={{ width: 82, height: 82 }}
              />
              <Text
                style={{ fontFamily: font[700], fontSize: 16, color: '#fff' }}>
                Success
              </Text>
            </View>
            {guests?.length > 0 ? (
              <View style={{ marginTop: 100 }}>
                <Text
                  style={{ fontFamily: font[700], fontSize: 16, color: '#fff' }}>
                  Guests
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 8,
                  }}>
                  {guests?.map(x => {
                    return (
                      <View
                        style={{
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4,
                        }}>
                        <ProfilePlaceholder width={32} height={32} />
                        <Text
                          style={{
                            fontFamily: font[400],
                            fontSize: 14,
                            color: '#fff',
                          }}>
                          {x.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (id) {
    return (
      <SafeAreaView style={{ backgroundColor: myColors.white, flex: 1 }}>
        <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
        <View
          style={{
            position: 'absolute',
            top: Platform.OS == 'ios' ? 32 : 0,
            left: 0,
            right: 0,
            zIndex: 99999,
            alignItems: 'center',
            backgroundColor: myColors.white,
            height: 80,
            justifyContent: 'center',
            borderRadius: 16,
            borderTopRightRadius: 0,
            borderTopLeftRadius: 0,
          }}>
          <RectButton
            hitSlop={20}
            onPress={() => {
              navigation.goBack();
            }}
            style={{
              borderRadius: 100,
              position: 'absolute',
              left: 16,
              transform: [{ rotate: '180deg' }],
            }}>
            <BackSvg />
          </RectButton>
          <Text
            style={{
              fontFamily: font[800],
              color: myColors.primary,
              fontSize: 20,
            }}>
            Club Check-In
          </Text>
        </View>
        <ScrollView
          automaticallyAdjustKeyboardInsets={true}
          contentContainerStyle={{ paddingVertical: 64 }}
          style={{ backgroundColor: myColors.primary }}>
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <View style={{ alignItems: 'center' }}>
              {memberInfo?.profileImage ? (
                <FastImage
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    borderColor: '#fff',
                    borderRadius: 300,
                    marginBottom: 22,
                  }}
                  source={{ uri: memberInfo?.profileImage }}
                />
              ) : (
                <View
                  style={{
                    width: 200,
                    height: 200,
                    borderWidth: 4,
                    backgroundColor: '#fff',
                    borderColor: '#fff',
                    borderRadius: 200,
                    marginBottom: 22,
                  }}>
                  <ProfilePlaceholder width={200} height={200} />
                </View>
              )}
              <Text
                style={{
                  fontFamily: font[700],
                  fontSize: 20,
                  color: myColors.white,
                }}>
                {memberInfo?.firstName}
              </Text>
            </View>
          </View>
          {userId == userInfo?.userId ? (
            <>
              <View style={{ alignItems: 'center', marginTop: 100 }}>
                <Text
                  style={{
                    fontFamily: font[700],
                    fontSize: 16,
                    color: myColors.white,

                    textAlign: 'center',
                  }}>
                  Do you have guests?
                </Text>
                <View
                  style={{ width: '100%', paddingHorizontal: 16, marginTop: 8 }}>
                  <FlatList
                    data={guests}
                    keyExtractor={(item, index) => item.id}
                    ItemSeparatorComponent={() => (
                      <View style={{ height: 8 }}></View>
                    )}
                    renderItem={({ item, index }) => {
                      return (
                        <View style={{ gap: 8 }} key={item.id}>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <Input
                              placeholder="Name"
                              value={item.name}
                              containerStyle={{ flex: 1 }}
                              onChangeText={e => {
                                let info = item;
                                info.name = e;
                                let guestsList = [...guests];
                                guestsList[index] = info;
                                setGuests(guestsList);
                              }}
                            />
                            <TouchableOpacity
                              onPress={() => {
                                const guestsList = guests.filter(
                                  x => x.id != item.id,
                                );
                                setGuests(guestsList);
                              }}
                              style={{
                                backgroundColor: myColors.error95,
                                width: 55,
                                height: 55,
                                borderRadius: 4,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                              <TrashSvg />
                            </TouchableOpacity>
                          </View>
                          <Input
                            keyboardType="number-pad"
                            value={item.phone}
                            placeholder="Phone number"
                            onChangeText={e => {
                              let info = item;
                              info.phone = e;
                              let guestsList = [...guests];
                              guestsList[index] = info;
                              setGuests(guestsList);
                            }}
                          />
                        </View>
                      );
                    }}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => {
                    const guestsList = [...guests];
                    guestsList.push({ id: generateUUID(), name: '', phone: '' });
                    setGuests(guestsList);
                  }}
                  style={{
                    flexDirection: 'row',
                    gap: 4,
                    marginTop: 8,
                    backgroundColor: myColors.primary99,
                    height: 48,
                    borderRadius: 4,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 16,
                  }}>
                  <Plus />
                  <Text
                    style={{
                      fontFamily: font[700],
                      fontSize: 14,
                      color: myColors.primary,

                      textAlign: 'center',
                    }}>
                    Add a guest
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : null}
          {guests.length > 0 && userId != userInfo?.userId ? (
            <>
              <View style={{ alignItems: 'center', marginTop: 100 }}>
                <Text
                  style={{
                    fontFamily: font[700],
                    fontSize: 16,
                    color: myColors.white,

                    textAlign: 'center',
                  }}>
                  Guests
                </Text>
                <View
                  style={{ width: '100%', paddingHorizontal: 16, marginTop: 8 }}>
                  <FlatList
                    data={guests}
                    keyExtractor={(item, index) => item.id}
                    ItemSeparatorComponent={() => (
                      <View style={{ height: 8 }}></View>
                    )}
                    renderItem={({ item, index }) => {
                      return (
                        <View
                          style={{
                            flexDirection: 'row',
                            backgroundColor: myColors.primary99,
                            height: 48,
                            borderRadius: 4,
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 12,
                          }}
                          key={item.id}>
                          <Text
                            style={{
                              fontFamily: font[700],
                              fontSize: 14,
                              color: myColors.neutral40,
                            }}>
                            {item.name}
                          </Text>
                          <Text
                            style={{
                              fontFamily: font[400],
                              fontSize: 14,
                              color: myColors.neutral40,
                            }}>
                            {item.phone}
                          </Text>
                        </View>
                      );
                    }}
                  />
                </View>
              </View>
            </>
          ) : null}

          <View
            style={{
              paddingHorizontal: 28,
              alignItems: 'center',
              marginTop: 100,
            }}>
            <View style={{ flexDirection: 'column' }}>
              <Text
                style={{
                  fontFamily: font[400],
                  fontSize: 14,
                  color: myColors.white,
                  marginTop: 16,
                  textAlign: 'center',
                }}>
                By Checking in to the club you agree to our
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  justifyContent: 'center',
                  marginTop: 6,
                }}>
                <Pressable>
                  <Text
                    style={{
                      fontFamily: font[600],
                      fontSize: 14,
                      color: myColors.success95,
                      textAlign: 'center',
                    }}>
                    Waiver
                  </Text>
                </Pressable>
                <Text
                  style={{
                    fontFamily: font[400],
                    fontSize: 14,
                    color: myColors.white,

                    textAlign: 'center',
                  }}>
                  form.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: myColors.white,
            height: 80,
            justifyContent: 'center',

            paddingHorizontal: 16,
          }}>
          <Pressable
            onPress={() => checkinFunction()}
            style={{
              backgroundColor: myColors.primary,
              borderRadius: 4,
              width: '100%',
              height: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text
              style={{
                fontFamily: font[700],
                color: myColors.white,
                fontSize: 14,
              }}>
              {isLoading ? <ActivityIndicator color={'#fff'} /> : 'Check-In'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={{ backgroundColor: myColors.white, flex: 1 }}>
      <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
      <View
        style={{
          position: 'absolute',
          top: Platform.OS == 'ios' ? 32 : 0,
          left: 0,
          right: 0,
          zIndex: 99999,
          alignItems: 'center',
          backgroundColor: myColors.white,
          height: 80,
          justifyContent: 'center',
          borderRadius: 16,
          borderTopRightRadius: 0,
          borderTopLeftRadius: 0,
        }}>
        <RectButton
          hitSlop={20}
          onPress={() => {
            navigation.goBack();
          }}
          style={{
            borderRadius: 100,
            position: 'absolute',
            left: 16,
          }}>
          <BackSvg />
        </RectButton>
        <Text
          style={{
            fontFamily: font[800],
            color: myColors.primary,
            fontSize: 20,
          }}>
          Club Check-In
        </Text>
      </View>
      <ScrollView
        automaticallyAdjustKeyboardInsets={true}
        contentContainerStyle={{ paddingVertical: 64 }}
        style={{ backgroundColor: myColors.primary }}>
        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <View style={{ alignItems: 'center' }}>
            {userInfo?.profileImage ? (
              <FastImage
                style={{
                  width: 56,
                  height: 56,
                  padding: 4,
                  backgroundColor: '#fff',
                  borderRadius: 100,
                  marginBottom: 8,
                }}
                source={{ uri: userInfo?.profileImage }}
              />
            ) : (
              <View
                style={{
                  padding: 4,
                  backgroundColor: '#fff',
                  borderRadius: 100,
                  marginBottom: 8,
                }}>
                <ProfilePlaceholder width={56} height={56} />
              </View>
            )}
            <Text
              style={{
                fontFamily: font[700],
                fontSize: 16,
                color: myColors.white,
              }}>
              {userInfo?.firstName}
            </Text>
          </View>
          <View
            style={{
              marginTop: 40,
              width: 162,
              height: 162,
              backgroundColor: myColors.white,
              borderRadius: 11,
              padding: 16,
            }}>
            <QRCode
              size={130}
              value={`https://courtmatch.ai/facility/checkin/?id=${clubInfo?.id
                }&userId=${userInfo?.userId}&guests=${guests
                  ?.filter(x => x.name != '' && x.phone != '')
                  .map(x => x.name + ':' + x.phone)
                  .join(',')}`}
            />
          </View>
          <View style={{ paddingHorizontal: 28, alignItems: 'center' }}>
            <Text
              style={{
                fontFamily: font[700],
                fontSize: 14,
                color: myColors.white,
                marginTop: 16,
              }}>
              Scan QR code to check in
            </Text>
            <View style={{ flexDirection: 'column' }}>
              <Text
                style={{
                  fontFamily: font[400],
                  fontSize: 14,
                  color: myColors.white,
                  marginTop: 16,
                  textAlign: 'center',
                }}>
                By Checking in to the club you agree to our
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  justifyContent: 'center',
                  marginTop: 6,
                }}>
                <Pressable>
                  <Text
                    style={{
                      fontFamily: font[600],
                      fontSize: 14,
                      color: myColors.success95,
                      textAlign: 'center',
                    }}>
                    Waiver
                  </Text>
                </Pressable>
                <Text
                  style={{
                    fontFamily: font[400],
                    fontSize: 14,
                    color: myColors.white,

                    textAlign: 'center',
                  }}>
                  form.
                </Text>
              </View>
            </View>
          </View>
        </View>
        <View style={{ alignItems: 'center', marginTop: 100 }}>
          <Text
            style={{
              fontFamily: font[700],
              fontSize: 16,
              color: myColors.white,

              textAlign: 'center',
            }}>
            Do you have guests?
          </Text>
          <View style={{ width: '100%', paddingHorizontal: 16, marginTop: 8 }}>
            <FlatList
              data={guests}
              keyExtractor={(item, index) => item.id}
              ItemSeparatorComponent={() => <View style={{ height: 8 }}></View>}
              renderItem={({ item, index }) => {
                return (
                  <View style={{ gap: 8 }} key={item.id}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Input
                        placeholder="Name"
                        value={item.name}
                        containerStyle={{ flex: 1 }}
                        onChangeText={e => {
                          let info = item;
                          info.name = e;
                          let guestsList = [...guests];
                          guestsList[index] = info;
                          setGuests(guestsList);
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => {
                          const guestsList = guests.filter(
                            x => x.id != item.id,
                          );
                          setGuests(guestsList);
                        }}
                        style={{
                          backgroundColor: myColors.error95,
                          width: 55,
                          height: 55,
                          borderRadius: 4,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <TrashSvg />
                      </TouchableOpacity>
                    </View>
                    <Input
                      keyboardType="number-pad"
                      value={item.phone}
                      placeholder="Phone number"
                      onChangeText={e => {
                        let info = item;
                        info.phone = e;
                        let guestsList = [...guests];
                        guestsList[index] = info;
                        setGuests(guestsList);
                      }}
                    />
                  </View>
                );
              }}
            />
          </View>
          <TouchableOpacity
            onPress={() => {
              const guestsList = [...guests];
              guestsList.push({ id: generateUUID(), name: '', phone: '' });
              setGuests(guestsList);
            }}
            style={{
              flexDirection: 'row',
              gap: 4,
              marginTop: 8,
              backgroundColor: myColors.primary99,
              height: 48,
              borderRadius: 4,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 16,
            }}>
            <Plus />
            <Text
              style={{
                fontFamily: font[700],
                fontSize: 14,
                color: myColors.primary,

                textAlign: 'center',
              }}>
              Add a guest
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Checkin;

const styles = StyleSheet.create({});
