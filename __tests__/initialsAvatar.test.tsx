/** Initials avatars for match creator/players without a profile image, plus the pure initials/color helpers. */
import React, {useState} from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  const t = (k: string, o?: any) => {
    let s: string = en[k] ?? k;
    if (o && typeof o === 'object') s = s.replace(/{{(\w+)}}/g, (_m, v) => String(o[v] ?? ''));
    return s;
  };
  return {useTranslation: () => ({t, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn()};
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => mockNav}));

const mockAddUser = jest.fn();
const mockRemoveUser = jest.fn();
const mockJoinWaitlist = jest.fn();
const mockLeaveWaitlist = jest.fn();
const mockGames = jest.fn();
const mockCreateChat = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addUserToEventAction: (...a: any[]) => mockAddUser(...a),
  removeUserFromMatchAction: (...a: any[]) => mockRemoveUser(...a),
  joinEventWaitlistAction: (...a: any[]) => mockJoinWaitlist(...a),
  leaveEventWaitlistAction: (...a: any[]) => mockLeaveWaitlist(...a),
  getTournamentGamesAction: (...a: any[]) => mockGames(...a),
  cancelEventAction: jest.fn(),
  ensureGameForEventAction: jest.fn(),
}));
jest.mock('../src/services/V1/Chat', () => ({createChat: (...a: any[]) => mockCreateChat(...a)}));
jest.mock('../src/screens/tournaments/scheduleReserve', () => ({openReserveCourtForMatch: jest.fn()}));
const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));

const mockState: any = {
  clubReducer: {
    clubInfo: {id: 1, timeFormat: 12},
    sports: [{id: 1, name: 'Tennis'}],
    sportsLevel: [
      {id: 10, sportId: 1, name: '2.5'},
      {id: 11, sportId: 1, name: '3.0'},
    ],
  },
  userReducer: {
    userInfo: {userId: 9, firstName: 'Me', profileImage: '', gender: {code: 'M'}},
    userClubs: [{facilityId: 1, roleId: 1}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({useLanguageStyles: () => ({flexDirection: 'row'})}));
jest.mock('../src/constants/data', () => ({calendarAssetsHandler: () => ({icon: null})}));
jest.mock('../src/utils/functions', () => ({Logger: jest.fn(), checkImageUri: (u?: string) => (u && u.startsWith('https') ? u : false)}));
jest.mock('react-native-paper', () => ({ActivityIndicator: () => null}));
jest.mock('@d11/react-native-fast-image', () => (p: any) => {
  const {Text} = require('react-native');
  return <Text>{`img:${p.source.uri}`}</Text>;
});
jest.mock('../src/components/ProfilePlaceholder', () => () => {
  const {Text} = require('react-native');
  return <Text>placeholder</Text>;
});
jest.mock('../src/components/SubmitScoreModal', () => () => null);
jest.mock('../src/assets/icons', () => {
  const I = () => null;
  return {CourtSvg: I, ProgramCalendarSvg: I, ChartSvg: I, PeopleSvg: I, CloseSvg: I, SuccessSvg: I};
});
jest.mock('../src/assets/icons/svg/ClockIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MenuChat', () => () => {
  const {Text} = require('react-native');
  return <Text>chat-icon</Text>;
});
jest.mock('../src/assets/icons/svg/WaitlistIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MatchPlayerPlaceholder', () => () => null);
jest.mock('react-native-modal', () => (p: any) => (p.isVisible ? <>{p.children}</> : null));
jest.mock('../src/components/BottomSheetModalLayout', () => (p: any) => (p.isBottomSheetOpen ? <>{p.children}</> : null));
jest.mock('../src/components/Button', () => () => null);

import MatchCard from '../src/components/MatchCard';
import {AVATAR_PALETTE, getAvatarColor, getInitials} from '../src/utils/avatarInitials';

const future = (days: number, h: number) => moment().startOf('day').add(days, 'days').hour(h).unix();
const baseItem = (extra: any = {}) => ({
  id: 10,
  createdBy: 2,
  startDate: future(2, 10),
  endDate: future(2, 11),
  teamSize: 2,
  sportId: 1,
  genderCode: 'A',
  levelMinId: 10,
  levelMaxId: 11,
  userEvents: [{userId: 2}, {userId: 3}],
  users: [
    {userId: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: ''},
    {userId: 3, firstName: 'Jay', lastName: 'Jones', profileImage: ''},
  ],
  ...extra,
});

let renderer: ReactTestRenderer.ReactTestRenderer;
const hostNodes = (pred: (n: any) => boolean) => renderer.root.findAll(n => typeof n.type === 'string' && pred(n));
const textOf = (n: any) => [].concat(n.props.children ?? []).join('');
const texts = () => hostNodes(n => n.type === 'Text').map(textOf);
const bgOf = (initials: string) => {
  const t = hostNodes(n => n.type === 'Text' && textOf(n) === initials)[0];
  let view: any = t.parent;
  while (view && view.type !== 'View') view = view.parent;
  const style = [].concat(view.props.style).flat(Infinity).filter(Boolean);
  return Object.assign({}, ...style).backgroundColor;
};
const mount = async (item: any) => {
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <MatchCard item={item} userInfo={() => undefined} onUpdate={jest.fn()} onDelete={jest.fn()} />,
    );
  });
};

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  mockGames.mockResolvedValue([]);
});

describe('getInitials', () => {
  it('uses first + last initial uppercased', () => {
    expect(getInitials('chintu', 'chauhan')).toBe('CC');
  });
  it('uses a single letter when only one name part exists', () => {
    expect(getInitials('Samuel')).toBe('S');
    expect(getInitials('Samuel', '')).toBe('S');
    expect(getInitials('Samuel', null)).toBe('S');
    expect(getInitials(undefined, 'Brown')).toBe('B');
  });
  it('takes first and last word for multi-word names', () => {
    expect(getInitials('Faizan', 'ahmad khan')).toBe('FK');
    expect(getInitials('  Faizan  ahmad ', '')).toBe('FA');
  });
  it('ignores the literal null/undefined strings the API can return', () => {
    expect(getInitials('Jay', 'null')).toBe('J');
    expect(getInitials('undefined', 'Jones')).toBe('J');
    expect(getInitials('null', 'null')).toBe('');
  });
  it('returns empty for missing or blank names', () => {
    expect(getInitials()).toBe('');
    expect(getInitials('', '')).toBe('');
    expect(getInitials('   ', '   ')).toBe('');
    expect(getInitials(null, null)).toBe('');
  });
  it('handles non-latin and surrogate-pair first characters without splitting them', () => {
    expect(getInitials('ñandu', 'Éclair')).toBe('ÑÉ');
    expect(getInitials('😀smile', 'Face')).toBe('😀F');
  });
});

describe('getAvatarColor', () => {
  it('is userId modulo palette length, matching the web/backend formula', () => {
    expect(getAvatarColor(0)).toBe(AVATAR_PALETTE[0]);
    expect(getAvatarColor(13)).toBe(AVATAR_PALETTE[3]);
    expect(getAvatarColor('27')).toBe(AVATAR_PALETTE[7]);
    expect(getAvatarColor(10)).toBe(AVATAR_PALETTE[0]);
  });
  it('handles negative, fractional, non-numeric and missing ids', () => {
    expect(getAvatarColor(-13)).toBe(AVATAR_PALETTE[3]);
    expect(getAvatarColor(2.7)).toBe(AVATAR_PALETTE[2]);
    expect(AVATAR_PALETTE).toContain(getAvatarColor('guest@example.com'));
    expect(getAvatarColor('guest@example.com')).toBe(getAvatarColor('guest@example.com'));
    expect(getAvatarColor(undefined)).toBe(AVATAR_PALETTE[0]);
    expect(getAvatarColor(null)).toBe(AVATAR_PALETTE[0]);
  });
});

describe('MatchCard avatars', () => {
  it('shows initials for a creator and a joined player without a profile image', async () => {
    await mount(baseItem());
    expect(texts()).toContain('CC');
    expect(texts()).toContain('JJ');
    expect(texts()).not.toContain('placeholder');
  });

  it('colors each avatar by its user id', async () => {
    await mount(baseItem());
    expect(bgOf('CC')).toBe(getAvatarColor(2));
    expect(bgOf('JJ')).toBe(getAvatarColor(3));
  });

  it('shows the photo, not initials, when a valid image exists', async () => {
    await mount(
      baseItem({
        users: [
          {userId: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: 'https://x.test/a.png'},
          {userId: 3, firstName: 'Jay', lastName: 'Jones', profileImage: ''},
        ],
      }),
    );
    expect(texts()).toContain('img:https://x.test/a.png');
    expect(texts()).not.toContain('CC');
    expect(texts()).toContain('JJ');
  });

  it('falls back to initials when the image uri is not https', async () => {
    await mount(
      baseItem({
        users: [
          {userId: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: 'http://x.test/a.png'},
          {userId: 3, firstName: 'Jay', lastName: 'Jones', profileImage: ''},
        ],
      }),
    );
    expect(texts()).toContain('CC');
  });

  it('uses a single initial when the player has no last name', async () => {
    await mount(
      baseItem({
        users: [
          {userId: 2, firstName: 'Samuel', lastName: null, profileImage: ''},
          {userId: 3, firstName: 'Jay', profileImage: ''},
        ],
      }),
    );
    expect(texts()).toContain('S');
    expect(texts()).toContain('J');
  });

  it('shows the generic placeholder when the user has no name at all', async () => {
    await mount(
      baseItem({
        users: [
          {userId: 2, firstName: '', lastName: '', profileImage: ''},
          {userId: 3, firstName: 'null', lastName: 'null', profileImage: ''},
        ],
      }),
    );
    expect(texts().filter(t => t === 'placeholder').length).toBe(2);
  });

  it('falls back to the userEvents name for a player missing from users (just joined)', async () => {
    await mount(
      baseItem({
        userEvents: [{userId: 2}, {userId: 9, firstName: 'Mina', lastName: 'Ray', profileImage: ''}],
        users: [{userId: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: ''}],
      }),
    );
    expect(texts()).toContain('MR');
  });

  it('renders no player avatars for a match with only the creator, and still shows the creator initials', async () => {
    await mount(
      baseItem({
        userEvents: [{userId: 2}],
        users: [{userId: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: ''}],
      }),
    );
    expect(texts()).toContain('CC');
    expect(texts().filter(t => t.length === 2 && t === t.toUpperCase() && t !== 'CC')).toEqual([]);
  });

  it('uses the creator id for the color when the creator is missing from users', async () => {
    await mount(baseItem({createdBy: 4, userEvents: [{userId: 4}], users: []}));
    expect(texts()).toContain('Unknown');
    expect(texts()).toContain('placeholder');
  });
});
