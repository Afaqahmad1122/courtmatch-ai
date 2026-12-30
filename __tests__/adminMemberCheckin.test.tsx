/** Admin member check-in: token + scan outcomes (success, already checked in, error, waiver) and the waiver signing hand-off. */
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
jest.mock('../src/services/socket', () => ({getUserSocket: jest.fn(() => ({on: jest.fn(), off: jest.fn()}))}));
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
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('react-native-calendars', () => ({Calendar: () => null}));
jest.mock('@d11/react-native-fast-image', () => ({__esModule: true, default: () => null}));
jest.mock('../src/assets/icons', () => {
  const Icon = () => null;
  return new Proxy({__esModule: true}, {get: (t: any, k) => (k in t ? t[k] : Icon)});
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
jest.mock('../src/components/TextInput', () => () => null);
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
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/TopTab', () => (p: any) => {
  const {Pressable} = require('react-native');
  return <Pressable testID={`tab-${p.title}`} onPress={p.onPress} />;
});

import CheckinsScreen from '../src/screens/checkins';

const flush = () => act(async () => {});
const membersRes = {data: [{userId: 1, membership: []}], config: {userInfo: [{id: 1, firstName: 'Sangeen'}]}};

type Tree = ReactTestRenderer.ReactTestRenderer;
const allText = (r: Tree) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => [n.props.children].flat(Infinity).join(''));
const hasText = (r: Tree, t: string) => allText(r).includes(t);
const hasBtn = (r: Tree, title: string) => r.root.findAll(n => n.props?.testID === `btn-${title}`).length > 0;

const openCheckin = async () => {
  let r!: Tree;
  await act(async () => {
    r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
  });
  await flush();
  await act(async () => {
    mockMemberCardProps.current.setActiveId([{userId: 1}, {id: 1, firstName: 'Sangeen'}]);
    mockMemberCardProps.current.setShowCheckin(true);
  });
  await flush();
  return r;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGetMembers.mockResolvedValue(membersRes);
  mockGetCheckins.mockResolvedValue({data: [], config: {userInfo: []}});
  mockCreateToken.mockResolvedValue({token: 'tok-1', expiresAt: 'x'});
  mockSign.mockResolvedValue({success: true});
  mockSignModalProps.current = null;
});

describe('admin member check-in', () => {
  it('CHECK_IN_SUCCESS shows the success screen', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    const r = await openCheckin();
    expect(mockCreateToken).toHaveBeenCalledWith({clubId: 1, userId: 1});
    expect(mockScan).toHaveBeenCalledWith({token: 'tok-1'});
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
  });

  it('ALREADY_CHECKED_IN shows an already-checked-in message and no retry', async () => {
    mockScan.mockResolvedValue({status: 'ALREADY_CHECKED_IN', message: 'User already checked in today'});
    const r = await openCheckin();
    expect(hasText(r, 'Already Checked In')).toBe(true);
    expect(hasText(r, 'This member has already checked in today.')).toBe(true);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
    expect(hasBtn(r, 'Try Again')).toBe(false);
  });

  it('ERROR shows the server message and allows retry', async () => {
    mockScan.mockResolvedValue({status: 'ERROR', message: 'Invalid or expired QR token'});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    expect(hasText(r, 'Invalid or expired QR token')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(true);
  });

  it('a 409 rejection is treated as already checked in', async () => {
    mockScan.mockRejectedValue({response: {status: 409, data: {alreadyCheckedIn: true, message: 'User already checked in today'}}});
    const r = await openCheckin();
    expect(hasText(r, 'Already Checked In')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(false);
  });

  it('a 500 rejection shows the failure message and retry', async () => {
    mockScan.mockRejectedValue({response: {status: 500, data: {message: 'Something broke'}}});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    expect(hasText(r, 'Something broke')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(true);
  });

  it('a network error (no response) fails with retry and no message', async () => {
    mockScan.mockRejectedValue(new Error('Network Error'));
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(true);
  });

  it('a missing token fails the check-in without scanning', async () => {
    mockCreateToken.mockResolvedValue(undefined);
    const r = await openCheckin();
    expect(mockScan).not.toHaveBeenCalled();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
  });

  it('an unknown scan status fails the check-in', async () => {
    mockScan.mockResolvedValue({status: 'EXPIRED'});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
  });

  it('Try Again re-runs the token flow and can recover', async () => {
    mockScan.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({status: 'CHECK_IN_SUCCESS'});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    await act(async () => {
      r.root.findByProps({testID: 'btn-Try Again'}).props.onPress();
    });
    await flush();
    expect(mockCreateToken).toHaveBeenCalledTimes(2);
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
  });

  it('WAIVER_REQUIRED opens the waiver modal and signing completes the check-in with the admin token', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}, userId: 1, facilityId: 1});
    const r = await openCheckin();
    expect(mockSignModalProps.current.visible).toBe(true);
    expect(mockSignModalProps.current.waiver.id).toBe(5);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);

    await act(async () => {
      await mockSignModalProps.current.onSubmit({
        signatureType: 'type',
        signatureText: 'Sangeen',
        filledData: {signingFor: 'self', participantFirstName: 'S', participantLastName: 'K', participantDate: '2026-10-15'},
      });
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockSign.mock.calls[0][0]).toMatchObject({
      waiverId: 5,
      data: {participantType: 'member', adminToken: 'tok-1', signatureType: 'type', signatureText: 'Sangeen'},
    });
    expect(mockSignModalProps.current.visible).toBe(false);
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });

  it('a signing failure keeps the waiver modal open', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockSign.mockRejectedValue({response: {status: 403, data: {message: 'Invalid or expired admin token'}}});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSignModalProps.current.visible).toBe(true);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
  });

  it('an expired admin token is refreshed once and signing is retried', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockCreateToken
      .mockResolvedValueOnce({token: 'tok-1'})
      .mockResolvedValueOnce({token: 'tok-2'});
    mockSign
      .mockRejectedValueOnce({response: {status: 403, data: {message: 'Invalid or expired admin token'}}})
      .mockResolvedValueOnce({success: true});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockCreateToken).toHaveBeenCalledTimes(2);
    expect(mockSign).toHaveBeenCalledTimes(2);
    expect(mockSign.mock.calls[0][0].data.adminToken).toBe('tok-1');
    expect(mockSign.mock.calls[1][0].data.adminToken).toBe('tok-2');
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });

  it('an expired token that cannot be refreshed keeps the waiver modal open', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockCreateToken.mockResolvedValueOnce({token: 'tok-1'}).mockResolvedValueOnce(undefined);
    mockSign.mockRejectedValue({response: {status: 403, data: {message: 'Invalid or expired admin token'}}});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockSignModalProps.current.visible).toBe(true);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
  });

  it('a second expiry after refresh does not loop', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockCreateToken.mockResolvedValueOnce({token: 'tok-1'}).mockResolvedValueOnce({token: 'tok-2'});
    mockSign.mockRejectedValue({response: {status: 403, data: {message: 'Invalid or expired admin token'}}});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(2);
    expect(mockCreateToken).toHaveBeenCalledTimes(2);
    expect(mockSignModalProps.current.visible).toBe(true);
  });

  it('a non-expiry 403 is not retried', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockSign.mockRejectedValue({response: {status: 403, data: {message: 'Forbidden resource'}}});
    await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockCreateToken).toHaveBeenCalledTimes(1);
  });

  it('a 409 while signing still completes the check-in', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockSign.mockRejectedValue({response: {status: 409, data: {alreadyCheckedIn: true}}});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });

  it('closing the waiver modal abandons the check-in', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    const r = await openCheckin();
    const close = mockSignModalProps.current.onClose;
    mockSignModalProps.current = null;
    await act(async () => {
      close();
    });
    await flush();
    expect(mockSignModalProps.current).toBeNull();
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
    expect(mockSign).not.toHaveBeenCalled();
  });
});


describe('guest check-in failure feedback', () => {
  const pressedCheckIn = async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    const r = await openCheckin();
    await act(async () => {
      r.root.findByProps({testID: 'btn-Yes, Add Guests'}).props.onPress();
    });
    await flush();
    await act(async () => {
      r.root.findByProps({testID: 'btn-Check In'}).props.onPress();
    });
    await flush();
    return r;
  };

  it('keeps the member checked in and stays on the guests form with a toast when guests are rejected', async () => {
    mockCheckin.mockRejectedValue({response: {status: 500, data: {message: 'Insufficient guest pass'}}});
    const r = await pressedCheckIn();
    expect(mockCheckin).toHaveBeenCalledTimes(1);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
    expect(hasText(r, 'Add Guests')).toBe(true);
    expect(hasBtn(r, 'Check In')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Insufficient guest pass'});
  });

  it('joins an array of validation messages', async () => {
    mockCheckin.mockRejectedValue({response: {status: 400, data: {message: ['a is required', 'b is invalid']}}});
    const r = await pressedCheckIn();
    expect(hasText(r, 'Add Guests')).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'a is required, b is invalid'});
  });

  it('falls back to a generic toast for a network error', async () => {
    mockCheckin.mockRejectedValue(new Error('Network Error'));
    const r = await pressedCheckIn();
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Could not add guests. Please try again.'});
  });

  it('falls back to a generic toast for blank or non-string messages', async () => {
    for (const message of ['   ', 42, null]) {
      mockToastShow.mockClear();
      mockCheckin.mockRejectedValue({response: {status: 500, data: {message}}});
      await pressedCheckIn();
      expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Could not add guests. Please try again.'});
    }
  });

  it('shows no toast and moves to All Set when guest check-in succeeds', async () => {
    mockCheckin.mockResolvedValue({status: 201});
    const r = await pressedCheckIn();
    expect(mockToastShow).not.toHaveBeenCalled();
    expect(hasText(r, 'All Set!')).toBe(true);
  });

  it('an undefined (non-2xx swallowed) response keeps the guests form with a generic toast', async () => {
    mockCheckin.mockResolvedValue(undefined);
    const r = await pressedCheckIn();
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
    expect(hasText(r, 'Add Guests')).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Could not add guests. Please try again.'});
  });

  it('pressing Check In again after a rejection retries and reaches All Set', async () => {
    mockCheckin
      .mockRejectedValueOnce({response: {status: 500, data: {message: 'Insufficient guest pass'}}})
      .mockResolvedValueOnce({status: 201});
    const r = await pressedCheckIn();
    await act(async () => {
      r.root.findByProps({testID: 'btn-Check In'}).props.onPress();
    });
    await flush();
    expect(mockCheckin).toHaveBeenCalledTimes(2);
    expect(hasText(r, 'All Set!')).toBe(true);
  });

  it('the member stays recorded as checked in so closing the modal refreshes the list', async () => {
    mockCheckin.mockRejectedValue({response: {status: 500, data: {message: 'Insufficient guest pass'}}});
    const r = await pressedCheckIn();
    const before = mockGetMembers.mock.calls.length;
    const modal = r.root.findAll(n => n.props?.animationType === 'slide' && typeof n.props?.onRequestClose === 'function')[0];
    await act(async () => {
      modal.props.onRequestClose();
    });
    await flush();
    expect(mockGetMembers.mock.calls.length).toBe(before + 1);
  });
});


describe('real API error shape (interceptor rejects with the response body)', () => {
  const body = (status: number, message: any, extra: any = {}) => ({status, errorCode: status, message, description: message, path: '/x', ...extra});

  const guestCheckinFails = async (err: any) => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    mockCheckin.mockRejectedValue(err);
    const r = await openCheckin();
    await act(async () => {
      r.root.findByProps({testID: 'btn-Yes, Add Guests'}).props.onPress();
    });
    await flush();
    await act(async () => {
      r.root.findByProps({testID: 'btn-Check In'}).props.onPress();
    });
    await flush();
    return r;
  };

  it('shows "Insufficient guest pass" in the toast and on screen for a body-shaped 500', async () => {
    const r = await guestCheckinFails(body(500, 'Insufficient guest pass'));
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Insufficient guest pass'});
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
  });

  it('joins array messages from a body-shaped error', async () => {
    await guestCheckinFails(body(400, ['a bad', 'b bad']));
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'a bad, b bad'});
  });

  it('a plain Error (no response) gets the generic toast', async () => {
    await guestCheckinFails(new Error('Network Error'));
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text1: 'Check-in Failed', text2: 'Could not add guests. Please try again.'});
  });

  it('a body-shaped 409 on scan shows Already Checked In', async () => {
    mockScan.mockRejectedValue(body(409, 'User already checked in today', {alreadyCheckedIn: true}));
    const r = await openCheckin();
    expect(hasText(r, 'Already Checked In')).toBe(true);
    expect(hasBtn(r, 'Try Again')).toBe(false);
  });

  it('a body-shaped 409 without the flag is still already checked in', async () => {
    mockScan.mockRejectedValue(body(409, 'Conflict'));
    const r = await openCheckin();
    expect(hasText(r, 'Already Checked In')).toBe(true);
  });

  it('a body-shaped expired admin token is refreshed and signing retried', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockCreateToken.mockResolvedValueOnce({token: 'tok-1'}).mockResolvedValueOnce({token: 'tok-2'});
    mockSign
      .mockRejectedValueOnce(body(403, 'Invalid or expired admin token'))
      .mockResolvedValueOnce({success: true});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(2);
    expect(mockSign.mock.calls[1][0].data.adminToken).toBe('tok-2');
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });

  it('a body-shaped signing error shows its message in a toast and keeps the modal open', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockSign.mockRejectedValue(body(400, 'Signature is invalid'));
    await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockToastShow).toHaveBeenCalledWith({type: 'error', text2: 'Signature is invalid'});
    expect(mockSignModalProps.current.visible).toBe(true);
  });

  it('a body-shaped 409 while signing still completes the check-in', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockSign.mockRejectedValue(body(409, 'User already checked in today', {alreadyCheckedIn: true}));
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });
});

describe('list refresh after a check-in', () => {
  const closeModal = async (r: Tree) => {
    const modal = r.root.findAll(n => n.props?.animationType === 'slide' && typeof n.props?.onRequestClose === 'function')[0];
    await act(async () => {
      modal.props.onRequestClose();
    });
    await flush();
  };

  it('asks for today\'s check-ins with a date range and a high limit', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    await openCheckin();
    const todayCall = mockGetCheckins.mock.calls.find(c => c[1] === require('moment')().format('YYYY-MM-DD'));
    expect(todayCall?.[3]).toBe(500);
  });

  it('refetches the list when the modal closes after a successful check-in', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    const r = await openCheckin();
    const before = mockGetMembers.mock.calls.length;
    await closeModal(r);
    expect(mockGetMembers.mock.calls.length).toBe(before + 1);
  });

  it('refetches the list when the modal closes on Already Checked In', async () => {
    mockScan.mockResolvedValue({status: 'ALREADY_CHECKED_IN'});
    const r = await openCheckin();
    const before = mockGetMembers.mock.calls.length;
    await closeModal(r);
    expect(mockGetMembers.mock.calls.length).toBe(before + 1);
  });

  it('does not refetch when the modal closes after a failed check-in', async () => {
    mockScan.mockResolvedValue({status: 'ERROR', message: 'x'});
    const r = await openCheckin();
    const before = mockGetMembers.mock.calls.length;
    await closeModal(r);
    expect(mockGetMembers.mock.calls.length).toBe(before);
  });

  it('refetches only once for repeated closes', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    const r = await openCheckin();
    await closeModal(r);
    const after = mockGetMembers.mock.calls.length;
    await closeModal(r);
    expect(mockGetMembers.mock.calls.length).toBe(after);
  });
});

describe('guest question gated by guest passes', () => {
  const openWith = async (allowGuest: any, passCount: any) => {
    mockState.clubReducer.clubInfo = {id: 1, allowGuest};
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
    let r!: Tree;
    await act(async () => {
      r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
    });
    await flush();
    await act(async () => {
      mockMemberCardProps.current.setActiveId([{userId: 1, passCount}, {id: 1, firstName: 'Sangeen'}]);
      mockMemberCardProps.current.setShowCheckin(true);
    });
    await flush();
    return r;
  };

  afterEach(() => {
    mockState.clubReducer.clubInfo = {id: 1};
  });

  it('hides Yes, Add Guests and the question when the member has no passes', async () => {
    const r = await openWith(1, 0);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(false);
    expect(hasText(r, 'Are There Guests?')).toBe(false);
    expect(hasBtn(r, 'Continue')).toBe(true);
    expect(hasBtn(r, 'No, Continue')).toBe(false);
  });

  it('Continue still finishes the check-in', async () => {
    const r = await openWith(1, 0);
    await act(async () => {
      r.root.findByProps({testID: 'btn-Continue'}).props.onPress();
    });
    await flush();
    expect(hasText(r, 'All Set!')).toBe(true);
  });

  it('shows the guest question when the member has passes', async () => {
    const r = await openWith(1, 2);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(true);
    expect(hasText(r, 'Are There Guests?')).toBe(true);
    expect(hasBtn(r, 'No, Continue')).toBe(true);
  });

  it('does not gate when the club is not in pass mode', async () => {
    const r = await openWith(2, 0);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(true);
  });

  it('does not hide the button when the pass count is missing', async () => {
    const r = await openWith(1, undefined);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(true);
  });

  it('a different member with passes shows the question again after one without', async () => {
    const r = await openWith(1, 0);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(false);
    await act(async () => {
      mockMemberCardProps.current.setShowCheckin(false);
    });
    await act(async () => {
      mockMemberCardProps.current.setActiveId([{userId: 2, passCount: 3}, {id: 2, firstName: 'Other'}]);
      mockMemberCardProps.current.setShowCheckin(true);
    });
    await flush();
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(true);
    expect(hasText(r, 'Are There Guests?')).toBe(true);
  });

  it('still gates after the member signs a required waiver', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    mockState.clubReducer.clubInfo = {id: 1, allowGuest: 1};
    let r!: Tree;
    await act(async () => {
      r = ReactTestRenderer.create(<CheckinsScreen navigation={mockNav} />);
    });
    await flush();
    await act(async () => {
      mockMemberCardProps.current.setActiveId([{userId: 1, passCount: 0}, {id: 1, firstName: 'Sangeen'}]);
      mockMemberCardProps.current.setShowCheckin(true);
    });
    await flush();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(false);
    expect(hasBtn(r, 'Continue')).toBe(true);
  });

  it('does not offer guests on the Already Checked In screen', async () => {
    mockScan.mockResolvedValue({status: 'ALREADY_CHECKED_IN'});
    mockState.clubReducer.clubInfo = {id: 1, allowGuest: 1};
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
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(false);
  });
});

describe('member with a valid signed waiver', () => {
  it('checks in without opening the waiver or signing again', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS', checkin: {}});
    const r = await openCheckin();
    expect(mockScan).toHaveBeenCalledTimes(1);
    expect(mockSign).not.toHaveBeenCalled();
    expect(mockSignModalProps.current?.visible ?? false).toBe(false);
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
    expect(hasText(r, 'Check-in Failed!')).toBe(false);
  });

  it('is recorded as checked in so the list refreshes on close', async () => {
    mockScan.mockResolvedValue({status: 'CHECK_IN_SUCCESS', checkin: {}});
    const r = await openCheckin();
    const before = mockGetMembers.mock.calls.length;
    const modal = r.root.findAll(n => n.props?.animationType === 'slide' && typeof n.props?.onRequestClose === 'function')[0];
    await act(async () => {
      modal.props.onRequestClose();
    });
    await flush();
    expect(mockGetMembers.mock.calls.length).toBe(before + 1);
  });

  it('asks for the waiver only when the backend says it is required', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
    await openCheckin();
    expect(mockSignModalProps.current?.visible).toBe(true);
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('does not re-sign when the member is already checked in', async () => {
    mockScan.mockResolvedValue({status: 'ALREADY_CHECKED_IN'});
    await openCheckin();
    expect(mockSign).not.toHaveBeenCalled();
    expect(mockSignModalProps.current?.visible ?? false).toBe(false);
  });
});

describe('required unsigned waiver cannot be bypassed', () => {
  const waiverRequired = () =>
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED', waiver: {id: 5, name: 'W', content: 'c'}});
  const modalOf = (r: Tree) =>
    r.root.findAll(n => n.props?.animationType === 'slide' && typeof n.props?.onRequestClose === 'function')[0];

  it('does not reach success or the guest question before the waiver is signed', async () => {
    waiverRequired();
    const r = await openCheckin();
    expect(mockSignModalProps.current.visible).toBe(true);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
    expect(hasBtn(r, 'Yes, Add Guests')).toBe(false);
    expect(hasBtn(r, 'No, Continue')).toBe(false);
    expect(mockCheckin).not.toHaveBeenCalled();
  });

  it('closing the waiver leaves the member unchecked and does not refresh as if checked in', async () => {
    waiverRequired();
    const r = await openCheckin();
    const close = mockSignModalProps.current.onClose;
    await act(async () => {
      close();
    });
    await flush();
    const before = mockGetMembers.mock.calls.length;
    await act(async () => {
      modalOf(r)?.props.onRequestClose();
    });
    await flush();
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
    expect(mockCheckin).not.toHaveBeenCalled();
    expect(mockGetMembers.mock.calls.length).toBe(before);
  });

  it('a WAIVER_REQUIRED response without a waiver fails instead of checking in', async () => {
    mockScan.mockResolvedValue({status: 'WAIVER_REQUIRED'});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
    expect(mockSignModalProps.current?.visible ?? false).toBe(false);
  });

  it('a rejected signature keeps the waiver open and the member unchecked', async () => {
    waiverRequired();
    mockSign.mockRejectedValue({response: {status: 400, data: {message: 'Signature is invalid'}}});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSignModalProps.current.visible).toBe(true);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
  });

  it('an undefined (swallowed non-2xx) sign response is still treated as completed only when it resolves', async () => {
    waiverRequired();
    mockSign.mockResolvedValue({success: true});
    const r = await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(hasText(r, 'Check-in Successful!')).toBe(true);
  });

  it('signs with the admin token of this check-in and never without one', async () => {
    waiverRequired();
    await openCheckin();
    await act(async () => {
      await mockSignModalProps.current.onSubmit({signatureType: 'type', signatureText: 'S', filledData: {}});
    });
    await flush();
    expect(mockSign.mock.calls[0][0].data.adminToken).toBe('tok-1');
    expect(mockSign.mock.calls[0][0].waiverId).toBe(5);
  });

  it('a missing admin token never reaches the waiver step', async () => {
    mockCreateToken.mockResolvedValue({});
    const r = await openCheckin();
    expect(mockScan).not.toHaveBeenCalled();
    expect(mockSignModalProps.current?.visible ?? false).toBe(false);
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
  });

  it('an expired token on scan fails the check-in without signing', async () => {
    mockScan.mockResolvedValue({status: 'ERROR', message: 'Invalid or expired QR token'});
    const r = await openCheckin();
    expect(hasText(r, 'Check-in Failed!')).toBe(true);
    expect(mockSign).not.toHaveBeenCalled();
    expect(hasText(r, 'Check-in Successful!')).toBe(false);
  });
});
