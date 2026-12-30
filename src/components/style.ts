import {StyleSheet} from 'react-native';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';

const componentStyles = StyleSheet.create({
  card: {
    elevation: 30,
    shadowRadius: 20,
    shadowOpacity: 1,
    shadowColor: '#5959594A',
    borderRadius: normalize(4),
    marginBottom: normalize(16),
    paddingVertical: normalize(14),
    marginHorizontal: normalize(16),
    paddingHorizontal: normalize(16),
    shadowOffset: {width: 0, height: 4},
  },
  row: {
    flex: 1,
    gap: normalize(5),
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  status: {
    padding: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(12),
    borderRadius: normalize(4),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
  },
  subTitle: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  text: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  text16reg40: {
    fontFamily: font[400],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral40,
  },
  text14reg40: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral40,
    textAlignVertical: 'center',
  },
});

export default componentStyles;
