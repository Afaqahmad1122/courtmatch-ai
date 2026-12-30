import { myColors } from './theme';

export const SPORT_COLORS: Record<string, { bg: string; text: string }> = {
  '1': { bg: 'rgba(16,185,129,0.1)', text: '#047857' },
  '2': { bg: 'rgba(14,165,233,0.1)', text: '#0369A1' },
  '3': { bg: 'rgba(139,92,246,0.1)', text: '#6D28D9' },
  '4': { bg: '#FFE4E6', text: '#BE123C' },
  '5': { bg: 'rgba(245,158,11,0.1)', text: '#B45309' },
  '6': { bg: 'rgba(16,185,129,0.1)', text: '#047857' },
  '7': { bg: 'rgba(245,158,11,0.1)', text: '#B45309' },
  '18': { bg: '#E6ECEA', text: '#0D4231' },
  '21': { bg: 'rgba(224,108,0,0.1)', text: '#E06C00' },
  '22': { bg: 'rgba(14,165,233,0.1)', text: '#0369A1' },
};

export const getSportColors = (sportId: any) =>
  SPORT_COLORS[String(sportId)] ?? { bg: myColors.primary99, text: myColors.primary };

export const getSportName = (s: any) => s?.name ?? s?.sportName ?? s?.sport?.name ?? 'Sport';
export const getSportLevel = (s: any) =>
  s?.levelLabel ?? s?.levelText ?? s?.levelName ?? s?.level?.name ?? s?.level ?? '';
export const getSportId = (s: any) => s?.sportId ?? s?.sport?.id ?? s?.id;
export const getSportLabel = (s: any) => {
  const name = getSportName(s);
  const level = getSportLevel(s);
  return s?.displayText ?? s?.label ?? (level ? `${name} - ${level}` : name);
};
