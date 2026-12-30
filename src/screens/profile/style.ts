import { StyleSheet } from 'react-native'
import font from '../../constants/font.style'
import { myColors } from '../../constants/theme'
import { normalize } from '../../utils/responsive'

const commonStyles = StyleSheet.create({
    addContainer: {
        width: '100%',
        gap: normalize(8),
        alignItems: 'center',
        height: normalize(40),
        marginTop: normalize(16)
    },
    addTxt: {
        fontFamily: font[700],
        color: myColors.primary,
        fontSize: normalize(16),
    }
})

export default commonStyles