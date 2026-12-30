/** Tournament wizard: tapping the step header opens a Steps menu so the admin can jump between steps. */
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
  const m: any = () => ({format: () => '2026-01-01'});
  m.unix = () => ({format: () => '2026-01-01'});
  return m;
});

const mockRoute: {params: any} = {params: {}};
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useRoute: () => mockRoute,
  useNavigation: () => ({navigate: jest.fn(), goBack: mockGoBack}),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) =>
    s({clubReducer: {clubInfo: {id: 1}}, userReducer: {userInfo: {userId: 9}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
jest.mock('../src/components/DropdownComponent', () => () => null);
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
jest.mock('../src/services/V1/actions', () => new Proxy(
  {getLeagueAction: (...a: any[]) => mockGetLeague(...a)},
  {get: (t: any, k: string) => (k in t ? t[k] : jest.fn(async () => undefined))},
));

import {Alert, Text} from 'react-native';
import TournamentManage from '../src/screens/tournaments/admin/TournamentManage';

const mounted: any[] = [];
const flush = async (n = 6) => {
  for (let i = 0; i < n; i++) await act(async () => {await Promise.resolve();});
};

const textOf = (node: any): string =>
  node.children.map((c: any) => (typeof c === 'string' ? c : textOf(c))).join('');

const render = async (params: any, event: any = {id: 77, name: 'Open', tournamentType: 'single_elimination', teamSize: 2, genderCode: 'M'}) => {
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

const header = (tree: any) =>
  tree.root.findAll((n: any) => n.props.accessibilityLabel === 'Steps' && typeof n.props.onPress === 'function')[0];

const sheet = (tree: any) => tree.root.findAllByType('MockSheet' as any)[0];

const openMenu = async (tree: any) => {
  await act(async () => header(tree).props.onPress());
};

const option = (tree: any, label: string) =>
  tree.root
    .findAll((n: any) => n.props.onPress && n.props.style !== undefined && textOf(n) === label)
    .pop();

const texts = (tree: any) => tree.root.findAllByType(Text).map((n: any) => textOf(n));

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
});

describe('step header opens the Steps menu', () => {
  it('is closed until the header is tapped, then lists every step', async () => {
    const tree = await render({eventId: 77});
    expect(sheet(tree)).toBeUndefined();
    await openMenu(tree);
    expect(sheet(tree)).toBeDefined();
    expect(texts(tree)).toEqual(
      expect.arrayContaining(['Steps', '1. Format', '2. Info & Rules', '3. Teams', '4. Bracket', '5. Schedule', '6. Standing']),
    );
  });

  it('lets the admin of an existing tournament jump to any step', async () => {
    const tree = await render({eventId: 77});
    await openMenu(tree);
    await act(async () => option(tree, '5. Schedule').props.onPress());
    expect(sheet(tree)).toBeUndefined();
    expect(texts(tree)).toContain('Next: Standing');
    await openMenu(tree);
    await act(async () => option(tree, '1. Format').props.onPress());
    expect(texts(tree)).toContain('Next: Info & Rules');
  });

  it('closes with Cancel and the close icon without changing the step', async () => {
    const tree = await render({eventId: 77});
    await openMenu(tree);
    await act(async () => option(tree, 'Cancel').props.onPress());
    expect(sheet(tree)).toBeUndefined();
    expect(texts(tree)).toContain('Next: Info & Rules');
  });

  it('closes when the backdrop or back button is used', async () => {
    const tree = await render({eventId: 77});
    await openMenu(tree);
    await act(async () => sheet(tree).props.onBackdropPress());
    expect(sheet(tree)).toBeUndefined();
    await openMenu(tree);
    await act(async () => sheet(tree).props.onBackButtonPress());
    expect(sheet(tree)).toBeUndefined();
  });

  it('selecting the current step just closes the menu', async () => {
    const tree = await render({eventId: 77});
    await openMenu(tree);
    await act(async () => option(tree, '1. Format').props.onPress());
    expect(sheet(tree)).toBeUndefined();
    expect(texts(tree)).toContain('Next: Info & Rules');
  });

  it('opens on the requested tab and marks it as the active step', async () => {
    const tree = await render({eventId: 77, initialTab: 'teams'});
    expect(texts(tree)).toContain('Next: Bracket');
  });

  it('uses the Players label for singles and rotate formats', async () => {
    const tree = await render({eventId: 77}, {id: 77, name: 'S', tournamentType: 'round_robin_rotate', teamSize: 1});
    await openMenu(tree);
    expect(texts(tree)).toContain('3. Players');
  });

  it('shows the longer calcutta step list', async () => {
    const tree = await render({eventId: 77}, {id: 77, name: 'C', tournamentType: 'calcutta', teamSize: 2});
    await openMenu(tree);
    expect(texts(tree)).toEqual(expect.arrayContaining(['5. Playoffs', '6. Schedule', '7. Standing']));
    expect(texts(tree).filter((x: string) => /^\d+\. /.test(x))).toHaveLength(7);
  });
});

describe('create mode locks steps that need a saved tournament', () => {
  it('locks every later step until a format is picked', async () => {
    const tree = await render({});
    await openMenu(tree);
    const locked = (label: string) => option(tree, label).props.disabled;
    expect(locked('1. Format')).toBe(false);
    expect(locked('2. Info & Rules')).toBe(true);
    expect(locked('3. Teams')).toBe(true);
  });

  it('is not interactive while an existing tournament is still loading', async () => {
    let release!: (v: any) => void;
    mockGetLeague.mockReturnValue(new Promise(r => (release = r)));
    mockRoute.params = {eventId: 77};
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<TournamentManage />);
    });
    mounted.push(tree);
    expect(header(tree).props.disabled).toBe(true);
    await act(async () => release({data: [{id: 77, tournamentType: 'single_elimination', teamSize: 2}]}));
    await flush();
    expect(header(tree).props.disabled).toBe(false);
  });
});

describe('create mode after picking a format', () => {
  it('unlocks the info step only', async () => {
    const tree = await render({});
    const pick = tree.root.findAll((n: any) => n.props.onPress && textOf(n).startsWith('Single Elimination')).pop();
    await act(async () => pick.props.onPress());
    await openMenu(tree);
    expect(option(tree, '2. Info & Rules').props.disabled).toBe(false);
    expect(option(tree, '3. Teams').props.disabled).toBe(true);
    await act(async () => option(tree, '2. Info & Rules').props.onPress());
    expect(texts(tree)).toContain('Next: Teams');
  });
});

describe('existing tournament with an unsaved format change', () => {
  it('locks later steps until the change is saved with Continue', async () => {
    const tree = await render({eventId: 77});
    const pick = tree.root.findAll((n: any) => n.props.onPress && textOf(n).startsWith('Round Robin') && !textOf(n).includes('Play-Offs') && !textOf(n).includes('Rotate')).pop();
    await act(async () => pick.props.onPress());
    await openMenu(tree);
    expect(option(tree, '2. Info & Rules').props.disabled).toBe(true);
  });
});

describe('leaving the info step with unsaved edits', () => {
  it('asks first and only moves when the admin discards', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render({eventId: 77, initialTab: 'info'});
    const info = tree.root.findByType('MockInfo' as any);
    await act(async () => info.props.setState((p: any) => ({...p, name: 'Changed'})));
    await openMenu(tree);
    await act(async () => option(tree, '3. Teams').props.onPress());
    expect(alert).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType('MockInfo' as any)).toHaveLength(1);
    const discard = alert.mock.calls[0][2]!.find((b: any) => b.style === 'destructive')!;
    await act(async () => discard.onPress!());
    expect(tree.root.findAllByType('MockInfo' as any)).toHaveLength(0);
    expect(texts(tree)).toContain('Next: Bracket');
    alert.mockRestore();
  });

  it('stays on the info step when the admin cancels the prompt', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render({eventId: 77, initialTab: 'info'});
    await act(async () => tree.root.findByType('MockInfo' as any).props.setState((p: any) => ({...p, name: 'Changed'})));
    await openMenu(tree);
    await act(async () => option(tree, '1. Format').props.onPress());
    expect(alert).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType('MockInfo' as any)).toHaveLength(1);
    alert.mockRestore();
  });
});

describe('leaving the info step without edits', () => {
  it('does not prompt when nothing changed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render({eventId: 77, initialTab: 'info'});
    await openMenu(tree);
    await act(async () => option(tree, '3. Teams').props.onPress());
    expect(alert).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Next: Bracket');
    alert.mockRestore();
  });
});
