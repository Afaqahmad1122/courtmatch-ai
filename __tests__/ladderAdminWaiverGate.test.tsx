/** Admin adds a player or team to a ladder: enrollment is blocked until every added member signs the waiver. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {
    useTranslation: () => ({
      t: (k: string, o?: Record<string, string>) =>
        String(en[k] ?? k).replace(/\{\{(\w+)\}\}/g, (_m, key) => o?.[key] ?? ''),
      i18n: {language: 'en'},
    }),
  };
});
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: ({children}: any) => children}));
jest.mock('react-native-gesture-handler', () => ({TextInput: require('react-native').TextInput}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-qrcode-svg', () => (props: any) =>
  require('react').createElement('MockQr', {value: props.value}),
);
const mockToastShow = jest.fn();
jest.mock('react-native-toast-message', () => {
  const Toast: any = (p: any) => require('react').createElement('MockToastHost', p);
  Toast.show = (...a: any[]) => mockToastShow(...a);
  return {__esModule: true, default: Toast};
});
jest.mock('../src/utils/toastConfig', () => ({toastConfig: {}}));

const mockRoute: {params: any} = {params: {}};
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useRoute: () => mockRoute,
  useNavigation: () => ({navigate: jest.fn()}),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) =>
    s({clubReducer: {clubInfo: {id: 1}}, userReducer: {userInfo: {userId: 9}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/TextInput', () => (p: any) =>
  require('react').createElement('MockSearch', p),
);
jest.mock('../src/components/Button', () => (p: any) =>
  require('react').createElement('MockButton', p),
);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/RemoveAndRefundModal', () => ({
  __esModule: true,
  default: () => null,
  getRemoveRefundToast: () => '',
}));
jest.mock('../src/assets/icons', () => ({
  CloseSvg: () => null,
  TickSvg: () => null,
  CrossSvg: () => null,
  MoreSvg: () => null,
  PlusSvg: () => null,
  TimerWarningSvg: () => null,
}));
jest.mock('../src/utils/refundTracking', () => ({openRefundTrackingIfAny: jest.fn()}));
jest.mock('../src/services/socket', () => ({
  getUserSocket: () => ({on: jest.fn(), off: jest.fn()}),
}));

const mockGetLeague = jest.fn();
const mockGetTeams = jest.fn();
const mockSearch = jest.fn();
const mockEnrollment = jest.fn();
const mockAddTeam = jest.fn();
const mockAddLeague = jest.fn();
const mockSendGuest = jest.fn();
const mockSendMember = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addLeagueTeamAction: (...a: any[]) => mockAddTeam(...a),
  addUserToLeagueAction: (...a: any[]) => mockAddLeague(...a),
  delTeamFromLeagueAction: jest.fn(),
  getFacilityMembersSearchAction: (...a: any[]) => mockSearch(...a),
  getLeagueAction: (...a: any[]) => mockGetLeague(...a),
  getLeagueTeamsAction: (...a: any[]) => mockGetTeams(...a),
  removeUserFromLeagueWithRefundAction: jest.fn(),
  getWaiverEnrollmentAction: (...a: any[]) => mockEnrollment(...a),
  sendGuestWaiverAction: (...a: any[]) => mockSendGuest(...a),
  sendMemberWaiverAction: (...a: any[]) => mockSendMember(...a),
}));

import {Text} from 'react-native';
import LadderManageTeams from '../src/screens/ladders/admin/LadderManageTeams';

const EVENT_ID = 7001;
const SAM = {userId: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'};
const ANA = {userId: 22, firstName: 'Ana', lastName: 'Cruz', email: 'ana@example.com'};
const WAIVER = {id: 55, name: 'Ladder Waiver', content: '<p>a</p>'};
const PENDING = {required: true, waivers: [WAIVER]};
const SIGNED = {required: false, waivers: []};

const mounted: any[] = [];
const onDone = jest.fn();

const flush = async (rounds = 4) => {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
};

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
};

const render = async (params: any = {}) => {
  mockRoute.params = {eventId: EVENT_ID, teamSize: 2, capacity: 10, onDone, ...params};
  let tree: any;
  await act(async () => {
    tree = ReactTestRenderer.create(<LadderManageTeams />);
  });
  await flush();
  mounted.push(tree);
  return tree;
};

const texts = (tree: any) =>
  tree.root.findAllByType(Text).map((n: any) => [].concat(n.props.children).join(''));

const button = (tree: any, title: string) =>
  tree.root.findAllByType('MockButton' as any).find((b: any) => b.props.title === title);

const pressButton = async (tree: any, title: string) => {
  const b = button(tree, title);
  expect(b).toBeTruthy();
  await act(async () => {
    await b.props.onPress();
  });
  await flush(6);
};

const pressables = (tree: any, label: string) =>
  tree.root.findAll(
    (n: any) =>
      (typeof n.props.onPress === 'function' || n.props.disabled === true) &&
      n.findAllByType(Text).some((t: any) => [].concat(t.props.children).join('') === label),
  );

const press = async (tree: any, label: string) => {
  const nodes = pressables(tree, label);
  expect(nodes.length).toBeGreaterThan(0);
  await act(async () => {
    nodes[nodes.length - 1].props.onPress();
  });
  await flush(6);
};

const isDisabled = (tree: any, label: string) => {
  const nodes = pressables(tree, label);
  return !!nodes[nodes.length - 1]?.props.disabled;
};

const modalOpen = (tree: any) => texts(tree).includes('Waiver Required');

const pickMembers = async (tree: any, members: any[]) => {
  await pressButton(tree, 'add_team');
  for (const m of members) {
    mockSearch.mockResolvedValue({data: [m]});
    await act(async () => {
      tree.root.findByType('MockSearch' as any).props.onChangeText(m.firstName.toLowerCase());
    });
    await advance(400);
    await press(tree, `${m.firstName} ${m.lastName}`);
  }
};

const unsignedFor = (...userIds: number[]) =>
  mockEnrollment.mockImplementation(async ({userId}: any) =>
    userIds.includes(userId) ? PENDING : SIGNED,
  );

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockEnrollment.mockResolvedValue(SIGNED);
  mockGetTeams.mockResolvedValue([]);
  mockGetLeague.mockResolvedValue({data: [{id: EVENT_ID, userEvents: []}], config: {userInfo: []}});
  mockAddTeam.mockResolvedValue({id: 1});
  mockAddLeague.mockResolvedValue({id: 1});
  mockSendGuest.mockResolvedValue({success: true, url: 'https://x.test/guest-waiver/?token=tok1'});
  mockSendMember.mockResolvedValue({success: true, url: 'https://x.test/guest-waiver/?token=tok2'});
});

afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
  jest.useRealTimers();
});

describe('ladder doubles team without pending waivers', () => {
  it('checks both partners and adds the team', async () => {
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(mockEnrollment).toHaveBeenCalledTimes(2);
    expect(mockEnrollment.mock.calls.map(c => c[0].userId)).toEqual([21, 22]);
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID});
    expect(mockAddTeam).toHaveBeenCalledWith(EVENT_ID, {p1: {userId: 21}, p2: {userId: 22}});
    expect(modalOpen(tree)).toBe(false);
    expect(onDone).toHaveBeenCalled();
  });
});

describe('ladder doubles team with pending waivers', () => {
  it('blocks the team until the first partner signs and offers the four options', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(modalOpen(tree)).toBe(true);
    expect(mockAddTeam).not.toHaveBeenCalled();
    expect(texts(tree)).toContain("Sam hasn't signed the waiver yet.");
    expect(isDisabled(tree, 'Send Via SMS')).toBe(true);
    expect(isDisabled(tree, 'Send Via Email')).toBe(false);
    expect(isDisabled(tree, 'Show QR Code')).toBe(false);
    expect(isDisabled(tree, 'Send Notification on Mobile App')).toBe(false);
    expect(mockEnrollment.mock.calls.map(c => c[0].userId)).toEqual([21]);
  });

  it('adds the team once the partner signs', async () => {
    mockEnrollment.mockImplementation(async () => SIGNED);
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    unsignedFor();
    await advance(3000);
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddTeam).toHaveBeenCalledTimes(1);
    expect(mockAddTeam).toHaveBeenCalledWith(EVENT_ID, {p1: {userId: 21}, p2: {userId: 22}});
  });

  it('asks the second partner too, one after another, and adds the team only after both sign', async () => {
    unsignedFor(21, 22);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(texts(tree)).toContain("Sam hasn't signed the waiver yet.");
    unsignedFor(22);
    await advance(3000);
    expect(modalOpen(tree)).toBe(true);
    expect(texts(tree)).toContain("Ana hasn't signed the waiver yet.");
    expect(mockAddTeam).not.toHaveBeenCalled();
    unsignedFor();
    await advance(3000);
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddTeam).toHaveBeenCalledTimes(1);
  });

  it('skips the first partner when only the second has not signed', async () => {
    unsignedFor(22);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(texts(tree)).toContain("Ana hasn't signed the waiver yet.");
    expect(mockAddTeam).not.toHaveBeenCalled();
    unsignedFor();
    await advance(3000);
    expect(mockAddTeam).toHaveBeenCalledTimes(1);
  });

  it('emails the waiver link for the partner', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    await press(tree, 'Send Via Email');
    expect(mockSendGuest).toHaveBeenCalledWith({
      clubId: 1,
      waiverId: 55,
      data: {
        deliveryMethod: 'email',
        userId: 21,
        guest: {name: 'Sam Lee', email: 'sam@example.com'},
      },
    });
    expect(mockAddTeam).not.toHaveBeenCalled();
  });

  it('shows the QR code for the signing link', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    await press(tree, 'Show QR Code');
    expect(mockSendGuest.mock.calls[0][0].data.deliveryMethod).toBe('qr');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
  });

  it('sends the mobile app notification through the member endpoint', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    await press(tree, 'Send Notification on Mobile App');
    expect(mockSendMember).toHaveBeenCalledWith({waiverId: 55, userId: 21, deliveryMethod: 'qr', eventId: 7001});
    expect(mockSendGuest).not.toHaveBeenCalled();
  });

  it('cancelling the modal adds nothing and lets the admin save again', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    await press(tree, 'Cancel');
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddTeam).not.toHaveBeenCalled();
    unsignedFor();
    await pressButton(tree, 'Save');
    expect(mockAddTeam).toHaveBeenCalledTimes(1);
  });

  it('cancelling on the second partner adds nothing', async () => {
    unsignedFor(21, 22);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    unsignedFor(22);
    await advance(3000);
    expect(texts(tree)).toContain("Ana hasn't signed the waiver yet.");
    await press(tree, 'Cancel');
    expect(modalOpen(tree)).toBe(false);
    await advance(6000);
    expect(mockAddTeam).not.toHaveBeenCalled();
  });

  it('a double tap on Save opens a single modal and checks once', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    const save = button(tree, 'Save');
    await act(async () => {
      save.props.onPress();
      save.props.onPress();
    });
    await flush(6);
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(1);
    expect(mockEnrollment.mock.calls.filter(c => c[0].userId === 21)).toHaveLength(1);
  });
});

describe('ladder waiver lookup failures block the team', () => {
  it.each([
    ['rejects', () => mockEnrollment.mockRejectedValue(new Error('network'))],
    ['returns undefined', () => mockEnrollment.mockResolvedValue(undefined)],
    ['returns a malformed body', () => mockEnrollment.mockResolvedValue({ok: true})],
  ])('when the lookup %s', async (_name, arrange) => {
    arrange();
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(mockAddTeam).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
    expect(button(tree, 'Save').props.disabled).toBe(false);
  });

  it('fails closed when only the second partner lookup fails', async () => {
    mockEnrollment
      .mockResolvedValueOnce(SIGNED)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(SIGNED);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(mockAddTeam).not.toHaveBeenCalled();
    await pressButton(tree, 'Save');
    expect(mockAddTeam).toHaveBeenCalledTimes(1);
  });
});

describe('ladder validation is unchanged', () => {
  it('does not check waivers when the team is incomplete', async () => {
    const tree = await render();
    await pickMembers(tree, [SAM]);
    await pressButton(tree, 'Save');
    expect(mockEnrollment).not.toHaveBeenCalled();
    expect(mockAddTeam).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'error',
      text2: 'select_team_members',
    });
  });

  it('does not check waivers when the ladder is full', async () => {
    mockGetTeams.mockResolvedValue([{id: 1, users: []}, {id: 2, users: []}]);
    const tree = await render({capacity: 4});
    expect(button(tree, 'add_team').props.disabled).toBe(true);
    expect(mockEnrollment).not.toHaveBeenCalled();
  });

  it('reports a failed team creation after the waivers are fine', async () => {
    mockAddTeam.mockResolvedValue(undefined);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'error',
      text2: 'An error occurred',
    });
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('ladder singles added through this screen', () => {
  it('gates a single player and adds them through the league endpoint', async () => {
    unsignedFor(21);
    const tree = await render({teamSize: 1});
    await pressButton(tree, 'Add player');
    mockSearch.mockResolvedValue({data: [SAM]});
    await act(async () => {
      tree.root.findByType('MockSearch' as any).props.onChangeText('sam');
    });
    await advance(400);
    await press(tree, 'Sam Lee');
    await pressButton(tree, 'Save');
    expect(modalOpen(tree)).toBe(true);
    expect(mockAddLeague).not.toHaveBeenCalled();
    unsignedFor();
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
  });
});

describe('unmount safety', () => {
  it('does not add the team when the screen is left while the modal is open', async () => {
    unsignedFor(21);
    const tree = await render();
    await pickMembers(tree, [SAM, ANA]);
    await pressButton(tree, 'Save');
    await act(async () => {
      tree.unmount();
    });
    mounted.splice(0);
    unsignedFor();
    await advance(6000);
    expect(mockAddTeam).not.toHaveBeenCalled();
  });
});
