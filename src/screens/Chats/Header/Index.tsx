import React from 'react'
import ROW from '../../../../components/shared/ROW'
import { colors } from '../../../../context/theme/colors'
import figmaScale from '../../../../utils/figmaScale'
import Input from '../../../../components/shared/Input'
import { Pressable, TextInput, TouchableOpacity } from 'react-native'
import SearchIcon from '../../../../components/shared/svgs/tabbar/SearchIcon'
import LocationIcon from '../../../../components/shared/svgs/LocationIcon'
import TitleText from '../../../../components/shared/TitleText'
import useThemeColors from '../../../../context/theme/useTheme'
import LinearGradient from 'react-native-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { ChevronLeft } from '../../../../components/shared/Icons'
import { SheetManager } from 'react-native-actions-sheet'
import userStore from '../../../../store/user.store'
import { observer } from 'mobx-react-lite'
import { scale } from 'react-native-size-matters'
interface SearchType {
    title: string,
    search: boolean,
    location?: boolean
}


const HeaderIndex = (props: SearchType) => {
    const navigation = useNavigation()

    const {

        /* Search */

        SearchBackground,
        SearchIconColor,
        SearchTitleColor,
        SearchLocationIcon,
        SearchLocationText,
        SearchSeprator,
        PostMenuTitle, PostMenuIcon, CommunityBackground,
        ButtonTextColor, ButtonBackgroundColor
    } = useThemeColors();

    return (<>
        <ROW style={{ backgroundColor: SearchBackground, borderRadius: (12), height: (56) }}>
            <ROW ph={(16)} bg={'transparent'} row aligncenter w={'100%'} h={'100%'} br={(12)}>
                <ROW flex row aligncenter>
                    {props.search == 1 ?
                        <Pressable onPress={() => navigation.navigate('ChatHeaderSearch')}>
                            <ROW flex row aligncenter>
                                { }
                                <SearchIcon color={SearchIconColor} />
                                <TitleText style={{ marginLeft: (10), lineHeight: (24) }} size={(16)} bold={4} color={SearchIconColor}>{props.title}</TitleText>
                            </ROW>
                        </Pressable>
                        :
                        (

                            <Pressable onPress={() => navigation.navigate('ChatHeaderSearch')}>
                                <ROW flex row aligncenter>
                                    { }
                                    <ChevronLeft color={SearchIconColor} />
                                    <TitleText style={{ marginLeft: (10), lineHeight: (20) }} size={(14)} bold={4} color={SearchIconColor}>{props.title}</TitleText>
                                </ROW>
                            </Pressable>

                        )
                    }

                </ROW>
                {props.location &&

                    <TouchableOpacity onPress={async () => {
                        await SheetManager.show('post-filter-sheet', {
                            payload: {
                                distance: userStore.searchBarFilter?.distance,
                                location: userStore.searchBarFilter?.location,
                                SearchSeprator, SearchBackground, SearchIconColor, ButtonTextColor, ButtonBackgroundColor, PostMenuTitle, PostMenuIcon, CommunityBackground
                            }
                        })
                    }}>
                        <ROW row>
                            <ROW justifycenter aligncenter w={1} h={'100%'}>
                                <ROW bg={SearchSeprator} w={1} h={'70%'}></ROW>
                            </ROW>
                            <ROW row aligncenter ml={(8)}>
                                <LocationIcon color={SearchLocationIcon} />
                                <ROW ml={(8)}>
                                    <TitleText numberOfLines={1} style={{ lineHeight: (16), width: figmaScale(50) }} size={(14)} color={SearchLocationText} bold={4} medium={true}>{userStore.searchBarFilter?.location?.name}</TitleText>
                                    <TitleText style={{ lineHeight: (16) }} size={(12)} color={SearchLocationText} bold={4} medium={true}>{userStore.searchBarFilter?.distance} mi</TitleText>
                                </ROW>
                            </ROW>
                        </ROW>
                    </TouchableOpacity>

                }
            </ROW>
        </ROW>
    </>)
}
export default observer(HeaderIndex)