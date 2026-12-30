import {
  TennisballSvg,
  PickleballFlatSvg,
  PaddleThumbSvg,
  SquashballSvg,
  RacquetballSvg,
  BadmintonShuttleSvg,
  BocceSvg,
  BasketballSvg,
  VolleyballSvg,
  PlatformTennisSvg,
  CroquetSvg,
  TableTennisThumbSvg,
} from '../assets/icons';

export interface SportPlaceholderConfig {
  titleKey: string;
  bgColor: string;
  textColor: string;
  Icon: React.FC<{width?: number; height?: number}>;
  iconWidth: number;
  iconHeight: number;
  rotateDeg?: number;
}

// Mirrors allSportsData ids in ./data.tsx. Colors/icons match the
// "Programs & Leagues - Placeholders/icons" Figma spec exactly.
export const SPORT_PLACEHOLDERS: Record<number, SportPlaceholderConfig> = {
  1: {titleKey: 'tennis', bgColor: '#E8F8F3', textColor: '#047857', Icon: TennisballSvg, iconWidth: 32, iconHeight: 32},
  2: {titleKey: 'pickleball', bgColor: '#E7F6FD', textColor: '#0369A1', Icon: PickleballFlatSvg, iconWidth: 32, iconHeight: 32},
  3: {titleKey: 'padle', bgColor: '#E2DDDC', textColor: '#B45309', Icon: PaddleThumbSvg, iconWidth: 32, iconHeight: 32},
  4: {titleKey: 'squash', bgColor: '#FFEDEE', textColor: '#BE123C', Icon: SquashballSvg, iconWidth: 32, iconHeight: 32},
  5: {titleKey: 'racquetball', bgColor: '#F4EFFF', textColor: '#6D28D9', Icon: RacquetballSvg, iconWidth: 32, iconHeight: 32},
  6: {titleKey: 'badminton', bgColor: '#FEFFE0', textColor: '#363800', Icon: BadmintonShuttleSvg, iconWidth: 20, iconHeight: 22, rotateDeg: -135},
  18: {titleKey: 'bocce', bgColor: '#E6ECEA', textColor: '#0D4231', Icon: BocceSvg, iconWidth: 32, iconHeight: 32},
  21: {titleKey: 'basketball', bgColor: 'rgba(240,98,45,0.1)', textColor: '#F0622D', Icon: BasketballSvg, iconWidth: 32, iconHeight: 32},
  22: {titleKey: 'volleyball', bgColor: 'rgba(0,89,255,0.1)', textColor: '#0059FF', Icon: VolleyballSvg, iconWidth: 32, iconHeight: 32},
  101: {titleKey: 'platform_tennis', bgColor: '#E9FFFD', textColor: '#005D62', Icon: PlatformTennisSvg, iconWidth: 16, iconHeight: 28, rotateDeg: 45},
  102: {titleKey: 'croquet', bgColor: '#E2DDDC', textColor: '#472D28', Icon: CroquetSvg, iconWidth: 32, iconHeight: 32},
  103: {titleKey: 'table_tennis', bgColor: '#FFEBF7', textColor: '#AC0067', Icon: TableTennisThumbSvg, iconWidth: 32, iconHeight: 32},
};

export const getSportPlaceholder = (sportId?: number | string | null) =>
  sportId != null ? SPORT_PLACEHOLDERS[Number(sportId)] : undefined;
