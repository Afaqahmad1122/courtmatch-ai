/** MatchCard admin/creator controls: menu visibility, edit navigation, cancel (delete) confirm flow and its outcomes. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn()};
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => mockNav}));

const mockCancel = jest.fn();
const mockGames = jest.fn();
const mockEnsureGame = jest.fn();
const mockAddUser = jest.fn();
const mockRemoveUser = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addUserToEventAction: (...a: any[]) => mockAddUser(...a),
  cancelEventAction: (...a: any[]) => mockCancel(...a),
  ensureGameForEventAction: (...a: any[]) => mockEnsureGame(...a),
  getTournamentGamesAction: (...a: any[]) => mockGames(...a),
  joinEventWaitlistAction: jest.fn(),
  leaveEventWaitlistAction: jest.fn(),
  removeUserFromMatchAction: (...a: any[]) => mockRemoveUser(...a),
}));
jest.mock('../src/services/V1/Chat', () => ({createChat: jest.fn()}));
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
    userInfo: {userId: 9, firstName: 'Me', gender: 'M'},
    userClubs: [{facilityId: 1, roleId: 4}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({useLanguageStyles: () => ({flexDirection: 'row'})}));
jest.mock('../src/constants/data', () => ({calendarAssetsHandler: () => ({icon: null})}));
jest.mock('../src/utils/functions', () => ({Logger: jest.fn(), checkImageUri: () => false}));
jest.mock('react-native-paper', () => ({ActivityIndicator: () => null}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/SubmitScoreModal', () => () => null);
jest.mock('../src/assets/icons', () => {
  const I = () => null;
  return {CourtSvg: I, ProgramCalendarSvg: I, ChartSvg: I, PeopleSvg: I, CloseSvg: I, SuccessSvg: I};
});
jest.mock('../src/assets/icons/svg/ClockIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MenuChat', () => () => null);
jest.mock('../src/assets/icons/svg/WaitlistIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MatchPlayerPlaceholder', () => () => null);
jest.mock('react-native-modal', () => (p: any) => (p.isVisible ? <>{p.children}</> : null));
jest.mock('../src/components/BottomSheetModalLayout', () => (p: any) => (p.isBottomSheetOpen ? <>{p.children}</> : null));
jest.mock('../src/components/Button', () => () => null);

import MatchCard from '../src/components/MatchCard';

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
  userEvents: [{userId: 2}],
  users: [{userId: 2, firstName: 'Cr', profileImage: ''}],
  ...extra,
});

let renderer: ReactTestRenderer.ReactTestRenderer;
const hostNodes = (pred: (n: any) => boolean) => renderer.root.findAll(n => typeof n.type === 'string' && pred(n));
const textOf = (n: any) => [].concat(n.props.children ?? []).join('');
const texts = () => hostNodes(n => n.type === 'Text').map(textOf);
const pressText = async (text: string) => {
  const t = hostNodes(n => n.type === 'Text' && textOf(n) === text)[0];
  if (!t) throw new Error(`no text ${text}`);
  let cur: any = t;
  while (cur && typeof cur.props.onPress !== 'function') cur = cur.parent;
  await act(async () => cur.props.onPress());
};
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
const onUpdate = jest.fn();
const onDelete = jest.fn();
const mount = async (item: any = baseItem()) => {
  await act(async () => {
    renderer = ReactTestRenderer.create(<MatchCard item={item} userInfo={() => undefined} onUpdate={onUpdate} onDelete={onDelete} />);
  });
  await flush();
};
const openMenu = () => pressText('•••');
const confirmCancel = async () => {
  await openMenu();
  await pressText('Cancel Match');
};

beforeEach(() => {
  [mockNav.navigate, mockCancel, mockGames, mockEnsureGame, mockAddUser, mockRemoveUser, mockToast, onUpdate, onDelete].forEach(m => m.mockReset());
  mockGames.mockResolvedValue([]);
  mockCancel.mockResolvedValue({status: 200});
  mockState.userReducer.userClubs = [{facilityId: 1, roleId: 4}];
  mockState.userReducer.userInfo = {userId: 9, firstName: 'Me', gender: 'M'};
  mockState.clubReducer.clubInfo = {id: 1, timeFormat: 12};
});
afterEach(() => act(() => renderer?.unmount()));

describe('MatchCard admin controls visibility', () => {
  it.each([4, 8])('role %i sees the admin menu and no Join button', async roleId => {
    mockState.userReducer.userClubs = [{facilityId: 1, roleId}];
    await mount();
    expect(texts()).toContain('•••');
    expect(texts()).not.toContain('Join');
  });

  it('the match creator sees the menu even without an admin role', async () => {
    mockState.userReducer.userClubs = [{facilityId: 1, roleId: 1}];
    await mount(baseItem({createdBy: 9, userEvents: [{userId: 9}], users: [{userId: 9, firstName: 'Me'}]}));
    expect(texts()).toContain('•••');
  });

  it('a regular member sees Join and no admin menu', async () => {
    mockState.userReducer.userClubs = [{facilityId: 1, roleId: 1}];
    await mount();
    expect(texts()).not.toContain('•••');
    expect(texts()).toContain('Join');
  });

  it('an admin role in a different club does not grant the menu', async () => {
    mockState.userReducer.userClubs = [{facilityId: 99, roleId: 4}];
    await mount();
    expect(texts()).not.toContain('•••');
  });

  it('menu items are hidden until the dots are tapped, then all admin actions show', async () => {
    await mount();
    expect(texts()).not.toContain('Edit Match');
    await openMenu();
    expect(texts()).toEqual(expect.arrayContaining(['Manage Players', 'Reserve a court', 'Submit Score', 'Edit Match', 'Cancel Match']));
  });

  it('only loads existing scores for admins or creators', async () => {
    await mount();
    expect(mockGames).toHaveBeenCalledWith(10);
    act(() => renderer.unmount());
    mockGames.mockClear();
    mockState.userReducer.userClubs = [{facilityId: 1, roleId: 1}];
    await mount();
    expect(mockGames).not.toHaveBeenCalled();
  });

  it('shows Edit Score when a game already has set data', async () => {
    mockGames.mockResolvedValue([{teams: [{scores: [{setData: [{a: 6}]}]}, {scores: []}]}]);
    await mount();
    await openMenu();
    expect(texts()).toContain('Edit Score');
  });

  it('shows Completed for a finished match', async () => {
    await mount(baseItem({startDate: future(-2, 10), endDate: future(-2, 11)}));
    expect(texts()).toContain('Completed');
  });
});

describe('MatchCard admin edit', () => {
  it('opens AddMatch in edit mode with the match and closes the menu', async () => {
    const item = baseItem();
    await mount(item);
    await openMenu();
    await pressText('Edit Match');
    expect(mockNav.navigate).toHaveBeenCalledWith('AddMatch', {activeId: item});
    expect(texts()).not.toContain('Cancel Match');
  });

  it('Manage Players opens the roster screen and refreshes the card when done', async () => {
    const item = baseItem();
    await mount(item);
    await openMenu();
    await pressText('Manage Players');
    const [screen, params] = mockNav.navigate.mock.calls[0];
    expect(screen).toBe('ManageLeaguePlayers');
    expect(params).toMatchObject({eventId: 10, capacity: 4, teamSize: 2, eventGenderCode: 'A', eventType: 'match'});
    params.onDone();
    expect(onUpdate).toHaveBeenCalledWith(item);
  });

  it('singles matches pass capacity 2', async () => {
    await mount(baseItem({teamSize: 1}));
    await openMenu();
    await pressText('Manage Players');
    expect(mockNav.navigate.mock.calls[0][1].capacity).toBe(2);
  });

  it('Reserve Court shows an error and does not navigate when the game cannot be created', async () => {
    mockEnsureGame.mockResolvedValue(null);
    await mount();
    await openMenu();
    await pressText('Reserve a court');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
});

describe('MatchCard admin cancel (delete)', () => {
  it('asks for confirmation before doing anything', async () => {
    await mount();
    await confirmCancel();
    expect(texts()).toContain('Delete match?');
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('Cancel in the confirmation keeps the match', async () => {
    await mount();
    await confirmCancel();
    await pressText('Cancel');
    expect(mockCancel).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
    expect(texts()).not.toContain('Delete match?');
  });

  it('Delete cancels the event, removes it from the list and toasts success', async () => {
    await mount();
    await confirmCancel();
    await pressText('Delete');
    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockCancel).toHaveBeenCalledWith(10);
    expect(onDelete).toHaveBeenCalledWith(10);
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'success', text2: 'Match deleted'}));
    expect(texts()).not.toContain('Delete match?');
  });

  it('treats any 2xx status as success', async () => {
    mockCancel.mockResolvedValue({status: 204});
    await mount();
    await confirmCancel();
    await pressText('Delete');
    expect(onDelete).toHaveBeenCalledWith(10);
  });

  it.each([
    ['false', false],
    ['undefined', undefined],
    ['a 500 status', {status: 500}],
    ['a 403 status', {status: 403}],
    ['a response without status', {}],
  ])('keeps the match and shows an error when the server returns %s', async (_n, value) => {
    mockCancel.mockResolvedValue(value);
    await mount();
    await confirmCancel();
    await pressText('Delete');
    expect(onDelete).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('keeps the match and shows an error when the request throws', async () => {
    mockCancel.mockRejectedValue(new Error('network'));
    await mount();
    await confirmCancel();
    await pressText('Delete');
    expect(onDelete).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('does nothing without a selected club', async () => {
    const item = baseItem();
    await mount(item);
    await confirmCancel();
    mockState.clubReducer.clubInfo = {};
    await act(async () => {
      renderer.update(<MatchCard item={item} userInfo={() => undefined} onUpdate={onUpdate} onDelete={onDelete} />);
    });
    await pressText('Delete');
    expect(mockCancel).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('the creator can cancel their own match', async () => {
    mockState.userReducer.userClubs = [{facilityId: 1, roleId: 1}];
    await mount(baseItem({createdBy: 9, userEvents: [{userId: 9}], users: [{userId: 9, firstName: 'Me'}]}));
    await confirmCancel();
    await pressText('Delete');
    expect(mockCancel).toHaveBeenCalledWith(10);
    expect(onDelete).toHaveBeenCalledWith(10);
  });
});
