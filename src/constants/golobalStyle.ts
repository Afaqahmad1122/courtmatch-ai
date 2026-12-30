import { useMemo } from 'react';
import font from './font.style';
import { myColors } from './theme';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { EdgeInsets, useSafeAreaInsets } from 'react-native-safe-area-context';

// TypeScript types for the styles
interface LangStyles {
  textAlign: 'right' | 'left';
  flexDirection: 'row-reverse' | 'row';
  alignItems: 'flex-end' | 'flex-start';
  justifyContent: 'flex-end' | 'flex-start';
  alignSelf: 'flex-start' | 'flex-end';
}

export function useLanguageStyles(): LangStyles {
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  return useMemo(
    () => ({
      textAlign: isRTL ? 'right' : 'left',
      flexDirection: isRTL ? 'row-reverse' : 'row',
      alignItems: isRTL ? 'flex-end' : 'flex-start',
      justifyContent: isRTL ? 'flex-end' : 'flex-start',
      alignSelf: isRTL ? 'flex-end' : 'flex-start',
    }),
    [i18n.language],
  );
}

const getGlobalStyles = (
  props: any,
  langStyles: LangStyles,
  insets: EdgeInsets,
) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    container: {
      flex: 1,
      paddingHorizontal: normalize(16),
    },
    rowBetween: {
      alignItems: 'center',
      justifyContent: 'space-between',
      flexDirection: langStyles.flexDirection,
    },
    line: {
      flex: 1,
      height: normalize(1),
      backgroundColor: myColors.neutral90,
    },
    emptyTxt: {
      fontSize: 16,
      fontFamily: font[700],
      marginTop: normalize(15),
      color: myColors.neutral70,
    },
    emptyContainer: {
      flex: 1,
      alignItems: 'center',
      marginTop: normalize(50),
    },
  });

export function useGlobalStyles() {
  const insets = useSafeAreaInsets();
  const langStyles = useLanguageStyles();

  const styles = useMemo(
    () => getGlobalStyles({}, langStyles, insets),
    [langStyles, insets],
  );

  return styles;
}
