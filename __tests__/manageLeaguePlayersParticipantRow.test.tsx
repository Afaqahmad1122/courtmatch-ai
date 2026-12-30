/** Admin Manage Players: league/ladder rows show waiver status, Check-in and a "..." menu; program and match behavior is unchanged. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k], i18n: {language: 'en'}})};
});
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: ({children}: any) => children}));
jest.mock('react-native-gesture-handler', () => ({TextInput: require('react-native').TextInput}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-blob-util', () => ({__esModule: true, default: {}}));
jest.mock('@react-native-documents/picker', () => ({saveDocuments: jest.fn()}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});

const mockRoute: {params: any} = {params: {}};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useRoute: () => mockRoute,
    useNavigation: () => ({navigate: jest.fn()}),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) => s({clubReducer: {clubInfo: {id: 1}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/Button', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/ManageWaitlistModal', () => () => null);
jest.mock('../src/components/AddMemberPaymentOptions', () => () => null);
jest.mock('../src/components/ProgramWaiverRequiredModal', () => () => null);
jest.mock('../src/components/RemoveAndRefundModal', () => {
  const Modal = (p: any) => {
    mockRemoveModalProps.current = p;
    return null;
  };
  return {__esModule: true, default: Modal, getRemoveRefundToast: () => ''};
});
jest.mock('../src/assets/icons', () => ({
  CloseSvg: () => null,
  TickSvg: () => require('react').createElement('MockTick'),
  CrossSvg: () => require('react').createElement('MockCross'),
  MoreSvg: () => require('react').createElement('MockMore'),
  PlusSvg: () => null,
}));
jest.mock('../src/utils/refundTracking', () => ({openRefundTrackingIfAny: jest.fn()}));

const mockRemoveModalProps: {current: any} = {current: null};
const mockGetLeague = jest.fn();
const mockWaivers = jest.fn();
const mockSubmissions = jest.fn();
const mockEventCheckin = jest.fn();
const mockClubCheckin = jest.fn();
const mockWaiverCheckin = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addUserToLeagueAction: jest.fn(),
  addUserToEventAction: jest.fn(),
  addUserToProgramAction: jest.fn(),
  createGuestMemberAction: jest.fn(),
  getLeagueAction: (...a: any[]) => mockGetLeague(...a),
  getFacilityMembersSearchAction: jest.fn(),
  getEventWaitlistAction: jest.fn(async () => []),
  getWaiverCheckinAction: (...a: any[]) => mockWaiverCheckin(...a),
  getAdditionalWaiversAction: (...a: any[]) => mockWaivers(...a),
  getWaiverSubmissionsAction: (...a: any[]) => mockSubmissions(...a),
  checkinClubAction: (...a: any[]) => mockClubCheckin(...a),
  checkInEventAttendeeAction: (...a: any[]) => mockEventCheckin(...a),
  exportSignedWaiversPdfAction: jest.fn(),
  removeUserFromLeagueWithRefundAction: jest.fn(),
  removeUserFromMatchAction: jest.fn(),
  removeUserFromProgramWithRefundAction: jest.fn(),
}));

import {Text} from 'react-native';
import Toast from 'react-native-toast-message';
import ManageLeaguePlayers from '../src/screens/leagues/admin/ManageLeaguePlayers';

const EVENT_ID = 4698;
const USERS = [
  {id: 1, firstName: 'Afaq', lastName: 'KK', email: 'fays@gmail.com'},
  {id: 2, firstName: 'Alen', lastName: 'Wood', email: 'alen@grr.la'},
  {id: 3, firstName: 'Mark', lastName: 'Wood', email: 'MARK@grr.la'},
  {id: 4, firstName: 'Zak', lastName: 'Ryder', email: 'zak@sharklasers.com'},
];

const leagueResponse = (userEvents: any[]) => ({
  data: [{id: EVENT_ID, userEvents, cost: 0}],
  config: {userInfo: USERS},
});

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const mounted: any[] = [];

const render = async (params: any = {}) => {
  mockRoute.params = {eventId: EVENT_ID, capacity: 10, teamSize: 1, eventGenderCode: 'M', ...params};
  let tree: any;
  await act(async () => {
    tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
  });
  await flush();
  await flush();
  mounted.push(tree);
  return tree;
};

const texts = (tree: any) =>
  tree.root.findAllByType(Text).map((n: any) => [].concat(n.props.children).join(''));
const count = (tree: any, name: string) => tree.root.findAllByType(name as any).length;
const pressableWithText = (tree: any, label: string) =>
  tree.root
    .findAll((n: any) => typeof n.props.onPress === 'function' && n.findAllByType(Text).some((t: any) => [].concat(t.props.children).join('') === label));

const waiver = (over: any = {}) => ({id: 77, appliedTo: {type: 'event', id: EVENT_ID}, ...over});

afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRemoveModalProps.current = null;
  mockGetLeague.mockResolvedValue(
    leagueResponse([
      {userId: 1, checkedIn: 0},
      {userId: 2, checkedIn: 0},
      {userId: 3, checkedIn: 1},
      {userId: 4, checkedIn: 0},
    ]),
  );
  mockWaivers.mockResolvedValue([waiver()]);
  mockSubmissions.mockResolvedValue([{userId: 2}, {user: {email: 'mark@GRR.la'}}]);
  mockEventCheckin.mockResolvedValue({status: 200});
  mockClubCheckin.mockResolvedValue({status: 200});
  mockWaiverCheckin.mockResolvedValue({required: true, participants: [{userId: 1, signed: true}]});
});

describe('league rows', () => {
  it('shows League Waiver badge, Check-in and "..." per player, no Remove button', async () => {
    const tree = await render();
    const t = texts(tree);
    expect(t.filter((x: string) => x === 'League Waiver')).toHaveLength(4);
    expect(t.filter((x: string) => x === 'Check In')).toHaveLength(3);
    expect(t.filter((x: string) => x === 'Checked In')).toHaveLength(1);
    expect(count(tree, 'MockMore')).toBe(4);
    expect(t).not.toContain('Remove');
  });

  it('marks signed by userId and by case-insensitive email, others missing', async () => {
    const tree = await render();
    expect(count(tree, 'MockTick')).toBe(2);
    expect(count(tree, 'MockCross')).toBe(2);
  });

  it('uses the ladder label when opened from a ladder', async () => {
    const tree = await render({waiverKind: 'ladder'});
    expect(texts(tree).filter((x: string) => x === 'Ladder Waiver')).toHaveLength(4);
  });

  it('hides the waiver badge when the league has no waiver', async () => {
    mockWaivers.mockResolvedValue([waiver({id: 5, appliedTo: {type: 'event', id: 1}})]);
    const tree = await render();
    expect(texts(tree)).not.toContain('League Waiver');
    expect(mockSubmissions).not.toHaveBeenCalled();
    expect(texts(tree).filter((x: string) => x === 'Check In')).toHaveLength(3);
  });

  it('accepts waiver rows keyed by appliedToId/appliedToType and untyped rows', async () => {
    mockWaivers.mockResolvedValue([{id: 9, appliedToId: EVENT_ID, appliedToType: 'league'}]);
    const tree = await render();
    expect(texts(tree).filter((x: string) => x === 'League Waiver')).toHaveLength(4);
  });

  it('ignores a program-typed waiver with the same id', async () => {
    mockWaivers.mockResolvedValue([waiver({appliedTo: {type: 'program', id: EVENT_ID}})]);
    const tree = await render();
    expect(texts(tree)).not.toContain('League Waiver');
  });

  it('survives waiver fetch failures without breaking the list', async () => {
    mockWaivers.mockRejectedValue(new Error('boom'));
    const tree = await render();
    expect(texts(tree)).not.toContain('League Waiver');
    expect(count(tree, 'MockMore')).toBe(4);
  });

  it('survives submissions fetch failure (no badge, rows still render)', async () => {
    mockSubmissions.mockRejectedValue(new Error('boom'));
    const tree = await render();
    expect(texts(tree)).not.toContain('League Waiver');
    expect(count(tree, 'MockMore')).toBe(4);
  });

  it('handles undefined waivers and submissions lists', async () => {
    mockWaivers.mockResolvedValue(undefined);
    let tree = await render();
    expect(texts(tree)).not.toContain('League Waiver');
    mockWaivers.mockResolvedValue([waiver()]);
    mockSubmissions.mockResolvedValue(undefined);
    tree = await render();
    expect(count(tree, 'MockCross')).toBe(4);
  });

  it('Check-in calls the event attendee endpoint (not facility check-in) and flips to Checked In', async () => {
    const tree = await render();
    const [btn] = pressableWithText(tree, 'Check In');
    await act(async () => {
      btn.props.onPress();
    });
    await flush();
    expect(mockEventCheckin).toHaveBeenCalledTimes(1);
    expect(mockEventCheckin).toHaveBeenCalledWith({eventId: EVENT_ID, userId: 1});
    expect(mockClubCheckin).not.toHaveBeenCalled();
    expect(texts(tree).filter((x: string) => x === 'Checked In')).toHaveLength(2);
    expect(texts(tree).filter((x: string) => x === 'Check In')).toHaveLength(2);
  });

  it('keeps the button and shows an error when check-in fails', async () => {
    mockEventCheckin.mockRejectedValue({response: {data: {message: 'nope'}}});
    const tree = await render();
    const [btn] = pressableWithText(tree, 'Check In');
    await act(async () => {
      btn.props.onPress();
    });
    await flush();
    expect(Toast.show).toHaveBeenCalledWith({type: 'error', text2: 'nope'});
    expect(texts(tree).filter((x: string) => x === 'Check In')).toHaveLength(3);
  });

  it('keeps the button on a non-2xx response', async () => {
    mockEventCheckin.mockResolvedValue({status: 400});
    const tree = await render();
    const [btn] = pressableWithText(tree, 'Check In');
    await act(async () => {
      btn.props.onPress();
    });
    await flush();
    expect(texts(tree).filter((x: string) => x === 'Check In')).toHaveLength(3);
  });

  it('"..." opens the remove modal with the waiver state for that player', async () => {
    const tree = await render();
    const more = tree.root.findAllByType('MockMore' as any)[1];
    let node = more.parent;
    while (node && typeof node.props.onPress !== 'function') node = node.parent;
    await act(async () => {
      node.props.onPress();
    });
    expect(mockRemoveModalProps.current.visible).toBe(true);
    expect(mockRemoveModalProps.current.memberName).toBe('Alen Wood');
    expect(mockRemoveModalProps.current.waiverSigned).toBe(true);
    expect(mockRemoveModalProps.current.domain).toBe('league');
  });

  it('ignores a waiver response that arrives after unmount', async () => {
    let resolveWaivers: (v: any) => void = () => {};
    mockWaivers.mockReturnValue(new Promise(r => (resolveWaivers = r)));
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const tree = await render();
    await act(async () => {
      tree.unmount();
    });
    await act(async () => {
      resolveWaivers([waiver()]);
    });
    await flush();
    expect(mockSubmissions).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('empty league renders the empty state', async () => {
    mockGetLeague.mockResolvedValue(leagueResponse([]));
    const tree = await render();
    expect(texts(tree)).toContain('No players enrolled yet');
    expect(count(tree, 'MockMore')).toBe(0);
  });
});

describe('program rows (unchanged)', () => {
  it('uses the program waiver state, facility check-in and Program Waiver label', async () => {
    const tree = await render({eventType: 'program'});
    expect(mockSubmissions).not.toHaveBeenCalled();
    expect(texts(tree).filter((x: string) => x === 'Program Waiver')).toHaveLength(4);
    expect(count(tree, 'MockTick')).toBe(1);
    const [btn] = pressableWithText(tree, 'Check In');
    await act(async () => {
      btn.props.onPress();
    });
    await flush();
    expect(mockClubCheckin).toHaveBeenCalledWith({clubId: 1, userId: 1, guests: null, eventId: EVENT_ID});
    expect(mockEventCheckin).not.toHaveBeenCalled();
  });

  it('marks program participants signed from the program waiver submissions (userId and email)', async () => {
    mockWaiverCheckin.mockResolvedValue({required: false});
    mockWaivers.mockResolvedValue([waiver({appliedTo: {type: 'program', id: EVENT_ID}})]);
    mockSubmissions.mockResolvedValue([{userId: 2}, {user: {email: 'mark@GRR.la'}}]);
    const tree = await render({eventType: 'program'});
    expect(mockSubmissions).toHaveBeenCalledWith({waiverId: 77});
    expect(texts(tree).filter((x: string) => x === 'Program Waiver')).toHaveLength(4);
    expect(count(tree, 'MockTick')).toBe(2);
    expect(count(tree, 'MockCross')).toBe(2);
  });

  it('ignores a league-typed waiver with the same id for programs', async () => {
    mockWaiverCheckin.mockResolvedValue({required: false});
    const tree = await render({eventType: 'program'});
    expect(mockSubmissions).not.toHaveBeenCalled();
    expect(texts(tree)).not.toContain('Program Waiver');
  });

  it('survives program waiver lookup failures', async () => {
    mockWaivers.mockRejectedValue(new Error('boom'));
    const tree = await render({eventType: 'program'});
    expect(texts(tree).filter((x: string) => x === 'Program Waiver')).toHaveLength(4);
    expect(count(tree, 'MockTick')).toBe(1);
  });

  it('hides the program waiver badge when no waiver is required', async () => {
    mockWaiverCheckin.mockResolvedValue({required: false, participants: []});
    const tree = await render({eventType: 'program'});
    expect(texts(tree)).not.toContain('Program Waiver');
  });
});

describe('match rows (unchanged)', () => {
  it('keeps the plain Remove button and fetches no waiver data', async () => {
    const tree = await render({eventType: 'match'});
    expect(texts(tree).filter((x: string) => x === 'Remove')).toHaveLength(4);
    expect(count(tree, 'MockMore')).toBe(0);
    expect(mockWaivers).not.toHaveBeenCalled();
    expect(mockWaiverCheckin).not.toHaveBeenCalled();
  });
});
