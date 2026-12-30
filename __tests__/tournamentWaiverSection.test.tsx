/** Tournament wizard info step: the admin can add, edit, configure and remove the tournament waiver. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k], i18n: {language: 'en'}})};
});
jest.mock('react-native-modal', () => (p: any) =>
  p.isVisible ? require('react').createElement('MockSheet', p, p.children) : null,
);
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({children}: any) => children,
  useSafeAreaInsets: () => ({bottom: 0, top: 0}),
}));
jest.mock('react-native-svg', () => ({__esModule: true, default: () => null, Path: () => null, Circle: () => null}));
jest.mock('react-native-gesture-handler', () => ({TextInput: require('react-native').TextInput}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn()}}));
jest.mock('moment', () => {
  const m: any = () => ({format: () => '2026-01-01', unix: () => 1790000000});
  m.unix = () => ({format: () => '2026-01-01'});
  return m;
});

const mockRoute: {params: any} = {params: {}};
const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useRoute: () => mockRoute,
  useNavigation: () => ({navigate: mockNavigate, goBack: mockGoBack}),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) =>
    s({clubReducer: {clubInfo: {id: 1}}, userReducer: {userInfo: {userId: 9}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
const mockDropdowns: any[] = [];
jest.mock('../src/components/DropdownComponent', () => (p: any) => {
  mockDropdowns.push(p);
  return require('react').createElement('MockDropdown', p);
});
jest.mock('../src/components/Button', () => (p: any) => require('react').createElement('MockButton', p));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/screens/tournaments/admin/TournamentInfoFields', () => (p: any) =>
  require('react').createElement('MockInfo', p),
);
jest.mock('../src/screens/tournaments/admin/TournamentFormatIcon', () => () => null);
jest.mock('../src/screens/tournaments/admin/teams/TournamentTeams', () => () => null);
jest.mock('../src/screens/tournaments/TournamentStandingTab', () => () => null);
jest.mock('../src/screens/tournaments/TournamentRoundsTab', () => () => null);
jest.mock('../src/screens/tournaments/CalcuttaPlayoffs', () => () => null);
jest.mock('../src/screens/tournaments/TournamentSchedule', () => () => null);
jest.mock('../src/screens/tournaments/MatchDetailModal', () => () => null);
jest.mock('../src/screens/tournaments/ScoreModal', () => () => null);
jest.mock('../src/screens/tournaments/scheduleReserve', () => ({
  deleteScheduleForMatch: jest.fn(),
  openReserveCourtForMatch: jest.fn(),
}));
jest.mock('../src/utils/tournamentUtils', () => ({mapTournamentDataToBracket: () => null}));

const mockGetLeague = jest.fn();
const mockListWaivers = jest.fn();
const mockCreateWaiver = jest.fn();
const mockUpdateWaiver = jest.fn();
const mockDeleteWaiver = jest.fn();
const mockAddEvent = jest.fn();
const mockEditEvent = jest.fn();
jest.mock('../src/services/V1/actions', () => new Proxy(
  {
    getLeagueAction: (...a: any[]) => mockGetLeague(...a),
    getAdditionalWaiversAction: (...a: any[]) => mockListWaivers(...a),
    createAdditionalWaiverAction: (...a: any[]) => mockCreateWaiver(...a),
    updateAdditionalWaiverAction: (...a: any[]) => mockUpdateWaiver(...a),
    deleteAdditionalWaiverAction: (...a: any[]) => mockDeleteWaiver(...a),
    addEventAction: (...a: any[]) => mockAddEvent(...a),
    editEventAction: (...a: any[]) => mockEditEvent(...a),
  },
  {get: (t: any, k: string) => (k in t ? t[k] : jest.fn(async () => undefined))},
));
jest.mock('../src/utils/eventVisibility', () => ({
  appendVisibilityToForm: jest.fn(),
  isVisibilityPasswordMissing: () => false,
  persistEventAccessLink: jest.fn(async () => undefined),
  readEventVisibility: () => ({}),
  visibilityPayloadFields: () => ({}),
  DEFAULT_EVENT_VISIBILITY: {},
}));

import {Text} from 'react-native';
import TournamentManage from '../src/screens/tournaments/admin/TournamentManage';

const mounted: any[] = [];
const flush = async (n = 8) => {
  for (let i = 0; i < n; i++) await act(async () => {await Promise.resolve();});
};
const textOf = (node: any): string =>
  node.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');
const texts = (tree: any) => tree.root.findAllByType(Text).map((n: any) => textOf(n));

const EVENT = {id: 77, name: 'Open', tournamentType: 'single_elimination', teamSize: 2, genderCode: 'M', sportId: 1, levelMinId: 1, levelMaxId: 2, cost: 10};
const WAIVER = {id: 5, name: 'Tournament Waiver', content: '<p>x</p>', memberRule: 'first_check_in', guestRule: 'per_check_in', appliedTo: {type: 'event', id: 77}};

const render = async (params: any, event: any = EVENT) => {
  mockRoute.params = params;
  mockGetLeague.mockResolvedValue({data: [event]});
  let tree: any;
  await act(async () => {
    tree = ReactTestRenderer.create(<TournamentManage />);
  });
  await flush();
  mounted.push(tree);
  return tree;
};

const press = async (tree: any, label: string) => {
  const node = tree.root.findAll((n: any) => typeof n.props.onPress === 'function' && textOf(n) === label).pop();
  expect(node).toBeDefined();
  await act(async () => {
    await node.props.onPress();
  });
  await flush();
};
const byLabel = (tree: any, label: string) =>
  tree.root.findAll((n: any) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

beforeEach(() => {
  jest.clearAllMocks();
  mockDropdowns.length = 0;
  mockListWaivers.mockResolvedValue([]);
  mockCreateWaiver.mockResolvedValue({id: 9});
  mockUpdateWaiver.mockResolvedValue({});
  mockDeleteWaiver.mockResolvedValue({});
  mockEditEvent.mockResolvedValue({ok: true});
  mockAddEvent.mockResolvedValue({data: {id: 77}});
});
afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
});

describe('tournament waiver on the info step', () => {
  it('offers Add a Waiver when the tournament has none and opens the waiver editor', async () => {
    const tree = await render({eventId: 77, initialTab: 'info'});
    expect(texts(tree)).toEqual(expect.arrayContaining(['Waiver:', 'Add a Waiver']));
    await press(tree, 'Add a Waiver');
    expect(mockNavigate).toHaveBeenCalledWith('AddEditEventWaiver', {
      initialWaiver: null,
      onSave: expect.any(Function),
    });
  });

  it('shows the saved waiver with its rules and edit and remove actions', async () => {
    mockListWaivers.mockResolvedValue([{...WAIVER, memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    expect(texts(tree)).toEqual(expect.arrayContaining(['Tournament Waiver', 'Waiver Rule:', 'Members & Family Members', 'Guests']));
    expect(texts(tree)).not.toContain('Add a Waiver');
    expect(byLabel(tree, 'Edit waiver')).toBeDefined();
    expect(byLabel(tree, 'Remove waiver')).toBeDefined();
  });

  it.each([['an event', 'event'], ['a league', 'league'], ['an untyped', undefined]])('loads %s typed waiver for this tournament only', async (_n, type) => {
    mockListWaivers.mockResolvedValue([
      {...WAIVER, id: 1, name: 'Other tournament', appliedTo: {type, id: 999}},
      {...WAIVER, id: 2, name: 'Mine', appliedTo: {type, id: 77}},
      {...WAIVER, id: 3, name: 'Program one', appliedTo: {type: 'program', id: 77}},
    ]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    expect(texts(tree)).toContain('Mine');
    expect(texts(tree)).not.toContain('Other tournament');
    expect(texts(tree)).not.toContain('Program one');
  });

  it('keeps showing Add a Waiver when loading the waivers fails', async () => {
    mockListWaivers.mockRejectedValue(new Error('network'));
    const tree = await render({eventId: 77, initialTab: 'info'});
    expect(texts(tree)).toContain('Add a Waiver');
  });

  it('shows the waiver the editor returns', async () => {
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    const {onSave} = mockNavigate.mock.calls[0][1];
    await act(async () => onSave({name: 'New Waiver', content: '<p>n</p>', memberWaiverRule: 'per_check_in', guestWaiverRule: 'first_check_in'}));
    expect(texts(tree)).toContain('New Waiver');
    expect(texts(tree)).not.toContain('Add a Waiver');
  });

  it('removes a saved waiver through the API and goes back to Add a Waiver', async () => {
    mockListWaivers.mockResolvedValue([WAIVER]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    await act(async () => byLabel(tree, 'Remove waiver').props.onPress());
    await flush();
    expect(mockDeleteWaiver).toHaveBeenCalledWith({clubId: 1, waiverId: 5});
    expect(texts(tree)).toContain('Add a Waiver');
  });

  it('keeps the waiver and reports an error when removal fails', async () => {
    mockListWaivers.mockResolvedValue([WAIVER]);
    mockDeleteWaiver.mockRejectedValue(new Error('boom'));
    const tree = await render({eventId: 77, initialTab: 'info'});
    await act(async () => byLabel(tree, 'Remove waiver').props.onPress());
    await flush();
    expect(texts(tree)).toContain('Tournament Waiver');
    const Toast = require('react-native-toast-message').default;
    expect(Toast.show).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
  });

  it('removes an unsaved waiver locally without calling the API', async () => {
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'Draft', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await act(async () => byLabel(tree, 'Remove waiver').props.onPress());
    expect(mockDeleteWaiver).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Add a Waiver');
  });

  it('updates the renewal rules from the dropdowns', async () => {
    mockListWaivers.mockResolvedValue([WAIVER]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    const dropdowns = tree.root.findAllByType('MockDropdown' as any);
    expect(dropdowns).toHaveLength(2);
    await act(async () => dropdowns[0].props.onValueChange({value: 'per_check_in', label: 'Per Check-In'}));
    await act(async () => dropdowns[1].props.onValueChange({value: 'first_check_in', label: 'First Check-In'}));
    const latest = tree.root.findAllByType('MockDropdown' as any);
    expect(latest[0].props.value).toEqual({value: 'per_check_in', label: 'Per Check-In'});
    expect(latest[1].props.value).toEqual({value: 'first_check_in', label: 'First Check-In'});
  });
});

describe('saving the tournament persists the waiver', () => {
  const fillCreate = async (tree: any) => {
    const info = tree.root.findByType('MockInfo' as any);
    await act(async () => info.props.setState((p: any) => ({...p, name: 'Open', sport: '1', type: '1', levelFrom: '1', levelTo: '2', cost: '10'})));
  };

  it('creates the waiver for a newly created tournament after the event exists', async () => {
    const tree = await render({}, EVENT);
    mockGetLeague.mockResolvedValue({data: [EVENT]});
    const pick = tree.root.findAll((n: any) => n.props.onPress && textOf(n).startsWith('Single Elimination')).pop();
    await act(async () => pick.props.onPress());
    await press(tree, 'Continue');
    await fillCreate(tree);
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: '<p>c</p>', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Continue');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
    expect(mockCreateWaiver).toHaveBeenCalledTimes(1);
    expect(mockCreateWaiver).toHaveBeenCalledWith({
      clubId: 1,
      data: {
        name: 'W',
        content: '<p>c</p>',
        memberWaiverRule: 'first_check_in',
        guestWaiverRule: 'per_check_in',
        appliedToType: 'event',
        appliedToId: 77,
      },
    });
    expect(mockAddEvent.mock.invocationCallOrder[0]).toBeLessThan(mockCreateWaiver.mock.invocationCallOrder[0]);
  });

  it('does not call the waiver API when no waiver was added', async () => {
    const tree = await render({}, EVENT);
    const pick = tree.root.findAll((n: any) => n.props.onPress && textOf(n).startsWith('Single Elimination')).pop();
    await act(async () => pick.props.onPress());
    await press(tree, 'Continue');
    await fillCreate(tree);
    await press(tree, 'Continue');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
    expect(mockCreateWaiver).not.toHaveBeenCalled();
    expect(mockUpdateWaiver).not.toHaveBeenCalled();
  });

  it('updates the existing waiver when its rules change and the tournament is saved', async () => {
    mockListWaivers.mockResolvedValue([WAIVER]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    const dropdowns = tree.root.findAllByType('MockDropdown' as any);
    await act(async () => dropdowns[0].props.onValueChange({value: 'per_check_in', label: 'Per Check-In'}));
    await press(tree, 'Save');
    expect(mockUpdateWaiver).toHaveBeenCalledTimes(1);
    expect(mockUpdateWaiver.mock.calls[0][0]).toMatchObject({
      clubId: 1,
      waiverId: 5,
      data: {memberWaiverRule: 'per_check_in', guestWaiverRule: 'per_check_in', appliedToType: 'event', appliedToId: 77},
    });
    expect(mockCreateWaiver).not.toHaveBeenCalled();
  });

  it('saves a waiver-only change when Continue is pressed on an existing tournament', async () => {
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Continue');
    expect(mockCreateWaiver).toHaveBeenCalledTimes(1);
    expect(mockCreateWaiver.mock.calls[0][0].data.appliedToId).toBe(77);
  });

  it('does not re-save an unchanged waiver', async () => {
    mockListWaivers.mockResolvedValue([WAIVER]);
    const tree = await render({eventId: 77, initialTab: 'info'});
    await act(async () => tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Renamed'})));
    await press(tree, 'Save');
    expect(mockEditEvent).toHaveBeenCalledTimes(1);
    expect(mockUpdateWaiver).not.toHaveBeenCalled();
    expect(mockCreateWaiver).not.toHaveBeenCalled();
  });

  it('reports a waiver that could not be saved while the tournament itself saved', async () => {
    mockCreateWaiver.mockRejectedValue(new Error('boom'));
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Save');
    const Toast = require('react-native-toast-message').default;
    expect(Toast.show).toHaveBeenCalledWith({
      type: 'error',
      text2: 'Saved, but the waiver could not be saved. Please try again.',
    });
    expect(mockEditEvent).toHaveBeenCalledTimes(1);
  });

  it('treats a create response without an id as a failure', async () => {
    mockCreateWaiver.mockResolvedValue({});
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Save');
    const Toast = require('react-native-toast-message').default;
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(texts(tree)).toContain('W');
  });

  it('creates once even if Save is pressed twice quickly', async () => {
    let release!: (v: any) => void;
    mockCreateWaiver.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render({eventId: 77, initialTab: 'info'});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    const save = tree.root.findAll((n: any) => typeof n.props.onPress === 'function' && textOf(n) === 'Save').pop();
    await act(async () => {
      save.props.onPress();
      save.props.onPress();
    });
    await act(async () => release({id: 9}));
    await flush();
    expect(mockCreateWaiver).toHaveBeenCalledTimes(1);
  });
});
