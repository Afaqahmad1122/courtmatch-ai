import componentStyles from '../style';
import React, {useEffect, useState} from 'react';
import SimpleInput from '../SimpleTextInput';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import {normalize} from '../../utils/responsive';
import {memberResType} from '../../services/V1/response';
import {ImageSvg, SearchSvg, TickSvg} from '../../assets/icons';
import {
  Modal,
  StyleSheet,
  Text,
  Pressable,
  View,
  TextStyle,
  ViewStyle,
  Image,
  ListRenderItem,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {
  BottomSheetFlatList,
  BottomSheetFooter,
  BottomSheetScrollView,
  BottomSheetTextInput,
  useBottomSheet,
} from '@gorhom/bottom-sheet';
import {FlatList} from 'react-native-gesture-handler';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import ROW from '../ROW';
import FastImage from '@d11/react-native-fast-image';

interface Prop {
  data: memberResType[];
  onClose: () => void;
  placeholder?: string;
  modalVisible: boolean;
  modalStyle?: ViewStyle;
  checkBoxColor?: string;
  listEmptyTitle?: string;
  confirmBtnTitle?: string;
  searchPlaceHolder?: string;
  itemTitleStyle?: TextStyle;
  confirmBtnStyle?: ViewStyle;
  confirmTxtStyle?: TextStyle;
  selectedItems: memberResType[];
  listEmptyTitleStyle?: TextStyle;
  checkBoxContainerStyle?: ViewStyle;
  checkBoxSelectedIcon?: React.ReactNode;
  checkBoxNotSelectedIcon?: React.ReactNode;
  onChangeSelect: (item: memberResType) => void;
  isLoading: boolean;
  isLoadingSearch: boolean;
  search: (q: any) => {};
  hasMembership?: (id: number) => boolean;
}

const MultiSelected = (props: Prop) => {
  const {snapToIndex} = useBottomSheet();
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [searchData, setSearchData] = useState(props.data);

  const searchMembers = async (q: any, signal) => {
    const res = await props.search(q, signal);
    return res;
  };

  const renderItem: ListRenderItem<memberResType> = ({item, index}) => {
    const memberHasMembership = props.hasMembership
      ? props.hasMembership(item.id)
      : true;
    return (
      <Pressable
        onPress={() => props.onChangeSelect(item)}
        style={[
          styles.itemContainer,
          {borderBottomWidth: searchData.length != index + 1 ? 1 : 0},
        ]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: normalize(10),
          }}>
          {item?.profileImage ? (
            <FastImage
              source={{uri: item.profileImage}}
              style={styles.playerImg}
            />
          ) : (
            <View style={styles.playerImg}>
              <ImageSvg />
            </View>
          )}
          <Text style={componentStyles.text14reg40}>{item.firstName}</Text>
          {!memberHasMembership && (
            <View style={styles.noMembershipBadge}>
              <Text style={styles.noMembershipText}>No membership</Text>
            </View>
          )}
        </View>

        <View style={{width: 5}} />

        <View
          style={[
            styles.checkbox,
            {
              ...props.checkBoxContainerStyle,
              borderColor: props.selectedItems.some(i => i.id === item.id)
                ? props.checkBoxColor ?? myColors.primary60
                : '#E6E7E8',
              backgroundColor: props.selectedItems.some(i => i.id === item.id)
                ? props.checkBoxColor ?? myColors.primary60
                : 'transparent',
            },
          ]}>
          {props.selectedItems.some(i => i.id === item.id) ? (
            props.checkBoxSelectedIcon ? (
              props.checkBoxSelectedIcon
            ) : (
              <TickSvg color="white" />
            )
          ) : props.checkBoxNotSelectedIcon ? (
            props.checkBoxNotSelectedIcon
          ) : (
            <></>
          )}
        </View>
      </Pressable>
    );
  };

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    const loadData = async () => {
      if (!searchText) {
        snapToIndex(0);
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

  return (
    <>
      <View
        style={[
          styles.modalView,
          props.modalStyle,
          {marginBottom: 0 + insets.bottom},
        ]}>
        <View style={styles.inputContainer}>
          <SearchSvg />
          <BottomSheetTextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder={props.placeholder}
            placeholderTextColor={myColors.neutral}
            style={{flex: 1, height: normalize(48), color: myColors.neutral30}}
          />
        </View>

        <FlatList
          data={searchData}
          renderItem={renderItem}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          keyExtractor={item => String(item.id)}
          nestedScrollEnabled
          contentContainerStyle={{paddingTop: 8, paddingBottom: 150}}
          ListEmptyComponent={() =>
            !props.isLoadingSearch ? (
              <View>
                <Text
                  style={[styles.emptyText, {...props.listEmptyTitleStyle}]}>
                  {props.listEmptyTitle ?? 'No items found!'}
                </Text>
              </View>
            ) : (
              <ROW h={200} aligncenter justifycenter>
                <ActivityIndicator />
              </ROW>
            )
          }
        />
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: searchData?.length > 0 ? insets.bottom + 16 : insets.bottom,
          left: 0,
          right: 0,
          backgroundColor: '#fff',
          padding: 16,
          paddingBottom: searchData?.length > 0 ? 32 : 0,
        }}>
        <Pressable
          onPress={props.onClose}
          style={[styles.confirmBtn, props.confirmBtnStyle]}>
          {props.isLoading ? (
            <ActivityIndicator />
          ) : (
            <Text style={[styles.confirmTxt, props.confirmTxtStyle]}>
              {props.confirmBtnTitle ?? 'Confirm'}
            </Text>
          )}
        </Pressable>
      </View>
    </>
  );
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
    width: normalize(36),
    height: normalize(36),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.neutral90,
  },
  noMembershipBadge: {
    borderRadius: 4,
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    backgroundColor: '#FCEEEE',
  },
  noMembershipText: {
    fontSize: normalize(11),
    fontWeight: '600',
    color: '#B3261E',
  },
});

export default MultiSelected;
