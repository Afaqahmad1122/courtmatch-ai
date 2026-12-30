/** Admin adds a member to a program or league: enrollment is blocked until the member signs the waiver. */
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
jest.mock('react-native-blob-util', () => ({__esModule: true, default: {}}));
jest.mock('@react-native-documents/picker', () => ({saveDocuments: jest.fn()}));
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
const mockDropdownProps: {current: any} = {current: null};
jest.mock('../src/components/DropdownComponent', () => (p: any) => {
  mockDropdownProps.current = p;
  return null;
});
jest.mock('../src/components/ManageWaitlistModal', () => () => null);
const mockPaymentProps: {current: any} = {current: null};
jest.mock('../src/components/AddMemberPaymentOptions', () => (p: any) => {
  mockPaymentProps.current = p;
  return require('react').createElement('MockPaymentOptions', p);
});
const mockRemoveProps: {current: any} = {current: null};
jest.mock('../src/components/RemoveAndRefundModal', () => ({
  __esModule: true,
  default: (p: any) => {
    mockRemoveProps.current = p;
    return null;
  },
  getRemoveRefundToast: () => '',
}));
jest.mock('../src/assets/icons', () => ({
  CloseSvg: () => null,
  TickSvg: () => require('react').createElement('MockTick'),
  CrossSvg: () => require('react').createElement('MockCross'),
  MoreSvg: () => null,
  PlusSvg: () => null,
  TimerWarningSvg: () => null,
}));
jest.mock('../src/utils/refundTracking', () => ({openRefundTrackingIfAny: jest.fn()}));

const socketHandlers: Record<string, (p: any) => void> = {};
jest.mock('../src/services/socket', () => ({
  getUserSocket: () => ({
    on: (ev: string, cb: any) => {
      socketHandlers[ev] = cb;
    },
    off: (ev: string) => {
      delete socketHandlers[ev];
    },
  }),
}));

const mockGetLeague = jest.fn();
const mockSearch = jest.fn();
const mockEnrollment = jest.fn();
const mockAddProgram = jest.fn();
const mockAddLeague = jest.fn();
const mockAddEvent = jest.fn();
const mockSendGuest = jest.fn();
const mockSendMember = jest.fn();
const mockCreateGuest = jest.fn();
const mockWaiverCheckin = jest.fn();
const mockProgramWaivers = jest.fn();
const mockSubmissions = jest.fn();
const mockGuestIds = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addUserToLeagueAction: (...a: any[]) => mockAddLeague(...a),
  addUserToEventAction: (...a: any[]) => mockAddEvent(...a),
  addUserToProgramAction: (...a: any[]) => mockAddProgram(...a),
  createGuestMemberAction: (...a: any[]) => mockCreateGuest(...a),
  getLeagueAction: (...a: any[]) => mockGetLeague(...a),
  getFacilityMembersSearchAction: (...a: any[]) => mockSearch(...a),
  getEventWaitlistAction: jest.fn(async () => []),
  getWaiverCheckinAction: (...a: any[]) => mockWaiverCheckin(...a),
  getAdditionalWaiversAction: (...a: any[]) => mockProgramWaivers(...a),
  getWaiverSubmissionsAction: (...a: any[]) => mockSubmissions(...a),
  checkinClubAction: jest.fn(),
  checkInEventAttendeeAction: jest.fn(),
  exportSignedWaiversPdfAction: jest.fn(),
  removeUserFromLeagueWithRefundAction: jest.fn(),
  removeUserFromMatchAction: jest.fn(),
  removeUserFromProgramWithRefundAction: jest.fn(),
  getGuestMemberIdsAction: (...a: any[]) => mockGuestIds(...a),
  getWaiverEnrollmentAction: (...a: any[]) => mockEnrollment(...a),
  sendGuestWaiverAction: (...a: any[]) => mockSendGuest(...a),
  sendMemberWaiverAction: (...a: any[]) => mockSendMember(...a),
}));

import {Text, TextInput} from 'react-native';
import ManageLeaguePlayers from '../src/screens/leagues/admin/ManageLeaguePlayers';

const EVENT_ID = 4698;
const SAM = {userId: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com', phone: '555'};
const WAIVER_A = {id: 55, name: 'Summer Waiver', content: '<p>a</p>'};
const WAIVER_B = {id: 56, name: 'Photo Release', content: '<p>b</p>'};
const PENDING_A = {required: true, waivers: [WAIVER_A]};
const PENDING_B = {required: true, waivers: [WAIVER_B]};
const SIGNED = {required: false, waivers: []};

const mounted: any[] = [];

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

const render = async (params: any = {}, cost: any = 0, extra: any = {}) => {
  mockRoute.params = {
    eventId: EVENT_ID,
    capacity: 10,
    eventType: 'program',
    eventGenderCode: '',
    ...params,
  };
  mockGetLeague.mockResolvedValue({
    data: [{id: EVENT_ID, userEvents: [], cost, ...extra}],
    config: {userInfo: []},
  });
  let tree: any;
  await act(async () => {
    tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
  });
  await flush();
  mounted.push(tree);
  return tree;
};

const search = async (tree: any, query = 'sam') => {
  const input = tree.root.findByType('MockSearch' as any);
  await act(async () => {
    input.props.onChangeText(query);
  });
  await advance(400);
};

const texts = (tree: any) =>
  tree.root.findAllByType(Text).map((n: any) => [].concat(n.props.children).join(''));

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

const addSam = async (tree: any) => {
  await search(tree);
  await press(tree, 'Add');
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.keys(socketHandlers).forEach(k => delete socketHandlers[k]);
  mockSearch.mockResolvedValue({data: [SAM]});
  mockEnrollment.mockResolvedValue(SIGNED);
  mockAddProgram.mockResolvedValue({id: 1});
  mockAddLeague.mockResolvedValue({id: 1});
  mockAddEvent.mockResolvedValue({id: 1});
  mockSendGuest.mockResolvedValue({success: true, url: 'https://x.test/guest-waiver/?token=tok1'});
  mockSendMember.mockResolvedValue({success: true, url: 'https://x.test/guest-waiver/?token=tok2'});
  mockCreateGuest.mockResolvedValue({id: 88});
  mockWaiverCheckin.mockResolvedValue({required: false, participants: []});
  mockProgramWaivers.mockResolvedValue([]);
  mockSubmissions.mockResolvedValue([]);
  mockGuestIds.mockResolvedValue([]);
});

afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
  jest.useRealTimers();
});

describe('program without a pending waiver', () => {
  it('enrolls straight away and checks the waiver for that member only', async () => {
    const tree = await render();
    await addSam(tree);
    expect(mockEnrollment).toHaveBeenCalledTimes(1);
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 21});
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [21], eventId: EVENT_ID});
    expect(modalOpen(tree)).toBe(false);
  });
});

describe('waiver status after enrolling', () => {
  it('refreshes the participants waiver status once the member is added after signing', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    mockWaiverCheckin.mockResolvedValue({required: true, participants: []});
    const tree = await render();
    await addSam(tree);
    const before = mockWaiverCheckin.mock.calls.length;
    mockWaiverCheckin.mockResolvedValue({required: true, participants: [{userId: 21, signed: true}]});
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
    expect(mockWaiverCheckin.mock.calls.length).toBeGreaterThan(before);
  });

  it('refreshes the waiver status after a direct add too', async () => {
    const tree = await render();
    const before = mockWaiverCheckin.mock.calls.length;
    await addSam(tree);
    expect(mockWaiverCheckin.mock.calls.length).toBeGreaterThan(before);
  });
});

describe('manage participants waiver badge after signing', () => {
  it('shows the member as signed right after they sign and are added', async () => {
    const programWaiver = [{id: 55, appliedTo: {type: 'program', id: EVENT_ID}}];
    mockProgramWaivers.mockResolvedValue(programWaiver);
    mockSubmissions.mockResolvedValue([]);
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    mockGetLeague.mockResolvedValue({data: [{id: EVENT_ID, userEvents: [], cost: 0}], config: {userInfo: []}});
    const tree = await render();
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
      config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'}]},
    });
    await act(async () => {
      tree.root.findByType('MockSearch' as any).props.onChangeText('');
    });
    await addSam(tree);
    mockSubmissions.mockResolvedValue([{userId: 21}]);
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
    expect(mockSubmissions.mock.calls.length).toBeGreaterThan(1);
    expect(texts(tree)).toContain('Program Waiver');
    expect(tree.root.findAllByType('MockTick' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('MockCross' as any)).toHaveLength(0);
  });
});

describe('program with a pending waiver', () => {
  it('mounts its own toast host inside the modal so toasts show above it on iOS', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(0);
    await addSam(tree);
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(1);
    await press(tree, 'Cancel');
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(0);
  });

  it('does not enroll and shows the four options with SMS disabled', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    const t = texts(tree);
    expect(t).toContain('Summer Waiver');
    expect(t).toContain("Sam hasn't signed the waiver yet.");
    expect(isDisabled(tree, 'Send Via SMS')).toBe(true);
    expect(isDisabled(tree, 'Send Via Email')).toBe(false);
    expect(isDisabled(tree, 'Show QR Code')).toBe(false);
    expect(isDisabled(tree, 'Send Notification on Mobile App')).toBe(false);
  });

  it('SMS press does nothing', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    const nodes = pressables(tree, 'Send Via SMS');
    expect(nodes[nodes.length - 1].props.onPress).toBeUndefined();
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockSendMember).not.toHaveBeenCalled();
  });

  it('emails the waiver link for the member and the program waiver', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest).toHaveBeenCalledTimes(1);
    expect(mockSendGuest).toHaveBeenCalledWith({
      clubId: 1,
      waiverId: 55,
      data: {
        deliveryMethod: 'email',
        userId: 21,
        guest: {name: 'Sam Lee', email: 'sam@example.com'},
      },
    });
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'success',
      text2: 'Waiver emailed. Waiting for the member to sign.',
    });
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('blocks email when the member has no email address', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    mockSearch.mockResolvedValue({data: [{...SAM, email: undefined}]});
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'error',
      text2: 'This member has no email address.',
    });
  });

  it('shows the QR code for the signing link', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Show QR Code');
    expect(mockSendGuest.mock.calls[0][0].data.deliveryMethod).toBe('qr');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
    expect(texts(tree)).toContain('Ask Sam to scan this QR code to sign the waiver.');
  });

  it('sends the mobile app notification through the member endpoint without email or sms', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Send Notification on Mobile App');
    expect(mockSendMember).toHaveBeenCalledWith({
      waiverId: 55,
      userId: 21,
      deliveryMethod: 'qr',
      eventId: EVENT_ID,
    });
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'success',
      text2: "Notification sent to the member's mobile app.",
    });
  });

  it('shows an inline error when sending fails or returns no success', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    mockSendGuest.mockRejectedValueOnce({description: ['Email required for email delivery']});
    await press(tree, 'Send Via Email');
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Email required for email delivery',
    });
    mockSendGuest.mockResolvedValueOnce(undefined);
    await press(tree, 'Send Via Email');
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Failed to send the waiver. Please try again.',
    });
    mockToastShow.mockClear();
    mockSendGuest.mockResolvedValueOnce({success: true});
    await press(tree, 'Show QR Code');
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Failed to send the waiver. Please try again.',
    });
    expect(tree.root.findAllByType('MockQr' as any)).toHaveLength(0);
    expect(isDisabled(tree, 'Send Via Email')).toBe(false);
  });

  it('enrolls once the polled check reports the waiver signed', async () => {
    mockEnrollment
      .mockResolvedValueOnce(PENDING_A)
      .mockResolvedValueOnce(PENDING_A)
      .mockResolvedValue(SIGNED);
    const tree = await render();
    await addSam(tree);
    await advance(3000);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [21], eventId: EVENT_ID});
    expect(modalOpen(tree)).toBe(false);
    const callsAfter = mockEnrollment.mock.calls.length;
    await advance(10000);
    expect(mockEnrollment.mock.calls.length).toBe(callsAfter);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
  });

  it('enrolls immediately when the socket reports this member signed', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render();
    await addSam(tree);
    expect(socketHandlers['guest_waiver:signed']).toBeDefined();
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
    expect(modalOpen(tree)).toBe(false);
  });

  it('ignores socket events for other members or facilities', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    const before = mockEnrollment.mock.calls.length;
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 22, facilityId: 1, action: 'signed'});
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 2, action: 'signed'});
      socketHandlers['guest_waiver:signed']({guestName: 'Sam Lee'});
    });
    await flush();
    expect(mockEnrollment.mock.calls.length).toBe(before);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('keeps the member out when the socket claims signed but the server still requires it', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
  });

  it('moves to the next unsigned waiver instead of enrolling', async () => {
    mockEnrollment
      .mockResolvedValueOnce({required: true, waivers: [WAIVER_A, WAIVER_B]})
      .mockResolvedValueOnce(PENDING_B)
      .mockResolvedValue(PENDING_B);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Show QR Code');
    expect(tree.root.findAllByType('MockQr' as any)).toHaveLength(1);
    await advance(3000);
    expect(texts(tree)).toContain('Photo Release');
    expect(tree.root.findAllByType('MockQr' as any)).toHaveLength(0);
    expect(mockAddProgram).not.toHaveBeenCalled();
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls.pop()[0].waiverId).toBe(56);
  });

  it('cancel closes the modal, stops polling and never enrolls', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Cancel');
    expect(modalOpen(tree)).toBe(false);
    const calls = mockEnrollment.mock.calls.length;
    mockEnrollment.mockResolvedValue(SIGNED);
    await advance(12000);
    expect(mockEnrollment.mock.calls.length).toBe(calls);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(socketHandlers['guest_waiver:signed']).toBeUndefined();
  });

  it('can be reopened after cancelling and then enrolls once signed', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Cancel');
    await press(tree, 'Add');
    expect(modalOpen(tree)).toBe(true);
    mockEnrollment.mockResolvedValue(SIGNED);
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
  });

  it('ignores late send results after the modal was closed', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    let release: (v: any) => void = () => {};
    mockSendGuest.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Send Via Email');
    await press(tree, 'Cancel');
    await act(async () => {
      release({success: true, url: 'https://x.test/?token=late'});
    });
    await flush();
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('prevents a second send while one is in flight', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    let release: (v: any) => void = () => {};
    mockSendGuest.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(isDisabled(tree, 'Sending...')).toBe(true);
    expect(isDisabled(tree, 'Show QR Code')).toBe(true);
    await press(tree, 'Show QR Code');
    expect(mockSendGuest).toHaveBeenCalledTimes(1);
    await act(async () => {
      release({success: true});
    });
    await flush();
    expect(isDisabled(tree, 'Show QR Code')).toBe(false);
  });
});

describe('waiver lookup failures block enrollment', () => {
  it.each([
    ['rejects', () => mockEnrollment.mockRejectedValue(new Error('network'))],
    ['returns undefined', () => mockEnrollment.mockResolvedValue(undefined)],
    ['returns a malformed body', () => mockEnrollment.mockResolvedValue({ok: true})],
  ])('when the lookup %s', async (_name, arrange) => {
    arrange();
    const tree = await render();
    await addSam(tree);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
    expect(isDisabled(tree, 'Add')).toBe(false);
  });

  it('allows retrying after a failed lookup', async () => {
    mockEnrollment.mockRejectedValueOnce(new Error('network')).mockResolvedValue(SIGNED);
    const tree = await render();
    await addSam(tree);
    await press(tree, 'Add');
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
  });

  it('keeps polling through a transient failure while the modal is open', async () => {
    mockEnrollment
      .mockResolvedValueOnce(PENDING_A)
      .mockRejectedValueOnce(new Error('blip'))
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue(SIGNED);
    const tree = await render();
    await addSam(tree);
    await advance(3000);
    await advance(3000);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
  });
});

describe('double taps', () => {
  it('runs a single lookup and a single enrollment for repeated Add taps', async () => {
    let release: (v: any) => void = () => {};
    mockEnrollment.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render();
    await search(tree);
    const addNodes = pressables(tree, 'Add');
    const add = addNodes[addNodes.length - 1];
    await act(async () => {
      add.props.onPress();
      add.props.onPress();
      add.props.onPress();
    });
    expect(mockEnrollment).toHaveBeenCalledTimes(1);
    await act(async () => {
      release(SIGNED);
    });
    await flush();
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
  });
});

describe('paid program', () => {
  it('opens the payment options only after the waiver is signed', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render({}, 25);
    await addSam(tree);
    expect(modalOpen(tree)).toBe(true);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(modalOpen(tree)).toBe(false);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('opens the payment options straight away when no waiver is required, and Cancel collapses without a lookup', async () => {
    const tree = await render({}, 25);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    const lookups = mockEnrollment.mock.calls.length;
    await press(tree, 'Cancel');
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockEnrollment.mock.calls.length).toBe(lookups);
  });

  it.each([
    ['price tiers only', undefined, {priceTiers: [{price: '120'}]}],
    ['entry fee only', undefined, {entryFee: '120'}],
    ['parent program price', undefined, {parent: {cost: '120'}}],
    ['parent price tiers', undefined, {parent: {priceTiers: [{price: 120}]}}],
  ])('opens the payment options when the price comes from %s', async (_n, cost, extra) => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render({}, cost, extra);
    await addSam(tree);
    await advance(3000);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
  });

  it('still enrolls directly for a free program with no price anywhere', async () => {
    const tree = await render({}, 0, {priceTiers: [{price: '0'}], parent: {}});
    await addSam(tree);
    expect(mockAddProgram).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('never opens the payment options when the lookup fails', async () => {
    mockEnrollment.mockRejectedValue(new Error('network'));
    const tree = await render({}, 25);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });
});

describe('guest added by the admin', () => {
  const addGuest = async (tree: any) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[1].props.onChangeText('Guest');
      inputs[2].props.onChangeText('gus@example.com');
    });
    const submit = tree.root.findAllByType('MockButton' as any)[0];
    await act(async () => {
      await submit.props.onPress();
    });
    await advance(600);
  };

  it('gates the new guest with their entered details and enrolls after signing', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render();
    await addGuest(tree);
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 88});
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Gus Guest');
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls[0][0].data.guest).toMatchObject({
      name: 'Gus Guest',
      email: 'gus@example.com',
    });
    await advance(3000);
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
  });

  it('enrolls the guest directly when no waiver is required and the program is free', async () => {
    const tree = await render();
    await addGuest(tree);
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('creates the guest with the guest role and without auto-enrolling through the event id', async () => {
    const tree = await render();
    await addGuest(tree);
    const payload = mockCreateGuest.mock.calls[0][0];
    expect(payload.roleId).toBe(11);
    expect(payload.eventId).toBeUndefined();
    expect(payload.facilityId).toBe(1);
  });

  it('offers free or paid options for a guest on a paid program instead of enrolling for free', async () => {
    const tree = await render({}, 120);
    await addGuest(tree);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 88,
      eventId: EVENT_ID,
      eventType: 'PROGRAM',
      price: 120,
      firstName: 'Gus',
      email: 'gus@example.com',
    });
    expect(texts(tree)).toContain('Gus Guest');
  });

  it('adds the paid-program guest for free when the admin picks free', async () => {
    const tree = await render({}, 120);
    await addGuest(tree);
    await act(async () => {
      await mockPaymentProps.current.onAddFree();
    });
    await flush();
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('clears the guest payment panel after a paid add and refreshes the roster', async () => {
    const tree = await render({}, 120);
    await addGuest(tree);
    const lookups = mockGetLeague.mock.calls.length;
    await act(async () => {
      mockPaymentProps.current.onPaid({delayed: false});
    });
    await flush();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockGetLeague.mock.calls.length).toBeGreaterThan(lookups);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('cancel dismisses the guest payment panel without enrolling', async () => {
    const tree = await render({}, 120);
    await addGuest(tree);
    await press(tree, 'Cancel');
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('a paid-program guest still goes through the waiver gate before the payment options', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render({}, 120);
    await addGuest(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(modalOpen(tree)).toBe(true);
    await advance(3000);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockAddProgram).not.toHaveBeenCalled();
  });
});

describe('guest creation validation and errors', () => {
  const openGuestForm = async (tree: any, fields: {first?: string; email?: string}) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      if (fields.first !== undefined) inputs[0].props.onChangeText(fields.first);
      if (fields.email !== undefined) inputs[2].props.onChangeText(fields.email);
    });
  };
  const submitGuest = async (tree: any) => {
    await act(async () => {
      tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await flush(6);
  };

  it('blocks a guest without an email before calling the API', async () => {
    const tree = await render();
    await openGuestForm(tree, {first: 'Gus'});
    await submitGuest(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'Email is required'});
  });

  it('blocks a whitespace-only or malformed email', async () => {
    const tree = await render();
    await openGuestForm(tree, {first: 'Gus', email: '   '});
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'Email is required'});
    await openGuestForm(tree, {email: 'not-an-email'});
    await submitGuest(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Please enter a valid email',
    });
  });

  it('requires a first name before anything else', async () => {
    const tree = await render();
    await openGuestForm(tree, {first: '  ', email: 'gus@example.com'});
    await submitGuest(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'First name is required'});
  });

  it('shows the backend validation description instead of the generic exception name', async () => {
    mockCreateGuest.mockRejectedValue({
      status: 400,
      message: 'Bad Request Exception',
      description: ['email should not be empty', 'email must be an email'],
    });
    const tree = await render();
    await openGuestForm(tree, {first: 'Gus', email: 'gus@example.com'});
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'email should not be empty, email must be an email',
    });
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it.each([
    ['a string description', {description: 'Email already used', message: 'Bad Request'}, 'Email already used'],
    ['only a message', {message: 'Server exploded'}, 'Server exploded'],
    ['nested errors', {errors: {error: 'Nested problem'}}, 'Nested problem'],
    ['an empty description array', {description: [], message: 'Fallback msg'}, 'Fallback msg'],
    ['nothing usable', {}, 'An error occurred'],
  ])('falls back sensibly with %s', async (_n, err, expected) => {
    mockCreateGuest.mockRejectedValue(err);
    const tree = await render();
    await openGuestForm(tree, {first: 'Gus', email: 'gus@example.com'});
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: expected});
  });

  it('mounts a toast host inside the guest modal only while it is open', async () => {
    const tree = await render();
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(0);
    await press(tree, 'Add a guest');
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(1);
  });

  it('trims the email sent to the API and creates the guest', async () => {
    const tree = await render();
    await openGuestForm(tree, {first: ' Gus ', email: '  gus@example.com '});
    await submitGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0]).toMatchObject({
      firstName: 'Gus',
      email: 'gus@example.com',
    });
  });

  it('re-enables submitting after a failed attempt', async () => {
    mockCreateGuest.mockRejectedValueOnce({description: ['email must be an email']});
    const tree = await render();
    await openGuestForm(tree, {first: 'Gus', email: 'gus@example.com'});
    await submitGuest(tree);
    mockCreateGuest.mockResolvedValue({id: 88});
    await submitGuest(tree);
    expect(mockCreateGuest).toHaveBeenCalledTimes(2);
    await advance(600);
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
  });
});

describe('guest tag in the roster', () => {
  const rosterOf = (ids: number[]) => ({
    data: [{id: EVENT_ID, userEvents: ids.map(userId => ({userId})), cost: 0}],
    config: {
      userInfo: [
        {id: 21, firstName: 'Sam', lastName: 'Lee'},
        {id: 88, firstName: 'Archer', lastName: 'Lu'},
      ],
    },
  });
  const renderRoster = async (ids: number[], params: any = {}) => {
    mockRoute.params = {eventId: EVENT_ID, capacity: 10, eventType: 'program', eventGenderCode: '', ...params};
    mockGetLeague.mockResolvedValue(rosterOf(ids));
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(6);
    mounted.push(tree);
    return tree;
  };

  it('tags only the enrolled users that are guests and asks only about enrolled users', async () => {
    mockGuestIds.mockResolvedValue([88]);
    const tree = await renderRoster([21, 88]);
    expect(mockGuestIds).toHaveBeenCalledWith({clubId: 1, userIds: [21, 88]});
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
    expect(texts(tree)).toContain('Archer Lu');
  });

  it('shows no tag when nobody is a guest', async () => {
    const tree = await renderRoster([21, 88]);
    expect(texts(tree)).not.toContain('Guest');
  });

  it('keeps the roster working when the guest lookup fails or throws synchronously', async () => {
    mockGuestIds.mockRejectedValue(new Error('boom'));
    let tree = await renderRoster([21, 88]);
    expect(texts(tree)).toContain('Sam Lee');
    expect(texts(tree)).not.toContain('Guest');
    mockGuestIds.mockImplementation(() => {
      throw new Error('sync boom');
    });
    tree = await renderRoster([21, 88]);
    expect(texts(tree)).toContain('Archer Lu');
  });

  it('tags a league roster guest too', async () => {
    mockGuestIds.mockResolvedValue([21]);
    const tree = await renderRoster([21, 88], {eventType: 'league'});
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
  });

  it('tags a freshly added guest after the roster reloads', async () => {
    const tree = await render();
    mockGuestIds.mockResolvedValue([88]);
    mockGetLeague.mockResolvedValue(rosterOf([88]));
    await press(tree, 'Add a guest');
    const fields = tree.root.findAllByType(TextInput);
    await act(async () => {
      fields[0].props.onChangeText('Archer');
      fields[2].props.onChangeText('archer@example.com');
    });
    await act(async () => {
      tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
    expect(mockAddProgram).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
    expect(mockGuestIds).toHaveBeenLastCalledWith({clubId: 1, userIds: [88]});
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
  });

  it('does not set state after unmount when the lookup resolves late', async () => {
    let release: (v: number[]) => void = () => {};
    mockGuestIds.mockReturnValue(new Promise<number[]>(r => (release = r)));
    const tree = await renderRoster([21]);
    await act(async () => {
      tree.unmount();
    });
    mounted.splice(0);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      release([21]);
    });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('match events are unchanged', () => {
  it('never looks up the enrollment waiver and enrolls immediately, even when priced', async () => {
    const tree = await render({eventType: 'match'}, 40);
    await addSam(tree);
    expect(mockEnrollment).not.toHaveBeenCalled();
    expect(mockAddEvent).toHaveBeenCalledWith({userIds: [21], eventId: EVENT_ID});
    expect(modalOpen(tree)).toBe(false);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('adds a guest straight away without the waiver lookup', async () => {
    const tree = await render({eventType: 'match'});
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[2].props.onChangeText('gus@example.com');
    });
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await flush(6);
    expect(mockEnrollment).not.toHaveBeenCalled();
    expect(mockAddEvent).toHaveBeenCalledWith({userIds: [88], eventId: EVENT_ID});
  });
});

describe('league without a pending waiver', () => {
  const league = {eventType: 'league'};

  it('looks the waiver up for that member and enrolls through the league endpoint', async () => {
    const tree = await render(league);
    await addSam(tree);
    expect(mockEnrollment).toHaveBeenCalledTimes(1);
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 21});
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(false);
  });

  it('disables Add while the lookup is in flight and runs a single lookup for repeated taps', async () => {
    let release: (v: any) => void = () => {};
    mockEnrollment.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render(league);
    await search(tree);
    const addNodes = pressables(tree, 'Add');
    const add = addNodes[addNodes.length - 1];
    await act(async () => {
      add.props.onPress();
      add.props.onPress();
    });
    expect(mockEnrollment).toHaveBeenCalledTimes(1);
    expect(isDisabled(tree, '...')).toBe(true);
    await act(async () => {
      release(SIGNED);
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a ladder', {waiverKind: 'ladder'}],
    ['a tournament', {tournamentType: 'round_robin'}],
  ])('gates %s the same way', async (_n, params) => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render({...league, ...params});
    await addSam(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });
});

describe('league with a pending waiver', () => {
  const league = {eventType: 'league'};

  it('does not enroll and shows the four options with SMS disabled', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    const t = texts(tree);
    expect(t).toContain('Summer Waiver');
    expect(t).toContain("Sam hasn't signed the waiver yet.");
    expect(isDisabled(tree, 'Send Via SMS')).toBe(true);
    expect(isDisabled(tree, 'Send Via Email')).toBe(false);
    expect(isDisabled(tree, 'Show QR Code')).toBe(false);
    expect(isDisabled(tree, 'Send Notification on Mobile App')).toBe(false);
    expect(tree.root.findAllByType('MockToastHost' as any)).toHaveLength(1);
  });

  it('SMS press does nothing', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    const nodes = pressables(tree, 'Send Via SMS');
    expect(nodes[nodes.length - 1].props.onPress).toBeUndefined();
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockSendMember).not.toHaveBeenCalled();
  });

  it('emails the signing link for the member and the league waiver', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest).toHaveBeenCalledTimes(1);
    expect(mockSendGuest).toHaveBeenCalledWith({
      clubId: 1,
      waiverId: 55,
      data: {
        deliveryMethod: 'email',
        userId: 21,
        guest: {name: 'Sam Lee', email: 'sam@example.com'},
      },
    });
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'success',
      text2: 'Waiver emailed. Waiting for the member to sign.',
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('blocks email when the member has no email address', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    mockSearch.mockResolvedValue({data: [{...SAM, email: undefined}]});
    const tree = await render(league);
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'error',
      text2: 'This member has no email address.',
    });
  });

  it('shows the QR code and enrolls the member once they sign it', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league);
    await addSam(tree);
    await press(tree, 'Show QR Code');
    expect(mockSendGuest.mock.calls[0][0].data.deliveryMethod).toBe('qr');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
    expect(texts(tree)).toContain('Ask Sam to scan this QR code to sign the waiver.');
    expect(mockAddLeague).not.toHaveBeenCalled();
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
    expect(modalOpen(tree)).toBe(false);
    expect(tree.root.findAllByType('MockQr' as any)).toHaveLength(0);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'success', text2: 'Waiver signed.'});
    expect(mockToastShow).toHaveBeenCalledWith({type: 'success', text2: 'Player added'});
  });

  it('sends the app notification through the member endpoint and enrolls after signing', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league);
    await addSam(tree);
    await press(tree, 'Send Notification on Mobile App');
    expect(mockSendMember).toHaveBeenCalledWith({
      waiverId: 55,
      userId: 21,
      deliveryMethod: 'qr',
      eventId: EVENT_ID,
    });
    expect(mockSendGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({
      type: 'success',
      text2: "Notification sent to the member's mobile app.",
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(modalOpen(tree)).toBe(false);
  });

  it('shows an error and keeps the member out when sending fails', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    mockSendGuest.mockRejectedValueOnce({description: ['Email required for email delivery']});
    await press(tree, 'Send Via Email');
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Email required for email delivery',
    });
    mockSendMember.mockResolvedValueOnce(undefined);
    await press(tree, 'Send Notification on Mobile App');
    expect(mockToastShow).toHaveBeenLastCalledWith({
      type: 'error',
      text2: 'Failed to send the waiver. Please try again.',
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
  });

  it('enrolls once the polled check reports the waiver signed and stops polling afterwards', async () => {
    mockEnrollment
      .mockResolvedValueOnce(PENDING_A)
      .mockResolvedValueOnce(PENDING_A)
      .mockResolvedValue(SIGNED);
    const tree = await render(league);
    await addSam(tree);
    await advance(3000);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(modalOpen(tree)).toBe(false);
    const callsAfter = mockEnrollment.mock.calls.length;
    await advance(10000);
    expect(mockEnrollment.mock.calls.length).toBe(callsAfter);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it('keeps the member out when the socket claims signed but the server still requires it', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 1, action: 'signed'});
      socketHandlers['guest_waiver:signed']({userId: 22, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(true);
  });

  it('moves to the next unsigned league waiver instead of enrolling', async () => {
    mockEnrollment
      .mockResolvedValueOnce({required: true, waivers: [WAIVER_A, WAIVER_B]})
      .mockResolvedValue(PENDING_B);
    const tree = await render(league);
    await addSam(tree);
    await advance(3000);
    expect(texts(tree)).toContain('Photo Release');
    expect(mockAddLeague).not.toHaveBeenCalled();
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls.pop()[0].waiverId).toBe(56);
  });

  it('cancel closes the modal, stops polling and never enrolls, and Add can be retried', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    await press(tree, 'Cancel');
    expect(modalOpen(tree)).toBe(false);
    const calls = mockEnrollment.mock.calls.length;
    await advance(12000);
    expect(mockEnrollment.mock.calls.length).toBe(calls);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(socketHandlers['guest_waiver:signed']).toBeUndefined();
    await press(tree, 'Add');
    expect(modalOpen(tree)).toBe(true);
    mockEnrollment.mockResolvedValue(SIGNED);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it('never enrolls after the screen unmounts and drops the socket listener', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(league);
    await addSam(tree);
    await act(async () => {
      tree.unmount();
    });
    mounted.splice(0);
    const calls = mockEnrollment.mock.calls.length;
    mockEnrollment.mockResolvedValue(SIGNED);
    await advance(12000);
    expect(mockEnrollment.mock.calls.length).toBe(calls);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(socketHandlers['guest_waiver:signed']).toBeUndefined();
  });

  it.each([
    ['rejects', () => mockEnrollment.mockRejectedValue(new Error('network'))],
    ['returns undefined', () => mockEnrollment.mockResolvedValue(undefined)],
    ['returns a malformed body', () => mockEnrollment.mockResolvedValue({ok: true})],
  ])('blocks the add when the lookup %s', async (_name, arrange) => {
    arrange();
    const tree = await render(league);
    await addSam(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(modalOpen(tree)).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
    expect(isDisabled(tree, 'Add')).toBe(false);
  });
});

describe('paid league', () => {
  const league = {eventType: 'league'};

  it('opens the payment options only after the waiver is signed', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, 25);
    await addSam(tree);
    expect(modalOpen(tree)).toBe(true);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(modalOpen(tree)).toBe(false);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 21,
      eventId: EVENT_ID,
      eventType: 'LEAGUE',
      price: 25,
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('opens the payment options straight away when no waiver is required, and Cancel collapses without a lookup', async () => {
    const tree = await render(league, 25);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    const lookups = mockEnrollment.mock.calls.length;
    await press(tree, 'Cancel');
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockEnrollment.mock.calls.length).toBe(lookups);
  });

  it('adds the signed member for free through the league endpoint when the admin picks free', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, 25);
    await addSam(tree);
    await advance(3000);
    await act(async () => {
      await mockPaymentProps.current.onAddFree();
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('refreshes the roster and waiver status after a paid add', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, 25);
    await addSam(tree);
    await advance(3000);
    const rosterLoads = mockGetLeague.mock.calls.length;
    const waiverLoads = mockSubmissions.mock.calls.length + mockProgramWaivers.mock.calls.length;
    await act(async () => {
      mockPaymentProps.current.onPaid({delayed: false});
    });
    await flush();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockGetLeague.mock.calls.length).toBeGreaterThan(rosterLoads);
    expect(mockProgramWaivers.mock.calls.length + mockSubmissions.mock.calls.length).toBeGreaterThan(
      waiverLoads - 1,
    );
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('never opens the payment options when the lookup fails', async () => {
    mockEnrollment.mockRejectedValue(new Error('network'));
    const tree = await render(league, 25);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it.each([
    ['entry fee', undefined, {entryFee: '40'}],
    ['price tiers', undefined, {priceTiers: [{price: '40'}]}],
    ['cost', 40, {}],
  ])('opens the payment options when the league price comes from %s', async (_n, cost, extra) => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, cost, extra);
    await addSam(tree);
    await advance(3000);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
  });

  it('enrolls directly for a free league once the waiver is signed', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, 0);
    await addSam(tree);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });
});

describe('guest added by the admin in a league', () => {
  const league = {eventType: 'league'};

  const addGuest = async (tree: any) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[1].props.onChangeText('Guest');
      inputs[2].props.onChangeText('gus@example.com');
    });
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
  };

  it('is created as a guest without auto-enrolling through the event id', async () => {
    const tree = await render(league);
    await addGuest(tree);
    const payload = mockCreateGuest.mock.calls[0][0];
    expect(payload.roleId).toBe(11);
    expect(payload.eventId).toBeUndefined();
    expect(payload.facilityId).toBe(1);
  });

  it('is gated with the entered details and enrolled through the league endpoint after signing', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league);
    await addGuest(tree);
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 88});
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Gus Guest');
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls[0][0].data.guest).toMatchObject({
      name: 'Gus Guest',
      email: 'gus@example.com',
    });
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    expect(mockAddProgram).not.toHaveBeenCalled();
  });

  it('shows the QR code for the guest and enrolls after they sign', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league);
    await addGuest(tree);
    await press(tree, 'Show QR Code');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 88, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('enrolls the guest directly when no waiver is required and the league is free', async () => {
    const tree = await render(league);
    await addGuest(tree);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('does not enroll the guest when the waiver lookup fails', async () => {
    mockEnrollment.mockRejectedValue(new Error('network'));
    const tree = await render(league);
    await addGuest(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
  });

  it('offers free or paid options for a guest in a paid league instead of enrolling for free', async () => {
    const tree = await render(league, 40);
    await addGuest(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 88,
      eventId: EVENT_ID,
      eventType: 'LEAGUE',
      price: 40,
      firstName: 'Gus',
      email: 'gus@example.com',
    });
    expect(texts(tree)).toContain('Gus Guest');
  });

  it('a paid-league guest goes through the waiver gate before the payment options', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(league, 40);
    await addGuest(tree);
    expect(modalOpen(tree)).toBe(true);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('adds the paid-league guest for free when the admin picks free', async () => {
    const tree = await render(league, 40);
    await addGuest(tree);
    await act(async () => {
      await mockPaymentProps.current.onAddFree();
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
  });

  it('clears the guest payment panel after a paid add and refreshes the roster', async () => {
    const tree = await render(league, 40);
    await addGuest(tree);
    const loads = mockGetLeague.mock.calls.length;
    await act(async () => {
      mockPaymentProps.current.onPaid({delayed: false});
    });
    await flush();
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockGetLeague.mock.calls.length).toBeGreaterThan(loads);
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('cancel dismisses the guest payment panel without enrolling', async () => {
    const tree = await render(league, 40);
    await addGuest(tree);
    await press(tree, 'Cancel');
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    expect(mockAddLeague).not.toHaveBeenCalled();
  });
});

describe('guest gender in a league follows the program form', () => {
  const GENDER_LABELS = ['Male', 'Female', 'Non-binary'];
  const openForm = async (tree: any) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[2].props.onChangeText('gus@example.com');
    });
  };
  const pickGender = async (code: string) => {
    await act(async () => {
      mockDropdownProps.current.onValueChange({value: code});
    });
  };
  const submitGuest = async (tree: any) => {
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
  };

  it.each([
    ['a women league', {eventType: 'league', eventGenderCode: 'F'}],
    ['a men league', {eventType: 'league', eventGenderCode: 'M'}],
    ['a mixed league', {eventType: 'league', eventGenderCode: 'A'}],
    ['a ladder', {eventType: 'league', eventGenderCode: 'F', waiverKind: 'ladder'}],
    ['a program', {eventType: 'program'}],
  ])('offers every gender with none preselected for %s', async (_n, params) => {
    const tree = await render(params);
    await openForm(tree);
    expect(mockDropdownProps.current.data.map((g: any) => g.label)).toEqual(GENDER_LABELS);
    expect(mockDropdownProps.current.value).toBeUndefined();
  });

  it('keeps a match restricted to its own gender with that gender preselected', async () => {
    const tree = await render({eventType: 'match', eventGenderCode: 'F'});
    await openForm(tree);
    expect(mockDropdownProps.current.data.map((g: any) => g.label)).toEqual(['Female']);
    expect(mockDropdownProps.current.value).toEqual({value: 'F', label: 'Female'});
  });

  it('lets a guest of any gender be created and enrolled in a women league', async () => {
    const tree = await render({eventType: 'league', eventGenderCode: 'F'});
    await openForm(tree);
    await pickGender('M');
    expect(tree.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(false);
    await submitGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0].gender).toBe('M');
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('creates the guest without a gender when none is picked, like a program', async () => {
    const tree = await render({eventType: 'league', eventGenderCode: 'F'});
    await openForm(tree);
    await submitGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0].gender).toBeUndefined();
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it('resets the picked gender when the form is reopened', async () => {
    const tree = await render({eventType: 'league', eventGenderCode: 'F'});
    await openForm(tree);
    await pickGender('N');
    expect(mockDropdownProps.current.value).toEqual({value: 'N', label: 'Non-binary'});
    await act(async () => {
      tree.root.findAllByType(require('react-native').Modal)[0].props.onRequestClose();
    });
    await openForm(tree);
    expect(mockDropdownProps.current.value).toBeUndefined();
  });

  it('still blocks the guest button once a gendered league is full', async () => {
    mockRoute.params = {eventId: EVENT_ID, capacity: 1, eventType: 'league', eventGenderCode: 'F'};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
      config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee', genderCode: 'F'}]},
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(6);
    mounted.push(tree);
    expect(isDisabled(tree, 'Add a guest')).toBe(true);
  });

  it('still enforces the per-gender limit of a mixed league', async () => {
    mockRoute.params = {eventId: EVENT_ID, capacity: 2, eventType: 'league', eventGenderCode: 'A'};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
      config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee', genderCode: 'M'}]},
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(6);
    mounted.push(tree);
    await openForm(tree);
    await pickGender('M');
    expect(tree.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(true);
    await submitGuest(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    await pickGender('F');
    expect(tree.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(false);
    await submitGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0].gender).toBe('F');
  });

  it('keeps the same validation and error toasts as the program form', async () => {
    const tree = await render({eventType: 'league', eventGenderCode: 'F'});
    await press(tree, 'Add a guest');
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'First name is required'});
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
    });
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'Email is required'});
    await act(async () => {
      inputs[2].props.onChangeText('not-an-email');
    });
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith(
      expect.objectContaining({type: 'error', text2: expect.any(String)}),
    );
    expect(mockCreateGuest).not.toHaveBeenCalled();
    await act(async () => {
      inputs[2].props.onChangeText('gus@example.com');
    });
    mockCreateGuest.mockRejectedValueOnce({description: ['email must be an email']});
    await submitGuest(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'email must be an email'});
    expect(mockAddLeague).not.toHaveBeenCalled();
  });
});

describe('league roster guest tag and waiver mark', () => {
  const LEAGUE_WAIVER = [{id: 55, appliedTo: {type: 'league', id: EVENT_ID}}];
  const roster = (ids: number[]) => ({
    data: [{id: EVENT_ID, userEvents: ids.map(userId => ({userId})), cost: 0}],
    config: {
      userInfo: [
        {id: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'},
        {id: 88, firstName: 'Archer', lastName: 'Lu', email: 'archer@example.com'},
      ],
    },
  });
  const renderRoster = async (ids: number[], params: any = {}) => {
    mockRoute.params = {eventId: EVENT_ID, capacity: 10, eventType: 'league', eventGenderCode: '', ...params};
    mockGetLeague.mockResolvedValue(roster(ids));
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    return tree;
  };
  const ticks = (tree: any) => tree.root.findAllByType('MockTick' as any).length;
  const crosses = (tree: any) => tree.root.findAllByType('MockCross' as any).length;

  it('tags only the guests and marks each member as signed or missing', async () => {
    mockGuestIds.mockResolvedValue([88]);
    mockProgramWaivers.mockResolvedValue(LEAGUE_WAIVER);
    mockSubmissions.mockResolvedValue([{userId: 21}]);
    const tree = await renderRoster([21, 88]);
    expect(mockGuestIds).toHaveBeenCalledWith({clubId: 1, userIds: [21, 88]});
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
    expect(texts(tree).filter((x: string) => x === 'League Waiver')).toHaveLength(2);
    expect(ticks(tree)).toBe(1);
    expect(crosses(tree)).toBe(1);
  });

  it('marks a guest who signed by email as signed', async () => {
    mockGuestIds.mockResolvedValue([88]);
    mockProgramWaivers.mockResolvedValue(LEAGUE_WAIVER);
    mockSubmissions.mockResolvedValue([{guestEmail: 'ARCHER@example.com'}]);
    const tree = await renderRoster([88]);
    expect(texts(tree)).toContain('Guest');
    expect(ticks(tree)).toBe(1);
    expect(crosses(tree)).toBe(0);
  });

  it.each([
    ['an event-typed waiver', [{id: 55, appliedTo: {type: 'event', id: EVENT_ID}}]],
    ['a flat appliedToType league waiver', [{id: 55, appliedToType: 'league', appliedToId: EVENT_ID}]],
    ['an untyped waiver', [{id: 55, appliedTo: {id: EVENT_ID}}]],
  ])('shows the league waiver mark for %s', async (_n, waivers) => {
    mockProgramWaivers.mockResolvedValue(waivers);
    mockSubmissions.mockResolvedValue([]);
    const tree = await renderRoster([21]);
    expect(texts(tree)).toContain('League Waiver');
    expect(crosses(tree)).toBe(1);
  });

  it.each([
    ['another event', [{id: 55, appliedTo: {type: 'league', id: 999}}]],
    ['a program with the same id', [{id: 55, appliedTo: {type: 'program', id: EVENT_ID}}]],
    ['no waivers', []],
  ])('shows no waiver mark when the waiver belongs to %s', async (_n, waivers) => {
    mockProgramWaivers.mockResolvedValue(waivers);
    const tree = await renderRoster([21]);
    expect(texts(tree)).not.toContain('League Waiver');
    expect(ticks(tree) + crosses(tree)).toBe(0);
    expect(mockSubmissions).not.toHaveBeenCalled();
  });

  it('labels a ladder roster with the ladder waiver mark', async () => {
    mockProgramWaivers.mockResolvedValue(LEAGUE_WAIVER);
    const tree = await renderRoster([21], {waiverKind: 'ladder'});
    expect(texts(tree)).toContain('Ladder Waiver');
  });

  it('shows no tag and no mark for a plain member of a league without a waiver', async () => {
    const tree = await renderRoster([21]);
    expect(texts(tree)).toContain('Sam Lee');
    expect(texts(tree)).not.toContain('Guest');
    expect(ticks(tree) + crosses(tree)).toBe(0);
  });

  it('keeps the roster working when the guest or waiver lookups fail', async () => {
    mockGuestIds.mockRejectedValue(new Error('boom'));
    mockProgramWaivers.mockRejectedValue(new Error('boom'));
    const tree = await renderRoster([21, 88]);
    expect(texts(tree)).toContain('Sam Lee');
    expect(texts(tree)).toContain('Archer Lu');
    expect(texts(tree)).not.toContain('Guest');
    expect(ticks(tree) + crosses(tree)).toBe(0);
  });

  it('flips the mark to signed right after the member signs and is added', async () => {
    mockProgramWaivers.mockResolvedValue(LEAGUE_WAIVER);
    mockSubmissions.mockResolvedValue([]);
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await renderRoster([]);
    mockGetLeague.mockResolvedValue(roster([21]));
    await act(async () => {
      tree.root.findByType('MockSearch' as any).props.onChangeText('');
    });
    await addSam(tree);
    mockSubmissions.mockResolvedValue([{userId: 21}]);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(texts(tree)).toContain('League Waiver');
    expect(ticks(tree)).toBe(1);
    expect(crosses(tree)).toBe(0);
  });

  it('tags a freshly added guest after the roster reloads and marks the waiver as signed', async () => {
    mockProgramWaivers.mockResolvedValue(LEAGUE_WAIVER);
    mockSubmissions.mockResolvedValue([]);
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await renderRoster([]);
    mockCreateGuest.mockResolvedValue({id: 88});
    mockGuestIds.mockResolvedValue([88]);
    mockGetLeague.mockResolvedValue(roster([88]));
    await press(tree, 'Add a guest');
    const fields = tree.root.findAllByType(TextInput);
    await act(async () => {
      fields[0].props.onChangeText('Archer');
      fields[2].props.onChangeText('archer@example.com');
    });
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
    expect(modalOpen(tree)).toBe(true);
    mockSubmissions.mockResolvedValue([{userId: 88}]);
    await advance(3000);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    expect(mockGuestIds).toHaveBeenLastCalledWith({clubId: 1, userIds: [88]});
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
    expect(ticks(tree)).toBe(1);
  });
});

describe('ladder opened through the shared manage players screen', () => {
  const ladder = {eventType: 'league', waiverKind: 'ladder', teamSize: 1, disableGenderGate: true};
  const LADDER_WAIVER = [{id: 55, appliedTo: {type: 'league', id: EVENT_ID}}];

  it('blocks the player until the waiver is signed and then adds them through the league endpoint', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(ladder);
    await addSam(tree);
    expect(modalOpen(tree)).toBe(true);
    expect(mockAddLeague).not.toHaveBeenCalled();
    await advance(3000);
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
  });

  it('shows the payment options only after signing when the ladder is paid', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(ladder, 30);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 21,
      eventId: EVENT_ID,
      eventType: 'LEAGUE',
      price: 30,
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('labels the roster waiver mark as the ladder waiver and tags guests', async () => {
    mockGuestIds.mockResolvedValue([88]);
    mockProgramWaivers.mockResolvedValue(LADDER_WAIVER);
    mockSubmissions.mockResolvedValue([{userId: 21}]);
    mockRoute.params = {eventId: EVENT_ID, capacity: 10, eventGenderCode: '', ...ladder};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}, {userId: 88}], cost: 0}],
      config: {
        userInfo: [
          {id: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'},
          {id: 88, firstName: 'Archer', lastName: 'Lu', email: 'archer@example.com'},
        ],
      },
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    expect(texts(tree).filter((x: string) => x === 'Ladder Waiver')).toHaveLength(2);
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
    expect(tree.root.findAllByType('MockTick' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('MockCross' as any)).toHaveLength(1);
  });

  it('uses the ladder policy when removing a player and the league policy otherwise', async () => {
    await render(ladder);
    expect(mockRemoveProps.current.domain).toBe('ladder');
    await render({eventType: 'league'});
    expect(mockRemoveProps.current.domain).toBe('league');
    await render({eventType: 'league', tournamentType: 'round_robin'});
    expect(mockRemoveProps.current.domain).toBe('tournament');
    await render({eventType: 'program'});
    expect(mockRemoveProps.current.domain).toBe('program');
  });
});

describe('guest added by the admin in a ladder', () => {
  const ladder = {eventType: 'league', waiverKind: 'ladder', teamSize: 1, disableGenderGate: true};

  const fillGuest = async (tree: any) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[1].props.onChangeText('Guest');
      inputs[2].props.onChangeText('gus@example.com');
    });
  };
  const submitGuest = async (tree: any) => {
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
  };
  const addGuest = async (tree: any) => {
    await fillGuest(tree);
    await submitGuest(tree);
  };

  it('is created as a guest and enrolled through the league endpoint when no waiver is pending', async () => {
    const tree = await render(ladder);
    await addGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0]).toMatchObject({roleId: 11, facilityId: 1});
    expect(mockCreateGuest.mock.calls[0][0].eventId).toBeUndefined();
    expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 88});
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('is blocked until the guest signs, supports email and QR, then enrolls', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(ladder);
    await addGuest(tree);
    expect(modalOpen(tree)).toBe(true);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(isDisabled(tree, 'Send Via SMS')).toBe(true);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls[0][0].data).toMatchObject({
      deliveryMethod: 'email',
      userId: 88,
      guest: {name: 'Gus Guest', email: 'gus@example.com'},
    });
    await press(tree, 'Show QR Code');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 88, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('does not enroll the guest when the waiver lookup fails', async () => {
    mockEnrollment.mockRejectedValue(new Error('network'));
    const tree = await render(ladder);
    await addGuest(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
  });

  it('shows the payment options for a guest in a paid ladder only after signing', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(ladder, 35);
    await addGuest(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 88,
      eventId: EVENT_ID,
      eventType: 'LEAGUE',
      price: 35,
      firstName: 'Gus',
      email: 'gus@example.com',
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('lets a guest of any gender be added to a gendered ladder', async () => {
    const tree = await render({...ladder, eventGenderCode: 'F'});
    await fillGuest(tree);
    expect(mockDropdownProps.current.data.map((g: any) => g.label)).toEqual([
      'Male',
      'Female',
      'Non-binary',
    ]);
    expect(mockDropdownProps.current.value).toBeUndefined();
    await act(async () => {
      mockDropdownProps.current.onValueChange({value: 'M'});
    });
    await submitGuest(tree);
    expect(mockCreateGuest.mock.calls[0][0].gender).toBe('M');
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('keeps the form validation and error toast when the name is missing', async () => {
    const tree = await render(ladder);
    await press(tree, 'Add a guest');
    await submitGuest(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('disables the add guest link once the ladder is full', async () => {
    mockRoute.params = {eventId: EVENT_ID, capacity: 1, eventGenderCode: '', ...ladder};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
      config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee'}]},
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    expect(isDisabled(tree, 'Add a guest')).toBe(true);
  });
});

describe('tournament opened through the shared manage players screen', () => {
  it.each(['single_elimination', 'double_elimination', 'round_robin', 'round_robin_rotate', 'calcutta'])(
    'blocks a %s tournament player until the waiver is signed and then adds them',
    async tournamentType => {
      mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
      const tree = await render({eventType: 'league', tournamentType, eventName: 'Open'});
      await addSam(tree);
      expect(modalOpen(tree)).toBe(true);
      expect(mockAddLeague).not.toHaveBeenCalled();
      expect(mockEnrollment.mock.calls[0][0]).toMatchObject({eventId: EVENT_ID, userId: 21});
      await advance(3000);
      expect(modalOpen(tree)).toBe(false);
      expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
    },
  );

  const tournament = {eventType: 'league', tournamentType: 'single_elimination'};

  it('offers the four options with SMS disabled', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(tournament);
    await addSam(tree);
    expect(isDisabled(tree, 'Send Via SMS')).toBe(true);
    expect(isDisabled(tree, 'Send Via Email')).toBe(false);
    expect(isDisabled(tree, 'Show QR Code')).toBe(false);
    expect(isDisabled(tree, 'Send Notification on Mobile App')).toBe(false);
  });

  it('emails the link, shows the QR code and sends the app notification', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(tournament);
    await addSam(tree);
    await press(tree, 'Send Via Email');
    expect(mockSendGuest.mock.calls[0][0].data).toMatchObject({deliveryMethod: 'email', userId: 21});
    await press(tree, 'Show QR Code');
    expect(tree.root.findByType('MockQr' as any).props.value).toBe(
      'https://x.test/guest-waiver/?token=tok1',
    );
    await press(tree, 'Send Notification on Mobile App');
    expect(mockSendMember).toHaveBeenCalledWith({
      waiverId: 55,
      userId: 21,
      deliveryMethod: 'qr',
      eventId: EVENT_ID,
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('adds the player when the socket reports the signature', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(tournament);
    await addSam(tree);
    await act(async () => {
      socketHandlers['guest_waiver:signed']({userId: 21, facilityId: 1, action: 'signed'});
    });
    await flush();
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it('cancelling the modal adds nothing', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render(tournament);
    await addSam(tree);
    await press(tree, 'Cancel');
    await advance(6000);
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('blocks the add when the waiver lookup fails', async () => {
    mockEnrollment.mockRejectedValue(new Error('network'));
    const tree = await render(tournament);
    await addSam(tree);
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: 'Could not verify the waiver requirement. Please try again.',
      }),
    );
  });

  it('adds straight away when no waiver is pending', async () => {
    const tree = await render(tournament);
    await addSam(tree);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [21], eventId: EVENT_ID});
  });

  it('shows the payment options only after signing when the tournament is paid', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    const tree = await render(tournament, 45);
    await addSam(tree);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(0);
    await advance(3000);
    expect(tree.root.findAllByType('MockPaymentOptions' as any)).toHaveLength(1);
    expect(mockPaymentProps.current).toMatchObject({
      userId: 21,
      eventId: EVENT_ID,
      eventType: 'LEAGUE',
      price: 45,
    });
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  describe('guest', () => {
    const addGuest = async (tree: any) => {
      await press(tree, 'Add a guest');
      const inputs = tree.root.findAllByType(TextInput);
      await act(async () => {
        inputs[0].props.onChangeText('Gus');
        inputs[1].props.onChangeText('Guest');
        inputs[2].props.onChangeText('gus@example.com');
      });
      await act(async () => {
        await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
      });
      await advance(600);
    };

    it('is gated, emailed and enrolled after signing', async () => {
      mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
      const tree = await render(tournament);
      await addGuest(tree);
      expect(mockCreateGuest.mock.calls[0][0]).toMatchObject({roleId: 11, facilityId: 1});
      expect(mockCreateGuest.mock.calls[0][0].eventId).toBeUndefined();
      expect(modalOpen(tree)).toBe(true);
      expect(mockAddLeague).not.toHaveBeenCalled();
      await press(tree, 'Send Via Email');
      expect(mockSendGuest.mock.calls[0][0].data.guest).toMatchObject({
        name: 'Gus Guest',
        email: 'gus@example.com',
      });
      await advance(3000);
      expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    });

    it('is enrolled directly when no waiver is required and shows payment options when paid', async () => {
      const free = await render(tournament);
      await addGuest(free);
      expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
      mockAddLeague.mockClear();
      const paid = await render(tournament, 45);
      await addGuest(paid);
      expect(mockAddLeague).not.toHaveBeenCalled();
      expect(mockPaymentProps.current).toMatchObject({userId: 88, price: 45, eventType: 'LEAGUE'});
    });

    it('offers every gender', async () => {
      const tree = await render({...tournament, eventGenderCode: 'F'});
      await press(tree, 'Add a guest');
      expect(mockDropdownProps.current.data.map((g: any) => g.label)).toEqual([
        'Male',
        'Female',
        'Non-binary',
      ]);
    });
  });

  it('labels the roster waiver mark as the tournament waiver and tags guests', async () => {
    mockGuestIds.mockResolvedValue([88]);
    mockProgramWaivers.mockResolvedValue([{id: 55, appliedTo: {type: 'event', id: EVENT_ID}}]);
    mockSubmissions.mockResolvedValue([{userId: 21}]);
    mockRoute.params = {eventId: EVENT_ID, capacity: 10, eventGenderCode: '', ...tournament};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}, {userId: 88}], cost: 0}],
      config: {
        userInfo: [
          {id: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'},
          {id: 88, firstName: 'Archer', lastName: 'Lu', email: 'archer@example.com'},
        ],
      },
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    expect(texts(tree).filter((x: string) => x === 'Tournament Waiver')).toHaveLength(2);
    expect(texts(tree).filter((x: string) => x === 'League Waiver')).toHaveLength(0);
    expect(texts(tree).filter((x: string) => x === 'Guest')).toHaveLength(1);
    expect(tree.root.findAllByType('MockTick' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('MockCross' as any)).toHaveLength(1);
  });

  it('keeps league and ladder labels unchanged', async () => {
    const waiverRoster = async (params: any) => {
      mockProgramWaivers.mockResolvedValue([{id: 55, appliedTo: {type: 'league', id: EVENT_ID}}]);
      mockRoute.params = {eventId: EVENT_ID, capacity: 10, eventGenderCode: '', ...params};
      mockGetLeague.mockResolvedValue({
        data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
        config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com'}]},
      });
      let tree: any;
      await act(async () => {
        tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
      });
      await flush(8);
      mounted.push(tree);
      return texts(tree);
    };
    expect(await waiverRoster({eventType: 'league'})).toContain('League Waiver');
    expect(await waiverRoster({eventType: 'league', waiverKind: 'ladder'})).toContain('Ladder Waiver');
  });
});

describe.each([
  ['league', {eventType: 'league'}],
  ['ladder', {eventType: 'league', waiverKind: 'ladder', teamSize: 1, disableGenderGate: true}],
  ['tournament', {eventType: 'league', tournamentType: 'single_elimination'}],
])('add guest edge cases in a %s', (_name, ctx: any) => {
  const fill = async (tree: any, fields: {first?: string; email?: string} = {first: 'Gus', email: 'gus@example.com'}) => {
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      if (fields.first !== undefined) inputs[0].props.onChangeText(fields.first);
      if (fields.email !== undefined) inputs[2].props.onChangeText(fields.email);
    });
  };
  const submit = async (tree: any, wait = 600) => {
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(wait);
  };
  const renderFull = async (params: any, userEvents: any[], userInfo: any[]) => {
    mockRoute.params = {eventId: EVENT_ID, eventGenderCode: '', ...ctx, ...params};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents, cost: 0}],
      config: {userInfo},
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    return tree;
  };

  it.each([
    ['no first name', {first: '  ', email: 'gus@example.com'}, 'First name is required'],
    ['no email', {first: 'Gus', email: ''}, 'Email is required'],
    ['a malformed email', {first: 'Gus', email: 'nope'}, 'Please enter a valid email'],
  ])('blocks %s before any request', async (_n, fields, message) => {
    const tree = await render(ctx);
    await fill(tree, fields);
    await submit(tree);
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockEnrollment).not.toHaveBeenCalled();
    expect(mockAddLeague).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: message});
  });

  it('shows the backend error, enrolls nothing and succeeds on retry', async () => {
    mockCreateGuest.mockRejectedValueOnce({description: ['email must be an email']});
    const tree = await render(ctx);
    await fill(tree);
    await submit(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'email must be an email'});
    expect(mockEnrollment).not.toHaveBeenCalled();
    await submit(tree);
    expect(mockCreateGuest).toHaveBeenCalledTimes(2);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });

  it('shows an error when the API returns nothing', async () => {
    mockCreateGuest.mockResolvedValue(undefined);
    const tree = await render(ctx);
    await fill(tree);
    await submit(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'An error occurred'});
    expect(mockEnrollment).not.toHaveBeenCalled();
  });

  it('only refreshes the roster when the created guest has no id', async () => {
    mockCreateGuest.mockResolvedValue({});
    const tree = await render(ctx);
    await fill(tree);
    const loads = mockGetLeague.mock.calls.length;
    await submit(tree);
    expect(mockGetLeague.mock.calls.length).toBeGreaterThan(loads);
    expect(mockEnrollment).not.toHaveBeenCalled();
    expect(mockAddLeague).not.toHaveBeenCalled();
  });

  it('reports a failed enrollment after the waiver and leaves the screen usable', async () => {
    mockAddLeague.mockRejectedValueOnce({response: {data: {message: 'League is full'}}});
    const tree = await render(ctx);
    await fill(tree);
    await submit(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'League is full'});
    expect(isDisabled(tree, 'Add a guest')).toBe(false);
  });

  it('reports an enrollment response without a result', async () => {
    mockAddLeague.mockResolvedValueOnce({error: 'nope'});
    const tree = await render(ctx);
    await fill(tree);
    await submit(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith({type: 'error', text2: 'An error occurred'});
  });

  it('creates the guest only once on a double tap', async () => {
    let release!: (v: any) => void;
    mockCreateGuest.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render(ctx);
    await fill(tree);
    const button = tree.root.findAllByType('MockButton' as any)[0];
    await act(async () => {
      button.props.onPress();
      button.props.onPress();
    });
    await act(async () => release({id: 88}));
    await advance(600);
    expect(mockCreateGuest).toHaveBeenCalledTimes(1);
    expect(mockAddLeague).toHaveBeenCalledTimes(1);
  });

  it('enrolls straight after creation on Android without the modal delay', async () => {
    const RN = require('react-native');
    const original = RN.Platform.OS;
    RN.Platform.OS = 'android';
    try {
      const tree = await render(ctx);
      await fill(tree);
      await act(async () => {
        await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
      });
      await flush(8);
      expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
    } finally {
      RN.Platform.OS = original;
    }
  });

  it('closing the waiver modal for a guest adds nothing and the admin can add another guest', async () => {
    mockEnrollment.mockResolvedValueOnce(PENDING_A).mockResolvedValue(SIGNED);
    mockCreateGuest.mockResolvedValueOnce({id: 88}).mockResolvedValueOnce({id: 89});
    const tree = await render(ctx);
    await fill(tree);
    await submit(tree);
    expect(modalOpen(tree)).toBe(true);
    await press(tree, 'Cancel');
    expect(modalOpen(tree)).toBe(false);
    expect(mockAddLeague).not.toHaveBeenCalled();
    await fill(tree);
    await submit(tree);
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [89], eventId: EVENT_ID});
  });

  it('clears the form each time it is reopened', async () => {
    const tree = await render(ctx);
    await fill(tree);
    await act(async () => {
      tree.root.findAllByType(require('react-native').Modal)[0].props.onRequestClose();
    });
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    expect(inputs[0].props.value).toBe('');
    expect(inputs[2].props.value).toBe('');
  });

  it('disables the add guest link when the event is full', async () => {
    const tree = await renderFull({capacity: 1}, [{userId: 21}], [{id: 21, firstName: 'Sam', lastName: 'Lee'}]);
    expect(isDisabled(tree, 'Add a guest')).toBe(true);
  });

  it('keeps the add guest link enabled when no capacity is set', async () => {
    const tree = await renderFull({capacity: 0}, [{userId: 21}], [{id: 21, firstName: 'Sam', lastName: 'Lee'}]);
    expect(isDisabled(tree, 'Add a guest')).toBe(false);
  });
});

describe('add guest per-gender limit in a mixed tournament', () => {
  const params = {eventType: 'league', tournamentType: 'single_elimination', eventGenderCode: 'A', capacity: 2};
  const open = async () => {
    mockRoute.params = {eventId: EVENT_ID, ...params};
    mockGetLeague.mockResolvedValue({
      data: [{id: EVENT_ID, userEvents: [{userId: 21}], cost: 0}],
      config: {userInfo: [{id: 21, firstName: 'Sam', lastName: 'Lee', genderCode: 'M'}]},
    });
    let tree: any;
    await act(async () => {
      tree = ReactTestRenderer.create(<ManageLeaguePlayers />);
    });
    await flush(8);
    mounted.push(tree);
    await press(tree, 'Add a guest');
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Gus');
      inputs[2].props.onChangeText('gus@example.com');
    });
    return tree;
  };

  it('blocks a male guest once the male half is full and allows a female guest', async () => {
    const tree = await open();
    await act(async () => {
      mockDropdownProps.current.onValueChange({value: 'M'});
    });
    expect(tree.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(true);
    await act(async () => {
      mockDropdownProps.current.onValueChange({value: 'F'});
    });
    expect(tree.root.findAllByType('MockButton' as any)[0].props.disabled).toBe(false);
    await act(async () => {
      await tree.root.findAllByType('MockButton' as any)[0].props.onPress();
    });
    await advance(600);
    expect(mockCreateGuest.mock.calls[0][0].gender).toBe('F');
    expect(mockAddLeague).toHaveBeenCalledWith({clubId: 1, userIds: [88], eventId: EVENT_ID});
  });
});

describe('unmount safety', () => {
  it('stops polling, drops the socket listener and never enrolls after unmount', async () => {
    mockEnrollment.mockResolvedValue(PENDING_A);
    const tree = await render();
    await addSam(tree);
    await act(async () => {
      tree.unmount();
    });
    mounted.splice(0);
    const calls = mockEnrollment.mock.calls.length;
    mockEnrollment.mockResolvedValue(SIGNED);
    await advance(12000);
    expect(mockEnrollment.mock.calls.length).toBe(calls);
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(socketHandlers['guest_waiver:signed']).toBeUndefined();
  });

  it('does not open the modal when the screen unmounts during the lookup', async () => {
    let release: (v: any) => void = () => {};
    mockEnrollment.mockReturnValueOnce(new Promise(r => (release = r)));
    const tree = await render();
    await search(tree);
    const addNodes = pressables(tree, 'Add');
    const add = addNodes[addNodes.length - 1];
    await act(async () => {
      add.props.onPress();
    });
    await act(async () => {
      tree.unmount();
    });
    mounted.splice(0);
    await act(async () => {
      release(PENDING_A);
    });
    await flush();
    expect(mockAddProgram).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalled();
  });
});
