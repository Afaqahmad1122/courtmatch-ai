import { Pressable, StyleSheet, View } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import { ScrollView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import { CrossSvg, PlusSvg, MoreSvg } from '../assets/icons';
import MyRacquetsIcon from '../assets/icons/svg/MyRacquetsIcon';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function SelectRacquetSheet(props: SheetProps<'select-racquet-sheet'>) {
  const { t } = useTranslation();
  const { racquets = [], selectedId, onSelect, onAddRacquet, onOpenActions } = props.payload ?? {};

  const close = () => SheetManager.hide('select-racquet-sheet');

  const handleSelect = async (racquet: (typeof racquets)[number]) => {
    await close();
    onSelect?.(racquet);
  };

  const handleAdd = async () => {
    await close();
    onAddRacquet?.();
  };

  const handleOpenActions = async (racquet: (typeof racquets)[number]) => {
    await close();
    onOpenActions?.(racquet);
  };

  return (
    <ActionSheet gestureEnabled isModal={false} containerStyle={styles.sheetContainer}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={18} lh={24}>
            {t('select_racquet') || 'Select Racquet'}
          </TitleText>
          <Pressable style={styles.closeBtn} onPress={close}>
            <CrossSvg width={14} height={14} color={myColors.white} />
          </Pressable>
        </View>

        <Pressable style={styles.addRacquetBtn} onPress={handleAdd}>
          <PlusSvg color={myColors.primary} width={normalize(18)} height={normalize(18)} />
          <TitleText color={myColors.primary} weight={700} size={14}>
            {t('add_a_racquet') || 'Add a Racquet'}
          </TitleText>
        </Pressable>

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {racquets.map(racquet => {
            const isSelected = racquet.id === selectedId;
            const isOverdue = racquet.badgeVariant === 'overdue';
            return (
              <Pressable
                key={racquet.id}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => handleSelect(racquet)}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.avatarBox}>
                    <MyRacquetsIcon color={myColors.neutral30} width={normalize(20)} height={normalize(20)} />
                  </View>
                  <View style={styles.cardTitleWrap}>
                    <TitleText color={myColors.neutral30} weight={700} size={14} lh={20}>
                      {racquet.name}
                    </TitleText>
                    <TitleText color={myColors.neutral40} size={12} lh={16}>
                      {racquet.subtitle}
                    </TitleText>
                  </View>
                  <Pressable style={styles.kebabBtn} hitSlop={8} onPress={() => handleOpenActions(racquet)}>
                    <MoreSvg width={normalize(20)} height={normalize(20)} />
                  </Pressable>
                </View>

                <View style={[styles.badge, isOverdue && styles.badgeOverdue]}>
                  <TitleText color={isOverdue ? myColors.error40 : '#245704'} size={14} lh={24}>
                    {racquet.badgeLabel}
                  </TitleText>
                </View>

                <View style={styles.cardRow}>
                  <TitleText color={myColors.neutral30} size={14} lh={24}>
                    {(t('mains') || 'Mains') + ':'}
                  </TitleText>
                  <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                    {racquet.mains}
                  </TitleText>
                </View>
                <View style={styles.divider} />
                <View style={styles.cardRow}>
                  <TitleText color={myColors.neutral30} size={14} lh={24}>
                    {(t('crosses') || 'Crosses') + ':'}
                  </TitleText>
                  <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                    {racquet.crosses}
                  </TitleText>
                </View>
                <View style={styles.divider} />
                <View style={styles.cardRow}>
                  <TitleText color={myColors.neutral30} size={14} lh={24}>
                    {(t('frequency') || 'Frequency') + ':'}
                  </TitleText>
                  <TitleText color={myColors.neutral30} weight={600} size={14} lh={24}>
                    {racquet.frequency}
                  </TitleText>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </ActionSheet>
  );
}

export default SelectRacquetSheet;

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
  container: { paddingHorizontal: normalize(16), paddingTop: normalize(16), paddingBottom: normalize(24) },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(16),
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(6),
    backgroundColor: myColors.neutral30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRacquetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    height: normalize(48),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: myColors.primary,
    backgroundColor: myColors.primary99,
    marginBottom: normalize(16),
  },
  list: { maxHeight: normalize(420) },
  card: {
    backgroundColor: myColors.white,
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    padding: normalize(16),
    gap: normalize(8),
    marginBottom: normalize(12),
  },
  cardSelected: {
    backgroundColor: myColors.primary40,
    borderColor: myColors.primary90,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
  },
  avatarBox: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary95,
    backgroundColor: myColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: { flex: 1 },
  kebabBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    alignSelf: 'flex-start',
    height: normalize(32),
    paddingHorizontal: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: '#F0FFDA',
    borderWidth: 1,
    borderColor: '#DEFFAE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOverdue: {
    backgroundColor: myColors.error95,
    borderColor: myColors.error80,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  divider: {
    height: 1,
    width: '100%',
    backgroundColor: myColors.neutral90,
  },
});
