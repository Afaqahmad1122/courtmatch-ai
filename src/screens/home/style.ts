import { StyleSheet } from 'react-native'
import font from '../../constants/font.style'
import { myColors } from '../../constants/theme'
import { normalize } from '../../utils/responsive'

const homeStyles = StyleSheet.create({
    arrowContainer: {
        alignItems: 'center',
        width: normalize(40),
        height: normalize(40),
        justifyContent: 'center',
        borderRadius: normalize(8),
        backgroundColor: myColors.gray5
    },
    numContainer: {
        borderRadius: 90,
        alignItems: 'center',
        width: normalize(36),
        height: normalize(36),
        justifyContent: 'center',
        backgroundColor: myColors.neutral90
    },
    num: {
        fontFamily: font[800],
        fontSize: normalize(18),
        color: myColors.neutral60,
    },
    title: {
        fontFamily: font[800],
        fontSize: normalize(20),
        marginEnd: normalize(8),
        color: myColors.neutral60,
        marginStart: normalize(12),
    },
    countBadge: {
        borderRadius: 90,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: normalize(22),
        height: normalize(22),
        paddingHorizontal: normalize(6),
        backgroundColor: myColors.primary99,
    },
    countBadgeText: {
        fontFamily: font[800],
        fontSize: normalize(12),
        color: myColors.primary,
    },
    pressContainer: {
        alignItems: 'center',
        marginTop: normalize(8),
        justifyContent: 'flex-start',
    },
    footer: {
        bottom: 0,
        elevation: 10,
        width: '100%',
        shadowRadius: 12,
        position: 'absolute',
        shadowOpacity: 0.0625,
        shadowColor: '#6D6D6D',
        backgroundColor: myColors.white,
        paddingHorizontal: normalize(16),
        shadowOffset: { width: 2, height: -2 },
    }
})

export default homeStyles