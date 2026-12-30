import { Dimensions, Pressable, Text, View } from 'react-native';
import ActionSheet, {
    FlatList,
    SheetManager,
    SheetProps,
} from 'react-native-actions-sheet';
import ROW from '../components/ROW';
import Spinner from '../components/Spinner';
import SelectClubCardHome from '../components/SelectClubCardHome';
import SimpleInput from '../components/SimpleTextInput';
import { CloseSvg, PlusSvg, SearchSvg } from '../assets/icons';
import { lightTheme, myColors } from '../constants/theme';
import { useLanguageStyles } from '../constants/golobalStyle';
import { normalize } from '../utils/responsive';
import commonStyles from '../screens/profile/style';
import { useTranslation } from 'react-i18next';
import { useCallback, useMemo, useRef, useState } from 'react';

const ItemSeparator = () => (
    <View
        style={{
            backgroundColor: myColors.neutral90,
            height: 1,
            width: '100%',
        }}></View>
);

const keyExtractor = (item: any, index: number) =>
    String(item?.id ?? index);

function SwitchClubSheet(props: SheetProps<'switch-club-sheet'>) {
    const { t } = useTranslation();
    const colors = lightTheme.colors;
    const langStyle = useLanguageStyles();
    const [searchText, setSearchText] = useState('');
    const [switchingId, setSwitchingId] = useState<number | null>(null);
    const isSwitchingRef = useRef(false);

    const data = props.payload?.data;
    const isLoading = props.payload?.isLoading;
    const clubInfoId = props.payload?.clubInfoId;

    const filteredData = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        if (!q) return data;
        return (data ?? []).filter((item: any) =>
            item?.name?.toLowerCase().includes(q),
        );
    }, [data, searchText]);

    const onSelectClub = useCallback(
        async (item: any) => {
            if (isSwitchingRef.current) return;
            isSwitchingRef.current = true;
            setSwitchingId(item?.id ?? null);
            try {
                await props.payload?.onSelectClub?.(item);
                SheetManager.hide('switch-club-sheet');
            } catch {
            } finally {
                isSwitchingRef.current = false;
                setSwitchingId(null);
            }
        },
        [props.payload],
    );

    const clearSearch = useCallback(() => setSearchText(''), []);

    const renderItem = useCallback(
        ({ item, index }: { item: any; index: number }) => (
            <SelectClubCardHome
                onPress={() => onSelectClub(item)}
                item={item}
                index={index}
                clubInfoId={clubInfoId}
                isSwitching={switchingId !== null && item?.id === switchingId}
                disabled={switchingId !== null}
            />
        ),
        [onSelectClub, clubInfoId, switchingId],
    );

    const isSwitching = switchingId !== null;
    const showNoResults = !isLoading && !!searchText.trim() && !filteredData?.length;

    const onAddNewClub = () => {
        SheetManager.hide('switch-club-sheet');
        props.payload?.onAddNewClub?.();
    };

    return (
        <ActionSheet gestureEnabled isModal={false}>
            <ROW p={16}>
                <View style={{}}>
                    <View style={{ marginBottom: normalize(12) }}>
                        <SimpleInput
                            value={searchText}
                            leftIcon={<SearchSvg />}
                            placeholder={t('search_for_club')}
                            editable={!isSwitching}
                            onChangeText={setSearchText}
                            rightIcon={searchText ? <CloseSvg /> : undefined}
                            rightIconOnPress={clearSearch}
                        />
                    </View>
                    {!isLoading ? (
                        <FlatList
                            data={filteredData}
                            style={{ maxHeight: Dimensions.get('window').height * 0.6 }}
                            contentContainerStyle={{
                                paddingBottom: normalize(16),
                                backgroundColor: colors.background,
                            }}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            keyExtractor={keyExtractor}
                            extraData={switchingId}
                            ItemSeparatorComponent={ItemSeparator}
                            renderItem={renderItem}
                            ListEmptyComponent={
                                showNoResults ? (
                                    <Text
                                        style={[
                                            commonStyles.addTxt,
                                            {
                                                color: myColors.neutral,
                                                fontSize: normalize(14),
                                                paddingVertical: normalize(24),
                                                textAlign: 'center',
                                            },
                                        ]}>
                                        {t('no_results_found')}
                                    </Text>
                                ) : null
                            }
                        />
                    ) : (
                        <Spinner color={myColors.primary} style={{ minHeight: normalize(120) }} />
                    )}

                    <Pressable
                        onPress={onAddNewClub}
                        disabled={isSwitching}
                        style={[
                            commonStyles.addContainer,
                            {
                                flexDirection: langStyle.flexDirection,
                                borderTopWidth: 1,
                                borderTopColor: myColors.neutral90,
                            },
                        ]}>
                        <PlusSvg
                            color={myColors.primary}
                            style={{ marginStart: normalize(8) }}
                        />
                        <Text
                            style={[commonStyles.addTxt, { fontSize: normalize(14) }]}>
                            {t('add_new_club')}
                        </Text>
                    </Pressable>
                </View>
            </ROW>
        </ActionSheet>
    );
}

export default SwitchClubSheet;
