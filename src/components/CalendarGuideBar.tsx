import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalize } from '../utils/responsive';
import { myColors } from '../constants/theme';
import font from '../constants/font.style';
import { SettingsSvg } from '../assets/icons';
import { useAppSelector } from '../redux/hooks';
import { buildCalendarLegend } from '../utils/calendarColors';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import CalendarColorsModal from './CalendarColorsModal';

const VISIBLE_COUNT = 4;

interface CalendarGuideBarProps {
  isAdmin?: boolean;
}

const CalendarGuideBar: React.FC<CalendarGuideBarProps> = ({ isAdmin }) => {
  const { t } = useTranslation();
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const [showAll, setShowAll] = useState(false);
  const [isColorsVisible, setIsColorsVisible] = useState(false);

  const { defaultColors, customColors, customBlockColors, programColors } = useMemo(
    () => buildCalendarLegend(clubInfo),
    [clubInfo],
  );

  const allColors = [
    ...defaultColors,
    ...customColors,
    ...customBlockColors,
    ...programColors,
  ];
  const visibleColors = showAll ? allColors : allColors.slice(0, VISIBLE_COUNT);
  const remainingCount = allColors.length - VISIBLE_COUNT;

  return (
    <>
      <View style={styles.container}>
        <Text style={styles.guideLabel}>{t('guide')}:</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {visibleColors.map(item => (
            <View key={item.id} style={styles.chip}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.chipLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
          ))}

          {!showAll && remainingCount > 0 && (
            <Pressable onPress={() => setShowAll(true)}>
              <Text style={styles.moreText}>+{remainingCount} {t('more')}</Text>
            </Pressable>
          )}
        </ScrollView>

        {isAdmin && (
          <Pressable
            hitSlop={8}
            style={styles.settingsBtn}
            onPress={() => setIsColorsVisible(true)}>
            <SettingsSvg />
          </Pressable>
        )}
      </View>

      {isAdmin && (
        <CalendarColorsModal
          isVisible={isColorsVisible}
          onClose={() => setIsColorsVisible(false)}
          defaultColors={defaultColors}
          customColors={customColors}
          customBlockColors={customBlockColors}
          programColors={programColors}
        />
      )}
    </>
  );
};

export default CalendarGuideBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: normalize(40),
    paddingStart: normalize(16),
    paddingEnd: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  guideLabel: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral30,
    marginEnd: normalize(10),
  },
  scrollContent: {
    alignItems: 'center',
    gap: normalize(14),
    paddingEnd: normalize(10),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  dot: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(3),
  },
  chipLabel: {
    fontFamily: font[500],
    fontSize: normalize(12.5),
    color: myColors.neutral30,
  },
  moreText: {
    fontFamily: font[600],
    fontSize: normalize(12.5),
    color: myColors.primary,
  },
  settingsBtn: {
    marginStart: normalize(8),
    padding: normalize(4),
  },
});
