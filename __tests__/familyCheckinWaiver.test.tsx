/** Family check-in: each member's waiver status stays independent and required waivers block check-in. */
import React from 'react';
import {TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-gesture-handler', () => ({ScrollView: require('react-native').ScrollView}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn()})}));
jest.mock('@d11/react-native-fast-image', () => 'FastImage');
jest.mock('react-native-qrcode-svg', () => (p: any) => {
  const {View} = require('react-native');
  return <View testID="qr" value={p.value} />;
});
jest.mock('../src/assets/icons', () => {
  const {View} = require('react-native');
  return new Proxy({__esModule: true}, {
    get: (t: any, k) => (k in t ? t[k] : () => <View testID={`icon-${String(k)}`} />),
  });
});
jest.mock('../src/components/ProfilePlaceholder', () => () => null);

const mockMembers = jest.fn();
const mockWaiverSettings = jest.fn();
const mockSend = jest.fn();
const mockSign = jest.fn();
const mockStatus = jest.fn();
const mockCheckin = jest.fn();
const mockToastShow = jest.fn();
const socketHandlers: Record<string, any> = {};
let mockModalProps: any = null;

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {show: (...a: any[]) => mockToastShow(...a)},
}));
jest.mock('../src/services/V1/actions', () => ({
  getMembershipMembersAction: (...a: any[]) => mockMembers(...a),
  getWaiverSettingsAction: (...a: any[]) => mockWaiverSettings(...a),
  sendGuestWaiverAction: (...a: any[]) => mockSend(...a),
  signWaiverAction: (...a: any[]) => mockSign(...a),
  getGuestWaiverStatusAction: (...a: any[]) => mockStatus(...a),
  checkinClubAction: (...a: any[]) => mockCheckin(...a),
}));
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
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => {
    mockModalProps = props;
    return null;
  },
}));

const mockState: any = {
  clubReducer: {clubInfo: {id: 1, name: 'Club'}},
  userReducer: {
    userInfo: {userId: 9},
    userMemberships: [{id: 10, master: 1, membership: {facilityMembership: {facilityId: 1}}}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));

import ClubCheckinFamily from '../src/screens/home/ClubCheckinFamily';
import Button from '../src/components/Button';
import {findSignedFamilyMember} from '../src/screens/checkins/familyWaiverStatus';

const person = (id: number, firstName: string, lastName: string) => ({
  id,
  firstName,
  lastName,
  email: `${firstName.toLowerCase()}@x.com`,
  phone: `555${id}`,
  gender: {code: 'M'},
});

const mockNavigation = {goBack: jest.fn(), replace: jest.fn()};
let root!: ReactTestRenderer.ReactTestRenderer;

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const render = async (rows: any[], infos: any[], waiverRule = 1) => {
  mockMembers.mockResolvedValue({data: rows, config: {userInfo: infos}});
  mockWaiverSettings.mockResolvedValue({
    clubWaiver: {id: 5, name: 'Waiver', content: 'c', memberWaiverRule: waiverRule},
  });
  await act(async () => {
    root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
  });
  await flush();
};

const textNodes = (label: string) =>
  root.root.findAll(
    n => (n.type as any) === 'Text' && [n.props.children].flat().join('') === label,
  );

const press = async (label: string, index = 0) => {
  let node: any = textNodes(label)[index];
  while (node && !node.props.onPress) node = node.parent;
  await act(async () => {
    await node.props.onPress();
  });
  await flush();
};

const touchable = (label: string, index = 0) => {
  let node: any = textNodes(label)[index];
  while (node && !node.props.onPress) node = node.parent;
  return node;
};

const hasText = (label: string) => textNodes(label).length > 0;
const checkinButton = () => root.root.findAllByType(Button)[0];

const signedBannerCount = () => root.root.findAll(n => (n.type as any) === 'Text' && /has signed the waiver\./.test([n.props.children].flat().join(''))).length;

const MIXED_ROWS = [
  {userId: 2, waiverSigned: true},
  {userId: 3, waiverSigned: false},
  {userId: 4, waiverSigned: false},
];
const MIXED_INFOS = [person(2, 'Sam', 'Cooper'), person(3, 'Mini', 'Cooper'), person(4, 'Mini', 'Cooper')];

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(socketHandlers).forEach(k => delete socketHandlers[k]);
  mockModalProps = null;
  mockSend.mockResolvedValue({success: true, url: 'https://x.com/checkin/guest-waiver/?token=TOK'});
  mockSign.mockResolvedValue({success: true});
  mockStatus.mockResolvedValue(false);
  mockCheckin.mockResolvedValue({status: 201});
});

afterEach(() => {
  act(() => root?.unmount());
});

describe('findSignedFamilyMember', () => {
  const members = [
    {id: '2', firstName: 'Mini', lastName: 'Cooper', waiverSigned: false},
    {id: '3', firstName: 'Mini', lastName: 'Cooper', waiverSigned: false},
    {id: '4', firstName: 'Sam', lastName: 'Cooper', waiverSigned: true},
  ];

  it('matches by userId even when two members share the same name', () => {
    expect(findSignedFamilyMember(members, {userId: 3, facilityId: 1}, 1)?.id).toBe('3');
    expect(findSignedFamilyMember(members, {userId: '2'}, 1)?.id).toBe('2');
  });

  it('never falls back to the name once a userId is present', () => {
    expect(findSignedFamilyMember(members, {userId: 99, guestName: 'Mini Cooper'}, 1)).toBeUndefined();
  });

  it('ignores a member who is already signed and other facilities or waivers', () => {
    expect(findSignedFamilyMember(members, {userId: 4}, 1)).toBeUndefined();
    expect(findSignedFamilyMember(members, {userId: 3, facilityId: 2}, 1)).toBeUndefined();
    expect(findSignedFamilyMember(members, {userId: 3, waiverId: 8}, 1, 5)).toBeUndefined();
  });

  it('without a userId it needs a unique name, so duplicate names stay unresolved', () => {
    expect(findSignedFamilyMember(members, {userId: null, guestName: 'Mini Cooper'}, 1)).toBeUndefined();
    expect(
      findSignedFamilyMember([{...members[0], lastName: 'Unique'}, members[1]], {guestName: 'Mini Unique'}, 1)?.id,
    ).toBe('2');
  });

  it('matches by token when present', () => {
    const withToken = [{...members[0], waiverToken: 'A'}, {...members[1], waiverToken: 'B'}];
    expect(findSignedFamilyMember(withToken, {token: 'B', guestName: 'Mini Cooper'}, 1)?.id).toBe('3');
  });
});

describe('family check-in waiver statuses', () => {
  it('shows each member status independently and blocks check-in while a selected member is unsigned', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    expect(signedBannerCount()).toBe(1);
    expect(hasText('Sam has signed the waiver.')).toBe(true);
    expect(textNodes("Mini hasn't signed the waiver yet.")).toHaveLength(2);
    expect(checkinButton().props.disabled).toBe(true);
  });

  it('does not block check-in when no waiver is required', async () => {
    await render(MIXED_ROWS, MIXED_INFOS, 0);
    expect(checkinButton().props.disabled).toBe(false);
  });

  it('family_member:updated signs only that user, even with a same-named sibling', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await act(async () => {
      socketHandlers['family_member:updated']({facilityId: 1, userId: 3, action: 'signed'});
    });
    expect(signedBannerCount()).toBe(2);
    expect(textNodes("Mini hasn't signed the waiver yet.")).toHaveLength(1);
    expect(checkinButton().props.disabled).toBe(true);
  });

  it('family_member:updated for another facility or a non-signed action changes nothing', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await act(async () => {
      socketHandlers['family_member:updated']({facilityId: 2, userId: 3, action: 'signed'});
      socketHandlers['family_member:updated']({facilityId: 1, userId: 3, action: 'removed'});
    });
    expect(signedBannerCount()).toBe(1);
  });

  it('guest_waiver:signed with an ambiguous name does not sign either same-named member', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 1, waiverId: 5, guestName: 'Mini Cooper', userId: null});
    });
    expect(signedBannerCount()).toBe(1);
  });

  it('guest_waiver:signed carrying a userId signs exactly that member', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 1, waiverId: 5, guestName: 'Mini Cooper', userId: 4});
    });
    expect(signedBannerCount()).toBe(2);
    expect(textNodes("Mini hasn't signed the waiver yet.")).toHaveLength(1);
  });

  it('check-in becomes available only after every selected unsigned member is signed', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await act(async () => {
      socketHandlers['family_member:updated']({facilityId: 1, userId: 3, action: 'signed'});
    });
    expect(checkinButton().props.disabled).toBe(true);
    await act(async () => {
      socketHandlers['family_member:updated']({facilityId: 1, userId: 4, action: 'signed'});
    });
    expect(checkinButton().props.disabled).toBe(false);
  });

  it('deselecting an unsigned member lets the signed ones check in', async () => {
    await render(
      [
        {userId: 2, waiverSigned: true},
        {userId: 3, waiverSigned: false},
      ],
      [person(2, 'Sam', 'Cooper'), person(3, 'Mini', 'Cooper')],
    );
    expect(checkinButton().props.disabled).toBe(true);
    await act(async () => {
      root.root.findAllByType(TouchableOpacity)[1].props.onPress();
    });
    expect(checkinButton().props.disabled).toBe(false);
  });
});

describe('family waiver delivery and signing', () => {
  it('sends the waiver for the tapped member with that member userId', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Send Via Email', 1);
    expect(mockSend).toHaveBeenCalledTimes(1);
    const arg = mockSend.mock.calls[0][0];
    expect(arg.data).toMatchObject({
      deliveryMethod: 'email',
      userId: 4,
      guest: {name: 'Mini Cooper', email: 'mini@x.com', phone: '5554'},
    });
  });

  it('polls the status of the sent token and signs only that member', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    mockStatus.mockResolvedValue(true);
    await press('Send Via Email', 1);
    await flush();
    expect(mockStatus).toHaveBeenCalledWith('TOK', expect.anything());
    expect(signedBannerCount()).toBe(2);
    expect(textNodes("Mini hasn't signed the waiver yet.")).toHaveLength(1);
  });

  it('shows the QR for the tapped member only and ignores a late response after switching', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    let resolveFirst!: (v: any) => void;
    mockSend.mockImplementationOnce(() => new Promise(r => (resolveFirst = r)));
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x.com/?token=SECOND'});
    let first: any = textNodes('Show QR Code')[0];
    while (first && !first.props.onPress) first = first.parent;
    await act(async () => {
      first.props.onPress();
    });
    expect(mockSend.mock.calls[0][0].data.userId).toBe(3);
    let second: any = textNodes('Show QR Code')[1];
    while (second && !second.props.onPress) second = second.parent;
    await act(async () => {
      second.props.onPress();
    });
    await flush();
    expect(mockSend.mock.calls[1][0].data.userId).toBe(4);
    await act(async () => {
      resolveFirst({success: true, url: 'https://x.com/?token=FIRST'});
    });
    await flush();
    const qrValues = root.root.findAll(n => n.props.value === 'https://x.com/?token=FIRST' || n.props.value === 'https://x.com/?token=SECOND');
    expect(qrValues.length).toBeGreaterThan(0);
    expect(qrValues.every(n => n.props.value === 'https://x.com/?token=SECOND')).toBe(true);
  });

  it('does not mark the member signed when saving the signature fails', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Sign Here', 0);
    mockSign.mockResolvedValue(undefined);
    await act(async () => {
      await mockModalProps.onSubmit({signatureType: 'draw', signatureBase64: 'b', filledData: {}});
    });
    expect(signedBannerCount()).toBe(1);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(checkinButton().props.disabled).toBe(true);
  });

  it('signing one member marks only that member and signs with that member userId', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Sign Here', 1);
    await act(async () => {
      await mockModalProps.onSubmit({signatureType: 'draw', signatureBase64: 'b', filledData: {}});
    });
    expect(mockSign.mock.calls[0][0].data).toMatchObject({participantType: 'family_member', userId: 4});
    expect(signedBannerCount()).toBe(2);
    expect(textNodes("Mini hasn't signed the waiver yet.")).toHaveLength(1);
    expect(checkinButton().props.disabled).toBe(true);
  });
});

describe('family check-in empty state', () => {
  const EMPTY = 'No family members found';

  it('explains that there are no family members when the membership has none', async () => {
    await render([], []);
    expect(hasText(EMPTY)).toBe(true);
    expect(checkinButton().props.disabled).toBe(true);
  });

  it('shows the empty state when the only person on the membership is the account owner', async () => {
    await render([{userId: 9, waiverSigned: true}], [person(9, 'Owner', 'One')]);
    expect(hasText(EMPTY)).toBe(true);
  });

  it('shows the empty state when the member list fails to load, without crashing', async () => {
    mockMembers.mockRejectedValue(new Error('boom'));
    mockWaiverSettings.mockResolvedValue({clubWaiver: {id: 5, name: 'W', content: 'c', memberWaiverRule: 1}});
    await act(async () => {
      root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
    });
    await flush();
    expect(hasText(EMPTY)).toBe(true);
  });

  it('shows the empty state when the account has no membership row, without requesting members', async () => {
    const saved = mockState.userReducer.userMemberships;
    mockState.userReducer.userMemberships = [];
    mockWaiverSettings.mockResolvedValue({clubWaiver: null});
    await act(async () => {
      root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
    });
    await flush();
    mockState.userReducer.userMemberships = saved;
    expect(hasText(EMPTY)).toBe(true);
    expect(mockMembers).not.toHaveBeenCalled();
  });

  it('does not show the empty state while members are loading or when members exist', async () => {
    let resolve!: (v: any) => void;
    mockMembers.mockReturnValue(new Promise(r => (resolve = r)));
    mockWaiverSettings.mockResolvedValue({clubWaiver: null});
    await act(async () => {
      root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
    });
    expect(hasText(EMPTY)).toBe(false);
    await act(async () => {
      resolve({data: [{userId: 2, waiverSigned: true}], config: {userInfo: [person(2, 'Sam', 'Cooper')]}});
    });
    await flush();
    expect(hasText(EMPTY)).toBe(false);
    expect(hasText('Sam has signed the waiver.')).toBe(true);
  });
});

describe('family member check-in', () => {
  const ALL_SIGNED = [
    {userId: 2, waiverSigned: true},
    {userId: 3, waiverSigned: true},
  ];
  const INFOS = [person(2, 'Sam', 'Cooper'), person(3, 'Mini', 'Cooper')];
  const pressCheckin = async () => {
    await act(async () => {
      await checkinButton().props.onPress();
    });
    await flush();
  };

  it('checks in every selected member with their own userId and opens the success screen', async () => {
    await render(ALL_SIGNED, INFOS);
    expect(checkinButton().props.disabled).toBe(false);
    await pressCheckin();
    expect(mockCheckin).toHaveBeenCalledTimes(2);
    expect(mockCheckin.mock.calls.map(c => c[0])).toEqual([
      {clubId: 1, userId: 2, guests: null},
      {clubId: 1, userId: 3, guests: null},
    ]);
    expect(mockNavigation.replace).toHaveBeenCalledWith('ClubCheckinFamilySuccess', {
      members: [
        expect.objectContaining({id: '2', firstName: 'Sam'}),
        expect.objectContaining({id: '3', firstName: 'Mini'}),
      ],
    });
  });

  it('checks in only the members left selected', async () => {
    await render(ALL_SIGNED, INFOS);
    await act(async () => {
      root.root.findAllByType(TouchableOpacity)[1].props.onPress();
    });
    await pressCheckin();
    expect(mockCheckin).toHaveBeenCalledTimes(1);
    expect(mockCheckin.mock.calls[0][0].userId).toBe(2);
  });

  it('cannot check in with nobody selected', async () => {
    await render([{userId: 2, waiverSigned: true}], [person(2, 'Sam', 'Cooper')]);
    await act(async () => {
      root.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });
    expect(checkinButton().props.disabled).toBe(true);
  });

  it('checks in an unsigned member directly when the club requires no waiver', async () => {
    await render(MIXED_ROWS, MIXED_INFOS, 0);
    await pressCheckin();
    expect(mockCheckin).toHaveBeenCalledTimes(3);
    expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  });

  it('checks in a previously unsigned member after their waiver is signed', async () => {
    await render([{userId: 3, waiverSigned: false}], [person(3, 'Mini', 'Cooper')]);
    expect(checkinButton().props.disabled).toBe(true);
    await press('Sign Here', 0);
    await act(async () => {
      await mockModalProps.onSubmit({signatureType: 'draw', signatureBase64: 'b', filledData: {}});
    });
    expect(checkinButton().props.disabled).toBe(false);
    await pressCheckin();
    expect(mockCheckin.mock.calls[0][0].userId).toBe(3);
    expect(mockNavigation.replace).toHaveBeenCalled();
  });

  it('treats an already checked in member as success when others were checked in', async () => {
    mockCheckin.mockRejectedValueOnce({alreadyCheckedIn: true}).mockResolvedValueOnce({status: 201});
    await render(ALL_SIGNED, INFOS);
    await pressCheckin();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'info'}));
    expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  });

  it('stays on the screen with a message when everyone was already checked in (409)', async () => {
    mockCheckin.mockRejectedValue({statusCode: 409});
    await render(ALL_SIGNED, INFOS);
    await pressCheckin();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'info', text2: 'Selected members are already checked in today.'}),
    );
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('shows an error and does not navigate when a check-in fails', async () => {
    mockCheckin.mockResolvedValueOnce({status: 201}).mockRejectedValueOnce(new Error('500'));
    await render(ALL_SIGNED, INFOS);
    await pressCheckin();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('treats an empty response as a failed check-in', async () => {
    mockCheckin.mockResolvedValue(undefined);
    await render(ALL_SIGNED, INFOS);
    await pressCheckin();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('can be retried after a failure', async () => {
    mockCheckin.mockRejectedValueOnce(new Error('x')).mockResolvedValue({status: 201});
    await render([{userId: 2, waiverSigned: true}], [person(2, 'Sam', 'Cooper')]);
    await pressCheckin();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    await pressCheckin();
    expect(mockNavigation.replace).toHaveBeenCalledTimes(1);
  });
});

describe('family waiver by email', () => {
  it('sends the email, shows the Waiver Sent banner and can dismiss it', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Send Via Email', 0);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0]).toMatchObject({
      clubId: 1,
      waiverId: 5,
      data: {deliveryMethod: 'email', userId: 3, guest: {email: 'mini@x.com'}},
    });
    expect(hasText('Waiver Sent')).toBe(true);
    expect(hasText('Successfully sent via Email')).toBe(true);
  });

  it('does not call the API and says so when the member has no email', async () => {
    await render([{userId: 3, waiverSigned: false}], [{...person(3, 'Mini', 'Cooper'), email: ''}]);
    await press('Send Via Email', 0);
    expect(mockSend).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'This family member has no email address.'}),
    );
  });

  it.each([
    ['the server rejects the request', () => mockSend.mockRejectedValue(new Error('500'))],
    ['the server reports no success', () => mockSend.mockResolvedValue({success: false})],
    ['the server returns nothing', () => mockSend.mockResolvedValue(undefined)],
  ])('shows an error and no banner when %s', async (_n, arrange) => {
    arrange();
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Send Via Email', 0);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'Failed to send waiver email. Please try again.'}),
    );
    expect(hasText('Waiver Sent')).toBe(false);
  });

  it('is disabled while the club waiver is unavailable and sends nothing if pressed', async () => {
    mockMembers.mockResolvedValue({data: MIXED_ROWS, config: {userInfo: MIXED_INFOS}});
    mockWaiverSettings.mockResolvedValue({clubWaiver: null});
    await act(async () => {
      root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
    });
    await flush();
    expect(touchable('Send Via Email').props.disabled).toBe(true);
    await press('Send Via Email', 0);
    expect(mockSend).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({text2: 'Waiver is not available yet. Please try again.'}),
    );
  });

  it('keeps SMS disabled', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    expect(touchable('Send Via SMS').props.disabled).toBe(true);
  });

  it('a signed member has no send, QR or sign actions', async () => {
    await render([{userId: 2, waiverSigned: true}], [person(2, 'Sam', 'Cooper')]);
    expect(hasText('Send Via Email')).toBe(false);
    expect(hasText('Show QR Code')).toBe(false);
    expect(hasText('Sign Here')).toBe(false);
  });
});

describe('family Show QR Code', () => {
  const qrValues = () => root.root.findAll(n => (n.type as any) === 'View' && n.props.testID === 'qr').map(n => n.props.value);

  it('shows the QR for the member with their name and can be closed', async () => {
    mockSend.mockResolvedValue({success: true, url: 'https://x.com/checkin/guest-waiver/?token=QR1'});
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Show QR Code', 0);
    expect(mockSend.mock.calls[0][0].data).toMatchObject({deliveryMethod: 'qr', userId: 3});
    expect(qrValues()).toEqual(['https://x.com/checkin/guest-waiver/?token=QR1']);
    expect(hasText('Mini Cooper')).toBe(true);
    expect(hasText('Family Waiver Access')).toBe(true);
    const modal = root.root.findAll(n => n.props?.onRequestClose && n.props.visible !== undefined)[0];
    await act(async () => {
      modal.props.onRequestClose();
    });
    expect(qrValues()).toEqual([]);
    expect(root.root.findAll(n => n.props?.onRequestClose)[0].props.visible).toBe(false);
  });

  it.each([
    ['the request fails', () => mockSend.mockRejectedValue(new Error('x'))],
    ['there is no link', () => mockSend.mockResolvedValue({success: true})],
    ['success is false', () => mockSend.mockResolvedValue({success: false, url: 'u'})],
  ])('shows an error and closes the QR sheet when %s', async (_n, arrange) => {
    arrange();
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Show QR Code', 0);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'Failed to generate QR code. Please try again.'}),
    );
    expect(qrValues()).toEqual([]);
    expect(root.root.findAll(n => n.props?.onRequestClose)[0].props.visible).toBe(false);
  });

  it('is blocked with a message while the waiver is unavailable', async () => {
    mockMembers.mockResolvedValue({data: MIXED_ROWS, config: {userInfo: MIXED_INFOS}});
    mockWaiverSettings.mockResolvedValue({clubWaiver: null});
    await act(async () => {
      root = ReactTestRenderer.create(<ClubCheckinFamily navigation={mockNavigation} />);
    });
    await flush();
    await press('Show QR Code', 0);
    expect(mockSend).not.toHaveBeenCalled();
    expect(qrValues()).toEqual([]);
  });
});

describe('family Sign Here', () => {
  it('opens the signing modal for the tapped member only', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    expect(mockModalProps.visible).toBe(false);
    await press('Sign Here', 1);
    expect(mockModalProps.visible).toBe(true);
    expect(mockModalProps.guest).toMatchObject({id: '4', firstName: 'Mini'});
  });

  it('closing the modal without signing changes nothing', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Sign Here', 0);
    await act(async () => {
      mockModalProps.onClose();
    });
    expect(mockModalProps.visible).toBe(false);
    expect(signedBannerCount()).toBe(1);
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('sends the signature payload for the member, then closes the modal and marks them signed', async () => {
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Sign Here', 0);
    await act(async () => {
      await mockModalProps.onSubmit({signatureType: 'type', signatureText: 'Mini', filledData: {a: 1}});
    });
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockSign.mock.calls[0][0]).toMatchObject({
      waiverId: 5,
      data: {
        participantType: 'family_member',
        userId: 3,
        facilityId: 1,
        signatureType: 'type',
        signatureText: 'Mini',
        filledData: {a: 1},
      },
    });
    expect(mockModalProps.visible).toBe(false);
    expect(signedBannerCount()).toBe(2);
  });

  it('keeps the modal open and shows an error when the signing request throws', async () => {
    mockSign.mockRejectedValue(new Error('network'));
    await render(MIXED_ROWS, MIXED_INFOS);
    await press('Sign Here', 0);
    await act(async () => {
      await mockModalProps.onSubmit({signatureType: 'draw', signatureBase64: 'b', filledData: {}});
    });
    expect(mockModalProps.visible).toBe(true);
    expect(signedBannerCount()).toBe(1);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'network'}));
  });
});
