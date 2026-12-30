/** Tournament wizard: Continue saves the current step's data before moving to the next step. */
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
const mockFlush = jest.fn();
jest.mock('../src/screens/tournaments/admin/teams/TournamentTeams', () => (p: any) => {
  require('react').useEffect(() => {
    p.registerFlush?.(mockFlush);
    return () => p.registerFlush?.(null);
  }, [p.registerFlush]);
  return require('react').createElement('MockTeams', p);
});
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
const mockUpdateType = jest.fn();
jest.mock('../src/services/V1/actions', () => new Proxy(
  {
    getLeagueAction: (...a: any[]) => mockGetLeague(...a),
    getAdditionalWaiversAction: (...a: any[]) => mockListWaivers(...a),
    createAdditionalWaiverAction: (...a: any[]) => mockCreateWaiver(...a),
    updateAdditionalWaiverAction: (...a: any[]) => mockUpdateWaiver(...a),
    deleteAdditionalWaiverAction: (...a: any[]) => mockDeleteWaiver(...a),
    addEventAction: (...a: any[]) => mockAddEvent(...a),
    editEventAction: (...a: any[]) => mockEditEvent(...a),
    updateTournamentTypeAction: (...a: any[]) => mockUpdateType(...a),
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
const pick = async (tree: any, label: string) => {
  const node = tree.root.findAll((n: any) => n.props.onPress && textOf(n).startsWith(label)).pop();
  await act(async () => node.props.onPress());
};
const fillInfo = async (tree: any) => {
  await act(async () =>
    tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Open', sport: '1', type: '1', levelFrom: '1', levelTo: '2', cost: '10'})),
  );
};
const toast = () => require('react-native-toast-message').default.show;

beforeEach(() => {
  jest.clearAllMocks();
  mockListWaivers.mockResolvedValue([]);
  mockCreateWaiver.mockResolvedValue({id: 9});
  mockUpdateWaiver.mockResolvedValue({});
  mockEditEvent.mockResolvedValue({ok: true});
  mockAddEvent.mockResolvedValue({data: {id: 77}});
  mockUpdateType.mockResolvedValue({ok: true});
  mockFlush.mockResolvedValue(true);
});
afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
});

describe('format step', () => {
  it('requires a format', async () => {
    const tree = await render({});
    await press(tree, 'Continue');
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'Select a format'});
    expect(texts(tree)).toContain('Next: Info & Rules');
  });

  it('keeps the choice locally and moves on when the tournament is not created yet', async () => {
    const tree = await render({});
    await pick(tree, 'Single Elimination');
    await press(tree, 'Continue');
    expect(mockUpdateType).not.toHaveBeenCalled();
    expect(mockAddEvent).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Next: Teams');
  });

  it('saves a changed format on an existing tournament before moving on', async () => {
    const tree = await render({eventId: 77});
    await pick(tree, 'Rotate Partner');
    await press(tree, 'Continue');
    expect(mockUpdateType).toHaveBeenCalledTimes(1);
    expect(mockUpdateType).toHaveBeenCalledWith(77, 'round_robin_rotate');
    expect(mockUpdateType.mock.invocationCallOrder[0]).toBeLessThan(mockGetLeague.mock.invocationCallOrder[mockGetLeague.mock.calls.length - 1]);
    expect(texts(tree)).toContain('Next: Teams');
  });

  it('does not call the API when the format is unchanged', async () => {
    const tree = await render({eventId: 77});
    await press(tree, 'Continue');
    expect(mockUpdateType).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Next: Teams');
  });

  it.each([
    ['returns nothing', () => mockUpdateType.mockResolvedValue(false)],
    ['rejects', () => mockUpdateType.mockRejectedValue(new Error('boom'))],
  ])('stays on the format step with an error when saving %s', async (_n, arrange) => {
    arrange();
    const tree = await render({eventId: 77});
    await pick(tree, 'Double Elimination');
    await press(tree, 'Continue');
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(texts(tree)).toContain('Next: Info & Rules');
  });

  it('saves a format changed after the tournament was created in this session', async () => {
    const tree = await render({});
    await pick(tree, 'Single Elimination');
    await press(tree, 'Continue');
    await fillInfo(tree);
    await press(tree, 'Continue');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
    const header = tree.root.findAll((n: any) => n.props.accessibilityLabel === 'Steps' && typeof n.props.onPress === 'function')[0];
    await act(async () => header.props.onPress());
    await press(tree, '1. Format');
    await pick(tree, 'Double Elimination');
    await press(tree, 'Continue');
    expect(mockUpdateType).toHaveBeenCalledWith(77, 'double_elimination');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
  });
});

describe('info step', () => {
  const toInfo = async (params: any = {}) => {
    const tree = await render(params);
    if (!params.eventId) {
      await pick(tree, 'Single Elimination');
      await press(tree, 'Continue');
    } else {
      await press(tree, 'Continue');
    }
    return tree;
  };

  it('creates the tournament with the filled data and moves to the next step', async () => {
    const tree = await toInfo();
    await fillInfo(tree);
    await press(tree, 'Continue');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('does not create or move when required fields are missing', async () => {
    const tree = await toInfo();
    await press(tree, 'Continue');
    expect(mockAddEvent).not.toHaveBeenCalled();
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'Please fill all required fields'});
    expect(texts(tree)).toContain('Next: Teams');
  });

  it('stays on the info step when the creation fails', async () => {
    mockAddEvent.mockResolvedValue({data: {}});
    const tree = await toInfo();
    await fillInfo(tree);
    await press(tree, 'Continue');
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(texts(tree)).toContain('Info & Rules');
  });

  it('saves edits to an existing tournament before moving on', async () => {
    const tree = await toInfo({eventId: 77});
    await act(async () => tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Renamed'})));
    await press(tree, 'Continue');
    expect(mockEditEvent).toHaveBeenCalledTimes(1);
    expect(mockEditEvent.mock.calls[0][0].data.name).toBe('Renamed');
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('does not save when nothing changed', async () => {
    const tree = await toInfo({eventId: 77});
    await press(tree, 'Continue');
    expect(mockEditEvent).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it.each([
    ['returns nothing', () => mockEditEvent.mockResolvedValue(false)],
    ['rejects', () => mockEditEvent.mockRejectedValue(new Error('boom'))],
  ])('stays on the info step with an error when the save %s', async (_n, arrange) => {
    arrange();
    const tree = await toInfo({eventId: 77});
    await act(async () => tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Renamed'})));
    await press(tree, 'Continue');
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(texts(tree)).toContain('Next: Teams');
    expect(tree.root.findAllByType('MockInfo' as any)).toHaveLength(1);
  });

  it('keeps the admin on the info step when the waiver could not be saved and saves it on retry', async () => {
    mockCreateWaiver.mockRejectedValueOnce(new Error('boom'));
    const tree = await toInfo({eventId: 77});
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Continue');
    expect(toast()).toHaveBeenCalledWith({type: 'error', text2: 'Saved, but the waiver could not be saved. Please try again.'});
    expect(texts(tree)).toContain('Next: Teams');
    await press(tree, 'Continue');
    expect(mockCreateWaiver).toHaveBeenCalledTimes(2);
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('a new tournament whose waiver failed is not created twice on retry', async () => {
    mockCreateWaiver.mockRejectedValueOnce(new Error('boom'));
    const tree = await toInfo();
    await fillInfo(tree);
    await press(tree, 'Add a Waiver');
    await act(async () => mockNavigate.mock.calls[0][1].onSave({name: 'W', content: 'c', memberWaiverRule: 'first_check_in', guestWaiverRule: 'per_check_in'}));
    await press(tree, 'Continue');
    expect(texts(tree)).toContain('Next: Teams');
    await press(tree, 'Continue');
    expect(mockAddEvent).toHaveBeenCalledTimes(1);
    expect(mockCreateWaiver).toHaveBeenCalledTimes(2);
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('runs a single save when Continue is tapped twice quickly', async () => {
    let release!: (v: any) => void;
    mockEditEvent.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await toInfo({eventId: 77});
    await act(async () => tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Renamed'})));
    const btn = tree.root.findAll((n: any) => typeof n.props.onPress === 'function' && textOf(n) === 'Continue').pop();
    await act(async () => {
      btn.props.onPress();
      btn.props.onPress();
    });
    await act(async () => release({ok: true}));
    await flush();
    expect(mockEditEvent).toHaveBeenCalledTimes(1);
  });
});

describe('teams step', () => {
  const toTeams = async () => render({eventId: 77, initialTab: 'teams'});

  it('saves the pending capacity before moving on', async () => {
    const tree = await toTeams();
    await press(tree, 'Continue');
    expect(mockFlush).toHaveBeenCalledTimes(1);
    expect(texts(tree)).toContain('Next: Schedule');
  });

  it('stays on the step when the capacity could not be saved', async () => {
    mockFlush.mockResolvedValue(false);
    const tree = await toTeams();
    await press(tree, 'Continue');
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('moves on when the step has nothing to flush', async () => {
    mockFlush.mockResolvedValue(true);
    const tree = await toTeams();
    await press(tree, 'Continue');
    expect(texts(tree)).toContain('Next: Schedule');
  });

  it('can retry after a failed save', async () => {
    mockFlush.mockResolvedValueOnce(false).mockResolvedValue(true);
    const tree = await toTeams();
    await press(tree, 'Continue');
    await press(tree, 'Continue');
    expect(mockFlush).toHaveBeenCalledTimes(2);
    expect(texts(tree)).toContain('Next: Schedule');
  });

  it('flushes only once for a double tap', async () => {
    let release!: (v: any) => void;
    mockFlush.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await toTeams();
    const btn = tree.root.findAll((n: any) => typeof n.props.onPress === 'function' && textOf(n) === 'Continue').pop();
    await act(async () => {
      btn.props.onPress();
      btn.props.onPress();
    });
    await act(async () => release(true));
    await flush();
    expect(mockFlush).toHaveBeenCalledTimes(1);
  });
});

describe('later steps just advance', () => {
  it.each([['rounds', 'Schedule'], ['schedule', 'Standing']])('%s', async (tab, expected) => {
    const tree = await render({eventId: 77, initialTab: tab});
    await press(tree, 'Continue');
    expect(mockEditEvent).not.toHaveBeenCalled();
    expect(mockUpdateType).not.toHaveBeenCalled();
    expect(mockFlush).not.toHaveBeenCalled();
    expect(texts(tree)).toContain(expected);
  });

  it('closes the wizard on Done at the last step', async () => {
    const tree = await render({eventId: 77, initialTab: 'standings'});
    await press(tree, 'Done');
    expect(mockGoBack).toHaveBeenCalled();
  });
});
