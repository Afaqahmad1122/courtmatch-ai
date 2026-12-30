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
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('../src/assets/icons', () => ({
  BackSvg: () => null,
  CloseSvg: () => null,
  ProgramCalendarSvg: () => null,
  TickSvg: () => require('react').createElement('MockTick'),
}));
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/components/DateField', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/Toggle', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/DropdownComponent', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockDropdown', props),
}));
jest.mock('../src/components/TextInput', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockInput', props),
}));
jest.mock('../src/components/GuestCard', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockGuestCard', props),
}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockSignModal', props),
}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/hooks/useAbortOnUnmount', () => ({useAbortOnUnmount: () => undefined}));
const mockHandlers: Record<string, Array<(d: any) => void>> = {};
jest.mock('../src/services/socket', () => ({
  getUserSocket: () => ({
    on: (event: string, cb: any) => {
      (mockHandlers[event] ??= []).push(cb);
    },
    off: (event: string, cb: any) => {
      mockHandlers[event] = (mockHandlers[event] ?? []).filter(h => h !== cb);
    },
  }),
}));
const mockSend = jest.fn();
const mockStatus = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  checkinClubAction: jest.fn(),
  getWaiverCheckinAction: jest.fn(async () => ({required: true, waiver: {id: 9, content: 'x'}})),
  sendGuestWaiverAction: (...args: any[]) => mockSend(...args),
  getGuestWaiverStatusAction: (...args: any[]) => mockStatus(...args),
  checkEmailAvailabilityAction: jest.fn(async () => 3),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: {id: 1, name: 'Club', allowGuest: 1, guestMaxLimit: 5}},
      userReducer: {userInfo: {userId: 7, firstName: 'Kane'}, userClubs: [], userMemberships: []},
    }),
}));

import ClubAddGuests from '../src/screens/home/ClubAddGuests';
import {
  extractWaiverToken,
  findSignedGuest,
  getPendingWaiverTokens,
} from '../src/screens/checkins/guestWaiverStatus';

const inputs = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string) =>
  r.root.findAll(n => (n.type as any) === 'MockInput' && n.props.placeholder === placeholder);
const type = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string, value: string) =>
  act(() => inputs(r, placeholder)[0].props.onChangeText(value));
const pressAncestor = async (node: ReactTestRenderer.ReactTestInstance) => {
  let p: any = node;
  while (p && typeof p.props.onPress !== 'function') p = p.parent;
  await act(async () => {
    await p.props.onPress();
  });
};
const cards = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockGuestCard' as any);
const addGuest = async (r: ReactTestRenderer.ReactTestRenderer, first: string, email: string) => {
  type(r, 'Name', first);
  type(r, 'Last Name', 'Doe');
  type(r, 'Email', email);
  act(() => r.root.findByType('MockDropdown' as any).props.onValueChange({value: 'Female'}));
  await pressAncestor(r.root.findByType('MockTick' as any));
};
const addAnother = async (r: ReactTestRenderer.ReactTestRenderer) =>
  await pressAncestor(
    r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === 'Add another guest')[0],
  );
const statuses = (r: ReactTestRenderer.ReactTestRenderer) =>
  cards(r).map(c => [c.props.item.firstName, c.props.item.waiverSigned]);
const button = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType('MockButton' as any);
const emit = (payload: any) =>
  act(() => (mockHandlers['guest_waiver:signed'] ?? []).forEach(h => h(payload)));

const render = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ClubAddGuests navigation={{goBack: jest.fn(), replace: jest.fn()}} />,
    );
  });
  return r;
};

const twoGuests = async (secondFirst = 'Bob') => {
  const r = await render();
  await addGuest(r, 'Ann', 'ann@x.com');
  await addAnother(r);
  await addGuest(r, secondFirst, 'bob@x.com');
  return r;
};

beforeEach(() => {
  jest.useFakeTimers();
  Object.keys(mockHandlers).forEach(k => delete mockHandlers[k]);
  mockSend.mockReset();
  mockStatus.mockReset().mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

describe('guest waiver status independence', () => {
  it('signing one guest in the app leaves the other unsigned', async () => {
    const r = await twoGuests();
    act(() => cards(r)[1].props.onSign());
    const modal = r.root.findByType('MockSignModal' as any);
    expect(modal.props.guest.firstName).toBe('Bob');
    act(() => modal.props.onSubmit({signatureBase64: 'sig'}));
    expect(statuses(r)).toEqual([['Ann', false], ['Bob', true]]);
    expect(button(r).props.disabled).toBe(true);
  });

  it('keeps a signed guest signed when the other is signed afterwards', async () => {
    const r = await twoGuests();
    act(() => cards(r)[0].props.onSign());
    act(() => r.root.findByType('MockSignModal' as any).props.onSubmit({signatureBase64: 'a'}));
    act(() => cards(r)[1].props.onSign());
    act(() => r.root.findByType('MockSignModal' as any).props.onSubmit({signatureBase64: 'b'}));
    expect(statuses(r)).toEqual([['Ann', true], ['Bob', true]]);
    expect(button(r).props.disabled).toBeFalsy();
  });

  it('marks only the named guest from a socket event', async () => {
    const r = await twoGuests();
    emit({guestName: 'Bob Doe', facilityId: 1});
    expect(statuses(r)).toEqual([['Ann', false], ['Bob', true]]);
  });

  it('ignores a socket event for another club or an unknown name', async () => {
    const r = await twoGuests();
    emit({guestName: 'Bob Doe', facilityId: 2});
    emit({guestName: 'Zed Doe', facilityId: 1});
    expect(statuses(r)).toEqual([['Ann', false], ['Bob', false]]);
  });

  it('does not guess between two guests with the same name', async () => {
    const r = await twoGuests('Ann');
    emit({guestName: 'Ann Doe', facilityId: 1});
    expect(statuses(r)).toEqual([['Ann', false], ['Ann', false]]);
  });

  it('uses the waiver token to pick the right duplicate-name guest', async () => {
    mockSend.mockImplementation(async ({data}: any) => ({
      success: true,
      url: `https://x/guest-waiver?token=${data.guest.email}`,
    }));
    const r = await twoGuests('Ann');
    await act(async () => {
      await cards(r)[1].props.onSendEmail();
    });
    expect(cards(r)[1].props.item.waiverToken).toBe('bob@x.com');
    emit({guestName: 'Ann Doe', facilityId: 1, token: 'bob@x.com'});
    expect(statuses(r)).toEqual([['Ann', false], ['Ann', true]]);
  });

  it('polls each guest by their own token', async () => {
    mockSend.mockImplementation(async ({data}: any) => ({
      success: true,
      url: `https://x/guest-waiver?token=${data.guest.email}`,
    }));
    const r = await twoGuests();
    await act(async () => {
      await cards(r)[0].props.onSendEmail();
      await cards(r)[1].props.onSendEmail();
    });
    mockStatus.mockImplementation(async (token: string) => token === 'bob@x.com');
    await act(async () => {
      jest.advanceTimersByTime(3100);
    });
    expect(statuses(r)).toEqual([['Ann', false], ['Bob', true]]);
  });

  it('resets the status when the signed guest changes name, not when other fields change', async () => {
    const r = await twoGuests();
    act(() => cards(r)[0].props.onSign());
    act(() => r.root.findByType('MockSignModal' as any).props.onSubmit({signatureBase64: 'a'}));
    act(() => cards(r)[0].props.onEdit());
    act(() => r.root.findByType('MockDropdown' as any).props.onValueChange({value: 'Male'}));
    await pressAncestor(r.root.findByType('MockTick' as any));
    expect(statuses(r)).toEqual([['Ann', true], ['Bob', false]]);
    act(() => cards(r)[0].props.onEdit());
    type(r, 'Name', 'Anna');
    await pressAncestor(r.root.findByType('MockTick' as any));
    expect(cards(r)[0].props.item.waiverSignatureBase64).toBeUndefined();
    expect(statuses(r)).toEqual([['Anna', false], ['Bob', false]]);
  });

  it('removing a guest does not change the other guest status', async () => {
    const r = await twoGuests();
    act(() => cards(r)[1].props.onSign());
    act(() => r.root.findByType('MockSignModal' as any).props.onSubmit({signatureBase64: 'b'}));
    act(() => cards(r)[0].props.onDelete());
    expect(statuses(r)).toEqual([['Bob', true]]);
  });
});

describe('guestWaiverStatus helpers with reservation participants', () => {
  const p = (over: any = {}) => ({id: 'player-1', firstName: 'Jo', waiverSigned: false, ...over});

  it('matches participants that have no last name', () => {
    expect(findSignedGuest([p()], {guestName: 'Jo'})?.id).toBe('player-1');
  });

  it('does not guess between a player and a guest with the same name', () => {
    expect(findSignedGuest([p(), p({id: 'guest-2'})], {guestName: 'Jo'})).toBeUndefined();
    expect(findSignedGuest([p({waiverToken: 't1'}), p({id: 'guest-2', waiverToken: 't2'})], {guestName: 'Jo', token: 't2'})?.id).toBe('guest-2');
  });

  it('lists only unsigned participants with a token', () => {
    expect(
      getPendingWaiverTokens([
        p({waiverToken: 't1'}),
        p({id: 'b', waiverToken: 't2', waiverSigned: true}),
        p({id: 'c'}),
      ]),
    ).toEqual([{id: 'player-1', token: 't1'}]);
    expect(extractWaiverToken('https://x/?token=t1')).toBe('t1');
  });
});
