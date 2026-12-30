import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import TitleText from './TitleText';
import { InfoGlyphSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

interface Props {
  title: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const FamilyInfoBox = ({ title, children, style }: Props) => (
  <View style={[styles.box, style]}>
    <View style={styles.titleRow}>
      <View style={styles.iconBox}>
        <InfoGlyphSvg width={normalize(24)} height={normalize(24)} />
      </View>
      <TitleText
        color={myColors.neutral30}
        weight={600}
        size={14}
        lh={24}
        numberOfLines={0}
        style={{ flex: 1 }}>
        {title}
      </TitleText>
    </View>
    <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0}>
      {children}
    </TitleText>
  </View>
);

export default FamilyInfoBox;

const styles = StyleSheet.create({
  box: {
    gap: normalize(2),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.infoBg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  iconBox: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.infoIconBorder,
    backgroundColor: myColors.infoIconBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
