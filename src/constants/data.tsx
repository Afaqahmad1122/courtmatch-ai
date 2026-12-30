import { BadmintonBallSvg, BadmintonSvg, BallMachineSvg, BasketballSvg, BocceSvg, PaddleSvg, PickleballSvg, RacquetballSvg, SquashballSvg, TableTennisSvg, TennisballSvg, TennisRacketSvg, VolleyballSvg } from '../assets/icons'
import { myColors } from './theme';

export interface SportsDataType {
    id: number;
    title: string;
    border: string;
    activeColor: string;
    placeHolder: string;
    isSelected: boolean;
    inActiveColor: string;
    levels: {
        id: number;
        label: string;
        value: string;
        sportId: number;
        isSelected: boolean
    }[];
}

export interface StatusType {
    all: undefined;
    failed: 0;
    canceled: -1;
    confirmed: 1;
    checkedin: 2;
    completed: 3;
}


export const courtsDropDown = [
    { label: 'All', value: '1' },
    { label: 'alpha court', value: '2' },
    { label: 'AwYjopyq', value: '3' },
];

export const genders = [
    { code: 'M', label: 'Male', value: 'Male' },
    { code: 'F', label: 'Female', value: 'Female' },
    { code: 'N', label: 'Non-binary', value: 'Non-binary' },
];

// Gender x team-size combinations used for match/competition-type selectors
// (e.g. linking a reservation to a match, or the Competition Type picker on
// the hide-court-selection booking flow). Mirrors web's eventTypes table.
export const matchTypes = [
    { id: 1, gender: 'M', size: 1, name: "Men's Singles" },
    { id: 2, gender: 'M', size: 2, name: "Men's Doubles" },
    { id: 3, gender: 'F', size: 1, name: "Women's Singles" },
    { id: 4, gender: 'F', size: 2, name: "Women's Doubles" },
    { id: 5, gender: 'A', size: 1, name: 'Mixed Singles' },
    { id: 6, gender: 'A', size: 2, name: 'Mixed Doubles' },
];

// Relationship of the adult signing a waiver on behalf of a minor participant.
export const guardianRelationships = [
    { label: 'Parent', value: 'Parent' },
    { label: 'Legal Guardian', value: 'Legal Guardian' },
    { label: 'Grandparent', value: 'Grandparent' },
    { label: 'Other', value: 'Other' },
];

export const allSportsData: SportsDataType[] = [
    { id: 1, isSelected: false, levels: [], title: 'tennis', activeColor: '#047857', inActiveColor: '#E8F8F3', border: '#C1ECDF', placeHolder: 'tennis_level' },
    { id: 2, isSelected: false, levels: [], title: 'pickleball', activeColor: '#0369A1', inActiveColor: '#E7F6FD', border: '#C7EDFF', placeHolder: 'pickleball_level' },
    { id: 3, isSelected: false, levels: [], title: 'padle', activeColor: '#B45309', inActiveColor: '#FFF9ED', border: '#FFE8BC', placeHolder: 'padle_level' },
    { id: 4, isSelected: false, levels: [], title: 'squash', activeColor: '#BE123C', inActiveColor: '#FFEDEF', border: '#FFDADD', placeHolder: 'squash_level' },
    { id: 5, isSelected: false, levels: [], title: 'racquetball', activeColor: '#6D28D9', inActiveColor: '#F4EFFF', border: '#E2D6FC', placeHolder: 'racquetball_level' },
    { id: 6, isSelected: false, levels: [], title: 'badminton', activeColor: '#363800', inActiveColor: '#FEFFDE', border: '#DCDEAC', placeHolder: 'badminton_level' },
    { id: 18, isSelected: false, levels: [], title: 'bocce', activeColor: '#0D4231', inActiveColor: '#E6ECEA', border: '#CFD9D6', placeHolder: 'bocce_level' },
    { id: 21, isSelected: false, levels: [], title: 'basketball', activeColor: '#C2410C', inActiveColor: '#FFF3EB', border: '#FFDCC0', placeHolder: 'basketball_level' },
    { id: 22, isSelected: false, levels: [], title: 'volleyball', activeColor: '#1D4ED8', inActiveColor: '#EAF1FF', border: '#C9DBFF', placeHolder: 'volleyball_level' },
    { id: 101, isSelected: false, levels: [], title: 'platform_tennis', activeColor: '#005D62', inActiveColor: '#E9FFFD', border: '#D6EFED', placeHolder: 'platform_tennis_level' },
    { id: 102, isSelected: false, levels: [], title: 'croquet', activeColor: '#472D28', inActiveColor: '#EAE9E9', border: '#D5D0CF', placeHolder: 'croquet_level' },
    { id: 103, isSelected: false, levels: [], title: 'table_tennis', activeColor: '#AC0067', inActiveColor: '#FFEBF7', border: '#FFC9EA', placeHolder: 'table_tennis_level' },
]


export const ReserveRentalData = [
    { id: 2, title: 'tennis_racket', icon: <TennisRacketSvg width={68} height={68} /> },
    { id: 3, title: 'ball_machine', icon: <BallMachineSvg width={68} height={68} /> },
    { id: 4, title: 'pickleball', icon: <PickleballSvg width={68} height={68} /> },
    { id: 5, title: 'badminton_racket', icon: <BadmintonSvg width={68} height={68} /> },
]

export const RentalsData = [
    { id: 2, title: 'tennis_racket', icon: <TennisRacketSvg /> },
    { id: 3, title: 'ball_machine', icon: <BallMachineSvg /> },
    { id: 4, title: 'pickleball', icon: <PickleballSvg /> },
    { id: 5, title: 'badminton_racket', icon: <BadmintonSvg /> },
]

export const Rentalssvg = [
    { id: 11, title: 'tennis_racket', icon: <TennisRacketSvg /> },
    { id: 10, title: 'ball_machine', icon: <BallMachineSvg /> },
    { id: 4, title: 'pickleball', icon: <PickleballSvg /> },
    { id: 14, title: 'badminton_racket', icon: <BadmintonSvg /> },
]


export const RentalsType = [
    { id: 1, name: 'Court', code: 'COURT', icon: <></> },
    { id: 2, name: 'Tennis Racket', code: 'TENNIS', icon: <TennisRacketSvg /> },
    { id: 3, name: 'Ball Machine', code: 'BALLMACHINE', icon: <BallMachineSvg /> },
    { id: 4, name: 'Pickleball Racket', code: 'PICKLEBALL', icon: <PickleballSvg /> },
]


const SPORT_CALENDAR_ICONS: Record<number, JSX.Element> = {
  1: <TennisballSvg />,
  2: <PickleballSvg />,
  3: <RacquetballSvg />,
  4: <SquashballSvg />,
  6: <BadmintonBallSvg />,
  7: <PaddleSvg />,
  18: <BocceSvg />,
  21: <BasketballSvg />,
  22: <VolleyballSvg />,
};

export const calendarAssetsHandler = (sportId?: number) => {
  return {
    icon: sportId ? (SPORT_CALENDAR_ICONS[sportId] ?? null) : null,
  };
};

export const sportColors = [
  {sportId: 1, bgColor: '#10B9811A', textColor: '#047857'},
  {sportId: 2, bgColor: '#0EA5E91A', textColor: '#0369A1'},
  {sportId: 3, bgColor: '#8B5CF61A', textColor: '#6D28D9'},
  {sportId: 4, bgColor: '#FFE4E6', textColor: '#BE123C'},
  {sportId: 7, bgColor: '#F59E0B1A', textColor: '#B45309'},
  {sportId: 18, bgColor: '#E6ECEA', textColor: '#0D4231'},
  {sportId: 21, bgColor: '#E06C001A', textColor: '#E06C00'},
  {sportId: 22, bgColor: '#0EA5E91A', textColor: '#0369A1'},
];

// Fallback colors used when a facility hasn't customized its calendarColors
// config (or a specific key is missing) — keeps the calendar from ever
// looking broken/blank. Mirrors the web app's defaults exactly.
export const DEFAULT_RESERVATION_COLOR = '#328EFF';
export const DEFAULT_ADMIN_RESERVATION_COLOR = '#328EFF';
export const DEFAULT_MEMBER_RESERVATION_COLOR = '#FF326C';
export const DEFAULT_LESSON_COLOR = '#5B21B6';
export const DEFAULT_COURTBLOCK_COLOR = '#EF4444';
export const DEFAULT_RESERVED_COLOR = '#6B7280';
export const DEFAULT_PROGRAM_COLORS = ['#5410FF', '#005114', '#BB4100']; // by position/index
export const DEFAULT_PROGRAM_FALLBACK = '#5B21B6';
export const DEFAULT_SECTION_COLORS = {
  ladder: '#009A48',
  league: '#8600D9',
  tournament: '#008990',
  match: '#BE185D',
};

export const reservationStatus: StatusType = {
    'all': undefined,
    'failed': 0,
    'canceled': -1,
    'confirmed': 1,
    'checkedin': 2,
    'completed': 3
} 