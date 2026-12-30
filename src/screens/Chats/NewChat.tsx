import React, { useCallback, useEffect, useState } from 'react';

import { useAppSelector } from '../../redux/hooks';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ROW from '../../components/ROW';
import {
  ActivityIndicator,
  Image,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRightSvg,
  BackSvg,
  ChevronRightSvg,
  ImageSvg,
  SearchSvg,
  TickSvg,
} from '../../assets/icons';
import TitleText from '../../components/TitleText';
import { getFacilityMembersSearchAction } from '../../services/V1/actions';
import { FlatList } from 'react-native-gesture-handler';
import Input from '../../components/TextInput';
import { normalize } from '../../utils/responsive';
import Toast from 'react-native-toast-message';
import { myColors } from '../../constants/theme';
import font from '../../constants/font.style';
import { memberResType } from '../../services/V1/response';
import componentStyles from '../../components/style';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import { createChat, createGroupChat } from '../../services/V1/Chat';
import Button from '../../components/Button';
import TailRight from '../../assets/icons/svg/TailRight';
import ImageCropPicker from 'react-native-image-crop-picker';
import { setIsRefreshing } from '../../redux/actions/generalActions';
import FastImage from '@d11/react-native-fast-image';

const NewChat = ({ navigation, route }) => {
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const { userInfo } = useAppSelector(state => state.userReducer);
  const type = route.params?.type;

  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [searchData, setSearchData] = useState([]);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [groupImage, setGroupImage] = useState('');

  const [step, setStep] = useState(1);

  const [isLoadingPlayers, setIsLoadingPlayers] = useState(false);
  const [isLoadingCreateChat, setIsLoadingCreateChat] = useState(false);

  async function createChatBtn(participants) {
    try {
      setIsLoadingCreateChat(true);
      const res = await createChat({ participants, facilityId: clubInfo?.id });
      if (res?.status.toString().startsWith(2)) {
        setIsLoadingCreateChat(false);
        navigation.replace('MessageIndex', { id: res?.data?._id });
      }
    } catch (e: any) {
      setIsLoadingCreateChat(false);
      if (typeof e?.message === 'string') {
        Toast.show({ type: 'error', text2: e.message });
      }
    }
  }

  async function createGroupBtn(participants, title, image) {
    setIsLoadingCreateChat(true);
    if (participants?.length < 2 || title == '') {
      setIsLoadingCreateChat(false);
      return;
    }
    try {
      const formData = new FormData();
      formData.append('facilityId', clubInfo?.id);
      formData.append(
        'participants',
        JSON.stringify(participants.map(x => ({ userId: +x.id }))),
      );
      if (image) {
        formData.append('files', {
          uri: image?.path,
          name: image?.filename ?? 'chatgroup.jpg',
          type: image?.mime ?? 'image/jpeg',
        });
      }
      console.log({
        uri: image?.path,
        name: image?.fileName,
        type: image?.mime,
      });

      if (title) {
        formData.append('title', title);
      }
      const res = await createGroupChat(formData);
      if (res?.status.toString().startsWith(2)) {
        setIsLoadingCreateChat(false);
        navigation.replace('MessageIndex', { id: res?.data?._id });
      }
    } catch (e) {
      setIsLoadingCreateChat(false);
    }
  }

  async function loadMembers(query: any, signal) {
    setIsLoadingPlayers(true);
    const facilityMember = await getFacilityMembersSearchAction({
      clubId: clubInfo.id,
      query,
      signal,
    });
    if (facilityMember?.config) {
      setIsLoadingPlayers(false);
      return (
        facilityMember &&
        facilityMember?.config?.userInfo?.filter(x => x.id != userInfo?.userId)
      );
    } else {
      setIsLoadingPlayers(false);
      return [];
    }
  }

  const searchMembers = async (q: any, signal) => {
    const res = await loadMembers(q, signal);
    return res;
  };

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    const loadData = async () => {
      if (!searchText) {
        setSearchData([]);
        return;
      }

      try {
        const newData = await searchMembers(searchText, signal); // Pass signal to handle abort
        setSearchData(newData);
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Search error:', error);
        }
      }
    };

    // Debounce: Wait 300ms before making the API request
    const delay = setTimeout(loadData, 500);

    return () => {
      clearTimeout(delay); // Cleanup debounce timer
      controller.abort(); // Cancel previous API request
    };
  }, [searchText]);

  const renderItem: ListRenderItem<memberResType> = ({ item, index }) => (
    <Pressable
      onPress={() => {
        if (type == 'group') {
          let l = [...selectedPlayers];
          if (l?.find(x => x.id === item.id)) {
            l = l.filter(x => x.id !== item.id);
          } else {
            l.push(item);
          }
          setSelectedPlayers(l);
        } else {
          createChatBtn([{ userId: item.id }]);
        }
      }}
      style={[styles.itemContainer, {}]}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: normalize(10),
        }}>
        {item?.profileImage ? (
          <FastImage source={{ uri: item.profileImage }} style={styles.playerImg} />
        ) : (
          <View style={styles.playerImg}>
            <ProfilePlaceholder width={48} height={48} />
          </View>
        )}
        <Text style={componentStyles.text14reg40}>{item.firstName}</Text>
      </View>

      {type == 'group' && (
        <View
          style={[
            styles.checkbox,
            {
              borderColor: selectedPlayers.find((x, i) => x.id === item.id)
                ? myColors.primary60
                : '#E6E7E8',
              backgroundColor: selectedPlayers.find((x, i) => x.id === item.id)
                ? myColors.primary60
                : 'transparent',
            },
          ]}>
          {selectedPlayers.find((x, i) => x.id === item.id) ? (
            <TickSvg color={'white'} />
          ) : (
            <></>
          )}
        </View>
      )}
    </Pressable>
  );

  if (type == 'group') {
    if (step == 1) {
      return (
        <SafeAreaView style={{ flex: 1 }}>
          <ROW row aligncenter h={32} bg={'#fff'}>
            <Pressable
              style={{ marginHorizontal: 16 }}
              onPress={() => navigation.goBack()}>
              <BackSvg />
            </Pressable>

            <ROW ml={10} flex>
              <ROW row>
                <ROW flex>
                  <TitleText>New Group</TitleText>
                </ROW>
              </ROW>
            </ROW>

            <Pressable
              hitSlop={{ left: 10, right: 10, top: 10, bottom: 10 }}
              style={{ marginRight: 16 }}
              onPress={() => { }}></Pressable>
          </ROW>
          <ROW p={16} h={'100%'}>
            <View >

              <Input
                value={searchText}
                onChangeText={setSearchText}
                placeholder={'Search'}
                placeholderTextColor={myColors.neutral}
                isSearch

              />
            </View>

            <FlatList
              data={[
                ...selectedPlayers,
                ...searchData.filter(
                  x => !selectedPlayers?.find(y => y.id == x.id),
                ),
              ]}
              extraData={selectedPlayers}
              renderItem={renderItem}
              removeClippedSubviews
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => (
                <ROW h={1} w={'100%'} bg={'#EFF1F6'} mv={12}></ROW>
              )}
              keyExtractor={item => String(item.id)}
              contentContainerStyle={{ paddingTop: 8, paddingBottom: 0 }}
              ListEmptyComponent={() =>
                !isLoadingPlayers ? (
                  <View>
                    <Text style={[styles.emptyText]}>{'Search for a member'}</Text>
                  </View>
                ) : (
                  <ROW h={200} aligncenter justifycenter>
                    <ActivityIndicator />
                  </ROW>
                )
              }
            />
          </ROW>
          <Pressable
            style={{
              backgroundColor: myColors.primary,
              width: 48,
              height: 48,
              position: 'absolute',
              bottom: insets.bottom + 16,
              right: 16,
              borderRadius: 4,
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => {
              if (selectedPlayers.length > 1) {
                setStep(2);
              }
            }}>
            <TailRight />
          </Pressable>
        </SafeAreaView>
      );
    }
    if (step == 2) {
      return (
        <SafeAreaView style={{ flex: 1 }}>
          <ROW row aligncenter h={32} bg={'#fff'}>
            <Pressable
              style={{ marginHorizontal: 16 }}
              onPress={() => setStep(1)}>
              <BackSvg />
            </Pressable>

            <ROW ml={10} flex>
              <ROW row>
                <ROW flex>
                  <TitleText>New Group</TitleText>
                </ROW>
              </ROW>
            </ROW>

            <Pressable
              hitSlop={{ left: 10, right: 10, top: 10, bottom: 10 }}
              style={{ marginRight: 16 }}
              onPress={() => { }}></Pressable>
          </ROW>
          <ROW p={16} h={'100%'}>
            <ROW row aligncenter mb={16}>
              <ROW
                br={200}
                bg={'#f7f7f7'}
                w={72}
                h={72}
                aligncenter
                justifycenter
                mr={32}>
                {groupImage ? (
                  <FastImage
                    style={{ width: 72, height: 72, borderRadius: 200 }}
                    source={{ uri: groupImage?.path }}
                  />
                ) : (
                  <ImageSvg width={22} height={22} />
                )}
              </ROW>
              <ROW row>
                <Pressable
                  onPress={async () => {
                    const res = await ImageCropPicker.openPicker({
                      mediaType: 'photo',
                      cropping: true,
                      maxFiles: 1,
                      width: 500,
                      height: 500,
                      compressImageQuality: 0.8,
                      cropperCircleOverlay: true,
                    });
                    console.log(res);

                    setGroupImage(res);
                  }}>
                  <TitleText color={myColors.primary}>Choose Image</TitleText>
                </Pressable>
                <ROW w={32}></ROW>
                {groupImage && (
                  <Pressable
                    onPress={() => {
                      setGroupImage('');
                    }}>
                    <TitleText color={myColors.neutral80}>Remove</TitleText>
                  </Pressable>
                )}
              </ROW>
            </ROW>

            <View style={styles.inputContainer}>
              <Input
                value={groupName}
                onChangeText={setGroupName}
                placeholder={'Group Name'}
                placeholderTextColor={myColors.neutral}
                style={{
                  flex: 1,
                  height: normalize(48),
                  color: myColors.neutral30,
                }}
              />
            </View>

            <FlatList
              data={selectedPlayers}
              extraData={selectedPlayers}
              renderItem={renderItem}
              removeClippedSubviews
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => (
                <ROW h={1} w={'100%'} bg={'#EFF1F6'} mv={12}></ROW>
              )}
              keyExtractor={item => String(item.id)}
              contentContainerStyle={{ paddingTop: 8, paddingBottom: 0 }}
              ListEmptyComponent={() =>
                !isLoadingPlayers ? (
                  <View>
                    <Text style={[styles.emptyText]}>{'Search for a member'}</Text>
                  </View>
                ) : (
                  <ROW h={200} aligncenter justifycenter>
                    <ActivityIndicator />
                  </ROW>
                )
              }
            />
          </ROW>
          <Pressable
            style={{
              backgroundColor: myColors.primary,
              height: 48,
              position: 'absolute',
              bottom: insets.bottom + 16,
              right: 16,
              paddingHorizontal: 16,
              borderRadius: 4,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 8,
            }}
            onPress={() => {
              if (selectedPlayers.length > 1) {
                createGroupBtn(selectedPlayers, groupName, groupImage);
              }
            }}>
            {isLoadingCreateChat ? (
              <ActivityIndicator />
            ) : (
              <>
                <TitleText
                  color={'#fff'}
                  style={{ fontFamily: font[700] }}
                  size={14}>
                  Create Group
                </TitleText>
                <TailRight />
              </>
            )}
          </Pressable>
        </SafeAreaView>
      );
    }
  }

  if (type == 'single') {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        {isLoadingCreateChat && (
          <>
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0,0,0,0.3)',
                zIndex: 9999,
                alignItems: 'center',
                justifyContent: 'center'
              }}>
              <View
                style={{
                  zIndex: 99999,
                  backgroundColor: '#fff',
                  width: 200,
                  height: 200,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                <ActivityIndicator color={myColors.primary} size={'large'} />
              </View>
            </View>
          </>
        )}
        <ROW row aligncenter h={32} bg={'#fff'}>
          <Pressable
            style={{ marginHorizontal: 16 }}
            onPress={() => navigation.goBack()}>
            <BackSvg />
          </Pressable>

          <ROW ml={10} flex>
            <ROW row>
              <ROW flex>
                <TitleText>New Chat</TitleText>
              </ROW>
            </ROW>
          </ROW>

          <Pressable
            hitSlop={{ left: 10, right: 10, top: 10, bottom: 10 }}
            style={{ marginRight: 16 }}
            onPress={() => { }}></Pressable>
        </ROW>
        <ROW p={16}>
          <View >
            <Input
              value={searchText}
              onChangeText={setSearchText}
              placeholder={'Search'}
              placeholderTextColor={myColors.neutral}
              isSearch
              style={{
                flex: 1,
                height: normalize(48),
                color: myColors.neutral30,
              }}
            />
          </View>

          <FlatList
            data={searchData}
            renderItem={renderItem}
            removeClippedSubviews
            showsVerticalScrollIndicator={false}
            keyExtractor={item => String(item.id)}
            ItemSeparatorComponent={() => (
              <ROW h={1} w={'100%'} bg={'#EFF1F6'} mv={12}></ROW>
            )}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: 0 }}
            ListEmptyComponent={() =>
              !isLoadingPlayers ? (
                <View>
                  <Text style={[styles.emptyText]}>{'Search for a member'}</Text>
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
  }
};

const styles = StyleSheet.create({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
  },
  inputContainer: {
    overflow: 'hidden',
    gap: normalize(10),
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(48),
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    backgroundColor: myColors.neutral95,
  },
  input: {
    padding: 8,
    marginTop: 8,
    fontSize: 16,
    lineHeight: 20,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(151, 151, 151, 0.25)',
  },
  itemContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(50),
    borderBottomColor: '#EFF1F6',
    justifyContent: 'space-between',
  },
  itemTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    height: 50,
    marginTop: 0,
    marginVertical: 10,
  },
  searchInput: {
    borderColor: 'transparent',
    backgroundColor: '#F5F7FC',
  },
  modalView: {
    borderRadius: 10,
    marginBottom: 40,
    backgroundColor: '#fff',
    minHeight: normalize(500),
    padding: 16,
  },
  confirmBtn: {
    borderRadius: 10,
    alignItems: 'center',
    height: normalize(48),
    justifyContent: 'center',
    backgroundColor: myColors.primary,
  },
  confirmTxt: {
    fontSize: 14,
    width: '100%',
    textAlign: 'center',
    fontFamily: font[700],
    color: myColors.white,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 10,
    textAlign: 'center',
    color: myColors.neutral30,
  },
  playerImg: {
    borderRadius: 90,
    width: normalize(48),
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
});

export default NewChat;
