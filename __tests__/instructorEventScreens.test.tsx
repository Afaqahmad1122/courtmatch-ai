/** Programs and Leagues screens: Instructor-only gets published-only queries and no Draft filter; Admin+Instructor and others keep full access. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  const RefreshControl = (_p: any) => null;
  return {RefreshControl, Pressable: RN.Pressable, ScrollView: RN.ScrollView};
});

const mockNav = {navigate: jest.fn(), isFocused: jest.fn(() => true)};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => mockNav,
    useIsFocused: () => true,
    useFocusEffect: (cb: () => void) => {
      R.useEffect(cb, [cb]);
    },
  };
});

const mockGetLeagues = jest.fn();
const mockGetLeaguesCount = jest.fn();
const mockGetPrograms = jest.fn();
const mockGetProgramsCount = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  LEAGUES_PAGE_SIZE: 50,
  PROGRAMS_PAGE_SIZE: 50,
  getLeaguesTabAction: (...a: any[]) => mockGetLeagues(...a),
  getLeaguesTabCountAction: (...a: any[]) => mockGetLeaguesCount(...a),
  getProgramsTabAction: (...a: any[]) => mockGetPrograms(...a),
  getProgramsTabCountAction: (...a: any[]) => mockGetProgramsCount(...a),
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, sports: [], eventTypes: []}, clubCourts: [], sportsLevel: [], sports: []},
  userReducer: {userClubs: [], userInfo: {userId: 9, gender: {code: 'F'}}},
};
const mockPerm = {canManageLeague: false, canManageLadder: false, canManageTournament: false, canManageProgram: false};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({line: {}, emptyContainer: {}, emptyTxt: {}}),
}));
jest.mock('../src/utils/useFacilityPermission', () => ({useFacilityPermission: () => mockPerm}));
jest.mock('../src/utils/functions', () => ({addUserInfoToData: ({events}: any) => events.data}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/LeagueCard', () => () => null);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/CreateEventFab', () => () => null);
jest.mock('../src/components/SimpleTextInput', () => () => null);
jest.mock('../src/screens/home/HomeListView', () => ({SubTabPills: () => null}));
jest.mock('../src/assets/icons', () => {
  const {Text} = require('react-native');
  return {FiltersSvg: () => <Text>filters-icon</Text>, CloseSvg: () => <Text>close-icon</Text>};
});
jest.mock('../src/assets/icons/svg/SearchIcon', () => () => null);
const mockShowSheet = jest.fn();
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: (...a: any[]) => mockShowSheet(...a)}}));
jest.mock('react-native-skeleton-placeholder', () => {
  const S: any = ({children}: any) => children;
  S.Item = ({children}: any) => children ?? null;
  return {__esModule: true, default: S};
});

import LeaguesScreen from '../src/screens/leagues';
import ProgramsScreen from '../src/screens/programs';

type R = ReactTestRenderer.ReactTestRenderer;
const mounted: R[] = [];

const render = async (Screen: React.ComponentType) => {
  let r!: R;
  await act(async () => {
    r = ReactTestRenderer.create(<Screen />);
  });
  mounted.push(r);
  await act(async () => {});
  return r;
};

const openFilters = async (r: R, sheet: string) => {
  let node: any = r.root.findAllByType(Text).find(n => n.props.children === 'filters-icon')!;
  while (node && typeof node.props?.onPress !== 'function') node = node.parent;
  await act(async () => {
    node.props.onPress();
  });
  return mockShowSheet.mock.calls.filter(c => c[0] === sheet).pop()?.[1].payload;
};

const setClub = (entry: any) => {
  mockState.userReducer.userClubs = entry ? [{facilityId: 1, confirmed: 1, ...entry}] : [];
};
const setPerm = (value: boolean) => {
  mockPerm.canManageLeague = mockPerm.canManageLadder = mockPerm.canManageTournament = value;
  mockPerm.canManageProgram = value;
};

beforeEach(() => {
  jest.clearAllMocks();
  setClub(undefined);
  setPerm(false);
  mockGetLeagues.mockResolvedValue({data: []});
  mockGetPrograms.mockResolvedValue({data: []});
  mockGetLeaguesCount.mockResolvedValue(0);
  mockGetProgramsCount.mockResolvedValue(0);
});

afterEach(async () => {
  while (mounted.length) {
    const r = mounted.pop()!;
    try {
      await act(async () => r.unmount());
    } catch {}
  }
});

const sentAdminFlags = (mock: jest.Mock) => mock.mock.calls.map(c => c[0].isAdmin);
const statusValues = (payload: any) => payload.statusDropdown.map((x: any) => x.value);

const SCENARIOS = [
  {name: 'Instructor-only (roleId 9, admin=1, manage permissions)', entry: {roleId: 9, admin: 1}, perm: true, admin: false, draft: false},
  {name: 'Instructor-only (roleId 9, admin=1, no permissions)', entry: {roleId: 9, admin: 1}, perm: false, admin: false, draft: false},
  {name: 'Instructor-only with roleId as a string', entry: {roleId: '9', admin: '1'}, perm: true, admin: false, draft: false},
  {name: 'Admin+Instructor (roleId 13)', entry: {roleId: 13, admin: 1}, perm: true, admin: true, draft: true},
  {name: 'Club Admin (roleId 4)', entry: {roleId: 4, admin: 1}, perm: true, admin: true, draft: true},
  {name: 'Front Desk (roleId 8) with permissions', entry: {roleId: 8, admin: 1}, perm: true, admin: true, draft: true},
  {name: 'Member (roleId 1)', entry: {roleId: 1, admin: 0}, perm: false, admin: false, draft: false},
  {name: 'No club entry', entry: undefined, perm: false, admin: false, draft: false},
];

describe.each(SCENARIOS)('$name', ({entry, perm, admin, draft}) => {
  beforeEach(() => {
    setClub(entry);
    setPerm(perm);
  });

  it(`Leagues screen requests isAdmin=${admin} for list and counts`, async () => {
    await render(LeaguesScreen);
    expect(mockGetLeagues).toHaveBeenCalled();
    expect(mockGetLeaguesCount).toHaveBeenCalled();
    expect(new Set(sentAdminFlags(mockGetLeagues))).toEqual(new Set([admin]));
    expect(new Set(sentAdminFlags(mockGetLeaguesCount))).toEqual(new Set([admin]));
  });

  it(`Programs screen requests isAdmin=${admin} for list and counts`, async () => {
    await render(ProgramsScreen);
    expect(mockGetPrograms).toHaveBeenCalled();
    expect(mockGetProgramsCount).toHaveBeenCalled();
    expect(new Set(sentAdminFlags(mockGetPrograms))).toEqual(new Set([admin]));
    expect(new Set(sentAdminFlags(mockGetProgramsCount))).toEqual(new Set([admin]));
  });

  it(`Leagues filter ${draft ? 'offers' : 'hides'} Draft`, async () => {
    const payload = await openFilters(await render(LeaguesScreen), 'league-filter-sheet');
    const expected = ['All', 'Published'];
    expect(statusValues(payload)).toEqual(perm && draft ? [...expected, 'Draft'] : expected);
  });

  it('Programs filter drops Draft only for Instructor-only', async () => {
    const payload = await openFilters(await render(ProgramsScreen), 'program-filter-sheet');
    const instructorOnly = Number(entry?.roleId) === 9;
    expect(statusValues(payload)).toEqual(instructorOnly ? ['All', 'Published'] : ['All', 'Published', 'Draft']);
    expect(payload.canManage).toBe(perm);
  });
});

describe('Instructor-only edge cases', () => {
  beforeEach(() => {
    setClub({roleId: 9, admin: 1});
    setPerm(true);
  });

  it('a Draft status selected before never reaches an Instructor-only user (option absent)', async () => {
    const r = await render(LeaguesScreen);
    const payload = await openFilters(r, 'league-filter-sheet');
    expect(payload.statusDropdown.find((x: any) => x.id === 2)).toBeUndefined();
    expect(payload.selectedStatus).toBeUndefined();
  });

  it('uses the entry for the selected facility, not another facility', async () => {
    mockState.userReducer.userClubs = [
      {facilityId: 2, confirmed: 1, roleId: 4, admin: 1},
      {facilityId: 1, confirmed: 1, roleId: 9, admin: 1},
    ];
    await render(ProgramsScreen);
    expect(new Set(sentAdminFlags(mockGetPrograms))).toEqual(new Set([false]));
  });

  it('is admin at a facility where the same user is Club Admin', async () => {
    mockState.userReducer.userClubs = [
      {facilityId: 1, confirmed: 1, roleId: 4, admin: 1},
      {facilityId: 2, confirmed: 1, roleId: 9, admin: 1},
    ];
    await render(ProgramsScreen);
    expect(new Set(sentAdminFlags(mockGetPrograms))).toEqual(new Set([true]));
  });

  it('Programs: management UI gates (canManage) are untouched by the role check', async () => {
    const payload = await openFilters(await render(ProgramsScreen), 'program-filter-sheet');
    expect(payload.canManage).toBe(true);
  });
});
