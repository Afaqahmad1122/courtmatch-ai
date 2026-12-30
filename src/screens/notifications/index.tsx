import { useTranslation } from "react-i18next"
import MyHeader from "../../components/MyHeader"
import { EmptyNotifSvg } from "../../assets/icons"
import NotifCard from "../../components/NotifCard"
import { normalize } from "../../utils/responsive"
import { ScreenProp } from "../../navigation/types"
import { useGlobalStyles } from "../../constants/golobalStyle"
import { View, FlatList, Text } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useNavigation } from "@react-navigation/native"
import { lightTheme } from "../../constants/theme"


function NotificationsScreen() {

    const colors = lightTheme.colors
    const { t } = useTranslation()
    const globalStyles = useGlobalStyles()
    const navigation = useNavigation<ScreenProp>()

    const data = [
        { id: '1', title: '3 days to expiration of your membership', desc: 'Please check your account to charge or change plan', date: 'Sun, Nov 20', isRead: false },
        { id: '2', title: 'Please verify your Email', desc: 'Click on the link in you email we sent you.', date: 'Sun, Nov 20', isRead: false },
        { id: '3', title: '5 days to expiration of your plan', desc: 'Please check your account', date: 'Sun, Nov 20', isRead: true },
    ]


    return (

        <SafeAreaView style={globalStyles.safeArea}>

            <MyHeader title={t('notifications')} />

            <View style={{ flex: 1, paddingHorizontal: normalize(16) }}>
                <FlatList
                    data={data}
                    ItemSeparatorComponent={() => {
                        return (
                            <View style={globalStyles.line} />
                        )
                    }}
                    showsVerticalScrollIndicator={false}
                    style={{ flex: 1 }}
                    contentContainerStyle={{ backgroundColor: colors.background }}
                    renderItem={(item) => {
                        return (
                            <NotifCard
                                item={item.item}
                                index={item.index}

                            />
                        )
                    }}
                    ListEmptyComponent={() => {
                        return (
                            <View style={globalStyles.emptyContainer}>
                                <EmptyNotifSvg />
                                <Text style={globalStyles.emptyTxt}>{t('notif_empty_text')}</Text>
                            </View>
                        )
                    }}
                />
            </View>

        </SafeAreaView>
    );
}

export default NotificationsScreen