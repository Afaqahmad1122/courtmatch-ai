import { useTranslation } from 'react-i18next'
import Spinner from '../../components/Spinner'
import { SearchSvg, } from '../../assets/icons'
import { myColors } from '../../constants/theme'
import MyHeader from '../../components/MyHeader'
import { debounce } from '../../utils/functions'
import ClubCard from '../../components/ClubCard'
import { normalize } from '../../utils/responsive'
import { useAppSelector } from '../../redux/hooks'
import { ScreenProp } from '../../navigation/types'
import SimpleInput from '../../components/SimpleTextInput'
import JoinClubModal from '../../components/JoinClubModal'
import { GetClubsResType } from '../../services/V1/response'
import { setClubInfo } from '../../redux/actions/clubActions'
import React, { useCallback, useEffect, useState } from 'react'
import { useGlobalStyles, } from '../../constants/golobalStyle'
import { setIsLoading } from '../../redux/actions/generalActions'
import { useNavigation } from '@react-navigation/native'
import { lightTheme } from '../../constants/theme'
import { getUserFacilitiesAction, joinFacilityAction } from '../../services/V1/actions'
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'


const AddClub = () => {

    const colors = lightTheme.colors
    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()

    const [isModal, setIsModal] = useState(false)
    const [searchText, setSearchText] = useState('')
    const [isJoining, setIsJoining] = useState(false)
    const [data, setData] = useState<GetClubsResType[]>([])
    const { isLoading } = useAppSelector(state => state.generalReducer)
    const [searchData, setSearchData] = useState<GetClubsResType[]>([])
    const [selectedItem, setSelectedItem] = useState<GetClubsResType>()


    async function getData(txt?: string) {
        const res = await getUserFacilitiesAction({ searchTxt: txt })
        if (res?.data) {
            const filterData = res.data.filter((i: any) => !(i.user?.admin === 1))
            setData(filterData)
            setSearchData(filterData)
        }
        return
    }


    useEffect(() => {
        async function fetchData() {
            setIsLoading(true)
            await getData()
            setIsLoading(false)
        }
        fetchData()
    }, [])


    const debouncedApiCall = useCallback(
        debounce(async (searchText: string) => {
            await getData(searchText)
        }, 500),
        []
    );


    useEffect(() => {
        async function fetchData(searchText: string) {
            if (searchText.length > 2) {
                setIsLoading(true)
                await debouncedApiCall(searchText);
                setIsLoading(false)
            } else if (!searchText) {
                setSearchData(data)
            }
        }
        fetchData(searchText)
    }, [searchText])


    const joinFacility = async (id: number) => {
        setIsJoining(true)
        const res = await joinFacilityAction({ id })
        if (res) {
            await getData()
            setIsModal(true)
        }
        setIsJoining(false)
    }

    const onRequestHandler = async (item: GetClubsResType) => {
        setSelectedItem(item)
        if (item?.user?.confirmed === 1) {
            setClubInfo(item)
            return navigation.navigate('MyTabs')
        } else if (item?.user?.confirmed === 0) {
            return  //disable
        } else if (item.autoJoin === 1) {
            await joinFacility(item.id)
        } else if (item.autoJoin === 0) {
            await joinFacility(item.id)
        }
    }


    const onPressModalBtn = () => {
        if (selectedItem?.autoJoin === 0) {
            setIsModal(false)
        } else {
            setClubInfo(selectedItem)
            setIsModal(false)
            navigation.navigate('MyTabs')
        }
    }


    return (
        <SafeAreaView style={globalStyles.safeArea}>

            <MyHeader title={t('add_new_club')} icon='cross' />

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

                <View style={globalStyles.container}>

                    {selectedItem ?
                        <JoinClubModal
                            isVisible={isModal}
                            clubName={selectedItem.name}
                            onClose={() => setIsModal(false)}
                            onPressBtn={onPressModalBtn}
                            isPrivate={selectedItem?.autoJoin === 0}
                        /> : <></>
                    }


                    <View style={{ marginTop: normalize(24) }}>
                        <SimpleInput
                            value={searchText}
                            leftIcon={<SearchSvg />}
                            placeholder={t('search_for_club')}
                            onChangeText={(val) => setSearchText(val)}
                        />
                    </View>

                    {!isLoading ?
                        <FlatList
                            data={searchData}
                            ItemSeparatorComponent={() => {
                                return (
                                    <View style={globalStyles.line} />
                                )
                            }}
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
                                )
                            }}
                            ListEmptyComponent={() => {
                                return (
                                    <View style={globalStyles.emptyContainer}>
                                        <Text style={globalStyles.emptyTxt}>{t('club_empty_text')}</Text>
                                    </View>
                                )
                            }}
                        />
                        :
                        <Spinner color={myColors.primary} />
                    }
                </View>

            </KeyboardAvoidingView>

        </SafeAreaView>
    )
}

export default AddClub

const styles = StyleSheet.create({})