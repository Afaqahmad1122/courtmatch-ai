/** Guest waiver delivery and status: token capture on send, polling + socket updates mark the right guest as signed. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {RefreshControl} from 'react-native-gesture-handler';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  const RefreshControl = (_p: any) => null;
  return {RefreshControl, Pressable: RN.Pressable, ScrollView: RN.ScrollView};
});

const mockNav = {navigate: jest.fn(), goBack: jest.fn(), isFocused: () => true};
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => mockNav,
    useFocusEffect: (cb: () => void) => {
      R.useEffect(cb, [cb]);
    },
  };
});

const mockGetCheckins = jest.fn();
const mockGetMembers = jest.fn();
const mockCreateToken = jest.fn();
const mockScan = jest.fn();
const mockSign = jest.fn();
const mockSend = jest.fn();
const mockStatus = jest.fn();
const mockWaiverCheckin = jest.fn();
const socketHandlers: Record<string, any> = {};
const mockCheckin = jest.fn();
const mockToastShow = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const resolved = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      getFacilityCheckins: (...a: any[]) => mockGetCheckins(...a),
      getFacilityMembersAction: (...a: any[]) => mockGetMembers(...a),
      createAdminCheckinTokenAction: (...a: any[]) => mockCreateToken(...a),
      scanCheckinQrTokenAction: (...a: any[]) => mockScan(...a),
      signWaiverAction: (...a: any[]) => mockSign(...a),
      checkinClubAction: (...a: any[]) => mockCheckin(...a),
      sendGuestWaiverAction: (...a: any[]) => mockSend(...a),
      getGuestWaiverStatusAction: (...a: any[]) => mockStatus(...a),
      getWaiverCheckinAction: (...a: any[]) => mockWaiverCheckin(...a),
    } as any,
    {get: (t, k) => (k in t ? t[k] : resolved())},
  );
});

const mockState: any = {
  clubReducer: {clubInfo: {id: 1}, clubCourts: [], sportsLevel: []},
  userReducer: {userInfo: {userId: 9}, userClubs: [{facilityId: 1, roleId: 4, admin: 1}]},
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
}));
jest.mock('../src/services/socket', () => ({
  getUserSocket: jest.fn(() => ({
    on: (ev: string, cb: any) => {
      socketHandlers[ev] = cb;
    },
    off: (ev: string) => {
      delete socketHandlers[ev];
    },
  })),
}));
jest.mock('react-native-sound', () => {
  const S: any = jest.fn();
  S.setActive = jest.fn();
  S.setCategory = jest.fn();
  S.setMode = jest.fn();
  return {__esModule: true, default: S};
});
jest.mock('react-native-toast-message', () => {
  const T: any = (p: any) => {
    const {View} = require('react-native');
    return <View testID="toast" {...{host: p.props?.host}} />;
  };
  T.show = (...a: any[]) => mockToastShow(...a);
  T.hide = jest.fn();
  return {__esModule: true, default: T};
});
jest.mock('../src/utils/toastConfig', () => ({toastConfig: {}}));
jest.mock('react-native-qrcode-svg', () => (p: any) => {
  const {View} = require('react-native');
  return <View testID="qr" qrValue={p.value} />;
});
jest.mock('react-native-calendars', () => ({Calendar: () => null}));
jest.mock('@d11/react-native-fast-image', () => ({__esModule: true, default: () => null}));
jest.mock('../src/assets/icons', () => {
  const {View} = require('react-native');
  return new Proxy({__esModule: true}, {
    get: (t: any, k) => (k in t ? t[k] : () => <View testID={`icon-${String(k)}`} />),
  });
});
jest.mock('../src/assets/icons/svg/Plus', () => () => null);

const mockMemberCardProps: {current: any} = {current: null};
jest.mock('../src/screens/checkins/CheckinMemberCard', () => (p: any) => {
  mockMemberCardProps.current = p;
  return null;
});
jest.mock('../src/screens/checkins/CheckinCard', () => () => null);
const mockSignModalProps: {current: any} = {current: null};
jest.mock('../src/screens/checkins/SignWaiverModal', () => (p: any) => {
  mockSignModalProps.current = p;
  return null;
});
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ScreenView', () => ({children}: any) => children);
jest.mock('../src/components/ProgramCard', () => () => null);
jest.mock('../src/components/CheckinListSkeleton', () => {
  const {View} = require('react-native');
  return () => <View testID="skeleton" />;
});
const mockInputs: Record<string, any> = {};
jest.mock('../src/components/TextInput', () => (p: any) => {
  if (p.placeholder) mockInputs[p.placeholder] = p;
  return null;
});
jest.mock('../src/components/Button', () => (p: any) => {
  const {Pressable, Text} = require('react-native');
  return (
    <Pressable testID={`btn-${p.title}`} onPress={p.onPress}>
      <Text>{p.title}</Text>
    </Pressable>
  );
});
jest.mock('../src/components/Toggle', () => () => null);
jest.mock('../src/components/DateField', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
const mockDropdown: {current: any} = {current: null};
jest.mock('../src/components/DropdownComponent', () => (p: any) => {
  mockDropdown.current = p;
  return null;
});
jest.mock('../src/components/TopTab', () => (p: any) => {
  const {Pressable} = require('react-native');
  return <Pressable testID={`tab-${p.title}`} onPress={p.onPress} />;
});

import CheckinsScreen from '../src/screens/checkins';

const flush = () => act(async () => {});
const membersRes = {data: [{userId: 1, membership: []}], config: {userInfo: [{id: 1, firstName: 'Sangeen'}]}};
type Tree = ReactTestRenderer.ReactTestRenderer;
const hasText = (r: Tree, t: string) =>
  r.root.findAll(n => (n.type as any) === 'Text').some(n => [n.props.children].flat(Infinity).join('') === t);
const pressText = async (r: Tree, label: string, index = 0) => {
  const nodes = r.root.findAll(n => (n.type as any) === 'Text' && [n.props.children].flat(Infinity).join('') === label);
  let node: any = nodes[index];
  while (node && !node.props.onPress) node = node.parent;
  await act(async () => {
    node.props.onPress();
  });
  await flush();
};
const pressBtn = async (r: Tree, title: string) => {
  await act(async () => {
    r.root.findByProps({testID: `btn-${title}`}).props.onPress();
  });
  await flush();
};

const fillAndConfirm = async (r: Tree, first: string, last: string, email: string, phone: string) => {
  await act(async () => {
    mockInputs['Name'].onChangeText(first);
    mockInputs['Last Name'].onChangeText(last);
    mockInputs['Email'].onChangeText(email);
    mockInputs['Phone Number'].onChangeText(phone);
    mockDropdown.current.onValueChange({value: 'M'});
  });
  let node: any = r.root.findAll(n => n.props?.testID === 'icon-TickSvg')[0];
  while (node && !node.props.onPress) node = node.parent;
  await act(async () => {
    node.props.onPress();
  });
  await flush();
};

const toGuestsPhase = async () => {
  mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
  let r!: Tree;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
  });
  await flush();
  await act(async () => {
    mockMemberCardProps.current.setActiveId([{userId: 1, passCount: 5}, {id: 1, firstName: 'Sangeen'}]);
    mockMemberCardProps.current.setShowCheckin(true);
  });
  await flush();
  await pressBtn(r, 'Yes, Add Guests');
  await flush();
  return r;
};

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
};

const signedBanners = (r: Tree) =>
  r.root.findAll(n => (n.type as any) === 'Text' && /has signed the waiver\.$/.test([n.props.children].flat(Infinity).join(''))).length;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.keys(socketHandlers).forEach(k => delete socketHandlers[k]);
  Object.keys(mockInputs).forEach(k => delete mockInputs[k]);
  mockState.clubReducer.clubInfo = {id: 1, allowGuest: 1};
  mockGetMembers.mockResolvedValue(membersRes);
  mockGetCheckins.mockResolvedValue({data: [], config: {userInfo: []}});
  mockCreateToken.mockResolvedValue({token: 'tok-1'});
  mockWaiverCheckin.mockResolvedValue({required: true, waiver: {id: 7, name: 'Club', content: 'c'}, additionalWaivers: [], clubCheckedIn: false});
  mockSend.mockResolvedValue({success: true, url: 'https://courtmatch.ai/checkin/guest-waiver/?token=tokA'});
  mockStatus.mockResolvedValue(false);
});

afterEach(() => {
  jest.useRealTimers();
  mockState.clubReducer.clubInfo = {id: 1};
});

describe('guest waiver delivery', () => {
  it('sends by SMS to the guest and stores the token from the link', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    expect(mockSend).toHaveBeenCalledTimes(1);
    const arg = mockSend.mock.calls[0][0];
    expect(arg.waiverId).toBe(7);
    expect(arg.data.deliveryMethod).toBe('sms');
    expect(arg.data.guest).toMatchObject({name: 'Jo Doe', email: 'jo@x.com', phone: '5551234567'});
    await advance(3000);
    expect(mockStatus).toHaveBeenCalledWith('tokA');
  });

  it('sends by email to the guest address', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via Email');
    expect(mockSend.mock.calls[0][0].data).toMatchObject({deliveryMethod: 'email', guest: {email: 'jo@x.com'}});
    expect(mockToastShow).toHaveBeenCalledWith({type: 'success', text2: 'Waiver link sent to Jo.'});
  });

  it('does not poll before a link has been sent', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await advance(10000);
    expect(mockStatus).not.toHaveBeenCalled();
  });

  it('does not poll when the send failed', async () => {
    mockSend.mockRejectedValue({status: 400, message: 'Phone number required for SMS delivery'});
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    await advance(10000);
    expect(mockStatus).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text2: 'Phone number required for SMS delivery'});
  });

  it('does not poll when the response carries no token', async () => {
    mockSend.mockResolvedValue({success: true, url: null});
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    await advance(10000);
    expect(mockStatus).not.toHaveBeenCalled();
  });
});

describe('guest waiver status update', () => {
  it('marks the guest signed once the status endpoint reports signed and stops polling', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    mockStatus.mockResolvedValue(true);
    await advance(3000);
    expect(hasText(r, 'Jo has signed the waiver.')).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'success', text2: 'Jo has signed the waiver.'});
    const calls = mockStatus.mock.calls.length;
    await advance(9000);
    expect(mockStatus.mock.calls.length).toBe(calls);
  });

  it('keeps the guest unsigned while the status stays unsigned', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    await advance(9000);
    expect(mockStatus.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(signedBanners(r)).toBe(0);
  });

  it('ignores status errors and keeps polling', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    mockStatus.mockRejectedValueOnce(new Error('boom')).mockResolvedValue(true);
    await advance(3000);
    expect(signedBanners(r)).toBe(0);
    await advance(3000);
    expect(hasText(r, 'Jo has signed the waiver.')).toBe(true);
  });

  it('only marks the guest whose token was reported signed when two guests share a name', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'a@x.com', '5551234567');
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokA'});
    await pressText(r, 'Send Via SMS');
    await pressText(r, 'Add another guest');
    await fillAndConfirm(r, 'Jo', 'Doe', 'b@x.com', '5557654321');
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokB'});
    await pressText(r, 'Send Via SMS');
    mockStatus.mockImplementation(async (t: string) => t === 'tokB');
    await advance(3000);
    expect(signedBanners(r)).toBe(1);
    expect(hasText(r, 'b@x.com')).toBe(true);
  });

  it('a socket event does not guess between two guests with the same name', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'a@x.com', '5551234567');
    await pressText(r, 'Add another guest');
    await fillAndConfirm(r, 'Jo', 'Doe', 'b@x.com', '5557654321');
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 1, guestName: 'Jo Doe'});
    });
    await flush();
    expect(signedBanners(r)).toBe(0);
  });

  it('a socket event marks the single matching guest signed', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'a@x.com', '5551234567');
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 1, guestName: ' jo doe '});
    });
    await flush();
    expect(signedBanners(r)).toBe(1);
  });

  it('submits only the clean guest record with a name, never local ids or the signing token', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, ' Jo ', 'Doe ', 'a@x.com', '5551234567');
    await pressText(r, 'Send Via Email');
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 1, guestName: 'Jo Doe'});
    });
    await flush();
    mockCheckin.mockResolvedValue({status: 201});
    await pressBtn(r, 'Check In');
    expect(mockCheckin).toHaveBeenCalledTimes(1);
    const {guests, userId} = mockCheckin.mock.calls[0][0];
    expect(userId).toBe(1);
    expect(guests).toHaveLength(1);
    expect(Object.keys(guests[0]).sort()).toEqual(
      ['dob', 'email', 'firstName', 'gender', 'isChild', 'lastName', 'name', 'phone', 'waiverSignatureBase64'].sort(),
    );
    expect(guests[0]).toMatchObject({name: 'Jo Doe', firstName: 'Jo', lastName: 'Doe', email: 'a@x.com', phone: '5551234567'});
    expect(JSON.stringify(guests)).not.toContain('tokA');
  });

  it('ignores socket events from another club or for another person', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'a@x.com', '5551234567');
    await act(async () => {
      socketHandlers['guest_waiver:signed']({facilityId: 2, guestName: 'Jo Doe'});
      socketHandlers['guest_waiver:signed']({facilityId: 1, guestName: 'Someone Else'});
      socketHandlers['guest_waiver:signed']({facilityId: 1});
      socketHandlers['guest_waiver:signed'](undefined);
    });
    await flush();
    expect(signedBanners(r)).toBe(0);
  });

  it('stops polling when leaving the guests step', async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Jo', 'Doe', 'jo@x.com', '5551234567');
    await pressText(r, 'Send Via SMS');
    await advance(3000);
    const before = mockStatus.mock.calls.length;
    const back = r.root.findAll(n => n.props?.hitSlop === 20 && typeof n.props?.onPress === 'function')[0];
    await act(async () => {
      back.props.onPress();
    });
    await advance(9000);
    expect(mockStatus.mock.calls.length).toBe(before);
  });
});

describe('guest waiver QR code', () => {
  const qrValues = (r: Tree) =>
    r.root.findAll(n => (n.type as any) === 'View' && n.props?.testID === 'qr').map(n => n.props.qrValue);
  const qrModal = (r: Tree) =>
    r.root.findAll(n => n.props?.animationType === 'fade' && typeof n.props?.onRequestClose === 'function').slice(-1)[0];
  const deferred = () => {
    let resolve!: (v: any) => void;
    const promise = new Promise(res => (resolve = res));
    return {promise, resolve};
  };
  const twoGuests = async () => {
    const r = await toGuestsPhase();
    await fillAndConfirm(r, 'Ann', 'One', 'a@x.com', '5551111111');
    await pressText(r, 'Add another guest');
    await fillAndConfirm(r, 'Bob', 'Two', 'b@x.com', '5552222222');
    return r;
  };

  it('requests the QR for the tapped guest only, with that guest\'s details', async () => {
    const r = await twoGuests();
    mockSend.mockResolvedValue({success: true, url: 'https://x/?token=tokB'});
    await pressText(r, 'Show QR Code', 1);
    const arg = mockSend.mock.calls[0][0];
    expect(arg.data.deliveryMethod).toBe('qr');
    expect(arg.data.guest).toMatchObject({name: 'Bob Two', email: 'b@x.com', phone: '5552222222'});
    expect(qrValues(r)).toEqual(['https://x/?token=tokB']);
    expect(hasText(r, 'Bob Two')).toBe(true);
  });

  it('shows each guest their own QR when opened one after another', async () => {
    const r = await twoGuests();
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokA'});
    await pressText(r, 'Show QR Code', 0);
    expect(qrValues(r)).toEqual(['https://x/?token=tokA']);
    await act(async () => {
      qrModal(r).props.onRequestClose();
    });
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokB'});
    await pressText(r, 'Show QR Code', 1);
    expect(qrValues(r)).toEqual(['https://x/?token=tokB']);
  });

  it('a late response for the first guest never replaces the second guest\'s QR', async () => {
    const r = await twoGuests();
    const first = deferred();
    mockSend.mockReturnValueOnce(first.promise);
    await pressText(r, 'Show QR Code', 0);
    await act(async () => {
      qrModal(r).props.onRequestClose();
    });
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokB'});
    await pressText(r, 'Show QR Code', 1);
    await act(async () => {
      first.resolve({success: true, url: 'https://x/?token=tokA'});
    });
    await flush();
    expect(qrValues(r)).toEqual(['https://x/?token=tokB']);
  });

  it('a response that arrives after closing does not reopen or fill the QR', async () => {
    const r = await twoGuests();
    const first = deferred();
    mockSend.mockReturnValueOnce(first.promise);
    await pressText(r, 'Show QR Code', 0);
    await act(async () => {
      qrModal(r).props.onRequestClose();
    });
    await act(async () => {
      first.resolve({success: true, url: 'https://x/?token=tokA'});
    });
    await flush();
    expect(qrValues(r)).toEqual([]);
  });

  it('keeps the token of the guest it was generated for so status polling follows that guest', async () => {
    const r = await twoGuests();
    mockSend.mockResolvedValueOnce({success: true, url: 'https://x/?token=tokB'});
    await pressText(r, 'Show QR Code', 1);
    mockStatus.mockImplementation(async (t: string) => t === 'tokB');
    await advance(3000);
    expect(mockStatus).toHaveBeenCalledWith('tokB');
    expect(signedBanners(r)).toBe(1);
    expect(hasText(r, 'Bob has signed the waiver.')).toBe(true);
    expect(hasText(r, 'Ann has signed the waiver.')).toBe(false);
  });

  it('closes with an error toast and no QR when generation fails', async () => {
    const r = await twoGuests();
    mockSend.mockRejectedValueOnce(new Error('boom'));
    await pressText(r, 'Show QR Code', 0);
    expect(qrValues(r)).toEqual([]);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text2: 'Failed to generate QR code. Please try again.'});
  });

  it('shows an error when the response has no link', async () => {
    const r = await twoGuests();
    mockSend.mockResolvedValueOnce({success: true, url: null});
    await pressText(r, 'Show QR Code', 0);
    expect(qrValues(r)).toEqual([]);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text2: 'Failed to generate QR code. Please try again.'});
  });
});
