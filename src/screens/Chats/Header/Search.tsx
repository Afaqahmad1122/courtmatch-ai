import React, { useState } from 'react'
import LinearGradient from 'react-native-linear-gradient'
import ROW from '../../../../components/shared/ROW'
import { FlatList, FlatListProps, Pressable } from 'react-native'
import type { ListRenderItem } from 'react-native'
import SearchIcon from '../../../../components/shared/svgs/tabbar/SearchIcon'
import TitleText from '../../../../components/shared/TitleText'
import useThemeColors from '../../../../context/theme/useTheme'
import figmaScale from '../../../../utils/figmaScale'
import Input from '../../../../components/shared/Input'
import CloseIcon from '../../../../components/shared/svgs/CloseIcon'
import _ from 'lodash'
import { StackScreenProps } from '@react-navigation/stack'
import { ChevronLeft } from '../../../../components/shared/Icons'

type RootStackParamList = {
    HeaderSearch: undefined;
    Community: { searchText: string };
};

type PostItemType = {

    name: string,
    count: number

};

type Props = StackScreenProps<RootStackParamList, 'HeaderSearch'>;

const HeaderSearch = ({ navigation }: Props) => {

    const {

        /* Search */

        SearchBackground,
        SearchIconColor,
        SearchResultCircle,
        SearchResultTitle,
        SearchResultSubText
    } = useThemeColors();

    const [searchText, setSearchText] = useState('')

    const ClearText = () => {
        setSearchText('')
    }

    const SearchResultItem = ({ item }: { item: PostItemType }) => {

        return (<Pressable onPress={() => navigation.navigate('Community', { searchText: item.name })}><ROW pv={16} row justifybetween>
            <ROW row>
                <ROW mr={10} bg={SearchResultCircle} w={20} h={20} br={40}></ROW>
                <TitleText size={16} style={{ lineHeight: 24 }} color={SearchResultTitle}>{item.name}</TitleText>
            </ROW>
            <TitleText size={14} bold={4} style={{ lineHeight: 20 }} color={SearchResultSubText}>{item.count} posts</TitleText>
        </ROW></Pressable>)
    }

    return (<>
        <ROW p={16}>
            <ROW colors={['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.11)']} style={{ backgroundColor: SearchBackground, borderRadius: (12), height: 56 }}>
                <ROW ph={16} pv={18} bg={'transparent'} row aligncenter w={'100%'} h={(56)} br={(12)}>


                    <ROW flex row aligncenter justifybetween>
                        <Pressable onPress={()=>navigation.goBack()}>
                            <ChevronLeft color={SearchIconColor} />
                        </Pressable>
                        <Input autoFocus value={searchText} onChangeText={setSearchText} placeholderTextColor={SearchIconColor} style={{ color: SearchIconColor, height: (48), fontSize: (14), lineHeight: 20, backgroundColor: 'transparent', flex: 1 }} />
                        <Pressable onPress={() => ClearText()}>
                            <CloseIcon />
                        </Pressable>
                    </ROW>




                </ROW>
            </ROW>
            <FlatList
                showsVerticalScrollIndicator={false}
                data={[...Array(20).fill({ name: searchText, count: _.sample([1, 100, 132, 50, 60]) })]}
                renderItem={SearchResultItem}
            />
        </ROW>
    </>)
}

export default HeaderSearch