import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: any) => children,
  SafeAreaView: ({children}: any) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: (props: any) => require('react').createElement('MockScroll', props, props.children),
}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('socket.io-client', () => ({io: () => ({on: jest.fn(), disconnect: jest.fn()})}));
jest.mock('../src/services/V1/axios', () => ({BASE_URL: 'http://x'}));
jest.mock('../src/assets/icons', () => ({
  BackSvg: () => null,
  BillSvg: () => null,
  CloseSvg: () => null,
  CourtSvg: () => null,
  QrCodeSvg: () => null,
  TickSvg: () => null,
  TimerWarningSvg: () => null,
}));
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/utils/locationStatus', () => ({
  isLocationBlocked: () => false,
  refreshLocation: jest.fn(),
}));
jest.mock('../src/components/LocationRecoveryNotice', () => ({__esModule: true, default: () => null}));
jest.mock('../src/utils/checkinWindow', () => ({useCheckinWindowOpen: () => true}));
jest.mock('../src/utils/useIsFacilityAdmin', () => ({useIsFacilityAdmin: () => false}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({__esModule: true, default: () => null}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: {id: 1, name: 'Club', selfCheckin: 0}},
      userReducer: {userInfo: {userId: 7, firstName: 'Kane'}, impersonate: undefined},
      generalReducer: {locationStatus: 'granted'},
    }),
}));
let mockResolveUpdate: (v?: any) => void;
const mockUpdate = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getReservationInfoAction: jest.fn(async () => [
    [{id: 7, firstName: 'Kane', email: 'k@x.com'}],
    {id: 99, startTime: '2026-10-15T13:00:00Z', endTime: '2026-10-15T14:00:00Z', users: [{userId: 7}], guests: []},
  ]),
  getWaiverCheckinAction: jest.fn(async () => ({required: false})),
  getGuestWaiverStatusAction: jest.fn(),
  sendGuestWaiverAction: jest.fn(),
  signGuestWaiverAction: jest.fn(),
  signWaiverAction: jest.fn(),
  updateReservationCourtAction: (...args: any[]) => mockUpdate(...args),
}));

import Toast from 'react-native-toast-message';
import {useReservationWaiverGate} from '../src/hooks/useReservationWaiverGate';
import ReservationCheckin from '../src/screens/home/ReservationCheckin';
import {getWaiverCheckinAction, signWaiverAction} from '../src/services/V1/actions';

const mockModalProps: {current: any} = {current: null};
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => {
    mockModalProps.current = props;
    return null;
  },
}));

const waiverA = {id: 11, name: 'A', content: 'a'};
const waiverB = {id: 12, name: 'B', content: 'b'};
const onProceed = jest.fn();
let gate: ReturnType<typeof useReservationWaiverGate>;
const Harness = () => {
  gate = useReservationWaiverGate({
    clubId: 3,
    reservationId: 99,
    userInfo: {userId: 7, firstName: 'Kane'},
    onProceed,
  });
  return gate.WaiverModal;
};

let signResolvers: Array<() => void> = [];
const mountGate = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<Harness />);
  });
  await act(async () => {
    await gate.gate();
  });
  return r;
};
const deferSign = () =>
  (signWaiverAction as jest.Mock).mockImplementation(
    () => new Promise(resolve => signResolvers.push(() => resolve({ok: true}))),
  );

beforeEach(() => {
  mockModalProps.current = null;
  signResolvers = [];
  onProceed.mockReset().mockResolvedValue(undefined);
  (signWaiverAction as jest.Mock).mockReset().mockResolvedValue({ok: true});
  (getWaiverCheckinAction as jest.Mock).mockReset().mockResolvedValue({
    required: true,
    waiver: waiverA,
    additionalWaivers: [],
    participants: [],
  });
});

describe('waiver gate when the member abandons the flow', () => {
  it('does not check in when the modal is closed without signing', async () => {
    await mountGate();
    expect(mockModalProps.current.visible).toBe(true);
    act(() => mockModalProps.current.onClose());
    expect(mockModalProps.current.visible).toBe(false);
    expect(signWaiverAction).not.toHaveBeenCalled();
    expect(onProceed).not.toHaveBeenCalled();
  });

  it('does not check in when the modal is closed while the signature is being saved', async () => {
    deferSign();
    await mountGate();
    let submit!: Promise<void>;
    act(() => {
      submit = mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    act(() => mockModalProps.current.onClose());
    await act(async () => {
      signResolvers[0]();
      await submit;
    });
    expect(onProceed).not.toHaveBeenCalled();
    expect(gate.signingWaiver).toBe(false);
  });

  it('does not advance to the next waiver after a close during saving', async () => {
    (getWaiverCheckinAction as jest.Mock).mockResolvedValue({
      required: true,
      waiver: waiverA,
      additionalWaivers: [waiverB],
      participants: [],
    });
    deferSign();
    await mountGate();
    let submit!: Promise<void>;
    act(() => {
      submit = mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    act(() => mockModalProps.current.onClose());
    await act(async () => {
      signResolvers[0]();
      await submit;
    });
    expect(mockModalProps.current.visible).toBe(false);
    expect(onProceed).not.toHaveBeenCalled();
  });

  it('does not check in when the screen unmounts while the signature is being saved', async () => {
    deferSign();
    const r = await mountGate();
    let submit!: Promise<void>;
    act(() => {
      submit = mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    act(() => r.unmount());
    await act(async () => {
      signResolvers[0]();
      await submit;
    });
    expect(onProceed).not.toHaveBeenCalled();
  });

  it('lets the member retry after abandoning and check in once', async () => {
    deferSign();
    await mountGate();
    let submit!: Promise<void>;
    act(() => {
      submit = mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    act(() => mockModalProps.current.onClose());
    await act(async () => {
      signResolvers[0]();
      await submit;
    });
    (getWaiverCheckinAction as jest.Mock).mockResolvedValue({
      required: true,
      waiver: waiverA,
      additionalWaivers: [],
      participants: [{userId: 7, signed: true}],
    });
    await act(async () => {
      await gate.gate();
    });
    expect(onProceed).toHaveBeenCalledTimes(1);
  });

  it('still checks in once after a normal sign without closing', async () => {
    await mountGate();
    await act(async () => {
      await mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
  });

  it('a close before a fresh attempt does not block the new attempt', async () => {
    await mountGate();
    act(() => mockModalProps.current.onClose());
    await act(async () => {
      await gate.gate();
    });
    expect(mockModalProps.current.visible).toBe(true);
    await act(async () => {
      await mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 's'});
    });
    expect(onProceed).toHaveBeenCalledTimes(1);
  });
});

describe('ReservationCheckin submit', () => {
  const navigation = {goBack: jest.fn(), replace: jest.fn()};
  const mount = async () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<ReservationCheckin route={{params: {id: 99}}} navigation={navigation} />);
    });
    return r;
  };
  const checkin = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType('MockButton' as any);

  beforeEach(() => {
    navigation.replace.mockReset();
    mockUpdate.mockReset();
    (getWaiverCheckinAction as jest.Mock).mockResolvedValue({required: false});
  });

  it('records one check-in when the button is pressed twice in a row', async () => {
    mockUpdate.mockImplementation(() => new Promise(res => (mockResolveUpdate = res)));
    const r = await mount();
    expect(checkin(r).props.disabled).toBe(false);
    act(() => {
      checkin(r).props.onPress();
      checkin(r).props.onPress();
    });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    await act(async () => mockResolveUpdate({}));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('does not navigate or record anything when the check-in request fails', async () => {
    mockUpdate.mockRejectedValue(new Error('boom'));
    const r = await mount();
    await act(async () => checkin(r).props.onPress());
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(checkin(r).props.disabled).toBe(false);
    mockUpdate.mockResolvedValue({});
    await act(async () => checkin(r).props.onPress());
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{status: 400, message: 'Self check-in is only available shortly before or during your reservation'}, 'Self check-in is only available shortly before or during your reservation'],
    [{response: {data: {message: 'Nope'}}}, 'Nope'],
    [{message: ['a', 'b']}, 'a, b'],
    [{message: 'WAIVER_REQUIRED'}, 'Please sign the club waiver to check in.'],
    [new Error('Network Error'), 'Check-in failed. Please try again.'],
    [{message: '   '}, 'Check-in failed. Please try again.'],
    [undefined, 'Check-in failed. Please try again.'],
  ])('shows the real reason when check-in is rejected (%#)', async (error, expected) => {
    mockUpdate.mockRejectedValue(error);
    const r = await mount();
    await act(async () => checkin(r).props.onPress());
    expect(Toast.show).toHaveBeenLastCalledWith({type: 'error', text2: expected});
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('does not navigate from a screen that was closed while the request was in flight', async () => {
    mockUpdate.mockImplementation(() => new Promise(res => (mockResolveUpdate = res)));
    const r = await mount();
    act(() => {
      checkin(r).props.onPress();
    });
    act(() => r.unmount());
    await act(async () => mockResolveUpdate({}));
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('records nothing until the button is pressed', async () => {
    await mount();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
