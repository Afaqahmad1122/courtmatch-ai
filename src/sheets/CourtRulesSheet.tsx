import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import { CloseSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function CourtRulesSheet(props: SheetProps<'court-rules-sheet'>) {
  const { t } = useTranslation();
  const courtName = props.payload?.courtName ?? '';
  const rules = props.payload?.rules ?? '';

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={17} numberOfLines={2} style={{ flex: 1 }}>
            {courtName ? `${courtName} ${t('rules')}` : t('rules')}
          </TitleText>
          <Pressable hitSlop={8} onPress={() => SheetManager.hide('court-rules-sheet')}>
            <CloseSvg width={normalize(28)} height={normalize(28)} />
          </Pressable>
        </View>

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <TitleText color={myColors.neutral40} size={14} lh={22} numberOfLines={0}>
            {rules}
          </TitleText>
        </ScrollView>
      </View>
    </ActionSheet>
  );
}

export default CourtRulesSheet;

const styles = StyleSheet.create({
  sheetContainer: {
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: myColors.white,
    shadowColor: 'rgba(109, 109, 109, 0.10)',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  container: { padding: normalize(16), paddingBottom: normalize(24), maxHeight: normalize(480) },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: normalize(12) },
  body: { marginTop: normalize(16) },
});
