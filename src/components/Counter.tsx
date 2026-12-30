import React from 'react'
import font from '../constants/font.style'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { MinusSvg, PlusSvg } from '../assets/icons'
import { useLanguageStyles } from '../constants/golobalStyle'
import { GetResourcesRentalsType } from '../services/V1/response'
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native'

interface Props {
    count: number;
    iconWidth?: number;
    iconHeight?: number;
    countStyle?: TextStyle;
    addHandler: () => void;
    removeHandler: () => void;
    containerStyle?: ViewStyle;
    item: GetResourcesRentalsType;
}

const Counter: React.FC<Props> = ({ item, containerStyle, iconHeight, iconWidth, countStyle, addHandler, removeHandler, count }) => {

    const langStyles = useLanguageStyles()

    function isDisabled() {
        if (count < item.capacity) {
            if (item.maxReservation) {
                const max = Number(item.maxReservation);
                return count >= max
            } else {
                return false
            }
        } else {
            return true
        }
    }


    return (
        <View style={[styles.container, { flexDirection: langStyles.flexDirection, }, containerStyle]}>

            <Pressable
                hitSlop={10}
                style={styles.icon}
                onPress={removeHandler}
            >
                <MinusSvg color={myColors.neutral40} width={iconWidth} height={iconHeight} />
            </Pressable>

            <View style={[styles.count]}>
                <Text style={[styles.countTxt, countStyle]}>{count}</Text>
            </View>

            <Pressable
                hitSlop={10}
                style={styles.icon}
                onPress={addHandler}
                disabled={isDisabled()}
            >
                <PlusSvg color={isDisabled() ? myColors.neutral70 : myColors.neutral40} width={iconWidth} height={iconHeight} />
            </Pressable>

        </View>
    )
}

export default Counter

const styles = StyleSheet.create({

    container: {
        width: normalize(105),
        justifyContent: 'center',
        borderRadius: normalize(4),
        paddingHorizontal: normalize(4),
        backgroundColor: myColors.neutral95,
    },
    icon: {
        flex: 1,
        alignItems: 'center',
        width: normalize(24),
        height: normalize(24),
        justifyContent: 'center',
    },
    count: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    countTxt: {
        textAlign: 'center',
        fontFamily: font[700],
        fontSize: normalize(14),
        color: myColors.primary,
    }
})